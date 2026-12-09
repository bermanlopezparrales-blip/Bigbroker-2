import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ShieldCheck,
  Download,
  Share2,
  CheckCircle2,
  FileText,
  Mail,
  ExternalLink,
  Copy,
  Check,
  HardDrive,
  Eye,
  File,
} from 'lucide-react';
import { LegalDocument, Property } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import {
  buildDocumentWhatsAppShareUrl,
  buildDocumentEmailShareUrl,
} from '../../services/propertyDocumentsService';

interface DocPreviewModalProps {
  document: LegalDocument | null;
  property?: Property | null;
  onClose: () => void;
}

export const DocPreviewModal: React.FC<DocPreviewModalProps> = ({
  document,
  property,
  onClose,
}) => {
  const { settings } = useAgencySettings();
  const mouseDownTargetRef = useRef<EventTarget | null>(null);
  const agencyName = settings?.agencyName || 'Terravia Bienes Raíces';
  const [copiedLink, setCopiedLink] = useState(false);

  // Cierre por tecla Escape
  useEffect(() => {
    if (!document) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [document, onClose]);

  if (!document) return null;

  const docUrl = document.fileUrl || document.pdfUrl || document.driveUrl;
  const isPdf =
    docUrl?.toLowerCase().includes('.pdf') ||
    document.mimeType?.includes('pdf') ||
    Boolean(document.pdfUrl);
  const isImage =
    docUrl &&
    (docUrl.toLowerCase().match(/\.(jpg|jpeg|png|webp|gif)$/) ||
      document.mimeType?.includes('image'));
  const isDrive = Boolean(document.driveUrl);

  const fallbackProp: Property = property || {
    id: 'prop-fallback',
    ref: 'BBR-EXP',
    title: 'Propiedad en Cartera',
    operation: 'VENTA',
    category: 'Residencial',
    priceUsd: 0,
    priceCrc: 0,
    location: 'Costa Rica',
    description: '',
    bedrooms: '3',
    bathrooms: '2',
    constructionM2: 200,
    imageUrl: '',
    galleryImages: [],
  };

  const handleCopyLink = () => {
    if (!docUrl) return;
    const fullUrl = docUrl.startsWith('http') ? docUrl : `${window.location.origin}${docUrl}`;
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  const handleShareWhatsApp = () => {
    const url = buildDocumentWhatsAppShareUrl(
      undefined,
      fallbackProp,
      document,
      'Director Inmobiliario',
      agencyName
    );
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleShareEmail = () => {
    const url = buildDocumentEmailShareUrl(
      fallbackProp,
      document,
      'Director Inmobiliario',
      agencyName
    );
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = url;
    }
  };

  const handleDownloadFile = () => {
    if (!docUrl) {
      alert(`El documento "${document.name}" está registrado bajo código registral: ${document.code}`);
      return;
    }
    const fullUrl = docUrl.startsWith('http') ? docUrl : `${window.location.origin}${docUrl}`;
    const link = window.document.createElement('a');
    link.href = fullUrl;
    link.download = `${document.code}_${document.name.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    link.target = '_blank';
    link.rel = 'noopener,noreferrer';
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
  };

  return (
    <div
      onMouseDown={(e) => {
        mouseDownTargetRef.current = e.target;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && mouseDownTargetRef.current === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto modal-floating-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-preview-modal-title"
    >
      <div
        className="rounded-2xl max-w-2xl w-[calc(100vw-1rem)] sm:w-full max-h-[min(94dvh,calc(100dvh-1.5rem))] flex flex-col overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.95)] border modal-floating-card my-auto"
        style={{
          backgroundColor: 'var(--bg-surface, #0A0A0A)',
          borderColor: 'var(--border-subtle, rgba(255,255,255,0.15))',
          color: 'var(--text-primary, #E0E0E0)',
        }}
      >
        {/* Header con flex-1 y min-w-0 para evitar desborde en pantallas móviles */}
        <div
          className="p-3 sm:p-4 flex items-center justify-between border-b shrink-0 gap-2 modal-floating-header"
          style={{
            backgroundColor: 'var(--bg-surface-raised, #050505)',
            borderColor: 'var(--border-subtle, rgba(255,255,255,0.1))',
          }}
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 modal-title-container">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <span className="text-[10px] sm:text-xs uppercase font-bold text-[#D4AF37] tracking-wider block truncate">
                Expediente Notarial & Catastral · {property?.ref || 'Propiedad'}
              </span>
              <h3
                id="doc-preview-modal-title"
                className="font-serif-luxury text-xs sm:text-base font-semibold leading-tight truncate text-[var(--text-primary)]"
              >
                {document.name}
              </h3>
            </div>
          </div>

          {/* Botón de Cierre Superior con Alto Contraste y Tamaño Táctil */}
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl modal-close-btn shrink-0 ml-1.5"
            aria-label="Cerrar expediente"
            title="Cerrar expediente (Esc)"
          >
            <X className="w-5 h-5 shrink-0 stroke-[2.5]" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5 text-xs">
          {/* Status Badge Banner */}
          <div className="flex items-center justify-between bg-[#00FF88]/10 border border-[#00FF88]/20 p-2.5 sm:p-3 rounded-xl flex-wrap gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-[#00FF88] shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold text-[var(--text-primary,#ffffff)] block text-xs truncate">
                  {document.status === 'VERIFICADO'
                    ? 'Documento Vigente y Verificado en Registro'
                    : document.status === 'EN_REVISION'
                    ? 'Documento en Revisión Notarial'
                    : 'Documento Registrado en Trámite'}
                </span>
                <span className="text-[10px] text-[var(--text-secondary,rgba(255,255,255,0.5))] truncate block">
                  Emitido por {document.authority}
                </span>
              </div>
            </div>
            <span className="text-xs font-mono font-bold bg-[#00FF88]/20 text-[#00FF88] px-2.5 py-0.5 rounded-lg border border-[#00FF88]/30 shrink-0">
              {document.code}
            </span>
          </div>

          {/* VISUALIZADOR DE ARCHIVO (SI EXISTE PDF O IMAGEN) */}
          {docUrl && (
            <div
              className="rounded-xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface-raised, rgba(0,0,0,0.6))',
                borderColor: 'var(--border-subtle, rgba(255,255,255,0.1))',
              }}
            >
              <div
                className="p-2 sm:p-2.5 border-b flex items-center justify-between text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-surface, rgba(255,255,255,0.03))',
                  borderColor: 'var(--border-subtle, rgba(255,255,255,0.05))',
                }}
              >
                <span className="font-medium text-[var(--text-secondary,rgba(255,255,255,0.7))] flex items-center gap-1.5 truncate">
                  <Eye className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  Vista Previa del Archivo Digital
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadFile}
                    className="p-1 rounded-lg hover:bg-white/10 text-[var(--text-secondary,rgba(255,255,255,0.7))] hover:text-[var(--text-primary,#ffffff)] transition"
                    title="Descargar archivo"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={docUrl.startsWith('http') ? docUrl : `${window.location.origin}${docUrl}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1 rounded-lg hover:bg-white/10 text-[var(--text-secondary,rgba(255,255,255,0.7))] hover:text-[var(--text-primary,#ffffff)] transition"
                    title="Abrir en pestaña nueva"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div className="p-2 flex items-center justify-center min-h-[160px] max-h-[300px] overflow-hidden bg-black/40">
                {isImage ? (
                  <img
                    src={docUrl.startsWith('http') ? docUrl : `${window.location.origin}${docUrl}`}
                    alt={document.name}
                    className="max-h-[280px] w-auto object-contain rounded-lg shadow-sm"
                  />
                ) : isPdf ? (
                  <iframe
                    src={`${docUrl.startsWith('http') ? docUrl : `${window.location.origin}${docUrl}`}#view=FitH`}
                    className="w-full h-[260px] rounded border border-white/5 bg-white"
                    title={document.name}
                  />
                ) : (
                  <div className="py-6 px-4 text-center space-y-2">
                    <File className="w-10 h-10 text-[#D4AF37] mx-auto opacity-70" />
                    <p className="text-xs font-semibold text-[var(--text-primary,#ffffff)] truncate max-w-xs">
                      {document.fileName || document.name}
                    </p>
                    <a
                      href={docUrl.startsWith('http') ? docUrl : `${window.location.origin}${docUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#D4AF37] hover:underline font-bold"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Abrir en Nueva Pestaña</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Details Table */}
          <div
            className="space-y-1.5 p-3 sm:p-3.5 rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-surface-raised, #050505)',
              borderColor: 'var(--border-subtle, rgba(255,255,255,0.05))',
            }}
          >
            <div className="flex justify-between py-1 border-b border-white/5 gap-2">
              <span className="text-[var(--text-secondary,rgba(255,255,255,0.5))] shrink-0">Entidad Emisora:</span>
              <span className="font-medium text-[var(--text-primary,#ffffff)] text-right truncate">{document.authority}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/5 gap-2">
              <span className="text-[var(--text-secondary,rgba(255,255,255,0.5))] shrink-0">Código / Finca / Catastro:</span>
              <span className="font-medium text-[var(--text-primary,#ffffff)] font-mono truncate">{document.code}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-white/5 gap-2">
              <span className="text-[var(--text-secondary,rgba(255,255,255,0.5))] shrink-0">Fecha de Expedición / Vigencia:</span>
              <span className="font-medium text-[var(--text-primary,#ffffff)] font-mono">{document.date}</span>
            </div>
            {document.driveUrl && (
              <div className="flex justify-between py-1 border-b border-white/5 items-center gap-2">
                <span className="text-[var(--text-secondary,rgba(255,255,255,0.5))] flex items-center gap-1 shrink-0">
                  <HardDrive className="w-3.5 h-3.5 text-blue-400" />
                  Google Drive:
                </span>
                <a
                  href={document.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1 text-[11px] truncate"
                >
                  <span>Abrir en Drive</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            )}
            <div className="flex justify-between py-1 gap-2">
              <span className="text-[var(--text-secondary,rgba(255,255,255,0.5))] shrink-0">Protocolo Notarial:</span>
              <span className="font-medium text-[var(--text-primary,#ffffff)] font-mono text-right text-[11px]">Tomo 48 • Folio 192 (Asiento Catastral)</span>
            </div>
          </div>

          {/* Dictamen Técnico */}
          <div>
            <h4 className="font-semibold text-[var(--text-primary,rgba(255,255,255,0.8))] mb-1 text-[11px] tracking-wide">
              Dictamen Pericial & Alcance Registral:
            </h4>
            <p
              className="leading-relaxed font-light text-[11px] p-2.5 sm:p-3 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-surface-raised, #050505)',
                borderColor: 'var(--border-subtle, rgba(255,255,255,0.05))',
                color: 'var(--text-secondary, rgba(255,255,255,0.8))',
              }}
            >
              {document.description || 'Documentación oficial en regla conforme a los requisitos notariales de la República de Costa Rica.'}
            </p>
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-[#25D366] hover:bg-[#1fa952] active:scale-95 text-white font-bold transition text-xs shadow-sm cursor-pointer"
              title="Compartir por WhatsApp con enlace directo"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleShareEmail}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold transition text-xs shadow-sm cursor-pointer"
              title="Compartir por correo electrónico"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>Correo</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/15 active:scale-95 text-[var(--text-primary,#ffffff)] font-bold transition text-xs border border-white/10 cursor-pointer"
              title="Copiar enlace directo del documento"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#00FF88] shrink-0" />
                  <span className="text-[#00FF88]">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Copiar Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadFile}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] active:scale-95 text-[#050505] font-bold transition text-xs shadow-sm cursor-pointer"
              title="Descargar documento completo"
            >
              <Download className="w-3.5 h-3.5 text-[#050505] shrink-0" />
              <span>Descargar</span>
            </button>
          </div>

          {/* Botón de Cierre Inferior (Evita atascos en celular) */}
          <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span className="text-[10px] text-[var(--text-secondary,rgba(255,255,255,0.5))] text-center sm:text-left">
              Toque fuera de la ventana o presione Cerrar para volver.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto py-2 px-4 rounded-xl modal-close-btn text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>Cerrar Expediente</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
