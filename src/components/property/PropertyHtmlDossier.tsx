import React, { useState, useEffect, useRef } from 'react';
import {
  sendTelemetryHeartbeat,
  recordTelemetryInteraction,
  extractTelemetryUrlContext,
} from '../../services/propertyTrackingService';
import { Property } from '../../types';
import { isPropertyRentalOnly, isPropertyHybridSaleRent, useLocalizedProperty } from '../../utils/propertyLocalization';
import {
  calculateCostaRicaCashFormalization,
  resolvePropertyCommercialModality,
  doesPropertyAcceptFinancing,
  getCommercialModalityMeta,
} from '../../utils/costaRicaClosingCosts';
import { analyzePropertyTypology } from '../../utils/propertyTypology';
import {
  extractContextualPropertyFeatures,
  sanitizeDescriptionForMode,
} from '../../utils/propertyContextualFeatures';
import {
  Building2,
  Download,
  Copy,
  Check,
  Printer,
  ShieldCheck,
  BadgeCheck,
  Send,
  Phone,
  Calendar,
  ExternalLink,
  ChevronLeft,
  X,
  Maximize2,
  MapPin,
  Navigation,
  Film,
  Image as ImageIcon,
  Loader2,
  Mail,
} from 'lucide-react';
import {
  FicheBrandingMode,
  downloadPropertyHtmlFile,
  getPropertyShareUrl,
  generateWhatsAppShareData,
  resolvePropertyMediaForDossier,
  resolvePropertyGeoForDossier,
} from '../../utils/propertyHtmlGenerator';
import { buildWhatsAppUrl, openWhatsAppUrl } from '../../utils/phoneUtils';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useLanguage } from '../../context/LanguageContext';
import { resolvePropertyAdvisor, getPropertyAdvisorWhatsappUrl } from '../../utils/propertyAdvisor';
import { autoTranslateToEnglishSync } from '../../services/brandAutoTranslationService';
import { useExchangeRate, resolvePropertyDualPrices } from '../../services/currency';

interface PropertyHtmlDossierProps {
  property: Property;
  initialMode?: FicheBrandingMode;
  onBack?: () => void;
}

export const PropertyHtmlDossier: React.FC<PropertyHtmlDossierProps> = ({
  property,
  initialMode = 'branded',
  onBack,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const localized = useLocalizedProperty(property, language);
  const [mode, setMode] = useState<FicheBrandingMode>(initialMode);
  const [copied, setCopied] = useState(false);
  const [mapCopied, setMapCopied] = useState(false);
  const [activeLightboxImg, setActiveLightboxImg] = useState<string | null>(null);
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [visitorPhone, setVisitorPhone] = useState('');
  const [isCapturingPhone, setIsCapturingPhone] = useState(false);
  const [phoneCaptureSuccess, setPhoneCaptureSuccess] = useState(false);
  const [isDownloadingHtml, setIsDownloadingHtml] = useState(false);

  const mediaInfo = React.useMemo(() => resolvePropertyMediaForDossier(property), [property]);
  const geoInfo = React.useMemo(() => resolvePropertyGeoForDossier(property), [property]);
  const [activeMediaTab, setActiveMediaTab] = useState<'video' | 'gallery'>(() =>
    mediaInfo.hasVideo ? 'video' : 'gallery'
  );

  useEffect(() => {
    setActiveMediaTab(mediaInfo.hasVideo ? 'video' : 'gallery');
    setCurrentImgIndex(0);
  }, [property?.id, property?.ref, mediaInfo.hasVideo]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const { settings } = useAgencySettings();
  const agencyName = settings?.agencyName || 'Inmobiliaria & Bienes Raíces';
  const assignedAdvisor = resolvePropertyAdvisor(property, settings);

  // Refs de telemetría
  const viewedPhotosRef = useRef<Set<number>>(new Set([0]));
  const interactedWithGalleryRef = useRef<boolean>(false);
  const sectionsViewedRef = useRef<Set<string>>(new Set());
  const clickedCtasRef = useRef<Set<string>>(new Set());
  const sentSectionsRef = useRef<Set<string>>(new Set());
  const lastHeartbeatTsRef = useRef<number>(Date.now());
  const heroDescRef = useRef<HTMLDivElement | null>(null);
  const gallerySectionRef = useRef<HTMLDivElement | null>(null);
  const specsSectionRef = useRef<HTMLElement | null>(null);
  const mapSectionRef = useRef<HTMLElement | null>(null);
  const ctaSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    viewedPhotosRef.current = new Set([0]);
    interactedWithGalleryRef.current = false;
    sectionsViewedRef.current = new Set();
    clickedCtasRef.current = new Set();
    sentSectionsRef.current = new Set();
    lastHeartbeatTsRef.current = Date.now();
  }, [property?.id, property?.ref]);

  useEffect(() => {
    viewedPhotosRef.current.add(currentImgIndex);
    if (currentImgIndex > 0 || activeLightboxImg) {
      interactedWithGalleryRef.current = true;
      sectionsViewedRef.current.add('GALERIA_FOTOS');
    }
  }, [currentImgIndex, activeLightboxImg]);

  const trackInteraction = (type: string, label: string, isCta = false, extra?: { downloadedPdf?: boolean }) => {
    if (!property) return;
    if (isCta) {
      clickedCtasRef.current.add(type);
    } else {
      sectionsViewedRef.current.add(type);
    }
    const ctx = extractTelemetryUrlContext(assignedAdvisor?.name || property.asesorNombre);
    recordTelemetryInteraction({
      ...ctx,
      propertyId: property.id,
      propertyRef: property.ref,
      propertyTitle: property.title,
      propertyPrice: property.priceUsd || property.priceCrc,
      propertyImage: mediaInfo.coverPhoto,
      photosViewed: Math.max(1, viewedPhotosRef.current.size),
      interactedWithGallery: interactedWithGalleryRef.current,
      downloadedPdf: extra?.downloadedPdf,
      sectionsViewed: Array.from(sectionsViewedRef.current),
      clickedCtas: Array.from(clickedCtasRef.current),
      interactionEvent: { type, label },
    });
  };

  // Telemetría en tiempo real
  useEffect(() => {
    if (!property) return;
    const ctx = extractTelemetryUrlContext(assignedAdvisor?.name || property.asesorNombre);
    const propertyId = property.id;
    const propertyRef = property.ref;
    const propertyTitle = property.title;
    const propertyPrice = property.priceUsd || property.priceCrc;
    const propertyImage = mediaInfo.coverPhoto;

    lastHeartbeatTsRef.current = Date.now();

    sendTelemetryHeartbeat({
      ...ctx,
      propertyId,
      propertyRef,
      propertyTitle,
      propertyPrice,
      propertyImage,
      durationSeconds: 0,
      photosViewed: Math.max(1, viewedPhotosRef.current.size),
      interactedWithGallery: interactedWithGalleryRef.current,
      sectionsViewed: Array.from(sectionsViewedRef.current),
      clickedCtas: Array.from(clickedCtasRef.current),
    });

    const flushElapsedDwell = () => {
      const now = Date.now();
      const elapsedSec = Math.min(30, Math.max(0, Math.round((now - lastHeartbeatTsRef.current) / 1000)));
      lastHeartbeatTsRef.current = now;
      if (elapsedSec <= 0) return;
      sendTelemetryHeartbeat({
        ...ctx,
        propertyId,
        propertyRef,
        propertyTitle,
        propertyPrice,
        propertyImage,
        durationSeconds: elapsedSec,
        photosViewed: Math.max(1, viewedPhotosRef.current.size),
        interactedWithGallery: interactedWithGalleryRef.current,
        sectionsViewed: Array.from(sectionsViewedRef.current),
        clickedCtas: Array.from(clickedCtasRef.current),
      });
    };

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        lastHeartbeatTsRef.current = Date.now();
        return;
      }
      flushElapsedDwell();
    }, 5000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushElapsedDwell();
      } else {
        lastHeartbeatTsRef.current = Date.now();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      flushElapsedDwell();
    };
  }, [property?.id, property?.ref, mediaInfo.coverPhoto]);

  useEffect(() => {
    if (!property || typeof IntersectionObserver === 'undefined') return;
    const targets: Array<{ el: HTMLElement | null; key: string; label: string }> = [
      { el: gallerySectionRef.current, key: 'GALERIA_FOTOS', label: 'Exploró sección multimedia/galería' },
      { el: specsSectionRef.current, key: 'INFORMACION_TECNICA', label: 'Revisó detalle del inmueble' },
      { el: heroDescRef.current, key: 'DESCRIPCION', label: 'Leyó descripción de la propiedad' },
      { el: mapSectionRef.current, key: 'MAPA_UBICACION', label: 'Consultó el mapa de ubicación en Google Maps' },
      { el: ctaSectionRef.current, key: 'SECCION_AGENDAR_VISITA', label: 'Llegó a sección de contacto y visita' },
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.2) {
            const match = targets.find((t) => t.el === entry.target);
            if (match && !sentSectionsRef.current.has(match.key)) {
              sentSectionsRef.current.add(match.key);
              trackInteraction(match.key, match.label, false);
            }
          }
        });
      },
      { threshold: [0.2] }
    );
    targets.forEach((t) => {
      if (t.el) observer.observe(t.el);
    });
    return () => observer.disconnect();
  }, [property?.id, mode]);

  const isPublicVisitor = React.useMemo(() => {
    if (typeof window === 'undefined') return false;
    const sp = new URLSearchParams(window.location.search);
    return Boolean(sp.get('trk') || sp.get('ref_src') || sp.get('cli') || sp.get('cid'));
  }, []);

  const agentPhoneClean = (assignedAdvisor.phoneWhatsapp || assignedAdvisor.phone || '').replace(/[^0-9]/g, '') || '50670255586';
  const agencyPhoneClean = (settings?.generalWhatsapp || assignedAdvisor.phoneWhatsapp || assignedAdvisor.phone || '').replace(/[^0-9]/g, '') || '50670255586';

  const isBranded = mode === 'branded' || mode === 'agency_only';
  const isAgencyOnly = mode === 'agency_only';
  const isColegaje = mode === 'colegaje' || mode === 'whitelabel';
  const isRental = isPropertyRentalOnly(property);
  const isHybrid = isPropertyHybridSaleRent(property);
  const commercialModality = resolvePropertyCommercialModality(property);
  const acceptsFinancing = doesPropertyAcceptFinancing(property);
  const modalityMeta = getCommercialModalityMeta(commercialModality, isEn, acceptsFinancing);

  const exchangeData = useExchangeRate();
  const { rate: exchangeRate, saleUsd, saleCrc, rentUsd, rentCrc } = resolvePropertyDualPrices(property, exchangeData);
  const typology = analyzePropertyTypology(property, exchangeRate);
  const cashFormalization = calculateCostaRicaCashFormalization(
    saleUsd,
    exchangeRate,
    property.condicionesFondosPropios?.traspasoPagadoPor || 'COMPRADOR_100'
  );

  const priceMainText = isRental
    ? `US$ ${(rentUsd || property.priceUsd || 0).toLocaleString()} / ${isEn ? 'mo' : 'mes'}`
    : property.currencyPrimary === 'CRC'
    ? `₡${saleCrc.toLocaleString()}`
    : `US$ ${saleUsd.toLocaleString()}`;

  const priceSubText = isRental
    ? `≈ ₡${(rentCrc || 0).toLocaleString()} CRC / ${isEn ? 'mo' : 'mes'}`
    : property.currencyPrimary === 'CRC'
    ? `≈ US$ ${saleUsd.toLocaleString()} USD`
    : `≈ ₡${saleCrc.toLocaleString()} CRC`;

  const allImages = mediaInfo.cleanPhotos;
  const shareUrl = getPropertyShareUrl(property, mode, settings?.customDomain);
  const touchStartXRef = React.useRef<number | null>(null);

  const statusLabel =
    property.status === 'RESERVED'
      ? isEn ? 'Reserved' : 'Reservada'
      : property.status === 'UNDER_CONTRACT'
      ? isEn ? 'Under Option' : 'En Opción'
      : isEn ? 'Available' : 'Disponible';

  const detailRows: Array<{ label: string; value: string }> = [
    { label: isEn ? 'Status' : 'Estado', value: statusLabel },
    { label: isEn ? 'Country' : 'País', value: 'Costa Rica' },
    { label: isEn ? 'Province' : 'Provincia', value: property.provincia || (property.location?.split(',').pop()?.trim() || 'Costa Rica') },
    { label: isEn ? 'City / Zone' : 'Cantón / Zona', value: [property.canton, property.distrito || property.zone].filter(Boolean).join(', ') || property.location || '-' },
    { label: isEn ? 'Property Type' : 'Tipo de inmueble', value: isEn ? (property.categoryEn || typology.styleLabelEn || property.category) : (property.category || typology.styleLabel) },
    { label: isEn ? 'Business' : 'Negocio', value: modalityMeta.shortLabel || localized.operation },
  ];
  if (property.constructionM2 && Number(property.constructionM2) > 0) {
    detailRows.push({ label: isEn ? 'Built Area' : 'Área Construida', value: `${Number(property.constructionM2).toLocaleString()} m²` });
  }
  if (property.lotM2 && Number(property.lotM2) > 0) {
    detailRows.push({ label: isEn ? 'Land / Lot Area' : 'Área Terreno', value: `${Number(property.lotM2).toLocaleString()} m²` });
  }
  if (!typology.isPureLot) {
    if (property.bedrooms !== undefined && property.bedrooms !== null && String(property.bedrooms) !== '' && String(property.bedrooms) !== '0') {
      detailRows.push({ label: isEn ? 'Bedrooms' : 'Habitaciones / Alcobas', value: String(property.bedrooms) });
    }
    if (property.bathrooms !== undefined && property.bathrooms !== null && String(property.bathrooms) !== '' && String(property.bathrooms) !== '0') {
      detailRows.push({ label: isEn ? 'Bathrooms' : 'Baños', value: String(property.bathrooms) });
    }
  }
  if (typology.parkingCount > 0 || (property.parking && String(property.parking) !== '0')) {
    detailRows.push({
      label: isEn ? 'Parking Spaces' : 'Parqueos',
      value: typology.parkingCount > 0 ? `${typology.parkingCount}` : String(property.parking),
    });
  }
  if (property.cuotaCondominalUsd && Number(property.cuotaCondominalUsd) > 0) {
    detailRows.push({
      label: isEn ? 'HOA / Condo Fee' : 'Cuota Condominal',
      value: `US$ ${Number(property.cuotaCondominalUsd).toLocaleString()}/mes`,
    });
  }
  detailRows.push({ label: isEn ? 'Code / Reference' : 'Código / Referencia', value: property.ref || property.id });

  const featuresList = extractContextualPropertyFeatures(property, isEn ? 'en' : 'es');
  const effectiveDescription = sanitizeDescriptionForMode(localized.description, mode);

  const handlePrevSlide = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (allImages.length <= 1) return;
    setCurrentImgIndex((p) => (p - 1 + allImages.length) % allImages.length);
  };

  const handleNextSlide = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (allImages.length <= 1) return;
    setCurrentImgIndex((p) => (p + 1) % allImages.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches && e.touches.length > 0) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || !e.changedTouches || e.changedTouches.length === 0) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) > 40 && allImages.length > 1) {
      setCurrentImgIndex((p) => (deltaX < 0 ? (p + 1) % allImages.length : (p - 1 + allImages.length) % allImages.length));
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyMapUrl = () => {
    navigator.clipboard.writeText(geoInfo.googleMapsUrl);
    setMapCopied(true);
    setTimeout(() => setMapCopied(false), 2200);
  };

  const handleShareWhatsApp = () => {
    const { waUrl } = generateWhatsAppShareData(property, mode, undefined, {
      agencyName,
      advisorName: assignedAdvisor.name,
      advisorPhone: assignedAdvisor.phoneWhatsapp || assignedAdvisor.phone,
      advisorRole: assignedAdvisor.role,
      customDomain: settings?.customDomain,
    });
    openWhatsAppUrl(waUrl);
  };

  const handleContactAdvisorWhatsApp = (purpose: 'visita' | 'consulta') => {
    trackInteraction(
      purpose === 'visita' ? 'CTA_AGENDAR_VISITA' : 'CTA_WHATSAPP_DIRECTO',
      purpose === 'visita' ? 'Clic en Agendar Visita (Ficha Web)' : 'Clic en WhatsApp Directo (Ficha Web)',
      true
    );
    const waUrl = getPropertyAdvisorWhatsappUrl(property, assignedAdvisor, language, purpose);
    openWhatsAppUrl(waUrl);
  };

  const handleCaptureVisitorPhone = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = visitorPhone.replace(/\D/g, '');
    if (clean.length < 8) return;
    const finalPhone = clean.length === 8 ? `506${clean}` : clean;

    setIsCapturingPhone(true);
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('bf_user_phone', finalPhone);
      if (typeof localStorage !== 'undefined') localStorage.setItem('bf_user_phone', finalPhone);

      clickedCtasRef.current.add('CAPTURA_TELEFONO');
      sendTelemetryHeartbeat({
        propertyId: property.id,
        propertyRef: property.ref,
        propertyTitle: property.title,
        propertyPrice: property.priceUsd || property.priceCrc,
        propertyImage: mediaInfo.coverPhoto,
        clientTelefono: finalPhone,
        clientNombre: `Prospecto Web (${finalPhone})`,
        channel: 'WHATSAPP',
        durationSeconds: 15,
        photosViewed: Math.max(1, viewedPhotosRef.current.size),
        interactedWithGallery: interactedWithGalleryRef.current,
        sectionsViewed: Array.from(sectionsViewedRef.current),
        clickedCtas: Array.from(clickedCtasRef.current),
        interactionEvent: { type: 'CAPTURA_TELEFONO', label: 'Dejó su WhatsApp en la ficha web' },
        asesor: assignedAdvisor?.name || property.asesorNombre,
      });

      setPhoneCaptureSuccess(true);
      const waMsg = `Hola ${assignedAdvisor.name}, estuve revisando la ficha de ${property.title} (Ref: ${property.ref}) y solicito coordinar una visita a mi WhatsApp (+${finalPhone}).`;
      openWhatsAppUrl(buildWhatsAppUrl(agentPhoneClean, waMsg));
    } catch (_) {}
    setIsCapturingPhone(false);
  };

  const handleDownloadHtml = async () => {
    try {
      setIsDownloadingHtml(true);
      trackInteraction('DESCARGAR_FICHA', 'Descargó ficha entregable HTML', false, { downloadedPdf: true });
      await downloadPropertyHtmlFile(property, mode, {
        agencyName,
        agentName: assignedAdvisor.name,
        agentPhone: assignedAdvisor.phoneWhatsapp || assignedAdvisor.phone,
        agentEmail: assignedAdvisor.email || settings?.contactEmail,
        agencyPhone: settings?.generalWhatsapp || assignedAdvisor.phoneWhatsapp || assignedAdvisor.phone,
        agencyEmail: settings?.contactEmail || assignedAdvisor.email,
        logoUrl: settings?.logoUrl,
        lang: language as 'es' | 'en',
      });
    } catch (e) {
      console.error('Error al descargar ficha HTML:', e);
    } finally {
      setIsDownloadingHtml(false);
    }
  };

  const scrollToMap = () => {
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-800 pb-24" id="property-html-dossier">
      {/* Barra Superior de Controles (Solo oculta el selector de modos si el enlace entró explícitamente como Colegaje para un cliente final) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 py-2.5 sm:px-6 shadow-xs print:hidden">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                title={isEn ? 'Back to Portal' : 'Volver al Portal'}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold bg-[#084887] text-white px-2 py-0.5 rounded">
                  REF: {property.ref}
                </span>
                {!isColegaje && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    {isEn ? '⭐ Official Brand' : '⭐ Marca Oficial'}
                  </span>
                )}
              </div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[220px] sm:max-w-md mt-0.5">
                {localized.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-1.5">
            {!(isColegaje && isPublicVisitor) && (
              <div className="bg-slate-100 p-0.5 rounded-lg border border-slate-200 flex items-center text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMode('branded')}
                  className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 cursor-pointer ${
                    mode === 'branded'
                      ? 'bg-[#084887] text-white font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Ficha Oficial con Marca y Asesor"
                >
                  <BadgeCheck className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Official Brand' : 'Marca Oficial'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('agency_only')}
                  className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 cursor-pointer ${
                    mode === 'agency_only'
                      ? 'bg-[#084887] text-white font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Ficha Institucional de Agencia"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isEn ? 'Agency' : 'Institucional'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('colegaje')}
                  className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 cursor-pointer ${
                    isColegaje
                      ? 'bg-emerald-600 text-white font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Modo Corredor para Colegaje (Sin marca, sin teléfono, sin correo)"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Broker MLS' : 'Modo Corredor'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="bg-[#25D366] hover:bg-[#1EBE5D] text-slate-950 px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              disabled={isDownloadingHtml}
              className="bg-slate-800 hover:bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              {isDownloadingHtml ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden md:inline">{isEn ? 'Preparing...' : 'Generando...'}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden md:inline">{isEn ? 'Download .HTML' : 'Descargar .HTML'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer border border-slate-300"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden lg:inline">{copied ? (isEn ? 'Copied!' : '¡Copiado!') : (isEn ? 'Copy Link' : 'Copiar Link')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenedor Principal Estilo Wasi */}
      <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
        {/* Encabezado Institucional (Exclusivo para Marca Oficial / Agencia; oculto en modo sin marca) */}
        {!isColegaje && (
          <div className="bg-white rounded-2xl border border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3.5 min-w-0">
              {isBranded && settings?.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={agencyName}
                  className="max-h-11 max-w-[150px] object-contain rounded-lg"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-[#084887] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                  {(agencyName || 'BF').substring(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#084887] truncate">
                  {agencyName}
                </h1>
                <p className="text-xs text-slate-500 truncate">
                  {isAgencyOnly
                    ? isEn
                      ? 'Official Institutional Property Sheet'
                      : 'Ficha Oficial Institucional de Propiedad'
                    : isEn
                    ? `Official Property Dossier • ${assignedAdvisor.name}`
                    : `Ficha Oficial de Propiedad • ${assignedAdvisor.name}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-3 py-1 rounded-full border bg-amber-50 text-amber-800 border-amber-200">
                {isEn ? '⭐ Verified Official Sheet' : '⭐ Ficha Oficial Verificada'}
              </span>
            </div>
          </div>
        )}

        {/* Grilla Estilo Wasi (100% Ancho Completo en modo sin marca / 8+4 cols en Marca Oficial) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* COLUMNA PRINCIPAL */}
          <main className={`${isColegaje ? 'lg:col-span-12' : 'lg:col-span-8'} bg-white rounded-2xl border border-slate-200 p-4 sm:p-7 shadow-xs space-y-7`}>
            {/* Título y Ubicación */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-1">
                <MapPin className="w-3.5 h-3.5 text-[#F58A07] shrink-0" />
                <span>{geoInfo.displayAddress}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#084887] pb-3 border-b-2 border-[#084887] leading-snug">
                {localized.title}
              </h2>
            </div>

            {/* 1. PESTAÑAS MULTIMEDIA ESTILO WASI (Video primero si existe; Imagen de Portada si no tiene video) */}
            <div ref={gallerySectionRef}>
              <div className="flex items-center flex-wrap gap-1 border-b-2 border-[#084887]">
                {mediaInfo.hasVideo && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMediaTab('video');
                      trackInteraction('VIDEO_TOUR', 'Abrió pestaña de Video en Ficha Web');
                    }}
                    className={`px-4 py-2 rounded-t-lg text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer ${
                      activeMediaTab === 'video'
                        ? 'bg-[#084887] text-white'
                        : 'bg-[#F58A07] text-white hover:brightness-105'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Property Video' : 'Video de la Propiedad'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveMediaTab('gallery')}
                  className={`px-4 py-2 rounded-t-lg text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer ${
                    !mediaInfo.hasVideo || activeMediaTab === 'gallery'
                      ? 'bg-[#084887] text-white'
                      : 'bg-[#F58A07] text-white hover:brightness-105'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>
                    {mediaInfo.hasVideo
                      ? isEn
                        ? `Gallery (${allImages.length})`
                        : `Galería (${allImages.length})`
                      : isEn
                      ? `Cover & Gallery (${allImages.length})`
                      : `Portada & Galería (${allImages.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={scrollToMap}
                  className="ml-auto px-3.5 py-2 rounded-t-lg text-xs font-bold uppercase tracking-wider bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#084887]" />
                  <span>{isEn ? 'Map' : 'Mapa'}</span>
                </button>
              </div>

              {/* Visor Principal */}
              <div className="relative bg-slate-950 rounded-b-xl overflow-hidden border border-t-0 border-slate-200">
                <span className="absolute top-3 left-3 z-20 bg-[#F58A07] text-white text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded shadow-md pointer-events-none">
                  {statusLabel} • {modalityMeta.shortLabel || localized.operation}
                </span>

                {mediaInfo.hasVideo && activeMediaTab === 'video' ? (
                  <div>
                    <div className="relative aspect-video max-h-[520px] min-h-[260px] w-full bg-black flex items-center justify-center overflow-hidden">
                      {mediaInfo.primaryVideoType === 'youtube' && mediaInfo.youtubeEmbedUrl ? (
                        <iframe
                          src={mediaInfo.youtubeEmbedUrl}
                          title={localized.title}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={mediaInfo.primaryVideoUrl}
                          poster={mediaInfo.coverPhoto}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-contain bg-black"
                        />
                      )}
                    </div>
                    <div className="bg-slate-900 text-slate-200 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
                      <span>🎥 {isEn ? 'Property video tour' : 'Recorrido en video de la propiedad'}</span>
                      <button
                        type="button"
                        onClick={() => setActiveMediaTab('gallery')}
                        className="text-amber-400 hover:underline font-bold cursor-pointer"
                      >
                        {isEn ? `View ${allImages.length} HD Photos →` : `Ver Portada y ${allImages.length} Fotos HD →`}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div
                      className="relative aspect-[16/10] max-h-[520px] w-full bg-slate-950 flex items-center justify-center overflow-hidden select-none"
                      onTouchStart={handleTouchStart}
                      onTouchEnd={handleTouchEnd}
                    >
                      <div
                        className="absolute inset-0 bg-cover bg-center blur-2xl scale-110 opacity-30 pointer-events-none"
                        style={{ backgroundImage: `url(${allImages[currentImgIndex] || mediaInfo.coverPhoto})` }}
                      />
                      <img
                        src={allImages[currentImgIndex] || mediaInfo.coverPhoto}
                        alt={`${localized.title} - ${currentImgIndex + 1}`}
                        className="relative z-10 w-full h-full object-contain cursor-zoom-in"
                        onClick={() => {
                          trackInteraction('LIGHTBOX_HD', 'Amplió fotografía en pantalla completa');
                          setActiveLightboxImg(allImages[currentImgIndex] || mediaInfo.coverPhoto);
                        }}
                      />

                      {allImages.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={handlePrevSlide}
                            aria-label="Anterior"
                            className="absolute left-3 top-1/2 -translate-y-1/2 bg-slate-900/80 hover:bg-slate-900 text-white border border-white/25 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition shadow-lg z-20 cursor-pointer"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={handleNextSlide}
                            aria-label="Siguiente"
                            className="absolute right-3 top-1/2 -translate-y-1/2 bg-slate-900/80 hover:bg-slate-900 text-white border border-white/25 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition shadow-lg z-20 cursor-pointer"
                          >
                            <ChevronLeft className="w-5 h-5 rotate-180" />
                          </button>
                        </>
                      )}

                      <span className="absolute bottom-3 left-3 bg-slate-900/80 text-white px-2.5 py-1 rounded-md text-xs font-mono font-bold border border-white/15 z-10">
                        {currentImgIndex + 1} / {allImages.length}
                        {currentImgIndex === 0 ? (isEn ? ' • Cover' : ' • Portada') : ''}
                      </span>

                      <button
                        type="button"
                        onClick={() => setActiveLightboxImg(allImages[currentImgIndex] || mediaInfo.coverPhoto)}
                        className="absolute bottom-3 right-3 bg-slate-900/80 hover:bg-slate-900 text-white px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 border border-white/15 transition cursor-pointer z-20"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Enlarge' : 'Ampliar'}</span>
                      </button>
                    </div>

                    {/* Tira Fotorama de Miniaturas (Estilo Wasi) */}
                    {allImages.length > 1 && (
                      <div className="flex overflow-x-auto gap-2 p-2.5 bg-slate-50 border-t border-slate-200 snap-x">
                        {allImages.map((img, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setCurrentImgIndex(idx)}
                            className={`h-14 w-20 sm:h-16 sm:w-24 rounded-lg overflow-hidden shrink-0 snap-start border-2 transition cursor-pointer ${
                              currentImgIndex === idx
                                ? 'border-[#F58A07] opacity-100 shadow-xs'
                                : 'border-transparent opacity-60 hover:opacity-95'
                            }`}
                          >
                            <img src={img} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 2. FRANJA DE PRECIO Y MODALIDAD (ESTILO WASI) */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-[#F58A07]">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                  {isRental ? (isEn ? 'Monthly Rent' : 'Precio de Alquiler') : isEn ? 'Sale Price' : 'Precio de Venta'}
                </span>
                <div className="text-2xl sm:text-3xl font-black text-[#F58A07] tracking-tight mt-0.5">
                  {priceMainText}
                </div>
                <div className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">{priceSubText}</div>
                {isHybrid && rentUsd > 0 && (
                  <div className="text-xs font-bold text-emerald-700 mt-1">
                    • {isEn ? 'Rental option:' : 'Opción Alquiler:'} US$ {rentUsd.toLocaleString()}/{isEn ? 'mo' : 'mes'}
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:items-end gap-1.5">
                <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  {isRental
                    ? isEn ? '🔑 Residential / Commercial Lease' : '🔑 Alquiler Disponible'
                    : acceptsFinancing
                    ? isEn ? '🏦 Accepts Bank Loan or Cash' : '🏦 Admite Financiamiento Bancario o Contado'
                    : isEn ? '💵 Own Funds Cash Purchase' : '💵 Compra con Fondos Propios (Contado)'}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {isEn ? 'Ref. Rate:' : 'TC Ref.:'} ₡{exchangeRate.toFixed(2)} CRC • Cód: {property.ref}
                </span>
              </div>
            </div>

            {/* Desglose Contado si es solo fondos propios */}
            {!isRental && !acceptsFinancing && cashFormalization.priceUsd > 0 && (
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 space-y-2">
                <div className="font-extrabold uppercase tracking-wide text-emerald-800">
                  💵 {isEn ? 'Estimated Closing Costs in Costa Rica (Own Funds)' : 'Estimación de Gastos de Traspaso y Formalización CR'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono">
                  <div>• {isEn ? 'Transfer Tax (1.5%):' : 'Traspaso (1.5%):'} <strong>+US$ {cashFormalization.transferTaxUsd.toLocaleString()}</strong></div>
                  <div>• {isEn ? 'Registry Stamps:' : 'Timbres:'} <strong>+US$ {cashFormalization.registryStampsUsd.toLocaleString()}</strong></div>
                  <div>• {isEn ? 'Legal + VAT:' : 'Honorarios + IVA:'} <strong>+US$ {cashFormalization.legalTotalUsd.toLocaleString()}</strong></div>
                </div>
                <div className="pt-1.5 border-t border-emerald-200 font-bold">
                  ✅ {isEn ? 'Total Cash Outlay:' : 'Total Estimado Contado:'} US$ {cashFormalization.totalCashOutlayUsd.toLocaleString()} (≈ ₡{cashFormalization.totalCashOutlayCrc.toLocaleString()})
                </div>
              </div>
            )}

            {/* 3. DETALLE DEL INMUEBLE (CUADRÍCULA DE 3 COLUMNAS IDÉNTICA A WASI) */}
            <section ref={specsSectionRef} className="space-y-4">
              <div className="border-b-2 border-[#084887] pb-2 flex items-center justify-between">
                <h3 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-[#084887]">
                  {isEn ? 'Property Details' : 'Detalle del Inmueble'}
                </h3>
                <span className="text-xs font-mono text-slate-400">Ref: {property.ref}</span>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs sm:text-[13px]">
                {detailRows.map((row, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2 bg-slate-50 border border-slate-100 px-3 py-2 rounded-lg text-slate-800"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F58A07] shrink-0" />
                    <span className="truncate">
                      <strong className="text-slate-900">{row.label}:</strong> {row.value}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* 4. CARACTERÍSTICAS DEL INMUEBLE (EXTRAÍDAS AUTOMÁTICAMENTE DEL CONTEXTO DE LA DESCRIPCIÓN) */}
            {featuresList.length > 0 && (
              <section className="space-y-4">
                <div className="border-b-2 border-[#084887] pb-2">
                  <h3 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-[#084887]">
                    {isEn ? 'Features & Characteristics' : 'Características del Inmueble'}
                  </h3>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-2.5 gap-x-4 text-xs sm:text-[13.5px] text-slate-700">
                  {featuresList.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#F58A07] font-extrabold shrink-0">✔</span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* 5. DESCRIPCIÓN ADICIONAL */}
            <section className="space-y-3">
              <div className="border-b-2 border-[#084887] pb-2">
                <h3 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-[#084887]">
                  {isEn ? 'Additional Description' : 'Descripción Adicional'}
                </h3>
              </div>
              <div
                ref={heroDescRef}
                className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words"
              >
                {effectiveDescription ||
                  (isEn
                    ? 'Real estate property located in Costa Rica.'
                    : 'Inmueble ubicado en Costa Rica.')}
              </div>
            </section>

            {/* 6. MAPA DE UBICACIÓN INTERACTIVO DE GOOGLE MAPS (ESTILO WASI) */}
            <section ref={mapSectionRef} id="dossier-map-section" className="pt-1">
              <div className="flex items-center justify-between flex-wrap gap-2 border-b-2 border-[#084887]">
                <div className="px-4 py-2 rounded-t-lg bg-[#084887] text-white text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#F58A07]" />
                  <span>{isEn ? 'Location Map (Google Maps)' : 'Mapa de Ubicación (Google Maps)'}</span>
                </div>
              </div>

              <div className="border border-t-0 border-slate-200 rounded-b-xl overflow-hidden bg-slate-100">
                <div className="relative w-full h-72 sm:h-80 bg-slate-200">
                  <iframe
                    title={isEn ? `Location of ${localized.title}` : `Mapa de ubicación de ${localized.title}`}
                    src={isEn ? geoInfo.embedUrlEn : geoInfo.embedUrlEs}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>

                <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="text-slate-700 font-semibold flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#084887] shrink-0" />
                    <span>{geoInfo.displayAddress}</span>
                    {geoInfo.hasExactCoords && (
                      <span className="text-[11px] font-mono text-slate-400">
                        ({geoInfo.lat.toFixed(5)}, {geoInfo.lng.toFixed(5)})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={geoInfo.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackInteraction('ABRIR_GOOGLE_MAPS', 'Abrió ubicación en Google Maps', true)}
                      className="px-3 py-1.5 rounded-lg bg-[#084887] hover:bg-[#063768] text-white font-bold flex items-center gap-1.5 transition"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Google Maps</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>

                    <a
                      href={geoInfo.wazeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackInteraction('ABRIR_WAZE', 'Abrió navegación en Waze', true)}
                      className="px-3 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-200 font-bold flex items-center gap-1.5 transition"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Waze</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleCopyMapUrl}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold flex items-center gap-1 transition cursor-pointer"
                    >
                      {mapCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{mapCopied ? (isEn ? 'Copied' : 'Copiado') : (isEn ? 'Copy Pin' : 'Copiar Pin')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </main>

          {/* COLUMNA LATERAL DERECHA STICKY (4/12): EXCLUSIVA PARA MARCA OFICIAL / AGENCIA */}
          {isBranded && (
            <aside ref={ctaSectionRef} className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-[#084887] text-white px-5 py-3.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider">
                    {isAgencyOnly
                      ? isEn ? 'Contact Official Agency' : 'Contacte a la Agencia Oficial'
                      : isEn ? 'Contact Property Advisor' : 'Contacte al Asesor a Cargo'}
                  </h3>
                </div>

                <div className="p-5 space-y-4">
                  {!isAgencyOnly ? (
                    <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100">
                      <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-[#084887] bg-[#084887] text-white font-extrabold flex items-center justify-center text-base shrink-0">
                        {assignedAdvisor?.photoUrl ? (
                          <img
                            src={assignedAdvisor.photoUrl}
                            alt={assignedAdvisor.name || 'Asesor'}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          (assignedAdvisor?.name || 'BF').trim().substring(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 truncate">{assignedAdvisor.name}</div>
                        <div className="text-xs text-slate-500 truncate">
                          {isEn
                            ? assignedAdvisor.roleEn || autoTranslateToEnglishSync(assignedAdvisor.role || 'Real Estate Advisor')
                            : assignedAdvisor.role || agencyName}
                        </div>
                        <div className="text-xs font-mono font-bold text-[#084887] mt-1">
                          📱 {assignedAdvisor.phone || '+506 7025-5586'}
                        </div>
                        {(assignedAdvisor.email || settings?.contactEmail) && (
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            ✉️ {assignedAdvisor.email || settings?.contactEmail}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="pb-4 border-b border-slate-100 space-y-1">
                      <div className="text-sm font-extrabold text-slate-900">{agencyName}</div>
                      <div className="text-xs font-mono font-bold text-[#084887]">
                        📱 {settings?.generalWhatsapp || assignedAdvisor.phone || '+506 7025-5586'}
                      </div>
                      {settings?.contactEmail && (
                        <div className="text-xs text-slate-500">✉️ {settings.contactEmail}</div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => handleContactAdvisorWhatsApp('consulta')}
                      className="w-full py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
                    >
                      <Send className="w-4 h-4" />
                      <span>{isEn ? 'Direct WhatsApp Inquiry' : 'Consultar por WhatsApp Directo'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleContactAdvisorWhatsApp('visita')}
                      className="w-full py-3 px-4 rounded-xl bg-[#084887] hover:bg-[#063666] text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" />
                      <span>{isEn ? 'Schedule Property Showing' : 'Agendar Visita a la Propiedad'}</span>
                    </button>

                    <a
                      href={`tel:${isAgencyOnly ? agencyPhoneClean : agentPhoneClean}`}
                      onClick={() => trackInteraction('CTA_LLAMAR', 'Clic en Llamar desde Ficha', true)}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition border border-slate-200"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Call Now' : 'Llamar por Teléfono'}</span>
                    </a>

                    {(assignedAdvisor.email || settings?.contactEmail) && (
                      <a
                        href={`mailto:${assignedAdvisor.email || settings?.contactEmail}?subject=${encodeURIComponent(
                          `Consulta Propiedad ${property.ref} - ${property.title}`
                        )}`}
                        className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center gap-2 transition border border-slate-200"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Send Email' : 'Enviar Correo'}</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center gap-2 transition border border-slate-200 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Print / Save PDF' : 'Ficha PDF / Imprimir'}</span>
                    </button>
                  </div>
                </div>

                {/* Captura rápida de WhatsApp en Marca Oficial */}
                <div className="bg-slate-50 border-t border-slate-200 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800">
                    {isEn ? 'Receive full dossier on your WhatsApp:' : '¿Desea recibir planos y detalles en su WhatsApp?'}
                  </div>
                  {phoneCaptureSuccess ? (
                    <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{isEn ? 'Connected via WhatsApp!' : '¡Conectando con el asesor!'}</span>
                    </div>
                  ) : (
                    <form onSubmit={handleCaptureVisitorPhone} className="flex items-center gap-1.5">
                      <input
                        type="tel"
                        inputMode="tel"
                        value={visitorPhone}
                        onChange={(e) => setVisitorPhone(e.target.value)}
                        placeholder="+506 8888-8888"
                        className="flex-1 px-3 py-2 bg-white border border-slate-300 focus:border-[#084887] rounded-lg text-xs text-slate-900 font-mono outline-none"
                        required
                      />
                      <button
                        type="submit"
                        disabled={isCapturingPhone}
                        className="px-3 py-2 bg-[#F58A07] hover:brightness-105 text-white font-extrabold text-xs rounded-lg cursor-pointer shrink-0"
                      >
                        {isEn ? 'Send' : 'Enviar'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* Pie de Documento con Botones de Mapa y Guardar/Imprimir PDF */}
        <footer className="bg-white rounded-2xl border border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-xs print:hidden">
          <div className="text-xs text-slate-500 font-semibold">
            {isColegaje
              ? `${isEn ? 'Property Reference:' : 'Referencia del Inmueble:'} ${property.ref} • ${
                  isEn ? 'Specifications subject to verification.' : 'Especificaciones sujetas a verificación.'
                }`
              : `${agencyName} • Ref: ${property.ref}`}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={scrollToMap}
              className="px-3.5 py-2 rounded-xl bg-[#084887] hover:bg-[#063666] text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{isEn ? 'Location Map' : 'Mapa de Ubicación'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer border border-slate-200"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isEn ? 'Save / Print PDF' : 'Guardar / Imprimir en PDF'}</span>
            </button>
          </div>
        </footer>
      </div>

      {/* Lightbox Pantalla Completa */}
      {activeLightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 select-none"
          onClick={() => setActiveLightboxImg(null)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <button
            type="button"
            onClick={() => setActiveLightboxImg(null)}
            className="absolute top-4 right-4 bg-white text-black rounded-full p-2.5 hover:bg-neutral-200 transition cursor-pointer shadow-lg z-30"
          >
            <X className="w-5 h-5" />
          </button>

          {allImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const nextIdx = (currentImgIndex - 1 + allImages.length) % allImages.length;
                  setCurrentImgIndex(nextIdx);
                  setActiveLightboxImg(allImages[nextIdx]);
                }}
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 bg-black/80 hover:bg-black text-white border border-white/30 w-12 h-12 rounded-full flex items-center justify-center transition shadow-2xl z-30 cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const nextIdx = (currentImgIndex + 1) % allImages.length;
                  setCurrentImgIndex(nextIdx);
                  setActiveLightboxImg(allImages[nextIdx]);
                }}
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 bg-black/80 hover:bg-black text-white border border-white/30 w-12 h-12 rounded-full flex items-center justify-center transition shadow-2xl z-30 cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6 rotate-180" />
              </button>
              <span className="absolute bottom-5 left-1/2 -translate-x-1/2 bg-black/80 text-white px-3 py-1 rounded-full text-xs font-mono font-bold border border-white/20 z-30">
                {currentImgIndex + 1} / {allImages.length}
              </span>
            </>
          )}

          <img
            src={allImages[currentImgIndex] || activeLightboxImg}
            alt="Vista ampliada"
            className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Barra Inferior Móvil (Solo en Marca Oficial) */}
      {isBranded && (
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-2.5 shadow-[0_-6px_20px_rgba(15,23,42,0.08)] lg:hidden print:hidden">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#F58A07] truncate">{priceMainText}</div>
              <div className="text-[11px] text-slate-600 truncate">{localized.title}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleContactAdvisorWhatsApp('visita')}
                className="px-3.5 py-2 rounded-xl bg-[#084887] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{isEn ? 'Visit' : 'Agendar'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleContactAdvisorWhatsApp('consulta')}
                className="px-3.5 py-2 rounded-xl bg-[#25D366] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
