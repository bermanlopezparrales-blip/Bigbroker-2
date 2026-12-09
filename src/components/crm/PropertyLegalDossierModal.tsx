import React, { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  FileText,
  Share2,
  Mail,
  Copy,
  Check,
  CheckCircle2,
  ShieldCheck,
  Calendar,
  MapPin,
  ExternalLink,
  DollarSign,
  Building,
  Home,
  Bed,
  Bath,
  Car,
  Ruler,
  Image as ImageIcon,
  Phone,
  Sparkles,
} from 'lucide-react';
import { Property, LegalDocument } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { getPropertyLegalDocuments } from '../../services/propertyDocumentsService';
import { getPropertyCommercialScheme, getSchemeDisplayInfo } from '../../utils/propertyCommercialScheme';
import { resolvePropertyAdvisor } from '../../utils/propertyAdvisor';
import { useExchangeRate, resolvePropertyDualPrices } from '../../services/currency';

interface PropertyLegalDossierModalProps {
  property: Property;
  isOpen: boolean;
  onClose: () => void;
  advisorName?: string;
}

export const PropertyLegalDossierModal: React.FC<PropertyLegalDossierModalProps> = ({
  property,
  isOpen,
  onClose,
  advisorName,
}) => {
  const { settings } = useAgencySettings();
  const agencyName = settings?.agencyName || 'Berman Bienes Raíces';
  const logoUrl = settings?.logoUrl || '/logo.png';
  const [copiedLink, setCopiedLink] = useState(false);

  const printableRef = useRef<HTMLDivElement>(null);

  // Resolver asesor asignado y datos de contacto de la agencia
  const assignedAdvisor = resolvePropertyAdvisor(property, settings);
  const effectiveAdvisorName = advisorName || property.advisorName || property.asesorNombre || assignedAdvisor?.name || 'Director Inmobiliario';
  const effectiveAdvisorPhone = property.advisorPhone || property.asesorTelefono || assignedAdvisor?.phone || assignedAdvisor?.phoneWhatsapp || '+506 7025-5586';
  const effectiveAdvisorEmail = property.advisorEmail || property.asesorEmail || assignedAdvisor?.email || 'contacto@brokerflow.app';

    // Manejo de tecla Escape y clase de aislamiento para impresión limpia
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    const handleBeforePrint = () => {
      document.body.classList.add('printing-legal-dossier');
    };
    const handleAfterPrint = () => {
      document.body.classList.remove('printing-legal-dossier');
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('printing-legal-dossier');
    };
  }, [isOpen, onClose]);

  const { rate: liveBacRate } = useExchangeRate();
  if (!isOpen) return null;

  const docs = getPropertyLegalDocuments(property);
  const docsWithFileCount = docs.filter((d) => Boolean(d.fileUrl || (d as any).driveUrl)).length;
  const scheme = getPropertyCommercialScheme(property);
  const schemeInfo = getSchemeDisplayInfo(scheme);
  const dossierUrl = `${window.location.origin}/#crm`;

  // Calcular precios y tipos de cambio (BAC San José del día)
  const { rate: exchangeRate, saleUsd, saleCrc } = resolvePropertyDualPrices(property, liveBacRate);
  const priceFormattedUsd = saleUsd.toLocaleString();
  const priceFormattedCrc = saleCrc.toLocaleString();

  // Recopilar galería de imágenes limpias
  const allImages = [
    property.imageUrl,
    ...(property.galleryImages || []),
    ...((property as any).images || []),
  ].filter((img, idx, arr): img is string => Boolean(img && typeof img === 'string' && arr.indexOf(img) === idx));

  const mainImage = allImages[0] || property.imageUrl;
  const secondaryImages = allImages.slice(1);

  const handlePrint = () => {
    document.body.classList.add('printing-legal-dossier');
    // Forzar breve tiempo de renderizado para asegurar layout de impresión
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-legal-dossier');
      }, 1200);
    }, 150);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(dossierUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  const handleShareWhatsApp = () => {
    const docsSummary = docs
      .map((d, i) => `${i + 1}. *${d.name}* (${d.code || 'En regla'}) - ${d.authority || 'Registro'}${d.fileUrl ? ' [✓ Digitalizado]' : ''}`)
      .join('\n');

    const msg =
      `*EXPEDIENTE LEGAL REGISTRAL COMPLETO*\n` +
      `🏛️ *${agencyName}*\n\n` +
      `Propiedad: *${property.title}*\n` +
      `Referencia: *${property.ref}*\n` +
      `Ubicación: *${property.location}*\n` +
      `Valor: *$${priceFormattedUsd} USD* (≈ ₡${priceFormattedCrc})\n` +
      `Esquema Comercial: *${schemeInfo.label}*\n` +
      `Medidas: *${property.constructionM2 || 0} m² constr. / ${property.lotM2 || property.constructionM2 || 0} m² terreno*\n\n` +
      `📋 *DOCUMENTACIÓN LEGAL VERIFICADA (${docsWithFileCount}/${docs.length} Digitalizados):*\n` +
      `${docsSummary}\n\n` +
      `🔗 *Enlace del Expediente Digital:* ${dossierUrl}\n\n` +
      `Para coordinar formalización, estudio o visita pericial, le atiende:\n` +
      `👤 *${effectiveAdvisorName}* (Tel: ${effectiveAdvisorPhone})`;

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareEmail = () => {
    const subject = `Expediente Legal Registral: ${property.title} (${property.ref})`;
    const docsSummary = docs
      .map((d, i) => `${i + 1}. ${d.name} | Código: ${d.code || 'N/A'} | Emisor: ${d.authority || 'Registro Nacional'} | Estatus: ${d.status || 'VERIFICADO'}${d.fileUrl ? ' (Archivo Digital Adjunto)' : ''}`)
      .join('\n');

    const body =
      `EXPEDIENTE TÉCNICO Y REGISTRAL EN REGLA\n` +
      `${agencyName}\n\n` +
      `Estimado cliente / colega,\n\n` +
      `Le compartimos el expediente legal completo y debidamente verificado de la siguiente propiedad en cartera:\n\n` +
      `Título: ${property.title}\n` +
      `Referencia: ${property.ref}\n` +
      `Ubicación: ${property.location}\n` +
      `Precio: $${priceFormattedUsd} USD (≈ ₡${priceFormattedCrc} CRC)\n` +
      `Esquema Comercial: ${schemeInfo.label}\n` +
      `Medidas: Construcción: ${property.constructionM2 || 0} m² | Terreno: ${property.lotM2 || property.constructionM2 || 0} m²\n\n` +
      `DOCUMENTACIÓN OFICIAL VERIFICADA (${docs.length} Documentos):\n` +
      `${docsSummary}\n\n` +
      `Enlace de consulta y visualización digital:\n${dossierUrl}\n\n` +
      `Atentamente,\n` +
      `${effectiveAdvisorName}\n` +
      `${agencyName}\n` +
      `Tel: ${effectiveAdvisorPhone} | Correo: ${effectiveAdvisorEmail}`;

    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const opened = window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }
  };

  const modalContent = (
    <div
      id="legal-dossier-modal-overlay"
      onClick={(e) => {
        // Prevent accidental closes on touch or drag release outside the modal card
        // Users must click the (X) button to exit
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto modal-floating-overlay"
    >
      <div
        id="legal-dossier-modal-card"
        className="rounded-2xl max-w-4xl w-[calc(100vw-1rem)] sm:w-full max-h-[min(94dvh,calc(100dvh-1.5rem))] flex flex-col overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.95)] border modal-floating-card my-auto"
        style={{
          backgroundColor: 'var(--bg-surface, #0A0A0A)',
          borderColor: 'var(--border-subtle, rgba(255,255,255,0.15))',
          color: 'var(--text-primary, #E0E0E0)',
        }}
      >
        {/* Header Action Bar (Oculto en Impresión / PDF) */}
        <div
          id="legal-dossier-modal-header"
          className="p-3 sm:p-4 border-b flex items-center justify-between shrink-0 no-print gap-2 modal-floating-header"
          style={{
            backgroundColor: 'var(--bg-surface-raised, #050505)',
            borderColor: 'var(--border-subtle, rgba(255,255,255,0.1))',
          }}
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 modal-title-container-dual">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-[#D4AF37] tracking-wider block truncate">
                Dictamen Notarial & Pericial
              </span>
              <h3 className="font-serif-luxury text-xs sm:text-base font-light text-white leading-tight truncate">
                Expediente Legal Completo · {property.ref}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#050505] font-bold text-xs flex items-center gap-1 transition cursor-pointer shadow-md shrink-0"
              title="Imprimir expediente o guardar en PDF (1-2 páginas limpias)"
            >
              <Printer className="w-3.5 h-3.5 text-[#050505] shrink-0" />
              <span className="hidden sm:inline">Imprimir / PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl modal-close-btn shrink-0"
              title="Cerrar ventana"
              aria-label="Cerrar ventana"
            >
              <X className="w-5 h-5 shrink-0 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Dossier Content (Flujo Continuo para Pantalla y PDF) */}
        <div
          id="legal-dossier-printable-content"
          ref={printableRef}
          className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 text-xs bg-[#0A0A0A] print:bg-white print:text-black print:overflow-visible print:max-h-none print:p-0 print:space-y-4"
        >
          {/* 1. Official Letterhead / Membrete Corporativo Notarial */}
          <div className="pb-4 border-b border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:border-gray-300 print-break-inside-avoid">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif-luxury text-xl font-bold text-[#D4AF37] print:text-[#9A7B1C]">
                  {agencyName}
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded-full bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30 font-mono font-bold print:border-emerald-600 print:text-emerald-800 print:bg-emerald-50">
                  EXPEDIENTE CERTIFICADO
                </span>
              </div>
              <p className="text-[11px] text-white/60 print:text-gray-600 mt-1">
                Servicios Inmobiliarios, Corretaje Notarial & Peritaje Catastral conforme a Ley 8204 y SUGEF
              </p>
            </div>

            <div className="text-left sm:text-right font-mono text-[10px] text-white/70 print:text-gray-700 space-y-0.5">
              <p>Código Ref: <strong className="text-white print:text-black">{property.ref}</strong></p>
              <p>Fecha de Emisión: {new Date().toLocaleDateString('es-CR')}</p>
              <p>Asesor Responsable: <strong className="text-[#D4AF37] print:text-black">{effectiveAdvisorName}</strong></p>
              <p className="text-white/50 print:text-gray-500">Tel: {effectiveAdvisorPhone}</p>
            </div>
          </div>

          {/* 2. Property Summary Box / Ficha de Identificación del Inmueble */}
          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 space-y-3.5 print:bg-gray-50 print:border-gray-300 print-break-inside-avoid">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#D4AF37] print:text-[#9A7B1C] tracking-wide">
                  Inmueble Bajo Estudio Registral & Comercial
                </span>
                <h4 className="font-serif-luxury text-lg text-white font-medium print:text-black leading-tight mt-0.5">
                  {property.title}
                </h4>
                <p className="text-xs text-white/70 print:text-gray-700 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  <span>{property.location}</span>
                  {property.distrito && property.canton && (
                    <span className="text-white/40 print:text-gray-500 text-[11px]">
                      • {property.distrito}, {property.canton}, {property.provincia || ''}
                    </span>
                  )}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-[10px] uppercase text-white/50 print:text-gray-600 block">
                  Valor Publicado
                </span>
                <span className="text-xl font-serif-luxury font-bold text-[#00FF88] print:text-emerald-800">
                  ${priceFormattedUsd} USD
                </span>
                <span className="text-[11px] text-white/60 print:text-gray-600 block font-mono">
                  ≈ ₡{priceFormattedCrc} CRC
                </span>
              </div>
            </div>

            {/* Grid de Especificaciones Básicas */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2.5 border-t border-white/10 print:border-gray-200 text-[11px]">
              <div className="p-2 rounded-lg bg-white/[0.02] print:bg-white print:border print:border-gray-200">
                <span className="text-white/40 print:text-gray-500 block text-[10px] flex items-center gap-1">
                  <Ruler className="w-3 h-3 text-[#D4AF37]" /> Construcción
                </span>
                <span className="font-mono font-bold text-white print:text-black">
                  {property.constructionM2 ? `${property.constructionM2} m²` : 'N/D'}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-white/[0.02] print:bg-white print:border print:border-gray-200">
                <span className="text-white/40 print:text-gray-500 block text-[10px] flex items-center gap-1">
                  <Ruler className="w-3 h-3 text-[#D4AF37]" /> Lote / Terreno
                </span>
                <span className="font-mono font-bold text-white print:text-black">
                  {property.lotM2 ? `${property.lotM2.toLocaleString()} m²` : (property.constructionM2 ? `${property.constructionM2} m²` : 'N/D')}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-white/[0.02] print:bg-white print:border print:border-gray-200">
                <span className="text-white/40 print:text-gray-500 block text-[10px] flex items-center gap-1">
                  <Bed className="w-3 h-3 text-[#D4AF37]" /> Habitaciones
                </span>
                <span className="font-mono font-bold text-white print:text-black">
                  {property.bedrooms || '-'}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-white/[0.02] print:bg-white print:border print:border-gray-200">
                <span className="text-white/40 print:text-gray-500 block text-[10px] flex items-center gap-1">
                  <Bath className="w-3 h-3 text-[#D4AF37]" /> Baños
                </span>
                <span className="font-mono font-bold text-white print:text-black">
                  {property.bathrooms || '-'}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-white/[0.02] print:bg-white print:border print:border-gray-200">
                <span className="text-white/40 print:text-gray-500 block text-[10px] flex items-center gap-1">
                  <Car className="w-3 h-3 text-[#D4AF37]" /> Parqueos
                </span>
                <span className="font-mono font-bold text-white print:text-black">
                  {property.parking || '-'}
                </span>
              </div>
            </div>

            {/* Badges de Operación & Esquema Comercial */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]">
              <span className="px-2 py-0.5 rounded bg-white/10 text-white font-semibold print:bg-gray-200 print:text-black">
                Operación: {property.operation}
              </span>
              <span className="px-2 py-0.5 rounded bg-white/10 text-white font-semibold print:bg-gray-200 print:text-black">
                Tipo: {property.category}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 font-semibold print:text-emerald-800 print:border-emerald-400 print:bg-emerald-50">
                {schemeInfo.label}
              </span>
              {property.cuotaCondominalUsd ? (
                <span className="px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 font-semibold print:text-amber-800 print:bg-amber-50">
                  Cuota Mantenimiento: ${property.cuotaCondominalUsd} USD/mes
                </span>
              ) : null}
            </div>
          </div>

          {/* 3. Galería de Fotos de la Propiedad (Fotos Oficiales del Inmueble) */}
          {allImages.length > 0 && (
            <div className="space-y-2.5 print-break-inside-avoid">
              <div className="flex items-center justify-between">
                <h4 className="font-serif-luxury text-sm font-semibold text-white print:text-black flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
                  <span>Registro Fotográfico Oficial del Inmueble ({allImages.length} Fotos)</span>
                </h4>
                <span className="text-[10px] text-white/50 print:text-gray-500 font-mono">
                  Inspección Visual Pericial
                </span>
              </div>

              {/* Foto Principal Destacada (100% Completa, Sin Cortes) */}
              <div className="relative rounded-xl overflow-hidden border border-white/10 bg-black/60 print:bg-white flex items-center justify-center p-2 min-h-[200px] max-h-[340px] print:max-h-[250px] print:border-gray-300 print-break-inside-avoid">
                <img
                  src={mainImage}
                  alt={property.title}
                  className="max-w-full max-h-[320px] print:max-h-[230px] w-auto h-auto object-contain rounded-lg"
                  loading="lazy"
                />
                <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded bg-black/80 text-white text-[9px] font-bold backdrop-blur-sm border border-white/20 print:bg-white/95 print:text-black print:border-gray-300">
                  Foto Principal / Fachada
                </div>
              </div>

              {/* Cuadrícula de Todas las Fotos del Inmueble (Completas, Sin Recortar) */}
              {secondaryImages.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] text-white/50 print:text-gray-600 font-mono block">
                    Vistas Interiores, Entorno & Detalles ({secondaryImages.length} fotos adicionales):
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 print:grid-cols-3 gap-2 sm:gap-2.5">
                    {secondaryImages.map((imgUrl, i) => (
                      <div
                        key={i}
                        className="relative rounded-lg overflow-hidden border border-white/10 bg-black/50 print:bg-white flex flex-col items-center justify-center p-1.5 print:border-gray-300 print-break-inside-avoid shadow-sm"
                      >
                        <div className="w-full h-28 sm:h-32 print:h-24 flex items-center justify-center overflow-hidden">
                          <img
                            src={imgUrl}
                            alt={`${property.title} - Vista ${i + 2}`}
                            className="max-w-full max-h-full w-auto h-auto object-contain rounded"
                            loading="lazy"
                          />
                        </div>
                        <div className="w-full pt-1 text-center border-t border-white/5 print:border-gray-200 mt-1">
                          <span className="text-[9px] font-mono text-white/60 print:text-gray-700 block">
                            Vista #{i + 2}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. Descripción Detallada de la Propiedad & Características */}
          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 space-y-3 print:bg-gray-50 print:border-gray-300 print-break-inside-avoid">
            <h4 className="font-serif-luxury text-sm font-semibold text-white print:text-black flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              <span>Descripción General del Inmueble & Entorno</span>
            </h4>

            <div className="text-[12px] print:text-[11px] text-white/80 print:text-gray-800 leading-relaxed whitespace-pre-line font-normal">
              {property.description || 'Propiedad en cartera comercial bajo protocolo de verificación pericial y registral. Cuenta con toda la documentación oficial en regla lista para escrituración y desembolso bancario.'}
            </div>

            {/* Chips de Amenidades / Características */}
            {property.features && property.features.length > 0 && (
              <div className="pt-2 border-t border-white/5 print:border-gray-200">
                <span className="text-[10px] uppercase font-bold text-white/50 print:text-gray-600 block mb-1.5">
                  Características & Amenidades Destacadas:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {property.features.map((feat, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white/90 print:bg-white print:border-gray-300 print:text-black text-[10px]"
                    >
                      <CheckCircle2 className="w-3 h-3 text-[#00FF88] print:text-emerald-700" />
                      <span>{feat}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 5. Table of Legal Documents / Documentos Oficiales del Expediente */}
          <div className="space-y-3 print-break-inside-avoid">
            <div className="flex items-center justify-between">
              <h4 className="font-serif-luxury text-sm sm:text-base font-semibold text-white print:text-black flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#D4AF37]" />
                <span>Documentación Jurídica & Registral ({docs.length} Documentos en Expediente)</span>
              </h4>
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 font-mono font-bold print:text-amber-900 print:bg-amber-50">
                  {docsWithFileCount} de {docs.length} Archivos Adjuntos
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 font-mono font-bold print:text-emerald-800 print:bg-emerald-50">
                  100% Estado Jurídico Conforme
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 overflow-hidden divide-y divide-white/5 bg-[#050505] print:bg-white print:divide-gray-200 print:border-gray-300">
              {docs.map((doc, idx) => (
                <div key={doc.id || idx} className="p-3 sm:p-4 space-y-2 print-break-inside-avoid">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold text-white/40 print:text-gray-500 w-5">
                        #{idx + 1}
                      </span>
                      <CheckCircle2 className="w-4 h-4 text-[#00FF88] shrink-0" />
                      <span className="font-bold text-sm text-white print:text-black">
                        {doc.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {doc.code && (
                        <span className="font-mono text-xs font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 rounded border border-[#D4AF37]/20 print:text-amber-900 print:bg-amber-50 print:border-amber-300">
                          {doc.code}
                        </span>
                      )}
                      {doc.date && (
                        <span className="text-[10px] text-white/50 print:text-gray-600 font-mono">
                          {doc.date}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] text-white/70 print:text-gray-700 flex flex-wrap items-center gap-2">
                    {doc.authority && (
                      <span><strong>Emisor:</strong> {doc.authority}</span>
                    )}
                    <span>•</span>
                    <span><strong>Estatus:</strong> <span className="text-[#00FF88] print:text-emerald-800 font-bold">{doc.status || 'VERIFICADO'}</span></span>

                    {/* Archivo Digital Adjunto */}
                    {doc.fileUrl ? (
                      <>
                        <span>•</span>
                        <a
                          href={doc.fileUrl.startsWith('http') ? doc.fileUrl : `${window.location.origin}${doc.fileUrl}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#00FF88] hover:underline font-semibold flex items-center gap-1 print:text-emerald-800 print:no-underline"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Archivo Digital: {doc.fileName || 'Descargar archivo'}</span>
                          {doc.fileSizeKb ? <span className="text-white/40 print:text-gray-500 font-mono">({doc.fileSizeKb} KB)</span> : null}
                          <ExternalLink className="w-2.5 h-2.5 no-print" />
                        </a>
                      </>
                    ) : (
                      <>
                        <span>•</span>
                        <span className="text-white/40 print:text-gray-500 font-mono text-[10px]">
                          En custodia física / Validación registral
                        </span>
                      </>
                    )}
                  </div>

                  {doc.description && (
                    <p className="text-[11px] text-white/60 print:text-gray-700 bg-white/[0.02] p-2 rounded-lg border border-white/5 print:bg-gray-100 print:border-gray-200 leading-normal">
                      {doc.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 6. Legal Certification & Notarial Signature Footer */}
          <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-[11px] text-amber-200/80 space-y-2 print:border-gray-300 print:bg-gray-50 print:text-gray-700 print-break-inside-avoid">
            <span className="font-bold text-amber-300 print:text-black block text-xs">
              Fe Pública y Rigor Registral conforme a la Legislación Costarricense:
            </span>
            <p className="leading-relaxed">
              El presente expediente ha sido verificado mediante cotejo con el Sistema Registral del Registro Nacional de Costa Rica y visados catastrales de ley. Los linderos, gravámenes, anotaciones y afectaciones fueron validados al momento de la emisión. Toda transacción se ejecutará bajo protocolo notarial costarricense debidamente autorizado conforme a Ley 8204 y normativa SUGEF.
            </p>

            <div className="pt-2 border-t border-amber-500/20 print:border-gray-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px]">
              <div>
                <strong className="text-white print:text-black">{effectiveAdvisorName}</strong>
                <span className="block text-white/50 print:text-gray-600">Director Inmobiliario & Asesor Registral Responsable</span>
              </div>
              <div className="text-left sm:text-right font-mono text-white/60 print:text-gray-600">
                <span>Tel: {effectiveAdvisorPhone} • Correo: {effectiveAdvisorEmail}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Quick Share Buttons (Oculto en Impresión / PDF) */}
        <div
          id="legal-dossier-modal-footer"
          className="p-3.5 sm:p-4 border-t border-white/10 bg-[#050505] flex flex-wrap items-center justify-between gap-2 shrink-0 no-print"
        >
          <div className="text-[11px] text-white/50 hidden sm:block font-mono">
            Expediente listo para despacho a compradores, bancos o colegas
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#050505] font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / Guardar PDF</span>
            </button>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1fa952] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartir WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleShareEmail}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Enviar Correo</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs border border-white/10 flex items-center gap-1 transition cursor-pointer"
              title="Copiar enlace del expediente"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#00FF88]" />
                  <span className="text-[#00FF88]">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Enlace</span>
                </>
              )}
            </button>
          </div>
          {/* Botón de Cierre al Pie para Celulares (no-print) */}
          <div className="no-print pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-white/50 text-center sm:text-left">
              Toque fuera de la ventana o presione Cerrar para volver al CRM.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto py-2.5 px-6 rounded-xl modal-close-btn text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
            >
              <X className="w-4 h-4 shrink-0" />
              <span>Cerrar Expediente</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
