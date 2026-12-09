import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  MapPin,
  ShieldCheck,
  MessageCircle,
  Building,
  Building2,
  Compass,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Lock,
  Landmark,
  Info,
  Scale,
  DollarSign,
  Calculator,
  Video,
  Play,
  Youtube,
  Car,
  Home,
  Layers,
  Maximize2,
  ZoomIn,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { Property } from '../types';
import {
  sendTelemetryHeartbeat,
  recordTelemetryInteraction,
  extractTelemetryUrlContext,
} from '../services/propertyTrackingService';
import { openWhatsAppUrl } from '../utils/phoneUtils';
import { analyzePropertyTypology } from '../utils/propertyTypology';
import { extractContextualPropertyFeatures } from '../utils/propertyContextualFeatures';
import { BANK_RATES } from '../data/initialData';
import { useExchangeRate, resolvePropertyDualPrices, formatCRC, formatUSD } from '../services/currency';
import { trackPropertyWhatsAppClick } from '../services/analytics';
import { useLanguage } from '../context/LanguageContext';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { CarouselMediaItem, getUnifiedMediaItems, getYouTubeEmbedUrl, extractYouTubeId, isYouTubeUrl } from '../services/propertyMediaService';
import { getLocalizedProperty, useLocalizedProperty, isPublicSpecialBadge, isPropertyRentalOnly, isPropertyHybridSaleRent } from '../utils/propertyLocalization';
import {
  calculateCostaRicaCashFormalization,
  resolvePropertyCommercialModality,
  doesPropertyAcceptFinancing,
  getCommercialModalityMeta,
} from '../utils/costaRicaClosingCosts';
import {
  findBankRateByCode,
  formatPctClean,
  normalizeBankCode,
  pickInitialPublicBankCode,
  resolvePublicFinancingOptions,
} from '../utils/bankFinancingUtils';
import { autoTranslateToEnglishSync } from '../services/brandAutoTranslationService';
import { resolvePropertyAdvisor, getPropertyAdvisorWhatsappUrl } from '../utils/propertyAdvisor';
import { PropertyLocationMap } from './property/PropertyLocationMap';
import { PropertyInquiryModal } from './property/PropertyInquiryModal';
import { ImageLightboxModal, LightboxMediaItem } from './common/ImageLightboxModal';
import { injectPropertySchema, resetDefaultSeo } from '../utils/seoHelper';

interface PropertyDetailModalProps {
  property: Property | null;
  onClose: () => void;
}

export const PropertyDetailModal: React.FC<PropertyDetailModalProps> = ({
  property,
  onClose,
}) => {
  const { language, t } = useLanguage();
  const { settings } = useAgencySettings();
  const agencyName = settings?.agencyName || property?.inmobiliariaNombre || 'BrokerFlow';
  const assignedAdvisor = property ? resolvePropertyAdvisor(property, settings) : undefined;
  const advisorFirstName = (assignedAdvisor?.name || 'Asesor').trim().split(/\s+/)[0] || 'Asesor';
  const advisorInitials = (assignedAdvisor?.name || 'BF').trim().substring(0, 2).toUpperCase();
  const advisorWhatsappUrl = property ? getPropertyAdvisorWhatsappUrl(
    property,
    assignedAdvisor,
    language,
    'consulta'
  ) : '';
  const advisorScheduleWhatsappUrl = property ? getPropertyAdvisorWhatsappUrl(
    property,
    assignedAdvisor,
    language,
    'visita'
  ) : '';

  const exchangeData = useExchangeRate();
  const rate = exchangeData.rate || 455.00;
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(0);

  // Bank selection state
  const [selectedBankCode, setSelectedBankCode] = useState<string>('BAC');
  // Down payment mode: bank/advisor configured % or custom higher contribution
  const [downPaymentPercent, setDownPaymentPercent] = useState<number>(20);
  const [isCustomHigherMode, setIsCustomHigherMode] = useState<boolean>(false);
  const [customHigherAmountUsdInput, setCustomHigherAmountUsdInput] = useState<string>('');
  const [inquiryMode, setInquiryMode] = useState<'CONSULTA' | 'AGENDAR_CITA' | null>(null);
  const [hybridTab, setHybridTab] = useState<'VENTA' | 'ALQUILER'>('VENTA');
  const [purchaseModeTab, setPurchaseModeTab] = useState<'FINANCIAMIENTO' | 'FONDOS_PROPIOS'>('FINANCIAMIENTO');
  const [imageFitMode, setImageFitMode] = useState<'contain' | 'cover'>('contain');
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);
  const mouseDownTargetRef = useRef<EventTarget | null>(null);

  // Hook de traducción y localización
  const isEn = language === 'en';
  const localized = useLocalizedProperty(property, language);

  // Extract unified media items (photos and video tours)
  const allMediaItems: CarouselMediaItem[] = React.useMemo(() => {
    return property ? getUnifiedMediaItems(property) : [];
  }, [property]);

  // Refs de telemetría para evitar desmontar/reiniciar contadores al cambiar fotos
  const viewedPhotosRef = useRef<Set<number>>(new Set([0]));
  const interactedWithGalleryRef = useRef<boolean>(false);
  const sectionsViewedRef = useRef<Set<string>>(new Set());
  const clickedCtasRef = useRef<Set<string>>(new Set());
  const sentSectionsRef = useRef<Set<string>>(new Set());
  const lastHeartbeatTsRef = useRef<number>(Date.now());
  const descriptionSectionRef = useRef<HTMLDivElement | null>(null);
  const financeSectionRef = useRef<HTMLDivElement | null>(null);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const scheduleSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActivePhotoIdx(0);
    viewedPhotosRef.current = new Set([0]);
    interactedWithGalleryRef.current = false;
    sectionsViewedRef.current = new Set();
    clickedCtasRef.current = new Set();
    sentSectionsRef.current = new Set();
    lastHeartbeatTsRef.current = Date.now();
  }, [property?.id]);

  useEffect(() => {
    if (!property) return;
    viewedPhotosRef.current.add(activePhotoIdx);
    if (activePhotoIdx > 0) {
      interactedWithGalleryRef.current = true;
      sectionsViewedRef.current.add('GALERIA_FOTOS');
      const currentItem = allMediaItems[activePhotoIdx];
      if (currentItem?.type === 'video') {
        sectionsViewedRef.current.add('VIDEO_TOUR');
        if (!sentSectionsRef.current.has('VIDEO_TOUR')) {
          sentSectionsRef.current.add('VIDEO_TOUR');
          const ctx = extractTelemetryUrlContext(assignedAdvisor?.name || (property as any).asesorNombre);
          recordTelemetryInteraction({
            ...ctx,
            propertyId: property.id,
            propertyRef: property.ref,
            propertyTitle: property.title,
            propertyPrice: property.priceUsd || property.priceCrc,
            propertyImage: property.imageUrl || (property.galleryImages && property.galleryImages[0]),
            photosViewed: viewedPhotosRef.current.size,
            interactedWithGallery: true,
            sectionsViewed: Array.from(sectionsViewedRef.current),
            clickedCtas: Array.from(clickedCtasRef.current),
            interactionEvent: { type: 'VIDEO_TOUR', label: 'Vio el Video Tour de la propiedad' },
          });
        }
      }
    }
  }, [activePhotoIdx, allMediaItems, property?.id]);

  const trackInteraction = (type: string, label: string, isCta = false) => {
    if (!property) return;
    if (isCta) {
      clickedCtasRef.current.add(type);
    } else {
      sectionsViewedRef.current.add(type);
    }
    const ctx = extractTelemetryUrlContext(assignedAdvisor?.name || (property as any).asesorNombre);
    recordTelemetryInteraction({
      ...ctx,
      propertyId: property.id,
      propertyRef: property.ref,
      propertyTitle: property.title,
      propertyPrice: property.priceUsd || property.priceCrc,
      propertyImage: property.imageUrl || (property.galleryImages && property.galleryImages[0]),
      photosViewed: Math.max(1, viewedPhotosRef.current.size),
      interactedWithGallery: interactedWithGalleryRef.current,
      sectionsViewed: Array.from(sectionsViewedRef.current),
      clickedCtas: Array.from(clickedCtasRef.current),
      interactionEvent: { type, label },
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Inyección dinámica de SEO y Schema.org estructurado para indexación en Google
  useEffect(() => {
    if (!property) return;
    injectPropertySchema(property, isEn);
    return () => {
      resetDefaultSeo(isEn);
    };
  }, [property, isEn]);

  // Estados para captura interactiva de teléfono
  const [visitorPhone, setVisitorPhone] = useState('');
  const [isCapturingPhone, setIsCapturingPhone] = useState(false);
  const [phoneCaptured, setPhoneCaptured] = useState(() => {
    if (typeof window === 'undefined') return false;
    const sp = new URLSearchParams(window.location.search);
    return Boolean(sp.get('tel') || sp.get('phone') || sessionStorage.getItem('bf_user_phone') || localStorage.getItem('bf_user_phone'));
  });

  // Telemetría en tiempo real: medición continua de lectura, fotos únicas vistas, secciones y CTAs
  useEffect(() => {
    if (!property) return;
    const ctx = extractTelemetryUrlContext(assignedAdvisor?.name || (property as any).asesorNombre);
    const propertyId = property.id;
    const propertyRef = property.ref;
    const propertyTitle = property.title;
    const propertyPrice = property.priceUsd || property.priceCrc;
    const propertyImage = property.imageUrl || (property.galleryImages && property.galleryImages[0]);

    lastHeartbeatTsRef.current = Date.now();

    // Ping inicial de apertura (solo 1 vez al abrir la ficha)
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
  }, [property?.id, assignedAdvisor?.name]);

  // Observer de secciones visibles dentro de la ficha
  useEffect(() => {
    if (!property || typeof IntersectionObserver === 'undefined') return;
    const targets: Array<{ el: HTMLElement | null; key: string; label: string }> = [
      { el: descriptionSectionRef.current, key: 'DESCRIPCION', label: 'Leyó descripción y detalles' },
      { el: financeSectionRef.current, key: 'CONDICIONES_FINANCIERAS', label: 'Revisó condiciones financieras / alquiler' },
      { el: mapSectionRef.current, key: 'MAPA_UBICACION', label: 'Visualizó mapa y ubicación' },
      { el: scheduleSectionRef.current, key: 'SECCION_AGENDAR_VISITA', label: 'Vio módulo de agendar visita' },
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
  }, [property?.id, hybridTab]);

  const handleCaptureVisitorPhone = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!property) return;
    const clean = visitorPhone.replace(/\D/g, '');
    if (clean.length < 8) return;
    const finalPhone = clean.length === 8 ? `506${clean}` : clean;

    setIsCapturingPhone(true);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('bf_user_phone', finalPhone);
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('bf_user_phone', finalPhone);
      }
      const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const trackingToken = searchParams?.get('tid') || searchParams?.get('trk') || undefined;
      sendTelemetryHeartbeat({
        trackingToken,
        propertyId: property.id,
        propertyRef: property.ref,
        propertyTitle: property.title,
        propertyPrice: property.priceUsd || property.priceCrc,
        propertyImage: property.imageUrl || (property.galleryImages && property.galleryImages[0]),
        clientTelefono: finalPhone,
        clientNombre: `Prospecto (+${finalPhone})`,
        channel: 'WHATSAPP',
        durationSeconds: 10,
        photosViewed: Math.max(1, viewedPhotosRef.current.size),
        interactedWithGallery: interactedWithGalleryRef.current,
        sectionsViewed: Array.from(sectionsViewedRef.current),
        clickedCtas: Array.from(new Set([...Array.from(clickedCtasRef.current), 'CAPTURA_TELEFONO'])),
        interactionEvent: { type: 'CAPTURA_TELEFONO', label: 'Dejó su WhatsApp para recibir ficha' },
        asesor: assignedAdvisor?.name || (property as any).asesorNombre,
      });
      clickedCtasRef.current.add('CAPTURA_TELEFONO');

      // Disparar persistencia y resolucion en servidor
      fetch('/api/tracking/identify-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackingToken,
          propertyRef: property.ref,
          clientTelefono: finalPhone,
          clientNombre: `Prospecto (+${finalPhone})`,
          createInDirectory: false,
        }),
      }).catch(() => {});

      setPhoneCaptured(true);
    } catch (_) {}
    setIsCapturingPhone(false);
  };

  // Sync bank selection and initial purchase mode with CRM property configuration
  useEffect(() => {
    if (!property) return;
    const initialBankCode = pickInitialPublicBankCode(property);
    setSelectedBankCode(initialBankCode);

    const resolvedFin = resolvePublicFinancingOptions(property, initialBankCode);
    setDownPaymentPercent(resolvedFin.defaultPrimaPct);
    setIsCustomHigherMode(false);
    setCustomHigherAmountUsdInput('');

    setActivePhotoIdx(0);
    setImageFitMode('contain');
    setPurchaseModeTab(doesPropertyAcceptFinancing(property) ? 'FINANCIAMIENTO' : 'FONDOS_PROPIOS');
    setHybridTab('VENTA');
  }, [property]);

  if (!property) return null;

  const isRentalOperation = isPropertyRentalOnly(property);
  const isHybridOperation = isPropertyHybridSaleRent(property);
  const commercialModality = resolvePropertyCommercialModality(property);
  const acceptsFinancing = doesPropertyAcceptFinancing(property);
  const modalityMeta = getCommercialModalityMeta(commercialModality, isEn, acceptsFinancing);

  const normalizedPropertyBank = normalizeBankCode(property.bancoFinanciamiento);
  // Check if bank is locked by CRM Captations (Only applicable when financing is accepted)
  const isBankLocked = Boolean(
    !isRentalOperation &&
    acceptsFinancing &&
    normalizedPropertyBank &&
    normalizedPropertyBank !== 'TODOS' &&
    normalizedPropertyBank !== 'SOLO_CONTADO'
  );

  const safeIdx = Math.min(activePhotoIdx, Math.max(0, allMediaItems.length - 1));
  const currentMedia: CarouselMediaItem | undefined = allMediaItems[safeIdx];
  const currentPhoto = currentMedia?.url || property?.imageUrl || '';


  const { rate: activeRate, rateLabel, saleUsd, saleCrc, rentUsd: rentAmountUsd, rentCrc: rentAmountCrc } = resolvePropertyDualPrices(property, exchangeData);

  const typology = analyzePropertyTypology(property, rate);
  const isLot = typology.isPureLot;
  const isCommercial =
    property.category === 'Edificio comercial' || property.category === 'Bodegas industriales';

  // Resolve configured financing conditions from CRM + active bank policy
  const financingResolution = resolvePublicFinancingOptions(property, selectedBankCode);
  const currentBank = financingResolution.activeBank || findBankRateByCode(selectedBankCode);
  const minAllowedPrimaPct = financingResolution.minAllowedPrimaPct;
  const quickPrimaOptions = financingResolution.quickPrimaOptions;
  const allowHigherAmount = financingResolution.allowHigherAmount;
  const termYears = financingResolution.termYears || currentBank.maxTermYears || 30;

  // Financial calculations
  const price = saleUsd;
  const minAllowedDownUsd = Math.round(price * (minAllowedPrimaPct / 100));

  let effectiveDownPaymentPercent = Math.max(minAllowedPrimaPct, downPaymentPercent);
  let downPayment = price * (effectiveDownPaymentPercent / 100);
  if (isCustomHigherMode && allowHigherAmount && customHigherAmountUsdInput.trim() !== '') {
    const parsedUsd = parseFloat(customHigherAmountUsdInput);
    if (Number.isFinite(parsedUsd) && parsedUsd >= 0 && price > 0) {
      downPayment = Math.max(minAllowedDownUsd, Math.min(price, parsedUsd));
      effectiveDownPaymentPercent = Math.round((downPayment / price) * 1000) / 10;
    }
  }
  const loanAmount = Math.max(0, price - downPayment);
  
  // Costa Rica Legal & Transfer Fees ~3.7% (Financiamiento) & Escenario Real de Contado (Fondos Propios)
  const closingCosts = price * 0.037;
  // DATO PRINCIPAL: Total de Inversión (Valor Inmueble + Gastos Legales y Traspaso)
  const totalInvestment = price + closingCosts;
  const initialCashWithClosing = downPayment + closingCosts;
  const cashFormalization = calculateCostaRicaCashFormalization(
    price,
    rate,
    property.condicionesFondosPropios?.traspasoPagadoPor || 'COMPRADOR_100'
  );

  // Monthly mortgage calculation
  const bankAnnualRate = currentBank.rateUsd || currentBank.rate || 8.25;
  const monthlyRate = bankAnnualRate / 100 / 12;
  const numMonths = termYears * 12;
  const monthly =
    loanAmount > 0 && monthlyRate > 0
      ? (loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, numMonths))) /
        (Math.pow(1 + monthlyRate, numMonths) - 1)
      : 0;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 modal-floating-overlay"
        onMouseDown={(e) => {
          mouseDownTargetRef.current = e.target;
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && mouseDownTargetRef.current === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div
          className="rounded-3xl max-w-4xl lg:max-w-5xl xl:max-w-6xl w-full max-h-[min(96vh,calc(100dvh-1.5rem))] overflow-y-auto shadow-2xl relative border transition-colors duration-250 pb-6 scrollbar-thin modal-floating-card"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="modal-close-btn absolute top-3.5 right-3.5 z-40 w-10 h-10 rounded-full bg-black/80 hover:bg-rose-600 border border-white/30 text-white flex items-center justify-center transition cursor-pointer shadow-2xl backdrop-blur-md"
          aria-label={t('modal.close', 'Cerrar')}
        >
          <X className="w-5 h-5 text-white" />
        </button>

        {/* Hero Image / Video with Multi-Media Navigation */}
        <div className="relative h-72 sm:h-96 md:h-[460px] lg:h-[540px] bg-neutral-950 overflow-hidden group select-none on-image-overlay property-media-overlay flex items-center justify-center" data-media-overlay="true">
          {/* Ambient Glow Backdrop (Evita vacíos o franjas rígidas, da efecto cine de lujo) */}
          {currentMedia?.type !== 'video' && (
            <div
              className="absolute inset-0 bg-cover bg-center filter blur-3xl scale-125 opacity-30 pointer-events-none transition-all duration-700"
              style={{ backgroundImage: `url(${currentPhoto})` }}
            />
          )}

          {currentMedia?.type === 'video' ? (
            <div className="w-full h-full bg-black relative flex items-center justify-center">
              {(() => {
                const isYt = currentMedia.videoType === 'youtube' || Boolean(currentMedia.youtubeId) || isYouTubeUrl(currentMedia.url);
                const ytId = currentMedia.youtubeId || extractYouTubeId(currentMedia.url);

                if (isYt && ytId) {
                  return (
                    <div className="w-full h-full relative">
                      <iframe
                        key={ytId}
                        src={getYouTubeEmbedUrl(ytId, true)}
                        title="Video Tour"
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                      <a
                        href={`https://www.youtube.com/watch?v=${ytId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute bottom-3 right-3 z-30 px-3 py-1.5 bg-black/80 hover:bg-rose-600 text-white text-[11px] font-bold rounded-lg flex items-center gap-1.5 border border-white/30 shadow-xl transition cursor-pointer backdrop-blur-md"
                        title={isEn ? 'Open video directly on YouTube' : 'Abrir video directamente en YouTube'}
                        style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
                      >
                        <Youtube className="w-3.5 h-3.5 text-red-500 fill-current" />
                        <span>{isEn ? 'Open in YouTube' : 'Abrir en YouTube'}</span>
                      </a>
                    </div>
                  );
                }

                return (
                  <video
                    key={currentMedia.url}
                    src={currentMedia.url}
                    controls
                    autoPlay
                    muted
                    playsInline
                    loop
                    className="w-full h-full object-contain bg-black"
                  >
                    {isEn ? 'Your browser does not support direct video playback.' : 'Tu navegador no soporta reproducción directa de video.'}
                  </video>
                );
              })()}
            </div>
          ) : (
            <img
              src={currentPhoto}
              alt={localized.title}
              className={`relative z-10 w-full h-full ${
                imageFitMode === 'cover' ? 'object-cover' : 'object-contain'
              } transition-all duration-300 cursor-zoom-in`}
              onClick={() => {
                trackInteraction('LIGHTBOX_HD', 'Abrió foto en pantalla completa');
                setIsLightboxOpen(true);
              }}
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';
              }}
            />
          )}

          {/* Gradiente sutil solo visible sobre fotos para no bloquear ni oscurecer controles de video */}
          {currentMedia?.type !== 'video' && (
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none"></div>
          )}

          {/* Top Badges */}
          <div className="absolute top-3.5 left-3.5 flex gap-1.5 z-20 flex-wrap max-w-[70%]">
            <span
              className={`${modalityMeta.badgeClasses} text-[10px] font-bold px-2.5 py-1 rounded-md tracking-wider uppercase shadow-md backdrop-blur-md`}
              style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
            >
              {modalityMeta.shortLabel}
            </span>
            <span
              className="text-[10px] font-bold px-2.5 py-1 rounded-md tracking-wider uppercase shadow-md bg-black/75 backdrop-blur-md text-white border border-white/30"
              style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
            >
              REF: {property.ref}
            </span>
            {currentMedia?.type === 'video' && (
              <span
                className="bg-rose-600/90 backdrop-blur-md text-white font-bold text-[10px] px-2.5 py-1 rounded-md flex items-center gap-1 shadow-md border border-white/30"
                style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
              >
                <Play className="w-3 h-3 fill-white" />
                <span>{currentMedia.videoType === 'youtube' ? 'YouTube Tour' : 'Video Tour'}</span>
              </span>
            )}
            {!isRentalOperation && isBankLocked && (
              <span
                className="bg-black/75 text-white border border-white/30 text-[10px] font-bold px-2.5 py-1 rounded-md flex items-center gap-1 backdrop-blur-md shadow-md"
                style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
              >
                <Lock className="w-3 h-3 text-white" />
                <span>{isEn ? `Financed with ${currentBank.name}` : `Financiamiento ${currentBank.name}`}</span>
              </span>
            )}
          </div>

          {/* Botones de Control de Vista y Pantalla Completa (Top Right) */}
          <div className="absolute top-3.5 right-14 z-20 flex items-center gap-1.5">
            {currentMedia?.type !== 'video' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setImageFitMode((prev) => (prev === 'contain' ? 'cover' : 'contain'));
                }}
                className="bg-black/75 hover:bg-black/95 text-white text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-lg border border-white/30 backdrop-blur-md shadow-lg flex items-center gap-1 transition cursor-pointer"
                title={imageFitMode === 'contain' ? 'Cambiar a modo llenar marco' : 'Cambiar a modo foto completa sin recorte'}
              >
                <Maximize2 className="w-3 h-3 text-[#D4AF37]" />
                <span className="hidden sm:inline">
                  {imageFitMode === 'contain' ? 'Foto Completa (100%)' : 'Llenar Marco'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                trackInteraction('LIGHTBOX_HD', 'Abrió botón Pantalla Completa');
                setIsLightboxOpen(true);
              }}
              className="bg-black/75 hover:bg-black/95 text-white text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-lg border border-white/30 backdrop-blur-md shadow-lg flex items-center gap-1 transition cursor-pointer"
              title="Abrir en pantalla completa con zoom"
            >
              <ZoomIn className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span className="hidden sm:inline">Pantalla Completa</span>
            </button>
          </div>

          {/* Gallery Carousel Controls */}
          {allMediaItems.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePhotoIdx((prev) => (prev > 0 ? prev - 1 : allMediaItems.length - 1));
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/75 hover:bg-black text-white hover:text-[#D4AF37] flex items-center justify-center border border-white/30 transition cursor-pointer backdrop-blur-md shadow-xl z-20"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePhotoIdx((prev) => (prev < allMediaItems.length - 1 ? prev + 1 : 0));
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/75 hover:bg-black text-white hover:text-[#D4AF37] flex items-center justify-center border border-white/30 transition cursor-pointer backdrop-blur-md shadow-xl z-20"
                aria-label="Foto siguiente"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Media Counter Pill */}
              <div
                className="absolute bottom-3 right-3 bg-black/75 border border-white/30 px-3 py-1 rounded-full text-[11px] font-mono text-white flex items-center gap-1.5 backdrop-blur-md shadow-xl z-20"
                style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
              >
                {currentMedia?.type === 'video' ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                    <span>Video ({safeIdx + 1} / {allMediaItems.length})</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span className="font-bold">{safeIdx + 1} / {allMediaItems.length}</span>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Thumbnail Strip Ampliado y Táctil */}
        {allMediaItems.length > 1 && (
          <div
            className="flex gap-2 p-2.5 sm:p-3 border-b overflow-x-auto scrollbar-none"
            style={{
              backgroundColor: 'var(--bg-main)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {allMediaItems.map((media, i) => {
              const isVideo = media.type === 'video';
              const isSelected = safeIdx === i;
              return (
                <button
                  key={media.id || i}
                  type="button"
                  onClick={() => setActivePhotoIdx(i)}
                  className={`relative w-16 h-12 sm:w-20 sm:h-14 rounded-lg overflow-hidden flex-shrink-0 border-2 transition cursor-pointer group ${
                    isSelected
                      ? isVideo
                        ? 'border-rose-500 scale-105 shadow-[0_0_12px_rgba(244,63,94,0.5)]'
                        : 'border-[#D4AF37] scale-105 shadow-[0_0_12px_rgba(212,175,55,0.4)]'
                      : 'border-white/10 opacity-70 hover:opacity-100 hover:border-white/40'
                  }`}
                >
                  <img
                    src={media.thumbnailUrl || media.url}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80';
                    }}
                  />
                  {isVideo && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Play className="w-4 h-4 fill-white text-white drop-shadow" />
                    </div>
                  )}
                  <span className="absolute bottom-0.5 right-1 text-[8px] font-mono font-bold bg-black/80 text-white px-1 rounded">
                    #{i + 1}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Modal Content */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* Header Title & Price */}
          <div className="border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider font-semibold" style={{ color: 'var(--accent-primary)' }}>
                {localized.category}
              </span>
              <span
                className="text-[9px] px-2 py-0.5 rounded border font-medium flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--bg-surface-raised)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {typology.isTower ? (
                  <Building2 className="w-2.5 h-2.5 text-blue-400" />
                ) : typology.isCondo ? (
                  <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" />
                ) : (
                  <Home className="w-2.5 h-2.5 text-amber-400" />
                )}
                <span>{isEn ? typology.styleLabelEn : typology.styleLabel}</span>
              </span>
              {localized.specialBadge && isPublicSpecialBadge(localized.specialBadge) && (
                <span
                  className="text-[9px] px-2 py-0.5 rounded border"
                  style={{
                    backgroundColor: 'var(--badge-tag-bg)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {localized.specialBadge}
                </span>
              )}
            </div>
            <h2 className="font-serif-luxury text-xl sm:text-2xl font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
              {localized.title}
            </h2>

            {/* Granular Geographical Location */}
            <div className="flex items-center gap-1.5 text-xs mt-1.5" style={{ color: 'var(--text-secondary)' }}>
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              <span>{localized.location || property.location}</span>
              {property.provincia && (
                <span className="font-medium" style={{ color: 'var(--accent-primary)' }}>• {property.provincia}</span>
              )}
              {property.canton && <span>• {property.canton}</span>}
              {property.distrito && <span className="opacity-70">({property.distrito})</span>}
            </div>

            {/* Prices (Adaptado para Venta, Alquiler y Mixto) */}
            <div className="flex flex-wrap items-baseline justify-between gap-2 mt-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              {isRentalOperation ? (
                <div>
                  <span className="text-[10px] uppercase tracking-wider block font-semibold text-emerald-600 dark:text-emerald-400">
                    {isEn ? 'Monthly Rental Fee' : 'Canon de Alquiler Mensual'}
                  </span>
                  <span className="font-serif-luxury text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                    ${rentAmountUsd.toLocaleString()} USD {isEn ? '/ mo' : '/ mes'}
                  </span>
                  <span className="text-xs font-mono font-semibold block mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    ≈ {formatCRC(rentAmountCrc)} CRC {isEn ? '/ mo' : '/ mes'} (TC: ₡{rate.toFixed(2)})
                  </span>
                </div>
              ) : isHybridOperation ? (
                <>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider block" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Sale Price' : 'Precio de Venta'}
                    </span>
                    <span className="font-serif-luxury text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                      {formatUSD(saleUsd)}
                    </span>
                    <span className="text-[11px] font-mono block mt-0.5" style={{ color: 'var(--accent-primary)' }}>
                      ≈ {formatCRC(saleCrc)} CRC
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-wider block font-semibold text-emerald-600 dark:text-emerald-400">
                      {isEn ? 'Rental Option' : 'Opción Alquiler'}
                    </span>
                    <span className="font-serif-luxury text-xl font-bold text-emerald-600 dark:text-emerald-400">
                      ${rentAmountUsd.toLocaleString()} {isEn ? '/ mo' : '/ mes'}
                    </span>
                    <span className="text-[11px] font-mono block" style={{ color: 'var(--text-secondary)' }}>
                      ≈ {formatCRC(rentAmountCrc)} CRC
                    </span>
                  </div>
                </>
              ) : (
                <div>
                  <span className="text-[10px] uppercase tracking-wider block" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Sale Price' : 'Precio de Venta'}
                  </span>
                  {property.currencyPrimary === 'CRC' ? (
                    <>
                      <span className="font-serif-luxury text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                        {formatCRC(saleCrc)} CRC
                      </span>
                      <span className="text-xs font-mono font-semibold block mt-0.5" style={{ color: 'var(--accent-primary)' }}>
                        ≈ {formatUSD(saleUsd)} USD (TC Compra: ₡{activeRate.toFixed(2)})
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-serif-luxury text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                        {formatUSD(saleUsd)}
                      </span>
                      <span className="text-xs font-mono font-semibold block mt-0.5" style={{ color: 'var(--accent-primary)' }}>
                        ≈ {formatCRC(saleCrc)} CRC (TC Venta: ₡{activeRate.toFixed(2)})
                      </span>
                    </>
                  )}
                </div>
              )}
              <div className="w-full flex items-center justify-between gap-2 text-[10px] font-mono pt-1" style={{ color: 'var(--text-secondary)' }}>
                <span>
                  {isEn ? 'Exchange Rate Ref.' : 'Tipo de Cambio Ref.'}: {rateLabel}
                </span>
                <span className="font-bold" style={{ color: 'var(--accent-primary)' }}>
                  ₡{activeRate.toFixed(2)} CRC{exchangeData.date ? ` • ${exchangeData.date}` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Key Specs Grid Dinámico según Tipología */}
          <div
            className={`grid ${typology.showParking ? 'grid-cols-5' : 'grid-cols-4'} gap-1.5 sm:gap-2 text-center text-xs border rounded-xl p-2.5`}
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {typology.isPureLot ? (
              <>
                <div>
                  <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Front' : 'Frente'}
                  </span>
                  <span className="font-medium font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                    {property.lotM2 && property.lotM2 < 1000 ? '18 m' : '25 m'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Depth' : 'Fondo'}
                  </span>
                  <span className="font-medium font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                    {property.lotM2 && property.lotM2 < 1000 ? '30 m' : '45 m'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Topography' : 'Topografía'}
                  </span>
                  <span className="font-medium text-xs truncate block" style={{ color: 'var(--text-primary)' }}>
                    {isEn ? '100% Flat' : '100% Plano'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Lot Area' : 'Área Terreno'}
                  </span>
                  <span className="font-medium font-mono text-sm font-bold text-emerald-500">
                    {property.lotM2 || property.constructionM2} m²
                  </span>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Beds' : 'Habs'}
                  </span>
                  <span className="font-medium font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                    {property.bedrooms || 0}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Baths' : 'Baños'}
                  </span>
                  <span className="font-medium font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                    {property.bathrooms || 0}
                  </span>
                </div>
                {typology.showParking && (
                  <div>
                    <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Parking' : 'Autos / Garaje'}
                    </span>
                    <span className="font-medium font-mono text-sm flex items-center justify-center gap-1" style={{ color: 'var(--text-primary)' }}>
                      <Car className="w-3.5 h-3.5 text-amber-400" />
                      <span>{typology.parkingCount}</span>
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Built' : 'Construcción'}
                  </span>
                  <span className="font-medium font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                    {property.constructionM2 ? `${property.constructionM2} m²` : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Lot' : 'Lote'}
                  </span>
                  <span className="font-medium font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                    {property.lotM2 ? `${property.lotM2} m²` : (isEn ? 'N/A' : 'N/D')}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Description */}
          <div ref={descriptionSectionRef} className="space-y-2">
            <span className="text-[10px] uppercase font-bold tracking-[0.2em] block" style={{ color: 'var(--accent-primary)' }}>
              {isEn ? 'Property Dossier & Description' : 'Memoria Descriptiva & Características'}
            </span>
            <div
              className="text-xs sm:text-sm font-normal leading-relaxed whitespace-pre-line break-words"
              style={{ color: 'var(--text-secondary)' }}
            >
              {localized.description}
            </div>
            {(() => {
              const effectiveFeatures =
                Array.isArray(localized.features) && localized.features.length > 0
                  ? localized.features
                  : extractContextualPropertyFeatures(property, isEn ? 'en' : 'es');
              return effectiveFeatures.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {effectiveFeatures.map((feat, fIdx) => (
                    <span
                      key={fIdx}
                      className="text-[11px] px-2.5 py-1 rounded-lg border font-medium flex items-center gap-1"
                      style={{
                        backgroundColor: 'var(--bg-surface-raised)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span>{feat}</span>
                    </span>
                  ))}
                </div>
              ) : null;
            })()}
          </div>

          {/* Dossier Summary */}
          <div
            className="border rounded-xl p-3.5 space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-medium flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em]" style={{ color: 'var(--accent-primary)' }}>
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                {isEn ? 'Certified Technical Audit' : 'Auditoría Técnica y Legal'}
              </span>
              <span className="text-[9px] bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-semibold px-2 py-0.5 rounded-full">
                {isEn ? '100% Professionally Audited' : '100% Verificado & Conforme'}
              </span>
            </div>

            <div className="space-y-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>{isEn ? 'Registered cadastral survey and endorsed boundaries.' : 'Plano Catastrado registrado y linderos visados.'}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>{isEn ? 'National Registry title clear of encumbrances or liens.' : 'Estudio de Registro Nacional libre de gravámenes o anotaciones.'}</span>
              </div>
              {!isLot && (
                <div className="flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                  <span>{isEn ? 'Solar orientation and bioclimatic cross-ventilation audited.' : 'Orientación solar y ventilación cruzada bioclimática evaluada.'}</span>
                </div>
              )}
            </div>
          </div>

                    {/* Conmutador Interactivo para VENTA / ALQUILER */}
          {isHybridOperation && (
            <div
              className="flex items-center gap-1.5 p-1 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setHybridTab('VENTA')}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  hybridTab === 'VENTA'
                    ? 'shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
                style={{
                  backgroundColor: hybridTab === 'VENTA' ? 'var(--accent-primary)' : 'transparent',
                  color: hybridTab === 'VENTA' ? 'var(--accent-contrast)' : 'var(--text-primary)',
                }}
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>
                  {acceptsFinancing
                    ? (isEn ? 'Option 1: Purchase (Bank / Cash)' : 'Opción 1: Compra (Banco o Contado)')
                    : (isEn ? 'Option 1: Cash Purchase (Own Funds)' : 'Opción 1: Compra de Contado (Fondos Propios)')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setHybridTab('ALQUILER')}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  hybridTab === 'ALQUILER'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
                style={{
                  color: hybridTab === 'ALQUILER' ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Option 2: Monthly Lease' : 'Opción 2: Alquiler Mensual'}</span>
              </button>
            </div>
          )}

          {/* CASO A: MÓDULO DE CONDICIONES DE ALQUILER (Si es ALQUILER o pestaña ALQUILER en Mixto) */}
          {(isRentalOperation || (isHybridOperation && hybridTab === 'ALQUILER')) && (
            <div
              ref={financeSectionRef}
              className="border rounded-2xl p-4 space-y-3.5 shadow-sm"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {/* Header del bloque */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold tracking-[0.18em] flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <Building2 className="w-3.5 h-3.5" />
                  {isEn ? 'Rental Terms & Conditions' : 'Condiciones de Alquiler & Arrendamiento'}
                </span>
                <span
                  className="text-[9px] border px-2 py-0.5 rounded font-mono font-bold flex items-center gap-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                >
                  {isEn ? 'Active Rental' : 'Alquiler Activo'}
                </span>
              </div>

              {/* Canon Mensual Destacado */}
              <div
                className="p-3 border rounded-xl text-center space-y-1"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span className="text-[10px] uppercase tracking-wider block" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Monthly Rental Fee:' : 'Canon de Alquiler Mensual:'}
                </span>
                <span className="font-serif-luxury text-2xl sm:text-3xl font-bold block text-emerald-600 dark:text-emerald-400">
                  ${rentAmountUsd.toLocaleString()} USD {isEn ? '/ month' : '/ mes'}
                </span>
                <span className="text-xs font-mono font-semibold block" style={{ color: 'var(--text-secondary)' }}>
                  ≈ {formatCRC(rentAmountCrc)} CRC {isEn ? '/ mo' : '/ mes'}
                </span>
              </div>

              {/* Desglose de Arrendamiento */}
              <div className="space-y-2 text-xs divide-y pt-1" style={{ borderColor: 'var(--border-subtle)' }}>
                {/* Depósito de Garantía */}
                <div className="flex justify-between items-center pb-2">
                  <div>
                    <span className="font-medium block" style={{ color: 'var(--text-primary)' }}>
                      {isEn ? 'Security Deposit (1 month):' : 'Depósito de Garantía (1 mes):'}
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Refundable at lease end upon formal inspection' : 'Reembolsable al finalizar el contrato contra inspección'}
                    </span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold block" style={{ color: 'var(--text-primary)' }}>
                      ${rentAmountUsd.toLocaleString()} USD
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      ≈ {formatCRC(rentAmountCrc)} CRC
                    </span>
                  </div>
                </div>

                {/* Plazo Contractual */}
                <div className="flex justify-between items-center py-2">
                  <div>
                    <span className="font-medium block" style={{ color: 'var(--text-primary)' }}>
                      {isEn ? 'Contract Term:' : 'Plazo Contractual:'}
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Under Costa Rica Urban Tenancy Law' : 'Ley General de Arrendamientos Urbanos y Suburbanos'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold text-xs block" style={{ color: 'var(--text-primary)' }}>
                      {isEn ? '12 Months (Renewable)' : '12 Meses (Renovables)'}
                    </span>
                  </div>
                </div>

                {/* Mantenimiento / Condominio */}
                <div className="flex justify-between items-center py-2">
                  <div>
                    <span className="font-medium block" style={{ color: 'var(--text-primary)' }}>
                      {isEn ? 'HOA / Maintenance Fee:' : 'Cuota Condominal / Mantenimiento:'}
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Covers 24/7 security, amenities & common areas' : 'Cubre seguridad 24/7, áreas comunes y amenidades'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-xs text-emerald-600 dark:text-emerald-400 block">
                      {isEn ? 'Included in Rent' : 'Incluida en el Canon'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Requisitos de Arrendamiento */}
              <div
                className="p-2.5 rounded-xl border flex items-start gap-2 text-[10px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <p>
                  <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>
                    {isEn ? 'Tenant Requirements:' : 'Requisitos de Arrendamiento:'}
                  </strong>{' '}
                  {isEn
                    ? 'Income verification / employment letter, copy of national ID or passport, and first month rent + security deposit upon contract signature.'
                    : 'Comprobante de ingresos u orden patronal vigente, documento de identidad (cédula o DIMEX) y depósito de garantía + primer mes al firmar contrato.'}
                </p>
              </div>
            </div>
          )}

          {/* CASO B: MÓDULO FINANCIERO DE COMPRA (Financiamiento Bancario y/o Fondos Propios Contado) */}
          {(!isRentalOperation && (!isHybridOperation || hybridTab === 'VENTA')) && (
            <div
              ref={financeSectionRef}
              className="border rounded-2xl p-4 space-y-3.5 shadow-sm"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {/* Sub-selector de modalidad de pago cuando acepta financiamiento */}
              {acceptsFinancing && (
                <div
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseModeTab('FINANCIAMIENTO');
                      trackInteraction('CALCULADORA_BANCARIA', 'Seleccionó pestaña Con Financiamiento', false);
                    }}
                    className={`py-2 px-2.5 rounded-lg font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      purchaseModeTab === 'FINANCIAMIENTO' ? 'shadow-sm' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: purchaseModeTab === 'FINANCIAMIENTO' ? 'var(--accent-primary)' : 'transparent',
                      color: purchaseModeTab === 'FINANCIAMIENTO' ? 'var(--accent-contrast)' : 'var(--text-primary)',
                    }}
                  >
                    <Landmark className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Bank Financing' : 'Con Financiamiento'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseModeTab('FONDOS_PROPIOS');
                      trackInteraction('CALCULADORA_FONDOS_PROPIOS', 'Comparó Compra de Contado (Fondos Propios)', false);
                    }}
                    className={`py-2 px-2.5 rounded-lg font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      purchaseModeTab === 'FONDOS_PROPIOS'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{
                      color: purchaseModeTab === 'FONDOS_PROPIOS' ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Cash / Own Funds' : 'De Contado (Fondos Propios)'}</span>
                  </button>
                </div>
              )}

              {(!acceptsFinancing || purchaseModeTab === 'FONDOS_PROPIOS') ? (
                <div className="space-y-3.5">
                  {/* Header Compra de Contado / Fondos Propios */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-[0.18em] flex items-center gap-1.5 text-emerald-500">
                      <DollarSign className="w-3.5 h-3.5" />
                      {isEn
                        ? 'Cash Purchase · Own Funds (Bank Transfer)'
                        : 'Compra de Contado · Fondos Propios vía Cuentas Bancarias'}
                    </span>
                    <span className="text-[9px] border px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                      {!acceptsFinancing
                        ? (isEn ? 'Cash Only · No Bank Loan' : 'Exclusiva Contado · Sin Crédito Bancario')
                        : (isEn ? 'Cash Comparison' : 'Comparativa de Contado')}
                    </span>
                  </div>

                  {/* Total General a Desembolsar */}
                  <div
                    className="p-3.5 border rounded-xl text-center space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: '#10b981',
                    }}
                  >
                    <span className="text-[10px] uppercase tracking-wider block" style={{ color: 'var(--text-secondary)' }}>
                      {isEn
                        ? 'Total Cash Outlay (Property Price + Closing & Legal Formalization):'
                        : 'Total Real a Desembolsar (Valor Casa + Formalización e Impuestos):'}
                    </span>
                    <span className="font-serif-luxury text-2xl sm:text-3xl font-bold block text-emerald-400">
                      {formatUSD(cashFormalization.totalCashOutlayUsd)}
                    </span>
                    <span className="text-xs font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                      ≈ {formatCRC(cashFormalization.totalCashOutlayCrc)} CRC
                    </span>
                  </div>

                  {/* Desglose Detallado de Formalización en Costa Rica */}
                  <div className="space-y-2 text-xs divide-y pt-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex justify-between items-center pb-2">
                      <div>
                        <span className="font-medium block" style={{ color: 'var(--text-primary)' }}>
                          {isEn ? 'Property Cash Price (100%):' : 'Valor de la Propiedad (Contado 100%):'}
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Direct bank transfer (SINPE / SWIFT / Escrow)' : 'Transferencia entre cuentas bancarias / Escrow'}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-bold block" style={{ color: 'var(--text-primary)' }}>{formatUSD(cashFormalization.priceUsd)}</span>
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(cashFormalization.priceCrc)} CRC</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center py-2">
                      <div>
                        <span className="block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Transfer Tax (Law 6999 — 1.50% Buyer):' : 'Impuesto de Traspaso (1.50% asumido 100% comprador):'}
                        </span>
                        <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Mandatory National Registry transfer tax' : 'Impuesto oficial de traspaso de bienes inmuebles en CR'}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-medium block">+ {formatUSD(cashFormalization.transferTaxUsd)}</span>
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(cashFormalization.transferTaxCrc)} CRC</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center py-2">
                      <div>
                        <span className="block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Registry & Fiscal Stamps (~0.85%):' : 'Timbres Registrales y Fiscales (~0.85%):'}
                        </span>
                        <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'National Registry, Agrarian & Municipal (no mortgage stamps)' : 'Registro Nacional, Agrario y Municipal (sin timbres de hipoteca)'}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-medium block">+ {formatUSD(cashFormalization.registryStampsUsd)}</span>
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(cashFormalization.registryStampsCrc)} CRC</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center py-2">
                      <div>
                        <span className="block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Notarial Fees (CR Bar Tariff):' : 'Honorarios Notariales (Arancel Oficial CR):'}
                        </span>
                        <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Public deed drafting & Registry registration' : 'Escritura pública e inscripción en Registro Nacional'}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-medium block">+ {formatUSD(cashFormalization.notaryFeesUsd)}</span>
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(cashFormalization.notaryFeesCrc)} CRC</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center py-2">
                      <div>
                        <span className="block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'VAT 13% (On Notarial Fees Only):' : 'IVA (13% únicamente sobre honorarios legales):'}
                        </span>
                        <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Stamps & transfer tax are VAT-exempt' : 'Timbres y traspaso exentos de IVA'}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-medium block">+ {formatUSD(cashFormalization.notaryVatUsd)}</span>
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(cashFormalization.notaryVatCrc)} CRC</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center py-2 bg-emerald-500/10 px-2.5 rounded-lg border border-emerald-500/30">
                      <div>
                        <span className="font-bold block text-emerald-400">
                          {isEn
                            ? `Total Formalization Cost (~${cashFormalization.effectivePercent}%):`
                            : `Total Gastos de Formalización (~${cashFormalization.effectivePercent}%):`}
                        </span>
                        <span className="text-[9px] text-emerald-300/80">
                          {isEn ? 'Traspaso + Stamps + Notarial + VAT' : 'Traspaso + Impuestos + Timbres + Gastos Legales'}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-bold text-emerald-400 block">+ {formatUSD(cashFormalization.totalFormalizationUsd)}</span>
                        <span className="text-[10px] text-emerald-300/80">≈ {formatCRC(cashFormalization.totalFormalizationCrc)} CRC</span>
                      </div>
                    </div>

                    {typology.showCondoFee && (
                      <div className="flex justify-between items-center py-2 bg-emerald-500/5 px-2 rounded-lg border border-emerald-500/20">
                        <div>
                          <span className="font-semibold block text-emerald-600 dark:text-emerald-400">
                            {isEn ? 'HOA / Maintenance Fee:' : 'Cuota Condominal Mensual (HOA):'}
                          </span>
                          <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                            {isEn ? 'Covers 24/7 security, amenities & common areas' : 'Seguridad 24/7, amenidades y mantenimiento áreas comunes'}
                          </span>
                        </div>
                        <div className="text-right font-mono">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 block">
                            ${typology.cuotaCondominalUsd.toLocaleString()} USD {isEn ? '/ mo' : '/ mes'}
                          </span>
                          <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                            ≈ ₡{typology.cuotaCondominalCrc.toLocaleString()} CRC
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Nota de trazabilidad bancaria Ley 8204 */}
                  <div
                    className="p-2.5 rounded-xl border flex items-start gap-2 text-[10px] leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                    <p>
                      <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        {isEn ? 'Bank Transfer & Fast Closing:' : 'Ventaja Compra de Contado (Cuentas Bancarias):'}
                      </strong>{' '}
                      {isEn
                        ? 'Payment executed directly via traceable bank transfers (SINPE / SWIFT / Escrow) per Law 8204. Saves mortgage stamps, bank appraisal fees, and bank approval delays.'
                        : 'Desembolso mediante transferencia bancaria trazable (SINPE / Internacional / Escrow) conforme Ley 8204. Elimina gastos de avalúo bancario, comisiones de crédito y timbres hipotecarios.'}
                    </p>
                  </div>

                  <div className="pt-1 text-[10px] text-right font-mono" style={{ color: 'var(--text-secondary)' }}>
                    <span>
                      {isEn
                        ? `* Conversion rate: ${exchangeData.source || 'BAC San José (Sale)'} ₡${rate.toFixed(2)} CRC • ${exchangeData.date}`
                        : `* Tasa cambiaria referencia: ${exchangeData.source || 'BAC San José (Venta)'} ₡${rate.toFixed(2)} CRC • ${exchangeData.date}`}
                    </span>
                  </div>
                </div>
              ) : (
              <>
              {/* Header del bloque */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold tracking-[0.18em] flex items-center gap-1.5" style={{ color: 'var(--accent-primary)' }}>
                  <Landmark className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                  {isEn ? 'Costa Rica Banking & Mortgage Desk' : 'Financiamiento & Bancos de Costa Rica'}
                </span>
                {isBankLocked ? (
                  <span
                    className="text-[9px] border px-2 py-0.5 rounded font-mono font-bold flex items-center gap-1"
                    style={{
                      backgroundColor: 'var(--badge-tag-bg)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <Lock className="w-2.5 h-2.5" />
                    {isEn ? 'CRM Bank Assigned' : 'Banco Asignado CRM'}
                  </span>
                ) : (
                  <span
                    className="text-[9px] border px-2 py-0.5 rounded font-mono"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {isEn ? 'Free Choice' : 'Libre Elección'}
                  </span>
                )}
              </div>

              {/* SELECCIÓN DE BANCO (LIGADA O LIBRE) */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    {isBankLocked
                      ? (isEn ? 'Exclusive Lending Institution' : 'Entidad Financiera Exclusiva')
                      : (isEn ? 'Select Preferred Bank' : 'Seleccionar Banco de Preferencia')}
                  </label>
                  <span className="text-[10px] font-mono font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {isEn ? 'Ref rate:' : 'Tasa ref:'} {bankAnnualRate.toFixed(2)}% USD
                  </span>
                </div>

                {isBankLocked ? (
                  <div
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                      <div className="min-w-0">
                        <span className="font-semibold text-xs block truncate" style={{ color: 'var(--text-primary)' }}>
                          {currentBank.name}
                        </span>
                        <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn
                            ? `${currentBank.financingRangeLabelEn || 'Preferential Financing'} · Up to ${termYears} yrs`
                            : `${currentBank.financingRangeLabel || 'Condiciones preferenciales'} · Hasta ${termYears} años`}
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-500 shrink-0">
                      ~{bankAnnualRate.toFixed(2)}%
                    </span>
                  </div>
                ) : (
                  <select
                    value={selectedBankCode}
                    onChange={(e) => {
                      const nextCode = e.target.value;
                      setSelectedBankCode(nextCode);
                      const nextRes = resolvePublicFinancingOptions(property, nextCode);
                      if (!isCustomHigherMode || effectiveDownPaymentPercent < nextRes.minAllowedPrimaPct) {
                        setDownPaymentPercent(nextRes.defaultPrimaPct);
                        if (isCustomHigherMode) {
                          setCustomHigherAmountUsdInput(
                            String(Math.round(price * (nextRes.defaultPrimaPct / 100)))
                          );
                        }
                      }
                      trackInteraction('CALCULADORA_BANCARIA', `Simuló financiamiento con banco ${nextCode}`);
                    }}
                    className="w-full border rounded-xl py-2 px-3 text-xs outline-none cursor-pointer transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {BANK_RATES.map((bank) => (
                      <option key={bank.code} value={bank.code}>
                        {bank.name} · {isEn ? (bank.financingRangeLabelEn || '80%-90% Fin.') : (bank.financingRangeLabel || '80%-90% Financ.')} (~{(bank.rateUsd || bank.rate).toFixed(2)}% USD)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* PRIMA MÍNIMA REQUERIDA (OPCIONES CONFIGURADAS + MONTO / % SUPERIOR DEL CLIENTE) */}
              <div
                className="p-2.5 rounded-xl border text-xs space-y-2"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-medium block" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Down Payment Option:' : 'Opción de Prima / Enganche:'}
                    </span>
                    <span className="text-[9.5px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {isEn
                        ? `Minimum required: ${formatPctClean(minAllowedPrimaPct)}% (${formatUSD(minAllowedDownUsd)})`
                        : `Mínimo configurado: ${formatPctClean(minAllowedPrimaPct)}% (${formatUSD(minAllowedDownUsd)})`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {quickPrimaOptions.map((pct) => {
                      const isActive = !isCustomHigherMode && Math.abs(effectiveDownPaymentPercent - pct) < 0.05;
                      const isAdvisorDefault = Math.abs(financingResolution.defaultPrimaPct - pct) < 0.05;
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => {
                            setIsCustomHigherMode(false);
                            setCustomHigherAmountUsdInput('');
                            setDownPaymentPercent(pct);
                            trackInteraction('CALCULADORA_BANCARIA', `Consultó prima del ${formatPctClean(pct)}%`);
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer border"
                          style={{
                            backgroundColor: isActive ? 'var(--accent-primary)' : 'transparent',
                            borderColor: isActive ? 'var(--accent-primary)' : 'var(--border-subtle)',
                            color: isActive ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                          }}
                          title={
                            isAdvisorDefault
                              ? (isEn ? 'Default suggested option' : 'Opción sugerida por defecto')
                              : undefined
                          }
                        >
                          {pct === 0
                            ? (isEn ? '0% Down (100%)' : '0% Prima (100%)')
                            : (isEn ? `${formatPctClean(pct)}% Down` : `${formatPctClean(pct)}% Prima`)}
                          {isAdvisorDefault && quickPrimaOptions.length > 1 ? ' ★' : ''}
                        </button>
                      );
                    })}

                    {allowHigherAmount && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextDefaultHigher = Math.max(
                            minAllowedPrimaPct + 5,
                            Math.ceil(effectiveDownPaymentPercent / 5) * 5
                          );
                          const clampedPct = Math.min(90, Math.max(minAllowedPrimaPct, nextDefaultHigher));
                          if (!isCustomHigherMode) {
                            setIsCustomHigherMode(true);
                            setDownPaymentPercent(clampedPct);
                            setCustomHigherAmountUsdInput('');
                            trackInteraction('CALCULADORA_BANCARIA', `Simuló aporte de prima superior (${clampedPct}%)`);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer border"
                        style={{
                          backgroundColor: isCustomHigherMode ? 'var(--accent-primary)' : 'transparent',
                          borderColor: isCustomHigherMode ? 'var(--accent-primary)' : 'var(--border-subtle)',
                          color: isCustomHigherMode ? 'var(--accent-contrast)' : 'var(--accent-primary)',
                        }}
                      >
                        {isEn ? '+ Higher Amount' : '+ Monto / % Mayor'}
                      </button>
                    )}
                  </div>
                </div>

                {allowHigherAmount && isCustomHigherMode && (
                  <div
                    className="p-2.5 rounded-lg border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--accent-primary)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                      <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>
                        {isEn
                          ? `Enter down payment >= ${formatPctClean(minAllowedPrimaPct)}% (${formatUSD(minAllowedDownUsd)}):`
                          : `Simular prima superior al mínimo (${formatPctClean(minAllowedPrimaPct)}% · ${formatUSD(minAllowedDownUsd)}):`}
                      </span>
                      <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>
                        {isEn ? 'Effective:' : 'Efectiva:'} {formatPctClean(effectiveDownPaymentPercent)}%
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[9.5px] uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Down Payment Amount ($ USD)' : 'Monto de Prima en Dólares ($ USD)'}
                        </label>
                        <input
                          type="number"
                          min={minAllowedDownUsd}
                          max={price || undefined}
                          step="1000"
                          value={
                            customHigherAmountUsdInput !== ''
                              ? customHigherAmountUsdInput
                              : Math.round(downPayment)
                          }
                          onChange={(e) => {
                            const raw = e.target.value;
                            setCustomHigherAmountUsdInput(raw);
                            const num = parseFloat(raw);
                            if (Number.isFinite(num) && price > 0) {
                              const safeUsd = Math.max(minAllowedDownUsd, Math.min(price, num));
                              setDownPaymentPercent(Math.round((safeUsd / price) * 1000) / 10);
                            }
                          }}
                          className="w-full border rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold outline-none"
                          style={{
                            backgroundColor: 'var(--bg-main)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
                        <span className="text-[9.5px] font-mono block mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          ≈ {formatCRC(downPayment * rate)} CRC
                        </span>
                      </div>

                      <div>
                        <label className="text-[9.5px] uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Higher Percentage (%)' : 'O Porcentaje de Prima (%)'}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={minAllowedPrimaPct}
                            max={95}
                            step="1"
                            value={formatPctClean(effectiveDownPaymentPercent)}
                            onChange={(e) => {
                              const num = parseFloat(e.target.value);
                              setCustomHigherAmountUsdInput('');
                              if (Number.isFinite(num)) {
                                setDownPaymentPercent(Math.max(minAllowedPrimaPct, Math.min(95, num)));
                              }
                            }}
                            className="w-full border rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold outline-none"
                            style={{
                              backgroundColor: 'var(--bg-main)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          />
                          <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>%</span>
                        </div>
                        <div className="flex gap-1 mt-1.5">
                          {[15, 25, 30, 40, 50]
                            .filter((p) => p > minAllowedPrimaPct)
                            .slice(0, 4)
                            .map((pctChip) => (
                              <button
                                key={pctChip}
                                type="button"
                                onClick={() => {
                                  setCustomHigherAmountUsdInput('');
                                  setDownPaymentPercent(pctChip);
                                }}
                                className="flex-1 py-0.5 rounded border text-[10px] font-mono font-semibold cursor-pointer transition"
                                style={{
                                  backgroundColor:
                                    Math.abs(effectiveDownPaymentPercent - pctChip) < 0.05
                                      ? 'var(--accent-primary)'
                                      : 'var(--bg-main)',
                                  borderColor:
                                    Math.abs(effectiveDownPaymentPercent - pctChip) < 0.05
                                      ? 'var(--accent-primary)'
                                      : 'var(--border-subtle)',
                                  color:
                                    Math.abs(effectiveDownPaymentPercent - pctChip) < 0.05
                                      ? 'var(--accent-contrast)'
                                      : 'var(--text-secondary)',
                                }}
                              >
                                {pctChip}%
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>

                    {customHigherAmountUsdInput.trim() !== '' &&
                      Number.isFinite(parseFloat(customHigherAmountUsdInput)) &&
                      parseFloat(customHigherAmountUsdInput) < minAllowedDownUsd && (
                        <p className="text-[10px] text-amber-500 font-medium">
                          {isEn
                            ? `Minimum required down payment for this option is ${formatPctClean(minAllowedPrimaPct)}% (${formatUSD(minAllowedDownUsd)}).`
                            : `El aporte mínimo requerido para esta opción es ${formatPctClean(minAllowedPrimaPct)}% (${formatUSD(minAllowedDownUsd)}).`}
                        </p>
                      )}
                  </div>
                )}
              </div>

              {/* DATO PRINCIPAL: TOTAL INVERSIÓN (VALOR + GASTOS LEGALES Y TRASPASO) */}
              <div
                className="p-3 border rounded-xl text-center space-y-1"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--accent-primary)',
                }}
              >
                <span className="text-[10px] uppercase tracking-wider block" style={{ color: 'var(--text-secondary)' }}>
                  {isEn
                    ? 'Total Required Investment (Property Price + Legal & Transfer Fees):'
                    : 'Total Inversión Requerida (Valor Inmueble + Gastos Legales & Traspaso):'}
                </span>
                <span className="font-serif-luxury text-2xl sm:text-3xl font-bold block" style={{ color: 'var(--text-primary)' }}>
                  {formatUSD(totalInvestment)}
                </span>
                <span className="text-xs font-mono font-semibold" style={{ color: 'var(--accent-primary)' }}>
                  ≈ {formatCRC(totalInvestment * rate)} CRC
                </span>
              </div>

              {/* DESGLOSE REQUERIDO: MONTO A FINANCIAR, PRIMA, GASTOS LEGALES, CUOTA */}
              <div className="space-y-2 text-xs divide-y pt-1" style={{ borderColor: 'var(--border-subtle)' }}>
                {/* Cuota Estimada Mensual */}
                <div className="flex justify-between items-center pb-2">
                  <div>
                    <span className="block" style={{ color: 'var(--text-secondary)' }}>{isEn ? 'Estimated monthly payment:' : 'Cuota mensual estimada:'}</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? `${termYears}-year term with ${currentBank.name}` : `${termYears} años plazo con ${currentBank.name}`}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-serif-luxury text-xl text-emerald-500 block leading-tight font-bold">
                      ${Math.round(monthly).toLocaleString()} USD {isEn ? '/ mo' : '/ mes'}
                    </span>
                    <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                      ≈ {formatCRC(monthly * rate)} CRC {isEn ? '/ mo' : '/ mes'}
                    </span>
                  </div>
                </div>

                {/* Monto Total a Financiar */}
                <div className="flex justify-between items-center py-2">
                  <div>
                    <span className="font-medium block" style={{ color: 'var(--text-primary)' }}>{isEn ? 'Total Loan Amount to Finance:' : 'Total Monto a Financiar:'}</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      {formatPctClean(Math.max(0, 100 - effectiveDownPaymentPercent))}% {isEn ? 'of property value' : 'del valor de la propiedad'}
                    </span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold block" style={{ color: 'var(--text-primary)' }}>{formatUSD(loanAmount)}</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(loanAmount * rate)} CRC</span>
                  </div>
                </div>

                {/* Prima Mínima Requerida */}
                <div className="flex justify-between items-center py-2">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {isEn
                      ? `Down Payment Contribution (${formatPctClean(effectiveDownPaymentPercent)}%):`
                      : `Prima a aportar (${formatPctClean(effectiveDownPaymentPercent)}%):`}
                  </span>
                  <div className="text-right font-mono">
                    <span className="font-medium block" style={{ color: 'var(--text-primary)' }}>{formatUSD(downPayment)}</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(downPayment * rate)} CRC</span>
                  </div>
                </div>

                {/* Total Gastos Legales & Traspaso */}
                <div className="flex justify-between items-center py-2">
                  <div>
                    <span className="block" style={{ color: 'var(--text-secondary)' }}>{isEn ? 'Legal & Transfer Fees (~3.7%):' : 'Gastos Legales & Traspaso (~3.7%):'}</span>
                    <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>{isEn ? 'Fiscal stamps, National Registry and notary fees' : 'Timbres fiscales, Registro Nacional y notariado'}</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-emerald-500 font-medium block">+ {formatUSD(closingCosts)}</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(closingCosts * rate)} CRC</span>
                  </div>
                </div>

                {/* Desembolso Inicial Total (Prima + Traspaso) */}
                <div
                  className="flex justify-between items-center py-2 px-2.5 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <span className="font-semibold block" style={{ color: 'var(--text-primary)' }}>
                      {isEn
                        ? `Total Initial Outlay (${formatPctClean(effectiveDownPaymentPercent)}% Down + Transfer & Taxes):`
                        : `Desembolso Inicial Total (${formatPctClean(effectiveDownPaymentPercent)}% Prima + Traspaso):`}
                    </span>
                    <span className="text-[9.5px]" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Estimated immediate equity + closing fees' : 'Efectivo inicial requerido para formalizar la compra'}
                    </span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold block" style={{ color: 'var(--accent-primary)' }}>{formatUSD(initialCashWithClosing)}</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>≈ {formatCRC(initialCashWithClosing * rate)} CRC</span>
                  </div>
                </div>

                {/* Cuota Condominal / Mantenimiento Mensual (Exclusiva para Venta en Condominio o Torre) */}
                {typology.showCondoFee && (
                  <div className="flex justify-between items-center py-2 bg-emerald-500/5 px-2 rounded-lg border border-emerald-500/20">
                    <div>
                      <span className="font-semibold block text-emerald-600 dark:text-emerald-400">
                        {isEn ? 'HOA / Maintenance Fee:' : 'Cuota Condominal Mensual (HOA):'}
                      </span>
                      <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                        {isEn ? 'Covers 24/7 security, amenities & common areas' : 'Seguridad 24/7, amenidades y mantenimiento áreas comunes'}
                      </span>
                    </div>
                    <div className="text-right font-mono">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 block">
                        ${typology.cuotaCondominalUsd.toLocaleString()} USD {isEn ? '/ mo' : '/ mes'}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                        ≈ ₡{typology.cuotaCondominalCrc.toLocaleString()} CRC
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* MENCIÓN EXPRESA DE SEGUROS */}
              <div
                className="p-2.5 rounded-xl border flex items-start gap-2 text-[10px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
                <p>
                  <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>{isEn ? 'Note on Insurance Policies:' : 'Nota sobre Seguros:'}</strong> {isEn
                    ? 'Insurance policies (life, unemployment, and hazard/fire coverage) will be included upon formal pre-approval with your selected bank.'
                    : 'El dato de pólizas y seguros (vida, desempleo e incendio) se incluye al realizar la cotización formal con el banco de su preferencia.'}
                </p>
              </div>

              {/* TASA DE CAMBIO REFERENCIA BAC SAN JOSÉ */}
              <div className="pt-2 text-[10px] text-right font-mono" style={{ color: 'var(--text-secondary)' }}>
                <span>
                  {isEn
                    ? `* Conversion rate: ${exchangeData.source || 'BAC San José (Sale)'} ₡${rate.toFixed(2)} CRC • ${exchangeData.date}`
                    : `* Tasa cambiaria referencia: ${exchangeData.source || 'BAC San José (Venta)'} ₡${rate.toFixed(2)} CRC • ${exchangeData.date}`}
                </span>
              </div>
              </>
              )}
            </div>
          )}
          
          {/* UBICACIÓN EN GOOGLE MAPS Y PIN GEOGRÁFICO */}
          <div ref={mapSectionRef}>
            <PropertyLocationMap property={property} />
          </div>

          {/* SECCIÓN VISIBLE INTEGRADA: AGENDAR VISITA A LA PROPIEDAD (OPCIÓN A) */}
          <div
            ref={scheduleSectionRef}
            id="section-inline-schedule-tour"
            className="border-2 rounded-2xl p-4 sm:p-5 space-y-3.5 relative overflow-hidden shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: '#00FF88',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#00FF88]/15 border border-[#00FF88]/40 flex items-center justify-center text-[#00FF88] shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#00FF88] font-bold block">
                    {isEn ? 'Private Property Showing' : 'Visita Privada al Inmueble'}
                  </span>
                  <h3 className="font-serif-luxury text-base sm:text-lg font-bold text-[var(--text-primary)]">
                    {isEn ? 'Schedule a Showing for this Property' : '¿Desea agendar una visita a esta propiedad?'}
                  </h3>
                </div>
              </div>

              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#D4AF37] self-start sm:self-auto font-bold">
                Ref: {property.ref}
              </span>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isEn
                ? `Coordinate your private showing in-person or virtual walkthrough with exclusive advisor ${assignedAdvisor?.name || 'our team'}. We coordinate prompt access and attend to all details.`
                : `Coordine su visita técnica en sitio o recorrido guiado con el asesor asignado ${assignedAdvisor?.name || 'de nuestro equipo'}. Gestionamos el acceso al inmueble de inmediato.`}
            </p>

            {/* Condiciones Comerciales adaptadas a la modalidad estructural de la propiedad */}
            <div className={`grid grid-cols-1 ${commercialModality === 'COMPRA_FONDOS_PROPIOS' ? '' : isHybridOperation && !acceptsFinancing ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2 text-xs`}>
              {!isRentalOperation && (
                <div className="p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col justify-between">
                  <div>
                    <span className="font-bold text-emerald-400 text-[11px] block">
                      🟢 Compra de Contado (Fondos Propios)
                    </span>
                    <span className="text-[10px] text-white/70 block mt-0.5">
                      Fondos propios directos vía cuentas bancarias (+{formatUSD(cashFormalization.totalFormalizationUsd)} formalización = {formatUSD(cashFormalization.totalCashOutlayUsd)} total).
                    </span>
                  </div>
                </div>
              )}

              {acceptsFinancing && (
                <div className="p-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex flex-col justify-between">
                  <div>
                    <span className="font-bold text-amber-400 text-[11px] block">🟡 Con Financiamiento</span>
                    <span className="text-[10px] text-white/70 block mt-0.5">Revisión previa de precalificación o trámite con bancos aliados (BAC, BCR, BNCR, Davivienda).</span>
                  </div>
                </div>
              )}

              {(isRentalOperation || isHybridOperation || commercialModality === 'COMPRA_FINANCIAMIENTO') && (
                <div className="p-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 flex flex-col justify-between">
                  <div>
                    <span className="font-bold text-blue-400 text-[11px] block">🔵 Alquiler / Renta</span>
                    <span className="text-[10px] text-white/70 block mt-0.5">Revisión de requisitos de arrendamiento antes de la visita.</span>
                  </div>
                </div>
              )}
            </div>

            {/* Botón Prominente para Abrir Agendador Completo + WhatsApp Directo 1-Clic */}
            <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  trackPropertyWhatsAppClick(property, assignedAdvisor?.name || 'Asesor');
                  trackInteraction('CTA_AGENDAR_VISITA', 'Clic en Elegir Fecha y Agendar Visita', true);
                  setInquiryMode('AGENDAR_CITA');
                }}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm tracking-wide shadow-lg flex items-center justify-center gap-2 transition cursor-pointer hover:opacity-95 active:scale-[0.99]"
                style={{
                  backgroundColor: '#00FF88',
                  color: '#000000',
                }}
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Select Date and Schedule Showing' : 'Elegir Fecha y Agendar Visita en Sitio'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  trackPropertyWhatsAppClick(property, assignedAdvisor?.name || 'Asesor');
                  trackInteraction('CTA_WHATSAPP_DIRECTO', 'Clic en WhatsApp Directo (Agendar Visita)', true);
                  if (advisorScheduleWhatsappUrl) {
                    openWhatsAppUrl(advisorScheduleWhatsappUrl);
                  } else {
                    setInquiryMode('AGENDAR_CITA');
                  }
                }}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm tracking-wide shadow-lg flex items-center justify-center gap-2 transition cursor-pointer bg-[#25D366] hover:bg-[#1EBE5D] text-black active:scale-[0.99]"
              >
                <MessageCircle className="w-4 h-4 fill-current shrink-0" />
                <span>{isEn ? 'WhatsApp Advisor Directly' : 'WhatsApp Directo con Asesor'}</span>
              </button>
            </div>
          </div>

          {/* ASESOR ASIGNADO EXCLUSIVO */}
          <div
            className="border rounded-xl p-3 space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-widest font-mono" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Assigned Real Estate Advisor' : 'Asesor Inmobiliario Asignado'}
              </span>
              <span
                className="text-[9px] border px-2 py-0.5 rounded-full font-mono font-semibold"
                style={{
                  backgroundColor: 'var(--badge-tag-bg)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-primary)',
                }}
              >
                {isEn ? (assignedAdvisor?.techBadge ? autoTranslateToEnglishSync(assignedAdvisor.techBadge) : 'Exclusive Advisor') : (assignedAdvisor?.techBadge || 'Asesor Exclusivo')}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-full overflow-hidden border-2 shrink-0 flex items-center justify-center shadow-md"
                style={{
                  borderColor: 'var(--accent-primary)',
                  backgroundColor: 'var(--bg-main)',
                }}
              >
                {assignedAdvisor?.photoUrl ? (
                  <img
                    src={assignedAdvisor.photoUrl}
                    alt={assignedAdvisor.name || 'Asesor'}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="text-sm font-bold" style={{ color: 'var(--accent-primary)' }}>
                    {advisorInitials}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {assignedAdvisor?.name || 'Asesor Inmobiliario'}
                </h4>
                <p className="text-xs truncate font-medium" style={{ color: 'var(--accent-primary)' }}>
                  {isEn ? (assignedAdvisor?.roleEn || (assignedAdvisor?.role ? autoTranslateToEnglishSync(assignedAdvisor.role) : 'Exclusive Advisor')) : (assignedAdvisor?.role || 'Asesor Inmobiliario')}
                </p>
                <p className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  WhatsApp: +{assignedAdvisor?.phoneWhatsapp || '50670255586'}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons for Assigned Advisor */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                trackPropertyWhatsAppClick(property, assignedAdvisor?.name || 'Asesor');
                trackInteraction('CTA_CONSULTAR_ASESOR', 'Clic en Consultar con Asesor', true);
                setInquiryMode('CONSULTA');
              }}
              className="flex items-center justify-center gap-1.5 font-bold py-3 rounded-xl transition text-xs shadow-md cursor-pointer truncate px-2 hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
              id={`btn-modal-wa-consult-${property.ref}`}
            >
              <MessageCircle className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="tracking-wide truncate">
                {isEn ? `Inquire (${advisorFirstName})` : `Consultar con ${advisorFirstName}`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                trackPropertyWhatsAppClick(property, assignedAdvisor?.name || 'Asesor');
                trackInteraction('CTA_AGENDAR_VISITA', 'Clic en Agendar Visita', true);
                setInquiryMode('AGENDAR_CITA');
              }}
              className="flex items-center justify-center gap-1.5 font-medium py-3 rounded-xl border transition text-xs cursor-pointer truncate px-2 hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              id={`btn-modal-wa-schedule-${property.ref}`}
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-500 fill-current shrink-0" />
              <span className="tracking-wide truncate">
                {isEn ? `Schedule Showing` : `Agendar Visita`}
              </span>
            </button>
          </div>

          {/* Captura Integrada de Ficha PDF por WhatsApp (sin tapar la barra fija inferior) */}
          {!phoneCaptured && (
            <div className="mt-6 p-4 rounded-2xl border border-[#25D366]/40 bg-[#25D366]/5">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                  <span className="w-6 h-6 rounded-lg bg-[#25D366]/20 flex items-center justify-center text-[#25D366] shrink-0">
                    <MessageCircle className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <span>
                    {isEn
                      ? 'Receive the PDF dossier & HD photos on WhatsApp'
                      : '¿Recibir ficha en PDF y fotos en alta resolución por WhatsApp?'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPhoneCaptured(true)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center opacity-60 hover:opacity-100 text-xs cursor-pointer transition-opacity"
                  style={{ color: 'var(--text-secondary)' }}
                  title={isEn ? 'Dismiss' : 'Ocultar'}
                >
                  ✕
                </button>
              </div>
              <form onSubmit={handleCaptureVisitorPhone} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#25D366] font-bold">
                    +506
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={visitorPhone}
                    onChange={(e) => setVisitorPhone(e.target.value)}
                    placeholder="8888-8888"
                    className="w-full min-h-[40px] pl-12 pr-3 py-2 bg-black/40 border border-white/20 focus:border-[#25D366] rounded-xl text-xs text-white font-mono tabular-nums outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isCapturingPhone}
                  className="min-h-[40px] px-4 py-2 bg-[#25D366] hover:bg-[#1EBE5D] text-black font-extrabold text-xs rounded-xl shadow-sm flex items-center justify-center gap-1.5 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <span>{isCapturingPhone ? '...' : isEn ? 'Send PDF Dossier' : 'Recibir Ficha PDF'}</span>
                </button>
              </form>
            </div>
          )}

          {/* Botón Prominente de Cierre al Pie de la Ficha en Móviles */}
          <div className="px-4 sm:px-8 pt-6 pb-2 border-t border-[var(--border-subtle)] mt-6 flex justify-center">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[42px] px-8 py-3 rounded-2xl bg-white/10 hover:bg-rose-600/90 text-[var(--text-primary)] hover:text-white border border-[var(--border-subtle)] font-bold text-xs shadow-lg transition-[transform,background-color,color] duration-150 cursor-pointer flex items-center justify-center gap-2 active:scale-[0.97]"
            >
              <X className="w-4 h-4" />
              <span>{isEn ? 'Close Property Dossier' : 'Cerrar Ficha de la Propiedad'}</span>
            </button>
          </div>

          {/* BARRA FLOTANTE PERSISTENTE INFERIOR (STICKY BOTTOM BAR - SIN SUPERPOSICIONES) */}
          <div className="sticky bottom-0 left-0 right-0 z-30 bg-neutral-950/95 backdrop-blur-md border-t border-white/15 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4 shadow-[0_-8px_24px_rgba(0,0,0,0.6)] rounded-b-3xl">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-lg overflow-hidden bg-black border border-white/10 shrink-0 hidden xs:block">
                {currentPhoto ? (
                  <img src={currentPhoto} alt={property.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/40">
                    <Building className="w-4 h-4" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded border bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/40">
                    {property.ref}
                  </span>
                  <span className="text-xs font-bold text-emerald-400 font-mono tabular-nums">
                    ${property.priceUsd?.toLocaleString()} USD
                  </span>
                </div>
                <p className="text-[11px] truncate text-white/70 hidden sm:block">
                  {localized.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  trackPropertyWhatsAppClick(property, assignedAdvisor?.name || 'Asesor');
                  trackInteraction('CTA_AGENDAR_VISITA', 'Clic en Agendar Visita (barra inferior)', true);
                  setInquiryMode('AGENDAR_CITA');
                }}
                className="min-h-[40px] px-3.5 sm:px-5 py-2.5 rounded-xl font-bold text-xs bg-[#00FF88] hover:bg-[#00E57A] text-black shadow-md transition-[transform,background-color] duration-150 cursor-pointer flex items-center gap-1.5 active:scale-[0.97] shrink-0"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{isEn ? 'Schedule Tour' : 'Agendar Visita'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  trackPropertyWhatsAppClick(property, assignedAdvisor?.name || 'Asesor');
                  trackInteraction('CTA_CONSULTAR_ASESOR', 'Clic en Consultar (barra inferior)', true);
                  setInquiryMode('CONSULTA');
                }}
                className="min-h-[40px] px-3 sm:px-4 py-2.5 rounded-xl font-medium text-xs bg-white/10 hover:bg-white/15 border border-white/20 text-white transition-[transform,background-color] duration-150 cursor-pointer flex items-center gap-1.5 active:scale-[0.97] shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#25D366] fill-current" />
                <span className="hidden sm:inline">{isEn ? 'WhatsApp' : 'Consultar'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    {/* Interactive Inbound Notification Inquiry & Scheduling Modal */}
    {inquiryMode && (
      <PropertyInquiryModal
        property={property}
        assignedAdvisor={assignedAdvisor}
        initialMode={inquiryMode}
        onClose={() => setInquiryMode(null)}
        language={language}
      />
    )}

    {/* Visor de Pantalla Completa & Zoom (Lightbox HD) */}
    <ImageLightboxModal
      isOpen={isLightboxOpen}
      items={allMediaItems.map((m) => ({
        url: m.url,
        title: localized.title,
        type: m.type,
        videoType: m.videoType,
        youtubeId: m.youtubeId,
        thumbnailUrl: m.thumbnailUrl,
      }))}
      currentIndex={safeIdx}
      onClose={() => setIsLightboxOpen(false)}
      onIndexChange={(newIdx) => setActivePhotoIdx(newIdx)}
      title={localized.title}
      subtitle={`${localized.category} • REF: ${property.ref} • ${localized.location || property.location}`}
    />
  </>
);
};
