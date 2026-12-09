import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  FileText,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  Link,
  ShieldCheck,
  Building,
  RefreshCw,
  File,
  Check,
  Cloud,
  Loader2,
  Plus,
  Trash2,
  FolderOpen,
} from 'lucide-react';
import { Property, LegalDocument } from '../../types';
import {
  uploadPropertyDocumentFile,
  attachDocumentToProperty,
  attachMultipleDocumentsToProperty,
  getPropertyLegalDocuments,
} from '../../services/propertyDocumentsService';
import { getServerDriveStatus, uploadFileToServerDrive } from '../../services/googleDriveService';

interface PropertyAttachDocumentModalProps {
  property: Property;
  isOpen: boolean;
  onClose: () => void;
  onDocumentAttached: (updatedProperty: Property) => void;
  targetDocument?: LegalDocument | null;
}

const DOCUMENT_TYPES = [
  { id: 'PLANO_CATASTRADO', label: '📐 Plano Catastrado Oficial', authority: 'Colegio Profesional de Topografía & Agrimensura' },
  { id: 'ESTUDIO_REGISTRO', label: '🏛️ Estudio de Registro / Certificación Literal', authority: 'Registro Nacional de Costa Rica' },
  { id: 'DISPONIBILIDAD_AGUA', label: '💧 Carta Disponibilidad de Agua & CNFL', authority: 'AyA / ASADA / CNFL' },
  { id: 'USO_SUELO', label: '📜 Certificado de Uso de Suelo', authority: 'Municipalidad Local' },
  { id: 'CONTRATO_CORRETAJE', label: '🤝 Contrato de Corretaje / Exclusiva / Colegaje', authority: 'Agencia Inmobiliaria & Asesor' },
  { id: 'OPCION_COMPRAVENTA', label: '📝 Opción de Compraventa / Oferta Formal', authority: 'Bufete Notarial Responsable' },
  { id: 'CEDULA_IDENTIDAD', label: '🪪 Cédula de Identidad / Cédula Jurídica', authority: 'Registro Civil / Tribunal Supremo de Elecciones' },
  { id: 'ESTUDIO_GRAVAMENES', label: '⚖️ Certificación de Gravámenes & Anotaciones', authority: 'Registro Inmobiliario' },
  { id: 'CERTIFICACION_INGRESOS', label: '💼 Certificación de Ingresos / Estados de Cuenta', authority: 'Contador Público Autorizado (CPA)' },
  { id: 'OTRO', label: '📁 Otro Documento Legal / Pericial', authority: 'Entidad Emisora' },
];

export const PropertyAttachDocumentModal: React.FC<PropertyAttachDocumentModalProps> = ({
  property,
  isOpen,
  onClose,
  onDocumentAttached,
  targetDocument,
}) => {
  const [activeProperty, setActiveProperty] = useState<Property>(property);
  const [tipoDocumento, setTipoDocumento] = useState<string>('PLANO_CATASTRADO');
  const [docName, setDocName] = useState<string>('Plano Catastrado visado oficial');
  const [docCode, setDocCode] = useState<string>(`SJ-${(property?.ref || '101').replace(/\D/g, '')}4829-2025`);
  const [docAuthority, setDocAuthority] = useState<string>('Colegio Profesional de Topografía & Agrimensura');
  const [docDate, setDocDate] = useState<string>(new Date().toLocaleDateString('es-CR'));
  const [docStatus, setDocStatus] = useState<'VERIFICADO' | 'EN_REVISION' | 'PENDIENTE'>('VERIFICADO');
  const [docDescription, setDocDescription] = useState<string>(
    `Documento oficial verificado correspondiente a la propiedad ${property?.title || ''} (${property?.ref || ''}).`
  );

  // File states (supports single or multi-file batches)
  const [sourceMode, setSourceMode] = useState<'file' | 'drive_link'>('file');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [driveUrl, setDriveUrl] = useState<string>('');
  const [uploadToDriveAlso, setUploadToDriveAlso] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sincronizar propiedad activa con props
  useEffect(() => {
    setActiveProperty(property);
  }, [property]);

  // Reiniciar estado completamente cada vez que el modal se abre o cambia el documento objetivo
  useEffect(() => {
    if (isOpen) {
      if (targetDocument) {
        setTipoDocumento(targetDocument.tipoDocumento || 'OTRO');
        setDocName(targetDocument.name || '');
        setDocCode(targetDocument.code || `EXP-${property?.ref || '101'}`);
        setDocAuthority(targetDocument.authority || 'Entidad Emisora');
        setDocDate(targetDocument.date || new Date().toLocaleDateString('es-CR'));
        setDocStatus(targetDocument.status || 'VERIFICADO');
        setDocDescription(targetDocument.description || `Documento oficial verificado de ${property?.ref}`);
        setDriveUrl(targetDocument.driveUrl || '');
        if (targetDocument.driveUrl && !targetDocument.fileUrl) {
          setSourceMode('drive_link');
        } else {
          setSourceMode('file');
        }
      } else {
        const existingDocs = getPropertyLegalDocuments(property);
        const existingPlanos = existingDocs.filter((d) => d.tipoDocumento === 'PLANO_CATASTRADO');
        const defaultName = existingPlanos.length > 0
          ? `Plano Catastrado #${existingPlanos.length + 1}`
          : 'Plano Catastrado visado oficial';

        setTipoDocumento('PLANO_CATASTRADO');
        setDocName(defaultName);
        setDocCode(`SJ-${(property?.ref || '101').replace(/\D/g, '')}4829-2025`);
        setDocAuthority('Colegio Profesional de Topografía & Agrimensura');
        setDocDate(new Date().toLocaleDateString('es-CR'));
        setDocStatus('VERIFICADO');
        setDocDescription(
          `Documento oficial verificado correspondiente a la propiedad ${property?.title || ''} (${property?.ref || ''}).`
        );
        setDriveUrl('');
        setSourceMode('file');
      }
      setSelectedFiles([]);
      setUploadToDriveAlso(false);
      setIsSubmitting(false);
      setErrorMessage(null);
      setSuccessMessage(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [isOpen, targetDocument, property]);

  const isDirty = Boolean(selectedFiles.length > 0 || driveUrl);

  const handleSafeClose = () => {
    if (isDirty) {
      const confirmClose = window.confirm(
        '¿Desea cerrar la ventana? Los archivos o datos sin guardar se descartarán.'
      );
      if (!confirmClose) return;
    }
    onClose();
  };

  // Cierre por tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSafeClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDirty]);

  if (!isOpen) return null;

  const currentDocsList = getPropertyLegalDocuments(activeProperty);

  const handleTypeChange = (newType: string) => {
    setTipoDocumento(newType);
    const found = DOCUMENT_TYPES.find((t) => t.id === newType);
    if (found) {
      const existingOfThisType = currentDocsList.filter((d) => d.tipoDocumento === newType);
      const suffix = existingOfThisType.length > 0 ? ` #${existingOfThisType.length + 1}` : '';
      setDocName(`${found.label.replace(/^[\p{Emoji}\s]+/u, '')}${suffix}`);
      setDocAuthority(found.authority);
      if (newType === 'ESTUDIO_REGISTRO') {
        setDocCode(`Finca 1-${(property.ref || '101').replace(/\D/g, '')}920-000`);
      } else if (newType === 'DISPONIBILIDAD_AGUA') {
        setDocCode('Oficio AyA-Vigencia 12m');
      } else if (newType === 'USO_SUELO') {
        setDocCode(`Muni ${property.canton || 'Central'} • Conforme`);
      } else if (newType === 'CONTRATO_CORRETAJE') {
        setDocCode(`CON-${property.ref || 'EXP'}-2025`);
      }
    }
  };

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArr = Array.from(e.target.files);
      setSelectedFiles((prev) => {
        // Concatenar nuevos archivos evitando duplicados exactos
        const combined = [...prev];
        for (const f of filesArr) {
          if (!combined.some((cf) => cf.name === f.name && cf.size === f.size)) {
            combined.push(f);
          }
        }
        return combined;
      });
      setErrorMessage(null);
      setSuccessMessage(null);

      // Si solo hay un archivo y el nombre es genérico, sugerir el nombre del archivo
      if (filesArr.length === 1 && (!docName.trim() || docName === 'Plano Catastrado visado oficial')) {
        const cleanFileName = filesArr[0].name.replace(/\.[^/.]+$/, '');
        setDocName(cleanFileName);
      }
    }
    // IMPORTANTE PARA CELULARES: limpiar el valor del input para que permita volver a seleccionar el mismo archivo
    if (e.target) {
      e.target.value = '';
    }
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const executeSave = async (keepOpenAfterSave: boolean) => {
    if (!docName.trim()) {
      setErrorMessage('Por favor ingrese el nombre del documento.');
      return;
    }

    if (sourceMode === 'file' && selectedFiles.length === 0 && !targetDocument?.fileUrl) {
      setErrorMessage('Por favor seleccione al menos un archivo (PDF, Word o Imagen) para subir.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      let finalDriveUrl = driveUrl.trim() || targetDocument?.driveUrl || undefined;

      // CASO A: Múltiples archivos seleccionados
      if (selectedFiles.length > 1) {
        const createdDocs: LegalDocument[] = [];
        for (let i = 0; i < selectedFiles.length; i++) {
          const file = selectedFiles[i];
          const uploadRes = await uploadPropertyDocumentFile(file, tipoDocumento, property.ref);
          const cleanName = selectedFiles.length > 1 ? `${docName} (${i + 1}/${selectedFiles.length})` : docName;

          createdDocs.push({
            id: `doc-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
            name: cleanName,
            code: `${docCode.trim() || `EXP-${property.ref}`}-${i + 1}`,
            authority: docAuthority.trim() || 'Entidad Emisora',
            date: docDate.trim() || new Date().toLocaleDateString('es-CR'),
            status: docStatus,
            description: docDescription.trim(),
            tipoDocumento: tipoDocumento as any,
            fileUrl: uploadRes.url,
            pdfUrl: uploadRes.url.endsWith('.pdf') ? uploadRes.url : undefined,
            driveUrl: finalDriveUrl,
            sizeKb: uploadRes.sizeKb,
            mimeType: file.type,
            uploadedAt: new Date().toISOString(),
            uploadedBy: 'Asesor Responsable',
          });
        }

        const updated = await attachMultipleDocumentsToProperty(activeProperty, createdDocs);
        setActiveProperty(updated);
        onDocumentAttached(updated);

        setSelectedFiles([]);
        setDriveUrl('');
        setSuccessMessage(`✅ Se anexaron ${createdDocs.length} documentos con éxito al expediente.`);

        if (keepOpenAfterSave) {
          // Preparar formulario para el siguiente documento
          setTipoDocumento('OTRO');
          setDocName('');
          setDocCode(`EXP-${property.ref}-${Date.now().toString().slice(-4)}`);
        } else {
          onClose();
        }
        return;
      }

      // CASO B: Un solo archivo o edición de documento existente
      let finalFileUrl = targetDocument?.fileUrl || '';
      let finalSizeKb = selectedFiles[0] ? Math.round(selectedFiles[0].size / 1024) : targetDocument?.sizeKb;
      let finalMime = selectedFiles[0]?.type || targetDocument?.mimeType || undefined;

      if (selectedFiles[0]) {
        try {
          const uploadRes = await uploadPropertyDocumentFile(selectedFiles[0], tipoDocumento, property.ref);
          finalFileUrl = uploadRes.url;
          finalSizeKb = uploadRes.sizeKb;
        } catch (uploadErr: any) {
          console.warn('Error subiendo archivo al servidor:', uploadErr);
          throw new Error(uploadErr?.message || 'Error al subir el archivo al servidor. Verifique su conexión.');
        }

        if (uploadToDriveAlso) {
          try {
            const driveStatus = await getServerDriveStatus();
            if (driveStatus.connected) {
              const driveFile = await uploadFileToServerDrive(selectedFiles[0]);
              if (driveFile.webViewLink) {
                finalDriveUrl = driveFile.webViewLink;
              }
            } else {
              console.warn('Google Drive no conectado aún para respaldo automático.');
            }
          } catch (driveErr: any) {
            console.warn('Advertencia al respaldar en Google Drive:', driveErr);
          }
        }
      }

      if (!finalFileUrl && finalDriveUrl) {
        finalFileUrl = finalDriveUrl;
      }

      const newDocument: LegalDocument = {
        id: targetDocument?.id || `doc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: docName.trim(),
        code: docCode.trim() || `EXP-${property.ref}`,
        authority: docAuthority.trim() || 'Entidad Registral',
        date: docDate.trim() || new Date().toLocaleDateString('es-CR'),
        status: docStatus,
        description: docDescription.trim(),
        tipoDocumento: tipoDocumento as any,
        fileUrl: finalFileUrl || undefined,
        pdfUrl: finalFileUrl?.endsWith('.pdf') ? finalFileUrl : undefined,
        driveUrl: finalDriveUrl,
        sizeKb: finalSizeKb,
        mimeType: finalMime,
        uploadedAt: new Date().toISOString(),
        uploadedBy: 'Asesor Responsable',
      };

      const updated = await attachDocumentToProperty(activeProperty, newDocument);
      setActiveProperty(updated);
      onDocumentAttached(updated);

      setSelectedFiles([]);
      setDriveUrl('');
      setSuccessMessage('✅ ¡Documento guardado con éxito! Puedes anexar otro documento de inmediato.');

      if (keepOpenAfterSave) {
        // Sugerir el siguiente documento habitual que falte
        const updatedDocs = getPropertyLegalDocuments(updated);
        const hasWater = updatedDocs.some((d) => d.tipoDocumento === 'DISPONIBILIDAD_AGUA' && d.fileUrl);
        const hasUso = updatedDocs.some((d) => d.tipoDocumento === 'USO_SUELO' && d.fileUrl);
        const hasPlano = updatedDocs.some((d) => d.tipoDocumento === 'PLANO_CATASTRADO' && d.fileUrl);

        if (!hasUso) {
          handleTypeChange('USO_SUELO');
        } else if (!hasWater) {
          handleTypeChange('DISPONIBILIDAD_AGUA');
        } else if (!hasPlano) {
          handleTypeChange('PLANO_CATASTRADO');
        } else {
          setTipoDocumento('OTRO');
          setDocName('');
          setDocCode(`EXP-${property.ref}-${Date.now().toString().slice(-4)}`);
        }
      } else {
        onClose();
      }
    } catch (err: any) {
      console.error('Error al asociar documento a la propiedad:', err);
      setErrorMessage(err?.message || 'Error al guardar el documento. Intente nuevamente.');
    } finally {
      setIsSubmitting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSave(false);
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto modal-floating-overlay"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="rounded-2xl max-w-xl w-[calc(100vw-1rem)] sm:w-full max-h-[min(94dvh,calc(100dvh-1rem))] flex flex-col overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.95)] border modal-floating-card my-auto"
        style={{
          backgroundColor: 'var(--bg-surface, #0A0A0A)',
          borderColor: 'var(--border-subtle, rgba(255,255,255,0.15))',
          color: 'var(--text-primary, #E0E0E0)',
        }}
      >
        {/* Header */}
        <div
          className="p-3 sm:p-4 border-b flex items-center justify-between shrink-0 gap-2 modal-floating-header"
          style={{
            backgroundColor: 'var(--bg-surface-raised, #050505)',
            borderColor: 'var(--border-subtle, rgba(255,255,255,0.1))',
          }}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 modal-title-container">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-[#D4AF37] tracking-wider block truncate">
                Expediente de la Captación {property.ref}
              </span>
              <h3 className="font-serif-luxury text-xs sm:text-base font-semibold text-white leading-tight truncate">
                Adjuntar Documentación Legal & Técnica
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSafeClose}
            className="p-1.5 sm:p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
            aria-label="Cerrar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Resumen de Documentos ya Vinculados (Visualización interactiva) */}
        <div className="bg-black/40 border-b border-white/5 px-3 py-2 shrink-0">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-semibold text-white/80 flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
              Expediente Actual ({currentDocsList.length} docs):
            </span>
            <span className="text-[10px] text-[#00FF88] font-mono">
              {currentDocsList.filter((d) => d.fileUrl || d.driveUrl).length} con archivo digital
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none text-[10px]">
            {currentDocsList.map((doc, idx) => {
              const hasFile = Boolean(doc.fileUrl || doc.driveUrl);
              return (
                <span
                  key={doc.id || idx}
                  className={`px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1 border ${
                    hasFile
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                  }`}
                  title={`${doc.name} (${doc.code})`}
                >
                  {hasFile ? <CheckCircle2 className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                  <span className="max-w-[120px] truncate">{doc.name}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between gap-2 animate-in fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span className="font-medium">{successMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setSuccessMessage(null)}
                className="text-emerald-400/60 hover:text-emerald-300 text-xs"
              >
                ✕
              </button>
            </div>
          )}

          {/* Selector de Tipo de Documento */}
          <div>
            <label className="block text-[11px] font-semibold text-white/90 mb-1.5">
              Tipo de Documentación Registral / Notarial *
            </label>
            <select
              value={tipoDocumento}
              onChange={(e) => handleTypeChange(e.target.value)}
              className="w-full bg-[#050505] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:border-[#D4AF37] outline-none cursor-pointer"
            >
              {DOCUMENT_TYPES.map((type) => (
                <option key={type.id} value={type.id} className="bg-[#0A0A0A] text-white">
                  {type.label}
                </option>
              ))}
            </select>
            <span className="text-[10px] text-white/40 block mt-1">
              Puedes subir múltiples planos, varios usos de suelo o estudios para la misma propiedad.
            </span>
          </div>

          {/* Nombre y Código */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] text-white/60 mb-1">
                Nombre del Documento *
              </label>
              <input
                type="text"
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="Ej. Plano Catastrado visado oficial"
                className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#D4AF37] outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] text-white/60 mb-1">
                Código / Folio / Número Catastral *
              </label>
              <input
                type="text"
                required
                value={docCode}
                onChange={(e) => setDocCode(e.target.value)}
                placeholder="Ej. SJ-1948291-2024 o Finca 1-492019"
                className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:border-[#D4AF37] outline-none"
              />
            </div>
          </div>

          {/* Entidad Emisora y Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[10px] text-white/60 mb-1">
                Entidad Emisora / Autoridad *
              </label>
              <input
                type="text"
                required
                value={docAuthority}
                onChange={(e) => setDocAuthority(e.target.value)}
                placeholder="Ej. Registro Nacional de Costa Rica"
                className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#D4AF37] outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] text-white/60 mb-1">
                Fecha del Documento
              </label>
              <input
                type="text"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                placeholder="DD/MM/AAAA"
                className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:border-[#D4AF37] outline-none"
              />
            </div>
          </div>

          {/* Estatus de Verificación */}
          <div>
            <label className="block text-[10px] text-white/60 mb-1">
              Estatus de Verificación Pericial
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'VERIFICADO', label: '✅ Verificado', cls: 'border-[#00FF88] text-[#00FF88] bg-[#00FF88]/10' },
                { id: 'EN_REVISION', label: '⏳ En Revisión', cls: 'border-[#D4AF37] text-[#D4AF37] bg-[#D4AF37]/10' },
                { id: 'PENDIENTE', label: '📋 Pendiente', cls: 'border-white/20 text-white/60 bg-white/5' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setDocStatus(st.id as any)}
                  className={`py-1.5 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer text-center ${
                    docStatus === st.id ? st.cls : 'border-white/10 bg-white/[0.02] text-white/50 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* SELECCIÓN DE ARCHIVOS (Optimizado para móvil y escritorio) */}
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white/90 flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-[#00FF88]" />
                Archivo Digital o Enlace
              </span>

              {/* Selector de modo */}
              <div className="flex items-center bg-[#050505] p-0.5 rounded-lg border border-white/10 text-[10px]">
                <button
                  type="button"
                  onClick={() => setSourceMode('file')}
                  className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                    sourceMode === 'file' ? 'bg-[#D4AF37] text-black font-bold' : 'text-white/60 hover:text-white'
                  }`}
                >
                  Subir Archivos
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('drive_link')}
                  className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                    sourceMode === 'drive_link' ? 'bg-[#D4AF37] text-black font-bold' : 'text-white/60 hover:text-white'
                  }`}
                >
                  Enlace Drive
                </button>
              </div>
            </div>

            {sourceMode === 'file' ? (
              <div className="space-y-2.5">
                {/* Zona de subida con Label nativo para compatibilidad 100% móvil */}
                <label
                  htmlFor="prop-doc-file-input"
                  className="block border-2 border-dashed border-white/15 hover:border-[#D4AF37] rounded-xl p-4 text-center cursor-pointer transition bg-[#050505] active:bg-white/5 group"
                >
                  <input
                    id="prop-doc-file-input"
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                    onChange={handleFilesChange}
                    className="hidden"
                  />
                  <Upload className="w-6 h-6 text-[#D4AF37] mx-auto mb-1 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-semibold text-white block">
                    Seleccionar uno o varios archivos desde este dispositivo
                  </span>
                  <span className="text-[10px] text-white/40 block mt-0.5">
                    Permite seleccionar varios planos, fotos o PDFs a la vez (Máx. 25 MB por archivo)
                  </span>
                </label>

                {/* Lista de archivos seleccionados */}
                {selectedFiles.length > 0 && (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto p-1.5 rounded-xl bg-black/30 border border-white/5">
                    <div className="flex items-center justify-between text-[10px] text-white/50 px-1">
                      <span>{selectedFiles.length} archivo(s) listo(s) para subir:</span>
                      <button
                        type="button"
                        onClick={() => setSelectedFiles([])}
                        className="text-rose-400 hover:text-rose-300 transition"
                      >
                        Limpiar todos
                      </button>
                    </div>
                    {selectedFiles.map((f, fIdx) => (
                      <div
                        key={fIdx}
                        className="flex items-center justify-between p-2 rounded-lg bg-white/5 border border-white/5 text-xs text-white"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-[#00FF88] shrink-0" />
                          <div className="min-w-0">
                            <span className="font-semibold block truncate max-w-[220px]">{f.name}</span>
                            <span className="text-[10px] text-white/40 font-mono">
                              {Math.round(f.size / 1024)} KB
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(fIdx)}
                          className="p-1 rounded text-white/40 hover:text-rose-400 transition"
                          title="Quitar archivo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Opción de respaldo en Google Drive */}
                <label className="flex items-center gap-2 p-2 rounded-lg bg-black/40 border border-white/5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={uploadToDriveAlso}
                    onChange={(e) => setUploadToDriveAlso(e.target.checked)}
                    className="accent-[#D4AF37] w-3.5 h-3.5"
                  />
                  <HardDrive className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="text-[11px] text-white/80">
                    Respaldar también automáticamente en mi cuenta de Google Drive
                  </span>
                </label>
              </div>
            ) : (
              <div>
                <label className="block text-[10px] text-white/50 mb-1">
                  Enlace compartido de Google Drive o URL del archivo
                </label>
                <div className="relative">
                  <Link className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={driveUrl}
                    onChange={(e) => setDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full bg-[#050505] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>
                <span className="text-[10px] text-white/40 block mt-1">
                  Asegúrese de que el enlace en Google Drive tenga permisos de &quot;Cualquier persona con el enlace&quot;.
                </span>
              </div>
            )}
          </div>

          {/* Dictamen Pericial / Notas */}
          <div>
            <label className="block text-[10px] text-white/60 mb-1">
              Dictamen Pericial o Descripción del Documento
            </label>
            <textarea
              rows={2}
              value={docDescription}
              onChange={(e) => setDocDescription(e.target.value)}
              placeholder="Detalles sobre linderos, gravámenes o validez..."
              className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-xs text-white focus:border-[#D4AF37] outline-none resize-none"
            />
          </div>

          {/* Footer Submit: Guardar y seguir agregando + Guardar y cerrar */}
          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={handleSafeClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white/70 font-medium transition cursor-pointer text-xs order-3 sm:order-1"
            >
              Cancelar / Cerrar
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => executeSave(true)}
              className="flex-1 py-2.5 rounded-xl border border-[#00FF88]/40 bg-[#00FF88]/15 hover:bg-[#00FF88]/25 text-[#00FF88] font-bold text-xs uppercase tracking-wider transition shadow cursor-pointer flex items-center justify-center gap-1.5 order-2"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Guardar y Agregar Otro</span>
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-50 text-black font-bold text-xs uppercase tracking-wider transition shadow-lg cursor-pointer flex items-center justify-center gap-1.5 order-1 sm:order-3"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar y Cerrar</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
