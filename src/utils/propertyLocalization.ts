import React, { useState, useEffect } from 'react';
import { Property } from '../types';
import { Language } from '../context/LanguageContext';
import { autoTranslateToEnglishSync } from '../services/brandAutoTranslationService';

export interface LocalizedPropertyInfo {
  title: string;
  description: string;
  category: string;
  operation: string;
  specsLabel3: string;
  specsValue3?: string;
  features: string[];
  ref?: string;
  location?: string;
  specialBadge?: string;
}

const CATEGORY_MAP: Record<string, { es: string; en: string }> = {
  'Casa': { es: 'Casa', en: 'House' },
  'Casas': { es: 'Casas', en: 'Houses' },
  'Casas de lujo': { es: 'Casa de Lujo', en: 'Luxury Residence' },
  'Apartamento': { es: 'Apartamento', en: 'Condo / Apartment' },
  'Apartamentos': { es: 'Apartamentos', en: 'Condos & Apartments' },
  'Penthouse': { es: 'Penthouse', en: 'Penthouse' },
  'Lote': { es: 'Lote / Terreno', en: 'Lot & Land' },
  'Lotes': { es: 'Lotes / Terrenos', en: 'Lots & Land' },
  'Lote residencial': { es: 'Lote Residencial', en: 'Residential Lot' },
  'Lote en condominio': { es: 'Lote en Condominio', en: 'Gated Community Lot' },
  'Lote rural': { es: 'Lote Rural / Finca', en: 'Country Lot / Farm' },
  'Lote de playa': { es: 'Lote de Playa', en: 'Beach Lot' },
  'Lotes Rurales': { es: 'Lotes Rurales / Fincas', en: 'Rural Lots & Land' },
  'Lotes Costeros': { es: 'Lotes Costeros / Playa', en: 'Coastal / Beach Lots' },
  'Lotes Comerciales': { es: 'Lotes Comerciales', en: 'Commercial Lots' },
  'Lotes Industriales': { es: 'Lotes Industriales', en: 'Industrial Lots' },
  'Lotes Residenciales': { es: 'Lotes Residenciales', en: 'Residential Lots' },
  'Edificio comercial': { es: 'Edificio Comercial', en: 'Commercial Building' },
  'Bodega': { es: 'Bodega', en: 'Warehouse' },
  'Bodegas industriales': { es: 'Bodega Industrial', en: 'Industrial Warehouse' },
  'Villa': { es: 'Villa Exclusiva', en: 'Exclusive Villa' },
  'Finca': { es: 'Finca / Quinta', en: 'Estate / Ranch' },
  'Terreno': { es: 'Terreno', en: 'Land Parcel' },
};

const OPERATION_MAP: Record<string, { es: string; en: string }> = {
  'VENTA': { es: 'Venta', en: 'For Sale' },
  'ALQUILER': { es: 'Alquiler', en: 'For Rent' },
  'VENTA / ALQUILER': { es: 'Venta / Alquiler', en: 'Sale / Rent' },
  'LOTE / INVERSIÓN': { es: 'Lote / Inversión', en: 'Land / Investment' },
  'EXCLUSIVA': { es: 'Exclusiva', en: 'Exclusive Listing' },
  'PREVENTA': { es: 'Preventa', en: 'Pre-Construction' },
};

const COMMON_FEATURE_TRANSLATIONS: Record<string, string> = {
  'Piscina privada': 'Private Swimming Pool',
  'Piscina temperada': 'Heated Pool',
  'Piscina climatizada': 'Climate-Controlled Pool',
  'Piscina infinity': 'Infinity Edge Pool',
  'Piscina olímpica': 'Lap Pool',
  'Piscina': 'Swimming Pool',
  'Jacuzzi': 'Heated Jacuzzi / Hot Tub',
  'Seguridad 24/7': '24/7 Security & Concierge',
  'Seguridad privada': 'Private Security',
  'Acceso controlado': 'Controlled Access Gate',
  'Casa club': 'Clubhouse & Lounge',
  'Gimnasio': 'Gym & Fitness Center',
  'Gimnasio equipado': 'Fully Equipped Gym',
  'Área de BBQ': 'BBQ & Outdoor Dining Area',
  'Rancho BBQ': 'BBQ Gazebo & Grill Area',
  'Rancho de fiestas': 'Social Clubhouse Gazebo',
  'Jardín privado': 'Private Garden',
  'Jardín amplio': 'Spacious Landscaped Garden',
  'Terraza techada': 'Covered Terrace',
  'Terraza panorámica': 'Panoramic Terrace',
  'Terraza': 'Terrace / Deck',
  'Deck de madera': 'Teak Sun Deck',
  'Vista panorámica': 'Panoramic Views',
  'Vista al valle': 'Central Valley Views',
  'Vista a la montaña': 'Mountain Views',
  'Vista a las montañas': 'Mountain Views',
  'Vista al mar': 'Ocean Views',
  'Vista al bosque': 'Nature & Forest Views',
  'Vista al golf': 'Golf Course Views',
  'Cuarto de servicio con baño': 'Maid’s Quarters with Private Bath',
  'Cuarto de servicio': 'Maid’s Quarters',
  'Cuarto de pilas': 'Laundry Room',
  'Oficina': 'Dedicated Home Office',
  'Área de teletrabajo': 'Remote Work Office Area',
  'Área de coworking': 'Coworking Lounge',
  'Parqueo de visitas': 'Visitor Parking',
  'Parqueo techado': 'Covered Parking',
  'Cochera techada': 'Covered Garage',
  'Cochera para 2 vehículos': '2-Car Covered Garage',
  'Cochera para 4 vehículos': '4-Car Garage',
  'Bodega': 'Storage Room',
  'Aire acondicionado': 'Central Air Conditioning',
  'A/C split': 'Split Inverter A/C Units',
  'Cisterna de agua': 'Backup Water Reservoir',
  'Tanque de captación': 'Water Storage Tank',
  'Planta eléctrica': 'Backup Power Generator',
  'Uso de suelo mixto': 'Mixed-Use Zoning',
  'Uso de suelo residencial': 'Residential Zoning',
  'Uso de suelo comercial': 'Commercial Zoning',
  'Frente a calle principal': 'Main Road Frontage',
  'Frente a calle pública': 'Public Road Frontage',
  'Acabados de lujo': 'Luxury High-End Finishes',
  'Acabados en cuarzo': 'Quartz Countertops',
  'Acabados en granito': 'Granite Countertops',
  'Pisos de porcelanato': 'Porcelain Tile Flooring',
  'Pisos de madera': 'Hardwood Flooring',
  'Walk-in closet': 'Walk-in Closet',
  'Doble altura': 'Double-Height Ceilings',
  'Cancha de tenis': 'Tennis Court',
  'Cancha de pádel': 'Padel Court',
  'Cancha multiuso': 'Multi-Sport Court',
  'Cancha de fútbol 5': 'Turf Soccer Field',
  'Playground infantil': 'Children’s Playground',
  'Parque infantil': 'Kids Park & Playground',
  'Parque de mascotas': 'Pet Park / Dog Run',
  'Pet friendly': 'Pet Friendly Community',
  'Senderos para caminar': 'Walking & Jogging Trails',
  'Fibra óptica': 'High-Speed Fiber Optic Internet',
  'Tapia perimetral': 'Perimeter Security Wall',
  'Cerca electrificada': 'Electrified Security Fence',
  'Cámaras de seguridad': 'CCTV Surveillance System',
  'Calentador solar': 'Solar Water Heater',
  'Paneles solares': 'Solar Panels',
  'Riego automático': 'Automated Irrigation System',
  'Plano visado': 'Certified Cadastral Survey',
  'Disponibilidad de agua': 'Potable Water Letter Confirmed',
  'Disponibilidad eléctrica': 'Electrical Grid Connection Ready',
  'Excelente ubicación': 'Prime Strategic Location',
  'Alta plusvalía': 'High Capital Appreciation',
  'Fácil acceso': 'Easy Highway Access',
  'Cerca de colegios': 'Close to Top Schools',
  'Cerca de centros comerciales': 'Near Major Shopping Centers',
  'Área de juegos': 'Games & Recreation Room',
  'Sala de cine': 'Private Cinema / Media Room',
  'Ascensor': 'Elevator Access',
  'Amueblado': 'Fully Furnished',
  'Semi-amueblado': 'Semi-Furnished',
  'Línea blanca incluida': 'Kitchen Appliances Included',
};

// ============================================================================
// NEURAL TRANSLATION CACHE & LIVE REACTIVE ENGINE (ZERO SPANGLISH GUARANTEE)
// ============================================================================
const NEURAL_CACHE_STORAGE_KEY = 'bbr_neural_prop_translations_v2';
const NEURAL_MEMORY_CACHE = new Map<string, string>();
const PENDING_NEURAL_KEYS = new Set<string>();
let storageLoaded = false;
let notifyTimer: ReturnType<typeof setTimeout> | null = null;

function ensureNeuralStorageLoaded() {
  if (storageLoaded || typeof window === 'undefined') return;
  storageLoaded = true;
  try {
    const raw = localStorage.getItem(NEURAL_CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) {
            NEURAL_MEMORY_CACHE.set(k, v);
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }
}

function saveToNeuralCache(sourceEs: string, translatedEn: string) {
  if (!sourceEs || !translatedEn) return;
  const key = sourceEs.trim();
  NEURAL_MEMORY_CACHE.set(key, translatedEn);
  if (typeof window !== 'undefined') {
    try {
      const obj: Record<string, string> = {};
      // Keep last 400 translations in localStorage
      const entries = Array.from(NEURAL_MEMORY_CACHE.entries()).slice(-400);
      for (const [k, v] of entries) {
        obj[k] = v;
      }
      localStorage.setItem(NEURAL_CACHE_STORAGE_KEY, JSON.stringify(obj));
    } catch {
      // ignore quota errors
    }
    if (notifyTimer) clearTimeout(notifyTimer);
    notifyTimer = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('bbr-translation-updated'));
    }, 60);
  }
}

/**
 * Pre-processes Costa Rican real estate idioms before neural translation
 * so terms like "Quinta", "Cuarto de pilas", "Línea blanca", "Primera planta"
 * are translated with 100% luxury real estate accuracy.
 */
export function preprocessCostaRicaRealEstateEs(text: string): string {
  if (!text) return '';
  return text
    .replace(/[¡¿]/g, '')
    .replace(/\bquintas\b/gi, 'country estates')
    .replace(/\bquinta\b/gi, 'country estate')
    .replace(/\bcuarto de pilas\b/gi, 'laundry room')
    .replace(/\b[aá]rea de pilas\b/gi, 'laundry area')
    .replace(/\bl[ií]nea blanca\b/gi, 'kitchen appliances')
    .replace(/\bcasa de una planta\b/gi, 'single-story house')
    .replace(/\bcasa de dos plantas\b/gi, 'two-story house')
    .replace(/\bde una planta\b/gi, 'single-story')
    .replace(/\bde dos plantas\b/gi, 'two-story')
    .replace(/\bprimera planta\b/gi, 'first floor')
    .replace(/\bsegunda planta\b/gi, 'second floor')
    .replace(/\bplanta baja\b/gi, 'ground floor')
    .replace(/\bplanta alta\b/gi, 'upper floor')
    .replace(/\bprevistas? para\b/gi, 'pre-installation for')
    .replace(/\bcuota condominal\b/gi, 'HOA fee')
    .replace(/\bcuota de mantenimiento\b/gi, 'HOA maintenance fee')
    .replace(/\bplano catastrado\b/gi, 'registered survey map')
    .replace(/\bplano visado\b/gi, 'endorsed survey map')
    .replace(/\btapia perimetral\b/gi, 'perimeter wall')
    .replace(/\bzacate\b/gi, 'natural grass')
    .replace(/\bapartos\b/gi, 'fenced pasture paddocks')
    .replace(/\bExc\.?\s*Ubicaci[oó]n\b/gi, 'Excellent Location')
    .replace(/\bSa\s+Rafael\b/gi, 'San Rafael')
    .replace(/\bviva\s+(?!en\b)([A-ZÁÉÍÓÚÑ])/gi, 'Live in $1');
}

/**
 * Detects if a supposedly English string still contains Spanish words, Spanglish combinations,
 * or inverted Spanish punctuation (¡ / ¿), or is identical to the Spanish source.
 */
export function hasSpanishOrSpanglish(text?: string | null, sourceEs?: string | null): boolean {
  if (!text || typeof text !== 'string') return true;
  const trimmed = text.trim();
  if (!trimmed) return true;

  if (sourceEs && trimmed.toLowerCase() === sourceEs.trim().toLowerCase()) {
    // Allow short proper nouns or numbers, otherwise flag as untranslated
    if (trimmed.length > 12) return true;
  }

  // Inverted exclamation or question marks are Spanish-only
  if (/[¡¿]/.test(trimmed)) return true;

  // Unmistakable Spanish real estate vocabulary & connectors
  const spanishPattern =
    /\b(casa|casas|apartamento|apartamentos|lote|lotes|finca|quinta|terreno|terrenos|propiedad|venta|alquiler|condominio|habitaciones|habitación|habitacion|dormitorios|dormitorio|baños|baño|cochera|parqueo|estacionamiento|construcción|construccion|ubicación|ubicacion|precio|amplia|amplio|amplios|amplias|esquinera|esquinero|independiente|amueblada|amueblado|rodeada|rodeado|naturaleza|busca|conozca|descubra|hogar|invierta|oportunidad|cerca|muy|con|del|para|una|uno|los|las|estás|estas|ubicad[oa]|espacios|distribución|distribucion|planta|niveles|nivel|cuota|mantenimiento|amenidades|características|caracteristicas|primer|primera|segunda|segundo|cocina|sala|comedor|jardín|jardin|terraza|balcón|balcon|piscina|seguridad|mascota|mascotas|pequeño|hermosa|hermoso|nuev[oa])\b/i;

  return spanishPattern.test(trimmed);
}

/**
 * Translates any Spanish text to natural English using backend `/api/translate`
 * or direct Google GTX neural endpoint, preserving formatting, emojis, and uppercase emphasis.
 */
export async function translateTextNeuralClient(rawEs: string): Promise<string> {
  if (!rawEs || typeof rawEs !== 'string') return '';
  const trimmed = rawEs.trim();
  if (!trimmed) return '';

  ensureNeuralStorageLoaded();
  const cached = NEURAL_MEMORY_CACHE.get(trimmed);
  if (cached && !hasSpanishOrSpanglish(cached, trimmed)) {
    return cached;
  }

  const isAllUpper =
    trimmed.length > 8 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-ZÁÉÍÓÚÑ]{3,}/.test(trimmed);

  const preprocessed = preprocessCostaRicaRealEstateEs(trimmed);

  // 1. Try our backend endpoint `/api/translate` first
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: preprocessed, isAllUpper }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.translated && typeof data.translated === 'string' && data.translated.trim()) {
          const clean = isAllUpper ? data.translated.trim().toUpperCase() : data.translated.trim();
          saveToNeuralCache(trimmed, clean);
          return clean;
        }
      }
    } catch {
      // Fallback to direct GTX below
    }
  }

  // 2. Direct GTX neural translation fallback
  try {
    const url =
      'https://translate.googleapis.com/translate_a/single?client=gtx&sl=es&tl=en&dt=t&q=' +
      encodeURIComponent(preprocessed);
    const r = await fetch(url);
    if (r.ok) {
      const d = await r.json();
      if (Array.isArray(d) && Array.isArray(d[0])) {
        let translated = d[0]
          .map((seg: any) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
          .join('')
          .replace(/[¡¿]/g, '')
          .trim();
        if (translated) {
          if (isAllUpper) translated = translated.toUpperCase();
          saveToNeuralCache(trimmed, translated);
          return translated;
        }
      }
    }
  } catch {
    // Fallback to synchronous engine
  }

  return trimmed.length > 140
    ? translatePropertyDescriptionToEnglish(trimmed)
    : translatePropertyTitleToEnglish(trimmed);
}

function queueBackgroundNeuralTranslation(rawEs: string) {
  if (typeof window === 'undefined' || !rawEs) return;
  const key = rawEs.trim();
  if (!key || PENDING_NEURAL_KEYS.has(key)) return;
  ensureNeuralStorageLoaded();
  if (NEURAL_MEMORY_CACHE.has(key)) return;

  PENDING_NEURAL_KEYS.add(key);
  translateTextNeuralClient(key)
    .catch(() => {})
    .finally(() => {
      PENDING_NEURAL_KEYS.delete(key);
    });
}

/**
 * Intelligent Real Estate Title Translator (ES -> EN)
 * Completely eliminates Spanglish and translates full sentence clauses into natural English.
 */
export function translatePropertyTitleToEnglish(rawTitle: string): string {
  if (!rawTitle || typeof rawTitle !== 'string') return '';
  const trimmed = rawTitle.trim();
  if (!trimmed) return '';

  ensureNeuralStorageLoaded();
  const neuralCached = NEURAL_MEMORY_CACHE.get(trimmed);
  if (neuralCached && !hasSpanishOrSpanglish(neuralCached, trimmed)) {
    return neuralCached;
  }

  // 1. Normalize characters: remove mojibake and Spanish inverted marks, normalize hyphens and double spaces
  const normalized = trimmed
    .replace(/[¡¿]/g, '')
    .replace(/[ð\uFFFD]+/g, ' ')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  const lower = normalized.toLowerCase();
  const rawLower = trimmed.toLowerCase();

  // 1. Exact Full Title Dictionary (Direct, zero-Spanglish translations)
  const EXACT_TITLES: Record<string, string> = {
    'compra tu lote en cartagena, santa cruz - tu próximo hogar o proyecto de inversión en guanacaste!':
      'BUY YOUR LOT IN CARTAGENA, SANTA CRUZ - YOUR NEXT HOME OR INVESTMENT PROJECT IN GUANACASTE!',
    'compra tu lote en cartagena, santa cruz - tu próximo hogar o proyecto de inversión en guanacaste':
      'Buy Your Lot in Cartagena, Santa Cruz - Your Next Home or Investment Project in Guanacaste',
    'casa en condominio a 3 minutos del centro de santa cruz':
      'Gated Community Home 3 Minutes from Downtown Santa Cruz',
    'oportunidad tu nuevo hogar te espera en condominio en alajuelita. cercanía a centro comercial , zona franca latam y pequeño mundo':
      'Opportunity: Your New Home Awaits in Gated Community in Alajuelita. Near Shopping Center, LATAM Free Zone & Pequeño Mundo',
    'oportunidad tu nuevo hogar te espera en condominio en alajuelita. cercanía a centro comercial, zona franca latam y pequeño mundo':
      'Opportunity: Your New Home Awaits in Gated Community in Alajuelita. Near Shopping Center, LATAM Free Zone & Pequeño Mundo',
    'oportunidad tu nuevo hogar te espera en en condominio en alajuelita.':
      'Opportunity: Your New Home Awaits in Gated Community in Alajuelita',
    'condominio bambu, ribera, tibas':
      'Condo for Rent in Gated Community Bambu Rivera, Tibas',
    'apartamento en alquiler en condominio bambu ribera, tibas':
      'Condo for Rent in Bambu Rivera Gated Community, Tibas',
    'condominio en vistas de santa ana':
      'Condo in Gated Community, Vistas de Santa Ana',
    'apartamento en condominio,vistas de santa ana':
      'Condo in Gated Community, Vistas de Santa Ana',
    'finca productiva de 8,56 ha en nicoya':
      'Productive 8.56-Hectare Farm Estate in Nicoya',
    'terreno en venta en nicoya | 5.000 m² en entorno natural':
      'Land for Sale in Nicoya | 5,000 m² in Natural Setting',
    'finca ganadera de 62,41 ha en jicaral':
      '62.41-Hectare Cattle Ranch / Farm in Jicaral',
    'lote de 9.530 m² en venta en nicoya, guanacaste':
      '9,530 m² Lot for Sale in Nicoya, Guanacaste',
    'terreno de 1,77 ha en santo domingo de heredia':
      '1.77-Hectare Land Parcel in Santo Domingo, Heredia',
    'terreno de 11,5 hectáreas en san jerónimo de moravia':
      '11.5-Hectare Land Parcel in San Jerónimo de Moravia',
    'terreno de 11,5 hectareas en san jerónimo de moravia':
      '11.5-Hectare Land Parcel in San Jerónimo de Moravia',
    'lote de 4.018 m² en chachagua | potencial para 4 viviendas':
      '4,018 m² Lot in Chachagua | Potential for 4 Homes',
    'terrenos de 5.000 m² en venta en nicoya, guanacaste | uso mixto':
      '5,000 m² Lots for Sale in Nicoya, Guanacaste | Mixed-Use',
  };

  if (EXACT_TITLES[lower] || EXACT_TITLES[rawLower]) {
    const res = EXACT_TITLES[lower] || EXACT_TITLES[rawLower];
    return trimmed === trimmed.toUpperCase() ? res.toUpperCase() : res;
  }

  let t = preprocessCostaRicaRealEstateEs(normalized);
  const isAllUpper =
    trimmed.length > 5 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-ZÁÉÍÓÚÑ]{3,}/.test(trimmed);

  // 2. High-Priority Structural Clause Translations (prevents broken Spanglish)
  const STRUCTURAL_CLAUSES: [RegExp, string][] = [
    [/\bdescubra casa ([^,]+),\s*a pocos pasos de distrito cuatro\b/gi, 'Discover Casa $1, Just Steps from Distrito Cuatro'],
    [/\ba pocos pasos de distrito cuatro\b/gi, 'Just Steps from Distrito Cuatro'],
    [/\ba pocos pasos de\b/gi, 'Just Steps from'],
    [/\bdescubra\b/gi, 'Discover'],
    [/\bcompra tu (?:lote|lot) en\b/gi, 'Buy Your Lot in'],
    [/\bcompra tu (?:casa|home) en\b/gi, 'Buy Your Home in'],
    [/\bcompra tu (?:terreno|land) en\b/gi, 'Buy Your Land in'],
    [/\bcompra tu (?:propiedad|property) en\b/gi, 'Buy Your Property in'],
    [/\bcompra o alquiler de apartamento\b/gi, 'Apartment for Sale or Rent'],
    [/\bcompra o alquiler de\b/gi, 'For Sale or Rent:'],
    [/\bvive rodeado de naturaleza en\b/gi, 'Live Surrounded by Nature in'],
    [/\brodeada de naturaleza\b/gi, 'Surrounded by Nature'],
    [/\brodeado de naturaleza\b/gi, 'Surrounded by Nature'],
    [/\bdonde todos quieren vacacionar\b/gi, 'Where Everyone Wants to Vacation'],
    [/\bcompra casa\b/gi, 'Buy a Home'],
    [/\bventa de oportunidad [uú]nica en\b/gi, 'Unique Opportunity Sale in'],
    [/\bun proyecto que comienza con el paisaje\b/gi, 'A Project That Begins with the Landscape'],
    [/\binvierta en\b/gi, 'Invest in'],
    [/\bsu nuevo hogar en\b/gi, 'Your New Home in'],
    [/\btu nuevo hogar te espera(?:\s+en\s+in|\s+en)?(?:\s+condominio|\s+gated community)?(?:\s+en)?\b/gi, 'Your New Home Awaits in Gated Community in'],
    [/\btu pr[oó]ximo hogar o proyecto de inversi[oó]n en\b/gi, 'Your Next Home or Investment Project in'],
    [/\btu pr[oó]ximo hogar\b/gi, 'Your Next Home'],
    [/\bproyecto de inversi[oó]n en\b/gi, 'Investment Project in'],
    [/\bproyecto de inversi[oó]n\b/gi, 'Investment Project'],
    [/\boportunidad de alquiler (?:de )?apartamento en\b/gi, 'Apartment Rental Opportunity in'],
    [/\boportunidad de alquiler en\b/gi, 'Rental Opportunity in'],
    [/\balquiler de gran local comercial\b/gi, 'Large Commercial Space for Rent'],
    [/\balquiler de apartamento amueblado en condominio\b/gi, 'Furnished Condo Apartment for Rent'],
    [/\balquiler de apartamento amueblado\b/gi, 'Furnished Apartment for Rent'],
    [/\balquiler de apartamento\b/gi, 'Apartment for Rent'],
    [/\balquiler de casa\b/gi, 'House for Rent'],
    [/\bideal para actividades productivas y ganado\b/gi, 'Ideal for Productive Farming and Livestock'],
    [/\boportunidad de inversi[oó]n\b/gi, 'Prime Investment Opportunity'],
    [/\boportunidad [uú]nica\b/gi, 'Unique Opportunity'],
    [/\bexcelente oportunidad en\b/gi, 'Excellent Opportunity in'],
    [/\bgran oportunidad en\b/gi, 'Great Opportunity in'],
    [/\bprecio de oportunidad para invertir o desarrollar en\b/gi, 'Opportunity Price to Invest or Develop in'],
    [/\bprecio de oportunidad\b/gi, 'Opportunity Price'],

    // Specific compound property types before single words
    [/\bcasa amplia en alquiler en\b/gi, 'Spacious House for Rent in'],
    [/\bcasa amplia en venta en\b/gi, 'Spacious House for Sale in'],
    [/\bcasa amplia\b/gi, 'Spacious House'],
    [/\bcasa esquinera en venta en\b/gi, 'Corner House for Sale in'],
    [/\bcasa esquinera en alquiler en\b/gi, 'Corner House for Rent in'],
    [/\bcasa esquinera\b/gi, 'Corner House'],
    [/\bcasa amueblada\b/gi, 'Furnished House'],
    [/\bapartamento nuevo en alquiler en\b/gi, 'Brand-New Apartment for Rent in'],
    [/\bapartamento nuevo en venta en\b/gi, 'Brand-New Apartment for Sale in'],
    [/\bapartamento nuevo\b/gi, 'Brand-New Apartment'],
    [/\bapartamento amueblado en alquiler en\b/gi, 'Furnished Apartment for Rent in'],
    [/\bapartamento amueblado en alquiler\b/gi, 'Furnished Apartment for Rent'],
    [/\bapartamento amueblado\b/gi, 'Furnished Apartment'],
    [/\bapartamento con vista en alquiler en\b/gi, 'View Apartment for Rent in'],
    [/\bapartamento con vista\b/gi, 'Apartment with Views'],
    [/\bpropiedad de lujo en venta en\b/gi, 'Luxury Property for Sale in'],
    [/\bpropiedad de lujo\b/gi, 'Luxury Property'],
    [/\blote rural en venta\b/gi, 'Rural Lot for Sale'],
    [/\blote rural\b/gi, 'Rural Lot'],
    [/\blotes en venta en\b/gi, 'Lots for Sale in'],
    [/\blote en venta en\b/gi, 'Lot for Sale in'],
    [/\blote en venta\b/gi, 'Lot for Sale'],
    [/\bcasa en alquiler\b/gi, 'House for Rent'],
    [/\bcasa en venta\b/gi, 'House for Sale'],
    [/\bapartamento en alquiler\b/gi, 'Apartment for Rent'],
    [/\bapartamento en venta\b/gi, 'Apartment for Sale'],
    [/\ben venta country estate con (\d+) casas\b/gi, 'Country Estate for Sale with $1 Houses'],
    [/\bcountry estate con (\d+) casas\b/gi, 'Country Estate with $1 Houses'],
    [/\bindependiente de (\d+) habitaciones\b/gi, 'Independent with $1 Bedrooms'],
    [/\ba (\d+)\s*min(?:utos)?\s*de(?:l)?\s*centro de\b/gi, '$1 Minutes from Downtown'],
    [/\ba (\d+)\s*min(?:utos)?\s*en\b/gi, '$1 Minutes away in'],
    [/\ba (\d+)\s*min(?:utos)?\s*de\b/gi, '$1 Minutes from'],

    // Commercial & Industrial Amenities
    [/\by peque[nñ]o mundo\b/gi, '& Pequeño Mundo'],
    [/\bzona franca latam\b/gi, 'LATAM Free Trade Zone'],
    [/\bzonas francas\b/gi, 'Free Trade Zones'],
    [/\bzona franca\b/gi, 'Free Trade Zone'],
    [/\bcercan[ií]as? a centros? comerciales?\s*,?\s*/gi, 'Near Shopping Center, '],
    [/\bcerca de centros? comerciales?\b/gi, 'Near Shopping Center'],
    [/\bcercan[ií]as? a comercio\b/gi, 'Close to Commercial Amenities'],
    [/\bmuy cerca de\b/gi, 'Very Close to'],
    [/\bcercan[ií]as? a\b/gi, 'Close to'],
    [/\bcerca de\b/gi, 'Near'],

    // Acreage, Lots & Sizes
    [/\bfinca productiva de ([\d\.,]+)\s*(?:ha|hectáreas|hectareas)\s*en\b/gi, 'Productive $1-Hectare Farm Estate in'],
    [/\bfinca ganadera de ([\d\.,]+)\s*(?:ha|hectáreas|hectareas)\s*en\b/gi, '$1-Hectare Cattle Ranch / Farm in'],
    [/\bfinca de ([\d\.,]+)\s*(?:ha|hectáreas|hectareas)\s*en\b/gi, '$1-Hectare Estate / Farm in'],
    [/\bterreno de ([\d\.,]+)\s*(?:ha|hectáreas|hectareas)\s*en\b/gi, '$1-Hectare Land Parcel in'],
    [/\bterrenos de ([\d\.,]+)\s*(?:m2|m²)\s*en venta en\b/gi, '$1 m² Land Parcels for Sale in'],
    [/\bterrenos de ([\d\.,]+)\s*(?:m2|m²)\s*en\b/gi, '$1 m² Land Parcels in'],
    [/\bterreno de ([\d\.,]+)\s*(?:m2|m²)\s*en venta en\b/gi, '$1 m² Land Parcel for Sale in'],
    [/\bterreno de ([\d\.,]+)\s*(?:m2|m²)\s*en\b/gi, '$1 m² Land Parcel in'],
    [/\blote de ([\d\.,]+)\s*(?:m2|m²)\s*en venta en\b/gi, '$1 m² Lot for Sale in'],
    [/\blote de ([\d\.,]+)\s*(?:m2|m²)\s*en\b/gi, '$1 m² Lot in'],
    [/\blotes de ([\d\.,]+)\s*(?:m2|m²)\s*en venta en\b/gi, '$1 m² Lots for Sale in'],
    [/\blotes de ([\d\.,]+)\s*(?:m2|m²)\s*en\b/gi, '$1 m² Lots in'],
    [/\blote residencial plano en condominio\b/gi, 'Flat Residential Lot in Gated Community'],
    [/\blote plano en condominio\b/gi, 'Flat Lot in Gated Community'],
    [/\blote en condominio\b/gi, 'Gated Community Lot'],
    [/\bterreno en venta en\b/gi, 'Land for Sale in'],
    [/\bcondominio en alquiler en\b/gi, 'Condo for Rent in'],
    [/\bcondominio en venta en\b/gi, 'Condo for Sale in'],

    // Property Types & Features
    [/\bcasa arquitect[oó]nica\b/gi, 'Architectural Home'],
    [/\bcasa de autor\b/gi, 'Architectural Masterpiece'],
    [/\bresidencia de autor\b/gi, 'Architectural Masterpiece'],
    [/\bcasa en condominio cerrado\b/gi, 'Gated Community Home'],
    [/\bcasa en condominio\b/gi, 'Gated Community Home'],
    [/\bcasa de dos niveles\b/gi, 'Two-Story Residence'],
    [/\bcasa de lujo\b/gi, 'Luxury Home'],
    [/\bcasa moderna\b/gi, 'Modern Home'],
    [/\bcasa familiar contempor[aá]nea\b/gi, 'Contemporary Family Home'],
    [/\bcasa familiar\b/gi, 'Family Home'],
    [/\bapartamento de lujo\b/gi, 'Luxury Condo'],
    [/\bapartamento contempor[aá]neo\b/gi, 'Contemporary Condo'],
    [/\bedificio comercial corporativo\b/gi, 'Corporate Commercial Building'],
    [/\bedificio corporativo\b/gi, 'Corporate Building'],
    [/\bedificio comercial\b/gi, 'Commercial Building'],
    [/\bbodega industrial log[ií]stica\b/gi, 'Logistics Industrial Warehouse'],
    [/\bbodega industrial\b/gi, 'Industrial Warehouse'],
    [/\bvilla tropical\b/gi, 'Tropical Villa'],
    [/\bcon potencial para (\d+) viviendas\b/gi, 'with Potential for $1 Homes'],
    [/\bpotencial para (\d+) viviendas\b/gi, 'Potential for $1 Homes'],
    [/\ben entorno natural\b/gi, 'in Natural Setting'],
    [/\buso mixto\b/gi, 'Mixed-Use'],
    [/\ben condominio residencial exclusivo\b/gi, 'in Exclusive Residential Gated Community'],
    [/\ben condominio cerrado\b/gi, 'in Gated Community'],
    [/\ben condominio\b/gi, 'in Gated Community'],
    [/\bcondominio\b/gi, 'Gated Community'],
    [/\ben torre de lujo\b/gi, 'in Luxury Tower'],
    [/\ben torre\b/gi, 'in High-Rise Tower'],
    [/\ben venta\b/gi, 'for Sale'],
    [/\ben alquiler\b/gi, 'for Rent'],
    [/\ben renta\b/gi, 'for Rent'],
    [/\bcon piscina privada\b/gi, 'with Private Pool'],
    [/\bcon piscina infinity\b/gi, 'with Infinity Pool'],
    [/\bcon piscina\b/gi, 'with Pool'],
    [/\bcon jard[ií]n privado\b/gi, 'with Private Garden'],
    [/\bcon jard[ií]n amplio\b/gi, 'with Spacious Garden'],
    [/\bcon jard[ií]n\b/gi, 'with Garden'],
    [/\bcon vista panor[aá]mica y naciente\b/gi, 'with Panoramic Views & Natural Spring'],
    [/\bcon vista panor[aá]mica\b/gi, 'with Panoramic Views'],
    [/\bcon espectacular vista al mar\b/gi, 'with Spectacular Ocean Views'],
    [/\bcon vista al mar\b/gi, 'with Ocean Views'],
    [/\bcon vista al parque\b/gi, 'with Park Views'],
    [/\bcon vista al valle\b/gi, 'with Valley Views'],
    [/\bcon vista a la monta[nñ]a\b/gi, 'with Mountain Views'],
    [/\bcon vista a las monta[nñ]as\b/gi, 'with Mountain Views'],
    [/\bcon vistas espectaculares\b/gi, 'with Spectacular Views'],
    [/\bcon amplio terreno\b/gi, 'with Spacious Land Parcel'],
    [/\bamplio terreno\b/gi, 'Spacious Land Parcel'],
    [/\bcon acabados de lujo\b/gi, 'with Luxury Finishes'],
    [/\bcon acabados de primera\b/gi, 'with Premium Finishes'],
    [/\bexcelente ubicaci[oó]n\b/gi, 'Prime Location'],
    [/\blisto para construir\b/gi, 'Shovel-Ready'],
    [/\bpreventa exclusiva\b/gi, 'Exclusive Presale'],
    [/\bpreventa\b/gi, 'Presale / Under Construction'],

    // General Noun + Preposition combinations
    [/\bhermosa casa\b/gi, 'Beautiful Home'],
    [/\bhermoso apartamento\b/gi, 'Beautiful Condo'],
    [/\bhermoso lote\b/gi, 'Beautiful Lot'],
    [/\bhermoso terreno\b/gi, 'Beautiful Land Parcel'],
    [/\bhermosa propiedad\b/gi, 'Beautiful Property'],
    [/\bamplia casa\b/gi, 'Spacious Home'],
    [/\bamplio apartamento\b/gi, 'Spacious Condo'],
    [/\bamplio lote\b/gi, 'Spacious Lot'],
    [/\bamplio terreno\b/gi, 'Spacious Land Parcel'],
    [/\bcasa de campo\b/gi, 'Country Home'],
    [/\bcasa de playa\b/gi, 'Beach Home'],
    [/\blote de playa\b/gi, 'Beach Lot'],
    [/\bterreno de playa\b/gi, 'Beach Land'],
    [/\blote residencial independiente\b/gi, 'Independent Residential Lot'],
    [/\blote residencial\b/gi, 'Residential Lot'],
    [/\bpropiedad en venta\b/gi, 'Property for Sale'],
    [/\bpropiedad en alquiler\b/gi, 'Property for Rent'],
    [/\bde (\d+)\s*(?:habs?|habitaciones|dormitorios|cuartos)\b/gi, 'with $1 Bedrooms'],
    [/\bde (\d+)\s*(?:baños?|baths?)\b/gi, 'with $1 Bathrooms'],
    [/\bde (\d+)\s*(?:plantas?|pisos?|niveles?)\b/gi, '$1-Story'],

    // Remaining single-word Spanish real estate nouns/adjectives/connectors to eliminate Spanglish
    [/\bcasas\b/gi, 'Houses'],
    [/\bcasa\b/gi, 'House'],
    [/\bapartamentos\b/gi, 'Apartments'],
    [/\bapartamento\b/gi, 'Apartment'],
    [/\blotes\b/gi, 'Lots'],
    [/\blote\b/gi, 'Lot'],
    [/\bterrenos\b/gi, 'Land Parcels'],
    [/\bterreno\b/gi, 'Land Parcel'],
    [/\bpropiedades\b/gi, 'Properties'],
    [/\bpropiedad\b/gi, 'Property'],
    [/\bfincas\b/gi, 'Farms'],
    [/\bfinca\b/gi, 'Farm Estate'],
    [/\blocal comercial\b/gi, 'Commercial Space'],
    [/\bamplia\b/gi, 'Spacious'],
    [/\bamplio\b/gi, 'Spacious'],
    [/\besquinera\b/gi, 'Corner'],
    [/\besquinero\b/gi, 'Corner'],
    [/\bindependiente\b/gi, 'Independent'],
    [/\bamueblada\b/gi, 'Furnished'],
    [/\bamueblado\b/gi, 'Furnished'],
    [/\bnueva\b/gi, 'New'],
    [/\bnuevo\b/gi, 'New'],
    [/\boportunidad\b/gi, 'Opportunity'],
    [/\bcon\b/gi, 'with'],
    [/\bmuy\b/gi, 'Very'],
    [/\bcerca\b/gi, 'Near'],
    [/\ben\b/gi, 'in'],
  ];

  for (const [pattern, replacement] of STRUCTURAL_CLAUSES) {
    t = t.replace(pattern, replacement);
  }

  // Grammar cleanup
  t = t
    .replace(/\bin in\b/gi, 'in')
    .replace(/\bwith with\b/gi, 'with')
    .replace(/\s+/g, ' ')
    .trim();

  if (isAllUpper) {
    t = t.toUpperCase();
  }

  return t;
}

/**
 * Intelligent Real Estate Description Translator (ES -> EN)
 * Parses bullet points, section headers, lot dimensions, and paragraphs cleanly.
 */
export function translatePropertyDescriptionToEnglish(rawDesc: string): string {
  if (!rawDesc || typeof rawDesc !== 'string') return '';
  const trimmed = rawDesc.trim();
  if (!trimmed) return '';

  ensureNeuralStorageLoaded();
  const neuralCached = NEURAL_MEMORY_CACHE.get(trimmed);
  if (neuralCached && !hasSpanishOrSpanglish(neuralCached, trimmed)) {
    return neuralCached;
  }

  // 1. Line-by-line structured translation
  const lines = preprocessCostaRicaRealEstateEs(trimmed).split('\n');
  const translatedLines = lines.map((line) => {
    let l = line.trim();
    if (!l) return line;

    // A. Section Headers & Emoji Labels
    l = l
      .replace(/OPCIONES DE LOTES Y MEDIDAS DISPONIBLES/gi, 'AVAILABLE LOT OPTIONS & SIZES')
      .replace(/Lotes residenciales compactos\s*\(Ideal para primera vivienda o country estate\):?/gi, 'Compact Residential Lots (Ideal for primary residence or weekend villa):')
      .replace(/Lotes medianos\s*\(Espacio extra para jardín, piscina o terraza\):?/gi, 'Medium Lots (Extra space for garden, pool, or terrace):')
      .replace(/Macrolotes y country estates\s*\(Ideales para desarrollo o villas\):?/gi, 'Macro-lots & Country Estates (Ideal for development or villas):')
      .replace(/\bCARACTER[IÍ]STICAS PRINCIPALES\b:?/gi, 'KEY FEATURES:')
      .replace(/\bCARACTER[IÍ]STICAS DESTACADAS\b:?/gi, 'HIGHLIGHTED FEATURES:')
      .replace(/\bCARACTER[IÍ]STICAS\b:?/gi, 'FEATURES')
      .replace(/\bDISTRIBUCI[OÓ]N\b:?/gi, 'LAYOUT & DISTRIBUTION')
      .replace(/\bAMENIDADES DEL CONDOMINIO\b:?/gi, 'COMMUNITY AMENITIES:')
      .replace(/\bAMENIDADES\b:?/gi, 'AMENITIES:')
      .replace(/\bDETALLES DEL INMUEBLE\b:?/gi, 'PROPERTY DETAILS:')
      .replace(/\bVENTAJAS DE UBICACI[OÓ]N\b:?/gi, 'LOCATION ADVANTAGES:')
      .replace(/\bCONDICIONES\b:\s*/g, 'TERMS & CONDITIONS: ')
      .replace(/(?:Mantenimiento|Cuota de mantenimiento|Cuota condominal):/gi, 'HOA Maintenance:')
      .replace(/Consulte el precio y las condiciones\.?/gi, 'Inquire for pricing and terms.')
      .replace(/Consultar precio y condiciones\.?/gi, 'Inquire for pricing and terms.')
      .replace(/(?:Ubicación|Ubicacion):/gi, 'Location:')
      .replace(/(?:Área de construcción|Area de construccion|Construcción|Construccion):/gi, 'Construction:')
      .replace(/(?:Área de terreno|Area de terreno|Terreno|Lote):/gi, 'Land Area:')
      .replace(/(?:Área|Area):/gi, 'Area:')
      .replace(/(?:Precio de venta|PRECIO DE VENTA):/gi, 'SALE PRICE:')
      .replace(/(?:Precio de alquiler|PRECIO DE ALQUILER|ALQUILER):/gi, 'RENT:')
      .replace(/(?:Precio|PRECIO):/gi, 'PRICE:')
      .replace(/(?:Habitaciones|Dormitorios):/gi, 'Bedrooms:')
      .replace(/(?:Baños|Banos):/gi, 'Bathrooms:')
      .replace(/(?:Parqueo|Parqueos|Cochera|Estacionamiento):/gi, 'Parking:')
      .replace(/(?:Topografía|Topografia):/gi, 'Topography:')
      .replace(/(?:Acceso):/gi, 'Access:')
      .replace(/(?:Servicios):/gi, 'Utilities:')
      .replace(/(?:Conectividad):/gi, 'Connectivity:')
      .replace(/(?:Potencial):/gi, 'Potential:')
      .replace(/(?:Uso de suelo):/gi, 'Zoning / Land Use:')
      .replace(/(?:Abastecimiento de agua):/gi, 'Water Supply:')
      .replace(/(?:Importante):/gi, 'Important:');

    // Number formatting for ha & monthly rates
    l = l
      .replace(/\(([\d]+)[,\.]([\d]+)\s*ha\s*(?:aprox\.?|aproximadamente)?\)/gi, '(approx. $1.$2 ha)')
      .replace(/\(([\d\.,]+)\s*ha\s*(?:aprox\.?|aproximadamente)?\)/gi, '(approx. $1 ha)')
      .replace(/([\d]+)[,\.]([\d]+)\s*ha\s*aprox\.?/gi, 'approx. $1.$2 ha')
      .replace(/([\d\.,]+)\s*ha\s*aprox\.?/gi, 'approx. $1 ha')
      .replace(/\bmensuales\b/gi, 'monthly')
      .replace(/\bmensual\b/gi, 'monthly')
      .replace(/\bpor mes\b/gi, 'per month')
      .replace(/\/mes\b/gi, '/month');

    // Lot dimension templates
    l = l
      .replace(/Lote #(\d+)/gi, 'Lot #$1')
      .replace(/Lote de ([\d\.,\s]+)\s*m²/gi, '$1 m² Lot')
      .replace(/(\d+)\s*m frente/gi, '$1 m frontage')
      .replace(/(\d+)\s*m fondo/gi, '$1 m depth')
      .replace(/(\d+)\s*m ancho/gi, '$1 m width')
      .replace(/frente a calle pública/gi, 'public road frontage')
      .replace(/frente a calle/gi, 'road frontage');

    // Common full sentence & bullet replacements in real estate descriptions
    const SENTENCE_MAPPINGS: [RegExp, string][] = [
      [/Busca vivir en ([^c]+) con comercios, restaurantes y servicios cerca de casa\?/gi, 'Looking to live in $1 with shops, restaurants, and services close to home?'],
      [/combina una ubicaci[oó]n conveniente con interiores amplios, iluminaci[oó]n natural y espacios flexibles para su estilo de vida\.?/gi, 'combines a convenient location with spacious interiors, natural lighting, and flexible spaces for your lifestyle.'],
      [/Busca un hogar amplio, con terraza, patio y espacios para compartir en familia\?/gi, 'Looking for a spacious home with a terrace, patio, and spaces to share with family?'],
      [/Conozca esta casa con una distribuci[oó]n c[oó]moda y ambientes para disfrutar de su d[ií]a a d[ií]a\.?/gi, 'Discover this house featuring a comfortable layout and inviting spaces to enjoy everyday living.'],
      [/Busca un hogar con espacios amplios, patio y cochera para toda la familia\?/gi, 'Looking for a home with generous spaces, a yard, and a garage for the whole family?'],
      [/Conozca esta propiedad de construcci[oó]n en block, ubicada en un barrio poco transitado de ([^.]+)\.?/gi, 'Discover this solid concrete-block property located in a quiet, low-traffic neighborhood in $1.'],
      [/Busca una casa con espacio para su familia y opciones de negociaci[oó]n\?/gi, 'Looking for a family-sized home with flexible negotiation options?'],
      [/Conozca esta propiedad en ([^,]+), con estudio en first floor y un amplio patio cementado\.?/gi, 'Discover this property in $1, featuring a first-floor study/office and a spacious paved patio.'],
      [/Busca un hogar amplio, con vista al entorno natural y espacio para disfrutar con su familia y mascotas\?/gi, 'Looking for a spacious home with natural views and room to enjoy with your family and pets?'],
      [/Conozca esta acogedora casa de estilo r[uú]stico, ubicada en un peque[nñ]o condominio de solo (\d+) propiedades\.?/gi, 'Discover this cozy rustic-style home located in an intimate gated community of only $1 properties.'],
      [/Busca un hogar con espacios c[oó]modos, terraza y estacionamiento para su familia\?/gi, 'Looking for a home with comfortable spaces, a terrace, and family parking?'],
      [/Conozca esta casa de ([\d\.,]+)\s*m² de construcci[oó]n, con una distribuci[oó]n funcional y lista para habitar\.?/gi, 'Discover this $1 m² home featuring a functional layout and move-in ready condition.'],
      [/Busca una casa espaciosa, con terraza y una ubicaci[oó]n conveniente para su familia\?/gi, 'Looking for a spacious home with a terrace and a convenient location for your family?'],
      [/Conozca esta propiedad de dos niveles, ubicada a solo (\d+) metros del ([^.]+)\.?/gi, 'Discover this two-story property located just $1 meters from $2.'],
      [/Se imagina vivir donde puede caminar a su caf[eé] favorito, hacer sus compras y tener los servicios de cada d[ií]a al alcance\?/gi, 'Can you imagine living where you can walk to your favorite café, shop, and have everyday conveniences within reach?'],
      [/Descubra esta residencia de dos niveles, con gran privacidad, terraza y espacios renovados, dentro de/gi, 'Discover this two-story residence offering great privacy, a terrace, and renovated spaces inside'],
      [/Busca (?:una|un) ([^?]+)\?/gi, 'Looking for a $1?'],
      [/Conozca esta ([^.]+)\./gi, 'Discover this $1.'],
      [/Descubra esta ([^.]+)\./gi, 'Discover this $1.'],
      [/Estas en busca de Alquiler Apartamento en condominio ubicado en ([^.]+)\. Un Apartamento full amueblado/gi, 'Looking for an apartment for rent in a gated community located in $1. A fully furnished apartment'],
      [/Estas en busca de adquirir tu casa en un ambiente relajado y accesibilidad a carretera principal de ([^y]+) y cercan[ií]as a comercio/gi, 'Looking to acquire your home in a relaxing atmosphere with direct access to $1 main highway and proximity to shopping and commercial amenities'],
      [/Propiedad captada en ([^.]+)\. Con verificaci[oó]n t[eé]cnica preliminar y estudio registral al d[ií]a\.?/gi, 'Property listed in $1. With preliminary technical audit and up-to-date registry title study.'],
      [/A pocos minutos de las mejores playas y rodeado de naturaleza, paz y plusval[ií]a\.?/gi, 'Just minutes from the finest beaches, surrounded by nature, tranquility, and high appreciation.'],
      [/Ideal para ganader[ií]a, cr[ií]a de ganado, siembra de pastos o proyectos agr[ií]colas\.?/gi, 'Ideal for cattle ranching, livestock farming, pasture cultivation, or agricultural projects.'],
      [/3 frentes de calle/gi, '3 public road frontages'],
      [/Pozo de agua instalado/gi, 'Installed private water well'],
      [/Electricidad disponible en la zona/gi, 'Electricity available in the area'],
      [/Electricidad disponible/gi, 'Electricity ready on-site'],
      [/Naturaleza, privacidad y espacio para disfrutar\.?/gi, 'Nature, privacy, and expansive space to enjoy.'],
      [/A solo (\d+) minutos del centro de ([^,]+), Guanacaste, este terreno ofrece un entorno arbolado y tranquilo, ideal para construir una casa de descanso, retiro o invertir en tierra\.?/gi, 'Just $1 minutes from downtown $2, Guanacaste, this land offers a peaceful, wooded setting, ideal for building a vacation retreat, retirement home, or investing in land.'],
      [/A solo (\d+) minutos del centro de ([^,]+)/gi, 'Just $1 minutes from downtown $2'],
      [/A solo (\d+) minutos de ([^,]+)/gi, 'Just $1 minutes from $2'],
      [/Acceso por camino en buen estado/gi, 'Access via well-maintained road'],
      [/Agua y electricidad disponibles en la zona/gi, 'Water and electricity available in the area'],
      [/Cercan[ií]a a la zona de Barra Honda/gi, 'Close to Barra Honda National Park area'],
      [/Importante: Lote pendiente de segregaci[oó]n\. El plano y las cartas de disponibilidad de servicios se gestionar[aá]n ante inter[eé]s real de compra, sujetos a aprobaci[oó]n\.?/gi, 'Important: Lot pending segregation. Survey map and utility availability letters will be processed upon formal purchase interest, subject to approval.'],
      [/Agua propia, amplios potreros y tierra para producci[oó]n ganadera y agr[ií]cola\.?/gi, 'Private on-site spring water, expansive pastures, and fertile land for livestock and agriculture.'],
      [/Ubicada en ([^,]+), a (\d+) metros de la Escuela de ([^.]+)\. Una finca con recursos h[ií]dricos naturales e infraestructura b[aá]sica para actividades productivas\.?/gi, 'Located in $1, $2 meters from $3 School. A farm estate with natural water resources and essential infrastructure for productive activities.'],
      [/(\d+) fenced pasture paddocks de aproximadamente (\d+) hect[aá]reas cada uno\.?/gi, '$1 fenced pasture paddocks of approximately $2 hectares each.'],
      [/2 nacientes naturales y el r[ií]o Huertas que atraviesa la propiedad\.?/gi, '2 natural freshwater springs and the Huertas River running through the property.'],
      [/Uso de suelo agr[ií]cola\.?/gi, 'Agricultural zoning permit.'],
      [/Corral para manejo de ganado\.?/gi, 'Cattle corral and handling facilities.'],
      [/Acceso por dos calles p[uú]blicas de lastre\.?/gi, 'Access via two public gravel roads.'],
      [/Topograf[ií]a quebrada\.?/gi, 'Rolling / sloping topography.'],
      [/Poste el[eé]ctrico a aproximadamente (\d+) metros\.?/gi, 'Electrical grid connection approx. $1 meters away.'],
      [/Abastecimiento de agua: Mediante fuentes naturales propias\. La zona no cuenta actualmente con servicio de ASADA ni acueducto\.?/gi, 'Water supply: Via private natural water springs. The area currently does not have ASADA or municipal aqueduct service.'],
      [/Una propiedad para invertir en tierra y desarrollar actividades agropecuarias, aprovechando su extensi[oó]n y recursos naturales\.?/gi, 'An exceptional property to invest in land and develop agro-farming activities, capitalizing on its vast acreage and natural resources.'],
      [/A solo 5 minutos de Nicoya, con amplio espacio y entorno natural\.?/gi, 'Just 5 minutes from Nicoya, featuring expansive space and natural surroundings.'],
      [/Ubicado en Corralillo de Nicoya, a pocos kil[oó]metros de la Reserva Biol[oó]gica Barra Honda\. Una propiedad para quienes buscan construir, disfrutar de mayor privacidad o invertir en tierra cerca de la ciudad\.?/gi, 'Located in Corralillo de Nicoya, just a few kilometers from Barra Honda Biological Reserve. A property for those seeking to build, enjoy greater privacy, or invest in land near town.'],
      [/Totalmente cercado e impuestos municipales al d[ií]a\.?/gi, 'Fully fenced perimeter with municipal property taxes up to date.'],
      [/Carta vigente de disponibilidad de agua\.?/gi, 'Active potable water availability letter.'],
      [/Carta vigente de disponibilidad el[eé]ctrica\.?/gi, 'Active electrical power grid availability letter.'],
      [/Cartas de disponibilidad de agua y electricidad vigentes\.?/gi, 'Active water and electricity utility availability letters.'],
      [/Ideal para uso residencial o inversi[oó]n, con posibilidades de otros proyectos sujetos a viabilidad y permisos\.?/gi, 'Ideal for residential living or investment, with potential for alternative developments subject to permits.'],
      [/Conexiones y medidores de servicios por cuenta del comprador\.?/gi, 'Utility connections and meters at buyer\'s expense.'],
      [/17\.766 m² de terreno plano, ubicaci[oó]n estrat[eé]gica y excelente conectividad en el GAM\.?/gi, '17,766 m² of flat land, strategic location, and excellent connectivity in the Greater Metropolitan Area.'],
      [/Santo Tom[aá]s, Santo Domingo de Heredia, a solo 500 metros del Hotel Bougainvillea\.?/gi, 'Santo Tomás, Santo Domingo de Heredia, just 500 meters from Hotel Bougainvillea.'],
      [/Terreno 100\s*%\s*plano\.?/gi, '100% flat topography.'],
      [/Dos frentes a calle p[uú]blica, uno en v[ií]a sin salida\.?/gi, 'Two public road frontages, one on a private cul-de-sac.'],
      [/Agua, electricidad e internet disponibles para solicitar conexi[oó]n\.?/gi, 'Water, electricity, and high-speed internet ready for connection request.'],
      [/Potencial para proyectos inmobiliarios, sujeto a viabilidad urban[ií]stica\.?/gi, 'Strong potential for real estate projects, subject to urban zoning feasibility.'],
      [/A 5 minutos de Ruta 32 y del centro de Santo Domingo\.?/gi, '5 minutes from Route 32 Highway and downtown Santo Domingo.'],
      [/Conexi[oó]n con Ruta 5, San Jos[eé], Tib[aá]s y Heredia\.?/gi, 'Direct highway connection with Route 5, San José, Tibás, and Heredia.'],
      [/Cerca de Auto Mercado, centros educativos, bancos, restaurantes y condominios residenciales\.?/gi, 'Near Auto Mercado supermarket, top schools, banks, restaurants, and gated communities.'],
      [/Uso de suelo: Zona Especial de Protecci[oó]n seg[uú]n el Plan GAM\. Desarrollo sujeto a normativa y permisos correspondientes\.?/gi, 'Zoning: Special Protection Zone under the GAM Master Plan. Development subject to regulations and municipal permits.'],
      [/115\.467 m² de naturaleza y potencial de inversi[oó]n cerca de la ciudad!?/gi, '115,467 m² of nature and investment potential close to the city!'],
      [/Ubicado en Calle El Tornillal, San Jer[oó]nimo de Moravia, San Jos[eé], en un entorno natural con privacidad y conectividad hacia el [aá]rea metropolitana\.?/gi, 'Located on Calle El Tornillal, San Jerónimo de Moravia, San José, in a pristine natural setting with privacy and connectivity to the metropolitan area.'],
      [/Variada, con [aá]reas de potrero y colindancia con quebrada\.?/gi, 'Varied terrain, with open pasture areas and bordering a natural creek.'],
      [/Calle p[uú]blica en buen estado\.?/gi, 'Well-maintained public road frontage.'],
      [/Electricidad e internet disponibles en la zona\.?/gi, 'Electricity and high-speed internet available in the area.'],
      [/Acceso hacia Moravia centro, Plaza Lincoln y otros sectores del este de San Jos[eé]\.?/gi, 'Direct access to downtown Moravia, Lincoln Plaza, and eastern San José.'],
      [/Inversi[oó]n patrimonial, proyecto campestre o desarrollo residencial de baja densidad, sujeto a uso de suelo y permisos correspondientes\.?/gi, 'Wealth preservation investment, country estate, or low-density residential development subject to municipal zoning and permits.'],
      [/Espacio, privacidad y posibilidades para tu pr[oó]ximo proyecto!?/gi, 'Space, privacy, and possibilities for your next project!'],
      [/San Rafael de Chachagua, San Ram[oó]n, Alajuela, a solo 2 km del Hotel Chachagua Rainforest\.?/gi, 'San Rafael de Chachagua, San Ramón, Alajuela, just 2 km from Chachagua Rainforest Hotel.'],
      [/45,77 m de frente a calle p[uú]blica\.?/gi, '45.77 m frontage on public road.'],
      [/Uso residencial aprobado para 4 viviendas\.?/gi, 'Approved residential zoning for up to 4 homes.'],
      [/75\s*%\s*de cobertura m[aá]xima\.?/gi, '75% maximum footprint coverage.'],
      [/Entorno natural y residencial\.?/gi, 'Peaceful natural and residential environment.'],
      [/Ideal para un proyecto familiar o inversi[oó]n residencial, con amplitud y privacidad\.?/gi, 'Ideal for a family compound or residential investment, offering space and privacy.'],
      [/Precio de oportunidad para invertir o desarrollar en Nicoya!?/gi, 'Opportunity price to invest or develop in Nicoya!'],
      [/A solo 300 m de Ruta Nacional 21, cerca del Tajo de Pedregal y a minutos del centro de Nicoya\.?/gi, 'Just 300 m from National Route 21, near Tajo Pedregal and minutes from downtown Nicoya.'],
      [/Uso mixto: Comercial y residencial\.?/gi, 'Mixed-use zoning: Commercial and residential.'],
      [/Semiplana\.?/gi, 'Semi-flat.'],
      [/Disponibilidad de agua y electricidad\.?/gi, 'Potable water and electricity available.'],
      [/Ideal para bodegas, ofibodegas, predios o proyectos residenciales, sujeto a permisos\.?/gi, 'Ideal for warehouses, commercial flex-spaces, storage lots, or residential projects subject to municipal permits.'],
      [/Venta flexible \| Precio negociable/gi, 'Flexible terms | Negotiable price'],
      [/Precio negociable/gi, 'Price negotiable'],
      [/Venta flexible/gi, 'Flexible terms'],
      [/Incluye cuota de mantenimiento/gi, 'Includes HOA maintenance fee'],
      [/Se aceptan mascotas/gi, 'Pets welcome'],
      [/Mascotas permitidas/gi, 'Pets allowed'],
      [/Casa de (\d+) plantas?\.?/gi, '$1-story house.'],
      [/(\d+) dormitorios en la planta superior\.?/gi, '$1 bedrooms on the upper floor.'],
      [/(\d+) dormitorios\.?/gi, '$1 bedrooms.'],
      [/(\d+) full bathrooms? y (?:½|1\/2|medio) baño para visitas\.?/gi, '$1 full bathrooms and ½ bathroom for visitors.'],
      [/(\d+) baños completos y (?:½|1\/2|medio) baño para visitas\.?/gi, '$1 full bathrooms and ½ bathroom for visitors.'],
      [/Amplio mezzanine con almacenamiento, adaptable como oficina, sala familiar o espacio para huéspedes\.?/gi, 'Large mezzanine with storage, adaptable as office, family room, or guest space.'],
      [/Amplio mezzanine\.?/gi, 'Spacious mezzanine.'],
    ];

    for (const [pat, rep] of SENTENCE_MAPPINGS) {
      l = l.replace(pat, rep);
    }

    return l;
  });

  let d = translatedLines.join('\n');

  // 2. Component-wise architectural & bullet phrases
  const ARCH_PHRASES: [RegExp, string][] = [
    [/\b(\d+)\s*habitaciones\b/gi, '$1 bedrooms'],
    [/\b(\d+)\s*dormitorios\b/gi, '$1 bedrooms'],
    [/\b(\d+)\s*cuartos\b/gi, '$1 bedrooms'],
    [/\b(\d+(?:[.,]\d+)?)\s*baños completos\b/gi, '$1 full bathrooms'],
    [/\b(\d+(?:[.,]\d+)?)\s*baños\b/gi, '$1 bathrooms'],
    [/\b(\d+)\s*medio baño(?:s)?\b/gi, '$1 half bath'],
    [/\bmedio baño de visitas\b/gi, 'guest half-bathroom'],
    [/\bmedio baño\b/gi, 'half bathroom'],
    [/\bbaño de visitas\b/gi, 'guest bathroom'],
    [/\bhabitaci[oó]n principal con walk-in closet y baño privado\b/gi, 'master suite with walk-in closet and private en-suite bathroom'],
    [/\bhabitaci[oó]n principal con baño privado y walk-in closet\b/gi, 'master bedroom with private bath and walk-in closet'],
    [/\bhabitaci[oó]n principal con baño privado\b/gi, 'master bedroom with private en-suite bathroom'],
    [/\bhabitaci[oó]n principal\b/gi, 'master bedroom'],
    [/\bdormitorio principal\b/gi, 'master bedroom'],
    [/\bhabitaciones secundarias\b/gi, 'secondary bedrooms'],
    [/\bsala y comedor integrados\b/gi, 'open-concept living and dining room'],
    [/\bsala-comedor\b/gi, 'living and dining area'],
    [/\bsala comedor\b/gi, 'living and dining area'],
    [/\bsala de tv\b/gi, 'TV family room'],
    [/\bsala familiar\b/gi, 'family room'],
    [/\bcocina con sobres de granito\b/gi, 'kitchen with granite countertops'],
    [/\bcocina con sobres de cuarzo\b/gi, 'kitchen with quartz countertops'],
    [/\bcocina equipada\b/gi, 'fully equipped kitchen'],
    [/\bcocina integrada\b/gi, 'open-concept kitchen'],
    [/\bcocina amplia\b/gi, 'spacious kitchen'],
    [/\bcuarto de servicio con baño\b/gi, 'maid’s quarters with bath'],
    [/\bcuarto de servicio\b/gi, 'maid’s quarters'],
    [/\bcochera techada para (\d+) veh[ií]culos\b/gi, 'covered garage for $1 vehicles'],
    [/\bcochera para (\d+) veh[ií]culos\b/gi, 'garage for $1 vehicles'],
    [/\bparqueo para (\d+) veh[ií]culos\b/gi, 'parking for $1 vehicles'],
    [/\bestacionamiento para (\d+) veh[ií]culos\b/gi, 'parking for $1 vehicles'],
    [/\bparqueo bajo techo\b/gi, 'covered parking'],
    [/\bcochera techada\b/gi, 'covered garage'],
    [/\bjard[ií]n trasero\b/gi, 'backyard garden'],
    [/\bjard[ií]n privado\b/gi, 'private garden'],
    [/\bpatio trasero\b/gi, 'backyard patio'],
    [/\bpatio en zacate\b/gi, 'grass backyard'],
    [/\bterraza techada\b/gi, 'covered terrace'],
    [/\bagua caliente en toda la casa\b/gi, 'hot water throughout the house'],
    [/\bseguridad 24\/7\b/gi, '24/7 security'],
    [/\bpiscina temperada\b/gi, 'heated pool'],
    [/\bpiscina recreativa\b/gi, 'swimming pool'],
    [/\bgimnasio equipado\b/gi, 'equipped gym'],
    [/\bcasa club\b/gi, 'clubhouse'],
    [/\brancho bbq\b/gi, 'BBQ gazebo'],
    [/\b[aá]rea de bbq\b/gi, 'BBQ area'],
    [/\bparque infantil\b/gi, 'children’s playground'],
    [/\bparque para mascotas\b/gi, 'pet park'],
    [/\b[aá]reas verdes\b/gi, 'green areas'],
    [/\bPara m[aá]s informaci[oó]n o agendar una visita\b/gi, 'For more information or to schedule a showing'],
    [/\bCont[aá]ctenos para coordinar su visita\b/gi, 'Contact us to schedule your private showing'],
  ];

  for (const [pattern, replacement] of ARCH_PHRASES) {
    d = d.replace(pattern, replacement);
  }

  return d;
}

/**
 * Intelligent Real Estate Feature / Amenity Translator
 */
export function translateFeatureToEnglish(rawFeat: string): string {
  if (!rawFeat || typeof rawFeat !== 'string') return '';
  const trimmed = rawFeat.trim();
  if (!trimmed) return '';

  // 1. Exact match in comprehensive feature dictionary
  if (COMMON_FEATURE_TRANSLATIONS[trimmed]) {
    return COMMON_FEATURE_TRANSLATIONS[trimmed];
  }

  // 2. Case-insensitive exact match
  const lower = trimmed.toLowerCase();
  for (const [k, v] of Object.entries(COMMON_FEATURE_TRANSLATIONS)) {
    if (k.toLowerCase() === lower) return v;
  }

  ensureNeuralStorageLoaded();
  const neuralCached = NEURAL_MEMORY_CACHE.get(trimmed);
  if (neuralCached && !hasSpanishOrSpanglish(neuralCached, trimmed)) {
    return neuralCached;
  }

  // 3. Rule-based word & phrase substitutions for custom agent features
  let f = preprocessCostaRicaRealEstateEs(trimmed)
    .replace(/\bseguridad 24\/7\b/gi, '24/7 Security')
    .replace(/\bseguridad\b/gi, 'Security')
    .replace(/\bpiscina privada\b/gi, 'Private Pool')
    .replace(/\bpiscina temperada\b/gi, 'Heated Pool')
    .replace(/\bpiscina\b/gi, 'Swimming Pool')
    .replace(/\bgimnasio equipado\b/gi, 'Equipped Gym')
    .replace(/\bgimnasio\b/gi, 'Gym')
    .replace(/\bcasa club\b/gi, 'Clubhouse')
    .replace(/\bárea de bbq\b/gi, 'BBQ Area')
    .replace(/\brancho bbq\b/gi, 'BBQ Gazebo')
    .replace(/\brancho\b/gi, 'Social Gazebo')
    .replace(/\bjardín privado\b/gi, 'Private Garden')
    .replace(/\bjardín\b/gi, 'Garden')
    .replace(/\bterraza techada\b/gi, 'Covered Terrace')
    .replace(/\bterraza\b/gi, 'Terrace')
    .replace(/\bvista al mar\b/gi, 'Ocean View')
    .replace(/\bvista panorámica\b/gi, 'Panoramic View')
    .replace(/\bvista a la montaña\b/gi, 'Mountain View')
    .replace(/\bvista al valle\b/gi, 'Valley View')
    .replace(/\bvista\b/gi, 'View')
    .replace(/\bcuarto de servicio\b/gi, 'Maid’s Quarters')
    .replace(/\bcuarto de pilas\b/gi, 'Laundry Room')
    .replace(/\boficina\b/gi, 'Home Office')
    .replace(/\bbodega\b/gi, 'Storage Room')
    .replace(/\bcochera techada\b/gi, 'Covered Garage')
    .replace(/\bcochera para (\d+) vehículos\b/gi, '$1-Car Garage')
    .replace(/\bparqueo de visitas\b/gi, 'Visitor Parking')
    .replace(/\bparqueo para (\d+) vehículos\b/gi, '$1-Car Parking')
    .replace(/\bparque infantil\b/gi, 'Kids Playground')
    .replace(/\bparque de mascotas\b/gi, 'Pet Park')
    .replace(/\bpet friendly\b/gi, 'Pet Friendly')
    .replace(/\bcancha de tenis\b/gi, 'Tennis Court')
    .replace(/\bcancha de pádel\b/gi, 'Padel Court')
    .replace(/\bcancha multiuso\b/gi, 'Multi-Use Court')
    .replace(/\bcancha\b/gi, 'Sport Court')
    .replace(/\bacabados de lujo\b/gi, 'Luxury Finishes')
    .replace(/\bsobres de cuarzo\b/gi, 'Quartz Countertops')
    .replace(/\bsobres de granito\b/gi, 'Granite Countertops')
    .replace(/\bplano visado\b/gi, 'Survey Endorsed')
    .replace(/\bdisponibilidad de agua\b/gi, 'Water Confirmed')
    .replace(/\bdisponibilidad eléctrica\b/gi, 'Electricity Ready')
    .replace(/\buso de suelo mixto\b/gi, 'Mixed-Use Zoning')
    .replace(/\buso de suelo residencial\b/gi, 'Residential Zoning')
    .replace(/\blisto para construir\b/gi, 'Shovel-Ready')
    .replace(/\bterreno plano\b/gi, 'Flat Lot')
    .replace(/\bfibra óptica\b/gi, 'Fiber Optic')
    .replace(/\bpaneles solares\b/gi, 'Solar Panels')
    .replace(/\bcalentador solar\b/gi, 'Solar Water Heater')
    .replace(/\bcamaras de seguridad\b/gi, 'Security Cameras')
    .replace(/\bcámaras de seguridad\b/gi, 'CCTV Cameras')
    .replace(/\btapia perimetral\b/gi, 'Perimeter Wall')
    .replace(/\bcerca electrificada\b/gi, 'Electric Fence')
    .replace(/\bexcelente ubicación\b/gi, 'Prime Location')
    .replace(/\balta plusvalía\b/gi, 'High Appreciation')
    .replace(/\bcasa de (\d+) plantas?\b/gi, '$1-Story House')
    .replace(/\b(\d+) dormitorios en la planta superior\b/gi, '$1 Upstairs Bedrooms')
    .replace(/\b(\d+) dormitorios\b/gi, '$1 Bedrooms')
    .replace(/\b(\d+) habitaciones en la planta superior\b/gi, '$1 Upstairs Bedrooms')
    .replace(/\b(\d+) habitaciones\b/gi, '$1 Bedrooms')
    .replace(/\b(\d+) full bathrooms? y (?:½|1\/2|medio) baño para visitas\b/gi, '$1 Full Bathrooms & Guest Half-Bath')
    .replace(/\b(\d+) baños completos y (?:½|1\/2|medio) baño para visitas\b/gi, '$1 Full Bathrooms & Guest Half-Bath')
    .replace(/\b(\d+) baños completos\b/gi, '$1 Full Bathrooms')
    .replace(/\b(\d+) baños\b/gi, '$1 Bathrooms')
    .replace(/\bmedio baño de visitas\b/gi, 'Guest Half-Bath')
    .replace(/\bmedio baño\b/gi, 'Half Bath')
    .replace(/\bbaño para visitas\b/gi, 'Guest Bathroom')
    .replace(/\bamplio mezzanine\b/gi, 'Spacious Mezzanine')
    .replace(/\bmezzanine\b/gi, 'Mezzanine')
    .replace(/\bcon almacenamiento\b/gi, 'with Storage')
    .replace(/\badaptable como\b/gi, 'Adaptable as')
    .replace(/\bsala familiar\b/gi, 'Family Room')
    .replace(/\bo espacio para hu[eé]spedes\b/gi, 'or Guest Space');

  if (hasSpanishOrSpanglish(f, trimmed)) {
    queueBackgroundNeuralTranslation(trimmed);
  }

  return f;
}

/**
 * Determina si un badge contiene metadatos confidenciales de corretaje, colegaje o captaci?n interna
 * que JAM?S deben mostrarse en el portal p?blico a clientes.
 */
export function isInternalBrokerageBadge(badge?: string | null): boolean {
  if (!badge) return false;
  const bLower = String(badge).toLowerCase();
  return (
    bLower.includes('colegaje') ||
    bLower.includes('captaci') ||
    bLower.includes('directa') ||
    bLower.includes('100%') ||
    bLower.includes('50/50') ||
    bLower.includes('33/33') ||
    bLower.includes('60/40') ||
    bLower.includes('70/30') ||
    bLower.includes('80/20') ||
    bLower.includes('tercero') ||
    bLower.includes('comisi') ||
    bLower.includes('corredor') ||
    bLower.includes('solo crm') ||
    bLower.includes('off-market') ||
    bLower.includes('alianza')
  );
}

export function isPublicSpecialBadge(badge?: string | null): boolean {
  if (!badge) return false;
  return !isInternalBrokerageBadge(badge);
}

/**
 * Determina de forma infalible si una propiedad es EXCLUSIVAMENTE de alquiler (no venta),
 * examinando de manera cruzada operación, categoría, título, descripción y rango de precio.
 * REGLA DE NEGOCIO OBLIGATORIA: En alquiler puro se suprimen por completo menciones de bancos,
 * cuotas hipotecarias, primas de enganche y gastos legales de traspaso (3.7%).
 */
export function isPropertyRentalOnly(property?: Partial<Property> | null): boolean {
  if (!property) return false;

  if (property.modalidadComercial === 'ALQUILER') {
    return true;
  }
  if (
    property.modalidadComercial === 'COMPRA_FINANCIAMIENTO' ||
    property.modalidadComercial === 'COMPRA_FONDOS_PROPIOS' ||
    property.modalidadComercial === 'ALQUILER_OPCION_COMPRA'
  ) {
    return false;
  }

  const opUpper = String(property.operation || '').trim().toUpperCase();

  // Si explícitamente es Venta y Alquiler (mixto) o tiene opción de compra, NO es alquiler exclusivo
  if (
    opUpper === 'VENTA / ALQUILER' ||
    opUpper === 'VENTA Y ALQUILER' ||
    opUpper.includes('OPCIÓN DE COMPRA') ||
    opUpper.includes('OPCION DE COMPRA')
  ) {
    return false;
  }

  // 1. Operación explícita ALQUILER / RENTA
  if (opUpper === 'ALQUILER' || opUpper === 'RENTA' || opUpper === 'ARRENDAMIENTO') {
    return true;
  }

  // 2. Análisis semántico de Título, Descripción y Categoría
  const title = String(property.title || '').toLowerCase();
  const desc = String(property.description || '').toLowerCase();
  const cat = String(property.category || '').toLowerCase();

  const hasSaleMention =
    title.includes('en venta') ||
    title.includes('se vende') ||
    title.includes('venta de') ||
    title.includes('precio de venta') ||
    desc.includes('precio de venta:');

  const hasRentInTitle =
    title.includes('en alquiler') ||
    title.includes('en renta') ||
    title.includes('se alquila') ||
    title.includes('para alquilar') ||
    title.includes('alquiler') ||
    title.includes('arrendamiento');

  const hasRentInDesc =
    desc.includes('alquiler:') ||
    desc.includes('alquiler mensual') ||
    desc.includes('canon de alquiler') ||
    desc.includes('canon de renta') ||
    desc.includes('depósito:') ||
    desc.includes('deposito:') ||
    desc.includes('#apartamentoenalquiler');

  // Si el título indica alquiler y no es una venta con opción de alquiler
  if (hasRentInTitle && !hasSaleMention) {
    return true;
  }

  // Si la categoría menciona alquiler y no hay mención explícita de venta
  if ((cat.includes('alquiler') || cat.includes('renta')) && !hasSaleMention) {
    return true;
  }

  // Si tiene descripción con canon/depósito de alquiler y precio mensual típico (menor a $15,000 USD)
  const priceUsd = Number(property.priceUsd || 0);
  if (hasRentInDesc && priceUsd > 0 && priceUsd < 15000 && !hasSaleMention) {
    return true;
  }

  return false;
}

/**
 * Determina si una propiedad ofrece ambas modalidades simultáneas: Venta y Alquiler
 */
export function isPropertyHybridSaleRent(property?: Partial<Property> | null): boolean {
  if (!property) return false;
  if (property.modalidadComercial === 'ALQUILER_OPCION_COMPRA') {
    return true;
  }
  if (
    property.modalidadComercial === 'ALQUILER' ||
    property.modalidadComercial === 'COMPRA_FINANCIAMIENTO' ||
    property.modalidadComercial === 'COMPRA_FONDOS_PROPIOS'
  ) {
    return false;
  }
  const opUpper = String(property.operation || '').trim().toUpperCase();
  if (
    opUpper === 'VENTA / ALQUILER' ||
    opUpper === 'VENTA Y ALQUILER' ||
    opUpper.includes('OPCIÓN DE COMPRA') ||
    opUpper.includes('OPCION DE COMPRA')
  ) {
    return true;
  }
  const title = String(property.title || '').toLowerCase();
  return (title.includes('venta') || title.includes('compra')) && (title.includes('alquiler') || title.includes('renta'));
}

export function getLocalizedSpecialBadge(badge?: string, isEn: boolean = false): string {
  if (!badge || isInternalBrokerageBadge(badge)) return '';
  if (!isEn) return badge.trim();
  const trimmed = badge.trim();
  const lower = trimmed.toLowerCase();

  const EXACT_BADGES: Record<string, string> = {
    'nueva captación': 'New Listing',
    'nueva captacion': 'New Listing',
    'nuevo ingreso': 'New Listing',
    'nueva propiedad': 'New Listing',
    'propiedad nueva': 'New Listing',
    'asesoría profesional incluida': 'Certified Advisory Included',
    'asesoria profesional incluida': 'Certified Advisory Included',
    'asesoría profesional': 'Certified Advisory',
    'asesoria profesional': 'Certified Advisory',
    'profesional': 'Certified Advisory',
    'excelente plusvalía': 'High Capital Appreciation',
    'excelente plusvalia': 'High Capital Appreciation',
    'alta plusvalía': 'High Capital Appreciation',
    'alta plusvalia': 'High Capital Appreciation',
    'plusvalía': 'High Appreciation',
    'plusvalia': 'High Appreciation',
    'oportunidad': 'Prime Opportunity',
    'oportunidad única': 'Unique Opportunity',
    'oportunidad unica': 'Unique Opportunity',
    'precio de oportunidad': 'Opportunity Price',
    'exclusiva': 'Exclusive Listing',
    'exclusivo': 'Exclusive Listing',
    'propiedad exclusiva': 'Exclusive Listing',
    'rebajada': 'Reduced Price',
    'precio rebajado': 'Reduced Price',
    'precio negociable': 'Negotiable Price',
    'venta flexible': 'Flexible Terms',
    'condominio con seguridad 24/7': 'Gated Community 24/7 Security',
    'uso de suelo residencial 100%': '100% Residential Zoning',
    'naturaleza & clima fresco': 'Nature & Mountain Climate',
    'naturaleza y clima fresco': 'Nature & Mountain Climate',
    'vista al océano pacífico': 'Pacific Ocean View',
    'vista al oceano pacifico': 'Pacific Ocean View',
    'vista al mar': 'Ocean View',
    'expediente 85%': 'Audit Dossier 85%',
    'expediente 100%': 'Audit Dossier 100%',
  };

  if (EXACT_BADGES[lower]) {
    return EXACT_BADGES[lower];
  }

  if (/^venta o alquiler\s*(.*)$/i.test(trimmed)) {
    return trimmed.replace(/^venta o alquiler/i, 'Sale or Rent').replace(/\/mes/i, '/mo');
  }
  if (/^alquiler\s*(.*)$/i.test(trimmed)) {
    return trimmed.replace(/^alquiler/i, 'Rent').replace(/\/mes/i, '/mo');
  }
  if (/^venta o renta\s*(.*)$/i.test(trimmed)) {
    return trimmed.replace(/^venta o renta/i, 'Sale or Lease').replace(/\/mes/i, '/mo');
  }

  ensureNeuralStorageLoaded();
  const neuralCached = NEURAL_MEMORY_CACHE.get(trimmed);
  if (neuralCached && !hasSpanishOrSpanglish(neuralCached, trimmed)) {
    return neuralCached;
  }

  const sync = autoTranslateToEnglishSync(trimmed);
  if (hasSpanishOrSpanglish(sync, trimmed)) {
    queueBackgroundNeuralTranslation(trimmed);
  }
  return sync;
}

export function getLocalizedProperty(property: Property, language: Language): LocalizedPropertyInfo {
  const isEn = language === 'en';

  // Localized Category
  const catEntry = CATEGORY_MAP[property.category];
  const category = catEntry
    ? (isEn ? catEntry.en : catEntry.es)
    : (property.categoryEn && isEn ? property.categoryEn : property.category);

  // Localized Operation
  const opEntry = OPERATION_MAP[property.operation];
  const operation = opEntry
    ? (isEn ? opEntry.en : opEntry.es)
    : (isEn && property.operation === 'VENTA' ? 'For Sale' : isEn && property.operation === 'ALQUILER' ? 'For Rent' : property.operation);

  // Localized Title
  let title = property.title || '';
  if (isEn && title) {
    ensureNeuralStorageLoaded();
    const rawEsTitle = property.title.trim();
    const storedEnTitle = (property.titleEn || '').trim();

    if (storedEnTitle && !hasSpanishOrSpanglish(storedEnTitle, rawEsTitle)) {
      // Stored titleEn is clean, verified English
      title = storedEnTitle;
    } else if (NEURAL_MEMORY_CACHE.has(rawEsTitle)) {
      title = NEURAL_MEMORY_CACHE.get(rawEsTitle)!;
    } else {
      // Always translate from the clean Spanish title (never from a half-broken Spanglish titleEn)
      title = translatePropertyTitleToEnglish(rawEsTitle);
      if (hasSpanishOrSpanglish(title, rawEsTitle)) {
        queueBackgroundNeuralTranslation(rawEsTitle);
      }
    }
  }

  // Localized Description
  let description = property.description || '';
  if (isEn && description) {
    ensureNeuralStorageLoaded();
    const rawEsDesc = property.description.trim();
    const storedEnDesc = (property.descriptionEn || '').trim();

    if (storedEnDesc && !hasSpanishOrSpanglish(storedEnDesc, rawEsDesc)) {
      // Stored descriptionEn is clean, verified English
      description = storedEnDesc;
    } else if (NEURAL_MEMORY_CACHE.has(rawEsDesc)) {
      description = NEURAL_MEMORY_CACHE.get(rawEsDesc)!;
    } else {
      description = translatePropertyDescriptionToEnglish(rawEsDesc);
      if (hasSpanishOrSpanglish(description, rawEsDesc)) {
        queueBackgroundNeuralTranslation(rawEsDesc);
      }
    }
  }

  // Specs Label 3 (Construcción, Habitables, Terreno, etc.)
  let specsLabel3 = property.specsLabel3 || 'Construcción';
  if (isEn) {
    if (specsLabel3.toLowerCase().includes('constru')) specsLabel3 = 'Built Area';
    else if (specsLabel3.toLowerCase().includes('habit')) specsLabel3 = 'Living Area';
    else if (specsLabel3.toLowerCase().includes('lote') || specsLabel3.toLowerCase().includes('terr')) specsLabel3 = 'Lot Area';
    else if (specsLabel3.toLowerCase().includes('frente')) specsLabel3 = 'Frontage';
    else if (specsLabel3.toLowerCase().includes('fondo')) specsLabel3 = 'Depth';
    else specsLabel3 = 'Specs';
  }

  // Specs Value 3 (Zonificación / Uso de Suelo en Lotes)
  let specsValue3 = property.specsValue3;
  if (isEn && specsValue3) {
    specsValue3 = specsValue3
      .replace(/\bResidencial\b/gi, 'Residential')
      .replace(/\bComercial\b/gi, 'Commercial')
      .replace(/\bMixto\b/gi, 'Mixed-Use')
      .replace(/\bAgr[ií]cola\b/gi, 'Agricultural')
      .replace(/\bIndustrial\b/gi, 'Industrial')
      .replace(/\bTur[ií]stico\b/gi, 'Tourism');
  }

  // Features list
  const rawFeatures = Array.isArray(property.features) ? property.features : [];
  const features = rawFeatures.map((feat, idx) => {
    if (!isEn) return feat;
    const storedFeatEn = property.featuresEn && property.featuresEn[idx] ? property.featuresEn[idx].trim() : '';
    if (storedFeatEn && !hasSpanishOrSpanglish(storedFeatEn, feat)) {
      return storedFeatEn;
    }
    return translateFeatureToEnglish(feat);
  });

  // Localized Location
  let location = property.location || '';
  if (isEn && location) {
    location = location
      .replace(/A (\d+)\s*min(?:utos)?\s*de(?:l)?\s*centro de/gi, '$1 minutes from Downtown')
      .replace(/A (\d+)\s*min(?:utos)?\s*de/gi, '$1 minutes from')
      .replace(/A (\d+)\s*min de/gi, '$1 min from')
      .replace(/Muy cerca de pequeño mundo y zonas francas/gi, 'Close to Pequeño Mundo & Free Trade Zones')
      .replace(/Muy cerca de/gi, 'Very close to')
      .replace(/Cerca de/gi, 'Near')
      .replace(/Condominio/gi, 'Gated Community');
  }

  // Localized Special Badge (filtrando estrictamente metadatos internos de corretaje)
  const specialBadge = property.specialBadge && !isInternalBrokerageBadge(property.specialBadge)
    ? getLocalizedSpecialBadge(property.specialBadge, isEn)
    : undefined;

  return {
    title,
    description,
    category,
    operation,
    specsLabel3,
    specsValue3,
    features,
    ref: property.ref || property.id,
    location,
    specialBadge,
  };
}

export async function translateFeaturesBatchNeural(rawFeatures: string[]): Promise<string[]> {
  if (!rawFeatures || rawFeatures.length === 0) return [];
  ensureNeuralStorageLoaded();

  const allCached = rawFeatures.every((f) => NEURAL_MEMORY_CACHE.has(f.trim()));
  if (allCached) {
    return rawFeatures.map((f) => NEURAL_MEMORY_CACHE.get(f.trim()) || translateFeatureToEnglish(f));
  }

  try {
    const joined = rawFeatures.join('\n');
    const translatedJoined = await translateTextNeuralClient(joined);
    const splitFeats = translatedJoined
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (splitFeats.length === rawFeatures.length) {
      splitFeats.forEach((trans, idx) => {
        saveToNeuralCache(rawFeatures[idx], trans);
      });
      return splitFeats;
    }
  } catch {
    // fallback
  }

  return rawFeatures.map((f) => translateFeatureToEnglish(f));
}

/**
 * React Hook for fully reactive real estate property localization.
 * Guarantees zero Spanglish: synchronously displays best effort or cached English,
 * and if any Spanish remains in EN mode, immediately resolves full neural translation
 * and updates state reactively.
 */
export function useLocalizedProperty(
  property: Property | null | undefined,
  language: Language
): LocalizedPropertyInfo {
  const [localized, setLocalized] = useState<LocalizedPropertyInfo>(() =>
    property
      ? getLocalizedProperty(property, language)
      : {
          title: '',
          description: '',
          category: '',
          operation: '',
          specsLabel3: '',
          features: [],
        }
  );

  useEffect(() => {
    if (!property) return;

    // 1. Immediately apply synchronous localization / cache
    const current = getLocalizedProperty(property, language);
    setLocalized(current);

    if (language !== 'en') return;

    let isCancelled = false;

    // 2. Check if neural translation is needed for title, description, or features
    const rawTitle = (property.title || '').trim();
    const rawDesc = (property.description || '').trim();
    const rawFeatures = property.features || [];

    const needsTitle = rawTitle && hasSpanishOrSpanglish(current.title, rawTitle);
    const needsDesc = rawDesc && hasSpanishOrSpanglish(current.description, rawDesc);
    const needsFeatures =
      rawFeatures.length > 0 &&
      current.features.some((f, idx) => hasSpanishOrSpanglish(f, rawFeatures[idx]));

    if (needsTitle || needsDesc || needsFeatures) {
      const promises: [Promise<string>, Promise<string>, Promise<string[]>] = [
        needsTitle ? translateTextNeuralClient(rawTitle) : Promise.resolve(current.title),
        needsDesc ? translateTextNeuralClient(rawDesc) : Promise.resolve(current.description),
        needsFeatures
          ? translateFeaturesBatchNeural(rawFeatures)
          : Promise.resolve(current.features),
      ];

      Promise.all(promises)
        .then(([cleanTitle, cleanDesc, cleanFeatures]) => {
          if (isCancelled) return;
          setLocalized((prev) => ({
            ...prev,
            title: cleanTitle || prev.title,
            description: cleanDesc || prev.description,
            features: cleanFeatures && cleanFeatures.length > 0 ? cleanFeatures : prev.features,
          }));
        })
        .catch(() => {});
    }

    // 3. Re-sync whenever background translation cache updates
    const onTranslationUpdate = () => {
      if (isCancelled) return;
      setLocalized(getLocalizedProperty(property, language));
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('bbr-translation-updated', onTranslationUpdate);
    }

    return () => {
      isCancelled = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('bbr-translation-updated', onTranslationUpdate);
      }
    };
  }, [
    property?.id,
    property?.title,
    property?.description,
    property?.titleEn,
    property?.descriptionEn,
    property?.features,
    language,
  ]);

  return localized;
}
