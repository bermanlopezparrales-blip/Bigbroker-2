import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  FolderOpen,
  Cloud,
  Upload,
  Link2,
  Check,
  X,
  AlertCircle,
  Image as ImageIcon,
  FileText,
  Loader2,
  Sparkles,
  Clipboard,
  Smartphone,
  CheckCircle2,
} from 'lucide-react';
import { compressImageFile, validateImageFile } from '../../utils/imageCompressor';
import { uploadMultiplePropertyImages } from '../../services/imageUploadService';

export interface UploadedFileItem {
  id: string;
  name: string;
  url: string;
  source: 'camera' | 'device' | 'gdrive' | 'clipboard';
  size?: number;
  type?: string;
}

export interface MultiSourceFileUploaderProps {
  label?: string;
  maxFiles?: number;
  currentFiles?: UploadedFileItem[];
  onChange?: (files: UploadedFileItem[]) => void;
  onFilesSelected?: (files: { name: string; dataUrl: string }[]) => void;
  accept?: string;
  allowPdfs?: boolean;
  allowCamera?: boolean;
  allowDrive?: boolean;
}

export const MultiSourceFileUploader: React.FC<MultiSourceFileUploaderProps> = ({
  label = 'Fotografías del Inmueble',
  maxFiles = 20,
  currentFiles = [],
  onChange,
  onFilesSelected,
  accept = 'image/*',
  allowPdfs = false,
  allowCamera = true,
  allowDrive = true,
}) => {
  const safeCurrentFiles = Array.isArray(currentFiles) ? currentFiles : [];
  const [activeSource, setActiveSource] = useState<'device' | 'camera' | 'gdrive' | 'clipboard'>('device');
  const [gdriveInput, setGdriveInput] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const deviceInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Helper to extract Google Drive direct image URL from standard share links
  const parseGoogleDriveUrl = (input: string): { id: string; directUrl: string; name: string } | null => {
    const trimmed = input.trim();
    if (!trimmed) return null;

    // Pattern 1: /d/FILE_ID
    // Pattern 2: id=FILE_ID
    const match = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/) || trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      const fileId = match[1];
      return {
        id: fileId,
        directUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
        name: `Drive-${fileId.substring(0, 8)}.jpg`,
      };
    }

    // Direct Web Image URL
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const urlParts = trimmed.split('?')[0].split('/');
      const rawName = urlParts[urlParts.length - 1] || 'foto-web.jpg';
      const cleanName = rawName.length > 25 ? `${rawName.substring(0, 20)}.jpg` : rawName;
      return {
        id: `url-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        directUrl: trimmed,
        name: cleanName,
      };
    }

    return null;
  };

  /**
   * Procesa de forma segura una lista de archivos File evitando desbordamientos de memoria
   */
  const processFiles = async (files: File[], source: 'camera' | 'device' | 'clipboard') => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const availableSlots = Math.max(0, maxFiles - safeCurrentFiles.length);
    if (availableSlots <= 0) {
      setErrorMsg(`Se ha alcanzado el límite máximo de ${maxFiles} fotografías para esta ficha.`);
      return;
    }

    const filesToProcess = files.slice(0, availableSlots);
    setIsProcessing(true);
    setProcessingStatus(`Iniciando optimización de ${filesToProcess.length} fotografía(s)...`);

    const processedList: { name: string; dataUrl: string }[] = [];
    const newItems: UploadedFileItem[] = [];
    const skippedReasons: string[] = [];

    for (let i = 0; i < filesToProcess.length; i++) {
      const file = filesToProcess[i];
      setProcessingStatus(`Optimizando foto ${i + 1} de ${filesToProcess.length}: "${file.name}"...`);

      // 1. Validar tipo y formato si no permite PDFs
      if (!allowPdfs) {
        const validation = validateImageFile(file);
        if (!validation.valid) {
          skippedReasons.push(validation.error || `Archivo "${file.name}" no es una imagen.`);
          continue;
        }
      }

      try {
        const isImage = file.type?.startsWith('image/') || /\.(jpe?g|png|webp|gif|svg|bmp|heic|heif)$/i.test(file.name);

        if (isImage) {
          // Comprimir a JPEG optimizado (resolución máxima 1280x960, calidad 0.78)
          const compressed = await compressImageFile(file, {
            maxWidth: 1280,
            maxHeight: 960,
            quality: 0.78,
          });

          processedList.push({ name: file.name, dataUrl: compressed.dataUrl });
          newItems.push({
            id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            url: compressed.dataUrl,
            source,
            size: compressed.compressedSize,
            type: 'image/jpeg',
          });
        } else if (allowPdfs && (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))) {
          // Soporte opcional para PDF sólo si allowPdfs está habilitado
          const dataUrl = await new Promise<string>((res, rej) => {
            const reader = new FileReader();
            reader.onload = () => res(reader.result as string);
            reader.onerror = () => rej(new Error(`Error al leer documento ${file.name}`));
            reader.readAsDataURL(file);
          });
          processedList.push({ name: file.name, dataUrl });
          newItems.push({
            id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            url: dataUrl,
            source,
            size: file.size,
            type: 'application/pdf',
          });
        } else {
          skippedReasons.push(`"${file.name}" omitido: formato no admitido.`);
        }
      } catch (err: any) {
        console.warn('Error al procesar archivo:', file.name, err);
        skippedReasons.push(`"${file.name}": ${err?.message || 'Error de procesamiento'}`);
      }
    }

    // Subir fotografías al servidor para generar URLs permanentes ligeras
    try {
      let finalProcessed = processedList;
      if (processedList.length > 0) {
        setProcessingStatus(`Guardando ${processedList.length} fotografía(s) en el servidor...`);
        try {
          const uploadedUrls = await uploadMultiplePropertyImages(processedList, (done, total) => {
            setProcessingStatus(`Guardando foto ${done} de ${total} en el servidor...`);
          });
          finalProcessed = processedList.map((item, idx) => ({
            name: item.name,
            dataUrl: uploadedUrls[idx] || item.dataUrl,
          }));
          // Actualizar newItems con las URLs permanentes
          newItems.forEach((item, idx) => {
            if (uploadedUrls[idx]) {
              item.url = uploadedUrls[idx];
            }
          });
        } catch (uploadErr) {
          console.warn('Aviso subiendo imágenes al servidor:', uploadErr);
        }
      }

      // Actualizar padres inmediatamente (resiliente tanto si es URL del servidor como dataUrl)
      if (onFilesSelected && finalProcessed.length > 0) {
        onFilesSelected(finalProcessed);
      }
      if (onChange && newItems.length > 0) {
        onChange([...safeCurrentFiles, ...newItems]);
      }

      // Feedback al usuario
      if (finalProcessed.length > 0) {
        setSuccessMsg(
          `Se añadieron y guardaron exitosamente ${finalProcessed.length} imagen(es).`
        );
        setTimeout(() => setSuccessMsg(null), 4000);
      }

      if (skippedReasons.length > 0) {
        setErrorMsg(skippedReasons.join(' | '));
      }
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  const handleInputFilesChange = (e: React.ChangeEvent<HTMLInputElement>, source: 'camera' | 'device') => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFiles(Array.from(files), source);
    }
    e.target.value = '';
  };

  // Drag and Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFiles(Array.from(files), 'device');
    }
  };

  // Pegar imagen del portapapeles
  const handlePasteClipboard = async () => {
    setErrorMsg(null);
    try {
      if (!navigator.clipboard || !navigator.clipboard.read) {
        setErrorMsg('El portapapeles no está disponible directamente. Puedes presionar Ctrl+V (o Cmd+V) dentro del cuadro.');
        return;
      }

      const clipboardItems = await navigator.clipboard.read();
      const imageFiles: File[] = [];

      for (const item of clipboardItems) {
        for (const type of item.types) {
          if (type.startsWith('image/')) {
            const blob = await item.getType(type);
            imageFiles.push(new File([blob], `captura-portapapeles-${Date.now()}.png`, { type }));
          }
        }
      }

      if (imageFiles.length === 0) {
        setErrorMsg('No se detectaron imágenes en el portapapeles. Copia una imagen o captura de pantalla primero.');
        return;
      }

      await processFiles(imageFiles, 'clipboard');
    } catch (err: any) {
      setErrorMsg('Para pegar, haz clic aquí y presiona Ctrl+V (o Cmd+V en Mac).');
    }
  };

  // Google Drive
  const handleAddGoogleDriveLinks = () => {
    setErrorMsg(null);
    if (!gdriveInput.trim()) return;

    const availableSlots = Math.max(0, maxFiles - safeCurrentFiles.length);
    if (availableSlots <= 0) {
      setErrorMsg(`Límite máximo de ${maxFiles} archivos alcanzado.`);
      return;
    }

    const links = gdriveInput
      .split(/[\n,]/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const newDriveFiles: UploadedFileItem[] = [];
    const directFiles: { name: string; dataUrl: string }[] = [];
    let failedCount = 0;

    for (const link of links) {
      if (newDriveFiles.length >= availableSlots) break;
      const parsed = parseGoogleDriveUrl(link);
      if (parsed) {
        newDriveFiles.push({
          id: `gdrive-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: parsed.name,
          url: parsed.directUrl,
          source: 'gdrive',
          type: 'image/jpeg',
        });
        directFiles.push({
          name: parsed.name,
          dataUrl: parsed.directUrl,
        });
      } else {
        failedCount++;
      }
    }

    if (onFilesSelected && directFiles.length > 0) {
      onFilesSelected(directFiles);
    }

    if (onChange && newDriveFiles.length > 0) {
      onChange([...safeCurrentFiles, ...newDriveFiles]);
    }

    if (newDriveFiles.length > 0) {
      setGdriveInput('');
      setSuccessMsg(`Se importaron ${newDriveFiles.length} enlace(s) correctamente.`);
      setTimeout(() => setSuccessMsg(null), 3500);
    }

    if (failedCount > 0) {
      setErrorMsg(`${failedCount} enlace(s) no fueron reconocidos como URLs válidas de imagen o Google Drive.`);
    }
  };

  const handleRemoveFile = (id: string) => {
    if (onChange) {
      onChange(safeCurrentFiles.filter((f) => f.id !== id));
    }
  };

  return (
    <div
      className="space-y-3 bg-[#0A0A0A] p-3.5 rounded-xl border border-white/10"
      id="multi-source-uploader-container"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Inputs ocultos nativos */}
      <input
        ref={deviceInputRef}
        type="file"
        multiple
        accept={allowPdfs ? `${accept},application/pdf` : accept}
        onChange={(e) => handleInputFilesChange(e, 'device')}
        className="hidden"
        id="device-multi-file-input"
      />

      <input
        ref={galleryInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={(e) => handleInputFilesChange(e, 'camera')}
        className="hidden"
        id="gallery-multi-file-input"
      />

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => handleInputFilesChange(e, 'camera')}
        className="hidden"
        id="camera-direct-input"
      />

      {/* Header and counter */}
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-white/90 flex items-center gap-1.5">
          <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>{label}</span>
        </label>
        <span
          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
            safeCurrentFiles.length >= maxFiles
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
              : 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30'
          }`}
        >
          {safeCurrentFiles.length} / {maxFiles} fotos
        </span>
      </div>

      {/* Selector de Fuente: Archivos PC/Móvil | Cámara / Rollo | Google Drive | Portapapeles */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-white/[0.03] rounded-lg border border-white/5 text-[11px]">
        <button
          type="button"
          onClick={() => setActiveSource('device')}
          className={`py-1.5 px-1.5 rounded-md font-medium transition flex items-center justify-center gap-1 cursor-pointer ${
            activeSource === 'device'
              ? 'bg-[#D4AF37] text-black font-semibold shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title="Seleccionar archivos o arrastrar y soltar"
        >
          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Archivos</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSource('camera')}
          className={`py-1.5 px-1.5 rounded-md font-medium transition flex items-center justify-center gap-1 cursor-pointer ${
            activeSource === 'camera'
              ? 'bg-[#D4AF37] text-black font-semibold shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title="Tomar foto con cámara o abrir rollo de fotos"
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Cámara</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSource('gdrive')}
          className={`py-1.5 px-1.5 rounded-md font-medium transition flex items-center justify-center gap-1 cursor-pointer ${
            activeSource === 'gdrive'
              ? 'bg-[#D4AF37] text-black font-semibold shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title="Importar enlaces de Google Drive o URLs de imágenes"
        >
          <Cloud className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Drive</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSource('clipboard')}
          className={`py-1.5 px-1.5 rounded-md font-medium transition flex items-center justify-center gap-1 cursor-pointer ${
            activeSource === 'clipboard'
              ? 'bg-[#D4AF37] text-black font-semibold shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title="Pegar capturas desde el portapapeles"
        >
          <Clipboard className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Pegar</span>
        </button>
      </div>

      {/* Paneles de Acción según la fuente seleccionada */}
      <div className="pt-1">
        {/* Fuente 1: Archivos / Drag & Drop */}
        {activeSource === 'device' && (
          <div
            onClick={() => deviceInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition group select-none ${
              isDragOver
                ? 'border-[#D4AF37] bg-[#D4AF37]/10 scale-[1.01]'
                : 'border-white/20 hover:border-[#D4AF37] bg-white/[0.01] hover:bg-white/[0.03]'
            }`}
          >
            <FolderOpen className="w-6 h-6 text-[#D4AF37] mx-auto mb-1.5 group-hover:scale-110 transition-transform" />
            <p className="text-xs font-semibold text-white">
              {isDragOver ? '¡Suelte las fotos aquí!' : 'Seleccionar fotos o arrastrar y soltar'}
            </p>
            <p className="text-[11px] text-white/50 mt-0.5 font-light">
              Admite selección múltiple (JPG, PNG, WEBP). Se comprimen automáticamente para máxima rapidez.
            </p>
          </div>
        )}

        {/* Fuente 2: Cámara y Rollo Fotográfico */}
        {activeSource === 'camera' && (
          <div className="grid grid-cols-2 gap-2">
            <div
              onClick={() => cameraInputRef.current?.click()}
              className="border border-[#D4AF37]/40 hover:border-[#D4AF37] rounded-xl p-3 text-center cursor-pointer transition bg-[#D4AF37]/[0.03] hover:bg-[#D4AF37]/[0.08] group"
            >
              <Camera className="w-5 h-5 text-[#D4AF37] mx-auto mb-1 group-hover:scale-110 transition-transform" />
              <p className="text-xs font-semibold text-white">Tomar Foto In-Situ</p>
              <p className="text-[10px] text-white/50 mt-0.5">Abre la cámara trasera del teléfono</p>
            </div>

            <div
              onClick={() => galleryInputRef.current?.click()}
              className="border border-white/20 hover:border-[#D4AF37] rounded-xl p-3 text-center cursor-pointer transition bg-white/[0.02] hover:bg-white/[0.05] group"
            >
              <Smartphone className="w-5 h-5 text-[#D4AF37] mx-auto mb-1 group-hover:scale-110 transition-transform" />
              <p className="text-xs font-semibold text-white">Galería del Celular</p>
              <p className="text-[10px] text-white/50 mt-0.5">Elige del rollo fotográfico</p>
            </div>
          </div>
        )}

        {/* Fuente 3: Google Drive & URLs Web */}
        {activeSource === 'gdrive' && (
          <div className="space-y-2.5 p-3 rounded-xl bg-white/[0.02] border border-white/10">
            <div className="flex items-center gap-1.5 text-xs text-white/80 font-medium">
              <Cloud className="w-4 h-4 text-blue-400" />
              <span>Importar enlaces de Google Drive o URLs de imagen</span>
            </div>
            <p className="text-[11px] text-white/50 font-light leading-snug">
              Pega enlaces de Google Drive compartidos ("Cualquier persona con el enlace"). Los convertimos automáticamente a previsualizaciones nítidas.
            </p>

            <div className="space-y-1.5">
              <textarea
                rows={2}
                value={gdriveInput}
                onChange={(e) => setGdriveInput(e.target.value)}
                placeholder="https://drive.google.com/file/d/... (puedes pegar varios enlaces, uno por línea)"
                className="w-full bg-[#121212] border border-white/10 rounded-lg p-2 text-xs text-white placeholder:text-white/30 font-mono outline-none focus:border-[#D4AF37]"
              />
              <div className="flex justify-between items-center gap-2">
                <span className="text-[10px] text-white/40">Soporta múltiples URLs simultáneas</span>
                <button
                  type="button"
                  onClick={handleAddGoogleDriveLinks}
                  disabled={!gdriveInput.trim() || safeCurrentFiles.length >= maxFiles}
                  className="px-3 py-1.5 bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-black font-bold text-xs rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Importar Enlaces</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fuente 4: Portapapeles (Pegar captura de pantalla) */}
        {activeSource === 'clipboard' && (
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 text-center space-y-2">
            <Clipboard className="w-5 h-5 text-[#D4AF37] mx-auto" />
            <p className="text-xs font-semibold text-white">Pegar Captura de Pantalla o Imagen</p>
            <p className="text-[11px] text-white/50 font-light">
              Toma una captura con <kbd className="px-1 py-0.5 bg-white/10 rounded text-[10px] text-white">Win+Shift+S</kbd> o{' '}
              <kbd className="px-1 py-0.5 bg-white/10 rounded text-[10px] text-white">Cmd+Shift+4</kbd> y haz clic en el botón de abajo.
            </p>
            <button
              type="button"
              onClick={handlePasteClipboard}
              className="px-3.5 py-1.5 bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs rounded-lg transition inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Clipboard className="w-3.5 h-3.5" />
              <span>Pegar desde Portapapeles</span>
            </button>
          </div>
        )}
      </div>

      {/* Estado de Carga / Procesamiento en vivo */}
      {isProcessing && (
        <div className="flex items-center justify-center gap-2 py-2 px-3 text-xs text-[#D4AF37] bg-white/[0.03] rounded-lg border border-[#D4AF37]/20 animate-pulse">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span className="font-medium truncate">{processingStatus || 'Optimizando fotografías...'}</span>
        </div>
      )}

      {/* Feedback de Éxito */}
      {successMsg && (
        <div className="flex items-center gap-2 p-2.5 bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs rounded-lg animate-in fade-in duration-150">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span className="text-[11px] font-medium">{successMsg}</span>
        </div>
      )}

      {/* Feedback de Error / Advertencia */}
      {errorMsg && (
        <div className="flex items-start gap-2 p-2.5 bg-red-500/10 border border-red-500/20 text-red-300 text-xs rounded-lg animate-in fade-in duration-150">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
          <span className="text-[11px] leading-relaxed flex-1">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-400 hover:text-white text-xs px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Miniaturas de Archivos Adjuntos (Modo legacy onChange) */}
      {safeCurrentFiles.length > 0 && onChange && (
        <div className="pt-2">
          <span className="text-[10px] text-white/50 block mb-1.5 uppercase font-medium tracking-wider">
            Archivos Adjuntos ({safeCurrentFiles.length})
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {safeCurrentFiles.map((item) => {
              const isPdf = item.name.toLowerCase().endsWith('.pdf') || item.type === 'application/pdf';
              return (
                <div
                  key={item.id}
                  className="relative group rounded-xl overflow-hidden bg-neutral-900 border border-white/10 flex flex-col shadow-sm"
                >
                  <div className="h-20 w-full bg-black/60 flex items-center justify-center overflow-hidden relative">
                    {isPdf ? (
                      <div className="flex flex-col items-center justify-center text-red-400 p-2">
                        <FileText className="w-8 h-8" />
                        <span className="text-[9px] uppercase font-bold mt-1">PDF DOC</span>
                      </div>
                    ) : (
                      <img
                        src={item.url}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    )}

                    <span className="absolute top-1.5 left-1.5 text-[8px] bg-black/80 backdrop-blur-md px-1.5 py-0.5 rounded text-white/80 font-mono border border-white/10">
                      {item.source === 'camera' && '📸 Cámara'}
                      {item.source === 'device' && '📁 Archivo'}
                      {item.source === 'gdrive' && '☁️ Drive'}
                      {item.source === 'clipboard' && '📋 Pegada'}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleRemoveFile(item.id)}
                      aria-label="Eliminar archivo"
                      className="absolute top-1.5 right-1.5 bg-red-600/90 hover:bg-red-600 text-white rounded-full p-1 opacity-90 transition cursor-pointer shadow-md"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="p-1.5 bg-[#0D0D0D] border-t border-white/5">
                    <p className="text-[10px] text-white/80 truncate font-light" title={item.name}>
                      {item.name}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
