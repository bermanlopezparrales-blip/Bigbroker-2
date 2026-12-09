import QRCode from 'qrcode';
import { Property } from '../types';
import { isPropertyRentalOnly } from './propertyLocalization';

export type CanvasFormat = 'TIKTOK_REEL_9_16' | 'SQUARE_1_1' | 'FEED_PORTRAIT_4_5';

export interface CanvasDimensions {
  width: number;
  height: number;
}

export const FORMAT_DIMENSIONS: Record<CanvasFormat, CanvasDimensions> = {
  TIKTOK_REEL_9_16: { width: 1080, height: 1920 },
  SQUARE_1_1: { width: 1080, height: 1080 },
  FEED_PORTRAIT_4_5: { width: 1080, height: 1350 },
};

export type CarouselSlideType = 'COVER' | 'SPACES' | 'LIFESTYLE' | 'FINANCIAL' | 'CONTACT';

export interface MarketingBrandingInfo {
  agencyName: string;
  logoUrl?: string;
  advisorName: string;
  advisorPhone: string;
  advisorEmail?: string;
  websiteUrl: string;
}

export interface RenderCanvasOptions {
  format: CanvasFormat;
  slideType?: CarouselSlideType;
  customHeadline?: string;
  customSubtitle?: string;
  highlightPoints?: string[];
  selectedImageUrl?: string;
  showQrCode?: boolean;
  showFinancials?: boolean;
}

/**
 * Loads an image from URL safely into an HTMLImageElement with crossOrigin
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      // Fallback placeholder image if URL fails
      const fallback = new Image();
      fallback.crossOrigin = 'anonymous';
      fallback.onload = () => resolve(fallback);
      fallback.onerror = (e) => reject(e);
      fallback.src = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';
    };
    img.src = src;
  });
}

/**
 * Generates QR code Data URL for property public URL
 */
export async function generatePropertyQrDataUrl(url: string): Promise<string> {
  try {
    return await QRCode.toDataURL(url, {
      width: 280,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });
  } catch (err) {
    console.warn('Error generating QR code:', err);
    return '';
  }
}

/**
 * Main function: Renders a high-impact property marketing poster to an HTML5 Canvas and returns a base64 Data URL.
 */
export async function renderPropertyMarketingPoster(
  property: Property,
  branding: MarketingBrandingInfo,
  options: RenderCanvasOptions
): Promise<string> {
  const { width, height } = FORMAT_DIMENSIONS[options.format];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el contexto 2D de Canvas');

  // 1. Imagen de fondo principal
  const bgUrl = options.selectedImageUrl || property.imageUrl || (property.galleryImages && property.galleryImages[0]) || '';
  let bgImg: HTMLImageElement | null = null;
  try {
    bgImg = await loadImage(bgUrl);
  } catch (e) {
    console.warn('Fallback al renderizar fondo:', e);
  }

  if (bgImg) {
    // Dibujar imagen manteniendo proporción cover
    const hRatio = width / bgImg.width;
    const vRatio = height / bgImg.height;
    const ratio = Math.max(hRatio, vRatio);
    const centerShiftX = (width - bgImg.width * ratio) / 2;
    const centerShiftY = (height - bgImg.height * ratio) / 2;
    ctx.drawImage(bgImg, 0, 0, bgImg.width, bgImg.height, centerShiftX, centerShiftY, bgImg.width * ratio, bgImg.height * ratio);
  } else {
    // Fondo oscuro degradado si no hay imagen
    const darkGrad = ctx.createLinearGradient(0, 0, 0, height);
    darkGrad.addColorStop(0, '#0F172A');
    darkGrad.addColorStop(1, '#020617');
    ctx.fillStyle = darkGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Degradado cinematográfico oscuro superior e inferior para máxima legibilidad
  const vignette = ctx.createLinearGradient(0, 0, 0, height);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
  vignette.addColorStop(0.18, 'rgba(0, 0, 0, 0.45)');
  vignette.addColorStop(0.5, 'rgba(0, 0, 0, 0.15)');
  vignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.75)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.96)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // 3. Cabecera de Marca (Logo o Nombre de la Agencia)
  ctx.save();
  const padX = width * 0.06;
  const topY = height * 0.05;

  let logoDrawn = false;
  if (branding.logoUrl && !branding.logoUrl.startsWith('data:image/svg')) {
    try {
      const logoImg = await loadImage(branding.logoUrl);
      const maxLogoW = width * 0.35;
      const maxLogoH = height * 0.06;
      const scale = Math.min(maxLogoW / logoImg.width, maxLogoH / logoImg.height);
      const drawW = logoImg.width * scale;
      const drawH = logoImg.height * scale;
      ctx.drawImage(logoImg, padX, topY, drawW, drawH);
      logoDrawn = true;
    } catch (e) {
      // Ignorar y usar texto
    }
  }

  if (!logoDrawn) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px "Cinzel", "Playfair Display", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(branding.agencyName.toUpperCase(), padX, topY + 40);
  }

  // Badge de Referencia y Tipo de Operación en la esquina superior derecha
  const isRentalOnly = isPropertyRentalOnly(property);
  const opText = isRentalOnly ? 'EN ALQUILER' : (property.operation === 'VENTA / ALQUILER' ? 'VENTA / ALQUILER' : 'EN VENTA');
  ctx.font = 'bold 22px monospace';
  const opWidth = ctx.measureText(opText).width + 30;
  const badgeRightX = width - padX - opWidth;

  ctx.fillStyle = 'rgba(212, 175, 55, 0.9)'; // Dorado
  ctx.beginPath();
  ctx.roundRect(badgeRightX, topY + 8, opWidth, 42, 8);
  ctx.fill();

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.fillText(opText, badgeRightX + opWidth / 2, topY + 36);

  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.textAlign = 'right';
  ctx.fillText(`REF: ${property.ref}`, width - padX, topY + 75);
  ctx.restore();

  // 4. Gancho Principal (Headline llamativo)
  const isVertical = options.format === 'TIKTOK_REEL_9_16';
  const headline = options.customHeadline || (
    options.slideType === 'FINANCIAL'
      ? 'PLAN FINANCIERO Y CUOTA BANCARIA'
      : options.slideType === 'SPACES'
      ? 'ESPACIOS Y ACABADOS DE LUJO'
      : options.slideType === 'LIFESTYLE'
      ? 'TU PRÓXIMO HOGAR EN EXCLUSIVA'
      : options.slideType === 'CONTACT'
      ? 'AGENDA TU VISITA PRIVADA HOY'
      : 'EXCLUSIVIDAD Y CONFORT'
  );

  ctx.save();
  const headlineY = isVertical ? height * 0.16 : height * 0.18;

  // Sub-etiqueta superior
  ctx.fillStyle = '#D4AF37'; // Dorado
  ctx.font = 'bold 20px sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillText('★ OPORTUNIDAD INMOBILIARIA DESTACADA', padX, headlineY);

  // Titular grande
  ctx.fillStyle = '#FFFFFF';
  ctx.font = isVertical ? 'bold 54px sans-serif' : 'bold 44px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 14;
  wrapText(ctx, headline.toUpperCase(), padX, headlineY + 52, width - padX * 2, isVertical ? 62 : 52);
  ctx.restore();

  // 5. Bloque Inferior: Datos del Inmueble, Precio y Contacto (Diseño compacto y traslúcido para ver más la foto)
  ctx.save();
  const bottomBoxY = isVertical
    ? height * 0.725
    : options.format === 'FEED_PORTRAIT_4_5'
    ? height * 0.69
    : options.format === 'FEED_POST_1_1'
    ? height * 0.65
    : height * 0.61;
  const bottomBoxH = height - bottomBoxY - (height * 0.024);

  // Contenedor de cristal traslúcido ligero (permite que la imagen sea la gran protagonista)
  const boxGrad = ctx.createLinearGradient(0, bottomBoxY, 0, bottomBoxY + bottomBoxH);
  boxGrad.addColorStop(0, 'rgba(8, 12, 22, 0.40)');
  boxGrad.addColorStop(1, 'rgba(4, 7, 14, 0.54)');
  ctx.fillStyle = boxGrad;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(padX, bottomBoxY, width - padX * 2, bottomBoxH, 18);
  ctx.fill();
  ctx.stroke();

  // Activar sombra pronunciada en letras para legibilidad cristalina sobre cualquier fondo
  ctx.shadowColor = 'rgba(0, 0, 0, 1)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 2;

  // Detección inteligente de tipo de inmueble (Lote vs Casa/Apto)
  const isLand =
    property.type === 'Lote' ||
    property.type === 'Terreno' ||
    property.type === 'Finca' ||
    /lote|terreno|finca/i.test(property.title || '') ||
    ((Number(property.bedrooms) || 0) === 0 && (Number(property.bathrooms) || 0) === 0 && ((property.lotM2 || 0) > 0));

  const innerPad = isVertical ? 26 : 22;
  const contentX = padX + innerPad;
  let currentY = bottomBoxY + (isVertical ? 32 : 28);

  // Ubicación en dorado brillante con máxima legibilidad
  ctx.fillStyle = '#F59E0B'; // Ámbar dorado vívido
  ctx.font = isVertical ? 'bold 18px sans-serif' : 'bold 16px sans-serif';
  ctx.fillText(`📍 ${property.location.toUpperCase()}`, contentX, currentY);
  currentY += isVertical ? 28 : 24;

  // Ancho útil disponible (reserva espacio para el QR si está activo)
  const qrSize = isVertical ? 120 : 105;
  const titleAvailableW = width - (padX * 2) - (innerPad * 2) - (options.showQrCode ? (qrSize + 22) : 0);

  // Título del Inmueble con cálculo dinámico (máx 2 líneas)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = isVertical ? 'bold 27px sans-serif' : 'bold 23px sans-serif';
  const titleLineH = isVertical ? 34 : 29;
  currentY = wrapText(ctx, property.title, contentX, currentY, titleAvailableW, titleLineH, 2);

  // Precios en Dólares y Colones (Medición y espaciado exacto para CERO superposición)
  currentY += isVertical ? 12 : 8;
  const priceUsdFormatted = isRentalOnly ? `$${(property.rentPriceUsd || property.priceUsd).toLocaleString()} USD / mes` : `$${property.priceUsd.toLocaleString()} USD`;
  const priceCrcFormatted = property.priceCrc ? `(₡${property.priceCrc.toLocaleString()})` : '';

  const priceUsdFont = isVertical ? 'bold 38px sans-serif' : 'bold 32px sans-serif';
  const priceCrcFont = isVertical ? 'bold 22px sans-serif' : 'bold 18px sans-serif';

  // 1. Medir ancho en USD con la fuente USD exacta antes de cambiar de fuente
  ctx.font = priceUsdFont;
  const usdWidth = ctx.measureText(priceUsdFormatted).width;

  // 2. Medir ancho en CRC con la fuente CRC exacta
  ctx.font = priceCrcFont;
  const crcWidth = priceCrcFormatted ? ctx.measureText(priceCrcFormatted).width : 0;

  // 3. Evaluar si caben ambos en una sola línea o si se deben colocar en líneas separadas
  const fitsOnOneLine = priceCrcFormatted && (usdWidth + 18 + crcWidth <= titleAvailableW);

  // 4. Dibujar Precio USD en Verde Neón Esmeralda
  ctx.font = priceUsdFont;
  ctx.fillStyle = '#00FF88';
  ctx.fillText(priceUsdFormatted, contentX, currentY);

  // 5. Dibujar Precio CRC de forma limpia y nítida
  if (priceCrcFormatted) {
    ctx.font = priceCrcFont;
    ctx.fillStyle = '#FFFFFF';
    if (fitsOnOneLine) {
      ctx.fillText(priceCrcFormatted, contentX + usdWidth + 16, currentY - (isVertical ? 4 : 2));
    } else {
      currentY += isVertical ? 28 : 23;
      ctx.fillText(priceCrcFormatted, contentX, currentY);
    }
  }

  // Cuota bancaria estimada si aplica
  if (options.showFinancials !== false && !isRentalOnly) {
    currentY += isVertical ? 28 : 24;
    const loan80 = property.priceUsd * 0.8;
    const approxMonthly = Math.round(loan80 * 0.0075);
    ctx.fillStyle = '#FDE047'; // Amarillo dorado brillante de alta visibilidad
    ctx.font = isVertical ? 'bold 19px sans-serif' : 'bold 16px sans-serif';
    ctx.fillText(`🏦 Cuota bancaria est: ~$${approxMonthly.toLocaleString()} USD/mes (20% prima)`, contentX, currentY);
  }

  // Especificaciones inteligentes: Lotes muestran m² / Hectáreas (sin habitaciones falsas)
  const specs: string[] = [];
  if (isLand) {
    const lotM2 = property.lotM2 || 0;
    if (lotM2 >= 10000) {
      const ha = (lotM2 / 10000).toFixed(2);
      specs.push(`🌱 ${ha} Ha (${lotM2.toLocaleString()} m²)`);
    } else if (lotM2 > 0) {
      specs.push(`🌱 ${lotM2.toLocaleString()} m² Terreno`);
    } else {
      specs.push(`🌱 Terreno / Lote`);
    }
    if (property.constructionM2 && property.constructionM2 > 0) {
      specs.push(`📐 ${property.constructionM2} m² Const.`);
    }
    specs.push(`⛰️ Vistas & Naturaleza`);
  } else {
    // Residencial
    const beds = Number(property.bedrooms);
    const baths = Number(property.bathrooms);
    if (!isNaN(beds) && beds > 0) specs.push(`🛏️ ${beds} Habs`);
    if (!isNaN(baths) && baths > 0) specs.push(`🚿 ${baths} Baños`);
    if (property.constructionM2 && property.constructionM2 > 0) specs.push(`📐 ${property.constructionM2} m² Const.`);
    if (property.lotM2 && property.lotM2 > 0) specs.push(`🌱 ${property.lotM2} m² Lote`);
    if (property.parking && Number(property.parking) > 0) specs.push(`🚗 ${property.parking} Pq.`);
  }

  if (specs.length > 0) {
    currentY += isVertical ? 27 : 23;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = isVertical ? 'bold 19px sans-serif' : 'bold 16px sans-serif';
    ctx.fillText(specs.join('   •   '), contentX, currentY);
  }

  // 6. Asesor de Contacto y Código QR en la parte inferior de la caja
  const footerY = bottomBoxY + bottomBoxH - (isVertical ? 24 : 18);

  // Contacto Asesor a la izquierda
  ctx.fillStyle = '#FBBF24';
  ctx.font = isVertical ? 'bold 19px sans-serif' : 'bold 16px sans-serif';
  ctx.fillText(`👤 Asesor: ${branding.advisorName}`, contentX, footerY - (isVertical ? 22 : 18));

  ctx.fillStyle = '#FFFFFF';
  ctx.font = isVertical ? 'bold 19px sans-serif' : 'bold 16px sans-serif';
  ctx.fillText(`📞 WhatsApp: ${branding.advisorPhone}`, contentX, footerY + 2);

  // 7. Código QR interactivo a la derecha
  if (options.showQrCode !== false) {
    try {
      const propWebUrl = `${branding.websiteUrl.replace(/\/$/, '')}/propiedad/${property.ref || property.id}`;
      const qrDataUrl = await generatePropertyQrDataUrl(propWebUrl);
      if (qrDataUrl) {
        const qrImg = await loadImage(qrDataUrl);
        const qrX = width - padX - innerPad - qrSize;
        const qrY = bottomBoxY + bottomBoxH - qrSize - (isVertical ? 18 : 14);

        // Fondo blanco redondeado para el QR
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(qrX - 6, qrY - 20, qrSize + 12, qrSize + 26, 8);
        ctx.fill();

        // Dibujar QR
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

        // Texto "ESCANEA AQUÍ"
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ESCANEÁ EL QR', qrX + qrSize / 2, qrY - 6);
        ctx.textAlign = 'left';
      }
    } catch (qrErr) {
      console.warn('Error dibujando QR en Canvas:', qrErr);
    }
  }

  ctx.restore();

  // Exportar como imagen JPEG de alta fidelidad
  return canvas.toDataURL('image/jpeg', 0.94);
}

/**
 * Utility: Wraps multiline text cleanly on canvas and returns the ending Y position
 */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number = 3
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;
  let linesDrawn = 1;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    const testWidth = metrics.width;
    if (testWidth > maxWidth && n > 0) {
      if (linesDrawn >= maxLines) {
        ctx.fillText(line.trim() + '...', x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line.trim(), x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
      linesDrawn++;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
  return currentY + lineHeight;
}

/**
 * Generates all 5 slides of a carousel package for a property with support for custom assigned images
 */
export async function generateFullCarouselPackage(
  property: Property,
  branding: MarketingBrandingInfo,
  format: CanvasFormat = 'FEED_PORTRAIT_4_5',
  customSlideImages?: (string | undefined)[]
): Promise<{ slideNumber: number; title: string; dataUrl: string }[]> {
  const photos = [
    property.imageUrl,
    ...(property.galleryImages || []),
  ].filter(Boolean);

  const isLand =
    property.type === 'Lote' ||
    property.type === 'Terreno' ||
    property.type === 'Finca' ||
    /lote|terreno|finca/i.test(property.title || '') ||
    ((Number(property.bedrooms) || 0) === 0 && (Number(property.bathrooms) || 0) === 0 && ((property.lotM2 || 0) > 0));

  const slidesConfig: { type: CarouselSlideType; headline: string; defaultPhotoIdx: number }[] = isLand
    ? [
        { type: 'COVER', headline: `${property.title}`, defaultPhotoIdx: 0 },
        { type: 'SPACES', headline: 'VISTAS Y ENTORNO PRIVILEGIADO', defaultPhotoIdx: Math.min(1, photos.length - 1) },
        { type: 'LIFESTYLE', headline: 'TOPOGRAFÍA Y ÁREA DE TERRENO', defaultPhotoIdx: Math.min(2, photos.length - 1) },
        { type: 'FINANCIAL', headline: 'VALOR POR M² Y PLUSVALÍA', defaultPhotoIdx: Math.min(3, photos.length - 1) },
        { type: 'CONTACT', headline: 'CONTACTE AL ASESOR DIRECTO', defaultPhotoIdx: 0 },
      ]
    : [
        { type: 'COVER', headline: `${property.title}`, defaultPhotoIdx: 0 },
        { type: 'SPACES', headline: 'ESPACIOS AMPLIOS Y CONFORT', defaultPhotoIdx: Math.min(1, photos.length - 1) },
        { type: 'LIFESTYLE', headline: 'UBICACIÓN PRIVILEGIADA Y ENTORNO', defaultPhotoIdx: Math.min(2, photos.length - 1) },
        { type: 'FINANCIAL', headline: 'CONDICIONES BANCARIAS Y PRECIO', defaultPhotoIdx: Math.min(3, photos.length - 1) },
        { type: 'CONTACT', headline: 'COORDINE SU VISITA CON NUESTRO ASESOR', defaultPhotoIdx: 0 },
      ];

  const results: { slideNumber: number; title: string; dataUrl: string }[] = [];

  for (let i = 0; i < slidesConfig.length; i++) {
    const cfg = slidesConfig[i];
    const userChosenPhoto = customSlideImages?.[i];
    const chosenPhoto = userChosenPhoto || photos[cfg.defaultPhotoIdx] || photos[0];

    const dataUrl = await renderPropertyMarketingPoster(property, branding, {
      format,
      slideType: cfg.type,
      customHeadline: cfg.headline,
      selectedImageUrl: chosenPhoto,
      showQrCode: true,
      showFinancials: true,
    });
    results.push({
      slideNumber: i + 1,
      title: cfg.headline,
      dataUrl,
    });
  }

  return results;
}
