import { Property, CommercialListingScheme } from '../types';

/**
 * Clasificación de tres niveles del origen y visibilidad de una propiedad:
 * 1. DIRECTA_AGENCIA: Propiedad propia directa de la agencia (Berman Bienes Raíces, 100% comisión/exclusiva).
 * 2. COLEGAJE_MOSTRAR: Colegaje con corredor colega o red MLS autorizada para mostrar y publicar en web/catálogo.
 * 3. COLEGAJE_NO_MOSTRAR: Colegaje o inventario de terceros que NO está permitido mostrar en web pública (Solo CRM / Confidencial).
 */
export type PropertyOriginCategory =
  | 'DIRECTA_AGENCIA'
  | 'COLEGAJE_MOSTRAR'
  | 'COLEGAJE_NO_MOSTRAR';

/**
 * Determina si una propiedad está bajo esquema de Colegaje / Red MLS compartida o inventario de terceros.
 */
export function isPropertyColegaje(prop?: Property | null): boolean {
  if (!prop) return false;

  // 1. Esquema comercial explícito en propiedad
  if (prop.esquemaComercial === 'COLEGAJE_DIRECTO' || prop.esquemaComercial === 'INTERMEDIACION_TERCEROS') {
    return true;
  }

  // 2. Esquema comercial en expediente del propietario
  if (
    prop.propietario?.esquemaComercial === 'COLEGAJE_DIRECTO' ||
    prop.propietario?.esquemaComercial === 'INTERMEDIACION_TERCEROS'
  ) {
    return true;
  }

  // 3. Tipo de captación compartida con corredor o intermediación
  if (
    prop.propietario?.tipoCaptacion === 'COMPARTIDA_CORREDOR' ||
    prop.propietario?.tipoCaptacion === 'INTERMEDIACION_TERCEROS' ||
    prop.propietario?.esCompartida === true
  ) {
    return true;
  }

  // 4. Corredores colegas asociados registrados
  if (
    Boolean(
      prop.propietario?.corredorAsociadoId ||
      prop.propietario?.nombreCorredorColega ||
      prop.propietario?.empresaCorredorColega ||
      prop.propietario?.terceroAsociadoId ||
      prop.propietario?.nombreTercero
    )
  ) {
    return true;
  }

  // 5. Lista de corredores compartidos
  if (Array.isArray(prop.corredoresCompartidos) && prop.corredoresCompartidos.length > 0) {
    return true;
  }

  // 6. Indicadores MLS heredados
  if (prop.isSharedMls || Boolean(prop.exclusiveBroker)) {
    return true;
  }

  // 7. Fuente de importación externa (portales o webs de otros corredores)
  if (prop.fuenteImportacion && ['ENCUENTRA24', 'FACEBOOK', 'WEB_CORREDOR'].includes(prop.fuenteImportacion)) {
    return true;
  }

  // 8. Si es privado solo CRM con notas de restricción de terceros
  if (
    (prop.visibilidadCatalogo === 'PRIVADO_CRM' || prop.publicarEnWebPublica === false) &&
    Boolean(prop.restriccionPublicacionNotas)
  ) {
    return true;
  }

  return false;
}

/**
 * Obtiene la categoría de origen y visibilidad de la propiedad.
 */
export function getPropertyOriginCategory(prop?: Property | null): PropertyOriginCategory {
  if (!prop) return 'DIRECTA_AGENCIA';

  const isColeg = isPropertyColegaje(prop);

  // Si no es colegaje, es captación directa propia de Berman Bienes Raíces
  if (!isColeg) {
    return 'DIRECTA_AGENCIA';
  }

  // Si es colegaje: evaluar si está permitida para mostrar en web pública o es privada solo CRM
  const isAllowedToShow = prop.publicarEnWebPublica !== false && prop.visibilidadCatalogo !== 'PRIVADO_CRM';

  return isAllowedToShow ? 'COLEGAJE_MOSTRAR' : 'COLEGAJE_NO_MOSTRAR';
}

export function getPropertyCommercialScheme(prop?: Property | null): CommercialListingScheme {
  if (!prop) return 'CAPTACION_DIRECTA';
  if (prop.esquemaComercial) return prop.esquemaComercial;
  if (prop.propietario?.esquemaComercial) return prop.propietario.esquemaComercial;

  if (
    prop.propietario?.tipoCaptacion === 'INTERMEDIACION_TERCEROS' ||
    Boolean(prop.propietario?.terceroAsociadoId || prop.propietario?.nombreTercero)
  ) {
    return 'INTERMEDIACION_TERCEROS';
  }

  if (
    prop.propietario?.tipoCaptacion === 'COMPARTIDA_CORREDOR' ||
    prop.propietario?.esCompartida ||
    Boolean(prop.propietario?.corredorAsociadoId || prop.propietario?.nombreCorredorColega) ||
    (Array.isArray(prop.corredoresCompartidos) && prop.corredoresCompartidos.length > 0) ||
    prop.isSharedMls ||
    Boolean(prop.exclusiveBroker) ||
    (prop.fuenteImportacion && ['ENCUENTRA24', 'FACEBOOK', 'WEB_CORREDOR'].includes(prop.fuenteImportacion))
  ) {
    return 'COLEGAJE_DIRECTO';
  }

  if (prop.propietario?.tipoCaptacion === 'DESARROLLADOR') {
    return 'DESARROLLADOR';
  }

  return 'CAPTACION_DIRECTA';
}

export interface SchemeDisplayInfo {
  label: string;
  badgeText: string;
  badgeClasses: string;
  iconName: string;
  description: string;
}

export function getSchemeDisplayInfo(scheme: CommercialListingScheme, isEn: boolean = false): SchemeDisplayInfo {
  switch (scheme) {
    case 'COLEGAJE_DIRECTO':
      return {
        label: isEn ? 'Co-Brokerage with Partner Agent' : 'Colegaje con Corredor Asociado',
        badgeText: isEn ? '🤝 Shared Co-Brokerage' : '🤝 Colegaje Compartido',
        badgeClasses: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        iconName: 'Handshake',
        description: isEn
          ? 'Shared commission with an associated partner broker.'
          : 'Comisión compartida con un corredor colega asociado.',
      };
    case 'INTERMEDIACION_TERCEROS':
      return {
        label: isEn ? 'Third-Party Intermediation (Tripartite)' : 'Intermediación con Terceros (Tripartito)',
        badgeText: isEn ? '🌐 Partner Inventory' : '🌐 Intermediación Terceros',
        badgeClasses: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
        iconName: 'Globe',
        description: isEn
          ? 'Tripartite transaction involving an associated partner broker and third-party inventory.'
          : 'Negocio tripartito que involucra colega asociado + tercero propietario/inventario.',
      };
    case 'DESARROLLADOR':
      return {
        label: isEn ? 'Developer / Exclusive Project' : 'Desarrollador / Proyecto en Exclusiva',
        badgeText: isEn ? '🏗️ Developer Project' : '🏗️ Proyecto Desarrollador',
        badgeClasses: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
        iconName: 'Building',
        description: isEn
          ? 'Direct commercialization with developer or real estate investment fund.'
          : 'Comercialización directa con desarrollador o fondo de inversión.',
      };
    case 'CAPTACION_DIRECTA':
    default:
      return {
        label: isEn ? 'Direct Exclusive Listing (100% Agency)' : 'Captación Propia Directa (100% Agencia)',
        badgeText: isEn ? '⭐ 100% Direct Listing' : '⭐ 100% Directa',
        badgeClasses: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        iconName: 'Sparkles',
        description: isEn
          ? 'Exclusive direct listing represented directly by our agency.'
          : 'Captación directa exclusiva de nuestra agencia con 100% de la comisión.',
      };
  }
}

/**
 * Obtiene la información visual del badge de origen y visibilidad.
 */
export function getOriginCategoryDisplayInfo(
  category: PropertyOriginCategory,
  agencyName: string = 'Nuestra Agencia',
  isEn: boolean = false
) {
  switch (category) {
    case 'COLEGAJE_MOSTRAR':
      return {
        label: isEn ? 'Shared Co-Brokerage (Public)' : 'Colegaje Compartido (Permitida Mostrar)',
        badgeText: isEn ? '🤝 Co-Brokerage (Public)' : '🤝 Colegaje (Permitida Mostrar)',
        subText: isEn ? 'Allowed to show on web & share' : 'Autorizada para catálogo web y compartir',
        commissionPercent: 2.5,
        badgeClasses: 'bg-emerald-500/85 text-white border-emerald-400',
        pillClasses: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        icon: 'Handshake',
      };
    case 'COLEGAJE_NO_MOSTRAR':
      return {
        label: isEn ? 'Private Co-Brokerage (CRM Only)' : 'Colegaje Privado (Solo CRM / No Mostrar)',
        badgeText: isEn ? '🔒 Private MLS (CRM Only)' : '🔒 Colegaje Privado (Solo CRM)',
        subText: isEn ? 'Off-market / internal CRM only' : 'Inventario interno • Prohibido publicar en web',
        commissionPercent: 2.5,
        badgeClasses: 'bg-rose-900/90 text-rose-200 border-rose-500',
        pillClasses: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
        icon: 'Lock',
      };
    case 'DIRECTA_AGENCIA':
    default:
      return {
        label: isEn ? `Direct ${agencyName}` : `Directa ${agencyName}`,
        badgeText: isEn ? `⭐ Direct ${agencyName}` : `⭐ Directa ${agencyName} (5%)`,
        subText: isEn ? '100% Exclusive direct listing' : 'Captación propia directa 100% exclusiva',
        commissionPercent: 5.0,
        badgeClasses: 'bg-[#D4AF37]/90 text-black border-[#D4AF37]',
        pillClasses: 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30',
        icon: 'Building',
      };
  }
}

/**
 * Determina si una propiedad está habilitada para mostrarse en el Catálogo Público Web.
 * - Si `publicarEnWebPublica === false` o `visibilidadCatalogo === 'PRIVADO_CRM'`, es un inmueble
 *   exclusivo del CRM (Inventario Privado de Terceros / Off-Market) y NO se muestra en la página pública.
 */
export function isPropertyPubliclyVisible(prop?: Property | null): boolean {
  if (!prop) return false;
  if (prop.status === 'inactiva' || prop.status === 'papelera') return false;
  if (prop.publicarEnWebPublica === false || prop.visibilidadCatalogo === 'PRIVADO_CRM') {
    return false;
  }
  return true;
}

/**
 * Evalúa con máxima precisión y eficiencia si una propiedad coincide con un término de búsqueda por ID o Referencia.
 * - Prioriza la referencia de negocio `p.ref` (ej. "BBR-139", "TRE-007", "GUS-001").
 * - Si el usuario busca "BBR", SOLO coinciden las que tienen "BBR" en su `ref` o en su ID comercial corto.
 * - IGNORA estrictamente los prefijos técnicos autogenerados de base de datos como "bbr-custom-" o "prop-custom-"
 *   para evitar que "BBR" coincida con todas las propiedades del sistema indiscriminadamente.
 */
export function isPropertyRefOrIdMatch(
  p: { ref?: string; id?: string } | null | undefined,
  query: string
): boolean {
  if (!p) return false;
  const rawQuery = (query || '').trim();
  if (!rawQuery) return true;

  const normalizeStr = (s: string) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');

  const normQuery = normalizeStr(rawQuery);
  const cleanQuery = normQuery.replace(/[^a-z0-9]/g, '');
  if (!cleanQuery) return true;

  // 1. Coincidencia con la Referencia Comercial visible (p.ref, ej. "BBR-139", "TRE-007", "GUS-001")
  const rawRef = normalizeStr(p.ref || '');
  const cleanRef = rawRef.replace(/[^a-z0-9]/g, '');

  if (cleanRef) {
    if (
      rawRef.includes(normQuery) ||
      rawRef.startsWith(normQuery) ||
      cleanRef.includes(cleanQuery) ||
      cleanRef.startsWith(cleanQuery)
    ) {
      return true;
    }
  }

  // 2. Coincidencia con el ID
  const rawId = normalizeStr(p.id || '');
  const cleanId = rawId.replace(/[^a-z0-9]/g, '');

  // Detectar si el ID es una clave técnica autogenerada ("bbr-custom-179...", "prop-custom-...")
  const isAutoGenerated =
    rawId.startsWith('bbr-custom-') ||
    rawId.startsWith('prop-custom-') ||
    rawId.startsWith('custom-');

  if (isAutoGenerated) {
    // Para claves autogeneradas, solo coincide si el usuario escribió los números/sufijo específicos
    // o el ID exacto completo, pero NUNCA ante prefijos genéricos como "bbr", "custom" o "prop".
    const suffix = rawId.replace(/^(bbr-custom-|prop-custom-|custom-)/, '');
    const cleanSuffix = suffix.replace(/[^a-z0-9]/g, '');
    if (
      cleanQuery !== 'bbr' &&
      cleanQuery !== 'custom' &&
      cleanQuery !== 'prop' &&
      cleanQuery.length >= 3 &&
      (suffix.includes(normQuery) || cleanSuffix.includes(cleanQuery))
    ) {
      return true;
    }
  } else if (cleanId) {
    // Para IDs manuales cortos (ej. "1", "101", "GUS-1", "bbr-101")
    if (
      rawId.includes(normQuery) ||
      rawId.startsWith(normQuery) ||
      cleanId.includes(cleanQuery) ||
      cleanId.startsWith(cleanQuery)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Evalúa si una propiedad coincide con un término de búsqueda multicriterio:
 * - Por ID o Referencia comercial (p.ref, p.id).
 * - Por Título o Título en Inglés (p.title, p.titleEn).
 * - Por Categoría (p.category, ej. "Bodegas", "Casas", "Lotes").
 * - Por Ubicación Geográfica (p.location, p.zone, p.canton, p.distrito, p.provincia).
 * - Por Asesor o Propietario (p.advisorName, p.asesorNombre, p.propietario?.nombre).
 * - Por Términos en la Descripción.
 */
export function matchPropertyGeneralQuery(
  p: Property | null | undefined,
  query: string
): boolean {
  if (!p) return false;
  const rawQuery = (query || '').trim();
  if (!rawQuery) return true;

  // 1. Coincidencia directa por ID o Ref comercial
  if (isPropertyRefOrIdMatch(p, rawQuery)) return true;

  const normalizeStr = (s: string) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const normQuery = normalizeStr(rawQuery);

  // 2. Coincidencia por Título
  const title = normalizeStr(p.title || '');
  const titleEn = normalizeStr(p.titleEn || '');
  if (title.includes(normQuery) || titleEn.includes(normQuery)) return true;

  // 3. Coincidencia por Categoría
  const category = normalizeStr(p.category || '');
  if (category.includes(normQuery)) return true;

  // 4. Coincidencia por Ubicación / Geografía
  const locPool = normalizeStr(`${p.location || ''} ${p.zone || ''} ${p.canton || ''} ${p.distrito || ''} ${p.provincia || ''}`);
  if (locPool.includes(normQuery)) return true;

  // 5. Coincidencia por Contacto / Asesor
  const contactPool = normalizeStr(`${p.advisorName || ''} ${p.asesorNombre || ''} ${p.propietario?.nombre || ''} ${p.propietario?.notasConfidenciales || ''}`);
  if (contactPool.includes(normQuery)) return true;

  // 6. Coincidencia por Descripción
  if (normQuery.length >= 4) {
    const desc = normalizeStr(p.description || '');
    if (desc.includes(normQuery)) return true;
  }

  return false;
}

export interface ParsedPriceQuery {
  min: number;
  max: number;
  target?: number;
  isRange: boolean;
  currency?: 'USD' | 'CRC' | null;
}

/**
 * Parsea un token individual de precio (ej. "100.000.000 colones", "150M", "200k", "1.5M", "1300", "$200,000").
 */
function parseSinglePriceToken(raw: string): { value: number; currency?: 'USD' | 'CRC' | null } | null {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return null;

  let currency: 'USD' | 'CRC' | null = null;
  if (/colones?|crc|¢|₡/i.test(s)) currency = 'CRC';
  else if (/d[oó]lares?|usd|\$/i.test(s)) currency = 'USD';

  let multiplier = 1;
  if (/millones?|mill[oó]n|mdp|(?:\d|\b)m(?:$|\s)/i.test(s)) {
    multiplier = 1000000;
  } else if (/\bmil\b|(?:\d|\b)k(?:$|\s)/i.test(s)) {
    multiplier = 1000;
  }

  // Limpiar palabras de moneda y multiplicadores
  let clean = s
    .replace(/colones?|crc|¢|₡/gi, '')
    .replace(/d[oó]lares?|usd|\$/gi, '')
    .replace(/millones?|mill[oó]n|mdp/gi, '')
    .replace(/\bmil\b/gi, '')
    .replace(/(?<=\d)\s*[mk](?!\w)/gi, '')
    .trim();

  if (multiplier > 1) {
    clean = clean.replace(',', '.');
    const n = parseFloat(clean);
    if (!isNaN(n) && n > 0) {
      return { value: Math.round(n * multiplier), currency };
    }
  } else {
    // Manejo inteligente de separadores de miles vs decimales en español
    const dotsCount = (clean.match(/\./g) || []).length;
    const commasCount = (clean.match(/,/g) || []).length;
    if (dotsCount > 1 || commasCount > 1) {
      clean = clean.replace(/[.,]/g, '');
    } else if (dotsCount === 1) {
      const parts = clean.split('.');
      if (parts[1].length === 3) clean = parts[0] + parts[1]; // separador de miles: 100.000 -> 100000
      else clean = parts[0] + '.' + parts[1];
    } else if (commasCount === 1) {
      const parts = clean.split(',');
      if (parts[1].length === 3) clean = parts[0] + parts[1]; // separador de miles: 100,000 -> 100000
      else clean = parts[0] + '.' + parts[1];
    }
    const n = parseFloat(clean);
    if (!isNaN(n) && n > 0) {
      return { value: n, currency };
    }
  }

  return null;
}

/**
 * Parsea una consulta de precio o rango ingresada por el usuario:
 * - "entre 100.000.000 colones y 150.000.000 colones"
 * - "entre 100.000.000 y 150.000.000"
 * - "100.000.000 a 150.000.000"
 * - "100.000.000 - 150.000.000"
 * - "100M a 150M"
 * - "entre 100 millones y 150 millones"
 * - "entre 200.000 y 350.000 dolares"
 * - "200k - 350k"
 * - "$200,000 - $350,000"
 * - "1300", "100.000.000", "1.5M usd"
 */
export function parsePriceQuery(query: string): ParsedPriceQuery | null {
  const q = (query || '').trim();
  if (!q) return null;

  let globalCurrency: 'USD' | 'CRC' | null = null;
  if (/colones?|crc|¢|₡/i.test(q)) globalCurrency = 'CRC';
  else if (/d[oó]lares?|usd|\$/i.test(q)) globalCurrency = 'USD';

  // 1. Detección de patrones de rango:
  // "entre X y Y"
  let rangeMatch = q.match(/^entre\s+(.+?)\s+y\s+(.+)$/i);
  if (!rangeMatch) {
    // "de X a Y" o "X a Y" o "X hasta Y" o "X - Y" o "X – Y" o "X — Y"
    rangeMatch = q.match(/^(?:de\s+)?(.+?)\s+(?:a|hasta|[-–—])\s+(.+)$/i);
  }

  if (rangeMatch) {
    const t1 = parseSinglePriceToken(rangeMatch[1]);
    const t2 = parseSinglePriceToken(rangeMatch[2]);
    if (t1 && t2) {
      const currency = t1.currency || t2.currency || globalCurrency;
      const min = Math.min(t1.value, t2.value);
      const max = Math.max(t1.value, t2.value);
      return {
        isRange: true,
        min,
        max,
        currency,
      };
    }
  }

  // 2. Detección de valor individual único (con tolerancia aproximada de ±25%)
  const single = parseSinglePriceToken(q);
  if (single) {
    const currency = single.currency || globalCurrency;
    return {
      isRange: false,
      target: single.value,
      min: Math.round(single.value * 0.75),
      max: Math.round(single.value * 1.25),
      currency,
    };
  }

  return null;
}

/**
 * Filtra si una propiedad coincide con un monto aproximado o rango en USD o Colones.
 */
export function matchPropertyApproxPrice(
  p: Property,
  query: string,
  exchangeRate: number = 455
): boolean {
  if (!p) return false;
  const raw = (query || '').trim();
  if (!raw) return true;

  const parsed = parsePriceQuery(raw);
  if (!parsed) return true;

  const rate = exchangeRate > 0 ? exchangeRate : 455;
  const pricesUsd: number[] = [];
  const pricesCrc: number[] = [];

  const addPrice = (usd?: number, crc?: number) => {
    if (typeof usd === 'number' && usd > 0) {
      pricesUsd.push(usd);
      pricesCrc.push(Math.round(usd * rate));
    }
    if (typeof crc === 'number' && crc > 0) {
      pricesCrc.push(crc);
      pricesUsd.push(Math.round(crc / rate));
    }
  };

  addPrice(p.priceUsd, p.priceCrc);
  addPrice(p.rentPriceUsd, p.rentPriceCrc);
  addPrice(p.rentUsd, p.rentCrc);
  if (p.originalCurrency === 'CRC') {
    addPrice(undefined, p.originalPrice);
  } else if (p.originalCurrency === 'USD') {
    addPrice(p.originalPrice, undefined);
  }

  const { min, max, currency } = parsed;

  // Si la búsqueda especificó explícitamente COLONES o el monto mínimo es >= 5,000,000 (claramente colones en CR):
  if (currency === 'CRC' || (currency === null && min >= 5000000)) {
    // 1. Evaluar contra precios en Colones
    if (pricesCrc.some((price) => price >= min && price <= max)) {
      return true;
    }
    // 2. Evaluar contra precios en USD convertidos al TC
    const minUsd = min / rate;
    const maxUsd = max / rate;
    if (pricesUsd.some((price) => price >= minUsd && price <= maxUsd)) {
      return true;
    }
    return false;
  }

  // Si la búsqueda especificó explícitamente DÓLARES o el monto máximo es <= 2,000,000 sin especificar moneda:
  if (currency === 'USD' || (currency === null && max <= 2000000)) {
    // 1. Evaluar contra precios en USD
    if (pricesUsd.some((price) => price >= min && price <= max)) {
      return true;
    }
    // 2. Evaluar contra precios en CRC convertidos al TC
    const minCrc = min * rate;
    const maxCrc = max * rate;
    if (pricesCrc.some((price) => price >= minCrc && price <= maxCrc)) {
      return true;
    }
    return false;
  }

  // Fallback general (rango intermedio entre 2M y 5M sin moneda):
  if (pricesUsd.some((price) => price >= min && price <= max)) return true;
  if (pricesCrc.some((price) => price >= min && price <= max)) return true;
  if (pricesUsd.some((price) => price >= min / rate && price <= max / rate)) return true;
  if (pricesCrc.some((price) => price >= min * rate && price <= max * rate)) return true;

  return false;
}

/**
 * Filtra si una propiedad coincide con la ubicación geográfica indicada (Provincia, Cantón, Distrito).
 * Es resiliente ante variaciones ortográficas, tildes y datos combinados en p.location o p.zone.
 */
export function matchPropertyLocation(
  p: Property,
  provincia?: string,
  canton?: string,
  distrito?: string
): boolean {
  if (!p) return false;

  const normalize = (s: string) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const propProv = normalize(p.provincia || '');
  const propCanton = normalize(p.canton || '');
  const propDistrito = normalize(p.distrito || '');
  const propLocation = normalize(p.location || '');
  const propZone = normalize(p.zone || '');
  const propTitle = normalize(p.title || '');
  const propDesc = normalize(p.description || '');

  const fullLocationPool = `${propProv} ${propCanton} ${propDistrito} ${propLocation} ${propZone} ${propTitle} ${propDesc}`;

  // 1. Filtro Provincia
  if (provincia && provincia !== 'Todas' && provincia.trim() !== '') {
    const provTerm = normalize(provincia);
    const matchesProv =
      propProv === provTerm ||
      propProv.includes(provTerm) ||
      fullLocationPool.includes(provTerm);
    if (!matchesProv) return false;
  }

  // 2. Filtro Cantón
  if (canton && canton !== 'Todos' && canton.trim() !== '') {
    const cantonTerm = normalize(canton);
    const matchesCanton =
      propCanton === cantonTerm ||
      propCanton.includes(cantonTerm) ||
      fullLocationPool.includes(cantonTerm);
    if (!matchesCanton) return false;
  }

  // 3. Filtro Distrito
  if (distrito && distrito !== 'Todos' && distrito.trim() !== '') {
    const distTerm = normalize(distrito);
    const matchesDist =
      propDistrito === distTerm ||
      propDistrito.includes(distTerm) ||
      fullLocationPool.includes(distTerm);
    if (!matchesDist) return false;
  }

  return true;
}
