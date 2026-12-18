import fs from 'fs';
import path from 'path';

export interface ServerBlogPost {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  metaDescription: string;
  category: string;
  tags?: string[];
  contentHtml: string;
  featuredImage?: string;
  featuredImageAlt?: string;
  galleryImages?: string[];
  authorName: string;
  readingTimeMin?: number;
  status: 'DRAFT' | 'PUBLISHED';
  featured?: boolean;
  relatedPropertyIds?: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  viewsCount?: number;
  hubspotPostId?: string;
  hubspotUrl?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export function slugifyBlogTitle(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 90) || `articulo-${Date.now()}`;
}

export function getBermanInitialSeedPosts(): ServerBlogPost[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'blog-bbr-001',
      slug: 'guia-comprar-invertir-bienes-raices-costa-rica',
      title: 'Guía Definitiva para Comprar e Invertir en Bienes Raíces en Costa Rica: Qué Considerar y a Quién Contactar',
      subtitle: 'Checklist registral, técnico y arquitectónico para proteger tu patrimonio en el GAM y Guanacaste.',
      metaDescription:
        'Guía práctica para comprar e invertir en bienes raíces en Costa Rica: Registro Nacional, uso de suelo, financiamiento y respaldo integral de Berman Bienes Raíces y Berman Arquitectura.',
      category: 'Guía de Inversión',
      tags: ['Bienes Raíces Costa Rica', 'Inversión Inmobiliaria', 'Berman Bienes Raíces', 'Berman Arquitectura'],
      featuredImage: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=85',
      featuredImageAlt: 'Residencia contemporánea de inversión en Costa Rica - Berman Bienes Raíces y Berman Arquitectura',
      authorName: 'Berman Bienes Raíces',
      readingTimeMin: 6,
      status: 'PUBLISHED',
      featured: true,
      viewsCount: 1,
      hubspotPostId: '230697857053',
      hubspotUrl: 'https://52324193.hs-sites.com/berman-bienes-ra%C3%ADces/guia-comprar-invertir-bienes-raices-costa-rica',
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
      contentHtml: `
<p>Comprar una propiedad o invertir en bienes raíces en Costa Rica es una de las decisiones patrimoniales más relevantes que puedes tomar. Ya sea que busques una residencia familiar en el Gran Área Metropolitana (<strong>Escazú, Santa Ana, Rohrmoser, Curridabat, Heredia</strong>), una propiedad de renta o un terreno de alta plusvalía en <strong>Guanacaste y zonas costeras</strong>, contar con una ruta clara y el acompañamiento profesional adecuado marca la diferencia entre una inversión sólida y un riesgo innecesario.</p>

<h2>1. ¿Qué debes considerar antes de comprar una propiedad en Costa Rica?</h2>
<ul>
  <li><strong>Estudio Registral en el Registro Nacional:</strong> Confirma que la finca esté libre de hipotecas no canceladas, embargos, demandas o anotaciones vigentes y que quien vende sea el titular registral legítimo.</li>
  <li><strong>Plano Catastrado visado y linderos reales:</strong> Verifica que la medida física del terreno coincida con el plano inscrito, que tenga frente a calle pública o servidumbre legalmente constituida y que no existan invasiones de linderos.</li>
  <li><strong>Uso de Suelo Municipal y servicios básicos:</strong> Indispensable si compras un lote para construir o una propiedad comercial. Revisa cobertura máxima, retiros, altura permitida, agua potable (AyA / ASADA) y electricidad.</li>
  <li><strong>Condominio vs. Propiedad Independiente:</strong> Solicita el reglamento interno, el monto de la cuota condominal mensual y confirma qué incluye (seguridad 24/7, amenidades, mascotas o alquileres).</li>
  <li><strong>Financiamiento bancario y costos de cierre:</strong> Calcula desde el inicio tu capacidad de prima, preaprobación bancaria y gastos legales de traspaso e inscripción registral.</li>
</ul>

<h2>2. ¿A quién contactar para comprar e invertir con total respaldo?</h2>
<p>La ventaja estratégica está en contar con una dupla especializada que cubra tanto la <strong>adquisición inmobiliaria</strong> como el <strong>potencial arquitectónico y constructivo</strong>:</p>
<ul>
  <li><strong>Berman Bienes Raíces:</strong> Selección de propiedades verificadas en todo Costa Rica, análisis comparativo de precio, negociación directa, mesa bancaria y cierre seguro ante notario.</li>
  <li><strong>Berman Arquitectura:</strong> División especializada en estudio de factibilidad constructiva, normativa municipal, anteproyecto y diseño arquitectónico a la medida para lotes, remodelaciones y desarrollos de alta plusvalía.</li>
</ul>

<h2>3. Paso a paso para concretar tu compra</h2>
<ol>
  <li><strong>Define tu objetivo patrimonial:</strong> Vivienda familiar, alquiler tradicional, renta vacacional o desarrollo sobre lote.</li>
  <li><strong>Establece presupuesto integral:</strong> Contempla valor de la propiedad, costos de cierre y —si vas a construir o remodelar— una estimación preliminar junto a <strong>Berman Arquitectura</strong>.</li>
  <li><strong>Filtra inventario verificado:</strong> Revisa propiedades reales, con precios actualizados y ubicación exacta en nuestro catálogo.</li>
  <li><strong>Debida diligencia y cierre formal:</strong> Revisión registral, opción de compraventa protegida y escritura pública inscrita en el Registro Nacional.</li>
</ol>
`.trim(),
    },
    {
      id: 'blog-bbr-002',
      slug: 'como-evaluar-lote-costa-rica-antes-de-construir',
      title: 'Cómo Evaluar un Lote en Costa Rica Antes de Construir: Uso de Suelo, Topografía y Factibilidad Arquitectónica',
      subtitle: 'Evita sobrecostos en obra gris validando el terreno con criterio técnico antes de firmar.',
      metaDescription:
        'Guía técnica para evaluar un terreno o lote en Costa Rica antes de comprarlo: uso de suelo, disponibilidad de agua, topografía y estudio de factibilidad con Berman Arquitectura.',
      category: 'Arquitectura & Lotes',
      tags: ['Lotes en Costa Rica', 'Uso de Suelo', 'Berman Arquitectura', 'Construcción'],
      featuredImage: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1400&q=85',
      featuredImageAlt: 'Planos arquitectónicos y evaluación técnica de lote en Costa Rica - Berman Arquitectura',
      authorName: 'Berman Bienes Raíces & Berman Arquitectura',
      readingTimeMin: 5,
      status: 'PUBLISHED',
      featured: false,
      viewsCount: 1,
      hubspotPostId: '230848785567',
      hubspotUrl: 'https://52324193.hs-sites.com/berman-bienes-ra%C3%ADces/como-evaluar-lote-costa-rica-antes-de-construir',
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
      contentHtml: `
<p>Comprar un lote para construir tu casa ideal o desarrollar un proyecto inmobiliario en Costa Rica puede ser una de las inversiones más rentables —siempre y cuando evalúes el terreno con criterio técnico <strong>antes</strong> de firmar la opción de compraventa.</p>

<h2>1. Certificado de Uso de Suelo Municipal</h2>
<p>Es el documento clave para saber <strong>qué te permite construir la municipalidad</strong>:</p>
<ul>
  <li><strong>Tipo de zona:</strong> Residencial de baja/media/alta densidad, uso mixto, comercial o agrícola.</li>
  <li><strong>Cobertura máxima permitida:</strong> Porcentaje del terreno que puedes cubrir con huella constructiva (usualmente entre 50% y 75% en zonas urbanas).</li>
  <li><strong>Retiros obligatorios y altura máxima:</strong> Clave para planificar casas de dos niveles, apartamentos o locales comerciales.</li>
</ul>

<h2>2. Disponibilidad Real de Agua (AyA / ASADA) y Electricidad</h2>
<p>Que exista una tubería frente al lote <strong>no garantiza</strong> el permiso de construcción. Exige siempre la <strong>Carta de Disponibilidad de Agua</strong> vigente emitida por el AyA, la municipalidad o la ASADA local, junto con la disponibilidad eléctrica.</p>

<h2>3. Plano Catastrado, Accesos y Reglamento Condominal</h2>
<ul>
  <li>Verifica concordancia entre el plano catastrado visado y la escritura del Registro Nacional.</li>
  <li>Confirma frente a calle pública o servidumbre legalmente constituida.</li>
  <li>En condominio, revisa el reglamento arquitectónico: estilos permitidos, paleta de colores y plazos de construcción.</li>
</ul>

<h2>4. Topografía, Drenajes y Factibilidad con Berman Arquitectura</h2>
<p>Evaluar la pendiente, desfogues pluviales, orientación solar y cercanía a quebradas antes de comprar te ahorra decenas de miles de dólares en movimientos de tierra. En <strong>Berman Arquitectura</strong> realizamos estudios previos de factibilidad constructiva y diseño contemporáneo adaptado a tu presupuesto real.</p>
`.trim(),
    },
    {
      id: 'blog-bbr-003',
      slug: 'financiamiento-bancario-residencia-por-inversion-costa-rica',
      title: 'Financiamiento Bancario y Residencia por Inversión ($150,000+ USD) en Costa Rica: Guía Completa',
      subtitle: 'Claves hipotecarias para compradores locales y beneficios de la Ley 9996 para inversionistas internacionales.',
      metaDescription:
        'Cómo financiar una propiedad en Costa Rica y cómo aplicar a la Residencia por Inversión (Ley 9996 desde $150,000 USD) con asesoría integral de Berman Bienes Raíces.',
      category: 'Financiamiento & Legal',
      tags: ['Financiamiento Hipotecario', 'Residencia por Inversión', 'Ley 9996', 'Costa Rica'],
      featuredImage: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1400&q=85',
      featuredImageAlt: 'Financiamiento hipotecario y residencia por inversión en Costa Rica',
      authorName: 'Berman Bienes Raíces',
      readingTimeMin: 6,
      status: 'PUBLISHED',
      featured: false,
      viewsCount: 1,
      hubspotPostId: '230849107625',
      hubspotUrl: 'https://52324193.hs-sites.com/berman-bienes-ra%C3%ADces/financiamiento-bancario-residencia-por-inversion-costa-rica',
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
      contentHtml: `
<p>Comprender las <strong>opciones de financiamiento bancario</strong> y los <strong>beneficios de la Residencia por Inversión</strong> te permitirá tomar decisiones inteligentes y optimizar tu capital al comprar en Costa Rica.</p>

<h2>1. Financiamiento Hipotecario en Costa Rica</h2>
<ul>
  <li><strong>Moneda del crédito según tus ingresos:</strong> Se recomienda endeudarse en la misma moneda en la que generas tus ingresos (dólares o colones) para reducir riesgo cambiario.</li>
  <li><strong>Prima habitual:</strong> Entre el <strong>10% y el 20%</strong> del valor de avalúo o compra.</li>
  <li><strong>Requisitos base:</strong> Constancia salarial y orden patronal (asalariados) o certificación de ingresos CPA y estados financieros (independientes).</li>
  <li><strong>Gastos de cierre y traspaso:</strong> Contempla aproximadamente entre un <strong>3.5% y 4.5%</strong> adicional para impuestos, timbres registrales, avalúo y honorarios notariales.</li>
</ul>

<h2>2. Residencia por Inversión (Ley 9996 — Desde $150,000 USD)</h2>
<ul>
  <li><strong>Monto mínimo:</strong> Desde <strong>$150,000 USD</strong> en bienes inmuebles titulados inscritos en el Registro Nacional.</li>
  <li><strong>Incentivos fiscales:</strong> Exoneración de impuestos de importación sobre menaje de casa, beneficios para importar hasta dos vehículos de uso personal y exoneración parcial en el impuesto de traspaso.</li>
  <li><strong>Propiedad plena para extranjeros:</strong> Los compradores extranjeros gozan de los mismos derechos de propiedad privada titulada que los nacionales.</li>
  <li><strong>Seguridad financiera (Escrow):</strong> Uso de cuentas de depósito en garantía reguladas ante SUGEF para proteger tus fondos hasta la inscripción limpia de la escritura.</li>
</ul>
`.trim(),
    },
    {
      id: 'blog-bbr-004',
      slug: 'escazu-santa-ana-rohrmoser-o-guanacaste-donde-invertir-costa-rica',
      title: 'Escazú, Santa Ana, Rohrmoser o Guanacaste: ¿Dónde Conviene Más Invertir en Bienes Raíces en Costa Rica?',
      subtitle: 'Comparativa práctica de plusvalía, rentabilidad por alquiler y estilo de vida en las 4 zonas líderes.',
      metaDescription:
        'Comparativa real de inversión inmobiliaria en Escazú, Santa Ana, Rohrmoser y Guanacaste: plusvalía, rentabilidad por alquiler y qué zona elegir con Berman Bienes Raíces.',
      category: 'Zonas & Mercado',
      tags: ['Escazú', 'Santa Ana', 'Rohrmoser', 'Guanacaste', 'Plusvalía'],
      featuredImage: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1400&q=85',
      featuredImageAlt: 'Comparativa de inversión inmobiliaria en Escazú, Santa Ana, Rohrmoser y Guanacaste',
      authorName: 'Berman Bienes Raíces',
      readingTimeMin: 5,
      status: 'PUBLISHED',
      featured: false,
      viewsCount: 1,
      hubspotPostId: '230843856519',
      hubspotUrl: 'https://52324193.hs-sites.com/berman-bienes-ra%C3%ADces/escazu-santa-ana-rohrmoser-o-guanacaste-donde-invertir-costa-rica',
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
      contentHtml: `
<p>Elegir la ubicación correcta depende de tu objetivo: <strong>plusvalía patrimonial, flujo de caja por alquiler corporativo, estilo de vida urbano o renta vacacional en playa</strong>. Aquí comparamos los cuatro polos inmobiliarios más sólidos de Costa Rica:</p>

<h2>1. Escazú: Prestigio, Embajadas y Plusvalía Consolidada</h2>
<p>Ideal para familias, ejecutivos e inversionistas enfocados en preservación de capital. Destaca por hospitales privados (CIMA), colegios internacionales y residencias exclusivas en Jaboncillos, Guachipelín y San Rafael.</p>

<h2>2. Santa Ana (Lindora, Pozos y Piedades): Alquiler Corporativo</h2>
<p>Alta demanda de arrendamiento a largo plazo gracias a Ruta 27, parques empresariales (Forum, Lindora), zonas francas y clima cálido. Excelente liquidez en condominios townhouse, torres modernas y lotes planos.</p>

<h2>3. Rohrmoser y La Sabana: Conectividad Urbana y Renta Ejecutiva</h2>
<p>Estilo de vida caminable frente al Parque Metropolitano La Sabana, alta ocupación en apartamentos verticales contemporáneos y excelente conectividad hacia el oeste y centro de San José.</p>

<h2>4. Guanacaste y Zona Azul (Santa Cruz, Tamarindo, Nosara, Liberia)</h2>
<p>Conectividad aérea directa (Aeropuerto LIR), playas de clase mundial, estilo de vida de Zona Azul y fuerte demanda de alquiler vacacional en dólares. Ideal para villas llave en mano o desarrollo arquitectónico sobre lotes junto a <strong>Berman Arquitectura</strong>.</p>
`.trim(),
    },
  ];
}

export function loadBlogPostsFromDisk(filePath: string, isBerman: boolean): ServerBlogPost[] {
  try {
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.posts) ? raw.posts : [];
      return list;
    }
  } catch (_) {}

  // Semilla inicial EXCLUSIVA para Berman Bienes Raíces (las 4 guías pilar migradas desde Día 1)
  if (isBerman) {
    const seeded = getBermanInitialSeedPosts();
    saveBlogPostsToDisk(filePath, seeded);
    return seeded;
  }

  // Otras instancias comienzan vacías (sección pública oculta hasta su primera publicación)
  return [];
}

export function saveBlogPostsToDisk(filePath: string, posts: ServerBlogPost[]): void {
  try {
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ posts, updatedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );
    fs.renameSync(tmp, filePath);
  } catch (e) {
    try {
      fs.writeFileSync(filePath, JSON.stringify({ posts, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
    } catch (_) {}
  }
}

export function estimateReadingTimeMin(html: string): number {
  const words = String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(2, Math.round(words / 200));
}
