import { Property } from '../types';
import { buildWhatsAppUrl } from './phoneUtils';
import { getLocalizedProperty, isPropertyRentalOnly, isPropertyHybridSaleRent } from './propertyLocalization';
import {
  calculateCostaRicaCashFormalization,
  resolvePropertyCommercialModality,
  doesPropertyAcceptFinancing,
  getCommercialModalityMeta,
} from './costaRicaClosingCosts';
import { analyzePropertyTypology } from './propertyTypology';
import {
  extractContextualPropertyFeatures,
  sanitizeDescriptionForMode,
} from './propertyContextualFeatures';
import { resolvePropertyDualPrices, getCurrentExchangeRateDataSync } from '../services/currency';
import { BANK_RATES } from '../data/initialData';
import { getBankMinPrimaPct, formatPctClean, pickInitialPublicBankCode, resolvePublicFinancingOptions } from './bankFinancingUtils';
import { getStoredTheme, ThemeId } from '../services/themeService';
import {
  extractYouTubeId,
  isYouTubeUrl,
  getYouTubeThumbnail,
  getUnifiedMediaItems,
} from '../services/propertyMediaService';
import { getStoredCrmSession } from './crmPermissions';

export type FicheBrandingMode = 'branded' | 'agency_only' | 'colegaje' | 'whitelabel';

export interface PropertyHtmlOptions {
  agencyName?: string;
  agentName?: string;
  agentPhone?: string;
  agentEmail?: string;
  logoUrl?: string;
  agencyPhone?: string;
  agencyEmail?: string;
  lang?: 'es' | 'en';
  themeId?: ThemeId | string;
}

interface HtmlThemePalette {
  isDark: boolean;
  bgPage: string;
  cardBg: string;
  raisedBg: string;
  primary: string;
  accent: string;
  accentContrast: string;
  textMain: string;
  textSecondary: string;
  textMuted: string;
  borderSoft: string;
  badgeBg: string;
  badgeText: string;
}

function resolveOfficialHtmlThemePalette(themeId?: string): HtmlThemePalette {
  const effectiveId = (themeId || getStoredTheme() || 'obsidian-navy') as ThemeId;
  switch (effectiveId) {
    case 'corporate-blue':
      return {
        isDark: false,
        bgPage: '#F4F6F9',
        cardBg: '#FFFFFF',
        raisedBg: '#F8FAFC',
        primary: '#1E40AF',
        accent: '#1D4ED8',
        accentContrast: '#FFFFFF',
        textMain: '#0F172A',
        textSecondary: '#334155',
        textMuted: '#475569',
        borderSoft: '#E2E8F0',
        badgeBg: '#DBEAFE',
        badgeText: '#1E3A8A',
      };
    case 'warm-sand':
      return {
        isDark: false,
        bgPage: '#FAF7F2',
        cardBg: '#FFFFFF',
        raisedBg: '#F5EFE6',
        primary: '#7C2D12',
        accent: '#B45309',
        accentContrast: '#FFFFFF',
        textMain: '#29211D',
        textSecondary: '#4A3D36',
        textMuted: '#6B5B52',
        borderSoft: '#E7DDD0',
        badgeBg: '#FEF3C7',
        badgeText: '#78350F',
      };
    case 'emerald-forest':
      return {
        isDark: false,
        bgPage: '#F1F6F3',
        cardBg: '#FFFFFF',
        raisedBg: '#E8F0EB',
        primary: '#14532D',
        accent: '#166534',
        accentContrast: '#FFFFFF',
        textMain: '#12241A',
        textSecondary: '#2C4234',
        textMuted: '#415648',
        borderSoft: '#D2DFD6',
        badgeBg: '#DCFCE7',
        badgeText: '#14532D',
      };
    case 'editorial-slate':
      return {
        isDark: false,
        bgPage: '#F8FAFC',
        cardBg: '#FFFFFF',
        raisedBg: '#F1F5F9',
        primary: '#0F172A',
        accent: '#1E293B',
        accentContrast: '#FFFFFF',
        textMain: '#090D14',
        textSecondary: '#334155',
        textMuted: '#475569',
        borderSoft: '#CBD5E1',
        badgeBg: '#E2E8F0',
        badgeText: '#0F172A',
      };
    case 'terravia-organic':
      return {
        isDark: false,
        bgPage: '#FAF7F2',
        cardBg: '#FFFFFF',
        raisedBg: '#F4EFE6',
        primary: '#324F23',
        accent: '#CF8B39',
        accentContrast: '#FFFFFF',
        textMain: '#0E3D45',
        textSecondary: '#22362C',
        textMuted: '#2D4A3E',
        borderSoft: '#D8CCA8',
        badgeBg: '#EEF2E6',
        badgeText: '#324F23',
      };
    case 'obsidian-navy':
    default:
      return {
        isDark: true,
        bgPage: '#0B0F17',
        cardBg: '#141C28',
        raisedBg: '#1C2636',
        primary: '#D4AF37',
        accent: '#D4AF37',
        accentContrast: '#0B0F17',
        textMain: '#F1F5F9',
        textSecondary: '#CBD5E1',
        textMuted: '#94A3B8',
        borderSoft: 'rgba(255, 255, 255, 0.12)',
        badgeBg: 'rgba(212, 175, 55, 0.18)',
        badgeText: '#F3E8B5',
      };
  }
}

function escapeHtml(raw: any): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolvePublicServerOrigin(customDomain?: string): string {
  const isBrowser = typeof window !== 'undefined' && window.location;
  const currentHost = isBrowser ? window.location.hostname : '';
  const currentPort = isBrowser && window.location.port ? `:${window.location.port}` : '';
  const isIpHost = Boolean(currentHost && /^\d+\.\d+\.\d+\.\d+$/.test(currentHost));

  if (
    isBrowser &&
    currentHost &&
    !isIpHost &&
    !currentHost.includes('localhost') &&
    !currentHost.includes('127.0.0.1') &&
    !currentHost.includes('ais-dev')
  ) {
    return `${window.location.protocol}//${currentHost}${currentPort}`;
  }
  if (isIpHost) {
    return `http://${currentHost}.nip.io${currentPort}`;
  }
  if (customDomain && customDomain.trim()) {
    const cd = customDomain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (cd && !/^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(cd)) {
      return `https://${cd}`;
    }
  }
  if (isBrowser) {
    try {
      const stored = localStorage.getItem('bbr_agency_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.customDomain && typeof parsed.customDomain === 'string' && parsed.domainStatus === 'connected') {
          const cd = parsed.customDomain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
          if (cd && !/^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(cd)) {
            return `https://${cd}`;
          }
        }
      }
    } catch {}
    if (window.location.origin) {
      return window.location.origin;
    }
  }
  return 'http://34.63.120.172.nip.io:3003';
}

function resolveAbsoluteMediaUrl(url?: string): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const origin = resolvePublicServerOrigin();
  return `${origin}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

/**
 * Convierte un Blob de imagen en una cadena base64 comprimida y optimizada mediante un Canvas offscreen.
 */
function blobToCompressedBase64(
  blob: Blob,
  maxWidth = 1200,
  maxHeight = 900,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve) => {
    if (blob.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string) || '');
      reader.readAsDataURL(blob);
      return;
    }

    if (typeof Image === 'undefined') {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string) || '');
      reader.readAsDataURL(blob);
      return;
    }

    const img = new Image();
    const objUrl = URL.createObjectURL(blob);
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      try {
        const canvas = document.createElement('canvas');
        let width = img.naturalWidth || img.width || 800;
        let height = img.naturalHeight || img.height || 600;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string) || '');
          reader.readAsDataURL(blob);
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      } catch (_) {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string) || '');
        reader.readAsDataURL(blob);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string) || '');
      reader.readAsDataURL(blob);
    };

    img.src = objUrl;
  });
}

/**
 * Convierte una URL de imagen (relativa del servidor o remota) en un data URI Base64.
 */
export async function convertImageUrlToBase64(
  url: string,
  maxWidth = 1200,
  maxHeight = 900,
  quality = 0.82
): Promise<string> {
  if (!url || typeof window === 'undefined') return url || '';
  if (url.startsWith('data:image/')) return url;
  if (isYouTubeUrl(url)) {
    const ytThumb = getYouTubeThumbnail(url, 'hq');
    return convertImageUrlToBase64(ytThumb, maxWidth, maxHeight, quality);
  }

  let targetUrl = url;
  if (targetUrl.startsWith('/')) {
    targetUrl = `${window.location.origin}${targetUrl}`;
  }

  try {
    const response = await fetch(targetUrl, { mode: 'cors' }).catch(async () => {
      if (targetUrl.startsWith('http')) {
        return fetch(`/api/proxy-image?url=${encodeURIComponent(targetUrl)}`);
      }
      throw new Error('Fetch falló');
    });

    if (!response || !response.ok) {
      if (targetUrl.startsWith('http')) {
        const proxyRes = await fetch(`/api/proxy-image?url=${encodeURIComponent(targetUrl)}`);
        if (proxyRes.ok) {
          const blob = await proxyRes.blob();
          return await blobToCompressedBase64(blob, maxWidth, maxHeight, quality);
        }
      }
      return targetUrl;
    }

    const blob = await response.blob();
    return await blobToCompressedBase64(blob, maxWidth, maxHeight, quality);
  } catch (err) {
    console.warn('[FICHA-HTML] Error convirtiendo imagen a base64:', targetUrl, err);
    return targetUrl;
  }
}

function resolveNeutralUploadStreamUrl(url?: string, mode: FicheBrandingMode = 'branded'): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return '';
  if (isYouTubeUrl(trimmed)) {
    const ytId = extractYouTubeId(trimmed);
    return ytId ? `https://www.youtube.com/watch?v=${ytId}` : trimmed;
  }
  const isColegajeMode = mode === 'colegaje' || mode === 'whitelabel';
  if (isColegajeMode && trimmed.startsWith('/api/uploads/')) {
    // Host HTTPS neutro con certificado válido sin nombre de dominio de agencia captadora
    return `https://34-63-120-172.sslip.io${trimmed}`;
  }
  if (isColegajeMode && /^https?:\/\/[^/]+\/api\/uploads\//i.test(trimmed)) {
    const pathPart = trimmed.replace(/^https?:\/\/[^/]+/i, '');
    return `https://34-63-120-172.sslip.io${pathPart}`;
  }
  return resolveAbsoluteMediaUrl(trimmed);
}

/**
 * Convierte un video local/subido de tamaño moderado (<= 16 MB) en un data URI Base64 (video/mp4)
 * para que pueda reproducirse de forma 100% local en navegadores y vistas previas móviles (iPhone/Android)
 * sin depender de peticiones externas bloqueadas por el sandbox del visor de archivos.
 */
export async function convertVideoUrlToBase64(
  url?: string,
  maxBytes = 16 * 1024 * 1024
): Promise<string | null> {
  if (!url || typeof window === 'undefined') return null;
  const trimmed = url.trim();
  if (!trimmed || isYouTubeUrl(trimmed)) return null;
  if (trimmed.startsWith('data:video/')) return trimmed;

  const targetUrl = trimmed.startsWith('/') ? `${window.location.origin}${trimmed}` : trimmed;

  try {
    const resp = await fetch(targetUrl, { mode: 'cors' });
    if (!resp || !resp.ok) return null;

    const contentLen = Number(resp.headers.get('content-length') || 0);
    if (contentLen > maxBytes) return null;

    const blob = await resp.blob();
    if (!blob || blob.size === 0 || blob.size > maxBytes) return null;

    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = typeof reader.result === 'string' ? reader.result : null;
        if (!res) {
          resolve(null);
          return;
        }
        // Normalizar MIME a video/mp4 si viene genérico para máxima compatibilidad en WebKit iOS
        if (res.startsWith('data:application/octet-stream;base64,')) {
          resolve(res.replace('data:application/octet-stream;base64,', 'data:video/mp4;base64,'));
          return;
        }
        resolve(res);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.warn('[FICHA-HTML] No se pudo incrustar video en Base64 (se usará enlace directo):', err);
    return null;
  }
}

/**
 * Procesa todas las imágenes de la propiedad, el video local (si <= 16 MB) y el logo de la marca,
 * devolviendo un clon con multimedia anexada físicamente en Base64 para ejecución local en móvil y PC.
 */
export async function preparePropertyWithBase64Images(
  property: Property,
  logoUrl?: string,
  mode: FicheBrandingMode = 'branded'
): Promise<{ property: Property; embeddedLogoUrl?: string }> {
  const rawImages: string[] = [
    property.imageUrl,
    ...(property.galleryImages || []),
  ].filter(
    (img, idx, arr): img is string =>
      typeof img === 'string' &&
      Boolean(img.trim()) &&
      !isYouTubeUrl(img) &&
      arr.indexOf(img) === idx
  );

  // Convertimos hasta 20 imágenes en paralelo
  const targetImages = rawImages.slice(0, 20);
  const firstVideoSource =
    property.videoUrl ||
    (Array.isArray(property.videos) && property.videos.length > 0 ? property.videos[0]?.url : undefined);

  const [convertedImages, convertedLogo, inlineVideoDataUri] = await Promise.all([
    Promise.all(targetImages.map((img) => convertImageUrlToBase64(img, 1200, 900, 0.82))),
    logoUrl ? convertImageUrlToBase64(logoUrl, 400, 200, 0.9) : Promise.resolve(undefined),
    firstVideoSource ? convertVideoUrlToBase64(firstVideoSource, 16 * 1024 * 1024) : Promise.resolve(null),
  ]);

  const heroBase64 = convertedImages[0] || property.imageUrl;
  const galleryBase64 = convertedImages.length > 0 ? convertedImages : [heroBase64];

  const externalStreamUrl = firstVideoSource
    ? resolveNeutralUploadStreamUrl(firstVideoSource, mode)
    : undefined;

  const resolvedVideoUrl =
    inlineVideoDataUri || (property.videoUrl ? resolveNeutralUploadStreamUrl(property.videoUrl, mode) : undefined);

  const resolvedVideos = Array.isArray(property.videos)
    ? property.videos.map((v, idx) => ({
        ...v,
        url:
          idx === 0 && inlineVideoDataUri
            ? inlineVideoDataUri
            : resolveNeutralUploadStreamUrl(v.url, mode),
      }))
    : undefined;

  const clone: Property & { _externalVideoStreamUrl?: string } = {
    ...property,
    imageUrl: heroBase64,
    galleryImages: galleryBase64,
    videoUrl: resolvedVideoUrl,
    videos: resolvedVideos,
    _externalVideoStreamUrl: externalStreamUrl,
  };

  return {
    property: clone,
    embeddedLogoUrl: convertedLogo,
  };
}

export interface ResolvedPropertyMedia {
  hasVideo: boolean;
  primaryVideoUrl: string;
  externalPlayUrl: string;
  isInlineBase64Video: boolean;
  primaryVideoType: 'youtube' | 'local_upload' | 'file';
  youtubeId: string | null;
  youtubeEmbedUrl: string;
  youtubeWatchUrl: string;
  coverPhoto: string;
  cleanPhotos: string[];
}

export function resolvePropertyMediaForDossier(
  property: Property,
  mode: FicheBrandingMode = 'branded'
): ResolvedPropertyMedia {
  const unified = getUnifiedMediaItems(property);
  const firstVideo = unified.find((m) => m.type === 'video');

  const rawPhotos = [
    property.imageUrl,
    ...(Array.isArray(property.galleryImages) ? property.galleryImages : []),
  ].filter(
    (img, idx, arr): img is string =>
      typeof img === 'string' && Boolean(img.trim()) && !isYouTubeUrl(img) && arr.indexOf(img) === idx
  );

  if (rawPhotos.length === 0) {
    if (firstVideo?.youtubeId) {
      rawPhotos.push(getYouTubeThumbnail(firstVideo.youtubeId, 'hq'));
    } else {
      rawPhotos.push('https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80');
    }
  }

  const coverPhoto = rawPhotos[0];
  if (!firstVideo || !firstVideo.url) {
    return {
      hasVideo: false,
      primaryVideoUrl: '',
      externalPlayUrl: '',
      isInlineBase64Video: false,
      primaryVideoType: 'file',
      youtubeId: null,
      youtubeEmbedUrl: '',
      youtubeWatchUrl: '',
      coverPhoto,
      cleanPhotos: rawPhotos,
    };
  }

  const isInlineBase64 = firstVideo.url.startsWith('data:video/');
  const ytId = !isInlineBase64
    ? firstVideo.youtubeId || (isYouTubeUrl(firstVideo.url) ? extractYouTubeId(firstVideo.url) : null)
    : null;
  const vType = ytId ? 'youtube' : (firstVideo.videoType || 'local_upload');
  const absVideoUrl = isInlineBase64 || ytId ? firstVideo.url : resolveNeutralUploadStreamUrl(firstVideo.url, mode);
  const ytEmbedUrl = ytId
    ? `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&playsinline=1`
    : '';
  const ytWatchUrl = ytId ? `https://www.youtube.com/watch?v=${ytId}` : absVideoUrl;
  const externalPlayUrl =
    (property as any)._externalVideoStreamUrl ||
    (ytId ? ytWatchUrl : !isInlineBase64 ? absVideoUrl : '');

  return {
    hasVideo: true,
    primaryVideoUrl: absVideoUrl,
    externalPlayUrl,
    isInlineBase64Video: isInlineBase64,
    primaryVideoType: vType,
    youtubeId: ytId,
    youtubeEmbedUrl: ytEmbedUrl,
    youtubeWatchUrl: ytWatchUrl,
    coverPhoto,
    cleanPhotos: rawPhotos,
  };
}

export interface ResolvedPropertyGeo {
  hasExactCoords: boolean;
  lat: number;
  lng: number;
  zoom: number;
  googleMapsUrl: string;
  wazeUrl: string;
  embedUrlEs: string;
  embedUrlEn: string;
  displayAddress: string;
}

export function resolvePropertyGeoForDossier(property: Property): ResolvedPropertyGeo {
  const rawLat = Number(property.lat || property.locationPin?.lat || property.mapCoordinates?.lat || 0);
  const rawLng = Number(property.lng || property.locationPin?.lng || property.mapCoordinates?.lng || 0);
  const hasExactCoords = Boolean(rawLat && rawLng && !Number.isNaN(rawLat) && !Number.isNaN(rawLng));
  const lat = hasExactCoords ? rawLat : 9.9326;
  const lng = hasExactCoords ? rawLng : -84.1826;
  const zoom = Number(property.locationPin?.zoom || property.mapCoordinates?.zoom || (hasExactCoords ? 16 : 14)) || 15;

  const displayAddress =
    [property.location, property.distrito, property.canton, property.provincia]
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .join(', ') || property.zone || 'Costa Rica';

  const queryTarget = hasExactCoords
    ? `${lat},${lng}`
    : encodeURIComponent(`${displayAddress}, Costa Rica`);

  const googleMapsUrl =
    property.locationPin?.googleMapsUrl ||
    (hasExactCoords
      ? `https://www.google.com/maps?q=${lat},${lng}`
      : `https://www.google.com/maps/search/?api=1&query=${queryTarget}`);

  const wazeUrl =
    property.locationPin?.wazeUrl ||
    (hasExactCoords
      ? `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`
      : `https://waze.com/ul?q=${queryTarget}&navigate=yes`);

  const embedQuery = hasExactCoords ? `${lat},${lng}` : queryTarget;
  const embedUrlEs = `https://maps.google.com/maps?q=${embedQuery}&hl=es&z=${zoom}&output=embed`;
  const embedUrlEn = `https://maps.google.com/maps?q=${embedQuery}&hl=en&z=${zoom}&output=embed`;

  return {
    hasExactCoords,
    lat,
    lng,
    zoom,
    googleMapsUrl,
    wazeUrl,
    embedUrlEs,
    embedUrlEn,
    displayAddress,
  };
}

/**
 * Genera el documento HTML completo, interactivo y autónomo inspirado en la organización editorial
 * de Wasi (Pestañas Multimedia con Video Tour o Imagen de Portada automática + Precio Destacado +
 * Cuadrícula de Detalle en 3 Columnas + Características + Descripción + Mapa Interactivo Google Maps +
 * Panel Lateral de Asesor Oficial o Neutralidad Colegaje 100%).
 */
export function generatePropertyHtml(
  property?: Property | null,
  mode: FicheBrandingMode = 'branded',
  customAgencyNameOrOptions?: string | PropertyHtmlOptions,
  customAgentName?: string,
  customAgentPhone?: string,
  lang: 'es' | 'en' = 'es',
  customAgentEmail?: string,
  customLogoUrl?: string
): string {
  if (!property) {
    return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"><title>${lang === 'en' ? 'No Property Selected' : 'Sin Propiedad'}</title></head><body><p style="text-align:center;padding:40px;font-family:sans-serif;">${lang === 'en' ? 'No property selected.' : 'No hay propiedad seleccionada.'}</p></body></html>`;
  }

  let opts: PropertyHtmlOptions = {};
  if (typeof customAgencyNameOrOptions === 'object' && customAgencyNameOrOptions !== null) {
    opts = customAgencyNameOrOptions;
  } else {
    opts = {
      agencyName: typeof customAgencyNameOrOptions === 'string' ? customAgencyNameOrOptions : undefined,
      agentName: customAgentName,
      agentPhone: customAgentPhone,
      agentEmail: customAgentEmail,
      logoUrl: customLogoUrl,
      lang: lang,
    };
  }

  const effectiveLang = opts.lang || lang || 'es';
  const isEn = effectiveLang === 'en';
  const localizedProp = getLocalizedProperty(property, effectiveLang);
  const exchangeInfo = getCurrentExchangeRateDataSync();
  const dualPrices = resolvePropertyDualPrices(property, exchangeInfo);
  const typology = analyzePropertyTypology(property, dualPrices.rate);

  const isColegaje = mode === 'colegaje' || mode === 'whitelabel';
  const isAgencyOnly = mode === 'agency_only';
  const isBrandedWithAdvisor = mode === 'branded';
  const isBranded = isBrandedWithAdvisor || isAgencyOnly;

  const effectiveAgencyName = opts.agencyName || (isEn ? 'Real Estate & Properties' : 'Inmobiliaria & Bienes Raíces');
  const effectiveAgentName =
    opts.agentName ||
    property.asesorNombre ||
    property.advisorName ||
    (isEn ? 'Specialized Real Estate Advisor' : 'Asesor Inmobiliario Especializado');
  const effectiveAgentPhone =
    opts.agentPhone ||
    property.asesorTelefono ||
    property.advisorPhone ||
    '+506 7025-5586';
  const effectiveAgentEmail =
    opts.agentEmail ||
    property.asesorEmail ||
    (property as any).advisorEmail ||
    '';
  const effectiveLogoUrl = opts.logoUrl || (property as any).logoUrl || '';

  const effectiveAgencyPhone = opts.agencyPhone || effectiveAgentPhone;
  const effectiveAgencyEmail = opts.agencyEmail || effectiveAgentEmail;

  const cleanPhoneCall = effectiveAgentPhone.replace(/[^0-9+]/g, '');
  const cleanPhoneWa = effectiveAgentPhone.replace(/[^0-9]/g, '');
  const cleanAgencyPhone = effectiveAgencyPhone.replace(/[^0-9]/g, '');

  const avatarInitials =
    effectiveAgentName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'AI';

  const isRentalHtml = isPropertyRentalOnly(property);
  const isHybridHtml = isPropertyHybridSaleRent(property);
  const commercialModalityHtml = resolvePropertyCommercialModality(property);
  const acceptsFinancingHtml = doesPropertyAcceptFinancing(property);
  const modalityMetaHtml = getCommercialModalityMeta(commercialModalityHtml, isEn, acceptsFinancingHtml);
  const cashFormalHtml = calculateCostaRicaCashFormalization(
    dualPrices.saleUsd,
    dualPrices.rate,
    property.condicionesFondosPropios?.traspasoPagadoPor || 'COMPRADOR_100'
  );

  const priceMainDisplay = isRentalHtml
    ? `US$ ${(dualPrices.rentUsd || property.priceUsd || 0).toLocaleString()} / ${isEn ? 'mo' : 'mes'}`
    : property.currencyPrimary === 'CRC'
    ? `₡${dualPrices.saleCrc.toLocaleString()}`
    : `US$ ${dualPrices.saleUsd.toLocaleString()}`;

  const priceSubDisplay = isRentalHtml
    ? `≈ ₡${(dualPrices.rentCrc || 0).toLocaleString()} CRC / ${isEn ? 'mo' : 'mes'}`
    : property.currencyPrimary === 'CRC'
    ? `≈ US$ ${dualPrices.saleUsd.toLocaleString()} USD`
    : `≈ ₡${dualPrices.saleCrc.toLocaleString()} CRC`;

  const mediaInfo = resolvePropertyMediaForDossier(property, mode);
  const geoInfo = resolvePropertyGeoForDossier(property);
  const allImages = mediaInfo.cleanPhotos;

  const featuresList = extractContextualPropertyFeatures(property, effectiveLang);
  const effectiveDescription = sanitizeDescriptionForMode(localizedProp.description, mode);

  const pageTitle = isColegaje
    ? `${localizedProp.title} | Ref: ${localizedProp.ref}`
    : `${localizedProp.title} | Ref: ${localizedProp.ref} - ${effectiveAgencyName}`;

  const publicOrigin = resolvePublicServerOrigin();
  const ogCoverUrl = `${publicOrigin}/api/og-image/${encodeURIComponent(property.ref || property.id || 'prop')}.jpg`;
  const ogDescText = `📍 ${property.location || 'Costa Rica'} • ${priceMainDisplay} • ${
    property.constructionM2 ? `${property.constructionM2} m²` : ''
  } ${String(localizedProp.description || '').replace(/\s+/g, ' ').trim()}`.slice(0, 220);

  const officialTheme = !isColegaje ? resolveOfficialHtmlThemePalette(opts.themeId) : null;

  const navPrimary = isColegaje ? '#084887' : officialTheme!.primary;
  const accentHighlight = isColegaje ? '#F58A07' : officialTheme!.accent;
  const brandGold = isColegaje ? '#059669' : officialTheme!.accent;
  const accentContrast = isColegaje ? '#FFFFFF' : officialTheme!.accentContrast;
  const cssBgPage = isColegaje ? '#F3F5F8' : officialTheme!.bgPage;
  const cssCardBg = isColegaje ? '#FFFFFF' : officialTheme!.cardBg;
  const cssRaisedBg = isColegaje ? '#F8FAFC' : officialTheme!.raisedBg;
  const cssTextMain = isColegaje ? '#1E293B' : officialTheme!.textMain;
  const cssTextSecondary = isColegaje ? '#334155' : officialTheme!.textSecondary;
  const cssTextMuted = isColegaje ? '#64748B' : officialTheme!.textMuted;
  const cssBorderSoft = isColegaje ? '#E2E8F0' : officialTheme!.borderSoft;
  const cssBadgeBg = isColegaje ? '#FEF3C7' : officialTheme!.badgeBg;
  const cssBadgeText = isColegaje ? '#92400E' : officialTheme!.badgeText;
  const isOfficialDark = Boolean(officialTheme?.isDark);

  // Datos financieros y bancarios (para fichas oficiales con cálculo de financiamiento, prima configurable/sugerible + monto superior, traspaso e impuestos)
  const initialBankSelectCode = pickInitialPublicBankCode(property);
  const finResolutionHtml = resolvePublicFinancingOptions(property, initialBankSelectCode);
  const isBankLockedHtml = Boolean(!isRentalHtml && acceptsFinancingHtml && finResolutionHtml.isBankLocked);
  const initialBankHtml = finResolutionHtml.activeBank;
  const initialPrimaPct = finResolutionHtml.defaultPrimaPct;
  const quickPrimaOptionsHtml = finResolutionHtml.quickPrimaOptions;
  const minAllowedPrimaPctHtml = finResolutionHtml.minAllowedPrimaPct;
  const allowHigherAmountHtml = finResolutionHtml.allowHigherAmount;
  const termYearsHtml = finResolutionHtml.termYears || initialBankHtml.maxTermYears || 30;
  const saleUsdNum = Number(dualPrices.saleUsd || property.priceUsd || 0);
  const rentUsdNum = Number(dualPrices.rentUsd || (isRentalHtml ? property.priceUsd : 0) || 0);
  const rentCrcNum = Number(dualPrices.rentCrc || Math.round(rentUsdNum * dualPrices.rate));
  const closingCostsUsdInit = Math.round(saleUsdNum * 0.037);
  const totalInvestmentUsdInit = Math.round(saleUsdNum + closingCostsUsdInit);
  const downPaymentUsdInit = Math.round(saleUsdNum * (initialPrimaPct / 100));
  const initialCashWithClosingUsd = downPaymentUsdInit + closingCostsUsdInit;
  const loanAmountUsdInit = Math.max(0, saleUsdNum - downPaymentUsdInit);
  const initialBankRateUsd = initialBankHtml.rateUsd || initialBankHtml.rate || 8.25;
  const mRateInit = initialBankRateUsd / 100 / 12;
  const numMonthsHtmlInit = termYearsHtml * 12;
  const monthlyPaymentUsdInit =
    loanAmountUsdInit > 0 && mRateInit > 0
      ? Math.round(
          (loanAmountUsdInit * (mRateInit * Math.pow(1 + mRateInit, numMonthsHtmlInit))) /
            (Math.pow(1 + mRateInit, numMonthsHtmlInit) - 1)
        )
      : 0;

  const statusLabel =
    property.status === 'RESERVED'
      ? isEn ? 'Reserved' : 'Reservada'
      : property.status === 'UNDER_CONTRACT'
      ? isEn ? 'Under Option' : 'En Opción'
      : isEn ? 'Available' : 'Disponible';

  // Construcción de filas de "Detalle del Inmueble" (3 columnas estilo Wasi)
  const detailItems: Array<{ label: string; value: string }> = [
    { label: isEn ? 'Status' : 'Estado', value: statusLabel },
    { label: isEn ? 'Country' : 'País', value: 'Costa Rica' },
    { label: isEn ? 'Province' : 'Provincia', value: property.provincia || (property.location?.split(',').pop()?.trim() || 'Costa Rica') },
    { label: isEn ? 'City / Zone' : 'Cantón / Zona', value: [property.canton, property.distrito || property.zone].filter(Boolean).join(', ') || property.location || '-' },
    { label: isEn ? 'Property Type' : 'Tipo de inmueble', value: isEn ? (property.categoryEn || typology.styleLabelEn || property.category) : (property.category || typology.styleLabel) },
    { label: isEn ? 'Business / Modality' : 'Negocio', value: modalityMetaHtml.shortLabel || localizedProp.operation },
  ];

  if (property.constructionM2 && Number(property.constructionM2) > 0) {
    detailItems.push({ label: isEn ? 'Built Area' : 'Área Construida', value: `${Number(property.constructionM2).toLocaleString()} m²` });
  }
  if (property.lotM2 && Number(property.lotM2) > 0) {
    detailItems.push({ label: isEn ? 'Land / Lot Area' : 'Área Terreno', value: `${Number(property.lotM2).toLocaleString()} m²` });
  }
  if (!typology.isPureLot) {
    if (property.bedrooms !== undefined && property.bedrooms !== null && String(property.bedrooms) !== '' && String(property.bedrooms) !== '0') {
      detailItems.push({ label: isEn ? 'Bedrooms' : 'Habitaciones / Alcobas', value: String(property.bedrooms) });
    }
    if (property.bathrooms !== undefined && property.bathrooms !== null && String(property.bathrooms) !== '' && String(property.bathrooms) !== '0') {
      detailItems.push({ label: isEn ? 'Bathrooms' : 'Baños', value: String(property.bathrooms) });
    }
  }
  if (typology.parkingCount > 0 || (property.parking && String(property.parking) !== '0')) {
    detailItems.push({
      label: isEn ? 'Parking Spaces' : 'Parqueos',
      value: typology.parkingCount > 0 ? `${typology.parkingCount}` : String(property.parking),
    });
  }
  if (property.cuotaCondominalUsd && Number(property.cuotaCondominalUsd) > 0) {
    detailItems.push({
      label: isEn ? 'HOA / Condo Fee' : 'Cuota Condominal',
      value: `US$ ${Number(property.cuotaCondominalUsd).toLocaleString()}/mes`,
    });
  }
  detailItems.push({
    label: isEn ? 'Code / Reference' : 'Código / Referencia',
    value: localizedProp.ref || property.id,
  });

  const waLeadMsg = encodeURIComponent(
    isEn
      ? `Hello, I reviewed the property sheet Ref: ${localizedProp.ref} (${localizedProp.title}) and would like more information and to schedule a showing.`
      : `Hola, revisé la ficha de la propiedad Ref: ${localizedProp.ref} (${localizedProp.title}) y deseo más información y coordinar una visita.`
  );

  const emailSubject = encodeURIComponent(
    isEn
      ? `Inquiry: Property ${localizedProp.ref} - ${localizedProp.title}`
      : `Consulta sobre Propiedad ${localizedProp.ref} - ${localizedProp.title}`
  );

  const emailBody = encodeURIComponent(
    isEn
      ? `Hello ${effectiveAgentName},\n\nI am contacting you regarding property Ref: ${localizedProp.ref} (${localizedProp.title}) listed at ${priceMainDisplay}.\n\nPlease share further details and available showing times.\n\nThank you.`
      : `Hola ${effectiveAgentName},\n\nLe contacto respecto a la propiedad Ref: ${localizedProp.ref} (${localizedProp.title}) con precio ${priceMainDisplay}.\n\nMe gustaría recibir información adicional y disponibilidad para agendar una visita.\n\nSaludos cordiales.`
  );

  const mapEmbedSrc = isEn ? geoInfo.embedUrlEn : geoInfo.embedUrlEs;

  const emeraldText = isOfficialDark ? '#34D399' : '#059669';
  const emeraldBoxBg = isOfficialDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5';
  const emeraldBoxBorder = isOfficialDark ? 'rgba(52, 211, 153, 0.35)' : '#A7F3D0';
  const emeraldBoxText = isOfficialDark ? '#6EE7B7' : '#065F46';

  const formatUsdText = (n: number) => `US$ ${Math.round(n).toLocaleString()}`;
  const formatCrcText = (n: number) => `₡${Math.round(n).toLocaleString()} CRC`;

  // Construir bloque financiero oficial interactivo (Venta vs Alquiler, Selección de Banco, Prima 10% / 20%, Traspaso e Impuestos)
  // ÚNICAMENTE para fichas oficiales (!isColegaje); las de colegaje conservan su presentación limpia neutra.
  const officialFinancialSectionHtml = isColegaje
    ? ''
    : `
      <section class="calc-card" id="official-financial-desk">
        ${
          isHybridHtml
            ? `
          <div class="calc-tabs js-only" style="margin-bottom:14px;">
            <button type="button" id="html-hybrid-btn-venta" class="calc-tab-btn active" onclick="window.switchHtmlHybridTab('VENTA')">
              🏦 ${
                acceptsFinancingHtml
                  ? isEn ? 'Option 1: Purchase (Bank / Cash)' : 'Opción 1: Compra (Banco o Contado)'
                  : isEn ? 'Option 1: Cash Purchase' : 'Opción 1: Compra Contado'
              }
            </button>
            <button type="button" id="html-hybrid-btn-alquiler" class="calc-tab-btn" onclick="window.switchHtmlHybridTab('ALQUILER')">
              🔑 ${isEn ? 'Option 2: Monthly Lease' : 'Opción 2: Alquiler Mensual'}
            </button>
          </div>
        `
            : ''
        }

        ${
          isRentalHtml || isHybridHtml
            ? `
          <!-- MÓDULO OFICIAL DE ALQUILER -->
          <div id="html-rental-panel" class="${isRentalHtml ? '' : 'hidden-panel'}">
            <div class="calc-head-row">
              <span class="calc-kicker" style="color:${emeraldText};">
                🔑 ${isEn ? 'Rental Terms & Conditions' : 'Condiciones de Alquiler & Arrendamiento'}
              </span>
              <span class="modality-tag">${isEn ? 'Active Rental' : 'Alquiler Activo'}</span>
            </div>

            <div class="calc-highlight-box" style="border-color:${emeraldText};">
              <span class="calc-highlight-label">${isEn ? 'Monthly Rental Fee:' : 'Canon de Alquiler Mensual:'}</span>
              <div class="calc-highlight-usd" style="color:${emeraldText};">${formatUsdText(rentUsdNum)} / ${isEn ? 'mo' : 'mes'}</div>
              <div class="calc-highlight-crc">≈ ${formatCrcText(rentCrcNum)} / ${isEn ? 'mo' : 'mes'}</div>
            </div>

            <div class="calc-rows">
              <div class="calc-row">
                <div>
                  <strong>${isEn ? 'Security Deposit (1 month):' : 'Depósito de Garantía (1 mes):'}</strong>
                  <small>${isEn ? 'Refundable upon lease end and inspection' : 'Reembolsable al finalizar el contrato contra inspección'}</small>
                </div>
                <div class="calc-row-vals">
                  <strong>${formatUsdText(rentUsdNum)}</strong>
                  <small>≈ ${formatCrcText(rentCrcNum)}</small>
                </div>
              </div>
              <div class="calc-row">
                <div>
                  <strong>${isEn ? 'Contract Term:' : 'Plazo Contractual:'}</strong>
                  <small>${isEn ? 'Costa Rica Urban Tenancy Law' : 'Ley General de Arrendamientos Urbanos y Suburbanos'}</small>
                </div>
                <div class="calc-row-vals">
                  <strong>${isEn ? '12 Months (Renewable)' : '12 Meses (Renovables)'}</strong>
                </div>
              </div>
              <div class="calc-row">
                <div>
                  <strong>${isEn ? 'HOA / Maintenance Fee:' : 'Cuota Condominal / Mantenimiento:'}</strong>
                  <small>${isEn ? 'Security 24/7 & common areas' : 'Seguridad 24/7 y áreas comunes'}</small>
                </div>
                <div class="calc-row-vals">
                  <strong style="color:${emeraldText};">${
                    property.cuotaCondominalUsd && Number(property.cuotaCondominalUsd) > 0
                      ? `${formatUsdText(Number(property.cuotaCondominalUsd))}/${isEn ? 'mo' : 'mes'}`
                      : isEn ? 'Included in Rent' : 'Incluida en el Canon'
                  }</strong>
                </div>
              </div>
            </div>

            <div class="calc-note">
              <strong>ℹ️ ${isEn ? 'Tenant Requirements:' : 'Requisitos de Arrendamiento:'}</strong>
              ${
                isEn
                  ? 'Income verification, ID/DIMEX/Passport, plus first month rent and security deposit upon contract signing.'
                  : 'Comprobante de ingresos u orden patronal vigente, identificación al día y depósito de garantía + primer mes al firmar.'
              }
            </div>
          </div>
        `
            : ''
        }

        ${
          !isRentalHtml
            ? `
          <!-- MÓDULO OFICIAL DE COMPRA (FINANCIAMIENTO BANCARIO CON PRIMA 10%/20% + TRASPASO + CONTADO) -->
          <div id="html-sale-panel">
            ${
              acceptsFinancingHtml
                ? `
              <div class="calc-tabs js-only" style="margin-bottom:14px;">
                <button type="button" id="html-pm-btn-fin" class="calc-tab-btn active" onclick="window.switchHtmlPurchaseMode('FINANCIAMIENTO')">
                  🏦 ${isEn ? 'Bank Financing' : 'Con Financiamiento'}
                </button>
                <button type="button" id="html-pm-btn-cash" class="calc-tab-btn" onclick="window.switchHtmlPurchaseMode('FONDOS_PROPIOS')">
                  💵 ${isEn ? 'Cash / Own Funds' : 'De Contado (Fondos Propios)'}
                </button>
              </div>
            `
                : ''
            }

            ${
              acceptsFinancingHtml
                ? `
              <div id="html-financing-subpanel">
                <div class="calc-head-row">
                  <span class="calc-kicker">
                    🏦 ${isEn ? 'Costa Rica Banking & Financing Estimate' : 'Cálculo de Financiamiento, Bancos, Traspaso e Impuestos'}
                  </span>
                  <span class="pill-badge official" style="font-family:monospace;">
                    ${isBankLockedHtml ? (isEn ? '🔒 Configured Bank' : '🔒 Banco Configurado') : isEn ? 'Free Bank Selection' : 'Libre Elección Bancaria'}
                  </span>
                </div>

                <div class="calc-bank-bar">
                  <div class="calc-field-block">
                    <label for="html-bank-select">
                      ${
                        isBankLockedHtml
                          ? isEn ? 'Configured Lending Bank' : 'Banco Configurado para esta Propiedad'
                          : isEn ? 'Select Financing Bank' : 'Elija su Banco de Preferencia'
                      }
                    </label>
                    ${
                      isBankLockedHtml
                        ? `<div class="calc-locked-bank">🔒 ${escapeHtml(initialBankHtml.name)} · ${escapeHtml((isEn ? initialBankHtml.financingRangeLabelEn : initialBankHtml.financingRangeLabel) || '')} (~${initialBankRateUsd.toFixed(2)}% USD)</div>`
                        : `
                        <select id="html-bank-select" class="calc-bank-select" onchange="window.onHtmlBankChange(this.value)">
                          ${BANK_RATES.map(
                            (b) =>
                              `<option value="${escapeHtml(b.code)}" ${b.code === initialBankHtml.code ? 'selected' : ''}>${escapeHtml(b.name)} · ${escapeHtml((isEn ? b.financingRangeLabelEn : b.financingRangeLabel) || '80%-90%')} (~${(b.rateUsd || b.rate).toFixed(2)}% USD)</option>`
                          ).join('')}
                        </select>
                      `
                    }
                  </div>

                  <div class="calc-field-block">
                    <label id="html-prima-min-note">${
                      isEn
                        ? `Down Payment (Min. ${formatPctClean(minAllowedPrimaPctHtml)}%)`
                        : `Opción de Prima (Mín. ${formatPctClean(minAllowedPrimaPctHtml)}%)`
                    }</label>
                    <div id="html-prima-group" class="calc-prima-group js-only">
                      ${quickPrimaOptionsHtml
                        .map(
                          (pct) => `
                        <button type="button" data-prima-pct="${pct}" class="calc-prima-btn ${Math.abs(pct - initialPrimaPct) < 0.05 ? 'active' : ''}" onclick="window.setHtmlDownPayment(${pct})">
                          ${
                            pct === 0
                              ? isEn
                                ? '0% Down (100%)'
                                : '0% Prima (100%)'
                              : `${formatPctClean(pct)}% ${isEn ? 'Down' : 'Prima'}`
                          }
                        </button>
                      `
                        )
                        .join('')}
                      ${
                        allowHigherAmountHtml
                          ? `<button type="button" id="html-prima-custom-btn" class="calc-prima-btn" onclick="window.enableHtmlCustomPrima()">${isEn ? '+ Higher Amount' : '+ Monto / % Mayor'}</button>`
                          : ''
                      }
                    </div>
                    <div class="nojs-only" style="font-size:12px; font-weight:700; color:var(--wasi-blue);">
                      ${
                        isEn
                          ? `Estimated with ${formatPctClean(initialPrimaPct)}% Default Down Payment`
                          : `Calculado con opción por defecto de ${formatPctClean(initialPrimaPct)}% Prima`
                      }
                    </div>
                  </div>
                </div>

                ${
                  allowHigherAmountHtml
                    ? `
                <div id="html-custom-prima-panel" class="calc-custom-prima-panel hidden-panel js-only">
                  <div class="calc-custom-head">
                    <span id="html-custom-head-hint">${
                      isEn
                        ? `Calculate with down payment >= ${formatPctClean(minAllowedPrimaPctHtml)}% (${formatUsdText(Math.round(saleUsdNum * (minAllowedPrimaPctHtml / 100)))})`
                        : `Simular aporte superior al mínimo (${formatPctClean(minAllowedPrimaPctHtml)}% · ${formatUsdText(Math.round(saleUsdNum * (minAllowedPrimaPctHtml / 100)))})`
                    }</span>
                  </div>
                  <div class="calc-custom-grid">
                    <div>
                      <label for="html-custom-prima-usd">${isEn ? 'Higher Down Payment ($ USD)' : 'Monto de Prima Superior ($ USD)'}</label>
                      <input type="number" id="html-custom-prima-usd" class="calc-custom-input" min="0" step="1000" value="${downPaymentUsdInit}" oninput="window.onHtmlCustomPrimaUsdChange(this.value)" />
                    </div>
                    <div>
                      <label for="html-custom-prima-pct">${isEn ? 'Or Percentage (%)' : 'O Porcentaje (%)'}</label>
                      <input type="number" id="html-custom-prima-pct" class="calc-custom-input" min="${minAllowedPrimaPctHtml}" max="95" step="1" value="${formatPctClean(initialPrimaPct)}" oninput="window.onHtmlCustomPrimaPctChange(this.value)" />
                    </div>
                  </div>
                  <div id="html-custom-chips" class="calc-custom-chips">
                    ${[15, 25, 30, 40, 50]
                      .filter((p) => p > minAllowedPrimaPctHtml)
                      .slice(0, 4)
                      .map(
                        (p) =>
                          `<button type="button" class="calc-custom-chip" onclick="window.onHtmlCustomChipClick(${p})">${p}%</button>`
                      )
                      .join('')}
                  </div>
                </div>
                `
                    : ''
                }

                <div class="calc-highlight-box">
                  <span class="calc-highlight-label">
                    ${
                      isEn
                        ? 'Total Investment Required (Sale Price + Transfer & Taxes ~3.7%):'
                        : 'Gasto Total Incluido (Precio de Venta + Traspaso e Impuestos ~3.7%):'
                    }
                  </span>
                  <div class="calc-highlight-usd">${formatUsdText(totalInvestmentUsdInit)}</div>
                  <div class="calc-highlight-crc">≈ ${formatCrcText(totalInvestmentUsdInit * dualPrices.rate)}</div>
                </div>

                <div class="calc-rows">
                  <div class="calc-row">
                    <div>
                      <strong id="html-calc-term-title">${isEn ? `Estimated Monthly Payment (${termYearsHtml} yrs):` : `Cuota Mensual Estimada (${termYearsHtml} años):`}</strong>
                      <small id="html-calc-bank-term">${
                        isEn
                          ? `With ${escapeHtml(initialBankHtml.name)} (~${initialBankRateUsd.toFixed(2)}% USD)`
                          : `Con ${escapeHtml(initialBankHtml.name)} (~${initialBankRateUsd.toFixed(2)}% USD)`
                      }</small>
                    </div>
                    <div class="calc-row-vals">
                      <strong id="html-calc-monthly-usd" style="font-size:18px; color:${emeraldText};">${formatUsdText(monthlyPaymentUsdInit)} / ${isEn ? 'mo' : 'mes'}</strong>
                      <small id="html-calc-monthly-crc">≈ ${formatCrcText(monthlyPaymentUsdInit * dualPrices.rate)} / ${isEn ? 'mo' : 'mes'}</small>
                    </div>
                  </div>

                  <div class="calc-row">
                    <div>
                      <strong>${isEn ? 'Amount to Finance (Bank Loan):' : 'Monto a Financiar con el Banco:'}</strong>
                      <small id="html-calc-finance-pct">${formatPctClean(Math.max(0, 100 - initialPrimaPct))}% ${isEn ? 'of sale price' : 'del precio de venta'}</small>
                    </div>
                    <div class="calc-row-vals">
                      <strong id="html-calc-loan-usd">${formatUsdText(loanAmountUsdInit)}</strong>
                      <small id="html-calc-loan-crc">≈ ${formatCrcText(loanAmountUsdInit * dualPrices.rate)}</small>
                    </div>
                  </div>

                  <div class="calc-row">
                    <div>
                      <strong id="html-calc-prima-label">${isEn ? `Required Down Payment (${formatPctClean(initialPrimaPct)}%):` : `Prima Requerida (${formatPctClean(initialPrimaPct)}%):`}</strong>
                      <small>${isEn ? 'Initial buyer equity contribution' : 'Aporte inicial del comprador'}</small>
                    </div>
                    <div class="calc-row-vals">
                      <strong id="html-calc-prima-usd">${formatUsdText(downPaymentUsdInit)}</strong>
                      <small id="html-calc-prima-crc">≈ ${formatCrcText(downPaymentUsdInit * dualPrices.rate)}</small>
                    </div>
                  </div>

                  <div class="calc-row">
                    <div>
                      <strong>${isEn ? 'Transfer, Registry Stamps & Taxes (~3.7%):' : 'Gastos de Traspaso, Timbres e Impuestos (~3.7%):'}</strong>
                      <small>${isEn ? 'National Registry transfer tax, stamps & notary' : 'Impuesto de traspaso, timbres de Registro Nacional y notariado'}</small>
                    </div>
                    <div class="calc-row-vals">
                      <strong style="color:${emeraldText};">+ ${formatUsdText(closingCostsUsdInit)}</strong>
                      <small>≈ ${formatCrcText(closingCostsUsdInit * dualPrices.rate)}</small>
                    </div>
                  </div>

                  <div class="calc-row calc-row-accent">
                    <div>
                      <strong id="html-calc-initial-label">${
                        isEn
                          ? `Total Initial Outlay (${formatPctClean(initialPrimaPct)}% Down + Transfer & Taxes):`
                          : `Desembolso Inicial Total (${formatPctClean(initialPrimaPct)}% Prima + Traspaso e Impuestos):`
                      }</strong>
                      <small>${isEn ? 'Immediate cash needed to formalize' : 'Efectivo aproximado para formalizar la compra'}</small>
                    </div>
                    <div class="calc-row-vals">
                      <strong id="html-calc-initial-usd">${formatUsdText(initialCashWithClosingUsd)}</strong>
                      <small id="html-calc-initial-crc">≈ ${formatCrcText(initialCashWithClosingUsd * dualPrices.rate)}</small>
                    </div>
                  </div>

                  ${
                    typology.showCondoFee
                      ? `
                    <div class="calc-row">
                      <div>
                        <strong>${isEn ? 'Monthly HOA / Condo Fee:' : 'Cuota Condominal Mensual (HOA):'}</strong>
                        <small>${isEn ? 'Security 24/7 & common amenities' : 'Seguridad 24/7 y áreas comunes'}</small>
                      </div>
                      <div class="calc-row-vals">
                        <strong style="color:${emeraldText};">${formatUsdText(typology.cuotaCondominalUsd)} / ${isEn ? 'mo' : 'mes'}</strong>
                        <small>≈ ${formatCrcText(typology.cuotaCondominalCrc)}</small>
                      </div>
                    </div>
                  `
                      : ''
                  }
                </div>

                <div class="calc-note">
                  <strong>ℹ️ ${isEn ? 'Insurance Policies Note:' : 'Nota sobre Seguros y Avalúo:'}</strong>
                  ${
                    isEn
                      ? 'Life, unemployment, and property hazard insurance policies are added upon formal bank pre-approval.'
                      : 'Las pólizas de vida, desempleo e incendio se incorporan según cotización formal en el banco elegido.'
                  }
                </div>
              </div>
            `
                : ''
            }

            <div id="html-cash-subpanel" class="${acceptsFinancingHtml ? 'hidden-panel' : ''}">
              <div class="calc-head-row">
                <span class="calc-kicker" style="color:${emeraldText};">
                  💵 ${isEn ? 'Cash Purchase · Own Funds Breakdown' : 'Compra de Contado (Fondos Propios) • Traspaso e Impuestos'}
                </span>
                <span class="modality-tag">
                  ${acceptsFinancingHtml ? (isEn ? 'Cash Option' : 'Comparativa Contado') : isEn ? 'Cash Only' : 'Exclusiva Contado'}
                </span>
              </div>

              <div class="calc-highlight-box" style="border-color:${emeraldText};">
                <span class="calc-highlight-label">${isEn ? 'Total Real Cash Outlay (Price + Formalization & Taxes):' : 'Total Real a Desembolsar (Precio + Traspaso e Impuestos):'}</span>
                <div class="calc-highlight-usd" style="color:${emeraldText};">${formatUsdText(cashFormalHtml.totalCashOutlayUsd)}</div>
                <div class="calc-highlight-crc">≈ ${formatCrcText(cashFormalHtml.totalCashOutlayCrc)}</div>
              </div>

              <div class="calc-rows">
                <div class="calc-row">
                  <div>
                    <strong>${isEn ? 'Property Cash Price (100%):' : 'Valor de la Propiedad (Contado 100%):'}</strong>
                    <small>${isEn ? 'SINPE / SWIFT / Escrow' : 'Transferencia bancaria trazable / Escrow'}</small>
                  </div>
                  <div class="calc-row-vals">
                    <strong>${formatUsdText(cashFormalHtml.priceUsd)}</strong>
                    <small>≈ ${formatCrcText(cashFormalHtml.priceCrc)}</small>
                  </div>
                </div>
                <div class="calc-row">
                  <div>
                    <strong>${isEn ? 'Transfer Tax (1.50%):' : 'Impuesto de Traspaso (1.50%):'}</strong>
                    <small>${isEn ? 'National Registry mandatory tax' : 'Impuesto oficial de traspaso en Costa Rica'}</small>
                  </div>
                  <div class="calc-row-vals">
                    <strong>+ ${formatUsdText(cashFormalHtml.transferTaxUsd)}</strong>
                    <small>≈ ${formatCrcText(cashFormalHtml.transferTaxCrc)}</small>
                  </div>
                </div>
                <div class="calc-row">
                  <div>
                    <strong>${isEn ? 'Registry & Fiscal Stamps (~0.85%):' : 'Timbres Registrales y Fiscales (~0.85%):'}</strong>
                    <small>${isEn ? 'No mortgage stamps required' : 'Registro Nacional y Municipal (sin timbres hipotecarios)'}</small>
                  </div>
                  <div class="calc-row-vals">
                    <strong>+ ${formatUsdText(cashFormalHtml.registryStampsUsd)}</strong>
                    <small>≈ ${formatCrcText(cashFormalHtml.registryStampsCrc)}</small>
                  </div>
                </div>
                <div class="calc-row">
                  <div>
                    <strong>${isEn ? 'Notarial Fees + 13% VAT:' : 'Honorarios Notariales + IVA (13%):'}</strong>
                    <small>${isEn ? 'Public deed & Registry inscription' : 'Escritura pública e inscripción registral'}</small>
                  </div>
                  <div class="calc-row-vals">
                    <strong>+ ${formatUsdText(cashFormalHtml.legalTotalUsd)}</strong>
                    <small>≈ ${formatCrcText(cashFormalHtml.legalTotalCrc)}</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `
            : ''
        }
      </section>
    `;

  return `<!DOCTYPE html>
<html lang="${effectiveLang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pageTitle)}</title>
  <!-- Etiquetas OpenGraph para Vista Previa con Imagen de Portada en WhatsApp / Redes -->
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDescText)}" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${escapeHtml(ogCoverUrl)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDescText)}" />
  <meta name="twitter:image" content="${escapeHtml(ogCoverUrl)}" />
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --wasi-blue: ${navPrimary};
      --wasi-orange: ${accentHighlight};
      --brand-accent: ${brandGold};
      --accent-contrast: ${accentContrast};
      --bg-page: ${cssBgPage};
      --card-bg: ${cssCardBg};
      --raised-bg: ${cssRaisedBg};
      --text-main: ${cssTextMain};
      --text-secondary: ${cssTextSecondary};
      --text-muted: ${cssTextMuted};
      --border-soft: ${cssBorderSoft};
      --badge-bg: ${cssBadgeBg};
      --badge-text: ${cssBadgeText};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background: var(--bg-page);
      color: var(--text-main);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    .page-shell {
      max-width: 1180px;
      margin: 0 auto;
      padding: 20px 16px 48px;
    }
    /* Barra Superior Institucional o Neutral Colegaje */
    .top-brand-bar {
      background: var(--card-bg);
      border: 1px solid var(--border-soft);
      border-radius: 14px;
      padding: 14px 22px;
      margin-bottom: 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      box-shadow: 0 4px 16px rgba(15, 23, 42, ${isOfficialDark ? '0.35' : '0.04'});
    }
    .brand-left {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }
    .brand-logo-wrap img {
      max-height: 46px;
      max-width: 160px;
      object-fit: contain;
      border-radius: 8px;
      display: block;
    }
    .brand-icon-box {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      background: var(--wasi-blue);
      color: var(--accent-contrast);
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Montserrat', sans-serif;
      font-weight: 800;
      font-size: 14px;
      flex-shrink: 0;
    }
    .brand-titles h1 {
      font-family: 'Montserrat', sans-serif;
      font-size: 15px;
      font-weight: 800;
      color: var(--wasi-blue);
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .brand-titles p {
      font-size: 12px;
      color: var(--text-muted);
    }
    .brand-badges {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .pill-badge {
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
      border: 1px solid var(--border-soft);
    }
    .pill-badge.official {
      background: var(--badge-bg);
      color: var(--badge-text);
      border-color: var(--border-soft);
    }
    .pill-badge.colegaje {
      background: #D1FAE5;
      color: #065F46;
      border-color: #6EE7B7;
    }
    .pill-badge.code {
      background: var(--wasi-blue);
      color: var(--accent-contrast);
      border-color: var(--wasi-blue);
      font-family: monospace;
    }

    /* Layout Principal Estilo Wasi (8 cols izquierda / 4 cols derecha, o 100% ancho completo en modo sin marca) */
    .wasi-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 350px;
      gap: 24px;
      align-items: start;
    }
    .wasi-layout.full-width {
      grid-template-columns: 1fr;
    }
    .wasi-main-card {
      background: var(--card-bg);
      border: 1px solid var(--border-soft);
      border-radius: 16px;
      padding: 26px 28px;
      box-shadow: 0 8px 28px rgba(15, 23, 42, ${isOfficialDark ? '0.4' : '0.05'});
      min-width: 0;
    }

    /* Título Principal Estilo Wasi */
    .prop-location-crumb {
      font-size: 13px;
      color: var(--text-muted);
      font-weight: 600;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .prop-main-title {
      font-family: 'Montserrat', sans-serif;
      font-size: 24px;
      font-weight: 800;
      color: var(--wasi-blue);
      line-height: 1.28;
      padding-bottom: 12px;
      border-bottom: 2px solid var(--wasi-blue);
      margin-bottom: 18px;
      word-break: break-word;
    }

    /* Pestañas Superiores Estilo Wasi */
    .wasi-tabs {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 3px;
      border-bottom: 2px solid var(--wasi-blue);
    }
    .wasi-tab-btn {
      font-family: 'Montserrat', sans-serif;
      font-size: 12.5px;
      font-weight: 700;
      padding: 9px 18px;
      border: none;
      border-radius: 8px 8px 0 0;
      cursor: pointer;
      background: var(--wasi-orange);
      color: #FFFFFF;
      transition: background 0.2s, opacity 0.2s;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .wasi-tab-btn:hover {
      filter: brightness(1.06);
    }
    .wasi-tab-btn.active {
      background: var(--wasi-blue);
      color: #FFFFFF;
    }
    .wasi-tab-btn.map-jump {
      margin-left: auto;
      background: #E2E8F0;
      color: #1E293B;
    }
    .wasi-tab-btn.map-jump:hover {
      background: #CBD5E1;
    }

    /* Visor Multimedia (Video si existe / Portada y Galería si no) */
    .media-stage-box {
      position: relative;
      background: #0F172A;
      border: 1px solid var(--border-soft);
      border-top: none;
      border-radius: 0 0 12px 12px;
      overflow: hidden;
      margin-bottom: 22px;
    }
    .status-ribbon {
      position: absolute;
      top: 14px;
      left: 14px;
      z-index: 25;
      background: var(--wasi-orange);
      color: #FFFFFF;
      font-family: 'Montserrat', sans-serif;
      font-size: 11.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      padding: 5px 12px;
      border-radius: 5px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
      pointer-events: none;
    }
    .video-stage {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      max-height: 520px;
      min-height: 260px;
      overflow: hidden;
      background: #000000;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .video-stage iframe,
    .video-stage video {
      width: 100%;
      height: 100%;
      border: 0;
      display: block;
      object-fit: contain;
      background: #000;
    }
    .video-external-bar {
      background: #0F172A;
      color: #E2E8F0;
      padding: 8px 14px;
      font-size: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      border-top: 1px solid rgba(255,255,255,0.1);
    }
    .video-external-bar a {
      color: #FBBF24;
      font-weight: 700;
      text-decoration: none;
    }
    .video-external-bar a:hover {
      text-decoration: underline;
    }

    /* Carrusel Fotorama con altura explícita + Modo Nativo iPhone QuickLook (no-js) */
    .pf-slide-radio {
      position: absolute;
      opacity: 0;
      pointer-events: none;
      width: 0;
      height: 0;
    }
    .carousel-viewport {
      position: relative;
      width: 100%;
      height: 480px;
      background: #0B1120;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
    }
    .pf-slide-panel {
      width: 100%;
      height: 100%;
      display: none;
      align-items: center;
      justify-content: center;
      position: relative;
    }
    .pf-slide-panel img {
      max-width: 100%;
      max-height: 100%;
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
      background: #0B1120;
      cursor: zoom-in;
    }
    ${allImages
      .map(
        (_, i) => `
    #pf-slide-${i}:checked ~ .carousel-viewport .pf-slide-panel-${i} { display: flex; }
    #pf-slide-${i}:checked ~ .thumbs-bar .pf-thumb-${i} { border-color: var(--wasi-orange); opacity: 1; transform: translateY(-1px); }
    `
      )
      .join('')}
    .carousel-nav {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.78);
      color: #FFFFFF;
      border: 1.5px solid rgba(255, 255, 255, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      font-weight: 800;
      cursor: pointer;
      z-index: 20;
      text-decoration: none;
      box-shadow: 0 4px 14px rgba(0,0,0,0.45);
    }
    .carousel-nav:hover { background: rgba(15, 23, 42, 0.96); }
    .carousel-nav.prev { left: 12px; }
    .carousel-nav.next { right: 12px; }
    .carousel-counter {
      position: absolute;
      bottom: 12px;
      right: 12px;
      background: rgba(15, 23, 42, 0.82);
      color: #FFFFFF;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-family: monospace;
      font-weight: 700;
      z-index: 20;
      border: 1px solid rgba(255,255,255,0.2);
    }
    .carousel-zoom-hint {
      position: absolute;
      bottom: 12px;
      left: 12px;
      background: rgba(15, 23, 42, 0.78);
      color: #FFFFFF;
      padding: 4px 11px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
      z-index: 20;
      border: 1px solid rgba(255,255,255,0.2);
      cursor: pointer;
    }
    .thumbs-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      overflow-x: auto;
      padding: 10px 12px;
      background: var(--raised-bg);
      border-top: 1px solid var(--border-soft);
      scrollbar-width: thin;
      -webkit-overflow-scrolling: touch;
    }
    .thumb-btn {
      width: 86px;
      height: 60px;
      flex: 0 0 86px;
      border-radius: 7px;
      overflow: hidden;
      cursor: pointer;
      border: 2.5px solid transparent;
      opacity: 0.72;
      transition: all 0.18s;
      background: #CBD5E1;
      display: block;
      text-decoration: none;
    }
    .thumb-btn:hover { opacity: 1; }
    .thumb-btn img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    /* =====================================================================
       SOPORTE NATIVO VISTA PREVIA iPHONE / WHATSAPP QUICKLOOK (MODO no-js)
       Cuando iOS QuickLook deshabilita JS, garantiza que TODAS las fotos y
       el video sean 100% visibles y accionables al hacer toque/clic.
       ===================================================================== */
    body.js-ready .nojs-only { display: none !important; }
    body.no-js .js-only { display: none !important; }
    body.no-js #stage-gallery.hidden-panel { display: block !important; }

    .nojs-video-poster-link {
      position: relative;
      display: block;
      width: 100%;
      background: #0B1120;
      text-decoration: none;
      overflow: hidden;
    }
    .nojs-video-poster-link img {
      width: 100%;
      height: 360px;
      max-height: 460px;
      object-fit: contain;
      background: #0B1120;
      display: block;
      opacity: 0.92;
    }
    .nojs-play-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      background: rgba(15, 23, 42, 0.35);
      padding: 16px;
      text-align: center;
    }
    .nojs-play-circle {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      background: var(--wasi-orange);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 30px;
      box-shadow: 0 8px 26px rgba(0, 0, 0, 0.5);
      border: 3px solid #FFFFFF;
    }
    .nojs-play-badge {
      background: rgba(15, 23, 42, 0.9);
      color: #FFFFFF;
      font-size: 13px;
      font-weight: 800;
      padding: 7px 16px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.28);
    }

    .nojs-gallery-wrap {
      background: var(--card-bg);
      padding: 14px;
    }
    .nojs-gallery-head {
      font-family: 'Montserrat', sans-serif;
      font-size: 13.5px;
      font-weight: 800;
      color: var(--wasi-blue);
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
    }
    .nojs-gallery-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .nojs-photo-card {
      position: relative;
      border-radius: 10px;
      overflow: hidden;
      background: #0F172A;
      border: 1px solid var(--border-soft);
      display: block;
      text-decoration: none;
    }
    .nojs-photo-card.hero-span {
      grid-column: 1 / -1;
    }
    .nojs-photo-card img {
      width: 100%;
      height: auto;
      max-height: 520px;
      object-fit: contain;
      display: block;
      background: #0F172A;
    }
    .nojs-photo-tag {
      position: absolute;
      bottom: 8px;
      right: 8px;
      background: rgba(15, 23, 42, 0.82);
      color: #FFFFFF;
      font-size: 11px;
      font-family: monospace;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 999px;
    }

    /* Lightbox CSS puro (:target) sin JS + Lightbox Interactivo JS */
    .css-target-lightbox {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(5, 10, 20, 0.96);
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .css-target-lightbox:target {
      display: flex;
    }
    .css-target-lightbox img {
      max-width: 96vw;
      max-height: 86vh;
      object-fit: contain;
      border-radius: 10px;
    }
    .lb-close-btn {
      position: absolute;
      top: 16px;
      right: 16px;
      background: #FFFFFF;
      color: #0F172A;
      padding: 8px 15px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 800;
      text-decoration: none;
      border: none;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(0,0,0,0.4);
      z-index: 20;
    }
    .lb-arrow-btn {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: rgba(255,255,255,0.18);
      color: #FFFFFF;
      border: 1.5px solid rgba(255,255,255,0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      font-weight: 800;
      text-decoration: none;
      cursor: pointer;
      z-index: 20;
    }
    .lb-arrow-btn.prev { left: 14px; }
    .lb-arrow-btn.next { right: 14px; }

    #js-photo-lightbox {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 10000;
      background: rgba(5, 10, 20, 0.96);
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    #js-photo-lightbox.open {
      display: flex;
    }
    #js-photo-lightbox img {
      max-width: 96vw;
      max-height: 88vh;
      object-fit: contain;
      border-radius: 10px;
      box-shadow: 0 12px 40px rgba(0,0,0,0.6);
    }
    .lb-counter-pill {
      position: absolute;
      bottom: 18px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 23, 42, 0.88);
      color: #FFFFFF;
      padding: 5px 14px;
      border-radius: 999px;
      font-family: monospace;
      font-size: 12.5px;
      font-weight: 700;
      border: 1px solid rgba(255,255,255,0.25);
    }

    /* Pie de Documento con Acciones (Mapa y Guardar/Imprimir PDF) */
    .doc-footer-bar {
      margin-top: 22px;
      background: var(--card-bg);
      border: 1px solid var(--border-soft);
      border-radius: 14px;
      padding: 16px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 14px;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
    }
    .doc-footer-note {
      font-size: 12px;
      color: var(--text-muted);
      font-weight: 600;
    }
    .doc-footer-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }

    /* Bloque de Precio Estilo Wasi */
    .price-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
      padding: 18px 22px;
      background: var(--raised-bg);
      border: 1px solid var(--border-soft);
      border-left: 5px solid var(--wasi-orange);
      border-radius: 12px;
      margin-bottom: 24px;
    }
    .price-label {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--text-muted);
    }
    .price-primary {
      font-family: 'Montserrat', sans-serif;
      font-size: 32px;
      font-weight: 900;
      color: var(--wasi-orange);
      line-height: 1.1;
      letter-spacing: -0.5px;
      margin-top: 2px;
    }
    .price-secondary {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-muted);
      margin-top: 3px;
    }
    .price-actions {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 6px;
    }
    .modality-tag {
      font-size: 12px;
      font-weight: 700;
      padding: 6px 12px;
      border-radius: 8px;
      background: ${emeraldBoxBg};
      color: ${emeraldBoxText};
      border: 1px solid ${emeraldBoxBorder};
    }
    .rate-note {
      font-size: 11px;
      font-family: monospace;
      color: var(--text-muted);
    }

    /* Calculadora Oficial Financiera & Bancos */
    .calc-card {
      background: var(--raised-bg);
      border: 1px solid var(--border-soft);
      border-radius: 14px;
      padding: 18px 20px;
      margin-bottom: 28px;
    }
    .calc-head-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }
    .calc-kicker {
      font-family: 'Montserrat', sans-serif;
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--wasi-blue);
    }
    .calc-tabs {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
      padding: 4px;
      background: var(--bg-page);
      border: 1px solid var(--border-soft);
      border-radius: 10px;
    }
    .calc-tab-btn {
      padding: 8px 12px;
      border-radius: 8px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s;
    }
    .calc-tab-btn.active {
      background: var(--wasi-blue);
      color: var(--accent-contrast);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    }
    .calc-bank-bar {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      margin-bottom: 14px;
    }
    .calc-field-block label {
      display: block;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--text-muted);
      margin-bottom: 5px;
    }
    .calc-bank-select, .calc-locked-bank {
      width: 100%;
      padding: 9px 12px;
      border-radius: 9px;
      border: 1px solid var(--border-soft);
      background: var(--card-bg);
      color: var(--text-main);
      font-size: 12.5px;
      font-weight: 700;
      outline: none;
    }
    .calc-prima-group {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      background: var(--bg-page);
      padding: 4px;
      border-radius: 9px;
      border: 1px solid var(--border-soft);
    }
    .calc-prima-btn {
      flex: 1 1 auto;
      padding: 6px 10px;
      border-radius: 7px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }
    .calc-prima-btn.active {
      background: var(--wasi-orange);
      color: var(--accent-contrast);
    }
    .calc-custom-prima-panel {
      background: var(--card-bg);
      border: 1px solid var(--wasi-orange);
      border-radius: 10px;
      padding: 12px;
      margin-bottom: 14px;
    }
    .calc-custom-head {
      font-size: 11px;
      font-weight: 700;
      color: var(--wasi-orange);
      margin-bottom: 8px;
    }
    .calc-custom-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 10px;
    }
    .calc-custom-grid label {
      display: block;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--text-muted);
      margin-bottom: 4px;
    }
    .calc-custom-input {
      width: 100%;
      padding: 7px 10px;
      border-radius: 7px;
      border: 1px solid var(--border-soft);
      background: var(--bg-page);
      color: var(--text-main);
      font-family: monospace;
      font-size: 12.5px;
      font-weight: 700;
      outline: none;
    }
    .calc-custom-chips {
      display: flex;
      gap: 6px;
      margin-top: 8px;
      flex-wrap: wrap;
    }
    .calc-custom-chip {
      flex: 1 1 52px;
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid var(--border-soft);
      background: var(--raised-bg);
      color: var(--text-secondary);
      font-family: monospace;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .calc-custom-chip:hover {
      border-color: var(--wasi-orange);
      color: var(--wasi-orange);
    }
    .calc-highlight-box {
      background: var(--card-bg);
      border: 1.5px solid var(--wasi-orange);
      border-radius: 12px;
      padding: 14px 16px;
      text-align: center;
      margin-bottom: 14px;
    }
    .calc-highlight-label {
      display: block;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--text-muted);
      margin-bottom: 4px;
    }
    .calc-highlight-usd {
      font-family: 'Montserrat', sans-serif;
      font-size: 26px;
      font-weight: 900;
      color: var(--text-main);
      line-height: 1.15;
    }
    .calc-highlight-crc {
      font-family: monospace;
      font-size: 12.5px;
      font-weight: 700;
      color: var(--wasi-orange);
      margin-top: 2px;
    }
    .calc-rows {
      border-top: 1px solid var(--border-soft);
    }
    .calc-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 9px 4px;
      border-bottom: 1px solid var(--border-soft);
      font-size: 12.5px;
    }
    .calc-row strong { color: var(--text-main); display: block; }
    .calc-row small { color: var(--text-muted); font-size: 11px; display: block; }
    .calc-row-vals { text-align: right; font-family: monospace; flex-shrink: 0; }
    .calc-row-accent {
      background: var(--badge-bg);
      border-radius: 8px;
      padding: 10px 12px;
      margin-top: 6px;
      border: 1px solid var(--border-soft);
    }
    .calc-note {
      margin-top: 12px;
      background: var(--card-bg);
      border: 1px solid var(--border-soft);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 11.5px;
      color: var(--text-secondary);
      line-height: 1.5;
    }

    /* Títulos de Sección Estilo Wasi */
    .wasi-section {
      margin-bottom: 30px;
    }
    .wasi-sec-header {
      border-bottom: 1.5px solid var(--wasi-blue);
      padding-bottom: 8px;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .wasi-sec-header h3 {
      font-family: 'Montserrat', sans-serif;
      font-size: 17px;
      font-weight: 800;
      color: var(--wasi-blue);
      letter-spacing: 0.3px;
    }

    /* Detalle del Inmueble (Cuadrícula 3 columnas estilo Wasi) */
    .detail-grid-3col {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px 20px;
    }
    .detail-grid-3col li {
      position: relative;
      padding: 6px 8px 6px 14px;
      font-size: 13.5px;
      color: var(--text-main);
      background: var(--raised-bg);
      border-radius: 6px;
      border: 1px solid var(--border-soft);
      word-break: break-word;
    }
    .detail-grid-3col li::before {
      content: "";
      position: absolute;
      left: 5px;
      top: 50%;
      transform: translateY(-50%);
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: var(--wasi-orange);
    }
    .detail-grid-3col li strong {
      color: var(--text-main);
      font-weight: 700;
    }

    /* Características Internas / Amenidades (3 columnas con check estilo Wasi) */
    .features-grid-3col {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px 18px;
    }
    .features-grid-3col li {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 13.5px;
      color: var(--text-secondary);
      line-height: 1.45;
    }
    .check-dot {
      color: var(--wasi-orange);
      font-weight: 900;
      flex-shrink: 0;
    }

    /* Descripción Adicional */
    .description-body {
      font-size: 14.5px;
      line-height: 1.8;
      color: var(--text-secondary);
      white-space: pre-line;
      word-break: break-word;
    }

    /* Bloque Formalización Contado si aplica */
    .cash-box {
      background: ${emeraldBoxBg};
      border: 1px solid ${emeraldBoxBorder};
      border-radius: 12px;
      padding: 14px 18px;
      margin-bottom: 26px;
      font-size: 12.5px;
      color: ${emeraldBoxText};
    }
    .cash-box-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 6px 14px;
      margin: 8px 0;
    }

    /* Sección Mapa Google Maps Estilo Wasi */
    .map-frame-box {
      border: 1px solid var(--border-soft);
      border-top: none;
      border-radius: 0 0 12px 12px;
      overflow: hidden;
      background: var(--raised-bg);
    }
    .map-iframe {
      width: 100%;
      height: 360px;
      border: 0;
      display: block;
    }
    .map-footer-bar {
      background: var(--raised-bg);
      padding: 12px 16px;
      border-top: 1px solid var(--border-soft);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      font-size: 12.5px;
    }
    .map-action-btns {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .map-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 13px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 700;
      text-decoration: none;
      border: 1px solid var(--border-soft);
      background: var(--card-bg);
      color: var(--text-main);
      cursor: pointer;
      transition: background 0.15s;
    }
    .map-btn:hover { filter: brightness(0.95); }
    .map-btn.primary {
      background: var(--wasi-blue);
      color: var(--accent-contrast);
      border-color: var(--wasi-blue);
    }
    .map-btn.primary:hover { filter: brightness(1.1); }
    .map-btn.waze {
      background: #E0F2FE;
      color: #0369A1;
      border-color: #BAE6FD;
    }

    /* Columna Derecha Sticky (Contacto Asesor o Neutralidad Colegaje) */
    .wasi-sidebar {
      position: sticky;
      top: 20px;
      min-width: 0;
    }
    .aside-card {
      background: var(--card-bg);
      border: 1px solid var(--border-soft);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(15, 23, 42, ${isOfficialDark ? '0.45' : '0.07'});
    }
    .aside-head {
      background: var(--wasi-blue);
      color: var(--accent-contrast);
      padding: 15px 20px;
    }
    .aside-head h4 {
      font-family: 'Montserrat', sans-serif;
      font-size: 13.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .aside-body {
      padding: 20px;
    }
    .advisor-row {
      display: flex;
      align-items: center;
      gap: 14px;
      padding-bottom: 16px;
      margin-bottom: 16px;
      border-bottom: 1px solid var(--border-soft);
    }
    .advisor-avatar {
      width: 54px;
      height: 54px;
      border-radius: 50%;
      background: var(--wasi-blue);
      color: var(--accent-contrast);
      font-family: 'Montserrat', sans-serif;
      font-weight: 800;
      font-size: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .advisor-meta h5 {
      font-size: 15px;
      font-weight: 800;
      color: var(--text-main);
      margin-bottom: 2px;
    }
    .advisor-meta span {
      display: block;
      font-size: 12px;
      color: var(--text-muted);
    }
    .advisor-meta .phone {
      font-family: monospace;
      font-size: 13px;
      font-weight: 700;
      color: var(--wasi-blue);
      margin-top: 4px;
    }
    .cta-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      padding: 12px 16px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 800;
      text-decoration: none;
      cursor: pointer;
      border: none;
      margin-bottom: 10px;
      transition: transform 0.12s, filter 0.15s;
    }
    .cta-btn:hover { transform: translateY(-1px); filter: brightness(1.04); }
    .cta-wa { background: #25D366; color: #052E16; box-shadow: 0 4px 12px rgba(37, 211, 102, 0.28); }
    .cta-visit { background: var(--wasi-blue); color: var(--accent-contrast); }
    .cta-outline { background: var(--raised-bg); color: var(--text-main); border: 1px solid var(--border-soft); font-weight: 700; }

    .colegaje-notice {
      background: #F0FDF4;
      border: 1px dashed #34D399;
      border-radius: 12px;
      padding: 14px;
      font-size: 12.5px;
      color: #065F46;
      margin-bottom: 16px;
      line-height: 1.55;
    }
    .hidden-panel { display: none !important; }
    .print-only-cover { display: none; }

    /* Impresión limpia para PDF */
    @media print {
      body { background: #FFFFFF; }
      .page-shell { padding: 0; max-width: 100%; }
      .wasi-layout { grid-template-columns: 1fr; }
      .wasi-sidebar { position: static; margin-top: 16px; }
      .cta-btn, .carousel-nav, .carousel-zoom-hint, .thumbs-bar, .wasi-tab-btn.map-jump, .video-external-bar, .doc-footer-actions, #js-photo-lightbox, .css-target-lightbox { display: none !important; }
      .video-stage, .nojs-video-poster-link { display: none !important; }
      .print-only-cover { display: block !important; width: 100%; max-height: 380px; object-fit: contain; background: #0B1120; border-radius: 10px; margin-bottom: 14px; }
    }

    @media (max-width: 960px) {
      .wasi-layout { grid-template-columns: 1fr; }
      .wasi-sidebar { position: static; }
      .carousel-viewport { height: 380px; }
      .detail-grid-3col { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .features-grid-3col { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 580px) {
      .page-shell { padding: 12px 10px 36px; }
      .wasi-main-card { padding: 18px 14px; }
      .prop-main-title { font-size: 19px; }
      .carousel-viewport { height: 270px; }
      .nojs-gallery-grid { grid-template-columns: 1fr; }
      .price-primary { font-size: 26px; }
      .price-actions { align-items: flex-start; }
      .detail-grid-3col { grid-template-columns: 1fr; }
      .features-grid-3col { grid-template-columns: 1fr; }
      .wasi-tab-btn.map-jump { margin-left: 0; }
      .doc-footer-bar { flex-direction: column; align-items: stretch; text-align: center; }
      .doc-footer-actions { justify-content: center; }
    }
  </style>
</head>
<body class="no-js" id="top-documento">
  <script>document.body.className='js-ready';</script>

  <div class="page-shell">
    ${
      !isColegaje
        ? `
    <!-- Barra Superior Institucional (Exclusiva para Marca Oficial / Agencia) -->
    <header class="top-brand-bar">
      <div class="brand-left">
        <div class="brand-logo-wrap">
          ${
            isBranded && effectiveLogoUrl
              ? `<img src="${effectiveLogoUrl}" alt="${escapeHtml(effectiveAgencyName)}" onerror="this.style.display='none';" />`
              : `<div class="brand-icon-box">${escapeHtml(avatarInitials)}</div>`
          }
        </div>
        <div class="brand-titles">
          <h1>${escapeHtml(effectiveAgencyName)}</h1>
          <p>${
            isEn
              ? 'Official Property Specification & Advisory'
              : 'Ficha Oficial de Propiedad & Asesoría Integral'
          }</p>
        </div>
      </div>
      <div class="brand-badges">
        <span class="pill-badge official">
          ${
            isAgencyOnly
              ? isEn
                ? '🏢 Official Brand'
                : '🏢 Marca Oficial Institucional'
              : isEn
              ? '⭐ Official Brand & Advisor'
              : '⭐ Marca Oficial'
          }
        </span>
        <span class="pill-badge code">Ref: ${escapeHtml(localizedProp.ref)}</span>
      </div>
    </header>
    `
        : ''
    }

    <div class="wasi-layout ${isColegaje ? 'full-width' : ''}">
      <!-- COLUMNA PRINCIPAL (100% ANCHO COMPLETO EN COLEGAJE / 8 COLS EN MARCA OFICIAL) -->
      <main class="wasi-main-card">
        <div class="prop-location-crumb">
          <span>📍 ${escapeHtml(geoInfo.displayAddress)}</span>
        </div>
        <h2 class="prop-main-title">${escapeHtml(localizedProp.title)}</h2>

        <!-- Portada de respaldo exclusiva al imprimir cuando hay video activo -->
        <img src="${mediaInfo.coverPhoto}" alt="${escapeHtml(localizedProp.title)}" class="print-only-cover" />

        <!-- 1. PESTAÑAS MULTIMEDIA ESTILO WASI (En navegador interactivo con JS; en iPhone QuickLook sin JS se despliegan ambos bloques automáticamente) -->
        <div class="wasi-tabs js-only">
          ${
            mediaInfo.hasVideo
              ? `
            <button type="button" id="tab-btn-video" class="wasi-tab-btn active" onclick="window.switchMediaTab('video')">
              🎬 ${isEn ? 'Property Video Tour' : 'Video de la Propiedad'}
            </button>
            <button type="button" id="tab-btn-gallery" class="wasi-tab-btn" onclick="window.switchMediaTab('gallery')">
              📷 ${isEn ? `Photo Gallery (${allImages.length})` : `Galería Fotográfica (${allImages.length})`}
            </button>
          `
              : `
            <button type="button" id="tab-btn-gallery" class="wasi-tab-btn active" onclick="window.switchMediaTab('gallery')">
              📷 ${isEn ? `Cover & Gallery (${allImages.length})` : `Portada & Galería (${allImages.length})`}
            </button>
          `
          }
          <a href="#ubicacion-mapa" class="wasi-tab-btn map-jump">
            🗺️ ${isEn ? 'Location Map' : 'Mapa de Ubicación'}
          </a>
        </div>

        <div class="media-stage-box" style="${mediaInfo.hasVideo ? '' : 'border-top: 2px solid var(--wasi-blue);'}">
          <span class="status-ribbon">${escapeHtml(statusLabel)} • ${escapeHtml(modalityMetaHtml.shortLabel || localizedProp.operation)}</span>

          ${
            mediaInfo.hasVideo
              ? `
            <!-- PANEL VIDEO PROTAGONISTA -->
            <div id="stage-video">
              ${
                mediaInfo.primaryVideoType === 'youtube' && mediaInfo.youtubeEmbedUrl
                  ? `
                  <!-- Reproductor YouTube para navegador interactivo -->
                  <div class="video-stage js-only">
                    <iframe src="${escapeHtml(mediaInfo.youtubeEmbedUrl)}" title="${escapeHtml(localizedProp.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
                  </div>
                  <!-- Póster táctil directo para Vista Previa iPhone / WhatsApp QuickLook -->
                  <a href="${escapeHtml(mediaInfo.youtubeWatchUrl)}" target="_blank" rel="noopener" class="nojs-video-poster-link nojs-only">
                    <img src="${mediaInfo.coverPhoto}" alt="${escapeHtml(localizedProp.title)}" />
                    <div class="nojs-play-overlay">
                      <div class="nojs-play-circle">&#9654;</div>
                      <span class="nojs-play-badge">🎬 ${isEn ? 'Tap to Watch Property Video' : 'Tocar para Reproducir Video de la Propiedad'}</span>
                    </div>
                  </a>
                `
                  : mediaInfo.isInlineBase64Video
                  ? `
                  <!-- Video MP4 incrustado en Base64 local para navegadores + Póster táctil HTTPS directo para Vista Previa iPhone QuickLook -->
                  <div class="video-stage ${mediaInfo.externalPlayUrl ? 'js-only' : ''}">
                    <video id="inline-prop-video" src="${mediaInfo.primaryVideoUrl}" poster="${mediaInfo.coverPhoto}" controls playsinline webkit-playsinline preload="metadata"></video>
                  </div>
                  ${
                    mediaInfo.externalPlayUrl
                      ? `
                    <a href="${escapeHtml(mediaInfo.externalPlayUrl)}" target="_blank" rel="noopener" class="nojs-video-poster-link nojs-only">
                      <img src="${mediaInfo.coverPhoto}" alt="${escapeHtml(localizedProp.title)}" />
                      <div class="nojs-play-overlay">
                        <div class="nojs-play-circle">&#9654;</div>
                        <span class="nojs-play-badge">🎬 ${isEn ? 'Tap to Play Property Video' : 'Tocar para Reproducir Video de la Propiedad'}</span>
                      </div>
                    </a>
                  `
                      : ''
                  }
                `
                  : `
                  <!-- Video por streaming en navegador + Póster táctil en Vista Previa iPhone -->
                  <div class="video-stage js-only">
                    <video id="inline-prop-video" src="${escapeHtml(mediaInfo.primaryVideoUrl)}" poster="${mediaInfo.coverPhoto}" controls playsinline webkit-playsinline preload="metadata"></video>
                  </div>
                  <a href="${escapeHtml(mediaInfo.externalPlayUrl || mediaInfo.primaryVideoUrl)}" target="_blank" rel="noopener" class="nojs-video-poster-link nojs-only">
                    <img src="${mediaInfo.coverPhoto}" alt="${escapeHtml(localizedProp.title)}" />
                    <div class="nojs-play-overlay">
                      <div class="nojs-play-circle">&#9654;</div>
                      <span class="nojs-play-badge">🎬 ${isEn ? 'Tap to Watch Property Video' : 'Tocar para Reproducir Video de la Propiedad'}</span>
                    </div>
                  </a>
                `
              }
              <div class="video-external-bar">
                <span>🎥 ${isEn ? 'Property video tour.' : 'Recorrido en video de la propiedad.'}</span>
                <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                  ${
                    mediaInfo.primaryVideoType === 'youtube'
                      ? `<a href="${escapeHtml(mediaInfo.youtubeWatchUrl)}" target="_blank" rel="noopener">▶ ${isEn ? 'Open Video ↗' : 'Abrir Video ↗'}</a>`
                      : mediaInfo.externalPlayUrl
                      ? `<a href="${escapeHtml(mediaInfo.externalPlayUrl)}" target="_blank" rel="noopener">▶ ${isEn ? 'Open Fullscreen Video ↗' : 'Abrir Video en Pantalla Completa ↗'}</a>`
                      : ''
                  }
                  <a href="javascript:void(0)" class="js-only" onclick="window.switchMediaTab('gallery')">🖼️ ${isEn ? `View Photos (${allImages.length}) →` : `Ver Galería (${allImages.length}) →`}</a>
                </div>
              </div>
            </div>
          `
              : ''
          }

          <!-- PANEL PORTADA & GALERÍA FOTOGRÁFICA -->
          <div id="stage-gallery" class="${mediaInfo.hasVideo ? 'hidden-panel' : ''}">
            <!-- A) Visor Interactivo Tipo Fotorama + Lightbox al hacer clic (Navegadores con JS) -->
            <div class="js-only">
              ${allImages
                .map(
                  (_, i) =>
                    `<input type="radio" name="pf-carousel" id="pf-slide-${i}" class="pf-slide-radio" ${
                      i === 0 ? 'checked' : ''
                    } onchange="if(window.syncSlideFromRadio)window.syncSlideFromRadio(${i})">`
                )
                .join('')}
              <div class="carousel-viewport" id="property-carousel">
                ${allImages
                  .map((img, i) => {
                    const prevIdx = (i - 1 + allImages.length) % allImages.length;
                    const nextIdx = (i + 1) % allImages.length;
                    return `
                    <div class="pf-slide-panel pf-slide-panel-${i}">
                      <img src="${img}" alt="${isEn ? 'Photo' : 'Fotografía'} ${i + 1}" onclick="if(window.openPhotoLightbox)window.openPhotoLightbox(${i})" />
                      <span class="carousel-zoom-hint" onclick="if(window.openPhotoLightbox)window.openPhotoLightbox(${i})">🔍 ${isEn ? 'Click to enlarge' : 'Clic para ampliar'}</span>
                      ${
                        allImages.length > 1
                          ? `
                        <label for="pf-slide-${prevIdx}" class="carousel-nav prev" aria-label="Anterior" onclick="if(window.selectSlide){event.preventDefault();window.selectSlide(${prevIdx});}">&#10094;</label>
                        <label for="pf-slide-${nextIdx}" class="carousel-nav next" aria-label="Siguiente" onclick="if(window.selectSlide){event.preventDefault();window.selectSlide(${nextIdx});}">&#10095;</label>
                        <div class="carousel-counter">${i + 1} / ${allImages.length}${i === 0 ? (isEn ? ' • Cover' : ' • Portada') : ''}</div>
                      `
                          : ''
                      }
                    </div>
                  `;
                  })
                  .join('')}
              </div>

              ${
                allImages.length > 1
                  ? `
                <div class="thumbs-bar">
                  ${allImages
                    .map(
                      (img, i) => `
                    <label for="pf-slide-${i}" class="thumb-btn pf-thumb-${i}" onclick="if(window.selectSlide)window.selectSlide(${i})">
                      <img src="${img}" alt="Miniatura ${i + 1}" />
                    </label>
                  `
                    )
                    .join('')}
                </div>
              `
                  : ''
              }
            </div>

            <!-- B) Galería Nativa para Vista Previa iPhone / WhatsApp QuickLook (100% sin JS, todas las fotos visibles y ampliables al toque) -->
            <div class="nojs-only nojs-gallery-wrap">
              <div class="nojs-gallery-head">
                <span>📷 ${isEn ? `Photo Gallery (${allImages.length} images)` : `Galería Fotográfica (${allImages.length} imágenes)`}</span>
                <span style="font-size:11.5px; color:#64748B; font-weight:600;">${isEn ? 'Tap any photo to zoom' : 'Toque cualquier foto para ampliar'}</span>
              </div>
              ${
                allImages.length > 1
                  ? `
                <div class="thumbs-bar" style="margin-bottom:12px; border:1px solid var(--border-soft); border-radius:8px;">
                  ${allImages
                    .map(
                      (img, i) => `
                    <a href="#nojs-photo-${i}" class="thumb-btn" style="opacity:0.95;">
                      <img src="${img}" alt="Miniatura ${i + 1}" />
                    </a>
                  `
                    )
                    .join('')}
                </div>
              `
                  : ''
              }
              <div class="nojs-gallery-grid">
                ${allImages
                  .map(
                    (img, i) => `
                  <a href="#zoom-photo-${i}" id="nojs-photo-${i}" class="nojs-photo-card ${i === 0 ? 'hero-span' : ''}">
                    <img src="${img}" alt="${isEn ? 'Photo' : 'Fotografía'} ${i + 1}" />
                    <span class="nojs-photo-tag">${i + 1} / ${allImages.length}${i === 0 ? (isEn ? ' • Cover' : ' • Portada') : ''}</span>
                  </a>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>
        </div>

        <!-- 2. BLOQUE DESTACADO DE PRECIO + CALCULADORA OFICIAL FINANCIAMIENTO / ALQUILER (SOLO OFICIAL; COLEGAJE CONSERVA VISTA LIMPIA) -->
        <div class="price-banner">
          <div>
            <div class="price-label">${isRentalHtml ? (isEn ? 'Monthly Rent' : 'Precio Alquiler') : isEn ? 'Sale Price' : 'Precio de Venta'}</div>
            <div class="price-primary">${escapeHtml(priceMainDisplay)}</div>
            <div class="price-secondary">${escapeHtml(priceSubDisplay)}</div>
            ${
              isHybridHtml && dualPrices.rentUsd > 0
                ? `<div style="font-size:12.5px; font-weight:700; color:${emeraldText}; margin-top:4px;">• ${isEn ? 'Rental Option:' : 'Opción Alquiler:'} US$ ${dualPrices.rentUsd.toLocaleString()}/${isEn ? 'mo' : 'mes'}</div>`
                : ''
            }
          </div>
          <div class="price-actions">
            <span class="modality-tag">
              ${
                isRentalHtml
                  ? isEn
                    ? '🔑 Immediate Rental'
                    : '🔑 Alquiler Residencial / Comercial'
                  : acceptsFinancingHtml
                  ? isEn
                    ? '🏦 Accepts Bank Financing or Cash'
                    : '🏦 Admite Financiamiento Bancario o Contado'
                  : isEn
                  ? '💵 Cash Purchase (Own Funds)'
                  : '💵 Compra con Fondos Propios (Contado)'
              }
            </span>
            <span class="rate-note">${isEn ? 'Ref. Rate:' : 'TC Ref.:'} ₡${dualPrices.rate.toFixed(2)} CRC</span>
          </div>
        </div>

        ${
          !isColegaje
            ? officialFinancialSectionHtml
            : !isRentalHtml && !acceptsFinancingHtml && cashFormalHtml.priceUsd > 0
            ? `
          <div class="cash-box">
            <strong>💵 ${isEn ? 'Estimated Closing Costs in Costa Rica (Own Funds):' : 'Estimación de Gastos de Formalización en Costa Rica (Contado):'}</strong>
            <div class="cash-box-grid">
              <div>• ${isEn ? 'Transfer Tax (1.5%):' : 'Impuesto Traspaso (1.5%):'} <strong>+US$ ${cashFormalHtml.transferTaxUsd.toLocaleString()}</strong></div>
              <div>• ${isEn ? 'Registry Stamps:' : 'Timbres Registrales:'} <strong>+US$ ${cashFormalHtml.registryStampsUsd.toLocaleString()}</strong></div>
              <div>• ${isEn ? 'Notarial + 13% VAT:' : 'Honorarios + IVA:'} <strong>+US$ ${cashFormalHtml.legalTotalUsd.toLocaleString()}</strong></div>
            </div>
            <div>✅ <strong>${isEn ? 'Total Estimated Cash Outlay:' : 'Total Estimado Contado (Inmueble + Traspaso):'} US$ ${cashFormalHtml.totalCashOutlayUsd.toLocaleString()}</strong></div>
          </div>
        `
            : ''
        }

        <!-- 3. DETALLE DEL INMUEBLE (CUADRÍCULA DE 3 COLUMNAS ESTILO WASI) -->
        <section class="wasi-section">
          <div class="wasi-sec-header">
            <h3>${isEn ? 'Property Details' : 'Detalle del Inmueble'}</h3>
          </div>
          <ul class="detail-grid-3col">
            ${detailItems
              .map(
                (item) =>
                  `<li><strong>${escapeHtml(item.label)}:</strong> ${escapeHtml(item.value)}</li>`
              )
              .join('')}
          </ul>
        </section>

        <!-- 4. CARACTERÍSTICAS Y AMENIDADES (EXTRAÍDAS AUTOMÁTICAMENTE DEL CONTEXTO DE LA DESCRIPCIÓN) -->
        ${
          featuresList.length > 0
            ? `
        <section class="wasi-section">
          <div class="wasi-sec-header">
            <h3>${isEn ? 'Features & Characteristics' : 'Características del Inmueble'}</h3>
          </div>
          <ul class="features-grid-3col">
            ${featuresList
              .map(
                (feat) =>
                  `<li><span class="check-dot">✔</span><span>${escapeHtml(feat)}</span></li>`
              )
              .join('')}
          </ul>
        </section>
        `
            : ''
        }

        <!-- 5. DESCRIPCIÓN ADICIONAL -->
        <section class="wasi-section">
          <div class="wasi-sec-header">
            <h3>${isEn ? 'Additional Description' : 'Descripción Adicional'}</h3>
          </div>
          <div class="description-body">${escapeHtml(
            effectiveDescription ||
              (isEn
                ? 'Real estate property located in Costa Rica.'
                : 'Inmueble ubicado en Costa Rica.')
          )}</div>
        </section>

        <!-- 6. MAPA DE UBICACIÓN DE GOOGLE MAPS -->
        <section class="wasi-section" id="ubicacion-mapa" style="margin-bottom:0;">
          <div class="wasi-tabs">
            <span class="wasi-tab-btn active" style="cursor:default;">
              🗺️ ${isEn ? 'Location Map (Google Maps)' : 'Mapa de Ubicación (Google Maps)'}
            </span>
          </div>
          <div class="map-frame-box">
            <iframe
              class="map-iframe js-only"
              src="${escapeHtml(mapEmbedSrc)}"
              title="${escapeHtml(isEn ? `Map of ${localizedProp.title}` : `Mapa de ubicación de ${localizedProp.title}`)}"
              referrerpolicy="no-referrer-when-downgrade"
              allowfullscreen
            ></iframe>
            <div class="map-footer-bar">
              <div>
                <strong>📍 ${escapeHtml(geoInfo.displayAddress)}</strong>
                ${
                  geoInfo.hasExactCoords
                    ? `<span style="font-family:monospace; font-size:11.5px; color:#64748B; margin-left:6px;">(${geoInfo.lat.toFixed(5)}, ${geoInfo.lng.toFixed(5)})</span>`
                    : ''
                }
              </div>
              <div class="map-action-btns">
                <a href="${escapeHtml(geoInfo.googleMapsUrl)}" target="_blank" rel="noopener noreferrer" class="map-btn primary">
                  📍 ${isEn ? 'Open in Google Maps ↗' : 'Abrir en Google Maps ↗'}
                </a>
                <a href="${escapeHtml(geoInfo.wazeUrl)}" target="_blank" rel="noopener noreferrer" class="map-btn waze">
                  🚗 ${isEn ? 'Navigate with Waze ↗' : 'Ir con Waze ↗'}
                </a>
                <button type="button" class="map-btn js-only" onclick="window.copyMapLocation('${escapeHtml(geoInfo.googleMapsUrl)}', this)">
                  📋 ${isEn ? 'Copy Map Link' : 'Copiar Ubicación'}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      ${
        !isColegaje
          ? `
      <!-- COLUMNA LATERAL DERECHA (SOLO EN MARCA OFICIAL / INSTITUCIONAL) -->
      <aside class="wasi-sidebar">
        <div class="aside-card">
          ${
            isBrandedWithAdvisor
              ? `
            <div class="aside-head">
              <h4>${isEn ? 'Contact Property Advisor' : 'Contacte al Asesor'}</h4>
            </div>
            <div class="aside-body">
              <div class="advisor-row">
                <div class="advisor-avatar">${escapeHtml(avatarInitials)}</div>
                <div class="advisor-meta">
                  <h5>${escapeHtml(effectiveAgentName)}</h5>
                  <span>${escapeHtml(effectiveAgencyName)}</span>
                  <span class="phone">📱 ${escapeHtml(effectiveAgentPhone)}</span>
                  ${effectiveAgentEmail ? `<span style="font-size:11.5px; word-break:break-all; margin-top:2px;">✉️ ${escapeHtml(effectiveAgentEmail)}</span>` : ''}
                </div>
              </div>

              <a href="https://api.whatsapp.com/send?phone=${cleanPhoneWa}&text=${waLeadMsg}" target="_blank" rel="noopener" class="cta-btn cta-wa">
                💬 ${isEn ? 'WhatsApp Direct Inquiry' : 'Consultar por WhatsApp'}
              </a>

              <a href="${buildWhatsAppUrl(
                cleanPhoneWa,
                `Hola ${effectiveAgentName}, revisé la ficha de la propiedad Ref: ${property.ref} (${property.title}) y deseo agendar una visita.`
              )}" target="_blank" rel="noopener" class="cta-btn cta-visit">
                🗓️ ${isEn ? 'Schedule Property Visit' : 'Agendar Visita a la Propiedad'}
              </a>

              <a href="tel:${cleanPhoneCall}" class="cta-btn cta-outline">
                📞 ${isEn ? 'Call Advisor' : 'Llamar al Asesor'}
              </a>

              ${
                effectiveAgentEmail
                  ? `<a href="mailto:${escapeHtml(effectiveAgentEmail)}?subject=${emailSubject}&body=${emailBody}" class="cta-btn cta-outline">
                      ✉️ ${isEn ? 'Send Email' : 'Enviar Correo'}
                    </a>`
                  : ''
              }

              <button type="button" onclick="window.print()" class="cta-btn cta-outline js-only" style="margin-bottom:0;">
                🖨️ ${isEn ? 'Print / Save PDF' : 'Ficha PDF / Imprimir'}
              </button>
            </div>
          `
              : `
            <div class="aside-head">
              <h4>${escapeHtml(effectiveAgencyName)}</h4>
            </div>
            <div class="aside-body">
              <div style="margin-bottom:16px; padding-bottom:14px; border-bottom:1px solid var(--border-soft);">
                <div style="font-size:14px; font-weight:800; color:var(--text-main);">${escapeHtml(effectiveAgencyName)}</div>
                ${effectiveAgencyPhone ? `<div style="font-family:monospace; font-size:13px; font-weight:700; color:var(--wasi-blue); margin-top:4px;">📱 ${escapeHtml(effectiveAgencyPhone)}</div>` : ''}
                ${effectiveAgencyEmail ? `<div style="font-size:12px; color:var(--text-muted); margin-top:2px;">✉️ ${escapeHtml(effectiveAgencyEmail)}</div>` : ''}
              </div>

              ${
                effectiveAgencyPhone
                  ? `
                <a href="https://api.whatsapp.com/send?phone=${cleanAgencyPhone}&text=${waLeadMsg}" target="_blank" rel="noopener" class="cta-btn cta-wa">
                  💬 ${isEn ? 'WhatsApp Office' : 'WhatsApp Agencia'}
                </a>
                <a href="${buildWhatsAppUrl(
                  cleanAgencyPhone,
                  `Hola ${effectiveAgencyName}, revisé la ficha Ref: ${property.ref} (${property.title}) y deseo agendar una visita.`
                )}" target="_blank" rel="noopener" class="cta-btn cta-visit">
                  🗓️ ${isEn ? 'Schedule Property Visit' : 'Agendar Visita'}
                </a>
              `
                  : ''
              }

              <button type="button" onclick="window.print()" class="cta-btn cta-outline js-only" style="margin-bottom:0;">
                🖨️ ${isEn ? 'Print / Save PDF' : 'Ficha PDF / Imprimir'}
              </button>
            </div>
          `
          }
        </div>
      </aside>
      `
          : ''
      }
    </div>

    <!-- PIE DE PÁGINA CON ACCIONES DE MAPA Y GUARDAR / IMPRIMIR PDF -->
    <footer class="doc-footer-bar">
      <div class="doc-footer-note">
        ${
          isColegaje
            ? `${isEn ? 'Property Reference:' : 'Referencia del Inmueble:'} <strong>${escapeHtml(localizedProp.ref)}</strong> • ${
                isEn ? 'Technical specifications subject to verification.' : 'Especificaciones sujetas a verificación.'
              }`
            : `${escapeHtml(effectiveAgencyName)} • Ref: <strong>${escapeHtml(localizedProp.ref)}</strong>`
        }
      </div>
      <div class="doc-footer-actions">
        <a href="${escapeHtml(geoInfo.googleMapsUrl)}" target="_blank" rel="noopener noreferrer" class="map-btn primary">
          🗺️ ${isEn ? 'Open Location Map ↗' : 'Ver Mapa de Ubicación ↗'}
        </a>
        <a href="${escapeHtml(geoInfo.wazeUrl)}" target="_blank" rel="noopener noreferrer" class="map-btn waze">
          🚗 ${isEn ? 'Open in Waze ↗' : 'Ir con Waze ↗'}
        </a>
        <button type="button" onclick="window.print()" class="map-btn js-only">
          🖨️ ${isEn ? 'Save / Print as PDF' : 'Guardar / Imprimir en PDF'}
        </button>
      </div>
    </footer>
  </div>

  <!-- LIGHTBOX CSS PURO (:target) PARA VISTA PREVIA SIN JS EN iPHONE -->
  ${allImages
    .map((img, i) => {
      const prevIdx = (i - 1 + allImages.length) % allImages.length;
      const nextIdx = (i + 1) % allImages.length;
      return `
    <div id="zoom-photo-${i}" class="css-target-lightbox nojs-only">
      <a href="#nojs-photo-${i}" class="lb-close-btn">✕ ${isEn ? 'Close' : 'Cerrar'}</a>
      ${
        allImages.length > 1
          ? `
        <a href="#zoom-photo-${prevIdx}" class="lb-arrow-btn prev">&#10094;</a>
        <a href="#zoom-photo-${nextIdx}" class="lb-arrow-btn next">&#10095;</a>
      `
          : ''
      }
      <img src="${img}" alt="${isEn ? 'Photo' : 'Fotografía'} ${i + 1}" />
      <span class="lb-counter-pill">${i + 1} / ${allImages.length}</span>
    </div>
  `;
    })
    .join('')}

  <!-- LIGHTBOX INTERACTIVO PANTALLA COMPLETA PARA NAVEGADORES (JS) -->
  <div id="js-photo-lightbox" onclick="if(event.target===this)window.closePhotoLightbox()">
    <button type="button" class="lb-close-btn" onclick="window.closePhotoLightbox()">✕ ${isEn ? 'Close' : 'Cerrar'}</button>
    ${
      allImages.length > 1
        ? `
      <button type="button" class="lb-arrow-btn prev" onclick="window.stepPhotoLightbox(-1)">&#10094;</button>
      <button type="button" class="lb-arrow-btn next" onclick="window.stepPhotoLightbox(1)">&#10095;</button>
    `
        : ''
    }
    <img id="js-lightbox-img" src="${allImages[0] || ''}" alt="Vista ampliada" />
    <span id="js-lightbox-counter" class="lb-counter-pill">1 / ${allImages.length}</span>
  </div>

  <script>
    (function() {
      var allPhotos = ${JSON.stringify(allImages)};
      var currentSlide = 0;
      var lightboxIndex = 0;
      var totalSlides = allPhotos.length;

      window.switchMediaTab = function(tab) {
        var vStage = document.getElementById('stage-video');
        var gStage = document.getElementById('stage-gallery');
        var vBtn = document.getElementById('tab-btn-video');
        var gBtn = document.getElementById('tab-btn-gallery');
        if (tab === 'video' && vStage) {
          vStage.classList.remove('hidden-panel');
          if (gStage) gStage.classList.add('hidden-panel');
          if (vBtn) vBtn.classList.add('active');
          if (gBtn) gBtn.classList.remove('active');
        } else {
          if (vStage) {
            vStage.classList.add('hidden-panel');
            var vidEl = vStage.querySelector('video');
            if (vidEl && typeof vidEl.pause === 'function') vidEl.pause();
          }
          if (gStage) gStage.classList.remove('hidden-panel');
          if (vBtn) vBtn.classList.remove('active');
          if (gBtn) gBtn.classList.add('active');
        }
      };

      window.syncSlideFromRadio = function(idx) {
        if (typeof idx === 'number' && idx >= 0 && idx < totalSlides) {
          currentSlide = idx;
        }
      };

      window.selectSlide = function(idx) {
        if (totalSlides <= 0) return;
        currentSlide = ((idx % totalSlides) + totalSlides) % totalSlides;
        var radio = document.getElementById('pf-slide-' + currentSlide);
        if (radio) radio.checked = true;
      };

      window.moveCarousel = function(direction) {
        if (totalSlides <= 1) return;
        window.selectSlide((currentSlide + direction + totalSlides) % totalSlides);
      };

      window.openPhotoLightbox = function(idx) {
        if (totalSlides <= 0) return;
        lightboxIndex = ((idx % totalSlides) + totalSlides) % totalSlides;
        var lb = document.getElementById('js-photo-lightbox');
        var lbImg = document.getElementById('js-lightbox-img');
        var lbCnt = document.getElementById('js-lightbox-counter');
        if (lb && lbImg) {
          lbImg.src = allPhotos[lightboxIndex];
          if (lbCnt) lbCnt.textContent = (lightboxIndex + 1) + ' / ' + totalSlides;
          lb.classList.add('open');
        }
      };

      window.closePhotoLightbox = function() {
        var lb = document.getElementById('js-photo-lightbox');
        if (lb) lb.classList.remove('open');
      };

      window.stepPhotoLightbox = function(dir) {
        if (totalSlides <= 1) return;
        window.openPhotoLightbox((lightboxIndex + dir + totalSlides) % totalSlides);
        window.selectSlide(lightboxIndex);
      };

      window.copyMapLocation = function(url, btn) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function() {
            var old = btn.innerHTML;
            btn.innerHTML = '✅ ¡Ubicación Copiada!';
            setTimeout(function() { btn.innerHTML = old; }, 2200);
          });
        }
      };

      ${
        !isColegaje && !isRentalHtml
          ? `
      // Calculadora Bancaria Interactiva para Ficha Oficial (Prima Configurable / Sugerible + Monto Superior + Banco + Traspaso)
      var calcState = {
        saleUsd: ${saleUsdNum},
        rate: ${dualPrices.rate},
        closingUsd: ${closingCostsUsdInit},
        primaPct: ${initialPrimaPct},
        minPrimaPct: ${minAllowedPrimaPctHtml},
        isBankLocked: ${isBankLockedHtml ? 'true' : 'false'},
        isCustomMode: false,
        customUsdOverride: null,
        bankCode: ${JSON.stringify(initialBankHtml.code)},
        banks: ${JSON.stringify(
          BANK_RATES.map((b) => ({
            code: b.code,
            name: b.name,
            rate: b.rateUsd || b.rate || 8.25,
            minPrima: getBankMinPrimaPct(b),
            termYears: b.maxTermYears || 30,
          }))
        )},
        isEn: ${isEn ? 'true' : 'false'}
      };

      function fmtUsd(n) {
        return 'US$ ' + Math.round(n || 0).toLocaleString();
      }
      function fmtCrc(n) {
        return '₡' + Math.round(n || 0).toLocaleString() + ' CRC';
      }
      function fmtPctHtml(n) {
        var r = Math.round(Number(n || 0) * 10) / 10;
        return Number.isInteger(r) ? String(r) : r.toFixed(1);
      }

      function getActiveCalcBank() {
        var bank = calcState.banks[0];
        for (var i = 0; i < calcState.banks.length; i++) {
          if (calcState.banks[i].code === calcState.bankCode) {
            bank = calcState.banks[i];
            break;
          }
        }
        return bank;
      }

      function syncHtmlPrimaButtons() {
        var btns = document.querySelectorAll('#html-prima-group button[data-prima-pct]');
        for (var i = 0; i < btns.length; i++) {
          var btn = btns[i];
          var val = parseFloat(btn.getAttribute('data-prima-pct') || '0');
          if (!calcState.isBankLocked && val < calcState.minPrimaPct) {
            btn.style.display = 'none';
          } else {
            btn.style.display = '';
          }
          btn.classList.toggle('active', !calcState.isCustomMode && Math.abs(calcState.primaPct - val) < 0.05);
        }
        var customBtn = document.getElementById('html-prima-custom-btn');
        if (customBtn) customBtn.classList.toggle('active', calcState.isCustomMode);
        var customPanel = document.getElementById('html-custom-prima-panel');
        if (customPanel) customPanel.classList.toggle('hidden-panel', !calcState.isCustomMode);

        var minUsd = Math.round(calcState.saleUsd * (calcState.minPrimaPct / 100));
        var minLbl = document.getElementById('html-prima-min-note');
        if (minLbl) {
          minLbl.textContent = calcState.isEn
            ? 'Down Payment (Min. ' + fmtPctHtml(calcState.minPrimaPct) + '%)'
            : 'Opción de Prima (Mín. ' + fmtPctHtml(calcState.minPrimaPct) + '%)';
        }
        var headHint = document.getElementById('html-custom-head-hint');
        if (headHint) {
          headHint.textContent = calcState.isEn
            ? 'Calculate with down payment >= ' + fmtPctHtml(calcState.minPrimaPct) + '% (' + fmtUsd(minUsd) + ')'
            : 'Simular aporte superior al mínimo (' + fmtPctHtml(calcState.minPrimaPct) + '% · ' + fmtUsd(minUsd) + ')';
        }
      }

      function recalcOfficialMortgage() {
        var bank = getActiveCalcBank();
        var minDownUsd = Math.round(calcState.saleUsd * (calcState.minPrimaPct / 100));
        var effPct = Math.max(calcState.minPrimaPct, Number(calcState.primaPct) || 0);
        var downUsd = Math.round(calcState.saleUsd * (effPct / 100));
        if (calcState.isCustomMode && typeof calcState.customUsdOverride === 'number' && calcState.saleUsd > 0) {
          downUsd = Math.max(minDownUsd, Math.min(calcState.saleUsd, Math.round(calcState.customUsdOverride)));
          effPct = Math.round((downUsd / calcState.saleUsd) * 1000) / 10;
        }
        var loanUsd = Math.max(0, calcState.saleUsd - downUsd);
        var initialTotalUsd = downUsd + calcState.closingUsd;
        var months = (bank.termYears || 30) * 12;
        var mRate = (bank.rate || 8.25) / 100 / 12;
        var monthlyUsd = loanUsd > 0 && mRate > 0
          ? Math.round((loanUsd * (mRate * Math.pow(1 + mRate, months))) / (Math.pow(1 + mRate, months) - 1))
          : 0;

        var termTitleEl = document.getElementById('html-calc-term-title');
        var bankTermEl = document.getElementById('html-calc-bank-term');
        var mUsdEl = document.getElementById('html-calc-monthly-usd');
        var mCrcEl = document.getElementById('html-calc-monthly-crc');
        var fPctEl = document.getElementById('html-calc-finance-pct');
        var lUsdEl = document.getElementById('html-calc-loan-usd');
        var lCrcEl = document.getElementById('html-calc-loan-crc');
        var pLblEl = document.getElementById('html-calc-prima-label');
        var pUsdEl = document.getElementById('html-calc-prima-usd');
        var pCrcEl = document.getElementById('html-calc-prima-crc');
        var iLblEl = document.getElementById('html-calc-initial-label');
        var iUsdEl = document.getElementById('html-calc-initial-usd');
        var iCrcEl = document.getElementById('html-calc-initial-crc');

        if (termTitleEl) {
          termTitleEl.textContent = calcState.isEn
            ? 'Estimated Monthly Payment (' + (bank.termYears || 30) + ' yrs):'
            : 'Cuota Mensual Estimada (' + (bank.termYears || 30) + ' años):';
        }
        if (bankTermEl) bankTermEl.textContent = (calcState.isEn ? 'With ' : 'Con ') + bank.name + ' (~' + Number(bank.rate).toFixed(2) + '% USD)';
        if (mUsdEl) mUsdEl.textContent = fmtUsd(monthlyUsd) + (calcState.isEn ? ' / mo' : ' / mes');
        if (mCrcEl) mCrcEl.textContent = '≈ ' + fmtCrc(monthlyUsd * calcState.rate) + (calcState.isEn ? ' / mo' : ' / mes');
        if (fPctEl) fPctEl.textContent = fmtPctHtml(Math.max(0, 100 - effPct)) + '% ' + (calcState.isEn ? 'of sale price' : 'del precio de venta');
        if (lUsdEl) lUsdEl.textContent = fmtUsd(loanUsd);
        if (lCrcEl) lCrcEl.textContent = '≈ ' + fmtCrc(loanUsd * calcState.rate);
        if (pLblEl) pLblEl.textContent = calcState.isEn ? 'Required Down Payment (' + fmtPctHtml(effPct) + '%):' : 'Prima Requerida (' + fmtPctHtml(effPct) + '%):';
        if (pUsdEl) pUsdEl.textContent = fmtUsd(downUsd);
        if (pCrcEl) pCrcEl.textContent = '≈ ' + fmtCrc(downUsd * calcState.rate);
        if (iLblEl) iLblEl.textContent = calcState.isEn ? 'Total Initial Outlay (' + fmtPctHtml(effPct) + '% Down + Transfer & Taxes):' : 'Desembolso Inicial Total (' + fmtPctHtml(effPct) + '% Prima + Traspaso e Impuestos):';
        if (iUsdEl) iUsdEl.textContent = fmtUsd(initialTotalUsd);
        if (iCrcEl) iCrcEl.textContent = '≈ ' + fmtCrc(initialTotalUsd * calcState.rate);
        syncHtmlPrimaButtons();
      }

      window.onHtmlBankChange = function(code) {
        calcState.bankCode = code;
        var b = getActiveCalcBank();
        if (!calcState.isBankLocked) {
          calcState.minPrimaPct = typeof b.minPrima === 'number' ? b.minPrima : 10;
          if (calcState.primaPct < calcState.minPrimaPct) {
            calcState.primaPct = calcState.minPrimaPct;
            calcState.customUsdOverride = null;
          }
        }
        recalcOfficialMortgage();
      };

      window.setHtmlDownPayment = function(pct) {
        calcState.isCustomMode = false;
        calcState.customUsdOverride = null;
        calcState.primaPct = Math.max(calcState.minPrimaPct, Number(pct) || 0);
        recalcOfficialMortgage();
      };

      window.enableHtmlCustomPrima = function() {
        calcState.isCustomMode = true;
        var suggestedHigher = Math.max(calcState.minPrimaPct + 5, Math.ceil((calcState.primaPct || 10) / 5) * 5);
        calcState.primaPct = Math.min(90, Math.max(calcState.minPrimaPct, suggestedHigher));
        calcState.customUsdOverride = null;
        var usdInput = document.getElementById('html-custom-prima-usd');
        var pctInput = document.getElementById('html-custom-prima-pct');
        if (usdInput) usdInput.value = String(Math.round(calcState.saleUsd * (calcState.primaPct / 100)));
        if (pctInput) pctInput.value = fmtPctHtml(calcState.primaPct);
        recalcOfficialMortgage();
      };

      window.onHtmlCustomPrimaUsdChange = function(rawVal) {
        calcState.isCustomMode = true;
        var val = parseFloat(rawVal);
        if (!isNaN(val) && calcState.saleUsd > 0) {
          var minUsd = Math.round(calcState.saleUsd * (calcState.minPrimaPct / 100));
          var safeUsd = Math.max(minUsd, Math.min(calcState.saleUsd, val));
          calcState.customUsdOverride = safeUsd;
          calcState.primaPct = Math.round((safeUsd / calcState.saleUsd) * 1000) / 10;
          var pctInput = document.getElementById('html-custom-prima-pct');
          if (pctInput) pctInput.value = fmtPctHtml(calcState.primaPct);
          recalcOfficialMortgage();
        }
      };

      window.onHtmlCustomPrimaPctChange = function(rawVal) {
        calcState.isCustomMode = true;
        var val = parseFloat(rawVal);
        if (!isNaN(val)) {
          calcState.customUsdOverride = null;
          calcState.primaPct = Math.max(calcState.minPrimaPct, Math.min(95, val));
          var usdInput = document.getElementById('html-custom-prima-usd');
          if (usdInput) usdInput.value = String(Math.round(calcState.saleUsd * (calcState.primaPct / 100)));
          recalcOfficialMortgage();
        }
      };

      window.onHtmlCustomChipClick = function(pct) {
        calcState.isCustomMode = true;
        calcState.customUsdOverride = null;
        calcState.primaPct = Math.max(calcState.minPrimaPct, pct);
        var usdInput = document.getElementById('html-custom-prima-usd');
        var pctInput = document.getElementById('html-custom-prima-pct');
        if (usdInput) usdInput.value = String(Math.round(calcState.saleUsd * (calcState.primaPct / 100)));
        if (pctInput) pctInput.value = fmtPctHtml(calcState.primaPct);
        recalcOfficialMortgage();
      };

      window.switchHtmlPurchaseMode = function(pmMode) {
        var finPanel = document.getElementById('html-financing-subpanel');
        var cashPanel = document.getElementById('html-cash-subpanel');
        var btnFin = document.getElementById('html-pm-btn-fin');
        var btnCash = document.getElementById('html-pm-btn-cash');
        if (pmMode === 'FONDOS_PROPIOS') {
          if (finPanel) finPanel.classList.add('hidden-panel');
          if (cashPanel) cashPanel.classList.remove('hidden-panel');
          if (btnFin) btnFin.classList.remove('active');
          if (btnCash) btnCash.classList.add('active');
        } else {
          if (finPanel) finPanel.classList.remove('hidden-panel');
          if (cashPanel) cashPanel.classList.add('hidden-panel');
          if (btnFin) btnFin.classList.add('active');
          if (btnCash) btnCash.classList.remove('active');
        }
      };

      window.switchHtmlHybridTab = function(tab) {
        var sPanel = document.getElementById('html-sale-panel');
        var rPanel = document.getElementById('html-rental-panel');
        var sBtn = document.getElementById('html-hybrid-btn-venta');
        var rBtn = document.getElementById('html-hybrid-btn-alquiler');
        if (tab === 'ALQUILER') {
          if (sPanel) sPanel.classList.add('hidden-panel');
          if (rPanel) rPanel.classList.remove('hidden-panel');
          if (sBtn) sBtn.classList.remove('active');
          if (rBtn) rBtn.classList.add('active');
        } else {
          if (sPanel) sPanel.classList.remove('hidden-panel');
          if (rPanel) rPanel.classList.add('hidden-panel');
          if (sBtn) sBtn.classList.add('active');
          if (rBtn) rBtn.classList.remove('active');
        }
      };
      `
          : ''
      }

      var carouselEl = document.getElementById('property-carousel');
      if (carouselEl && totalSlides > 1) {
        var touchStartX = null;
        carouselEl.addEventListener('touchstart', function(e) {
          if (e.touches && e.touches.length > 0) touchStartX = e.touches[0].clientX;
        }, { passive: true });
        carouselEl.addEventListener('touchend', function(e) {
          if (touchStartX === null || !e.changedTouches || e.changedTouches.length === 0) return;
          var deltaX = e.changedTouches[0].clientX - touchStartX;
          touchStartX = null;
          if (Math.abs(deltaX) > 40) window.moveCarousel(deltaX < 0 ? 1 : -1);
        }, { passive: true });
      }

      var lbEl = document.getElementById('js-photo-lightbox');
      if (lbEl && totalSlides > 1) {
        var lbTouchX = null;
        lbEl.addEventListener('touchstart', function(e) {
          if (e.touches && e.touches.length > 0) lbTouchX = e.touches[0].clientX;
        }, { passive: true });
        lbEl.addEventListener('touchend', function(e) {
          if (lbTouchX === null || !e.changedTouches || e.changedTouches.length === 0) return;
          var dx = e.changedTouches[0].clientX - lbTouchX;
          lbTouchX = null;
          if (Math.abs(dx) > 40) window.stepPhotoLightbox(dx < 0 ? 1 : -1);
        }, { passive: true });
      }

      document.addEventListener('keydown', function(e) {
        var lb = document.getElementById('js-photo-lightbox');
        var isLbOpen = lb && lb.classList.contains('open');
        if (e.key === 'Escape' && isLbOpen) {
          window.closePhotoLightbox();
          return;
        }
        if (totalSlides <= 1) return;
        if (e.key === 'ArrowLeft') {
          if (isLbOpen) window.stepPhotoLightbox(-1);
          else window.moveCarousel(-1);
        }
        if (e.key === 'ArrowRight') {
          if (isLbOpen) window.stepPhotoLightbox(1);
          else window.moveCarousel(1);
        }
      });
    })();
  </script>
</body>
</html>`;
}

/**
 * Obtiene la URL pública limpia estilo Wasi (/ficha/REF) para que WhatsApp muestre
 * siempre la tarjeta grande con la Imagen de Portada de la propiedad.
 */
export function getPropertyShareUrl(
  property?: Property | null,
  mode: FicheBrandingMode = 'branded',
  customDomain?: string,
  overrideAdvisorId?: string
): string {
  if (!property) return '';
  const refOrId = (property.ref || property.id || '').trim();
  if (!refOrId) return '';

  const origin = resolvePublicServerOrigin(customDomain);
  const params = new URLSearchParams();
  if (mode !== 'branded') {
    params.set('mode', mode);
  } else {
    const sharingAgentId = (overrideAdvisorId || getStoredCrmSession()?.agentId || '').trim();
    if (sharingAgentId) {
      params.set('agt', sharingAgentId);
    }
  }
  const qs = params.toString();
  return `${origin}/ficha/${encodeURIComponent(refOrId)}${qs ? `?${qs}` : ''}`;
}

/**
 * Genera el texto y la URL de WhatsApp para compartir una única tarjeta web interactiva con foto de portada.
 */
export function generateWhatsAppShareData(
  property?: Property | null,
  mode: FicheBrandingMode = 'branded',
  phone?: string,
  options?: {
    agencyName?: string;
    advisorId?: string;
    advisorName?: string;
    advisorPhone?: string;
    advisorRole?: string;
    customDomain?: string;
    recipientName?: string;
    clientId?: string;
    trackingToken?: string;
  }
) {
  if (!property) {
    return {
      waUrl: '',
      text: '',
      shareUrl: '',
      allPhotos: [],
    };
  }
  const isBranded = mode === 'branded' || mode === 'agency_only';
  const session = mode === 'branded' ? getStoredCrmSession() : null;
  const effectiveAdvisorId = options?.advisorId || (mode === 'branded' ? session?.agentId : undefined);
  const rawShareUrl = getPropertyShareUrl(property, mode, options?.customDomain, effectiveAdvisorId);

  let shareUrl = rawShareUrl;
  try {
    if (rawShareUrl) {
      const urlObj = new URL(rawShareUrl);
      if (options?.trackingToken) {
        urlObj.searchParams.set('trk', options.trackingToken);
      }
      if (phone) {
        const cleanPhone = phone.replace(/\D/g, '');
        if (cleanPhone.length >= 8) {
          urlObj.searchParams.set('tel', cleanPhone);
        }
      }
      if (options?.recipientName) {
        const normName = options.recipientName.trim();
        const lowerName = normName.toLowerCase();
        if (
          normName &&
          !lowerName.includes('prospecto') &&
          !lowerName.includes('cliente whatsapp') &&
          !lowerName.includes('lead +')
        ) {
          urlObj.searchParams.set('cli', normName);
        }
      }
      if (options?.clientId) {
        urlObj.searchParams.set('cid', options.clientId);
      }
      shareUrl = urlObj.toString();
    }
  } catch (_) {
    shareUrl = rawShareUrl;
  }

  const { rate: exchangeRate, saleUsd: salePriceUsd, saleCrc: salePriceCrc } = resolvePropertyDualPrices(property);
  const typology = analyzePropertyTypology(property, exchangeRate);
  const isRental = isPropertyRentalOnly(property);
  const isHybrid = isPropertyHybridSaleRent(property);
  const commercialModality = resolvePropertyCommercialModality(property);
  const acceptsFinancing = doesPropertyAcceptFinancing(property);
  const cashFormal = calculateCostaRicaCashFormalization(
    salePriceUsd,
    exchangeRate,
    property.condicionesFondosPropios?.traspasoPagadoPor || 'COMPRADOR_100'
  );

  const down10Usd = Math.round(salePriceUsd * 0.1);
  const loan80Usd = Math.round(salePriceUsd * 0.8);

  const monthlyRate = 0.0825 / 12;
  const nMonths = 360;
  const estMonthlyMortgage =
    loan80Usd > 0
      ? Math.round((loan80Usd * (monthlyRate * Math.pow(1 + monthlyRate, nMonths))) / (Math.pow(1 + monthlyRate, nMonths) - 1))
      : 0;

  const rentPriceUsd = property.rentPriceUsd || (isRental ? property.priceUsd : 0) || 0;
  const rentPriceCrc = Math.round(rentPriceUsd * exchangeRate);

  const effectiveAgency = options?.agencyName || 'BrokerFlow';
  const effectiveAdvisorName =
    options?.advisorName ||
    (mode === 'branded' && session?.displayName ? session.displayName : '') ||
    property.asesorNombre ||
    'Asesor Inmobiliario';
  const effectiveAdvisorPhone =
    options?.advisorPhone ||
    (mode === 'branded' && session?.phoneWhatsapp ? `+${session.phoneWhatsapp.replace(/\D/g, '')}` : '') ||
    property.asesorTelefono ||
    '+506 7025-5586';

  const allPhotos: string[] = Array.from(
    new Set(
      [property.imageUrl, ...(Array.isArray(property.galleryImages) ? property.galleryImages : [])].filter(
        (u): u is string => typeof u === 'string' && u.trim().length > 0 && !isYouTubeUrl(u)
      )
    )
  );

  const specsText = [
    property.constructionM2 ? `📐 ${property.constructionM2} m² const.` : '',
    property.lotM2 ? `Lote ${property.lotM2} m²` : '',
    property.bedrooms ? `🛏️ ${property.bedrooms} Habs` : '',
    property.bathrooms ? `🚿 ${property.bathrooms} Baños` : '',
    property.parking ? `🚗 ${property.parking} Parq.` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  let financialBlock = '';
  const condoLine =
    typology.showCondoFee && (typology as any).condoFeeUsd
      ? ` • Cuota HOA: $${(typology as any).condoFeeUsd.toLocaleString()}/mes`
      : '';

  if (isRental) {
    financialBlock = `💵 *Alquiler:* US$ ${rentPriceUsd.toLocaleString()}/mes (≈ ₡${rentPriceCrc.toLocaleString()})\n📋 Depósito: 1 mes • Plazo 12 meses`;
  } else if (isHybrid) {
    if (!acceptsFinancing) {
      financialBlock = `🤝 *Modalidad:* Alquiler o Compra de Contado\n💰 *Venta Contado:* US$ ${salePriceUsd.toLocaleString()} | *Formalización:* +US$ ${cashFormal.totalFormalizationUsd.toLocaleString()}\n💵 *Alquiler:* US$ ${rentPriceUsd.toLocaleString()}/mes`;
    } else {
      financialBlock = `🤝 *Modalidad:* Alquiler y Opción de Compra\n💰 *Venta:* US$ ${salePriceUsd.toLocaleString()}\n💵 *Alquiler:* US$ ${rentPriceUsd.toLocaleString()}/mes`;
    }
  } else if (!acceptsFinancing || commercialModality === 'COMPRA_FONDOS_PROPIOS') {
    financialBlock = `💵 *Modalidad:* Compra Fondos Propios (Contado)\n💰 *Precio:* US$ ${salePriceUsd.toLocaleString()} (≈ ₡${salePriceCrc.toLocaleString()})\n✅ *Total c/ Traspaso CR:* US$ ${cashFormal.totalCashOutlayUsd.toLocaleString()}${condoLine}`;
  } else {
    financialBlock = `💰 *Precio:* US$ ${salePriceUsd.toLocaleString()} (≈ ₡${salePriceCrc.toLocaleString()})\n🏦 *Con Crédito (Prima 10%):* US$ ${down10Usd.toLocaleString()} | *Cuota aprox:* ~US$ ${estMonthlyMortgage.toLocaleString()}/mes${condoLine}`;
  }

  const rawDesc = String(property.description || '').replace(/\s+/g, ' ').trim();
  const buildMessage = (maxDescLen: number): string => {
    let descExcerpt = '';
    if (rawDesc && maxDescLen > 20) {
      if (rawDesc.length > maxDescLen) {
        const cut = rawDesc.lastIndexOf(' ', maxDescLen);
        descExcerpt = `${rawDesc.slice(0, cut > 50 ? cut : maxDescLen).trim()}…`;
      } else {
        descExcerpt = rawDesc;
      }
    }

    if (isBranded) {
      return `${shareUrl}

🏢 *${effectiveAgency.toUpperCase()} • FICHA OFICIAL*
📋 *Ref:* ${property.ref} | *${property.title}*
📍 ${property.location}

${financialBlock}${specsText ? `\n🔍 ${specsText}` : ''}${descExcerpt ? `\n\n📝 ${descExcerpt}` : ''}

👤 *Asesor:* ${effectiveAdvisorName} • 📲 ${effectiveAdvisorPhone}`;
    }

    return `${shareUrl}

🏡 *FICHA TÉCNICA DE PROPIEDAD*
📋 *Ref:* ${property.ref} | *${property.title}*
📍 ${property.location}

${financialBlock}${specsText ? `\n🔍 ${specsText}` : ''}${descExcerpt ? `\n\n📝 ${descExcerpt}` : ''}

Coordine una visita técnica directamente con su corredor inmobiliario.`;
  };

  let text = buildMessage(145);
  if (text.length > 940 || encodeURIComponent(text).length > 1850) {
    text = buildMessage(75);
  }
  if (text.length > 940 || encodeURIComponent(text).length > 1850) {
    text = buildMessage(0);
  }

  const targetPhone = phone || '';
  const waUrl = buildWhatsAppUrl(targetPhone, text);

  return {
    waUrl,
    text,
    shareUrl,
    allPhotos,
  };
}

/**
 * Construye en memoria el archivo .HTML autónomo completo (con todas las fotos y logo en Base64)
 * listo para ser enviado directamente por WhatsApp desde el servidor o compartido por Web Share API,
 * SIN obligar al asesor a descargarlo manualmente en su carpeta de descargas.
 */
export async function buildStandalonePropertyHtmlPayload(
  property: Property,
  mode: FicheBrandingMode = 'branded',
  optionsOrLang?: PropertyHtmlOptions | ('es' | 'en')
): Promise<{ htmlContent: string; fileName: string }> {
  let opts: PropertyHtmlOptions = {};
  if (typeof optionsOrLang === 'string') {
    opts = { lang: optionsOrLang };
  } else if (optionsOrLang) {
    opts = optionsOrLang;
  }
  const lang = opts.lang || 'es';

  const isBranded = mode === 'branded' || mode === 'agency_only';
  const logoToEmbed = isBranded ? (opts.logoUrl || (property as any).logoUrl || '') : undefined;

  const { property: embeddedProperty, embeddedLogoUrl } = await preparePropertyWithBase64Images(
    property,
    logoToEmbed,
    mode
  );

  const finalOpts: PropertyHtmlOptions = {
    ...opts,
    logoUrl: embeddedLogoUrl || opts.logoUrl,
    lang,
  };

  const htmlContent = generatePropertyHtml(embeddedProperty, mode, finalOpts);
  const sanitizedRef = (property.ref || 'propiedad').replace(/[^a-zA-Z0-9_-]/g, '_');

  const isColegajeFile = mode === 'colegaje' || mode === 'whitelabel';
  let fileName = `Ficha_Inmueble_${sanitizedRef}.html`;
  if (!isColegajeFile) {
    const modeLabel = mode === 'agency_only' ? 'Institucional' : 'Oficial';
    fileName = `Ficha_${sanitizedRef}_${modeLabel}_${lang.toUpperCase()}.html`;
  }
  return { htmlContent, fileName };
}

/**
 * Descarga directamente un archivo .html independiente que puede ser abierto
 * en cualquier navegador sin necesidad de servidor ni conexión.
 */
export async function downloadPropertyHtmlFile(
  property?: Property | null,
  mode: FicheBrandingMode = 'branded',
  optionsOrLang?: PropertyHtmlOptions | ('es' | 'en')
): Promise<void> {
  if (!property) return;

  const { htmlContent, fileName } = await buildStandalonePropertyHtmlPayload(
    property,
    mode,
    optionsOrLang
  );

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Abre el documento HTML generado en una nueva pestaña del navegador inmediatamente.
 */
export async function openPropertyHtmlInNewTab(
  property?: Property | null,
  mode: FicheBrandingMode = 'branded',
  optionsOrLang?: PropertyHtmlOptions | ('es' | 'en')
): Promise<void> {
  if (!property) return;

  let opts: PropertyHtmlOptions = {};
  if (typeof optionsOrLang === 'string') {
    opts = { lang: optionsOrLang };
  } else if (optionsOrLang) {
    opts = optionsOrLang;
  }
  const lang = opts.lang || 'es';

  const isBranded = mode === 'branded' || mode === 'agency_only';
  const logoToEmbed = isBranded ? (opts.logoUrl || (property as any).logoUrl || '') : undefined;

  const { property: embeddedProperty, embeddedLogoUrl } = await preparePropertyWithBase64Images(
    property,
    logoToEmbed,
    mode
  );

  const finalOpts: PropertyHtmlOptions = {
    ...opts,
    logoUrl: embeddedLogoUrl || opts.logoUrl,
    lang,
  };

  const htmlContent = generatePropertyHtml(embeddedProperty, mode, finalOpts);
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
