import { Property } from '../types';
import { isPropertyRentalOnly } from '../utils/propertyLocalization';

export type MarketingAudienceProfile = 'GENERAL' | 'INVERSIONISTA' | 'FAMILIA' | 'PRIMERA_VIVIENDA' | 'LUJO';
export type MarketingCreativeAngle = 'CURIOSIDAD' | 'POV' | 'TOUR' | 'STORYTELLING';

export interface TikTokReelScene {
  secondRange: string;
  visualAction: string;
  voiceoverText: string;
  onScreenText: string;
}

export interface PropertyMarketingKit {
  propertyId: string;
  propertyRef: string;
  generatedAt: string;
  audienceProfile: MarketingAudienceProfile;
  creativeAngle?: MarketingCreativeAngle;
  
  // TikTok & Reels (¡CON RESTRICCIÓN ESTRICTA DE PRECIO: NO MENCIONAR PRECIO!)
  tiktok: {
    hook3s: string;
    teleprompterFullScript: string;
    scenes: TikTokReelScene[];
    caption: string;
    hashtags: string[];
    suggestedAudioStyle: string;
  };

  // Instagram
  instagram: {
    headline: string;
    carouselCaptions: string[];
    caption: string;
    ctaWord: string; // ej: "CASA", "LOTE" o "INFO"
    hashtags: string[];
  };

  // Facebook & Marketplace
  facebook: {
    title: string;
    financialPitch: string;
    fullDescription: string;
    featuresBullets: string[];
    contactClosing: string;
  };

  // YouTube Shorts
  youtubeShorts: {
    seoTitle: string;
    fastPacedVoiceover: string;
    videoDescription: string;
    tags: string[];
  };
}

/**
 * Intelligent client-side AI generator that creates high-converting real estate scripts.
 * - STRICT RULE: TikTok NEVER mentions prices or currency amounts (drives comments & bio clicks).
 * - LOTES/TERRENOS: Never mentions bedrooms/bathrooms; focuses on land, views, soil & lifestyle.
 */
export function buildClientSideMarketingKit(
  property: Property,
  agencyName: string = 'Agencia Inmobiliaria',
  advisorName: string = 'Director Inmobiliario',
  advisorPhone: string = '+506 8888-8888',
  profile: MarketingAudienceProfile = 'GENERAL',
  creativeAngle: MarketingCreativeAngle = 'CURIOSIDAD'
): PropertyMarketingKit {
  const isRental = isPropertyRentalOnly(property);
  const priceUsdFormatted = `$${property.priceUsd.toLocaleString()} USD`;
  const priceCrcFormatted = property.priceCrc ? `₡${property.priceCrc.toLocaleString()}` : '';
  const loan80 = property.priceUsd * 0.8;
  const downPayment20 = property.priceUsd * 0.2;
  const approxMonthly = Math.round(loan80 * 0.0075);
  const locationClean = property.location || 'Costa Rica';
  const zone = locationClean.split(',')[0].trim();

  // Detección estricta de Lote / Terreno
  const isLand =
    property.type === 'Lote' ||
    property.type === 'Terreno' ||
    property.type === 'Finca' ||
    /lote|terreno|finca/i.test(property.title || '') ||
    ((Number(property.bedrooms) || 0) === 0 && (Number(property.bathrooms) || 0) === 0 && ((property.lotM2 || 0) > 0));

  const lotM2 = property.lotM2 || 0;
  const lotAreaText = lotM2 >= 10000
    ? `${(lotM2 / 10000).toFixed(2)} Hectáreas (${lotM2.toLocaleString()} m²)`
    : `${lotM2.toLocaleString()} m²`;

  // ============================================================================
  // TIKTOK & REELS: CERO PRECIO (Solo cualidades, estilo de vida y por qué vivir ahí)
  // ============================================================================
  let hook = '';
  let audioVibe = 'Música electrónica chill / Lo-Fi elegante de fondo';

  if (isLand) {
    if (creativeAngle === 'CURIOSIDAD') {
      hook = `¿Buscando escapar del ruido? Encontré el terreno con las vistas más impresionantes en ${zone}.`;
      audioVibe = 'Sonidos acústicos de naturaleza / Lo-fi instrumental suave';
    } else if (creativeAngle === 'POV') {
      hook = `POV: Compraste este terreno en ${zone} y estás a punto de construir la casa de tus sueños.`;
      audioVibe = 'Música de piano cinemático / Synthwave sutil';
    } else if (creativeAngle === 'TOUR') {
      hook = `3 razones por las que este lote en ${zone} es la mejor oportunidad de tierra en la zona.`;
      audioVibe = 'Beat moderno de negocios / Chillhop enérgico';
    } else {
      hook = `Paz absoluta, aire puro y una ubicación estratégica: bienvenidos a este paraíso en ${zone}.`;
      audioVibe = 'Uplifting acústico cálido';
    }
  } else {
    // Casas / Apartamentos
    if (creativeAngle === 'CURIOSIDAD') {
      hook = `¿Sabías por qué cada vez más personas deciden mudarse a ${zone}? Mira esta propiedad.`;
      audioVibe = 'Lo-Fi elegante con beat moderno';
    } else if (creativeAngle === 'POV') {
      hook = `POV: Te despiertas en esta casa con luz natural, jardín privado y la paz de ${zone}.`;
      audioVibe = 'Deep House suave y sofisticado';
    } else if (creativeAngle === 'TOUR') {
      hook = `3 espacios de esta propiedad en ${zone} que te van a enamorar al instante.`;
      audioVibe = 'Pop optimista en tendencia';
    } else {
      hook = `Lujo, privacidad y acabados de revista: tu próximo hogar en ${zone} te espera.`;
      audioVibe = 'Piano contemporáneo con cuerdas';
    }
  }

  // Escenas de TikTok 100% SIN MENCIONAR PRECIO
  const scenes: TikTokReelScene[] = isLand
    ? [
        {
          secondRange: '0 - 3s',
          visualAction: 'Toma panorámica del paisaje, montañas o árboles del terreno',
          voiceoverText: hook,
          onScreenText: `📍 ${zone.toUpperCase()} • VISTAS ESPECTACULARES`,
        },
        {
          secondRange: '4 - 15s',
          visualAction: 'Recorrido aéreo o tomas caminando por la topografía y vegetación',
          voiceoverText: `Son ${lotAreaText} de terreno con una topografía sumamente aprovechable. Cuenta con acceso a todos los servicios y un entorno de naturaleza y privacidad absoluta.`,
          onScreenText: `🌱 ${lotAreaText} • 🛣️ Acceso y Servicios Listos`,
        },
        {
          secondRange: '16 - 28s',
          visualAction: 'Tomas del atardecer, vistas panorámicas y entorno del cantón',
          voiceoverText: `Vivir en ${zone} te ofrece aire puro, seguridad y una calidad de vida incomparable, a solo minutos de las principales rutas y centros comerciales.`,
          onScreenText: `🌿 Calidad de Vida • 🔒 Seguridad y Privacidad`,
        },
        {
          secondRange: '29 - 35s',
          visualAction: 'Asesor en cámara o tarjeta con código QR',
          voiceoverText: `¿Querés conocer la ubicación exacta y fotos completas? Comentá la palabra INFO y te envío la ficha técnica directo al WhatsApp.`,
          onScreenText: `📲 Comenta "INFO" para fotos y ficha`,
        },
      ]
    : [
        {
          secondRange: '0 - 3s',
          visualAction: 'Corte rápido a la fachada o espacio más impactante del inmueble',
          voiceoverText: hook,
          onScreenText: `📍 ${zone.toUpperCase()} • EXCLUSIVIDAD`,
        },
        {
          secondRange: '4 - 15s',
          visualAction: 'Paseo fluido por sala, cocina integrada y terraza iluminada',
          voiceoverText: `Diseñada con concepto abierto, techos altos y acabados de primera calidad en cada rincón. Sus espacios sociales están pensados para disfrutar al máximo con familia y amigos.`,
          onScreenText: `✨ Acabados de Primera • Iluminación Natural`,
        },
        {
          secondRange: '16 - 28s',
          visualAction: 'Tomas de la habitación principal, jardín privado o amenidades',
          voiceoverText: `${zone} es una de las zonas de mayor plusvalía y demanda de Costa Rica, con colegios de prestigio, restaurantes y un ambiente seguro y familiar.`,
          onScreenText: `📍 ${zone} • Alta Plusvalía y Tranquilidad`,
        },
        {
          secondRange: '29 - 35s',
          visualAction: 'Asesor mirando a cámara invitando a coordinar visita',
          voiceoverText: `Si querés conocer todos los detalles y agendar una visita guiada, comentá la palabra INFO o escribime al link de mi perfil.`,
          onScreenText: `📲 Comenta "INFO" para coordinar visita`,
        },
      ];

  const teleprompter = scenes.map((s) => `[${s.secondRange}] ${s.voiceoverText}`).join('\n\n');

  const hashtagsCostaRica = [
    '#BienesRaicesCostaRica',
    isLand ? '#LotesCostaRica' : '#CasasCostaRica',
    `#Propiedades${zone.replace(/\s+/g, '')}`,
    '#RealEstateCostaRica',
    '#CostaRicaLiving',
    isLand ? '#TerrenosEnVentaCR' : '#VentaDeCasasCR',
    '#InmueblesCR',
  ];

  // ============================================================================
  // INSTAGRAM (Copies para carrusel adaptados a Lotes o Casas)
  // ============================================================================
  const instagramCarouselCaptions = isLand
    ? [
        `Lámina 1: ${property.title} | ${zone}`,
        `Lámina 2: ${lotAreaText} de terreno listo para desarrollar`,
        `Lámina 3: Topografía privilegiada, vistas despejadas y servicios`,
        `Lámina 4: Inversión en tierra con alta plusvalía: ${priceUsdFormatted}`,
        `Lámina 5: Escaneá el QR o contactá al asesor ${advisorName} al ${advisorPhone}`,
      ]
    : [
        `Lámina 1: ${property.title} | ${priceUsdFormatted}`,
        `Lámina 2: Habitaciones con luz natural, privacidad y confort`,
        `Lámina 3: Cocina integrada y áreas sociales abiertas`,
        isRental ? `Lámina 4: Canon mensual: ${priceUsdFormatted} (Depósito y mantenimiento incluido)` : `Lámina 4: Inversión: ${priceUsdFormatted} (Financiamiento bancario disponible)`,
        `Lámina 5: Agenda tu visita privada con ${advisorName} al ${advisorPhone}`,
      ];

  // ============================================================================
  // FACEBOOK & MARKETPLACE
  // ============================================================================
  const fbFeatures = isLand
    ? [
        `✓ Área total: ${lotAreaText}`,
        `✓ Ubicación privilegiada: ${locationClean}`,
        `✓ Vistas panorámicas y entorno natural privado`,
        `✓ Acceso a servicios públicos listos para construir`,
        `✓ Gran potencial de plusvalía y desarrollo de quinta o casa`,
      ]
    : [
        `✓ Ubicación estratégica en ${locationClean}`,
        `✓ Distribución amplia con excelente iluminación natural`,
        `✓ Acabados de primera calidad y áreas sociales integradas`,
        `✓ Seguridad, privacidad y ambiente familiar`,
      ];

  const fbFinancialPitch = isRental
    ? `Canon de arrendamiento mensual: ${priceUsdFormatted}. Contrato formal con depósito de garantía y cuota de mantenimiento incluida.`
    : `Precio de lista: ${priceUsdFormatted} ${priceCrcFormatted ? `(aprox. ${priceCrcFormatted})` : ''}.\nCon un 20% de prima estimada (~$${downPayment20.toLocaleString()} USD), la cuota bancaria mensual ronda los ~$${approxMonthly.toLocaleString()} USD a 30 años plazo en entidades financieras de Costa Rica.`;

  return {
    propertyId: property.id,
    propertyRef: property.ref,
    generatedAt: new Date().toISOString(),
    audienceProfile: profile,
    creativeAngle,

    tiktok: {
      hook3s: hook,
      teleprompterFullScript: teleprompter,
      scenes,
      caption: `${hook}\n\n📍 ${locationClean}\n${isLand ? `🌱 ${lotAreaText}` : `📐 ${property.constructionM2 || 0} m² Const.`}\n🌿 Vive donde siempre soñaste en Costa Rica.\n\n💬 Comenta "INFO" o escribe por WhatsApp para recibir la ficha técnica interactiva y fotos completas.\n\n${hashtagsCostaRica.join(' ')}`,
      hashtags: hashtagsCostaRica,
      suggestedAudioStyle: audioVibe,
    },

    instagram: {
      headline: `${property.title} • ${zone}`,
      carouselCaptions: instagramCarouselCaptions,
      caption: `${hook}\n\nUbicada en una de las mejores zonas de ${zone}, esta propiedad destaca por sus cualidades excepcionales y entorno privilegiado.\n\n${fbFeatures.join('\n')}\n\n💰 Inversión: ${priceUsdFormatted}\n\n📲 Para coordinar una visita guiada o recibir el dossier PDF, comenta "${isLand ? 'LOTE' : 'CASA'}" o escribe directamente al WhatsApp ${advisorPhone}.\n\n${hashtagsCostaRica.join(' ')}`,
      ctaWord: isLand ? 'LOTE' : 'CASA',
      hashtags: hashtagsCostaRica,
    },

    facebook: {
      title: isLand
        ? `Hermoso Terreno de ${lotAreaText} en ${zone} - Oportunidad Inmobiliaria`
        : `Excelente Oportunidad en ${zone} - ${property.title}`,
      financialPitch: fbFinancialPitch,
      fullDescription: `¿Buscando la propiedad ideal en ${locationClean}? Presentamos esta magnífica captación:\n\n${property.description || 'Propiedad en excelentes condiciones con ubicación de alta plusvalía.'}\n\n${fbFeatures.join('\n')}\n\n${fbFinancialPitch}\n\nPara consultas formales o coordinar visita:`,
      featuresBullets: fbFeatures,
      contactClosing: `👤 Asesor Asignado: ${advisorName}\n🏢 ${agencyName}\n📞 WhatsApp Directo: ${advisorPhone}\n🌐 Ficha interactiva con fotos en alta resolución disponible.`,
    },

    youtubeShorts: {
      seoTitle: isLand
        ? `Terreno en Venta en ${zone} Costa Rica | ${lotAreaText} 🌱`
        : `Casa en Venta en ${zone} Costa Rica | Recorrido Exclusivo ✨`,
      fastPacedVoiceover: scenes.map((s) => s.voiceoverText).join(' '),
      videoDescription: `Recorrido guiado de la propiedad ${property.ref} en ${locationClean}.\n\nPara información de precio, financiamiento bancario y citas presenciales contacta a ${advisorName} al ${advisorPhone}.\n\n#CostaRica #RealEstate #Shorts`,
      tags: ['short', 'realestate', 'costarica', zone.toLowerCase(), isLand ? 'lote' : 'casa'],
    },
  };
}

/**
 * Fetches AI-generated marketing kit from Gemini backend or falls back seamlessly to client engine.
 */
export async function generatePropertyMarketingKit(
  property: Property,
  branding: { agencyName: string; advisorName: string; advisorPhone: string },
  profile: MarketingAudienceProfile = 'GENERAL',
  creativeAngle: MarketingCreativeAngle = 'CURIOSIDAD'
): Promise<PropertyMarketingKit> {
  try {
    const res = await fetch('/api/gemini/marketing-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        property,
        branding,
        profile,
        creativeAngle,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.marketingKit) {
        return data.marketingKit;
      }
    }
  } catch (err) {
    console.warn('[MarketingAIService] Fallback local a motor inteligente:', err);
  }

  // Fallback garantizado de alta conversión
  return buildClientSideMarketingKit(
    property,
    branding.agencyName,
    branding.advisorName,
    branding.advisorPhone,
    profile,
    creativeAngle
  );
}
