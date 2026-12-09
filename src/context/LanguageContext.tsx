import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'es' | 'en';

export interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string, fallback?: string) => string;
  translationRevision?: number;
}

const TRANSLATIONS: Record<Language, Record<string, string>> = {
  es: {
    // Top Bar & Nav
    'nav.catalog': 'Catálogo de Inmuebles',
    'nav.search': 'Buscador Avanzado',
    'nav.mortgage': 'Simulador Hipotecario',
    'nav.team': 'Equipo & Peritajes',
    'nav.sell': 'Vender Propiedad',
    'nav.whatsapp': 'WhatsApp',
    'nav.portal': 'Portal',
    'nav.back_to_portal': 'Volver al Portal Público',
    'nav.owners_badge': 'Propietarios',

    // Dual audience switcher
    'mode.buyer': 'Busco Casa o Lote',
    'mode.seller': 'Quiero Vender',

    // Hero section
    'hero.badge': 'Bienes Raíces & Asesoría Inmobiliaria Exclusiva',
    'hero.default_slogan': 'Encuentre su propiedad ideal con criterio profesional y broker especializado.',
    'hero.default_tagline': 'Transformamos su inversión en Costa Rica con rigor técnico, análisis de plusvalía, revisión catastral y acompañamiento inmobiliario integral.',
    'hero.btn_advisor': 'WhatsApp Asesor Inmobiliario',
    'hero.btn_liseth': 'WhatsApp Asesoría',
    'hero.sell_banner_title': '¿Desea Vender o Requiere Asesoría Inmobiliaria?',
    'hero.sell_banner_sub': 'Submódulo para propietarios: análisis de mercado y red de compradores',
    'hero.sell_banner_btn': 'Vender →',

    // Search filters
    'filter.operation': 'Operación',
    'filter.all': 'Todos',
    'filter.buy_sell': 'Compra / Venta',
    'filter.rent': 'Alquiler',
    'filter.type': 'Tipo de Propiedad',
    'filter.houses': 'Casas',
    'filter.lots': 'Lotes',
    'filter.apartments': 'Apartamentos',
    'filter.currency': 'Moneda',
    'filter.province': 'Provincia',
    'filter.canton': 'Cantón',
    'filter.district': 'Distrito',
    'filter.max_price': 'Precio Máximo',
    'filter.any_price': 'Cualquiera',
    'filter.search_btn': 'Buscar Inmuebles',
    'filter.results_count': 'Inmuebles Encontrados',
    'filter.reset': 'Restablecer Filtros',

    // Catalog
    'catalog.badge': 'Catálogo Exclusivo Costa Rica',
    'catalog.title': 'Propiedades Destacadas',
    'catalog.sub': 'Inmuebles seleccionados y evaluados con criterio profesional de mercado, análisis de plusvalía y verificación legal integral.',
    'catalog.no_results': 'No se encontraron propiedades',
    'catalog.no_results_sub': 'Pruebe ajustando los filtros de zona, tipo o rango de precio.',
    'catalog.count_label': 'Inmuebles',
    'catalog.view_detail': 'Ver Ficha & Planos',
    'catalog.cfia_certified': 'Asesoría Profesional Incluida',

    // Specs
    'spec.construction': 'Construcción',
    'spec.lot': 'Lote',
    'spec.bedrooms': 'Hab.',
    'spec.bathrooms': 'Baños',

    // Mortgage Calculator
    'calc.badge': 'Herramienta de Asesoría Financiera',
    'calc.title': 'Simulador Hipotecario & Gastos de Traspaso',
    'calc.sub': 'Proyecte su cuota mensual estimada, prima requerida y desglose de honorarios notariales con las tasas vigentes del sistema bancario costarricense.',

    // Team
    'team.badge': 'Liderazgo & Compromiso Profesional',
    'team.title': 'Nuestro Equipo y Experiencia',
    'team.sub': 'Más de 12 años brindando criterio profesional, análisis de mercado y corretaje estratégico para salvaguardar el patrimonio de nuestros clientes en Costa Rica.',

    // Seller Advisory Section
    'seller.badge': 'Módulo Exclusivo para Propietarios',
    'seller.title': 'Venda su Propiedad con Asesoría Profesional y Acompañamiento Integral',
    'seller.sub': 'Maximizamos el valor real de su inmueble con análisis de mercado especializado, saneamiento de títulos y conexión directa con compradores calificados.',
    'seller.btn': 'Iniciar Solicitud de Venta o Valoración',

    // Footer
    'footer.disclaimer': 'Cumplimiento SUGEF 12-10 • Ley 8204 y Protocolo de Comisión Notarial en Costa Rica.',
    'footer.rights': 'Todos los derechos reservados.',
    'footer.restricted_crm': 'Acceso Restringido al CRM',
    'footer.direct_contact': 'Contacto Directo',
    'footer.coverage_areas': 'Zonas de Cobertura',
    'footer.accreditation': 'Respaldo Profesional Multidisciplinario',
    'footer.terms': 'Términos de Servicio',
    'footer.privacy': 'Política de Privacidad',

    // Property Detail Modal
    'modal.overview': 'Resumen & Detalles',
    'modal.investment_simulator': 'Simulador de Inversión & Cuota',
    'modal.property_ref': 'Expediente',
    'modal.operation_sale': 'Venta',
    'modal.operation_rent': 'Alquiler',
    'modal.operation_exclusive': 'Exclusiva',
    'modal.schedule_visit': 'Agendar Visita Técnica',
    'modal.download_file': 'Descargar Ficha Técnica',
    'modal.ask_whatsapp': 'Consultar por WhatsApp',
    'modal.share_property': 'Compartir Inmueble',
    'modal.link_copied': '¡Enlace copiado al portapapeles!',
    'modal.features_title': 'Características & Amenidades',
    'modal.description_title': 'Descripción del Inmueble',
    'modal.specs_title': 'Ficha Técnica del Inmueble',
    'modal.legal_backing': 'Respaldo Legal & Asesoría Integral',
    'modal.legal_disclaimer': 'Inmueble evaluado con criterio profesional y estudio registral verificado.',
    'modal.close': 'Cerrar',
    'modal.gallery': 'Galería de Fotos',
    'modal.photo_counter': 'Foto',
    'modal.of': 'de',
    'modal.total_investment': 'Total Inversión Requerida',
    'modal.closing_costs': 'Gastos Legales & Traspaso (~3.7%)',
    'modal.down_payment': 'Prima Requerida',
    'modal.loan_amount': 'Monto a Financiar',
    'modal.monthly_payment': 'Cuota Mensual Estimada',
    'modal.bank_rate': 'Tasa Bancaria Referencial',
    'modal.calculated_with': 'Calculado a 30 años plazo',
    'modal.advisor_title': 'Asesoría Personalizada',
    'modal.talk_to_architect': 'Hablar con el Asesor Inmobiliario',
    'modal.talk_to_advisor': 'Consultar con Asesor',

    // Property Card
    'card.view_detail': 'Ver Ficha & Planos',
    'card.whatsapp': 'WhatsApp',
    'card.exclusive': 'Exclusiva',
    'card.cfia': 'Criterio Profesional',
    'card.beds': 'hab.',
    'card.baths': 'baños',
    'card.lot': 'Lote',
    'card.built': 'Const.',
    'card.share': 'Compartir',

    // Mortgage Calculator & Simulator
    'calc.sim_title': 'Simulador Hipotecario & Traspaso',
    'calc.bank_params': 'Parámetros Bancarios Costa Rica (USD / CRC)',
    'calc.usd_tab': 'Dólares (USD $)',
    'calc.crc_tab': 'Colones (CRC ₡)',
    'calc.daily_rate': 'Cambio del día:',
    'calc.auto_updated': 'Actualizado hoy',
    'calc.main_data': 'Dato Principal • Total Inversión Requerida',
    'calc.value_transfer': 'Valor + Traspaso',
    'calc.total_formula': 'Suma Total Inmueble + Gastos Legales y Traspaso (3.7%):',
    'calc.property_value': 'Valor Inmueble:',
    'calc.legal_costs': 'Gastos Legales & Traspaso:',
    'calc.bank_selector': 'Entidad Bancaria de Referencia',
    'calc.ref_rate': 'Tasa ref:',
    'calc.property_price_label': 'Valor del Inmueble',
    'calc.downpayment_option': 'Opción de Prima / Enganche',
    'calc.effective_rate': 'Efectiva:',
    'calc.dp_10': '10% Prima',
    'calc.dp_10_sub': '(Mínima)',
    'calc.dp_20': '20% Prima',
    'calc.dp_20_sub': '(Estándar)',
    'calc.dp_custom': 'Mayor (+20%)',
    'calc.dp_custom_sub': 'Personalizado',
    'calc.custom_dp_heading': 'Definir prima mayor al 10% o 20%:',
    'calc.custom_pct': 'Porcentaje Mayor (%)',
    'calc.custom_amt': 'O Monto Exacto',
    'calc.calculated_dp': 'Monto de Prima Calculado:',
    'calc.monthly_payment': 'Cuota mensual estimada:',
    'calc.term_30': '30 años plazo',
    'calc.loan_amount': 'Monto Total a Financiar (Préstamo Hipotecario):',
    'calc.pct_property': 'del valor del inmueble',
    'calc.closing_costs_desc': 'Gastos Legales & Traspaso Estimados (~3.7%):',
    'calc.stamps_registry': 'Timbres fiscales, Registro Nacional y notariado oficial',
    'calc.insurance_note': 'El dato de seguros (pólizas de vida, desempleo e incendio) se incluye al realizar la cotización formal con el banco de su preferencia.',
    'calc.regulatory_note': 'Cálculo referencial con tasa estimada según la entidad bancaria elegida. Aranceles notariales y registrales sujetos a la tabla arancelaria oficial de Costa Rica.',

    // Search & Filters Extra
    'search.all_categories': 'Todas',
    'search.houses': 'Casas',
    'search.luxury_houses': 'Casas de Lujo',
    'search.apartments': 'Apartamentos',
    'search.lots': 'Lotes & Terrenos',
    'search.commercial': 'Comercial & Bodegas',
    'search.operation_all': 'Comprar / Alquilar',
    'search.buy': 'Comprar',
    'search.rent': 'Alquilar',
    'search.min_beds': 'Habitaciones',
    'search.min_baths': 'Baños',
    'search.any': 'Cualquiera',
    'search.price_range': 'Rango de Precio',
    'search.all_provinces': 'Todas las Provincias',
    'search.all_cantons': 'Todos los Cantones',
    'search.keywords': 'Palabras clave (ej: piscina, vista, Escazú)',
    'search.filter_btn': 'Ver Propiedades Encontradas',
    'search.clear': 'Limpiar Filtros',
    'search.currency_usd': 'Dólares (USD $)',
    'search.currency_crc': 'Colones (CRC ₡)',

    // Seller Modal & Module
    'seller.modal_title': 'Módulo para Propietarios',
    'seller.sell_tab': 'Quiero Vender',
    'seller.rent_tab': 'Poner en Renta',
    'seller.advisory_tab': 'Asesoría Inmobiliaria',
    'seller.commission_note': 'La comisión por el servicio de promoción y venta de la propiedad es del 5% del valor que se logre vender la propiedad y en base a ese 5% del valor que se vende la propiedad se suma un IVA del 13% (pagadero únicamente contra el éxito de la venta formal por parte de la empresa y cierre de la venta). Por disposición legal y normativa tributaria, somos recaudadores de IVA obligatoriamente por la actividad que desarrollamos en bienes raíces. Alquiler: Costo del servicio equivalente al 1er mes de alquiler (exceptuando el depósito en administración del propietario).',
    'seller.full_name': 'Nombre Completo *',
    'seller.phone': 'Teléfono / WhatsApp *',
    'seller.email': 'Correo Electrónico',
    'seller.property_type': 'Tipo de Propiedad *',
    'seller.location': 'Ubicación / Cantón *',
    'seller.estimated_price': 'Precio Pretendido o Estimado',
    'seller.additional_services': 'Servicios Anexos Opcionales (Costos a Cotizar):',
    'seller.service_cfia': 'Avalúo técnico profesional',
    'seller.service_market': 'Análisis de mercado (Precio Vendible)',
    'seller.service_legal': 'Saneamiento legal registral y catastral',
    'seller.service_inspect': 'Inspección técnica de patologías',
    'seller.notes': 'Notas adicionales',
    'seller.submit': 'Solicitar Asesoría Inmobiliaria Experta',
    'seller.submitting': 'Enviando solicitud...',
    'seller.success_title': 'Solicitud Registrada',
    'seller.success_desc': 'Nuestro equipo de asesores se pondrá en contacto a la brevedad.',
    'seller.contact_wa': 'Contactar Asesor Inmobiliario',

    // Language Toggle
    'lang.es': 'Español',
    'lang.en': 'English',
    'lang.short_es': 'ES',
    'lang.short_en': 'EN',
  },
  en: {
    // Top Bar & Nav
    'nav.catalog': 'Properties Catalog',
    'nav.search': 'Advanced Search',
    'nav.mortgage': 'Mortgage Calculator',
    'nav.team': 'Team & Advisory',
    'nav.sell': 'Sell Property',
    'nav.whatsapp': 'WhatsApp',
    'nav.portal': 'Portal',
    'nav.back_to_portal': 'Back to Public Portal',
    'nav.owners_badge': 'Owners',

    // Dual audience switcher
    'mode.buyer': 'Looking for Home or Lot',
    'mode.seller': 'I Want to Sell',

    // Hero section
    'hero.badge': 'Real Estate & Exclusive Advisory',
    'hero.default_slogan': 'Find your ideal property with professional criteria and specialized brokerage.',
    'hero.default_tagline': 'We elevate your investment in Costa Rica with technical rigor, surplus value analysis, cadastral review, and dedicated real estate guidance.',
    'hero.btn_advisor': 'WhatsApp Real Estate Advisor',
    'hero.btn_liseth': 'WhatsApp Advisory',
    'hero.sell_banner_title': 'Looking to Sell or Need Real Estate Advisory?',
    'hero.sell_banner_sub': 'Owners submodule: market assessment and qualified buyers network',
    'hero.sell_banner_btn': 'Sell →',

    // Search filters
    'filter.operation': 'Operation',
    'filter.all': 'All',
    'filter.buy_sell': 'Buy / Sale',
    'filter.rent': 'Rent',
    'filter.type': 'Property Type',
    'filter.houses': 'Houses',
    'filter.lots': 'Lots & Land',
    'filter.apartments': 'Condos & Apts',
    'filter.currency': 'Currency',
    'filter.province': 'Province',
    'filter.canton': 'Canton',
    'filter.district': 'District',
    'filter.max_price': 'Max Price',
    'filter.any_price': 'Any Price',
    'filter.search_btn': 'Search Properties',
    'filter.results_count': 'Properties Found',
    'filter.reset': 'Reset Filters',

    // Catalog
    'catalog.badge': 'Exclusive Costa Rica Portfolio',
    'catalog.title': 'Featured Properties',
    'catalog.sub': 'Curated properties evaluated with professional market criteria, capital gain feasibility, and comprehensive legal verification.',
    'catalog.no_results': 'No properties found',
    'catalog.no_results_sub': 'Try adjusting your zone, property type, or price filters.',
    'catalog.count_label': 'Properties',
    'catalog.view_detail': 'View Specs & Plans',
    'catalog.cfia_certified': 'Professional Advisory Included',

    // Specs
    'spec.construction': 'Built',
    'spec.lot': 'Lot',
    'spec.bedrooms': 'Beds',
    'spec.bathrooms': 'Baths',

    // Mortgage Calculator
    'calc.badge': 'Financial Advisory Tool',
    'calc.title': 'Mortgage & Closing Costs Simulator',
    'calc.sub': 'Project your estimated monthly payment, required down payment, and notary transfer fee breakdown using current Costa Rican banking rates.',

    // Team
    'team.badge': 'Professional Leadership & Integrity',
    'team.title': 'Our Team & Expertise',
    'team.sub': 'Over 12 years providing professional criteria, market analysis, and strategic brokerage to protect our clients’ real estate assets in Costa Rica.',

    // Seller Advisory Section
    'seller.badge': 'Exclusive Property Owners Module',
    'seller.title': 'Sell Your Property with Professional Advisory & Comprehensive Support',
    'seller.sub': 'We maximize the true market value of your property with professional market appraisals, title sanitation, and direct connection to qualified buyers.',
    'seller.btn': 'Start Listing or Appraisal Request',

    // Footer
    'footer.disclaimer': 'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.',
    'footer.rights': 'All rights reserved.',
    'footer.restricted_crm': 'Restricted CRM Access',
    'footer.direct_contact': 'Direct Contact',
    'footer.coverage_areas': 'Coverage Areas',
    'footer.accreditation': 'Multidisciplinary Professional Accreditation',
    'footer.terms': 'Terms of Service',
    'footer.privacy': 'Privacy Policy',

    // Property Detail Modal
    'modal.overview': 'Overview & Details',
    'modal.investment_simulator': 'Investment & Payment Simulator',
    'modal.property_ref': 'File Ref',
    'modal.operation_sale': 'For Sale',
    'modal.operation_rent': 'For Rent',
    'modal.operation_exclusive': 'Exclusive',
    'modal.schedule_visit': 'Schedule Technical Visit',
    'modal.download_file': 'Download Property File',
    'modal.ask_whatsapp': 'Inquire on WhatsApp',
    'modal.share_property': 'Share Property',
    'modal.link_copied': 'Link copied to clipboard!',
    'modal.features_title': 'Features & Amenities',
    'modal.description_title': 'Property Description',
    'modal.specs_title': 'Technical Property Specifications',
    'modal.legal_backing': 'Legal & Professional Advisory Endorsement',
    'modal.legal_disclaimer': 'Property evaluated with professional market standards and verified title/cadastral records.',
    'modal.close': 'Close',
    'modal.gallery': 'Photo Gallery',
    'modal.photo_counter': 'Photo',
    'modal.of': 'of',
    'modal.total_investment': 'Total Required Investment',
    'modal.closing_costs': 'Legal & Transfer Fees (~3.7%)',
    'modal.down_payment': 'Required Down Payment',
    'modal.loan_amount': 'Loan Amount to Finance',
    'modal.monthly_payment': 'Estimated Monthly Payment',
    'modal.bank_rate': 'Reference Bank Rate',
    'modal.calculated_with': 'Calculated for a 30-year term',
    'modal.advisor_title': 'Tailored Consultation',
    'modal.talk_to_architect': 'Consult with Real Estate Advisor',
    'modal.talk_to_advisor': 'Consult with Advisor',

    // Property Card
    'card.view_detail': 'View Specs & Plans',
    'card.whatsapp': 'WhatsApp',
    'card.exclusive': 'Exclusive',
    'card.cfia': 'Expert Advisory',
    'card.beds': 'beds',
    'card.baths': 'baths',
    'card.lot': 'Lot',
    'card.built': 'Built',
    'card.share': 'Share',

    // Mortgage Calculator & Simulator
    'calc.sim_title': 'Mortgage & Transfer Simulator',
    'calc.bank_params': 'Costa Rica Banking Parameters (USD / CRC)',
    'calc.usd_tab': 'US Dollars (USD $)',
    'calc.crc_tab': 'Colones (CRC ₡)',
    'calc.daily_rate': 'Daily exchange rate:',
    'calc.auto_updated': 'Updated today',
    'calc.main_data': 'Key Figure • Total Required Investment',
    'calc.value_transfer': 'Price + Transfer Fees',
    'calc.total_formula': 'Total Sum of Property Value + Legal & Transfer Fees (3.7%):',
    'calc.property_value': 'Property Value:',
    'calc.legal_costs': 'Legal & Transfer Fees:',
    'calc.bank_selector': 'Reference Banking Institution',
    'calc.ref_rate': 'Benchmark rate:',
    'calc.property_price_label': 'Property Price',
    'calc.downpayment_option': 'Down Payment Option',
    'calc.effective_rate': 'Effective:',
    'calc.dp_10': '10% Down',
    'calc.dp_10_sub': '(Minimum)',
    'calc.dp_20': '20% Down',
    'calc.dp_20_sub': '(Standard)',
    'calc.dp_custom': 'Higher (+20%)',
    'calc.dp_custom_sub': 'Custom',
    'calc.custom_dp_heading': 'Set down payment higher than 10% or 20%:',
    'calc.custom_pct': 'Higher Percentage (%)',
    'calc.custom_amt': 'Or Exact Amount',
    'calc.calculated_dp': 'Calculated Down Payment:',
    'calc.monthly_payment': 'Estimated monthly payment:',
    'calc.term_30': '30-year term',
    'calc.loan_amount': 'Total Loan Amount to Finance (Mortgage):',
    'calc.pct_property': 'of property value',
    'calc.closing_costs_desc': 'Estimated Legal & Transfer Fees (~3.7%):',
    'calc.stamps_registry': 'Fiscal stamps, National Registry and official notary fees',
    'calc.insurance_note': 'Insurance policies (life, unemployment, and hazard/fire) are calculated upon formal pre-approval with your selected bank.',
    'calc.regulatory_note': 'Reference estimate calculated with benchmark rate for selected bank. Notary and registry fees governed by official Costa Rican tariff laws.',

    // Search & Filters Extra
    'search.all_categories': 'All',
    'search.houses': 'Houses',
    'search.luxury_houses': 'Luxury Homes',
    'search.apartments': 'Condos & Apts',
    'search.lots': 'Lots & Land',
    'search.commercial': 'Commercial & Industrial',
    'search.operation_all': 'Buy / Rent',
    'search.buy': 'Buy',
    'search.rent': 'Rent',
    'search.min_beds': 'Bedrooms',
    'search.min_baths': 'Bathrooms',
    'search.any': 'Any',
    'search.price_range': 'Price Range',
    'search.all_provinces': 'All Provinces',
    'search.all_cantons': 'All Cantons',
    'search.keywords': 'Keywords (e.g., pool, views, Escazú)',
    'search.filter_btn': 'View Found Properties',
    'search.clear': 'Clear Filters',
    'search.currency_usd': 'US Dollars (USD $)',
    'search.currency_crc': 'Colones (CRC ₡)',

    // Seller Modal & Module
    'seller.modal_title': 'Property Owners Module',
    'seller.sell_tab': 'I Want to Sell',
    'seller.rent_tab': 'Put for Rent',
    'seller.advisory_tab': 'Appraisal / Advisory',
    'seller.commission_note': 'Sale: Promotion and sale service commission is 5% of the finalized property sale value, plus 13% VAT calculated on that 5% fee (payable strictly upon formal successful closing of the sale by the company). By legal statute and tax regulation, we are mandatory VAT collectors for real estate brokerage activities. Rental: Service fee equivalent to the 1st month rent (excluding security deposit held by the owner).',
    'seller.full_name': 'Full Name *',
    'seller.phone': 'Phone / WhatsApp *',
    'seller.email': 'Email Address',
    'seller.property_type': 'Property Type *',
    'seller.location': 'Location / Canton *',
    'seller.estimated_price': 'Asking or Estimated Price',
    'seller.additional_services': 'Additional Services (Cost to Quote):',
    'seller.service_cfia': 'Official certified technical appraisal',
    'seller.service_market': 'Market analysis (Sellable Price Assessment)',
    'seller.service_legal': 'Title, registry and cadastral clearing',
    'seller.service_inspect': 'Architectural and structural pathology inspection',
    'seller.notes': 'Additional notes',
    'seller.submit': 'Request Consultation with Real Estate Advisor',
    'seller.submitting': 'Submitting request...',
    'seller.success_title': 'Application Received',
    'seller.success_desc': 'Our principal advisor will contact you shortly.',
    'seller.contact_wa': 'Contact Real Estate Advisor',

    // Language Toggle
    'lang.es': 'Español',
    'lang.en': 'English',
    'lang.short_es': 'ES',
    'lang.short_en': 'EN',
  },
};

const LanguageContext = createContext<LanguageContextType>({
  language: 'es',
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (key: string, fallback?: string) => fallback || key,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bbr_portal_lang');
      if (saved === 'en' || saved === 'es') return saved;
    }
    return 'es';
  });
  const [translationRevision, setTranslationRevision] = useState<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleTranslationUpdated = () => {
      setTranslationRevision((v) => v + 1);
    };
    window.addEventListener('bbr-translation-updated', handleTranslationUpdated);
    return () => {
      window.removeEventListener('bbr-translation-updated', handleTranslationUpdated);
    };
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('bbr_portal_lang', lang);
    } catch {
      // safe fallback
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'es' ? 'en' : 'es');
  };

  const t = (key: string, fallback?: string): string => {
    const translation = TRANSLATIONS[language]?.[key];
    if (translation) return translation;
    const esFallback = TRANSLATIONS.es[key];
    if (esFallback) return esFallback;
    return fallback || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t, translationRevision }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
