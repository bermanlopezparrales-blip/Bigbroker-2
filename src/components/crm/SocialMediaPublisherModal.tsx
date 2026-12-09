import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Property } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { formatWhatsAppPhone, formatPhoneDisplay, buildWhatsAppUrl, openWhatsAppUrl } from '../../utils/phoneUtils';
import { getPropertyShareUrl, generateWhatsAppShareData } from '../../utils/propertyHtmlGenerator';
import { recordPropertyShare } from '../../services/propertyTrackingService';
import { useExchangeRate, resolvePropertyDualPrices } from '../../services/currency';
import { isPropertyRentalOnly, isPropertyHybridSaleRent } from '../../utils/propertyLocalization';
import {
  X,
  Share2,
  Copy,
  Check,
  Download,
  Sparkles,
  CheckCircle2,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Layers,
  Send,
  Loader2,
  Smartphone,
  Globe,
  Phone,
} from 'lucide-react';

interface SocialMediaPublisherModalProps {
  isOpen: boolean;
  onClose: () => void;
  property: Property;
  onPostPublished?: (channel: 'facebook' | 'instagram', log: { date: string; propertyTitle: string }) => void;
  initialRecipientPhone?: string;
}

/**
 * Copia texto al portapapeles de forma 100% SÍNCRONA para NO consumir ni expirar
 * el 'transient user activation' (user gesture token) antes de llamar a navigator.share()
 * en Android Chrome / WebView e iOS Safari.
 */
function copyTextSync(text: string): void {
  if (!text || typeof document === 'undefined') return;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    document.execCommand('copy');
    document.body.removeChild(ta);
  } catch {}
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(() => {});
    }
  } catch {}
}

/**
 * Normaliza cualquier Blob de imagen (WebP, AVIF, PNG, octet-stream) a un archivo
 * JPEG estándar real ('image/jpeg') mediante HTML5 Canvas.
 * Esto es indispensable en Android (Facebook, Instagram y WhatsApp), ya que sus
 * receptores de Intent ACTION_SEND_MULTIPLE rechazan archivos .jpg cuyo binario interno sea WebP.
 */
async function normalizeBlobToJpegFile(blob: Blob, cleanRef: string, index: number): Promise<File> {
  const fileName = `propiedad_${cleanRef}_foto_${index + 1}.jpg`;
  if (typeof document === 'undefined') {
    return new File([blob], fileName, { type: 'image/jpeg', lastModified: Date.now() });
  }

  return new Promise<File>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const objectUrl = URL.createObjectURL(blob);

    img.onload = () => {
      try {
        const maxDim = 1440;
        let width = img.naturalWidth || img.width || 1080;
        let height = img.naturalHeight || img.height || 810;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Fondo blanco por si la imagen original tenía transparencia
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (jpegBlob) => {
              URL.revokeObjectURL(objectUrl);
              if (jpegBlob) {
                resolve(new File([jpegBlob], fileName, { type: 'image/jpeg', lastModified: Date.now() }));
              } else {
                resolve(new File([blob], fileName, { type: 'image/jpeg', lastModified: Date.now() }));
              }
            },
            'image/jpeg',
            0.9
          );
          return;
        }
      } catch {}
      URL.revokeObjectURL(objectUrl);
      resolve(new File([blob], fileName, { type: 'image/jpeg', lastModified: Date.now() }));
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(new File([blob], fileName, { type: 'image/jpeg', lastModified: Date.now() }));
    };

    img.src = objectUrl;
  });
}

/**
 * Convierte URLs de imágenes a objetos File JPEG nativos verificados para pasarlos
 * directamente a la Web Share API (Facebook, Instagram, WhatsApp) en Android Phones & Tablets.
 */
async function convertUrlsToFiles(urls: string[], propertyRef: string): Promise<File[]> {
  const cleanUrls = urls.filter(Boolean);
  const safeRef = (propertyRef || 'inmueble').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'inmueble';

  const promises = cleanUrls.map(async (url, i) => {
    try {
      if (url.startsWith('data:image/')) {
        const parts = url.split(',');
        const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
        const bstr = atob(parts[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const rawBlob = new Blob([u8arr], { type: mime });
        return await normalizeBlobToJpegFile(rawBlob, safeRef, i);
      }

      const fetchUrl =
        url.startsWith('http') && typeof window !== 'undefined' && !url.includes(window.location.host)
          ? `/api/proxy-image?url=${encodeURIComponent(url)}`
          : url;
      const response = await fetch(fetchUrl);
      if (response.ok) {
        const rawBlob = await response.blob();
        return await normalizeBlobToJpegFile(rawBlob, safeRef, i);
      }
    } catch {
      return null;
    }
    return null;
  });

  const results = await Promise.all(promises);
  return results.filter((f): f is File => f !== null);
}

/**
 * Abre WhatsApp directamente hacia un número telefónico en Android, iOS o PC
 * usando api.whatsapp.com/send para preservar 100% los emojis UTF-8 sin caracteres corruptos.
 */
function openWhatsAppChatDirect(rawPhone: string, text: string): string {
  const cleanPhone = formatWhatsAppPhone(rawPhone);
  const waUrl = buildWhatsAppUrl(cleanPhone || undefined, text);
  openWhatsAppUrl(waUrl);
  return cleanPhone;
}

export const SocialMediaPublisherModal: React.FC<SocialMediaPublisherModalProps> = ({
  isOpen,
  onClose,
  property,
  onPostPublished,
  initialRecipientPhone = '',
}) => {
  const { settings } = useAgencySettings();
  const agencyName = settings.agencyName || 'Agencia Inmobiliaria';
  const contactPhone = settings.generalWhatsapp || settings.agents?.[0]?.phone || '+506 7025-5586';

  // Galería de fotos disponibles
  const allAvailablePhotos = useMemo(() => {
    const list: string[] = [];
    if (property.imageUrl) list.push(property.imageUrl);
    if (property.galleryImages && property.galleryImages.length > 0) {
      property.galleryImages.forEach((url) => {
        if (url && !list.includes(url)) list.push(url);
      });
    }
    return list;
  }, [property]);

  // Modo de selección de fotos: 'carrusel' (todas las fotos) o 'portada' (solo la primera)
  const [photoMode, setPhotoMode] = useState<'carrusel' | 'portada'>('carrusel');
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(0);
  const [isSharing, setIsSharing] = useState<boolean>(false);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [publishedSuccess, setPublishedSuccess] = useState<string | null>(null);

  // Estados para envío automático directo por WhatsApp (Línea conectada + App Móvil + Fotos sueltas)
  const [recipientPhone, setRecipientPhone] = useState<string>(initialRecipientPhone);
  const [isDirectSending, setIsDirectSending] = useState<boolean>(false);
  const [directSendProgress, setDirectSendProgress] = useState<string | null>(null);
  const [directSendSuccess, setDirectSendSuccess] = useState<string | null>(null);
  const [directSendError, setDirectSendError] = useState<string | null>(null);
  const [crmClients, setCrmClients] = useState<Array<{ id: string; name?: string; nombre?: string; phone?: string; telefono?: string }>>([]);
  const [waEngineStatus, setWaEngineStatus] = useState<{ connected: boolean; phone?: string } | null>(null);
  const lastActionTsRef = useRef<number>(0);

  useEffect(() => {
    if (initialRecipientPhone) {
      setRecipientPhone(initialRecipientPhone);
    }
  }, [initialRecipientPhone]);

  // Cargar estado de WhatsApp y clientes del CRM al abrir el modal
  useEffect(() => {
    if (!isOpen) return;

    fetch('/api/whatsapp/engine/status')
      .then((r) => r.json())
      .then((data) => {
        if (data.status === 'CONNECTED') {
          setWaEngineStatus({ connected: true, phone: data.connectedPhone });
        } else {
          setWaEngineStatus({ connected: false });
        }
      })
      .catch(() => setWaEngineStatus({ connected: false }));

    fetch('/api/clients')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data.clients || [];
        setCrmClients(list);
      })
      .catch(() => {});
  }, [isOpen]);

  // Obtiene la URL oficial limpia de la instancia actual con Open Graph dinámico y fuente de canal
  const getCleanShareUrl = (source: 'facebook' | 'instagram' | 'social' | 'whatsapp' = 'social') => {
    const baseUrl = getPropertyShareUrl(property, 'branded', settings?.customDomain);
    if (!baseUrl) return '';
    try {
      const urlObj = new URL(baseUrl);
      urlObj.searchParams.set('ref_src', source);
      return urlObj.toString();
    } catch {
      return baseUrl;
    }
  };

  // Descripción comercial completa generada automáticamente con memoria descriptiva completa
  const { rate: liveBacRate } = useExchangeRate();
  const defaultCaption = useMemo(() => {
    const isRental = isPropertyRentalOnly(property);
    const isHybrid = isPropertyHybridSaleRent(property);
    const { rate: exchangeRate, saleUsd: salePriceUsd, saleCrc: salePriceCrc, rentUsd: rentPriceUsd, rentCrc: rentPriceCrc } = resolvePropertyDualPrices(property, liveBacRate);
    const closingCostsUsd = Math.round(salePriceUsd * 0.037);
    const closingCostsCrc = Math.round(closingCostsUsd * exchangeRate);
    const totalInvestmentUsd = salePriceUsd + closingCostsUsd;
    const totalInvestmentCrc = Math.round(totalInvestmentUsd * exchangeRate);

    const down10Usd = Math.round(salePriceUsd * 0.1);
    const loan80Usd = Math.round(salePriceUsd * 0.8);

    const monthlyRate = 0.0825 / 12;
    const nMonths = 360;
    const estMonthlyMortgage =
      loan80Usd > 0
        ? Math.round((loan80Usd * (monthlyRate * Math.pow(1 + monthlyRate, nMonths))) / (Math.pow(1 + monthlyRate, nMonths) - 1))
        : 0;

    const specs: string[] = [];
    if (property.bedrooms) specs.push(`🛏️ ${property.bedrooms} Habitaciones`);
    if (property.bathrooms) specs.push(`🚿 ${property.bathrooms} Baños`);
    if (property.parking) specs.push(`🚗 ${property.parking} Parqueos`);
    if (property.lotM2) specs.push(`📐 Lote: ${property.lotM2} m²`);
    if (property.constructionM2) specs.push(`🏗️ Construcción: ${property.constructionM2} m²`);

    const brandTag = agencyName.replace(/[^a-zA-Z0-9]/g, '');
    const hashtags = [
      isRental ? '#AlquilerCostaRica' : '#VentaCostaRica',
      '#BienesRaicesCostaRica',
      '#CasasCostaRica',
      '#InversionCostaRica',
      `#${brandTag || 'BienesRaices'}`,
      `#${(property.location || 'CostaRica').split(',')[0].replace(/\s+/g, '') || 'CostaRica'}`,
      '#PropiedadesExclusivas',
    ].join(' ');

    const shareLink = getCleanShareUrl();
    const descSection = property.description
      ? `\n📝 DESCRIPCIÓN & MEMORIA TÉCNICA:\n${property.description}\n`
      : '';

    const photoSummary =
      allAvailablePhotos.length > 0
        ? `\n📸 Galería de fotos en alta resolución y recorrido en video disponibles en el enlace oficial.\n`
        : '';

    let financialBlock = '';
    let headerTitle = '';
    let closingAdvice = '';

    if (isRental) {
      headerTitle = `✨ EXCLUSIVA EN ALQUILER | ${property.title.toUpperCase()}`;
      financialBlock = `💵 CANON DE RENTA MENSUAL: $${rentPriceUsd.toLocaleString()} USD / mes (aprox. ₡${rentPriceCrc.toLocaleString()})

📋 CONDICIONES DE ARRENDAMIENTO:
• Depósito de Garantía: $${rentPriceUsd.toLocaleString()} USD (Equivalente a 1 mes de renta)
• Cuota Condominal / Mantenimiento: Incluida en el canon mensual
• Plazo de Contrato: 12 meses renovables
• Requisitos: Comprobante de ingresos / orden patronal y cédula al día`;
      closingAdvice = '🏛️ Criterio profesional verificado y formalización de contrato al día.';
    } else if (isHybrid) {
      headerTitle = `✨ OPORTUNIDAD VENTA / ALQUILER | ${property.title.toUpperCase()}`;
      financialBlock = `💰 OPCIÓN 1 • ADQUISICIÓN / VENTA:
• Precio de Venta: $${salePriceUsd.toLocaleString()} USD (aprox. ₡${salePriceCrc.toLocaleString()})
• Gastos Legales & Traspaso (~3.7%): +$${closingCostsUsd.toLocaleString()} USD
• Total Inversión Requerida: $${totalInvestmentUsd.toLocaleString()} USD (aprox. ₡${totalInvestmentCrc.toLocaleString()})
• Prima Mínima Sugerida (10%): Desde $${down10Usd.toLocaleString()} USD
• Cuota Bancaria Estimada: ~$${estMonthlyMortgage.toLocaleString()} USD / mes (30 años plazo)

🔑 OPCIÓN 2 • ARRENDAMIENTO / ALQUILER:
• Canon Mensual: $${rentPriceUsd.toLocaleString()} USD / mes (aprox. ₡${rentPriceCrc.toLocaleString()})
• Depósito de Garantía: $${rentPriceUsd.toLocaleString()} USD (1 mes)`;
      closingAdvice = '🏛️ Estudio registral al día y asesoría bancaria / legal disponible.';
    } else {
      headerTitle = `✨ EXCLUSIVA EN VENTA | ${property.title.toUpperCase()}`;
      financialBlock = `💰 PRECIO DE VENTA: $${salePriceUsd.toLocaleString()} USD (aprox. ₡${salePriceCrc.toLocaleString()})

📊 PLAN FINANCIERO & ADQUISICIÓN:
• Gastos Legales & Traspaso (~3.7%): +$${closingCostsUsd.toLocaleString()} USD (aprox. ₡${closingCostsCrc.toLocaleString()})
  (Timbres fiscales, Registro Nacional y notariado de traspaso)
• Total Inversión Requerida: $${totalInvestmentUsd.toLocaleString()} USD (aprox. ₡${totalInvestmentCrc.toLocaleString()})
• Opciones de Prima: 10% ($${down10Usd.toLocaleString()} USD) o 20% ($${(salePriceUsd * 0.2).toLocaleString()} USD)
• Monto a Financiar: $${loan80Usd.toLocaleString()} USD (con 20% prima)
• Cuota Bancaria Estimada: ~$${estMonthlyMortgage.toLocaleString()} USD / mes (Plazo 30 años banca nacional)`;
      closingAdvice = '🏛️ Criterio profesional verificado, estudio registral libre de gravámenes y asesoría bancaria integral.';
    }

    return `${headerTitle}
📍 Ubicación: ${property.location}
🏷️ Código de Referencia: ${property.ref}

${financialBlock}
${specs.length > 0 ? `\n🔍 ESPECIFICACIONES TÉCNICAS:\n${specs.join('\n')}` : ''}${property.features && property.features.length > 0 ? `\n\n⭐ CARACTERÍSTICAS:\n${property.features.slice(0, 5).map((f) => `• ${f}`).join('\n')}` : ''}
${descSection}${photoSummary}
${closingAdvice}

📲 Coordine su visita guiada al WhatsApp: ${contactPhone}

🌐 Ficha técnica interactiva, fotos y videos:
${shareLink}

${hashtags}`.replace(/\n{3,}/g, '\n\n').trim();
  }, [property, contactPhone, settings.customDomain, allAvailablePhotos, agencyName, liveBacRate]);

  const [postCaption, setPostCaption] = useState<string>(defaultCaption);

  useEffect(() => {
    setPostCaption(defaultCaption);
  }, [defaultCaption]);

  // Copia automática de la descripción al portapapeles al abrir
  useEffect(() => {
    if (postCaption && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(postCaption).catch(() => {});
    }
  }, [postCaption]);

  // Fotos seleccionadas según el modo (carrusel hasta 10 fotos o portada)
  const currentTargetPhotos = useMemo(() => {
    if (photoMode === 'portada') {
      return [property.imageUrl || allAvailablePhotos[0]].filter(Boolean);
    }
    return allAvailablePhotos.slice(0, 10);
  }, [photoMode, allAvailablePhotos, property.imageUrl]);

  // Precarga proactiva de archivos JPEG reales en memoria para Web Share API en Android / iOS
  const [preloadedFiles, setPreloadedFiles] = useState<File[]>([]);
  const [isPreloadingFiles, setIsPreloadingFiles] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || currentTargetPhotos.length === 0) {
      setPreloadedFiles([]);
      return;
    }

    let isMounted = true;
    setIsPreloadingFiles(true);

    convertUrlsToFiles(currentTargetPhotos, property.ref)
      .then((files) => {
        if (isMounted) {
          setPreloadedFiles(files);
          setIsPreloadingFiles(false);
        }
      })
      .catch(() => {
        if (isMounted) setIsPreloadingFiles(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, currentTargetPhotos, property.ref]);

  // Copiar descripción manual si el asesor lo desea
  const handleCopyCaption = () => {
    copyTextSync(postCaption);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2500);
  };

  // Descarga secuencial de fotos controlada para que ningún navegador bloquee descargas múltiples
  const handleDownloadPhotos = async () => {
    const safeRef = (property.ref || 'propiedad').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'propiedad';
    for (let i = 0; i < currentTargetPhotos.length; i++) {
      const url = currentTargetPhotos[i];
      if (!url) continue;
      try {
        const fetchUrl =
          url.startsWith('http') && typeof window !== 'undefined' && !url.includes(window.location.host)
            ? `/api/proxy-image?url=${encodeURIComponent(url)}`
            : url;
        const res = await fetch(fetchUrl);
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = `${safeRef}_foto_${i + 1}.jpg`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
          await new Promise((resolve) => setTimeout(resolve, 250));
          continue;
        }
      } catch {}

      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeRef}_foto_${i + 1}.jpg`;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  };

  /**
   * COMPARTIR CARRUSEL DE FOTOS + DESCRIPCIÓN EN FACEBOOK
   * Soporta de forma robusta y garantizada:
   * 1. Celulares y Tablets (Android / iOS): Web Share API nativo con archivos JPEG reales hacia la app de Facebook.
   * 2. Computadoras de Escritorio (PC / Mac): Descarga automática de las 10 fotos en alta resolución a Descargas,
   *    copia de la descripción con formato y emojis al portapapeles y apertura inmediata de Facebook para publicar.
   */
  const handlePublishFacebookCarousel = async () => {
    const now = Date.now();
    if (isSharing || now - lastActionTsRef.current < 1000) return;
    lastActionTsRef.current = now;

    // 1. Copia síncrona inmediata de la descripción (100% garantizada en portapapeles)
    copyTextSync(postCaption);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 4000);

    const isMobileDevice =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent);

    // CASO A: DISPOSITIVOS MÓVILES (Android / iOS) con soporte Web Share nativo de archivos
    if (isMobileDevice && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        setIsSharing(true);
        const filesToShare = preloadedFiles.length > 0
          ? preloadedFiles
          : await convertUrlsToFiles(currentTargetPhotos, property.ref);

        if (filesToShare.length > 0 && (!navigator.canShare || navigator.canShare({ files: filesToShare }))) {
          await navigator.share({
            files: filesToShare,
            title: property.title,
            text: postCaption,
          });
          setPublishedSuccess(
            `✓ ¡Carrusel de ${filesToShare.length} fotos enviado a Facebook y Descripción copiada! En Facebook mantén presionado "Pegar" para incluir la descripción.`
          );
          if (onPostPublished) onPostPublished('facebook', { date: new Date().toISOString(), propertyTitle: property.title });
          return;
        }
      } catch (err: any) {
        if (err && err.name === 'AbortError') {
          return;
        }
      } finally {
        setIsSharing(false);
      }
    }

    // CASO B: COMPUTADORAS DE ESCRITORIO (PC / Mac / Laptop) O Navegador sin Web Share de archivos
    setIsSharing(true);
    try {
      setPublishedSuccess(`⏳ Descargando ${currentTargetPhotos.length} fotos en alta resolución y abriendo Facebook...`);
      await handleDownloadPhotos();
      window.open('https://www.facebook.com/', '_blank', 'noopener,noreferrer');
      setPublishedSuccess(
        `✓ ¡${currentTargetPhotos.length} fotos descargadas y descripción copiada! En Facebook: 1) Pulsa Ctrl+V para pegar la descripción. 2) Haz clic en "Foto/video" y selecciona las fotos descargadas.`
      );
      if (onPostPublished) onPostPublished('facebook', { date: new Date().toISOString(), propertyTitle: property.title });
    } finally {
      setIsSharing(false);
    }
  };

  /**
   * Compartir Enlace con Vista Previa (Tarjeta Open Graph) en Facebook Web / App
   */
  const handlePublishFacebookLinkCard = () => {
    const now = Date.now();
    if (now - lastActionTsRef.current < 1000) return;
    lastActionTsRef.current = now;

    copyTextSync(postCaption);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 4000);

    const cleanUrl = getCleanShareUrl('facebook');
    const dual = resolvePropertyDualPrices(property, liveBacRate);
    const isRentalProp = isPropertyRentalOnly(property);
    const priceLabel = isRentalProp
      ? `$${dual.rentUsd.toLocaleString()} USD/mes`
      : `$${dual.saleUsd.toLocaleString()} USD`;
    const shortQuote = `${property.title} (Ref: ${property.ref}) • ${property.location} • ${priceLabel}`.slice(0, 350);
    const fbWebShare = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(cleanUrl)}&quote=${encodeURIComponent(shortQuote)}`;
    window.open(fbWebShare, '_blank', 'noopener,noreferrer,width=680,height=780');

    setPublishedSuccess(
      '✓ ¡Tarjeta interactiva abierta en Facebook y Descripción completa copiada! Pega la descripción en "¿Qué estás pensando?" para publicar.'
    );
    if (onPostPublished) onPostPublished('facebook', { date: new Date().toISOString(), propertyTitle: property.title });
  };

  /**
   * COMPARTIR CARRUSEL DE FOTOS + DESCRIPCIÓN EN INSTAGRAM
   */
  const handlePublishInstagram = async () => {
    const now = Date.now();
    if (isSharing || now - lastActionTsRef.current < 1000) return;
    lastActionTsRef.current = now;

    // 1. Copia síncrona inmediata al portapapeles
    copyTextSync(postCaption);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 4000);

    const isMobileDevice =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent);

    // CASO A: CELULARES Y TABLETS
    if (isMobileDevice && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        setIsSharing(true);
        const filesToShare = preloadedFiles.length > 0
          ? preloadedFiles
          : await convertUrlsToFiles(currentTargetPhotos, property.ref);

        if (filesToShare.length > 0 && (!navigator.canShare || navigator.canShare({ files: filesToShare }))) {
          await navigator.share({
            files: filesToShare,
            title: property.title,
            text: postCaption,
          });
          setPublishedSuccess(
            `✓ ¡Carrusel de ${filesToShare.length} fotos enviado a Instagram y Descripción copiada! Elige "Instagram (Feed)" y pega la descripción en el pie de foto.`
          );
          if (onPostPublished) onPostPublished('instagram', { date: new Date().toISOString(), propertyTitle: property.title });
          return;
        }
      } catch (err: any) {
        if (err && err.name === 'AbortError') {
          return;
        }
      } finally {
        setIsSharing(false);
      }
    }

    // CASO B: PC / ESCRITORIO
    setIsSharing(true);
    try {
      setPublishedSuccess(`⏳ Descargando ${currentTargetPhotos.length} fotos y abriendo Instagram...`);
      await handleDownloadPhotos();
      window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
      setPublishedSuccess(
        `✓ ¡${currentTargetPhotos.length} fotos descargadas y descripción copiada! En Instagram pulsa "+ Crear", selecciona las fotos descargadas y pega la descripción con Ctrl+V.`
      );
      if (onPostPublished) onPostPublished('instagram', { date: new Date().toISOString(), propertyTitle: property.title });
    } finally {
      setIsSharing(false);
    }
  };

  /**
   * Compartir en Facebook e Instagram a la vez vía Meta Business Suite
   */
  const handlePublishMetaBusinessSuite = async () => {
    const now = Date.now();
    if (isSharing || now - lastActionTsRef.current < 1000) return;
    lastActionTsRef.current = now;

    copyTextSync(postCaption);
    setCopiedText(true);
    setIsSharing(true);
    try {
      setPublishedSuccess('⏳ Descargando fotos y abriendo Meta Business Suite...');
      await handleDownloadPhotos();
      window.open('https://business.facebook.com/latest/composer', '_blank', 'noopener,noreferrer');
      setPublishedSuccess(
        '✓ ¡Meta Business Suite abierto, fotos descargadas y descripción copiada! Pega la descripción con Ctrl+V y sube las fotos para publicar en Facebook e Instagram simultáneamente.'
      );
    } finally {
      setIsSharing(false);
    }
  };

  /**
   * ENVÍO ÚNICO OFICIAL POR WHATSAPP (Portada OpenGraph + Link Interactivo con Telemetría):
   * Comparte exactamente 1 tarjeta limpia que redirige a la web oficial del inmueble,
   * evitando duplicados y ráfagas de fotos sueltas.
   */
  const handleSendTrackedWebCardWhatsApp = () => {
    const now = Date.now();
    if (now - lastActionTsRef.current < 1200) return;
    lastActionTsRef.current = now;

    const rawTyped = recipientPhone.trim();
    const normalizedPhone = rawTyped ? formatWhatsAppPhone(rawTyped) : '';
    if (rawTyped && (!normalizedPhone || normalizedPhone.length < 8)) {
      setDirectSendError('Ingresa un número de teléfono válido (ej: 8888-8888 o 506 7025 5586).');
      return;
    }

    setDirectSendError(null);
    setDirectSendSuccess(null);

    const matchedClient = normalizedPhone
      ? crmClients.find((c) => (c.phone || c.telefono || '').replace(/\D/g, '').slice(-8) === normalizedPhone.slice(-8))
      : undefined;
    const clientName =
      matchedClient?.nombre ||
      matchedClient?.name ||
      (normalizedPhone ? `Prospecto (${normalizedPhone})` : 'Prospecto WhatsApp');
    const activeAdv = settings.agents?.[0];
    const trackingToken = `trk_wa_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const { waUrl } = generateWhatsAppShareData(property, 'branded', normalizedPhone || undefined, {
      agencyName,
      advisorName: activeAdv?.name,
      advisorPhone: activeAdv?.phoneWhatsapp || contactPhone,
      advisorRole: activeAdv?.role,
      customDomain: settings?.customDomain,
      recipientName: matchedClient?.nombre || matchedClient?.name,
      clientId: matchedClient?.id,
      trackingToken,
    });

    if (waUrl) {
      openWhatsAppUrl(waUrl);
    }

    recordPropertyShare({
      channel: 'WHATSAPP',
      property,
      clientId: matchedClient?.id,
      clientNombre: clientName,
      clientTelefono: normalizedPhone || undefined,
      asesor: activeAdv?.name || 'Asesor Inmobiliario',
      advisorEmail: activeAdv?.email || '',
      trackingToken,
    }).catch(() => {});

    setDirectSendSuccess(
      normalizedPhone
        ? `✓ Ficha Oficial única con portada web y telemetría abierta hacia +${normalizedPhone}.`
        : '✓ Ficha Oficial única con portada web y telemetría abierta en WhatsApp para elegir destinatario.'
    );
  };

  /**
   * ENVÍO OPCIONAL DE PAQUETE CON FOTOS SUELTAS (Baileys o Web Share móvil):
   * Solo se ejecuta si el asesor pulsa explícitamente enviar fotos sueltas, sin duplicar en WhatsApp Web.
   */
  const handleDirectSendPropertyPackage = async () => {
    if (isDirectSending) return;
    const rawTyped = recipientPhone.trim();
    if (!rawTyped) {
      setDirectSendError('Por favor escribe el número de teléfono (ej: 8888-8888) o selecciona un cliente.');
      return;
    }

    const normalizedPhone = formatWhatsAppPhone(rawTyped);
    if (!normalizedPhone || normalizedPhone.length < 8) {
      setDirectSendError('Ingresa un número de teléfono válido (ej: 8888-8888 o 506 7025 5586).');
      return;
    }

    copyTextSync(postCaption);
    setDirectSendError(null);
    setDirectSendSuccess(null);

    if (waEngineStatus && !waEngineStatus.connected) {
      handleSendTrackedWebCardWhatsApp();
      return;
    }

    setIsDirectSending(true);
    setDirectSendProgress(
      photoMode === 'portada'
        ? `Enviando ficha con foto de portada a +${normalizedPhone}...`
        : `Enviando ${currentTargetPhotos.length} fotos sueltas a +${normalizedPhone}...`
    );

    try {
      const res = await fetch('/api/whatsapp/engine/send-property-package', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advisorId: settings.agents?.[0]?.id || 'agent-director',
          toPhone: normalizedPhone,
          caption: postCaption,
          imageUrls: currentTargetPhotos,
          coverOnly: photoMode === 'portada',
          propertyTitle: property.title,
          propertyRef: property.ref,
        }),
      });

      const data = await res.json();
      if (data.success && (data.deduplicated || data.photosSent > 0 || data.textSent)) {
        setDirectSendSuccess(
          data.deduplicated
            ? `✓ Este envío a +${normalizedPhone} ya fue procesado hace unos segundos (sin duplicar).`
            : `✓ ¡Enviado automáticamente por Baileys a +${normalizedPhone}! (${data.photosSent || currentTargetPhotos.length} fotos entregadas).`
        );
        setDirectSendProgress(null);
      } else {
        setWaEngineStatus({ connected: false });
        openWhatsAppChatDirect(normalizedPhone, postCaption);
        setDirectSendProgress(null);
        setDirectSendSuccess(
          `✓ Se abrió WhatsApp directamente en tu dispositivo para +${normalizedPhone} sin duplicar mensajes.`
        );
      }
    } catch {
      openWhatsAppChatDirect(normalizedPhone, postCaption);
      setDirectSendProgress(null);
      setDirectSendSuccess(
        `✓ Se abrió WhatsApp directamente en tu dispositivo para +${normalizedPhone}.`
      );
    } finally {
      setIsDirectSending(false);
    }
  };

  /**
   * Adjuntar las Fotos Sueltas + Descripción directamente en la App de WhatsApp del Celular/Tablet (Web Share API síncrono)
   */
  const handleShareLoosePhotosWhatsAppMobile = async () => {
    const now = Date.now();
    if (isSharing || now - lastActionTsRef.current < 1000) return;
    lastActionTsRef.current = now;

    copyTextSync(postCaption);
    setDirectSendError(null);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && preloadedFiles.length > 0) {
      try {
        const canShareFiles = typeof navigator.canShare === 'function' ? navigator.canShare({ files: preloadedFiles }) : true;
        if (canShareFiles) {
          setIsSharing(true);
          await navigator.share({
            files: preloadedFiles,
            title: property.title,
            text: postCaption,
          });
          setDirectSendSuccess(
            `✓ ¡${preloadedFiles.length} fotos sueltas y descripción completa cargadas en WhatsApp de tu celular!`
          );
          return;
        }
      } catch (err: any) {
        if (err && err.name === 'AbortError') return;
      } finally {
        setIsSharing(false);
      }
    }

    // Si no soporta navigator.share con archivos (ej. PC escritorio), abrir chat directo al número y descargar fotos
    setIsSharing(true);
    try {
      if (photoMode === 'carrusel') {
        await handleDownloadPhotos();
      }
      const clean = openWhatsAppChatDirect(recipientPhone, postCaption);
      setDirectSendSuccess(
        clean
          ? `✓ ¡WhatsApp abierto para +${clean} con la descripción completa!`
          : '✓ ¡WhatsApp abierto con la descripción completa y enlace interactivo!'
      );
    } finally {
      setIsSharing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-[#0D0D0D] border-t sm:border border-white/15 rounded-t-2xl sm:rounded-2xl w-full max-w-xl shadow-[0_0_80px_rgba(0,0,0,0.95)] overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-4 py-3.5 bg-[#121212] border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#1877F2] via-[#E4405F] to-[#00FF88] p-0.5 flex items-center justify-center shadow-md shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif-luxury text-sm sm:text-base font-normal text-white flex items-center gap-2 flex-wrap">
                <span className="truncate">Compartir Propiedad en Redes y WhatsApp</span>
                <span className="text-[9px] uppercase font-mono px-2 py-0.5 rounded-full bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 shrink-0">
                  Celular / Tablet / Web
                </span>
              </h3>
              <p className="text-[10px] text-white/50 font-light truncate">
                {property.ref} • {property.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer shrink-0"
            aria-label="Cerrar ventana"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto space-y-4 flex-1">
          {/* 1. SECCIÓN PRINCIPAL WHATSAPP: Enviar a Cualquier Número con Fotos Sueltas + Descripción */}
          <div className="p-3.5 bg-gradient-to-br from-emerald-950/60 via-[#0A2016] to-[#07150F] border-2 border-emerald-500/40 rounded-xl space-y-3 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#25D366]/20 border border-[#25D366]/40 flex items-center justify-center text-[#00FF88] shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>Enviar por WhatsApp a Cualquier Número</span>
                    {waEngineStatus?.connected ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-[#00FF88] border border-emerald-500/30 text-[9px] font-mono">
                        ● Envío Automático Activo {waEngineStatus.phone ? `(${waEngineStatus.phone})` : ''}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[9px] font-mono">
                        📱 Modo Directo Celular / Tablet
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-white/70 leading-snug mt-0.5">
                    Comparte la <strong className="text-[#00FF88]">Ficha Oficial única</strong> con foto de portada y enlace a tu web (captura telemetría y visitas sin duplicar mensajes), o adjunta fotos sueltas opcionalmente.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Input de Teléfono */}
              <div>
                <label className="text-[10px] text-emerald-300/90 block mb-1 font-semibold uppercase tracking-wider">
                  1. Escribir Número de Teléfono:
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    inputMode="tel"
                    placeholder="Ej: 8888-8888 o 506 7025 5586"
                    value={recipientPhone}
                    onChange={(e) => {
                      setRecipientPhone(e.target.value);
                      if (directSendError) setDirectSendError(null);
                    }}
                    className="w-full bg-black/80 border border-emerald-500/40 rounded-xl pl-9 pr-3 py-2.5 text-xs sm:text-sm text-white placeholder-white/35 outline-none focus:border-[#00FF88] font-mono"
                  />
                </div>
                {recipientPhone.trim() && (
                  <span className="text-[10px] text-[#00FF88] font-mono mt-1 block">
                    Destino WhatsApp: {formatPhoneDisplay(formatWhatsAppPhone(recipientPhone))}
                  </span>
                )}
              </div>

              {/* Selector Rápido de Clientes del CRM */}
              <div>
                <label className="text-[10px] text-white/70 block mb-1 font-semibold uppercase tracking-wider">
                  O Elegir Cliente / Colega del CRM:
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      setRecipientPhone(e.target.value);
                      if (directSendError) setDirectSendError(null);
                    }
                  }}
                  className="w-full bg-black/80 border border-white/20 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white outline-none focus:border-[#00FF88]"
                >
                  <option value="" disabled>
                    Seleccionar contacto guardado...
                  </option>
                  {crmClients.map((c) => {
                    const phone = c.phone || c.telefono || '';
                    const name = c.name || c.nombre || 'Cliente';
                    return (
                      <option key={c.id} value={phone}>
                        {name} {phone ? `(${phone})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Botones de Acción de WhatsApp */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
              {/* Botón A (Principal): Enviar Ficha Oficial única con portada web + telemetría */}
              <button
                type="button"
                onClick={handleSendTrackedWebCardWhatsApp}
                className="w-full py-3 px-3 rounded-xl bg-[#00FF88] hover:bg-[#00e67a] active:scale-[0.99] text-black font-extrabold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-950/50"
              >
                <Send className="w-4 h-4 text-black shrink-0" />
                <span className="truncate">
                  📲 Enviar Ficha Oficial (Portada Web){recipientPhone.trim() ? ` • ${formatPhoneDisplay(recipientPhone)}` : ''}
                </span>
              </button>

              {/* Botón B (Secundario opcional): Adjuntar las Fotos Sueltas en la App WhatsApp */}
              <button
                type="button"
                onClick={handleShareLoosePhotosWhatsAppMobile}
                disabled={isSharing}
                className="w-full py-3 px-3 rounded-xl bg-[#25D366]/20 hover:bg-[#25D366]/30 active:scale-[0.99] text-[#00FF88] border border-[#00FF88]/40 font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>📸 Adjuntar {currentTargetPhotos.length} Fotos Sueltas + Texto</span>
              </button>
            </div>

            {/* Envío opcional directo vía línea Baileys del servidor (solo si está conectada y el asesor lo solicita) */}
            {recipientPhone.trim() && waEngineStatus?.connected && (
              <button
                type="button"
                onClick={handleDirectSendPropertyPackage}
                disabled={isDirectSending}
                className="w-full py-2 px-3 rounded-lg bg-black/40 hover:bg-black/60 disabled:opacity-50 text-emerald-300 border border-emerald-500/25 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                {isDirectSending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>{directSendProgress || 'Despachando por Baileys...'}</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Enviar {photoMode === 'portada' ? 'solo portada' : `${currentTargetPhotos.length} fotos sueltas`} en segundo plano (Baileys)</span>
                  </>
                )}
              </button>
            )}

            {/* Mensajes de Resultado WhatsApp */}
            {directSendSuccess && (
              <div className="p-2.5 bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-xs text-emerald-200 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#00FF88] mt-0.5" />
                <span>{directSendSuccess}</span>
              </div>
            )}
            {directSendError && (
              <div className="p-2.5 bg-red-500/20 border border-red-500/40 rounded-lg text-xs text-red-200 flex items-start gap-2">
                <X className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                <span>{directSendError}</span>
              </div>
            )}
          </div>

          {/* 2. BOTONES DEDICADOS PARA FACEBOOK E INSTAGRAM EN CELULARES ANDROID Y TABLETS */}
          <div className="p-3.5 bg-[#141824] border border-blue-500/30 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Share2 className="w-4 h-4 text-[#1877F2]" />
                <span>Publicar Carrusel de Fotos + Descripción en Redes</span>
              </span>
              <span
                className={`text-[9px] uppercase tracking-wider font-mono px-2 py-0.5 rounded border transition ${
                  isPreloadingFiles
                    ? 'text-amber-300 bg-amber-400/10 border-amber-400/30'
                    : 'text-[#00FF88] bg-[#00FF88]/10 border-[#00FF88]/30'
                }`}
              >
                {isPreloadingFiles ? '⏳ Preparando JPEG...' : `✅ ${preloadedFiles.length || currentTargetPhotos.length} Fotos JPEG Listas`}
              </span>
            </div>

            <p className="text-[11px] text-white/70 leading-relaxed">
              {typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent) ? (
                <>
                  Al tocar el botón, tu celular o tablet carga las{' '}
                  <strong className="text-white">{currentTargetPhotos.length} fotos del carrusel en formato JPEG</strong> y{' '}
                  <strong className="text-[#00FF88]">copia automáticamente toda la descripción</strong> para que solo tengas que elegir{' '}
                  <strong>Facebook</strong> o <strong>Instagram</strong> y pulsar <strong>&quot;Pegar&quot;</strong>.
                </>
              ) : (
                <>
                  En tu computadora: al pulsar el botón se{' '}
                  <strong className="text-white">descargan las {currentTargetPhotos.length} fotos en alta resolución</strong> a tu carpeta de <em>Descargas</em>, se{' '}
                  <strong className="text-[#00FF88]">copia la descripción completa</strong> con formato y emojis, y se{' '}
                  <strong className="text-[#1877F2]">abre Facebook</strong> para que pegues el texto y adjuntes las fotos descargadas.
                </>
              )}
            </p>

            <div className="grid grid-cols-1 gap-2">
              {/* Botón Principal Facebook: Carrusel Completo + Descripción */}
              <button
                type="button"
                onClick={handlePublishFacebookCarousel}
                disabled={isSharing}
                className="w-full py-3 px-4 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-950/50 disabled:opacity-50"
              >
                {isSharing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white shrink-0" />
                ) : (
                  <Layers className="w-4 h-4 text-white shrink-0" />
                )}
                <span>
                  {typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent)
                    ? `📘 Compartir en Facebook: Carrusel (${currentTargetPhotos.length} Fotos) + Descripción`
                    : `📘 Publicar en Facebook: Carrusel (${currentTargetPhotos.length} Fotos) + Descripción`}
                </span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {/* Botón Instagram: Carrusel Completo + Descripción */}
                <button
                  type="button"
                  onClick={handlePublishInstagram}
                  disabled={isSharing}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#FCAF45] hover:opacity-95 active:scale-[0.99] text-white font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
                >
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span>📸 Instagram: Carrusel ({currentTargetPhotos.length} Fotos) + Texto</span>
                </button>

                {/* Botón Facebook Enlace con Tarjeta Web */}
                <button
                  type="button"
                  onClick={handlePublishFacebookLinkCard}
                  className="w-full py-2.5 px-3 rounded-xl bg-blue-950/80 hover:bg-blue-900/80 text-blue-200 border border-blue-400/30 font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0 text-blue-400" />
                  <span>🌐 Facebook: Tarjeta de Enlace Web</span>
                </button>
              </div>
            </div>

            {publishedSuccess && (
              <div className="p-3 bg-gradient-to-r from-emerald-950/80 via-[#0A2016] to-[#07150F] border border-emerald-500/40 rounded-xl text-xs text-emerald-200 space-y-2 animate-in fade-in shadow-lg">
                <div className="flex items-center gap-2 font-bold text-[#00FF88]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="leading-snug">{publishedSuccess}</span>
                </div>
                {typeof navigator !== 'undefined' && !/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent) && (
                  <div className="bg-black/60 rounded-lg p-2.5 text-[11px] space-y-1.5 text-white/90 border border-white/10 font-normal">
                    <p className="font-semibold text-emerald-300">📌 Pasos para completar la publicación en Facebook:</p>
                    <p>1️⃣ En la ventana de Facebook que se abrió, haz clic en <strong>&quot;¿Qué estás pensando?&quot;</strong> y pulsa <kbd className="px-1.5 py-0.5 rounded bg-white/20 font-mono text-[10px] text-white">Ctrl + V</kbd> para pegar la descripción.</p>
                    <p>2️⃣ Haz clic en el icono verde <strong>&quot;Foto/video&quot;</strong> y selecciona las <strong>{currentTargetPhotos.length} fotos</strong> recién descargadas en tu carpeta <em>Descargas</em>.</p>
                    <p>3️⃣ Haz clic en <strong>&quot;Publicar&quot;</strong>.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Selector de Modo de Fotos (Carrusel vs Portada) y Vista Previa */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-white/70 font-medium flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Fotos a Incluir:</span>
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPhotoMode('carrusel')}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  photoMode === 'carrusel'
                    ? 'bg-[#00FF88] text-black shadow-md'
                    : 'bg-white/5 text-white/70 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Carrusel ({ Math.min(allAvailablePhotos.length, 10) } fotos)</span>
              </button>

              <button
                type="button"
                onClick={() => setPhotoMode('portada')}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  photoMode === 'portada'
                    ? 'bg-[#D4AF37] text-black shadow-md'
                    : 'bg-white/5 text-white/70 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Solo Portada</span>
              </button>
            </div>
          </div>

          {/* Carrusel Visual y Editor de Descripción */}
          <div className="bg-black rounded-xl border border-white/15 p-3 space-y-2.5">
            {currentTargetPhotos.length > 0 && (
              <div className="relative aspect-video sm:aspect-[16/9] rounded-xl overflow-hidden bg-neutral-900 border border-white/10 group">
                <img
                  src={currentTargetPhotos[activePhotoIdx % currentTargetPhotos.length]}
                  alt="Foto de la propiedad"
                  className="w-full h-full object-cover transition duration-300"
                />

                {currentTargetPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActivePhotoIdx((prev) => (prev - 1 + currentTargetPhotos.length) % currentTargetPhotos.length)
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/75 hover:bg-black text-white flex items-center justify-center transition cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePhotoIdx((prev) => (prev + 1) % currentTargetPhotos.length)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/75 hover:bg-black text-white flex items-center justify-center transition cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                <span className="absolute bottom-2 right-2 text-[10px] bg-black/85 px-2.5 py-1 rounded-full text-white font-mono shadow-md">
                  {(activePhotoIdx % currentTargetPhotos.length) + 1} / {currentTargetPhotos.length}
                </span>

                <div className="absolute top-2 left-2 text-xs bg-black/85 border border-[#D4AF37]/40 px-2.5 py-1 rounded-lg text-[#D4AF37] font-bold shadow-md flex items-center gap-1.5 font-mono">
                  <span>${resolvePropertyDualPrices(property, liveBacRate).saleUsd.toLocaleString()} USD</span>
                  <span className="text-[10px] text-[#00FF88]">
                    (≈ ₡{resolvePropertyDualPrices(property, liveBacRate).saleCrc.toLocaleString()})
                  </span>
                </div>
              </div>
            )}

            {currentTargetPhotos.length > 1 && (
              <div className="flex flex-wrap gap-1.5 pb-1 pt-0.5">
                {currentTargetPhotos.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`relative w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                      activePhotoIdx === idx ? 'border-[#00FF88] scale-105 shadow-md' : 'border-white/10 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={url} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* Texto y Descripción Comercial (Editable y Copiado) */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-white/60 font-medium">Descripción Completa de la Propiedad:</span>
                <span className="text-[10px] text-[#00FF88] flex items-center gap-1 font-medium">
                  <Check className="w-3 h-3" />
                  <span>Lista para pegar</span>
                </span>
              </div>
              <textarea
                rows={4}
                value={postCaption}
                onChange={(e) => setPostCaption(e.target.value)}
                className="w-full bg-[#141414] border border-white/10 rounded-xl p-2.5 text-xs text-white leading-relaxed font-sans outline-none focus:border-[#D4AF37] resize-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center justify-center gap-1.5 border border-white/15 transition cursor-pointer"
                >
                  {copiedText ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#00FF88]" />
                      <span className="text-[#00FF88] font-bold">¡Descripción Copiada!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>📋 Copiar Descripción Completa</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPhotos}
                  className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center justify-center gap-1.5 border border-white/15 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#00FF88]" />
                  <span>⬇️ Descargar {currentTargetPhotos.length} Fotos a mi Galería</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Compacto */}
        <div className="p-3 sm:p-4 bg-[#121212] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePublishMetaBusinessSuite}
            className="py-2 px-3 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer border border-amber-500/30"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Meta Business Suite</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
