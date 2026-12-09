import { Property } from '../types';
import { analyzePropertyTypology } from './propertyTypology';
import { autoTranslateToEnglishSync } from '../services/brandAutoTranslationService';

/**
 * Frases genéricas heredadas que nunca deben mostrarse como características estáticas.
 */
const LEGACY_STATIC_PLACEHOLDERS = new Set([
  'diseno funcional con excelente iluminacion y ventilacion natural',
  'plano catastrado visado y documentacion registral al dia',
  'acabados de alta durabilidad y distribucion eficiente',
  'disponibilidad de agua potable electricidad y fibra optica',
  'ubicacion estrategica en zona de alta plusvalia',
  'contemporary and efficient design with natural lighting',
  'functional design with natural lighting and cross ventilation',
  'municipally endorsed cadastral plan and clear title',
  'municipally endorsed cadastral survey and clear title',
  'high grade finishes and optimal spatial distribution',
  'high durability finishes and optimal layout',
  'potable water power grid and fiber optic internet availability',
  'potable water electricity and fiber optic internet availability',
  'strategic location in high capital appreciation area',
  'strategic high appreciation location in costa rica',
]);

/**
 * Encabezados de sección cuyos ítems internos NO son características positivas del inmueble
 * (reparaciones pendientes, tablas financieras/escenarios, precios, entrega o cierre de contacto).
 */
const EXCLUDED_SECTION_HEADER_RE =
  /^(?:[^\p{L}\p{N}]*)(mejoras\s+por\s+realizar|trabajos\s+pendientes|reparaciones|detalles\s+pendientes|(?:tres\s+|posibles\s+)?escenarios?\s+de\s+alquiler|precio\s+y\s+condiciones|condiciones\s+(?:de\s+alquiler|del\s+contrato|comerciales|financieras)|disponibilidad\s+y\s+entrega|contacto|informaci[oó]n\s+de\s+contacto|ubicaci[oó]n\s+estrat[eé]gica\s+y\s+disponibilidad|ideal\s+para|por\s+qu[eé]\s+(?:vale\s+la\s+pena|es\s+buena\s+inversi[oó]n))\b/iu;

/**
 * Encabezados de sección cuyas líneas hijas SÍ representan atributos reales del inmueble,
 * pero el encabezado en sí NO debe agregarse como característica.
 */
const FEATURE_SECTION_HEADER_RE =
  /^(?:[^\p{L}\p{N}]*)(caracter[ií]sticas(?:\s+principales|\s+del\s+inmueble|\s+del\s+terreno|\s+de\s+la\s+propiedad|\s+generales)?|distribuci[oó]n(?:\s+y\s+caracter[ií]sticas|\s+arquitect[oó]nica)?|amenidades(?:\s+y\s+seguridad)?(?:\s+del\s+condominio)?|[aá]reas?\s+(?:comunes|sociales?(?:\s*\d+)?|exteriores)|amplias\s+[aá]reas\s+sociales\s+y\s+exteriores|casa\s+(?:principal|\d+)(?:\s*\|\s*[\d.,]+\s*m[²2])?|segunda\s+casa(?:\s*\|\s*[\d.,]+\s*m[²2])?|apartamento(?:\s+independiente)?|espacio\s+adicional[^\n:]*|riqueza\s+(?:agr[ií]cola|forestal|natural)[^\n:]*|infraestructura\s+y\s+facilidades|usos?\s+y\s+potencial\s+de\s+desarrollo|uso\s+potencial[^\n:]*|potencial\s+de\s+(?:uso|desarrollo)[^\n:]*|naturaleza\s+y\s+conectividad|ventajas\s+de\s+la\s+ubicaci[oó]n|ubicaci[oó]n\s+y\s+entorno|detalles\s+t[eé]cnicos|especificaciones)\s*:?$/iu;

/**
 * Detecta si una línea inicia con llamada de contacto / firma del corredor (cierra la lectura de atributos).
 */
const CONTACT_FOOTER_TRIGGER_RE =
  /(?:📲|☎️|📞|whatsapp|escr[ií]b[ae](?:me|nos)?|cont[aá]ct[ae](?:me|nos)?|agend[ae]\s+(?:su|una|tu)|¿\s*quer[eé]s\s+coordinar\s+visita|\bsoy\s+[a-záéíóúñ]+\s+[a-záéíóúñ]+|\b\d{4}[-\s‑]?\d{4}\b)/iu;

/**
 * Detecta si una línea inicia con viñeta, check o emoji descriptivo de atributo.
 */
const BULLET_OR_EMOJI_PREFIX_RE =
  /^\s*(?:[✔✅☑✓•▪▫◦➤➢➔➡👉\-*·]+|(?:✔️|☑️|🛏️?|🛌|🚿|🛁|🚻|🚽|🍽️?|🍳|🚗|🚙|🅿️?|💧|🚰|💡|⚡|🔌|🏥|🏫|🏖️?|🌊|⛰️?|🌋|🌅|🐾|🐶|🏢|🏬|🏭|🛍️?|🛡️?|🔒|📹|📏|📐|🏗️?|🏡|🏠|🔑|🏊|🏋️?|🎾|⚽|🌞|❄️?|🌬️?|📶|🌐|🛣️?|🚜|🐄|🐎|🥭|🌳|🌲|🌴|🌿|🌱))\s*/u;

/**
 * Líneas que deben descartarse siempre como característica (precios, rentas, ROI, asesoría comercial, CTAs, hashtags).
 */
const NON_FEATURE_LINE_RE =
  /(?:\bprecio\b|\balquiler\s*(?:mensual|aproximado|rebajado|:)|\brenta\s*mensual\b|\bdep[oó]sito\b|\bcuota\s*(?:de\s*mantenimiento|condominal)\b|\biva\b|\broi\b|\badr\b|\bingreso\s*bruto\b|\bplusval[ií]a\s*proyectada\b|\bocupaci[oó]n\s*promedio\b|\bpagos?\s+en\s+d[oó]lares\b|\bescenarios?\s+ilustrativos?\b|\brebaja\s+de\b|\bno\s+contempla\s+nuevas\s+negociaciones\b|\bdesocuparla\b|whatsapp|escr[ií]b[ae](?:me|nos)?|cont[aá]ct[ae](?:me|nos)?|agend[ae]\s+(?:su|una|tu)|coordin[ae](?:r)?\s+(?:su|una|tu)|ll[aá]m[ae](?:me|nos)?|\bsoy\s+[a-záéíóúñ]+\s+[a-záéíóúñ]+|asesor(?:a)?\s+inmobiliari[oa]|\bberman\s+l[oó]pez\b|\ble\s+asesoramos\b|\ble\s+acompa[ñn]amos\b|\bimagine\s+(?:dise[ñn]ar|su\s+proyecto|abrir)\b|\bcree\s+un\s+lugar\s+donde\b|\bun\s+lugar\s+para\s+imaginar\b|\bespacio\s+para\s+dar\s+forma\s+a\s+su\s+proyecto\b|\binversionistas\s+que\s+buscan\b|\bquienes\s+buscan\s+un\s+activo\b|\b\d{4}[-\s‑]?\d{4}\b|#[\p{L}\p{N}_]{3,})/iu;

/**
 * Detecta montos monetarios explícitos ($, ₡, ¢, USD, millones, /m²) para no listar precios como amenidades.
 */
const CURRENCY_AMOUNT_RE =
  /(?:(?:\bUS\$|\$|₡|¢)\s*\d|\b\d[\d.,]*\s*(?:usd|colones|millones)\b|\/\s*m[²2]\b|\b\d{2,3}(?:[.,]\d{3}){2,}\b)/i;

/**
 * Líneas puramente redundantes con la ficha superior (solo área total o solo ubicación genérica).
 */
const REDUNDANT_BARE_SPEC_RE =
  /^(?:[aá]rea(?:\s+total|\s+de\s+lote|\s+de\s+terreno|\s+de\s+construcci[oó]n|\s+construida)?|lote|terreno|construcci[oó]n|extensi[oó]n)\s*:?\s*[\d.,]+\s*(?:m[²2]|metros(?:\s+cuadrados)?|ha|hect[aá]reas?)\.?\s*$/i;

const BARE_LOCATION_LABEL_RE = /^(?:ubicaci[oó]n|localizaci[oó]n)\s*:\s*[^.,;]{3,65}\.?\s*$/i;

/**
 * Vocabulario inmobiliario para reconocer líneas cortas sin viñeta (ej. BBR-009, BBR-007).
 */
const STANDALONE_ATTRIBUTE_VOCAB_RE =
  /\b(habitaci[oó]n|habitaciones|cuartos?|dormitorios?|ba[ñn]os?|parqueos?|cocheras?|estacionamientos?|garajes?|sala|comedor|cocina|desayunador|isla|terraza|balc[oó]n|jard[ií]n|patio|corredor|azotea|mezzanine|oficinas?|teletrabajo|estudio|bodegas?|almacenamiento|cuarto\s+de\s+pilas|lavander[ií]a|cuarto\s+de\s+servicio|walk[\s-]?in\s+closet|closet|piscinas?|jacuzzi|rancho|bbq|parrilla|seguridad|acceso\s+controlado|c[aá]maras|adoqu[ií]n|subterr[aá]nea|canchas?|juegos\s+infantiles|playground|sal[oó]n\s+de\s+eventos|casa\s+club|gimnasio|coworking|senderos|frente|fondo|altura|losa|and[eé]n|racks|cortinas|rociadores|incendios|trif[aá]sica|220\s*v|showroom|uso\s+de\s+suelo|uso\s+mixto|uso\s+comercial|agua|nacientes?|pozo|r[ií]o|quebrada|electricidad|el[eé]ctrica|fibra\s+[oó]ptica|internet|topograf[ií]a|plan[oa]|ondulad[oa]|calle\s+p[uú]blica|carretera|caminos|lastre|asfaltad[oa]|playas?|mar|oc[eé]ano|vistas?|monta[ñn]as?|valle|[aá]rboles|frutales|maderables|teca|mango|pochote|ganader[ií]a|ganadero|agr[ií]cola|forestal|pasto|acabados|porcelanato|granito|cuarzo|madera|tanque|cisterna|filtro|paneles\s+solares|aire\s+acondicionado|a\/c|amueblad[oa]|equipad[oa]|l[ií]nea\s+blanca|mascotas|pet[\s-]?friendly|una\s+planta|dos\s+plantas|un\s+solo\s+nivel|primer\s+piso|segundo\s+piso|independientes?|impuestos\s+al\s+d[ií]a|plano\s+visado|estudio\s+registral|cerca\s+de|cercanos?|minutos\s+de|metros\s+de|frente\s+a|anfiteatro)\b/i;

/**
 * Palabras exclusivas de interior residencial que NO aplican a un lote puro sin construcción.
 */
const INCOMPATIBLE_WITH_PURE_LOT_RE =
  /\b(habitaci[oó]n|habitaciones|alcobas?|dormitorios?|cuarto\s+de\s+pilas|walk[\s-]?in\s+closet|cocina\s+con|sobre\s+de\s+granito|sobre\s+de\s+cuarzo|sala\s+de\s+tv|desayunador|amueblad[oa]|l[ií]nea\s+blanca)\b/i;

function normalizeKey(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function isAllCapsHeading(str: string): boolean {
  const lettersOnly = str.replace(/[^\p{L}]/gu, '');
  if (lettersOnly.length < 6) return false;
  return lettersOnly === lettersOnly.toUpperCase();
}

function cleanFeatureText(raw: string): string {
  let cleaned = raw
    .replace(BULLET_OR_EMOJI_PREFIX_RE, '')
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s•·\-–—:¡!]+/gu, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D¡!]+$/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Si tiene varias oraciones largas, conservar la primera oración técnica concisa
  if (cleaned.length > 105 && cleaned.includes('. ')) {
    const firstSentence = cleaned.split('. ')[0].trim();
    if (firstSentence.length >= 18 && firstSentence.length <= 115) {
      cleaned = firstSentence;
    }
  }

  cleaned = cleaned.replace(/[.;,]+\s*$/, '').trim();

  if (cleaned.length > 118) {
    const sub = cleaned.slice(0, 115);
    const clauseBreak = Math.max(sub.lastIndexOf(';'), sub.lastIndexOf('. '), sub.lastIndexOf(', '));
    if (clauseBreak >= 45) {
      cleaned = sub.slice(0, clauseBreak).trim();
    } else {
      const wordBreak = sub.lastIndexOf(' ');
      cleaned = (wordBreak > 50 ? sub.slice(0, wordBreak) : sub).trim() + '…';
    }
  }

  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function isMarketingQuestionOrFiller(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('¿') || trimmed.endsWith('?')) return true;
  if (trimmed.startsWith('¡') && trimmed.endsWith('!')) return true;
  if (trimmed.endsWith(':')) return true;
  if (isAllCapsHeading(trimmed)) return true;
  if (
    /^(conozca\s+esta|descubra\s+esta|te\s+presento|te\s+ofrezco|le\s+presentamos|imagine\s+|si\s+buscas?|si\s+sue[ñn]as?|oportunidad\s+[uú]nica|excelente\s+oportunidad|en\s+venta\s+desde|disponibles?\s+en\s+las\s+unidades|tambi[eé]n\s+le\s+asesoramos|le\s+acompa[ñn]amos)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Extrae características contextuales mediante patrones específicos sobre prosa continua
 * (solo agrega lo que realmente aparece mencionado en el texto y aún no fue capturado).
 */
function extractFromProseByContext(
  fullText: string,
  isPureLot: boolean,
  isIndustrialOrCommercial: boolean,
  existingJoinedNorm: string
): string[] {
  const found: string[] = [];
  const text = fullText.replace(/\s+/g, ' ');
  const hasConcept = (re: RegExp) => re.test(existingJoinedNorm);

  // --- 1. REGLAS PARA LOTES, TERRENOS Y FINCAS ---
  if (!hasConcept(/\bfrente\b/)) {
    const frontKmMatch = text.match(
      /(\d+(?:[.,]\d+)?\s*(?:km|kil[oó]metros?|m|metros?)\s+de\s+frente(?:\s+a\s+(?:calle|carretera)\s+p[uú]blica)?)/i
    );
    const frontLabelMatch = text.match(/\bfrente\s*(?:de|:)\s*(\d+(?:[.,]\d+)?\s*(?:m|metros?|km))\b/i);
    if (frontKmMatch) {
      found.push(frontKmMatch[1]);
    } else if (frontLabelMatch) {
      found.push(`Frente de ${frontLabelMatch[1]}`);
    } else if (/frente\s+a\s+(?:calle|carretera)\s+p[uú]blica/i.test(text)) {
      found.push('Frente a calle pública');
    }
  }

  if (!hasConcept(/\bfondo\b/)) {
    const depthMatch = text.match(/\bfondo\s*(?:de|:)\s*(\d+(?:[.,]\d+)?\s*(?:m|metros?))\b/i);
    if (depthMatch) {
      found.push(`Fondo de ${depthMatch[1]}`);
    }
  }

  if (!hasConcept(/\b(topografia|plano|plana|ondulad)\b/)) {
    const topoMatch = text.match(
      /\b(topograf[ií]a\s+(?:completamente\s+plana|pr[aá]cticamente\s+plana|plana|ondulada|semi[\s-]?plana|quebrada)|terreno\s+(?:completamente\s+plano|pr[aá]cticamente\s+plano|plano|ondulado))\b/i
    );
    if (topoMatch) {
      found.push(topoMatch[1]);
    }
  }

  if (!hasConcept(/\buso\s+(de\s+suelo|mixto|comercial|industrial)\b/)) {
    const zoningMatch = text.match(
      /\b(uso\s+de\s+suelo\s+(?:mixto|comercial(?:\s+e\s+industrial)?|residencial|industrial|agr[ií]cola|tur[ií]stico)|terrenos?\s+de\s+uso\s+(?:mixto|comercial|residencial|industrial))\b/i
    );
    if (zoningMatch) {
      found.push(zoningMatch[1]);
    }
  }

  if (!hasConcept(/\b(agua|pozo|naciente)\b/)) {
    if (/disponibilidad\s+de\s+agua(?:\s+potable)?|carta\s+de\s+agua/i.test(text)) {
      found.push('Disponibilidad de agua');
    } else if (/fuentes?\s+de\s+agua|nacientes?\s+de\s+agua/i.test(text)) {
      found.push('Fuentes naturales de agua en la propiedad');
    }
  }

  if (!hasConcept(/\b(electrica|electricidad|energia)\b/)) {
    if (/disponibilidad\s+el[eé]ctrica|energ[ií]a\s+el[eé]ctrica|servicios?\s+instalados/i.test(text)) {
      found.push('Disponibilidad de energía eléctrica');
    }
  }

  if (!hasConcept(/\b(lastre|asfaltad)\b/)) {
    if (/acceso\s+por\s+calle\s+de\s+lastre/i.test(text)) {
      found.push('Acceso por calle de lastre');
    } else if (/acceso\s+asfaltado|calle\s+asfaltada/i.test(text)) {
      found.push('Acceso por calle asfaltada');
    }
  }

  if (!hasConcept(/\bcaminos\s+internos\b/) && /caminos?\s+internos?(?:\s+establecidos)?/i.test(text)) {
    found.push('Caminos internos establecidos');
  }

  if (!hasConcept(/\bvista/)) {
    const viewMatch = text.match(
      /\b(vistas?\s+(?:espectaculares\s+|panor[aá]micas?\s+)?(?:al\s+oc[eé]ano(?:\s*,\s*al\s+valle\s+y\s+a\s+las\s+monta[ñn]as)?|al\s+mar|a\s+la\s+playa|a\s+las?\s+monta[ñn]as?|al\s+valle|al\s+r[ií]o))\b/i
    );
    if (viewMatch) {
      found.push(viewMatch[1]);
    }
  }

  if (!hasConcept(/\b(ganaderia|ganadero|pasto)\b/) && /lote\s+ganadero|ideal\s+para\s+ganader[ií]a|pasto\s+de\s+alta\s+productividad/i.test(text)) {
    found.push('Apto para ganadería y actividades productivas');
  }
  if (!hasConcept(/\bforestal\b/) && /potencial\s+agr[ií]cola\s+y\s+forestal/i.test(text)) {
    found.push('Potencial agrícola y forestal');
  }
  if (!hasConcept(/\bturistico/) && /proyectos?\s+comerciales?,\s*residenciales?\s+o\s+tur[ií]sticos?/i.test(text)) {
    found.push('Apto para desarrollo comercial, residencial o turístico');
  }

  // --- 2. REGLAS PARA BODEGAS Y COMERCIALES ---
  if (isIndustrialOrCommercial) {
    if (!hasConcept(/\baltura\b/)) {
      const heightMatch = text.match(
        /\b(altura\s+(?:libre|de\s+techo)\s*(?:de|:)?\s*\d+(?:[.,]\d+)?\s*m(?:\s*\(m[aá]xima\s+de\s+\d+(?:[.,]\d+)?\s*m\))?)/i
      );
      if (heightMatch) found.push(heightMatch[1]);
    }
    if (!hasConcept(/\blosa\b/) && /losa\s+industrial(?:\s+apta\s+para\s+racks|\s+de\s+alto\s+desempe[ñn]o)?/i.test(text)) {
      const slabMatch = text.match(/\b(losa\s+industrial(?:\s+apta\s+para\s+racks|\s+de\s+alto\s+desempe[ñn]o)?)/i);
      if (slabMatch) found.push(slabMatch[1]);
    }
    if (!hasConcept(/\banden\b/) && /\band[eé]n(?:\s+de\s+carga)?\b/i.test(text)) {
      found.push('Andén de carga y descarga');
    }
    if (!hasConcept(/\bfrente\s+comercial\b/) && /\bfrente\s+comercial\b/i.test(text)) {
      found.push('Exposición con frente comercial');
    }
    if (!hasConcept(/\bmezzanine\b/) && /\bmezzanine\b/i.test(text)) {
      found.push('Área de mezzanine');
    }
    if (!hasConcept(/\b(incendios|rociadores)\b/) && /detecci[oó]n\s+de\s+incendios|rociadores/i.test(text)) {
      found.push('Sistema contra incendios');
    }
    if (!hasConcept(/\boperar|inmediata\b/) && /disponibilidad\s+inmediata|entrega\s+inmediata|listas?\s+para\s+operar/i.test(text)) {
      found.push('Lista para operar / disponibilidad inmediata');
    }
  }

  // --- 3. REGLAS RESIDENCIALES (SOLO SI NO ES LOTE PURO) ---
  if (!isPureLot && !isIndustrialOrCommercial) {
    if (!hasConcept(/\b(planta|plantas|nivel|niveles)\b/)) {
      if (/\b(una\s+sola\s+planta|una\s+planta|un\s+solo\s+nivel)\b/i.test(text)) {
        found.push('Distribución en una sola planta');
      } else if (/\b(dos\s+plantas|2\s+plantas|dos\s+niveles|2\s+niveles)\b/i.test(text)) {
        found.push('Construcción de dos plantas');
      }
    }

    if (!hasConcept(/\bindependientes?\b/) && /dos\s+viviendas\s+independientes|casa\s*\+\s*apartamento|dos\s+casas/i.test(text)) {
      found.push('Dos unidades habitacionales independientes');
    }

    if (!hasConcept(/\bprincipal\b/) && /principal\s+con\s+ba[ñn]o(?:\s+completo)?(?:\s+y\s+walk[\s-]?in\s+closet)?/i.test(text)) {
      const m = text.match(/(habitaci[oó]n\s+principal\s+con\s+ba[ñn]o(?:\s+completo)?(?:\s+y\s+walk[\s-]?in\s+closet)?)/i);
      found.push(m ? m[1] : 'Habitación principal con baño privado');
    }

    if (!hasConcept(/\bazotea\b/) && (/salida\s+a\s+azotea|\bazotea\b/i.test(text))) {
      found.push('Acceso a azotea');
    }
    if (!hasConcept(/\bpiscina\b/)) {
      if (/\bpiscina\s+privada\b/i.test(text)) {
        found.push('Piscina privada');
      } else if (/\bpiscina\b/i.test(text)) {
        found.push('Área de piscina');
      }
    }
    if (!hasConcept(/\bterraza\b/) && /\bterraza(?:\s+cubierta|\s+techada|\s+con\s+[aá]rea\s+bbq)?\b/i.test(text)) {
      const tm = text.match(/\b(terraza(?:\s+cubierta|\s+techada|\s+con\s+[aá]rea\s+bbq)?)\b/i);
      if (tm) found.push(tm[1]);
    }
    if (!hasConcept(/\bjardin\b/) && /\bjard[ií]n(?:\s+trasero|\s+privado|\s+amplio)?\b/i.test(text)) {
      const jm = text.match(/\b(jard[ií]n(?:\s+trasero|\s+privado|\s+amplio)?)\b/i);
      if (jm) found.push(jm[1]);
    }
    if (!hasConcept(/\bpatio\b/) && /\bpatio(?:\s+con\s+arbolitos|\s+propio|\s+trasero|\s+amplio)?\b/i.test(text)) {
      const pm = text.match(/\b(patio(?:\s+con\s+arbolitos|\s+propio|\s+trasero|\s+amplio)?)\b/i);
      if (pm) found.push(pm[1]);
    }
    if (!hasConcept(/\b(pilas|lavado|lavanderia)\b/) && (/\bcuarto\s+de\s+pilas\b|\b[aá]rea\s+de\s+lavado\b|\blavander[ií]a\b/i.test(text))) {
      found.push('Cuarto de pilas / área de lavado');
    }
    if (!hasConcept(/\b(oficina|teletrabajo)\b/) && (/\boficina\b|trabajar\s+desde\s+casa|\bteletrabajo\b/i.test(text))) {
      found.push('Espacio para oficina / teletrabajo');
    }
    if (!hasConcept(/\bamueblad/) && /\bamueblad[oa]\b/i.test(text)) {
      found.push('Propiedad amueblada');
    }
    if (!hasConcept(/\b(mascota|pet|perros)\b/) && /acepta\s+mascotas|admite\s+mascotas|pet[\s-]?friendly|para\s+sus\s+[\w\s]*perros/i.test(text)) {
      found.push('Admite mascotas (Pet-Friendly)');
    }
    if (!hasConcept(/\b(seguridad|condominio)\b/)) {
      if (/seguridad\s+24\/7/i.test(text)) {
        found.push('Seguridad 24/7');
      } else if (/\ben\s+condominio\b/i.test(text)) {
        found.push('Ubicada en condominio');
      }
    }
  }

  // --- 4. REGLAS TRANSVERSALES DE DOCUMENTACIÓN Y CERCANÍA REAL ---
  if (!hasConcept(/\bverificacion\s+tecnica\b/) && /verificaci[oó]n\s+t[eé]cnica\s+preliminar/i.test(text)) {
    found.push('Verificación técnica preliminar');
  }
  if (!hasConcept(/\bestudio\s+registral\b/) && /estudio\s+registral\s+al\s+d[ií]a/i.test(text)) {
    found.push('Estudio registral al día');
  }
  if (!hasConcept(/\bimpuestos\b/) && /impuestos?\s+al\s+d[ií]a/i.test(text)) {
    found.push('Impuestos municipales al día');
  }
  if (!hasConcept(/\bplano\b/) && /plano\s+(?:catastrado\s+)?visado/i.test(text)) {
    found.push('Plano catastrado visado');
  }

  const proxPatterns = [
    /\b((?:muy\s+)?cerca\s+de(?:l)?\s+[\p{L}\p{N}\s]{4,50}?)(?=[.,;\n]|$|\s+y\s+con\b)/iu,
    /\b(a\s+(?:solo\s+|aproximadamente\s+|pocos\s+)?\d+\s*(?:minutos?|metros?|km|kil[oó]metros?)\s+de(?:l|\s+la|\s+las|\s+los)?\s+[\p{L}\p{N}\s]{3,50}?)(?=[.,;\n]|$)/iu,
    /\b(salida\s+a\s+ruta\s+\d+[^.,;\n]{0,35})/iu,
    /\b(frente\s+a(?:l|\s+la)?\s+(?!calle|carretera)[\p{L}\p{N}\s]{4,45}?)(?=[.,;\n]|$)/iu,
  ];
  for (const re of proxPatterns) {
    const m = text.match(re);
    if (m && m[1] && !NON_FEATURE_LINE_RE.test(m[1]) && !CURRENCY_AMOUNT_RE.test(m[1])) {
      found.push(m[1]);
    }
  }

  return found;
}

/**
 * Limpia firmas personales, teléfonos del asesor captador y hashtags al final de la descripción
 * cuando se genera o visualiza una ficha en modo colegaje / marca blanca.
 */
export function sanitizeDescriptionForMode(
  rawDescription: string | undefined,
  mode: 'branded' | 'agency_only' | 'colegaje' | 'whitelabel'
): string {
  const text = String(rawDescription || '').trim();
  if (!text) return '';
  if (mode !== 'colegaje' && mode !== 'whitelabel') {
    return text;
  }

  const lines = text.split(/\r?\n/);
  const kept: string[] = [];
  let inTrailingSignature = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (/^(?:#[\p{L}\p{N}_]+\s*)+$/u.test(trimmed)) {
      continue;
    }

    // Si estamos en el tercio final del texto y aparece el bloque de llamada a acción / firma personal
    if (i >= Math.floor(lines.length * 0.6) && CONTACT_FOOTER_TRIGGER_RE.test(trimmed)) {
      inTrailingSignature = true;
      continue;
    }

    if (inTrailingSignature) {
      if (!trimmed) continue;
      // Si fuera un párrafo largo de nota legal real, conservar; si es firma corta del corredor, omitir
      if (trimmed.length < 75) continue;
    }

    if (
      /(?:whatsapp|escr[ií]b[ae](?:me|nos)?|cont[aá]ct[ae](?:me|nos)?|ll[aá]m[ae](?:me|nos)?|\bsoy\s+[a-záéíóúñ]+\s+[a-záéíóúñ]+|\basesor(?:a)?\s+inmobiliari[oa](?:\s+y\s+arquitect[oa])?|\bberman\s+l[oó]pez(?:\s+parrales)?\b|\b\d{4}[-\s‑]?\d{4}\b)/iu.test(
        trimmed
      )
    ) {
      continue;
    }

    kept.push(rawLine);
  }

  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extrae de forma automática y coherente las características del inmueble a partir del contexto
 * real de su descripción, título, categoría y tipología, evitando textos genéricos estáticos.
 */
export function extractContextualPropertyFeatures(
  property: Property,
  lang: 'es' | 'en' = 'es'
): string[] {
  const typology = analyzePropertyTypology(property);
  const categoryAndTitle = `${property.category || ''} ${property.title || ''}`;
  const isIndustrialOrCommercial =
    /\b(bodegas?|ofibodegas?|edificio\s+comercial|local\s+comercial|nave\s+industrial)\b/i.test(categoryAndTitle);
  const isPureLot =
    typology.isPureLot ||
    (/\b(lote|lotes|terreno|terrenos|finca|fincas)\b/i.test(property.category || '') &&
      (!property.constructionM2 || Number(property.constructionM2) <= 0) &&
      (!property.bedrooms || Number(property.bedrooms) <= 0) &&
      !/\b(dos\s+casas|2\s+casas|con\s+casa|quinta\s+con)\b/i.test(property.title || ''));

  const results: string[] = [];
  const seenKeys = new Set<string>();

  const pushCandidate = (rawItem: string) => {
    const cleaned = cleanFeatureText(rawItem);
    if (!cleaned || cleaned.length < 3) return;
    if (isAllCapsHeading(cleaned)) return;

    const norm = normalizeKey(cleaned);
    if (!norm || norm.length < 3) return;
    if (LEGACY_STATIC_PLACEHOLDERS.has(norm)) return;
    if (NON_FEATURE_LINE_RE.test(cleaned) || CURRENCY_AMOUNT_RE.test(cleaned)) return;
    if (REDUNDANT_BARE_SPEC_RE.test(cleaned) || BARE_LOCATION_LABEL_RE.test(cleaned)) return;
    if (FEATURE_SECTION_HEADER_RE.test(cleaned)) return;

    if (isPureLot && INCOMPATIBLE_WITH_PURE_LOT_RE.test(cleaned)) return;

    if (seenKeys.has(norm)) return;
    for (const existing of seenKeys) {
      if (existing === norm) return;
      if (existing.length > 14 && norm.length > 14 && (existing.includes(norm) || norm.includes(existing))) {
        return;
      }
    }

    seenKeys.add(norm);
    results.push(cleaned);
  };

  // 1. Si la propiedad tiene features explícitas personalizadas (no genéricas), respetarlas primero
  const customRaw =
    lang === 'en' && Array.isArray(property.featuresEn) && property.featuresEn.length > 0
      ? property.featuresEn
      : Array.isArray(property.features)
      ? property.features
      : [];

  for (const item of customRaw) {
    if (typeof item === 'string' && !LEGACY_STATIC_PLACEHOLDERS.has(normalizeKey(item))) {
      pushCandidate(item);
    }
  }

  // 2. Analizar líneas de la descripción real (viñetas, checks, emojis y listas de atributos)
  const sourceDescription =
    lang === 'en' && property.descriptionEn && property.descriptionEn.trim().length > 20
      ? property.descriptionEn
      : property.description || '';
  const sourceTitle =
    lang === 'en' && property.titleEn && property.titleEn.trim().length > 5
      ? property.titleEn
      : property.title || '';

  const usingEnglishSource =
    lang === 'en' && Boolean(property.descriptionEn && property.descriptionEn.trim().length > 20);

  if (sourceDescription.trim()) {
    const lines = sourceDescription.split(/\r?\n/);
    let inExcludedSection = false;
    let inFeatureSection = false;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      // Si inicia bloque de contacto/firma, cerrar captura de viñetas
      if (CONTACT_FOOTER_TRIGGER_RE.test(trimmed)) {
        inExcludedSection = true;
        inFeatureSection = false;
        continue;
      }

      if (EXCLUDED_SECTION_HEADER_RE.test(trimmed)) {
        inExcludedSection = true;
        inFeatureSection = false;
        continue;
      }

      if (FEATURE_SECTION_HEADER_RE.test(trimmed)) {
        inExcludedSection = false;
        inFeatureSection = true;
        continue;
      }

      if (trimmed.endsWith(':') && trimmed.length < 65) {
        if (/precio|alquiler|condicion|escenario|mejora|reparaci|disponibilidad|contacto|ideal\s+para|por\s+qu[eé]/i.test(trimmed)) {
          inExcludedSection = true;
          inFeatureSection = false;
        } else {
          inExcludedSection = false;
          inFeatureSection = true;
        }
        continue;
      }

      if (inExcludedSection) continue;

      const hasBulletOrEmoji = BULLET_OR_EMOJI_PREFIX_RE.test(rawLine);

      if (
        normalizeKey(trimmed) === normalizeKey(sourceTitle) ||
        isAllCapsHeading(trimmed)
      ) {
        continue;
      }

      if (hasBulletOrEmoji) {
        const withoutPrefix = rawLine.replace(BULLET_OR_EMOJI_PREFIX_RE, '').trim();
        if (!isMarketingQuestionOrFiller(withoutPrefix) && withoutPrefix.length <= 220) {
          pushCandidate(withoutPrefix);
        }
        continue;
      }

      // Líneas cortas sin viñeta (ej. listas limpias de amenidades o distribución)
      if (
        trimmed.length >= 4 &&
        trimmed.length <= 95 &&
        !isMarketingQuestionOrFiller(trimmed) &&
        !trimmed.endsWith('!') &&
        (inFeatureSection || STANDALONE_ATTRIBUTE_VOCAB_RE.test(trimmed))
      ) {
        const wordCount = trimmed.split(/\s+/).length;
        if (inFeatureSection ? wordCount <= 16 : wordCount <= 11) {
          pushCandidate(trimmed);
        }
      }
    }
  }

  // 3. Extraer del contexto textual cuando hay pocos bullets explícitos
  if (results.length < 6 && (sourceDescription.trim() || sourceTitle.trim())) {
    const existingJoinedNorm = Array.from(seenKeys).join(' | ');
    const proseItems = extractFromProseByContext(
      `${sourceTitle}. ${sourceDescription}`,
      isPureLot,
      isIndustrialOrCommercial,
      existingJoinedNorm
    );
    for (const item of proseItems) {
      pushCandidate(item);
    }
  }

  // 4. Respaldo estrictamente factual (solo datos reales del expediente, jamás clichés inventados)
  if (results.length < 2) {
    if (property.lotM2 && Number(property.lotM2) > 0) {
      const lotVal = Number(property.lotM2);
      if (lotVal >= 10000 && isPureLot) {
        const ha = +(lotVal / 10000).toFixed(2);
        pushCandidate(`Extensión de terreno de ${ha} ha (${lotVal.toLocaleString()} m²)`);
      } else {
        pushCandidate(`Superficie de terreno de ${lotVal.toLocaleString()} m²`);
      }
    }
    if (!isPureLot && property.constructionM2 && Number(property.constructionM2) > 0) {
      pushCandidate(`Área constructiva de ${Number(property.constructionM2).toLocaleString()} m²`);
    }
    if (!isPureLot && property.bedrooms && Number(property.bedrooms) > 0) {
      const b = Number(property.bedrooms);
      pushCandidate(`${b} ${b === 1 ? 'habitación' : 'habitaciones'}`);
    }
    if (!isPureLot && property.bathrooms && Number(property.bathrooms) > 0) {
      const ba = Number(property.bathrooms);
      pushCandidate(`${ba} ${ba === 1 ? 'baño' : 'baños'}`);
    }
    if (typology.parkingCount > 0) {
      pushCandidate(
        `Espacio de parqueo para ${typology.parkingCount} ${typology.parkingCount === 1 ? 'vehículo' : 'vehículos'}`
      );
    }
    if (property.zone || property.canton || property.location) {
      const locLabel =
        [property.distrito || property.zone, property.canton, property.provincia]
          .filter(Boolean)
          .join(', ') || property.location;
      if (locLabel) {
        pushCandidate(`Ubicación en ${locLabel}`);
      }
    }
  }

  const capped = results.slice(0, 15);

  if (lang === 'en' && !usingEnglishSource) {
    return capped.map((item) => autoTranslateToEnglishSync(item));
  }

  return capped;
}
