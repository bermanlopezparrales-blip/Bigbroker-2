/**
 * Utilidad de corrección y saneamiento de caracteres UTF-8 / Mojibake / Replacement Character (\uFFFD).
 * Garantiza que textos dañados por conversiones de codificación ISO-8859-1 / Windows-1252 / ASCII
 * recuperen sus tildes y eñes legítimas en toda la aplicación.
 */

const CORRUPTION_REPLACEMENTS: [RegExp, string | ((substring: string, ...args: any[]) => string)][] = [
  // 1. Doble codificación UTF-8 interpretada como Latin-1 (Ã¡, Ã©, Ã±, etc.)
  [/Ã¡/g, 'á'],
  [/Ã©/g, 'é'],
  [/Ã­/g, 'í'],
  [/Ã³/g, 'ó'],
  [/Ãº/g, 'ú'],
  [/Ã±/g, 'ñ'],
  [/Ã/g, 'Á'],
  [/Ã‰/g, 'É'],
  [/Ã/g, 'Í'],
  [/Ã“/g, 'Ó'],
  [/Ãš/g, 'Ú'],
  [/Ã‘/g, 'Ñ'],

  // 2. Palabras con caracter de reemplazo \uFFFD () o letra omitida
  [/C[\uFFFD]?rdito/gi, (m) => m[0] === 'C' ? 'Crédito' : 'crédito'],
  [/c[\uFFFD]?rdito/g, 'crédito'],
  [/Precalificaci[\uFFFD]?n/gi, (m) => m[0] === 'P' ? 'Precalificación' : 'precalificación'],
  [/precalificaci[\uFFFD]?n/g, 'precalificación'],
  [/(?<![A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[\uFFFD]?gil\b/gi, (m) => m[0] === 'G' || m[0] === 'Á' ? 'Ágil' : 'ágil'],
  [/asesor[\uFFFD]?a/gi, (m) => m[0] === 'A' ? 'Asesoría' : 'asesoría'],
  [/dep[\uFFFD]?sito/gi, (m) => m[0] === 'D' ? 'Depósito' : 'depósito'],
  [/garant[\uFFFD]?a/gi, (m) => m[0] === 'G' ? 'Garantía' : 'garantía'],
  [/Dise[\uFFFD]?o/g, 'Diseño'],
  [/dise[\uFFFD]?o/g, 'diseño'],
  [/Bioclim[\uFFFD]?tico/g, 'Bioclimático'],
  [/bioclim[\uFFFD]?tico/g, 'bioclimático'],
  [/Bioclim[\uFFFD]?tica/g, 'Bioclimática'],
  [/bioclim[\uFFFD]?tica/g, 'bioclimática'],
  [/arquitect[\uFFFD]?nico/gi, (m) => m[0] === 'A' ? 'Arquitectónico' : 'arquitectónico'],
  [/L[\uFFFD]?neas/g, 'Líneas'],
  [/l[\uFFFD]?neas/g, 'líneas'],
  [/L[\uFFFD]?nea/g, 'Línea'],
  [/l[\uFFFD]?nea/g, 'línea'],
  [/tecnol[\uFFFD]?gica/gi, (m) => m[0] === 'T' ? 'Tecnológica' : 'tecnológica'],
  [/tecnol[\uFFFD]?gico/gi, (m) => m[0] === 'T' ? 'Tecnológico' : 'tecnológico'],
  [/gesti[\uFFFD]?n/gi, (m) => m[0] === 'G' ? 'Gestión' : 'gestión'],
  [/automatizaci[\uFFFD]?n/gi, (m) => m[0] === 'A' ? 'Automatización' : 'automatización'],
  [/bienes ra[\uFFFD]?ces/gi, 'bienes raíces'],
  [/\bra[\uFFFD]?ces\b/gi, (m) => m[0] === 'R' ? 'Raíces' : 'raíces'],
  [/notar[\uFFFD]?a/gi, (m) => m[0] === 'N' ? 'Notaría' : 'notaría'],
  [/jur[\uFFFD]?dica/gi, (m) => m[0] === 'J' ? 'Jurídica' : 'jurídica'],
  [/jur[\uFFFD]?dico/gi, (m) => m[0] === 'J' ? 'Jurídico' : 'jurídico'],
  [/aval[\uFFFD]?o/gi, (m) => m[0] === 'A' ? 'Avalúo' : 'avalúo'],
  [/aval[\uFFFD]?os/gi, (m) => m[0] === 'A' ? 'Avalúos' : 'avalúos'],
  [/comisi[\uFFFD]?n/gi, (m) => m[0] === 'C' ? 'Comisión' : 'comisión'],
  [/comisi[\uFFFD]?nes/gi, (m) => m[0] === 'C' ? 'Comisiones' : 'comisiones'],
  [/atenci[\uFFFD]?n/gi, (m) => m[0] === 'A' ? 'Atención' : 'atención'],
  [/direcci[\uFFFD]?n/gi, (m) => m[0] === 'D' ? 'Dirección' : 'dirección'],
  [/inscripci[\uFFFD]?n/gi, (m) => m[0] === 'I' ? 'Inscripción' : 'inscripción'],
  [/informaci[\uFFFD]?n/gi, (m) => m[0] === 'I' ? 'Información' : 'información'],
  [/opci[\uFFFD]?n/gi, (m) => m[0] === 'O' ? 'Opción' : 'opción'],
  [/transacci[\uFFFD]?n/gi, (m) => m[0] === 'T' ? 'Transacción' : 'transacción'],
  [/transacci[\uFFFD]?nes/gi, (m) => m[0] === 'T' ? 'Transacciones' : 'transacciones'],
  [/plusval[\uFFFD]?a/gi, (m) => m[0] === 'P' ? 'Plusvalía' : 'plusvalía'],
  [/urban[\uFFFD]?sticas/gi, (m) => m[0] === 'U' ? 'Urbanísticas' : 'urbanísticas'],
  [/urban[\uFFFD]?stica/gi, (m) => m[0] === 'U' ? 'Urbanística' : 'urbanística'],
  [/urban[\uFFFD]?stico/gi, (m) => m[0] === 'U' ? 'Urbanístico' : 'urbanístico'],
  [/an[\uFFFD]?lisis/gi, (m) => m[0] === 'A' ? 'Análisis' : 'análisis'],
  [/estrat[\uFFFD]?gico/gi, (m) => m[0] === 'E' ? 'Estratégico' : 'estratégico'],
  [/estrat[\uFFFD]?gica/gi, (m) => m[0] === 'E' ? 'Estratégica' : 'estratégica'],
  [/estrat[\uFFFD]?gicos/gi, (m) => m[0] === 'E' ? 'Estratégicos' : 'estratégicos'],
  [/estrat[\uFFFD]?gicas/gi, (m) => m[0] === 'E' ? 'Estratégicas' : 'estratégicas'],
  [/categor[\uFFFD]?a/gi, (m) => m[0] === 'C' ? 'Categoría' : 'categoría'],
  [/categor[\uFFFD]?as/gi, (m) => m[0] === 'C' ? 'Categorías' : 'categorías'],
  [/ubicaci[\uFFFD]?n/gi, (m) => m[0] === 'U' ? 'Ubicación' : 'ubicación'],
  [/fotograf[\uFFFD]?a/gi, (m) => m[0] === 'F' ? 'Fotografía' : 'fotografía'],
  [/fotograf[\uFFFD]?as/gi, (m) => m[0] === 'F' ? 'Fotografías' : 'fotografías'],
  [/galer[\uFFFD]?a/gi, (m) => m[0] === 'G' ? 'Galería' : 'galería'],
  [/cat[\uFFFD]?logo/gi, (m) => m[0] === 'C' ? 'Catálogo' : 'catálogo'],
  [/c[\uFFFD]?digo/gi, (m) => m[0] === 'C' ? 'Código' : 'código'],
  [/descripci[\uFFFD]?n/gi, (m) => m[0] === 'D' ? 'Descripción' : 'descripción'],
  [/pol[\uFFFD]?tica/gi, (m) => m[0] === 'P' ? 'Política' : 'política'],
  [/t[\uFFFD]?rminos/gi, (m) => m[0] === 'T' ? 'Términos' : 'términos'],
  [/caracter[\uFFFD]?sticas/gi, (m) => m[0] === 'C' ? 'Características' : 'características'],
  [/construcci[\uFFFD]?n/gi, (m) => m[0] === 'C' ? 'Construcción' : 'construcción'],
  [/habitaci[\uFFFD]?n/gi, (m) => m[0] === 'H' ? 'Habitación' : 'habitación'],
  [/habitaci[\uFFFD]?nes/gi, (m) => m[0] === 'H' ? 'Habitaciones' : 'habitaciones'],
  [/ba[\uFFFD]?o/gi, (m) => m[0] === 'B' ? 'Baño' : 'baño'],
  [/ba[\uFFFD]?os/gi, (m) => m[0] === 'B' ? 'Baños' : 'baños'],
  [/(?<![A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[\uFFFD]?rea\b/gi, (m) => m[0] === 'R' || m[0] === 'Á' ? 'Área' : 'área'],
  [/jard[\uFFFD]?n/gi, (m) => m[0] === 'J' ? 'Jardín' : 'jardín'],
  [/balc[\uFFFD]?n/gi, (m) => m[0] === 'B' ? 'Balcón' : 'balcón'],
  [/port[\uFFFD]?n/gi, (m) => m[0] === 'P' ? 'Portón' : 'portón'],
  [/s[\uFFFD]?tano/gi, (m) => m[0] === 'S' ? 'Sótano' : 'sótano'],
  [/m[\uFFFD]?ximo/gi, (m) => m[0] === 'M' ? 'Máximo' : 'máximo'],
  [/m[\uFFFD]?nimo/gi, (m) => m[0] === 'M' ? 'Mínimo' : 'mínimo'],
  [/b[\uFFFD]?sico/gi, (m) => m[0] === 'B' ? 'Básico' : 'básico'],
  [/r[\uFFFD]?pido/gi, (m) => m[0] === 'R' ? 'Rápido' : 'rápido'],
  [/f[\uFFFD]?cil/gi, (m) => m[0] === 'F' ? 'Fácil' : 'fácil'],
  [/([óáéí])ú+nic(o|a|os|as)/gi, '$1nic$2'],
  [/(?<![A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[\uFFFD]?til\b/gi, (m) => m[0] === 'U' || m[0] === 'Ú' ? 'Útil' : 'útil'],
  [/seg[\uFFFD]?n/gi, (m) => m[0] === 'S' ? 'Según' : 'según'],
  [/(?<![A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[\uFFFD]?nicamente\b/gi, (m) => m[0] === 'U' || m[0] === 'Ú' ? 'Únicamente' : 'únicamente'],
  [/(?<![A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[\uFFFD]?nico\b/gi, (m) => m[0] === 'U' || m[0] === 'Ú' ? 'Único' : 'único'],
  [/(?<![A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[\uFFFD]?nica\b/gi, (m) => m[0] === 'U' || m[0] === 'Ú' ? 'Única' : 'única'],
  [/inter[\uFFFD]?s/gi, (m) => m[0] === 'I' ? 'Interés' : 'interés'],
  [/adem[\uFFFD]?s/gi, (m) => m[0] === 'A' ? 'Además' : 'además'],
  [/despu[\uFFFD]?s/gi, (m) => m[0] === 'D' ? 'Después' : 'después'],
  [/detr[\uFFFD]?s/gi, (m) => m[0] === 'D' ? 'Detrás' : 'detrás'],
  [/n[\uFFFD]?mero/gi, (m) => m[0] === 'N' ? 'Número' : 'número'],
  [/tel[\uFFFD]?fono/gi, (m) => m[0] === 'T' ? 'Teléfono' : 'teléfono'],
  [/electr[\uFFFD]?nico/gi, (m) => m[0] === 'E' ? 'Electrónico' : 'electrónico'],
  [/m[\uFFFD]?vil/gi, (m) => m[0] === 'M' ? 'Móvil' : 'móvil'],
  [/p[\uFFFD]?gina/gi, (m) => m[0] === 'P' ? 'Página' : 'página'],
  [/\bm[\uFFFD]?s\b/g, 'más'],
  [/\best[\uFFFD]\b/g, 'está'],
  [/\btambi[\uFFFD]?n\b/g, 'también'],
  [/\ba[\uFFFD]?o\b/g, 'año'],
  [/\ba[\uFFFD]?os\b/g, 'años'],
];

/**
 * Corrige caracteres dañados en una cadena de texto.
 */
export function fixMojibake(text: string): string {
  if (!text || typeof text !== 'string') return text;

  let fixed = text;
  for (const [regex, replacement] of CORRUPTION_REPLACEMENTS) {
    fixed = fixed.replace(regex, replacement as any);
  }

  // Si aún queda algún rombo solitario \uFFFD entre letras, limpiarlo o reemplazarlo suavemente
  if (fixed.includes('\uFFFD')) {
    fixed = fixed.replace(/\uFFFD/g, '');
  }

  return fixed;
}

/**
 * Recorre recursivamente cualquier objeto, arreglo o propiedad y repara todos los textos corruptos.
 */
export function deepFixMojibake<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;

  if (typeof obj === 'string') {
    return fixMojibake(obj) as unknown as T;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => deepFixMojibake(item)) as unknown as T;
  }

  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      cleaned[key] = deepFixMojibake(value);
    }
    return cleaned as unknown as T;
  }

  return obj;
}
