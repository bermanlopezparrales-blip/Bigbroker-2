/**
 * Service for Intelligent Real Estate Brand Auto-Translation (Spanish <-> English)
 * Eliminates double-work for agencies by translating slogans, descriptions,
 * agent bios, footer texts, coverage areas, disclaimers, and services automatically.
 */

// In-memory and persistent translation cache
const MEMORY_CACHE = new Map<string, string>();
const CACHE_STORAGE_KEY = 'bbr_brand_translation_cache_v1';

function getCachedTranslation(text: string, toLang: 'en' | 'es'): string | null {
  const key = `${toLang}:${text.trim().toLowerCase()}`;
  if (MEMORY_CACHE.has(key)) {
    return MEMORY_CACHE.get(key)!;
  }
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(CACHE_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed[key]) {
          MEMORY_CACHE.set(key, parsed[key]);
          return parsed[key];
        }
      }
    } catch {
      // ignore storage access issues
    }
  }
  return null;
}

function setCachedTranslation(text: string, toLang: 'en' | 'es', translation: string): void {
  const key = `${toLang}:${text.trim().toLowerCase()}`;
  MEMORY_CACHE.set(key, translation);
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(CACHE_STORAGE_KEY);
      const parsed = stored ? JSON.parse(stored) : {};
      parsed[key] = translation;
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(parsed));
    } catch {
      // ignore storage access issues
    }
  }
}

/**
 * Domain-specific real estate dictionary & phrase replacement mapping (ES -> EN)
 */
const EXACT_PHRASE_MAPPINGS: Record<string, string> = {
  // Platform & Footer Descriptions (ES -> EN)
  'plataforma integral de gestión inmobiliaria, crm inteligente con ia y automatizaciones 24/7.':
    'Comprehensive real estate management platform, smart AI-driven CRM, and 24/7 automations.',
  'plataforma integral de gestión inmobiliaria, crm inteligente con ia y automatizaciones 24/7':
    'Comprehensive real estate management platform, smart AI-driven CRM, and 24/7 automations.',
  'plataforma integral de gestión real estate agency, crm inteligente con ia y automatizaciones 24/7.':
    'Comprehensive real estate management platform, smart AI-driven CRM, and 24/7 automations.',
  'plataforma integral de gestión real estate agency, crm inteligente con ia y automatizaciones 24/7':
    'Comprehensive real estate management platform, smart AI-driven CRM, and 24/7 automations.',
  'cobertura nacional e internacional para brokers, agencias y asesores independientes.':
    'Domestic and international coverage for brokers, agencies, and independent advisors.',
  'cobertura nacional e internacional para brokers, agencias y asesores independientes':
    'Domestic and international coverage for brokers, agencies, and independent advisors.',
  'plataforma tecnológica para la gestión comercial y automatización de bienes raíces.':
    'Technology platform for commercial real estate management and workflow automation.',
  'plataforma tecnológica para la gestión comercial y automatización de bienes raíces':
    'Technology platform for commercial real estate management and workflow automation.',

  // Optional Additional Services (Section 3 of Owner Advisory)
  'análisis comparativo de mercado (precio vendible)':
    'Comparative Market Analysis (CMA / Target Price)',
  'análisis comparativo de mercado':
    'Comparative Market Analysis (CMA)',
  'estudio de absorción y comparables de la zona para fijar un precio competitivo y rápido de colocar.':
    'Absorption study and local market comparables to establish a competitive, fast-closing asking price.',
  'estudio de absorción y comparables de la zona para fijar un precio competitivo y rápido de colocar':
    'Absorption study and local market comparables to establish a competitive, fast-closing asking price.',
  'saneamiento legal, registral y catastral':
    'Legal, Title & Cadastral Due Diligence',
  'verificación de gravámenes, linderos, planos y debida diligencia de títulos.':
    'Verification of liens, boundary lines, registered survey plans, and formal title clearances.',
  'verificación de gravámenes, linderos, planos y debida diligencia de títulos':
    'Verification of liens, boundary lines, registered survey plans, and formal title clearances.',
  'avalúo técnico pericial':
    'Certified Technical Appraisal',
  'dictamen pericial formal para respaldo financiero y comercial.':
    'Formal technical appraisal report for banking institutions, tax, and commercial backing.',
  'inspección de estado y mantenimiento':
    'Condition & Structural Inspection',
  'diagnóstico técnico del estado general del inmueble y potencial constructivo.':
    'Technical diagnostic of property conservation status and construction potential.',

  // Brand Slogans & Badges
  'bienes raíces & asesoría inmobiliaria exclusiva': 'Exclusive Real Estate & Property Advisory',
  'bienes raíces y asesoría inmobiliaria exclusiva': 'Exclusive Real Estate & Property Advisory',
  'propiedades exclusivas & asesoría inmobiliaria': 'Exclusive Properties & Real Estate Advisory',
  'propiedades exclusivas y asesoría inmobiliaria': 'Exclusive Properties & Real Estate Advisory',
  'bienes raíces & inmobiliaria exclusiva': 'Luxury Real Estate & Exclusive Brokerage',
  'bienes raíces y inmobiliaria exclusiva': 'Luxury Real Estate & Exclusive Brokerage',
  'encuentre su propiedad ideal con asesoría inmobiliaria y criterio experto.':
    'Find your ideal property with real estate advisory and expert criteria.',
  'encuentre su propiedad ideal con asesoría inmobiliaria y criterio experto':
    'Find your ideal property with real estate advisory and expert criteria',
  'impulsamos su negocio inmobiliario con rigor técnico, análisis de plusvalía y acompañamiento integral.':
    'We promote your real estate business with technical rigour, equity analysis and comprehensive support.',
  'impulsamos su negocio inmobiliario con rigor técnico, análisis de plusvalía y acompañamiento integral':
    'We promote your real estate business with technical rigour, equity analysis and comprehensive support.',
  'encuentre su propiedad ideal con asesoría arquitectónica y criterio experto.': 'Find your ideal property with architectural insight and expert criteria.',
  'encuentre su propiedad ideal con asesoría arquitectónica y criterio experto': 'Find your ideal property with architectural insight and expert criteria',
  'encuentre su propiedad ideal con criterio profesional y broker especializado.': 'Find your ideal property with professional criteria and specialized brokerage.',
  'encuentre su propiedad ideal con criterio profesional y broker especializado': 'Find your ideal property with professional criteria and specialized brokerage',
  'transformamos su inversión en costa rica con rigor técnico, análisis de plusvalía, revisión catastral y acompañamiento inmobiliario integral.':
    'We empower your investment in Costa Rica with technical rigor, capital gain analysis, cadastral review, and comprehensive real estate guidance.',
  'transformamos su inversión en costa rica con rigor técnico, análisis de plusvalía, revisión catastral y acompañamiento inmobiliario integral':
    'We empower your investment in Costa Rica with technical rigor, capital gain analysis, cadastral review, and comprehensive real estate guidance',
  'asesoría inmobiliaria integral': 'Comprehensive Real Estate Advisory',
  'liderazgo & compromiso técnico': 'Leadership & Technical Commitment',
  'liderazgo & compromiso profesional': 'Leadership & Professional Commitment',
  'nuestro equipo y experiencia': 'Our Team & Experience',
  'catálogo exclusivo costa rica': 'Exclusive Costa Rica Portfolio',
  'propiedades destacadas': 'Featured Properties',
  'simulador hipotecario & gastos de traspaso': 'Mortgage Simulator & Closing Costs',
  'alianzas estratégicas & respaldo': 'Strategic Alliances & Backing',
  'nuestros partners & aliados estratégicos': 'Our Strategic Partners & Allies',

  // Badges & Highlights
  'nueva captación': 'New Listing',
  'nueva captacion': 'New Listing',
  'nuevo ingreso': 'New Listing',
  'nueva propiedad': 'New Listing',
  'propiedad nueva': 'New Listing',
  'asesoría profesional incluida': 'Certified Advisory Included',
  'asesoria profesional incluida': 'Certified Advisory Included',
  'asesoría profesional': 'Certified Advisory',
  'asesoria profesional': 'Certified Advisory',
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

  // Agent Roles & Titles
  'director general': 'Managing Director',
  'directora general': 'Managing Director',
  'director general & asesor inmobiliario': 'Managing Director & Principal Broker',
  'director general & fundador': 'Managing Director & Founder',
  'director inmobiliario & asesor titular': 'Real Estate Director & Senior Partner',
  'directora inmobiliaria & asesora titular': 'Real Estate Director & Senior Partner',
  'asesor titular': 'Senior Partner',
  'asesora titular': 'Senior Partner',
  'asesor inmobiliario': 'Real Estate Advisor',
  'asesora inmobiliaria': 'Real Estate Advisor',
  'asesor inmobiliario senior': 'Senior Real Estate Advisor',
  'asesora inmobiliaria senior': 'Senior Real Estate Advisor',
  'asesor comercial': 'Sales & Acquisitions Advisor',
  'asesor de inversiones': 'Real Estate Investment Advisor',
  'asesor certificado': 'Certified Advisor',
  'asesora certificada': 'Certified Advisor',
  'arquitecto perito valuador': 'Certified Appraiser Architect',
  'arquitecto & corredor inmobiliario': 'Architect & Real Estate Broker',
  'arquitecta & corredora inmobiliaria': 'Architect & Real Estate Broker',
  'corredor inmobiliario certificado': 'Certified Real Estate Broker',
  'especialista en inversiones inmobiliarias': 'Real Estate Investment Specialist',
  'dirección': 'Leadership',
  'asesoría': 'Advisory',

  // Agent Bios
  'profesional en bienes raíces, asociada a la cámara costarricense de corredores de bienes raíces, especializada en bienes raíces urbanas, de playa, fincas y propiedades comerciales. brinda asesoría ética, profesional y personalizada con un enfoque estratégico en comercialización de inmuebles e inversión inmobiliaria.':
    'Real estate professional, affiliated with the Costa Rican Chamber of Real Estate Brokers (CCCBR). Specialized in urban, coastal, agricultural land, and commercial properties. Provides ethical, professional, and personalized advisory with a strategic focus on property marketing and real estate investment.',
  'profesional en real estate, asociada a la cámara costarricense de corredores de real estate, especializada en bienes raíces urbanas, de playa, fincas y propiedades comerciales. brinda asesoría ética, profesional y personalizada con un enfoque estratégico en comercialización de inmuebles e inversión inmobiliaria.':
    'Real estate professional, affiliated with the Costa Rican Chamber of Real Estate Brokers (CCCBR). Specialized in urban, coastal, agricultural land, and commercial properties. Provides ethical, professional, and personalized advisory with a strategic focus on property marketing and real estate investment.',
  'profesional en real estate, asociada a la camara costarricense de corredores de real estate, especializada en bienes raices urbanas, de playa, fincas y propiedades comerciales. brinda asesoria etica, profesional y personalizada con un enfoque estrategico en comercializacion de inmuebles e inversion inmobiliaria.':
    'Real estate professional, affiliated with the Costa Rican Chamber of Real Estate Brokers (CCCBR). Specialized in urban, coastal, agricultural land, and commercial properties. Provides ethical, professional, and personalized advisory with a strategic focus on property marketing and real estate investment.',
  'atención personalizada para compradores, propietarios e inversionistas con soporte de terravía real estate.':
    'Personalized service for buyers, sellers, and investors backed by Terravía Real Estate.',
  'atencion personalizada para compradores, propietarios e inversionistas con soporte de terravia real estate.':
    'Personalized service for buyers, sellers, and investors backed by Terravía Real Estate.',

  // Footer & Compliance
  'contacto directo': 'Direct Contact',
  'zonas de cobertura': 'Coverage Areas',
  'respaldo profesional multidisciplinario': 'Multidisciplinary Professional Accreditation',
  'términos de servicio': 'Terms of Service',
  'política de privacidad': 'Privacy Policy',
  'acceso restringido al crm': 'Restricted CRM Access',
  'todos los derechos reservados.': 'All rights reserved.',
  'todos los derechos reservados': 'All rights reserved',
  'cumplimiento sugef 12-10 • ley 8204 y protocolo de comisión notarial en costa rica.':
    'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.',
  'cumplimiento sugef 12-10 • ley 8204 y protocolo notarial en costa rica.':
    'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.',
  'cumplimiento sugef 12-10 • ley 8204 y protocolo notarial en costa rica':
    'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.',
  'cumplimiento sugef 12-10 • ley 8204 y protocolo notarial':
    'SUGEF 12-10 Compliance • Law 8204 & Notary Protocol',
  'sugef 12-10 compliance • ley 8204 y protocolo de comisión notarial en costa rica.':
    'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.',
  'sugef 12-10 compliance • ley 8204 y protocolo de comision notarial en costa rica.':
    'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.',
  'sugef 12-10 compliance • ley 8204 y protocolo notarial en costa rica.':
    'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.',
  'aviso legal & alcance profesional en costa rica.':
    'Legal Notice & Professional Scope in Costa Rica.',
  'aviso legal & alcance profesional en costa rica':
    'Legal Notice & Professional Scope in Costa Rica.',
  'aviso legal & alcance':
    'Legal Notice & Scope',
  'aviso legal y alcance':
    'Legal Notice & Scope',
  'gam (san josé, escazú, santa ana, rohrmoser) • pacífico norte central • guanacaste':
    'Central Valley (San José, Escazú, Santa Ana, Rohrmoser) • Central North Pacific • Guanacaste',
  'gam (san jose, escazu, santa ana, rohrmoser) • pacifico norte central • guanacaste':
    'Central Valley (San José, Escazú, Santa Ana, Rohrmoser) • Central North Pacific • Guanacaste',
  'gam (san josé, escazú, santa ana, rohrmoser) • pacífico norte (guanacaste, playas) • alajuela, heredia & cartago':
    'Central Valley (San José, Escazú, Santa Ana, Rohrmoser) • North Pacific (Guanacaste, Beaches) • Alajuela, Heredia & Cartago',
  'pacífico norte central • guanacaste':
    'Central North Pacific • Guanacaste',
  'pacifico norte central • guanacaste':
    'Central North Pacific • Guanacaste',
  'bienes raíces & inmobiliaria exclusiva. especialistas en propiedades de alta plusvalía y corretaje estratégico en costa rica.':
    'Luxury Real Estate & Exclusive Brokerage. Specialists in high-growth portfolios and strategic brokerage in Costa Rica.',
  'bienes raices & inmobiliaria exclusiva. especialistas en propiedades de alta plusvalia y corretaje estrategico en costa rica.':
    'Luxury Real Estate & Exclusive Brokerage. Specialists in high-growth portfolios and strategic brokerage in Costa Rica.',
  'plataforma digital de propiedades y asesoría inmobiliaria de alto valor en costa rica.':
    'High-value digital real estate and advisory platform in Costa Rica.',
  'plataforma digital de propiedades y asesoria inmobiliaria de alto valor en costa rica.':
    'High-value digital real estate and advisory platform in Costa Rica.',
  'plataforma especializada en servicios inmobiliarios, corretaje de alta gama y gestión patrimonial en costa rica.':
    'Specialized real estate platform, luxury brokerage, and wealth management in Costa Rica.',

  // Partner Categories
  'socio estratégico': 'Strategic Partner',
  'socio estrategico': 'Strategic Partner',
  'socio comercial': 'Commercial Partner',
  'aliado estratégico': 'Strategic Ally',
  'aliado estrategico': 'Strategic Ally',
  'alianza estratégica': 'Strategic Alliance',
  'alianza estrategica': 'Strategic Alliance',
  'financiamiento hipotecario': 'Mortgage Financing',
  'entidad bancaria': 'Banking Institution',
  'banca & crédito hipotecario': 'Banking & Mortgage Credit',
  'banco': 'Bank',
  'notaría & bufete jurídico': 'Legal & Notary Law Firm',
  'notaria & bufete juridico': 'Legal & Notary Law Firm',
  'bufete jurídico': 'Law Firm',
  'bufete juridico': 'Law Firm',
  'firma legal': 'Law Firm',
  'asesoría legal': 'Legal Advisory',
  'legal & notarial': 'Legal & Notarial',
  'agrimensura & avalúos': 'Land Surveying & Certified Appraisals',
  'agrimensura & avaluos': 'Land Surveying & Certified Appraisals',
  'topografía y catastro': 'Topography & Cadastre',
  'arquitectura & avalúos cfia': 'Architecture & Certified Appraisals',
  'arquitectura y construcción': 'Architecture & Construction',
  'constructora': 'Construction Firm',
  'empresa constructora': 'Construction Company',
  'desarrolladora': 'Developer',
  'desarrolladora inmobiliaria': 'Real Estate Developer',
  'inspección técnica & patología constructiva': 'Technical Inspection & Structural Pathology',
  'saneamiento de títulos & catastro': 'Title & Cadastral Registry Clearance',
  'saneamiento de titulos & catastro': 'Title & Cadastral Registry Clearance',
  'marketing & fotografía inmobiliaria': 'Real Estate Marketing & Media',
  'gestión de inversión extranjera': 'Foreign Investment Advisory',
  'escrow': 'Escrow & Fiduciary Services',
  'fideicomiso & escrow': 'Trust & Escrow Services',
  'diseño y construcción de propiedades': 'Property Design & Construction',
  'diseño arquitectónico': 'Architectural Design',

  // Partner Descriptions
  'precalificación crediticia ágil, asesoría en crédito hipotecario para vivienda y condiciones preferenciales para nuestros compradores e inversionistas.':
    'Fast-track mortgage pre-qualification, home loan advisory, and preferential conditions for our buyers and investors.',
  'estudios de títulos en el registro nacional, verificación catastral libre de gravámenes, segregaciones y redacción de contratos de opción de compraventa.':
    'National Registry title searches, lien-free cadastral verification, parcel segregations, and drafting of formal purchase-sale option agreements.',
  'levantamientos topográficos georreferenciados, visado de planos catastrados y avalúos periciales certificados para entidades bancarias y el meic.':
    'Georeferenced topographical surveys, certified cadastral survey endorsements, and formal bank & MEIC certified property appraisals.',
  'servicio de depósito en garantía internacional para transacciones seguras, custodia segura y liberacin controlada de fondos para transacciones transfronterizas de alto valor, estructuras fiduciarias.':
    'International escrow custody services for secure transactions, safe custody, and controlled fund release for high-value cross-border transactions and fiduciary structures.',
  'servicio de depósito en garantía internacional para transacciones seguras, custodia segura y liberación controlada de fondos para transacciones transfronterizas de alto valor, estructuras fiduciarias.':
    'International escrow custody services for secure transactions, safe custody, and controlled fund release for high-value cross-border transactions and fiduciary structures.',
  'empresa a cargo del arquitecto berman lópez, radicado en la zona de guanacaste. diseño y construcción de propiedades en zonas de playa y zonas urbanas.':
    'Architecture and construction firm led by architect Berman López, based in Guanacaste. Custom design and high-end construction in coastal and urban settings.',
  'empresa a cargo del arquitecto berman lpez, radicado en la zona de guanacaste. diseño y construcción de propiedades en zonas de playa y zonas urbanas.':
    'Architecture and construction firm led by architect Berman López, based in Guanacaste. Custom design and high-end construction in coastal and urban settings.',
  'empresa financiera nacional para préstamos hipotecarios y personales':
    'Leading national financial institution for mortgage loans, residential financing, and personal credit lines.',
  'empresa financiera nacional para prstamos hipotecarios y personales':
    'Leading national financial institution for mortgage loans, residential financing, and personal credit lines.',
};

const GLOSSARY_REPLACEMENTS: [RegExp, string][] = [
  // Multi-word phrases first to prevent broken Spanglish
  [/\bplataforma integral de gestión inmobiliaria\b/gi, 'comprehensive real estate management platform'],
  [/\bgestión comercial y automatización de bienes raíces\b/gi, 'commercial management and real estate automation'],
  [/\bgestión inmobiliaria\b/gi, 'real estate management'],
  [/\bgestión comercial\b/gi, 'commercial management'],
  [/\basesoría inmobiliaria ética, profesional y personalizada\b/gi, 'ethical, professional, and personalized real estate advisory'],
  [/\basesoría inmobiliaria\b/gi, 'real estate advisory'],
  [/\basesoría arquitectónica\b/gi, 'architectural advisory'],
  [/\bbienes raíces\b/gi, 'real estate'],
  [/\binmobiliaria exclusiva\b/gi, 'exclusive real estate'],
  [/\bagencia inmobiliaria\b/gi, 'real estate agency'],
  [/\bempresa inmobiliaria\b/gi, 'real estate firm'],
  [/\binmobiliaria\b/gi, 'Real Estate'],
  [/\bcriterio profesional\b/gi, 'professional expertise'],
  [/\bcriterio experto\b/gi, 'expert criteria'],
  [/\bcorretaje estratégico\b/gi, 'strategic brokerage'],
  [/\banálisis de plusvalía\b/gi, 'capital gain analysis'],
  [/\brevisión catastral\b/gi, 'cadastral review'],
  [/\bacompañamiento integral\b/gi, 'comprehensive guidance'],
  [/\bpropiedades de alta plusvalía\b/gi, 'high-growth prime properties'],
  [/\bgestión de inversiones\b/gi, 'investment portfolio management'],
  [/\bsalvaguardar el patrimonio\b/gi, 'safeguard client assets'],
  [/\bportafolio de inversión\b/gi, 'investment portfolio'],
  [/\bcompradores calificados\b/gi, 'qualified buyers'],
  [/\bsaneamiento de títulos\b/gi, 'title clearance'],
  [/\bperitos certificados\b/gi, 'certified appraisers'],
  [/\bentidades financieras\b/gi, 'financial institutions'],
  [/\bzonas de cobertura\b/gi, 'coverage areas'],
  [/\bplayas\b/gi, 'beaches'],
  [/\bpacífico norte\b/gi, 'North Pacific'],
  [/\bpacífico central\b/gi, 'Central Pacific'],
  [/\bpacífico sur\b/gi, 'South Pacific'],
  [/\bvalle central\b/gi, 'Central Valley'],
  [/\bmás de (\d+) años\b/gi, 'Over $1 years'],
  [/\bespecialistas en\b/gi, 'specialists in'],
  [/\bcon más de\b/gi, 'with over'],
  [/\bgarantizar transacciones seguras\b/gi, 'ensure secure transactions'],
  [/\bexperiencia en corretaje\b/gi, 'brokerage experience'],
  [/\bnegociación y cierre\b/gi, 'negotiation and closing'],
  [/\bde autor\b/gi, 'architect-designed'],
  [/\bllave en mano\b/gi, 'turnkey'],
  [/\balta plusvalía\b/gi, 'high appreciation potential'],
];

/**
 * Synchronous local real estate translation engine.
 * Fast, deterministic, zero-latency, 100% offline support.
 */
export function autoTranslateToEnglishSync(text: string): string {
  if (!text || typeof text !== 'string') return '';
  const trimmed = text.trim();
  if (!trimmed) return '';

  // 1. Clean mojibake and normalize spacing
  const cleaned = trimmed
    .replace(/[ð\uFFFD]+/g, ' ')
    .replace(/\s+/g, ' ');

  // 2. Check cache
  const cached = getCachedTranslation(cleaned, 'en') || getCachedTranslation(trimmed, 'en');
  if (cached) return cached;

  // 3. Check exact phrase mappings (case-insensitive)
  const lower = cleaned.toLowerCase();
  const rawLower = trimmed.toLowerCase();
  if (EXACT_PHRASE_MAPPINGS[lower] || EXACT_PHRASE_MAPPINGS[rawLower]) {
    const result = EXACT_PHRASE_MAPPINGS[lower] || EXACT_PHRASE_MAPPINGS[rawLower];
    setCachedTranslation(trimmed, 'en', result);
    return result;
  }

  // 4. Agent Bios & Profile Deep Patterns
  if (/c[aá]mara costarricense/i.test(cleaned) || /asociada a la c[aá]mara/i.test(cleaned) || /bienes ra[ií]ces urbanas, de playa/i.test(cleaned) || (/profesional en (?:bienes ra[ií]ces|real estate)/i.test(cleaned) && /corredores/i.test(cleaned))) {
    const res = 'Real estate professional, affiliated with the Costa Rican Chamber of Real Estate Brokers (CCCBR). Specialized in urban, coastal, agricultural land, and commercial properties. Provides ethical, professional, and personalized advisory with a strategic focus on property marketing and real estate investment.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/atenci[oó]n personalizada para compradores, propietarios/i.test(cleaned) || /soporte de terrav[ií]a real estate/i.test(cleaned)) {
    const res = 'Personalized service for buyers, sellers, and investors backed by Terravía Real Estate.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }

  // 5. Partner description deep patterns (handles slight wording variants, missing accents, or mojibake)
  if (/precalificaci[oó]n crediticia/i.test(cleaned) || (/bac/i.test(cleaned) && /cr[eé]dito/i.test(cleaned))) {
    const res = 'Fast-track mortgage pre-qualification, home loan advisory, and preferential conditions for our buyers and investors.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/estudios de t[ií]tulos/i.test(cleaned) && /registro nacional/i.test(cleaned)) {
    const res = 'National Registry title searches, lien-free cadastral verification, parcel segregations, and drafting of formal purchase-sale option agreements.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/levantamientos topogr[aá]ficos/i.test(cleaned) || (/planos catastrados/i.test(cleaned) && /aval[uú]os/i.test(cleaned))) {
    const res = 'Georeferenced topographical surveys, certified cadastral survey endorsements, and formal bank & MEIC certified property appraisals.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/dep[oó]sito en garant[ií]a/i.test(cleaned) || /custodia segura/i.test(cleaned) || (/escrow/i.test(cleaned) && /transacciones/i.test(cleaned))) {
    const res = 'International escrow custody services for secure transactions. Safe custody and controlled release of funds for high-value cross-border transactions and fiduciary structures.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if ((/berman/i.test(cleaned) && (/arquitect/i.test(cleaned) || /guanacaste/i.test(cleaned))) || (/dise[nñ]o y construcci[oó]n/i.test(cleaned) && /zonas de playa/i.test(cleaned))) {
    const res = 'Architecture and construction firm led by architect Berman López, based in Guanacaste. Custom design and high-end construction in coastal and urban settings.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if ((/financiera nacional/i.test(cleaned) && /pr[eé]stamos/i.test(cleaned)) || (/banco nacional/i.test(cleaned) && /pr[eé]stamos/i.test(cleaned)) || /pr[eé]stamos hipotecarios y personales/i.test(cleaned)) {
    const res = 'Leading national financial institution for mortgage loans, residential financing, and personal credit lines.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }

  // 6. Platform Disclaimers, Footers & Coverage Areas
  if (/sugef 12-10/i.test(cleaned) || (/8204/i.test(cleaned) && /notarial/i.test(cleaned))) {
    const res = 'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/aviso legal/i.test(cleaned) && /alcance/i.test(cleaned)) {
    const res = 'Legal Notice & Professional Scope in Costa Rica.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if ((/bienes ra[ií]ces/i.test(cleaned) || /real estate/i.test(cleaned)) && /alta plusval[ií]a/i.test(cleaned) && /corretaje estrat[eé]gico/i.test(cleaned)) {
    const res = 'Luxury Real Estate & Exclusive Brokerage. Specialists in high-growth portfolios and strategic brokerage in Costa Rica.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/plataforma digital de propiedades/i.test(cleaned) || /asesor[ií]a inmobiliaria de alto valor/i.test(cleaned)) {
    const res = 'High-value digital real estate and advisory platform in Costa Rica.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/plataforma especializada/i.test(cleaned) && /servicios inmobiliarios/i.test(cleaned)) {
    const res = 'Specialized real estate platform, high-growth property advisory, and strategic brokerage in Costa Rica.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/plataforma integral de gesti[oó]n/i.test(cleaned) || (/crm inteligente con ia/i.test(cleaned) && /automatizaciones/i.test(cleaned))) {
    const res = 'Comprehensive real estate management platform, smart AI CRM, and 24/7 commercial automation.';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }
  if (/pac[ií]fico norte central/i.test(cleaned) || (/gam/i.test(cleaned) && /guanacaste/i.test(cleaned))) {
    const res = 'Central Valley (San José, Escazú, Santa Ana, Rohrmoser) • Central North Pacific • Guanacaste';
    setCachedTranslation(trimmed, 'en', res);
    return res;
  }

  // 5. Apply real estate glossary and sentence reconstruction
  let translated = cleaned;
  for (const [pattern, replacement] of GLOSSARY_REPLACEMENTS) {
    translated = translated.replace(pattern, replacement);
  }

  // Common sentence beginnings / connecting prepositions
  translated = translated
    .replace(/^Encuentre su propiedad ideal/gi, 'Find your ideal property')
    .replace(/^Transformamos su inversión/gi, 'We transform your investment')
    .replace(/^Especialistas en/gi, 'Specialists in')
    .replace(/^Colaboramos de la mano con/gi, 'We collaborate closely with')
    .replace(/^Nuestro equipo de/gi, 'Our team of')
    .replace(/\bcon el objetivo de\b/gi, 'aiming to')
    .replace(/\bbrindando asesoría personalizada\b/gi, 'providing bespoke advisory')
    .replace(/\bpara clientes exigentes\b/gi, 'for discerning clients');

  // Preserve initial capitalization
  if (trimmed.charAt(0) === trimmed.charAt(0).toUpperCase()) {
    translated = translated.charAt(0).toUpperCase() + translated.slice(1);
  }

  setCachedTranslation(trimmed, 'en', translated);
  return translated;
}

/**
 * Asynchronous translation with online free neural API fallback.
 * Falls back transparently to `autoTranslateToEnglishSync` on timeout or offline.
 */
export async function translateTextToEnglish(text: string): Promise<string> {
  if (!text || typeof text !== 'string') return '';
  const trimmed = text.trim();
  if (!trimmed) return '';

  const cached = getCachedTranslation(trimmed, 'en');
  if (cached) return cached;

  const exact = EXACT_PHRASE_MAPPINGS[trimmed.toLowerCase()];
  if (exact) {
    setCachedTranslation(trimmed, 'en', exact);
    return exact;
  }

  // 1. Prioridad: Endpoint neuronal interno del servidor /api/translate
  if (typeof window !== 'undefined') {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (data?.translated && typeof data.translated === 'string' && data.translated.trim()) {
          const result = data.translated.trim();
          setCachedTranslation(trimmed, 'en', result);
          return result;
        }
      }
    } catch (_) {}
  }

  // 2. Respaldo directo en cliente: Google Translate GTX
  if (typeof window !== 'undefined') {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);
      const gtxUrl = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=es&tl=en&dt=t&q=' + encodeURIComponent(trimmed);
      const res = await fetch(gtxUrl, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const result = data[0]
            .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
            .join('')
            .replace(/[¡¿]/g, '')
            .trim();
          if (result) {
            setCachedTranslation(trimmed, 'en', result);
            return result;
          }
        }
      }
    } catch (_) {}
  }

  // 3. Respaldo MyMemory
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(trimmed) + '&langpair=es|en';
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (
        data &&
        data.responseData &&
        typeof data.responseData.translatedText === 'string' &&
        data.responseData.translatedText.trim() &&
        !data.responseData.translatedText.includes('MYMEMORY WARNING')
      ) {
        let result = data.responseData.translatedText.trim();
        result = result
          .replace(/&#39;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>');

        setCachedTranslation(trimmed, 'en', result);
        return result;
      }
    }
  } catch {}

  return autoTranslateToEnglishSync(trimmed);
}

/**
 * Translates an entire AgencySettings object into English.
 * Populates all missing or outdated English fields so the user never does double-work.
 */
export async function syncTranslateBrandSettings<T extends Record<string, any>>(settings: T): Promise<T> {
  const updated = { ...settings } as any;

  // 1. Slogans & Taglines
  if (updated.mainSloganEs) {
    updated.mainSloganEn = await translateTextToEnglish(updated.mainSloganEs);
  }
  if (updated.taglineEs) {
    updated.taglineEn = await translateTextToEnglish(updated.taglineEs);
  }

  // 2. Footer texts
  if (updated.footerDescriptionEs) {
    updated.footerDescriptionEn = await translateTextToEnglish(updated.footerDescriptionEs);
  }
  if (updated.footerCoverageEs) {
    updated.footerCoverageEn = await translateTextToEnglish(updated.footerCoverageEs);
  }
  if (updated.footerDisclaimerEs) {
    updated.footerDisclaimerEn = await translateTextToEnglish(updated.footerDisclaimerEs);
  }

  // 3. Subtitle
  if (updated.subtitle && !updated.subtitleEn) {
    updated.subtitleEn = await translateTextToEnglish(updated.subtitle);
  }
  // 4. Agents
  if (Array.isArray(updated.agents)) {
    updated.agents = await Promise.all(
      updated.agents.map(async (agent: any) => {
        const nextAgent = { ...agent };
        if (nextAgent.role && (!nextAgent.roleEn || nextAgent.roleEn === nextAgent.role)) {
          nextAgent.roleEn = await translateTextToEnglish(nextAgent.role);
        }
        if (nextAgent.description && (!nextAgent.descriptionEn || nextAgent.descriptionEn === nextAgent.description)) {
          nextAgent.descriptionEn = await translateTextToEnglish(nextAgent.description);
        }
        return nextAgent;
      })
    );
  }

  // 5. Custom Services (Servicios Anexos Opcionales)
  if (Array.isArray(updated.customServices)) {
    updated.customServices = await Promise.all(
      updated.customServices.map(async (srv: any) => {
        const nextSrv = { ...srv };
        if (nextSrv.name && (!nextSrv.nameEn || nextSrv.nameEn === nextSrv.name)) {
          nextSrv.nameEn = await translateTextToEnglish(nextSrv.name);
        }
        if (nextSrv.description && (!nextSrv.descriptionEn || nextSrv.descriptionEn === nextSrv.description)) {
          nextSrv.descriptionEn = await translateTextToEnglish(nextSrv.description);
        }
        return nextSrv;
      })
    );
  }

  // 6. Strategic Partners & Allies
  if (Array.isArray(updated.partners)) {
    updated.partners = await Promise.all(
      updated.partners.map(async (partner: any) => {
        const nextPartner = { ...partner };
        if (nextPartner.category && (!nextPartner.categoryEn || nextPartner.categoryEn === nextPartner.category)) {
          nextPartner.categoryEn = await translateTextToEnglish(nextPartner.category);
        }
        if (nextPartner.description && (!nextPartner.descriptionEn || nextPartner.descriptionEn === nextPartner.description)) {
          nextPartner.descriptionEn = await translateTextToEnglish(nextPartner.description);
        }
        return nextPartner;
      })
    );
  }

  return updated as T;
}
