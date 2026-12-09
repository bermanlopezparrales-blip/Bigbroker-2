import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Sparkles,
  Share2,
  Download,
  Copy,
  Check,
  Smartphone,
  Layers,
  FileText,
  Video,
  Play,
  QrCode,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Building,
  RefreshCw,
  Eye,
  Sliders,
  DollarSign,
  User,
  Phone,
  Image as ImageIcon,
  MessageCircle,
  ShieldCheck,
  Maximize2,
  AlertCircle,
} from 'lucide-react';
import { Property, AgencySettings } from '../../../types';
import { ActiveAdvisorInfo } from '../../../services/agencySettingsService';
import {
  renderPropertyMarketingPoster,
  generateFullCarouselPackage,
  CanvasFormat,
  CarouselSlideType,
  MarketingBrandingInfo,
} from '../../../utils/marketingCanvasGenerator';
import {
  generatePropertyMarketingKit,
  MarketingAudienceProfile,
  MarketingCreativeAngle,
  PropertyMarketingKit,
} from '../../../services/marketingAiService';

interface MarketingAiStudioViewProps {
  propertiesList: Property[];
  selectedProperty?: Property | null;
  onSelectProperty?: (property: Property) => void;
  settings?: AgencySettings;
  activeAdvisor?: ActiveAdvisorInfo;
}

export const MarketingAiStudioView: React.FC<MarketingAiStudioViewProps> = ({
  propertiesList = [],
  selectedProperty: initialSelectedProperty,
  onSelectProperty,
  settings,
  activeAdvisor,
}) => {
  // 1. Inmueble actualmente seleccionado
  const [currentProperty, setCurrentProperty] = useState<Property | null>(() => {
    return initialSelectedProperty || propertiesList[0] || null;
  });

  useEffect(() => {
    if (initialSelectedProperty) {
      setCurrentProperty(initialSelectedProperty);
    } else if (!currentProperty && propertiesList.length > 0) {
      setCurrentProperty(propertiesList[0]);
    }
  }, [initialSelectedProperty, propertiesList]);

  // 2. Pestaña del estudio de marketing
  const [activeStudioTab, setActiveStudioTab] = useState<
    'canvas' | 'carousel' | 'tiktok' | 'facebook' | 'shorts' | 'video'
  >('canvas');

  // 3. Opciones de Renderizado Canvas
  const [canvasFormat, setCanvasFormat] = useState<CanvasFormat>('TIKTOK_REEL_9_16');
  const [customHeadline, setCustomHeadline] = useState('');
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState('');
  const [showQrCode, setShowQrCode] = useState(true);
  const [showFinancials, setShowFinancials] = useState(true);

  // Estados de generación Canvas
  const [posterDataUrl, setPosterDataUrl] = useState<string>('');
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);

  // 4. Estados del Carrusel de 5 Láminas y Selección de Fotos
  const [carouselSlides, setCarouselSlides] = useState<{ slideNumber: number; title: string; dataUrl: string }[]>([]);
  const [carouselCustomPhotos, setCarouselCustomPhotos] = useState<Record<number, string>>({});
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isGeneratingCarousel, setIsGeneratingCarousel] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<string | null>(null);

  // 5. Motor de IA y Contenido Escrito (TikTok, Reels, Facebook)
  const [audienceProfile, setAudienceProfile] = useState<MarketingAudienceProfile>('GENERAL');
  const [creativeAngle, setCreativeAngle] = useState<MarketingCreativeAngle>('CURIOSIDAD');
  const [marketingKit, setMarketingKit] = useState<PropertyMarketingKit | null>(null);
  const [isLoadingKit, setIsLoadingKit] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // 6. Video Fit Mode (Sin recortes ni corte de bordes)
  const [videoFitMode, setVideoFitMode] = useState<'contain' | 'cover'>('contain');

  // Branding unificado
  const brandingInfo: MarketingBrandingInfo = useMemo(() => {
    let origin = typeof window !== 'undefined' ? window.location.origin : 'https://bermanbienesraices.com';
    if (typeof window !== 'undefined' && /^\d+\.\d+\.\d+\.\d+$/.test(window.location.hostname)) {
      const port = window.location.port ? `:${window.location.port}` : '';
      origin = `http://${window.location.hostname}.nip.io${port}`;
    }
    return {
      agencyName: settings?.agencyName || 'Agencia Inmobiliaria',
      logoUrl: settings?.logoUrl || '',
      advisorName: activeAdvisor?.name || currentProperty?.advisorName || 'Director Inmobiliario',
      advisorPhone: activeAdvisor?.phoneWhatsapp || currentProperty?.advisorPhone || settings?.generalWhatsapp || '+506 7025-5586',
      advisorEmail: activeAdvisor?.email || settings?.agencyEmail,
      websiteUrl: origin,
    };
  }, [settings, activeAdvisor, currentProperty]);

  // Al cambiar de propiedad, resetear fotos personalizadas
  useEffect(() => {
    if (currentProperty) {
      setSelectedPhotoUrl(currentProperty.imageUrl || '');
      setCustomHeadline('');
      setCarouselCustomPhotos({});
      setCarouselSlides([]);
    }
  }, [currentProperty?.id]);

  // --- EFECTO: GENERAR PORTADA CANVAS EN VIVO ---
  useEffect(() => {
    let isCancelled = false;
    async function updatePoster() {
      if (!currentProperty) return;
      setIsGeneratingPoster(true);
      try {
        const url = await renderPropertyMarketingPoster(currentProperty, brandingInfo, {
          format: canvasFormat,
          customHeadline: customHeadline.trim() || undefined,
          selectedImageUrl: selectedPhotoUrl || currentProperty.imageUrl,
          showQrCode,
          showFinancials,
        });
        if (!isCancelled) setPosterDataUrl(url);
      } catch (err) {
        console.warn('Error renderizando póster:', err);
      } finally {
        if (!isCancelled) setIsGeneratingPoster(false);
      }
    }
    updatePoster();
    return () => {
      isCancelled = true;
    };
  }, [currentProperty, brandingInfo, canvasFormat, customHeadline, selectedPhotoUrl, showQrCode, showFinancials]);

  // --- EFECTO: GENERAR CARRUSEL DE 5 LÁMINAS CON FOTOS SELECCIONADAS ---
  useEffect(() => {
    let isCancelled = false;
    async function updateCarousel() {
      if (!currentProperty || activeStudioTab !== 'carousel') return;
      setIsGeneratingCarousel(true);
      try {
        const customPhotosList = [0, 1, 2, 3, 4].map((idx) => carouselCustomPhotos[idx]);
        const slides = await generateFullCarouselPackage(
          currentProperty,
          brandingInfo,
          'FEED_PORTRAIT_4_5',
          customPhotosList
        );
        if (!isCancelled) setCarouselSlides(slides);
      } catch (err) {
        console.warn('Error generando carrusel:', err);
      } finally {
        if (!isCancelled) setIsGeneratingCarousel(false);
      }
    }
    updateCarousel();
    return () => {
      isCancelled = true;
    };
  }, [currentProperty, brandingInfo, activeStudioTab, carouselCustomPhotos]);

  // --- EFECTO: GENERAR KIT DE MARKETING IA (TIKTOK SIN PRECIO, CREATIVO Y LOTES) ---
  useEffect(() => {
    let isCancelled = false;
    async function updateAiKit() {
      if (!currentProperty) return;
      setIsLoadingKit(true);
      try {
        const kit = await generatePropertyMarketingKit(
          currentProperty,
          {
            agencyName: brandingInfo.agencyName,
            advisorName: brandingInfo.advisorName,
            advisorPhone: brandingInfo.advisorPhone,
          },
          audienceProfile,
          creativeAngle
        );
        if (!isCancelled) setMarketingKit(kit);
      } catch (err) {
        console.warn('Error generando kit de marketing:', err);
      } finally {
        if (!isCancelled) setIsLoadingKit(false);
      }
    }
    updateAiKit();
    return () => {
      isCancelled = true;
    };
  }, [currentProperty, brandingInfo, audienceProfile, creativeAngle]);

  // Fotos disponibles del inmueble
  const allPropertyPhotos: string[] = useMemo(() => {
    if (!currentProperty) return [];
    const list = [currentProperty.imageUrl, ...(currentProperty.galleryImages || [])].filter(Boolean);
    return Array.from(new Set(list));
  }, [currentProperty]);

  // Detección estricta de Lote / Terreno
  const isLandProperty = useMemo(() => {
    if (!currentProperty) return false;
    return (
      currentProperty.type === 'Lote' ||
      currentProperty.type === 'Terreno' ||
      currentProperty.type === 'Finca' ||
      /lote|terreno|finca/i.test(currentProperty.title || '') ||
      ((Number(currentProperty.bedrooms) || 0) === 0 &&
        (Number(currentProperty.bathrooms) || 0) === 0 &&
        (currentProperty.lotM2 || 0) > 0)
    );
  }, [currentProperty]);

  // Enlace web de la propiedad para compartir
  const propertyShareUrl = useMemo(() => {
    if (!currentProperty) return '';
    return `${brandingInfo.websiteUrl.replace(/\/$/, '')}/propiedad/${currentProperty.ref || currentProperty.id}`;
  }, [brandingInfo.websiteUrl, currentProperty]);

  // Copiar al portapapeles
  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch (err) {
      console.warn('Error copiando al portapapeles:', err);
    }
  };

  // Descarga de imagen individual
  const handleDownloadImage = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Descargar todas las 5 láminas en secuencia
  const handleDownloadFullCarousel = async () => {
    if (!carouselSlides || carouselSlides.length === 0 || !currentProperty) return;
    setDownloadProgress('Descargando láminas...');
    for (let i = 0; i < carouselSlides.length; i++) {
      const slide = carouselSlides[i];
      handleDownloadImage(
        slide.dataUrl,
        `carrusel_${currentProperty.ref}_lamina_${i + 1}_${slide.title.replace(/[^a-zA-Z0-9]/g, '_')}.jpg`
      );
      await new Promise((r) => setTimeout(r, 400));
    }
    setDownloadProgress('¡Todas descargadas!');
    setTimeout(() => setDownloadProgress(null), 3000);
  };

  // Reasignar foto a lámina de carrusel
  const handleAssignPhotoToSlide = (slideIdx: number, photoUrl: string) => {
    setCarouselCustomPhotos((prev) => ({
      ...prev,
      [slideIdx]: photoUrl,
    }));
  };

  // ============================================================================
  // ACCIONES DE COMPARTIR EN REDES SOCIALES
  // ============================================================================
  const triggerFeedback = (msg: string) => {
    setShareFeedback(msg);
    setTimeout(() => setShareFeedback(null), 3500);
  };

  // WhatsApp
  const handleShareWhatsApp = () => {
    if (!currentProperty) return;
    const text = `🏡 *${currentProperty.title}*\n📍 Ubicación: ${currentProperty.location}\n💰 Inversión: $${currentProperty.priceUsd.toLocaleString()} USD\n\n🔗 *Ver Ficha Interactiva, Fotos y Video Tour:*\n${propertyShareUrl}\n\n📲 Contáctame al ${brandingInfo.advisorPhone} (${brandingInfo.advisorName})`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
    triggerFeedback('Abriendo WhatsApp...');
  };

  // Facebook
  const handleShareFacebook = () => {
    if (!currentProperty) return;
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(propertyShareUrl)}`;
    window.open(url, '_blank', 'width=600,height=450');
    triggerFeedback('Abriendo Facebook...');
  };

  // TikTok
  const handleShareTikTok = async () => {
    if (marketingKit?.tiktok?.caption) {
      await handleCopyText(marketingKit.tiktok.caption, 'tt_share');
    }
    triggerFeedback('¡Texto de TikTok copiado! Abriendo TikTok...');
    window.open('https://www.tiktok.com/upload', '_blank');
  };

  // Instagram
  const handleShareInstagram = async () => {
    if (marketingKit?.instagram?.caption) {
      await handleCopyText(marketingKit.instagram.caption, 'ig_share');
    }
    triggerFeedback('¡Copy de Instagram copiado! Abriendo Instagram...');
    window.open('https://www.instagram.com/', '_blank');
  };

  // YouTube Studio
  const handleShareYouTube = async () => {
    if (marketingKit?.youtubeShorts?.seoTitle) {
      await handleCopyText(
        `${marketingKit.youtubeShorts.seoTitle}\n\n${marketingKit.youtubeShorts.videoDescription}`,
        'yt_share'
      );
    }
    triggerFeedback('¡Título SEO y descripción copiados! Abriendo YouTube Studio...');
    window.open('https://studio.youtube.com/channel/UC/videos/upload?d=bu', '_blank');
  };

  // Compartir Nativo (Teléfono Móvil)
  const handleNativeShare = async () => {
    if (!navigator.share || !currentProperty) return;
    try {
      await navigator.share({
        title: currentProperty.title,
        text: `Descubre esta captación exclusiva en ${currentProperty.location}: ${currentProperty.title}`,
        url: propertyShareUrl,
      });
      triggerFeedback('¡Compartido con éxito!');
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.warn('Error en compartir nativo:', err);
      }
    }
  };

  if (!currentProperty) {
    return (
      <div className="p-8 text-center text-white/50 bg-[#0A0A0A] rounded-2xl border border-white/10 space-y-3">
        <Building className="w-10 h-10 text-[#D4AF37] mx-auto animate-pulse" />
        <p className="text-sm font-semibold text-white">No hay propiedades disponibles en el catálogo.</p>
        <p className="text-xs">Ingresa una captación para utilizar el generador de Marketing & Redes IA.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. Cabecera del Estudio & Selector de Inmueble */}
      <div className="bg-[#0A0A0A] p-4 sm:p-5 rounded-2xl border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
              PROPTECH STUDIO SUITE
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-pink-500/20 text-pink-300 border border-pink-500/30">
              IA Multicanal 2026
            </span>
            {isLandProperty && (
              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                🌱 Modo Lote / Terreno Activo
              </span>
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-yellow-300" />
            <span>Marketing & Redes Sociales con Inteligencia Artificial</span>
          </h2>
          <p className="text-xs text-white/60">
            Portadas Canvas traslúcidas 1080p, carruseles de 5 láminas, guiones virales para TikTok (sin precio) y videos sin recortes.
          </p>
        </div>

        {/* Selector de Inmueble Activo */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="bg-[#121212] border border-white/15 rounded-xl px-3 py-2 flex items-center gap-2 shadow-sm">
            <Building className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <div className="text-left">
              <span className="block text-[9px] uppercase tracking-wider text-white/50 font-bold">
                Inmueble Activo:
              </span>
              <select
                value={currentProperty.id}
                onChange={(e) => {
                  const found = propertiesList.find((p) => p.id === e.target.value);
                  if (found) {
                    setCurrentProperty(found);
                    if (onSelectProperty) onSelectProperty(found);
                    setCarouselSlides([]);
                    setCarouselCustomPhotos({});
                  }
                }}
                className="bg-transparent text-white font-bold text-xs outline-none cursor-pointer max-w-[210px] sm:max-w-[260px] truncate"
              >
                {propertiesList.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#121212] text-white">
                    {p.ref} - {p.title} (${p.priceUsd.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Barra Superior de Compartir Directo en Redes Sociales */}
      <div className="p-3 bg-gradient-to-r from-purple-950/40 via-pink-950/40 to-amber-950/30 border border-purple-500/30 rounded-2xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Share2 className="w-4 h-4 text-pink-400" />
          <div>
            <span className="text-white text-xs font-bold block">Compartir Directo en Redes:</span>
            <span className="text-[10px] text-white/50">
              Envía la ficha interactiva, carrusel o video a tus redes oficiales con 1 toque
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* WhatsApp */}
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
            title="Compartir por WhatsApp"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>

          {/* Facebook */}
          <button
            type="button"
            onClick={handleShareFacebook}
            className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
            title="Compartir en Facebook"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Facebook</span>
          </button>

          {/* TikTok */}
          <button
            type="button"
            onClick={handleShareTikTok}
            className="px-2.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
            title="Copiar descripción y abrir TikTok Web"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>TikTok</span>
          </button>

          {/* Instagram */}
          <button
            type="button"
            onClick={handleShareInstagram}
            className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
            title="Copiar copy y abrir Instagram"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Instagram</span>
          </button>

          {/* YouTube */}
          <button
            type="button"
            onClick={handleShareYouTube}
            className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
            title="Subir a YouTube Studio"
          >
            <Video className="w-3.5 h-3.5" />
            <span>YouTube</span>
          </button>

          {/* Compartir Nativo Móvil */}
          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              title="Abrir menú de compartir de tu teléfono (Apps instaladas)"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Enviar a App</span>
            </button>
          )}
        </div>
      </div>

      {/* Toast Feedback */}
      {shareFeedback && (
        <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs text-center font-bold animate-fade-in">
          ✓ {shareFeedback}
        </div>
      )}

      {/* 3. Selector de Pestañas del Estudio de Marketing */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-[#080808] p-2 rounded-2xl border border-white/10">
        <button
          type="button"
          onClick={() => setActiveStudioTab('canvas')}
          className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
            activeStudioTab === 'canvas'
              ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] font-bold shadow-sm'
              : 'bg-white/[0.02] border-white/5 text-white/60 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>1. Portadas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveStudioTab('carousel')}
          className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
            activeStudioTab === 'carousel'
              ? 'bg-purple-500/20 border-purple-400 text-purple-300 font-bold shadow-sm'
              : 'bg-white/[0.02] border-white/5 text-white/60 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>2. Carrusel</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveStudioTab('tiktok')}
          className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
            activeStudioTab === 'tiktok'
              ? 'bg-pink-500/20 border-pink-400 text-pink-300 font-bold shadow-sm'
              : 'bg-white/[0.02] border-white/5 text-white/60 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>3. TikTok / Reels</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveStudioTab('facebook')}
          className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
            activeStudioTab === 'facebook'
              ? 'bg-blue-500/20 border-blue-400 text-blue-300 font-bold shadow-sm'
              : 'bg-white/[0.02] border-white/5 text-white/60 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>4. Facebook</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveStudioTab('shorts')}
          className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
            activeStudioTab === 'shorts'
              ? 'bg-rose-500/20 border-rose-400 text-rose-300 font-bold shadow-sm'
              : 'bg-white/[0.02] border-white/5 text-white/60 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Video className="w-3.5 h-3.5" />
          <span>5. Shorts</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveStudioTab('video')}
          className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
            activeStudioTab === 'video'
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold shadow-sm'
              : 'bg-white/[0.02] border-white/5 text-white/60 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Play className="w-3.5 h-3.5" />
          <span>6. Video Tour</span>
        </button>
      </div>

      {/* 4. CONTENIDO: TAB 1 - PORTADAS & BANNERS CANVAS */}
      {activeStudioTab === 'canvas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Panel Izquierdo: Controles de Personalización */}
          <div className="lg:col-span-5 bg-[#0A0A0A] p-4 sm:p-5 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="font-bold text-white text-xs sm:text-sm flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#D4AF37]" />
                <span>Personalización del Gráfico</span>
              </h3>
              <span className="text-[10px] text-emerald-400 font-mono font-bold">1080p Ultra HD</span>
            </div>

            {/* Formato */}
            <div>
              <label className="text-[10px] uppercase font-bold text-white/60 block mb-1.5">
                Formato de Red Social:
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'TIKTOK_REEL_9_16', label: 'Vertical 9:16', desc: 'TikTok / Reels' },
                  { id: 'FEED_PORTRAIT_4_5', label: 'Retrato 4:5', desc: 'Instagram Feed' },
                  { id: 'SQUARE_1_1', label: 'Cuadrado 1:1', desc: 'Facebook Post' },
                ].map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setCanvasFormat(fmt.id as CanvasFormat)}
                    className={`p-2 rounded-xl text-left border transition cursor-pointer ${
                      canvasFormat === fmt.id
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white font-bold shadow-sm'
                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <span className="block text-xs font-semibold">{fmt.label}</span>
                    <span className="text-[9px] text-white/40 block">{fmt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Gancho o Titular Superior */}
            <div>
              <label className="text-[10px] uppercase font-bold text-white/60 block mb-1">
                Gancho o Titular Superior (Headline):
              </label>
              <input
                type="text"
                value={customHeadline}
                onChange={(e) => setCustomHeadline(e.target.value)}
                placeholder="Ej: OPORTUNIDAD ÚNICA EN ESCAZÚ"
                className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-white/30 focus:border-[#D4AF37] outline-none"
              />
            </div>

            {/* Selector de Foto de Fondo */}
            <div>
              <label className="text-[10px] uppercase font-bold text-white/60 block mb-1.5">
                Seleccionar Foto del Inmueble ({allPropertyPhotos.length} disponibles):
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {allPropertyPhotos.map((url, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedPhotoUrl(url)}
                    className={`relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                      selectedPhotoUrl === url ? 'border-[#D4AF37] scale-105 shadow-md' : 'border-white/10 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={url} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                    <span className="absolute bottom-0.5 right-0.5 text-[8px] bg-black/80 text-white px-1 rounded font-mono">
                      #{i + 1}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Switches de Elementos Gráficos */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <label className="flex items-center justify-between p-2 rounded-xl bg-white/[0.02] border border-white/5 cursor-pointer">
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-[#D4AF37]" />
                  <span className="text-white text-xs">Incluir Código QR de la Ficha Web</span>
                </div>
                <input
                  type="checkbox"
                  checked={showQrCode}
                  onChange={(e) => setShowQrCode(e.target.checked)}
                  className="rounded bg-[#050505] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37] w-4 h-4 cursor-pointer"
                />
              </label>

              {!isLandProperty && (
                <label className="flex items-center justify-between p-2 rounded-xl bg-white/[0.02] border border-white/5 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-400" />
                    <span className="text-white text-xs">Calcular Cuota Bancaria Estimada</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={showFinancials}
                    onChange={(e) => setShowFinancials(e.target.checked)}
                    className="rounded bg-[#050505] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37] w-4 h-4 cursor-pointer"
                  />
                </label>
              )}
            </div>

            {/* Datos del Asesor Estampados */}
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 space-y-1 text-[11px]">
              <span className="text-[10px] font-bold text-[#D4AF37] uppercase block">
                Datos de Marca Estampados en la Imagen:
              </span>
              <p className="text-white/80">🏢 {brandingInfo.agencyName}</p>
              <p className="text-white/80">👤 Asesor: {brandingInfo.advisorName}</p>
              <p className="text-white/80">📞 WhatsApp: {brandingInfo.advisorPhone}</p>
            </div>

            {/* Botón de Descarga de Portada */}
            <button
              type="button"
              onClick={() =>
                handleDownloadImage(
                  posterDataUrl,
                  `portada_${currentProperty.ref}_${canvasFormat.toLowerCase()}.jpg`
                )
              }
              disabled={!posterDataUrl || isGeneratingPoster}
              className="w-full py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-lg disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Descargar Portada en Alta Resolución (JPG)</span>
            </button>
          </div>

          {/* Panel Derecho: Previsualizador del Póster */}
          <div className="lg:col-span-7 bg-[#050505] p-4 sm:p-6 rounded-2xl border border-white/10 flex flex-col items-center justify-center min-h-[500px]">
            {isGeneratingPoster ? (
              <div className="text-center text-white/50 space-y-3">
                <RefreshCw className="w-8 h-8 text-[#D4AF37] animate-spin mx-auto" />
                <p className="text-xs">Generando portada de alta definición...</p>
              </div>
            ) : posterDataUrl ? (
              <div className="relative group max-w-sm sm:max-w-md w-full">
                <img
                  src={posterDataUrl}
                  alt="Vista Previa de Portada"
                  className="w-full h-auto rounded-2xl shadow-2xl border border-white/20 max-h-[75vh] object-contain mx-auto"
                />
                <div className="absolute top-3 right-3 bg-black/80 px-2.5 py-1 rounded-lg text-[10px] font-mono text-emerald-400 border border-emerald-500/30">
                  {canvasFormat === 'TIKTOK_REEL_9_16'
                    ? '9:16 Vertical (1080x1920)'
                    : canvasFormat === 'FEED_PORTRAIT_4_5'
                    ? '4:5 Retrato (1080x1350)'
                    : '1:1 Cuadrado (1080x1080)'}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* 5. CONTENIDO: TAB 2 - CARRUSEL 5 LÁMINAS CON SELECTOR DE IMÁGENES */}
      {activeStudioTab === 'carousel' && (
        <div className="bg-[#0A0A0A] p-4 sm:p-5 rounded-2xl border border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h3 className="text-white font-bold text-sm sm:text-base flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-400" />
                <span>Carrusel Narrativo de 5 Láminas (Instagram & Facebook Feed)</span>
              </h3>
              <p className="text-xs text-white/50">
                Secuencia narrativa que guía al cliente: Portada ➔ Espacios / Vistas ➔ Entorno ➔ Finanzas ➔ Contacto y QR.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadFullCarousel}
                disabled={carouselSlides.length === 0 || !!downloadProgress}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer shadow-md disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadProgress || 'Descargar Carrusel Completo (5 Láminas)'}</span>
              </button>
            </div>
          </div>

          {isGeneratingCarousel ? (
            <div className="py-16 text-center text-white/50 space-y-3">
              <RefreshCw className="w-8 h-8 text-purple-400 animate-spin mx-auto" />
              <p className="text-xs">Generando las 5 láminas en alta resolución con Canvas traslúcido...</p>
            </div>
          ) : carouselSlides.length > 0 ? (
            <div className="space-y-4">
              {/* Selector de Lámina Activa */}
              <div className="flex items-center justify-center gap-2 overflow-x-auto pb-2">
                {carouselSlides.map((slide, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlideIndex(idx)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border flex items-center gap-1.5 ${
                      activeSlideIndex === idx
                        ? 'bg-purple-500/20 border-purple-400 text-purple-200 font-bold shadow-sm'
                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <span>Lámina {slide.slideNumber}</span>
                  </button>
                ))}
              </div>

              {/* Selector de Imagen Específica para la Lámina Activa */}
              <div className="bg-[#050505] p-3 rounded-2xl border border-white/10 space-y-2 max-w-2xl mx-auto">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-purple-400" />
                    <span>Seleccionar Foto para Lámina #{activeSlideIndex + 1}:</span>
                  </span>
                  <span className="text-[10px] text-white/50">Toca cualquier foto para reasignarla</span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {allPropertyPhotos.map((url, i) => {
                    const isSelectedForThisSlide =
                      carouselCustomPhotos[activeSlideIndex] === url ||
                      (!carouselCustomPhotos[activeSlideIndex] && (i === activeSlideIndex || (i === 0 && activeSlideIndex === 4)));
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAssignPhotoToSlide(activeSlideIndex, url)}
                        className={`relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                          isSelectedForThisSlide
                            ? 'border-purple-400 scale-105 shadow-md shadow-purple-500/20'
                            : 'border-white/10 opacity-60 hover:opacity-100'
                        }`}
                      >
                        <img src={url} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                        <span className="absolute bottom-0.5 right-0.5 text-[8px] bg-black/80 text-white px-1 rounded font-mono">
                          #{i + 1}
                        </span>
                        {isSelectedForThisSlide && (
                          <span className="absolute top-0.5 right-0.5 bg-purple-500 text-white rounded-full p-0.5">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vista Previa de la Lámina Seleccionada */}
              <div className="flex flex-col items-center justify-center">
                <div className="w-full max-w-sm sm:max-w-md relative group">
                  <img
                    src={carouselSlides[activeSlideIndex]?.dataUrl}
                    alt={`Lámina ${activeSlideIndex + 1}`}
                    className="w-full h-auto rounded-2xl shadow-2xl border border-white/15 max-h-[70vh] object-contain mx-auto"
                  />
                  <div className="absolute top-3 left-3 bg-black/80 px-2.5 py-1 rounded-lg text-[10px] font-mono text-purple-300 border border-purple-400/30">
                    Lámina {activeSlideIndex + 1} de 5: {carouselSlides[activeSlideIndex]?.title}
                  </div>
                </div>

                <div className="pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadImage(
                        carouselSlides[activeSlideIndex].dataUrl,
                        `carrusel_${currentProperty.ref}_lamina_${activeSlideIndex + 1}.jpg`
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer border border-white/10"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar Solo Lámina {activeSlideIndex + 1}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* 6. CONTENIDO: TAB 3 - TIKTOK & REELS (GUIÓN CON RESTRICCIÓN DE PRECIO Y ENFOQUES CREATIVOS) */}
      {activeStudioTab === 'tiktok' && marketingKit && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Panel Izquierdo: Gancho y Teleprompter */}
          <div className="lg:col-span-7 bg-[#0A0A0A] p-4 sm:p-5 rounded-2xl border border-white/10 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center font-bold">
                  TT
                </div>
                <h3 className="font-bold text-white text-sm">Guión de TikTok & Reels (Teleprompter)</h3>
              </div>

              {/* Selector de Segmento / Persona */}
              <select
                value={audienceProfile}
                onChange={(e) => setAudienceProfile(e.target.value as MarketingAudienceProfile)}
                className="bg-[#121212] border border-pink-500/30 text-pink-300 font-bold text-xs px-2.5 py-1.5 rounded-lg outline-none cursor-pointer"
              >
                <option value="GENERAL">Público General</option>
                <option value="INVERSIONISTA">Para Inversionistas</option>
                <option value="FAMILIA">Para Familias</option>
                <option value="PRIMERA_VIVIENDA">Primera Vivienda</option>
                <option value="LUJO">Propiedad de Lujo</option>
              </select>
            </div>

            {/* Aviso de Restricción de Precio Activa */}
            <div className="p-2.5 rounded-xl bg-pink-950/40 border border-pink-500/40 text-pink-200 flex items-center gap-2 text-[11px]">
              <ShieldCheck className="w-4 h-4 text-pink-400 shrink-0" />
              <span>
                <strong>Estrategia TikTok Activa:</strong> Cero mención de precio en el guión para obligar al usuario a comentar "INFO" o entrar a tu perfil.
              </span>
            </div>

            {/* Selector de Ángulos Creativos */}
            <div>
              <span className="text-[10px] font-bold text-white/50 uppercase tracking-wider block mb-1.5">
                Seleccionar Enfoque Creativo del Guión:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { id: 'CURIOSIDAD', label: 'Curiosidad Viral', icon: '⚡' },
                  { id: 'POV', label: 'POV Inmersivo', icon: '👁️' },
                  { id: 'TOUR', label: 'Tour 3 Razones', icon: '🚀' },
                  { id: 'STORYTELLING', label: 'Paz & Estilo', icon: '🌿' },
                ].map((ang) => (
                  <button
                    key={ang.id}
                    type="button"
                    onClick={() => setCreativeAngle(ang.id as MarketingCreativeAngle)}
                    className={`p-2 rounded-xl text-left border transition cursor-pointer ${
                      creativeAngle === ang.id
                        ? 'bg-pink-500/20 border-pink-400 text-pink-200 font-bold shadow-sm'
                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <span className="block text-xs font-semibold">{ang.icon} {ang.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Gancho de los 3 Segundos */}
            <div className="p-3.5 rounded-xl bg-pink-950/30 border border-pink-500/30 space-y-1.5">
              <span className="text-[10px] font-bold text-pink-400 uppercase tracking-wider flex items-center gap-1.5">
                ⚡ Gancho Magnético de los Primeros 3 Segundos (Hook):
              </span>
              <p className="text-white text-sm font-semibold leading-relaxed">
                "{marketingKit.tiktok.hook3s}"
              </p>
              <span className="text-[10px] text-pink-300/70 block">
                Audio sugerido: {marketingKit.tiktok.suggestedAudioStyle}
              </span>
            </div>

            {/* Teleprompter Escena por Escena */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-white/50 uppercase tracking-wider block">
                Estructura del Video (Duración estimada: 35 segundos):
              </span>

              {marketingKit.tiktok.scenes.map((scene, i) => (
                <div key={i} className="p-3 rounded-xl bg-[#050505] border border-white/5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-pink-500/20 text-pink-300">
                      ⏱️ {scene.secondRange}
                    </span>
                    <span className="text-[10px] text-white/40">Visual: {scene.visualAction}</span>
                  </div>
                  <p className="text-white text-xs leading-relaxed">
                    🗣️ <strong>Locución:</strong> "{scene.voiceoverText}"
                  </p>
                  <div className="pt-1 flex items-center gap-1.5 text-[10px] text-amber-300 font-mono">
                    <span>Texto en Pantalla:</span>
                    <span className="bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
                      {scene.onScreenText}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Botón de Copiar Guión */}
            <button
              type="button"
              onClick={() => handleCopyText(marketingKit.tiktok.teleprompterFullScript, 'tt_script')}
              className="w-full py-2.5 px-3 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
            >
              {copiedKey === 'tt_script' ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>{copiedKey === 'tt_script' ? '¡Guión Copiado!' : 'Copiar Guión para Grabar'}</span>
            </button>
          </div>

          {/* Panel Derecho: Caption y Hashtags Listos */}
          <div className="lg:col-span-5 bg-[#0A0A0A] p-4 sm:p-5 rounded-2xl border border-white/10 space-y-4 text-xs">
            <h3 className="font-bold text-white text-sm">Descripción & Hashtags de TikTok</h3>

            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-white/50 uppercase tracking-wider block">
                Texto para Publicar (Caption):
              </span>
              <textarea
                rows={9}
                readOnly
                value={marketingKit.tiktok.caption}
                className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-xs text-white leading-relaxed resize-none font-sans"
              />
            </div>

            <button
              type="button"
              onClick={() => handleCopyText(marketingKit.tiktok.caption, 'tt_caption')}
              className="w-full py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer border border-white/10"
            >
              {copiedKey === 'tt_caption' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copiedKey === 'tt_caption' ? '¡Texto y Hashtags Copiados!' : 'Copiar Descripción Completa'}</span>
            </button>

            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
              <span className="text-[10px] text-[#D4AF37] font-bold block">💡 Consejo para Viralizar en TikTok:</span>
              <p className="text-[11px] text-white/60 leading-relaxed">
                Descarga la portada vertical 9:16 en la Pestaña 1 y úsala como primer fotograma del video. Agrega música en tendencia dentro de la app de TikTok con volumen al 15% para que tu voz se escuche clara.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 7. CONTENIDO: TAB 4 - FACEBOOK & MARKETPLACE */}
      {activeStudioTab === 'facebook' && marketingKit && (
        <div className="bg-[#0A0A0A] p-4 sm:p-5 rounded-2xl border border-white/10 space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h3 className="text-white font-bold text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-400" />
                <span>Ficha Comercial para Facebook & Marketplace</span>
              </h3>
              <p className="text-[11px] text-white/50">
                {isLandProperty
                  ? 'Estructurada para inversionistas y compradores de tierra: metros, topografía, servicios y potencial.'
                  : 'Redactada para compradores calificados y familias: cálculo de cuota bancaria, prima requerida y asesoría.'}
              </p>
            </div>

            <a
              href="https://www.facebook.com/marketplace/create/rental"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-md self-start sm:self-auto"
            >
              <span>Abrir Facebook Marketplace</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold text-white/50 uppercase block mb-1">
                  Título de Publicación Sugerido:
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={marketingKit.facebook.title}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyText(marketingKit.facebook.title, 'fb_title')}
                    className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white cursor-pointer"
                  >
                    {copiedKey === 'fb_title' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-white/50 uppercase block mb-1">
                  Resumen Financiero y Condiciones:
                </span>
                <textarea
                  rows={4}
                  readOnly
                  value={marketingKit.facebook.financialPitch}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-xs text-white resize-none"
                />
              </div>

              <div>
                <span className="text-[10px] font-bold text-white/50 uppercase block mb-1">
                  Puntos Fuertes (Bullets):
                </span>
                <div className="p-3 rounded-xl bg-[#050505] border border-white/10 space-y-1 text-white/80">
                  {marketingKit.facebook.featuresBullets.map((f, i) => (
                    <p key={i}>{f}</p>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold text-white/50 uppercase block mb-1">
                  Descripción Completa Lista para Pegar:
                </span>
                <textarea
                  rows={12}
                  readOnly
                  value={marketingKit.facebook.fullDescription}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-xs text-white leading-relaxed resize-none"
                />
              </div>

              <button
                type="button"
                onClick={() => handleCopyText(marketingKit.facebook.fullDescription, 'fb_desc')}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
              >
                {copiedKey === 'fb_desc' ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                <span>{copiedKey === 'fb_desc' ? '¡Descripción Copiada!' : 'Copiar Descripción Completa'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. CONTENIDO: TAB 5 - YOUTUBE SHORTS */}
      {activeStudioTab === 'shorts' && marketingKit && (
        <div className="bg-[#0A0A0A] p-4 sm:p-5 rounded-2xl border border-white/10 space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h3 className="text-white font-bold text-sm flex items-center gap-2">
                <Video className="w-4 h-4 text-rose-400" />
                <span>YouTube Shorts (Video Vertical 9:16 + SEO)</span>
              </h3>
              <p className="text-[11px] text-white/50">
                Optimizado para posicionamiento en Google y búsquedas de bienes raíces en YouTube.
              </p>
            </div>

            <button
              type="button"
              onClick={handleShareYouTube}
              className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-md self-start sm:self-auto"
            >
              <span>Subir a YouTube Studio</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold text-white/50 uppercase block mb-1">
                  Título Optimizado para YouTube (Menos de 70 caracteres):
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={marketingKit.youtubeShorts.seoTitle}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyText(marketingKit.youtubeShorts.seoTitle, 'yt_title')}
                    className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white cursor-pointer"
                  >
                    {copiedKey === 'yt_title' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-white/50 uppercase block mb-1">
                  Guión de Voz en Off Rápido (30-40 segundos):
                </span>
                <textarea
                  rows={8}
                  readOnly
                  value={marketingKit.youtubeShorts.fastPacedVoiceover}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-xs text-white leading-relaxed resize-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold text-white/50 uppercase block mb-1">
                  Descripción del Video (con Enlace a la Ficha Interactiva):
                </span>
                <textarea
                  rows={8}
                  readOnly
                  value={marketingKit.youtubeShorts.videoDescription}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-xs text-white leading-relaxed resize-none"
                />
              </div>

              <div>
                <span className="text-[10px] font-bold text-white/50 uppercase block mb-1">
                  Etiquetas de Indexación (Tags):
                </span>
                <div className="p-2.5 rounded-xl bg-[#050505] border border-white/10 flex flex-wrap gap-1.5">
                  {marketingKit.youtubeShorts.tags.map((t, idx) => (
                    <span key={idx} className="bg-rose-500/10 text-rose-300 px-2 py-0.5 rounded text-[10px] font-mono">
                      #{t}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    `${marketingKit.youtubeShorts.seoTitle}\n\n${marketingKit.youtubeShorts.videoDescription}`,
                    'yt_all'
                  )
                }
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
              >
                {copiedKey === 'yt_all' ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                <span>{copiedKey === 'yt_all' ? '¡Todo Copiado!' : 'Copiar Título y Descripción'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. CONTENIDO: TAB 6 - VIDEO TOUR AJUSTADO (SIN RECORTES) */}
      {activeStudioTab === 'video' && (
        <div className="bg-[#0A0A0A] p-4 sm:p-5 rounded-2xl border border-white/10 space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h3 className="text-white font-bold text-sm flex items-center gap-2">
                <Play className="w-4 h-4 text-emerald-400" />
                <span>Video Tour & Redes (Visualización 100% Completa Sin Recortes)</span>
              </h3>
              <p className="text-[11px] text-white/50">
                Ajuste automático para que tus videos grabados en vertical (9:16) u horizontal (16:9) no pierdan encuadre ni corten información.
              </p>
            </div>

            {/* Selector de Ajuste: Sin Recortes vs Llenar */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-white/50 font-bold uppercase">Modo de Ajuste:</span>
              <button
                type="button"
                onClick={() => setVideoFitMode('contain')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  videoFitMode === 'contain'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold shadow-sm'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                }`}
                title="Muestra el 100% del video sin cortar bordes, cabezas ni textos"
              >
                <span>Ajuste Completo (Sin Recortes)</span>
              </button>

              <button
                type="button"
                onClick={() => setVideoFitMode('cover')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  videoFitMode === 'cover'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold shadow-sm'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                }`}
                title="Llena todo el contenedor recortando bordes"
              >
                <span>Centrado Relleno</span>
              </button>
            </div>
          </div>

          {currentProperty.videoUrl ? (
            <div className="space-y-4">
              <div className="relative bg-black rounded-2xl overflow-hidden border border-white/15 max-h-[72vh] flex items-center justify-center p-2">
                {currentProperty.videoUrl.includes('youtube.com') || currentProperty.videoUrl.includes('youtu.be') ? (
                  <iframe
                    src={currentProperty.videoUrl.replace('watch?v=', 'embed/')}
                    title="Video Tour"
                    className="w-full aspect-video rounded-xl"
                    allowFullScreen
                  />
                ) : (
                  <video
                    key={currentProperty.videoUrl + videoFitMode}
                    src={currentProperty.videoUrl}
                    controls
                    autoPlay
                    muted
                    loop
                    playsInline
                    className={`w-full max-h-[68vh] rounded-xl ${
                      videoFitMode === 'contain' ? 'object-contain' : 'object-cover'
                    }`}
                  />
                )}
                <div className="absolute top-4 left-4 bg-black/80 px-2.5 py-1 rounded-lg text-[10px] font-mono text-emerald-400 border border-emerald-500/30">
                  {videoFitMode === 'contain' ? '✓ Modo Sin Recorte Activo' : 'Modo Relleno'}
                </div>
              </div>

              {/* Botones de Acción de Video */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <a
                    href={currentProperty.videoUrl}
                    download={`video_${currentProperty.ref}.mp4`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer shadow-md"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar Video MP4</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer border border-white/10"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Compartir Video por WhatsApp</span>
                  </button>
                </div>

                <div className="text-[11px] text-white/50">
                  URL del Video Tour: <span className="font-mono text-white/70">{currentProperty.videoUrl}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-white/50 bg-[#050505] rounded-2xl border border-dashed border-white/15 space-y-3">
              <Video className="w-10 h-10 text-rose-400 mx-auto" />
              <p className="text-sm font-semibold text-white">Esta propiedad aún no tiene Video Tour asignado.</p>
              <p className="text-xs text-white/50 max-w-md mx-auto leading-relaxed">
                Puedes subir un video vertical (Reel o TikTok) grabado con tu celular desde la sección de Captaciones, o enlazar un video de YouTube para compartirlo directamente con tus clientes.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
