import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { AgencySettings, AgentProfile, AgencyServiceItem, AgencyPartner, AgentSocialLinks } from '../types';
import { BRAND_ASSETS } from '../data/initialData';
import { ThemeId, isValidThemeId, applyTheme } from './themeService';
import { deepFixMojibake } from '../utils/textEncodingFixer';

const SETTINGS_STORAGE_KEY = 'bbr_agency_settings_v1';

export function getSettingsDocId(): string {
  if (typeof window !== 'undefined' && window.location) {
    const port = window.location.port;
    if (port) return `instance_${port}`;
    const host = window.location.hostname.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
    if (host && !host.includes('localhost') && !host.includes('127_0_0_1')) {
      if (host.includes('terravia')) return 'instance_3002';
      if (host.includes('prosperidad')) return 'instance_3001';
      if (host.includes('berman')) return 'instance_3003';
      return `instance_${host}`;
    }
  }
  return 'instance_main';
}

export const DEFAULT_AGENCY_PARTNERS: AgencyPartner[] = [
  {
    id: 'partner-bac',
    name: 'BAC San José Costa Rica',
    logoUrl: 'https://images.unsplash.com/photo-1541354329998-f4d9a9f9297f?auto=format&fit=crop&w=400&q=80',
    description: 'Precalificación crediticia ágil, asesoría en crédito hipotecario para vivienda y condiciones preferenciales para nuestros compradores e inversionistas.',
    descriptionEn: 'Fast-track mortgage pre-qualification, home loan advisory, and preferential conditions for our buyers and investors.',
    websiteUrl: 'https://www.baccredomatic.com',
    category: 'Financiamiento Hipotecario',
    categoryEn: 'Mortgage Financing',
    active: true,
    displayOrder: 1,
  },
  {
    id: 'partner-legal',
    name: 'Bufete Notarial & Asesoría Registral',
    logoUrl: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=400&q=80',
    description: 'Estudios de títulos en el Registro Nacional, verificación catastral libre de gravámenes, segregaciones y redacción de contratos de opción de compraventa.',
    descriptionEn: 'National Registry title searches, lien-free cadastral verification, parcel segregations, and drafting of formal purchase-sale option agreements.',
    websiteUrl: 'https://www.rnpdigital.com',
    category: 'Legal & Notarial',
    categoryEn: 'Legal & Notary Law Firm',
    active: true,
    displayOrder: 2,
  },
  {
    id: 'partner-peritaje',
    name: 'Gabinete de Peritajes & Topografía CFIA',
    logoUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=400&q=80',
    description: 'Levantamientos topográficos georreferenciados, visado de planos catastrados y avalúos periciales certificados para entidades bancarias y el MEIC.',
    descriptionEn: 'Georeferenced topographical surveys, certified cadastral survey endorsements, and formal bank & MEIC certified property appraisals.',
    websiteUrl: 'https://cfia.or.cr',
    category: 'Agrimensura & Avalúos',
    categoryEn: 'Land Surveying & Certified Appraisals',
    active: true,
    displayOrder: 3,
  },
];

export const DEFAULT_AGENCY_SERVICES: AgencyServiceItem[] = [
  {
    id: 'cma',
    name: 'Análisis Comparativo de Mercado (Precio Vendible)',
    nameEn: 'Comparative Market Analysis (CMA / Target Price)',
    description: 'Estudio de absorción y comparables de la zona para fijar un precio competitivo y rápido de colocar.',
    descriptionEn: 'Absorption study and local market comparables to establish a competitive, fast-closing asking price.',
    enabled: true,
  },
  {
    id: 'saneamiento',
    name: 'Saneamiento Legal, Registral y Catastral',
    nameEn: 'Legal, Title & Cadastral Due Diligence',
    description: 'Verificación de gravámenes, linderos, planos y debida diligencia de títulos.',
    descriptionEn: 'Verification of liens, boundary lines, registered survey plans, and formal title clearances.',
    enabled: true,
  },
  {
    id: 'avaluo',
    name: 'Avalúo Técnico Pericial',
    nameEn: 'Certified Technical Appraisal',
    description: 'Dictamen pericial formal para respaldo financiero y comercial.',
    descriptionEn: 'Formal technical appraisal report for banking institutions, tax, and commercial backing.',
    enabled: false,
  },
  {
    id: 'inspeccion',
    name: 'Inspección de Estado y Mantenimiento',
    nameEn: 'Condition & Structural Inspection',
    description: 'Diagnóstico técnico del estado general del inmueble y potencial constructivo.',
    descriptionEn: 'Technical diagnostic of property conservation status and construction potential.',
    enabled: false,
  },
];

export const DEFAULT_AGENCY_SOCIAL_LINKS: AgentSocialLinks = {
  instagram: '',
  instagramVisible: true,
  facebook: '',
  facebookVisible: true,
  tiktok: '',
  tiktokVisible: true,
  linkedin: '',
  linkedinVisible: true,
  youtube: '',
  youtubeVisible: true,
  twitter: '',
  twitterVisible: false,
  website: '',
  websiteVisible: false,
  customList: [],
};

export const DEFAULT_ADVISOR_SOCIAL_LINKS: AgentSocialLinks = {
  instagram: '',
  instagramVisible: true,
  facebook: '',
  facebookVisible: true,
  tiktok: '',
  tiktokVisible: true,
  linkedin: '',
  linkedinVisible: true,
  youtube: '',
  youtubeVisible: true,
  twitter: '',
  twitterVisible: false,
  website: '',
  websiteVisible: false,
  customList: [],
};

export const DEFAULT_AGENTS: AgentProfile[] = [
  {
    id: 'agent-director',
    name: 'Director Inmobiliario',
    role: 'Director Inmobiliario & Perito Valuador',
    roleEn: 'Senior Broker & Real Estate Appraiser',
    description: 'Especialista en análisis pericial, avalúo inmobiliario certificado, revisión de normativas registrales, análisis de plusvalía y negociación integral en bienes raíces de alta gama.',
    descriptionEn: 'Specialist in certified property appraisal, cadastral due diligence, surplus value assessment, and luxury real estate transactions in Costa Rica.',
    phoneWhatsapp: '50670255586',
    phone: '+506 7025-5586',
    email: 'director@brokerflow.app',
    photoUrl: BRAND_ASSETS.avatarMain,
    avatarUrl: BRAND_ASSETS.avatarMain,
    techBadge: 'Asesor Senior',
    isPrimary: true,
    isMaster: true,
    active: true,
    displayOrder: 1,
    showInPublicWeb: true,
    socialLinks: { ...DEFAULT_ADVISOR_SOCIAL_LINKS },
  },
  {
    id: 'agent-comercial',
    name: 'Asesor Comercial',
    role: 'Asesor Inmobiliario & Atención a Clientes',
    roleEn: 'Real Estate Advisor & Client Relations',
    description: 'Especialista en prospección de clientes compradores calificados, coordinación de visitas, atención personalizada y gestión comercial de la cartera residencial y comercial.',
    descriptionEn: 'Specialist in qualifying prospective buyer leads, showing coordination, bespoke client care, and commercial administration of residential and investment portfolios.',
    phoneWhatsapp: '50672118002',
    phone: '+506 7211-8002',
    email: 'ventas@brokerflow.app',
    photoUrl: BRAND_ASSETS.avatarLiseth,
    avatarUrl: BRAND_ASSETS.avatarLiseth,
    techBadge: 'Asesor Certificado',
    isPrimary: false,
    active: true,
    displayOrder: 2,
    showInPublicWeb: true,
    socialLinks: { ...DEFAULT_ADVISOR_SOCIAL_LINKS },
  },
  {
    id: 'agent-mesa-tecnica',
    name: 'Mesa Técnica & Legal',
    role: 'Peritajes Técnicos, Topografía & Notaría',
    roleEn: 'Technical Appraisals, Surveying & Notary Firm',
    description: 'Estructuración jurídica de contratos de opción de compraventa, saneamiento registral, segregaciones de lotes, visados municipales y asesoría bancaria personalizada en Costa Rica.',
    descriptionEn: 'Legal structuring of purchase contracts, title & lien sanitation, lot segregations, municipal visas, and tailored banking credit desk advisory across Costa Rica.',
    phoneWhatsapp: '50670255586',
    phone: '+506 7025-5586',
    email: 'legal@brokerflow.app',
    photoUrl: '',
    avatarUrl: '',
    techBadge: 'Peritaje & Notaría',
    isPrimary: false,
    active: true,
    displayOrder: 3,
    showInPublicWeb: true,
    socialLinks: { ...DEFAULT_ADVISOR_SOCIAL_LINKS },
  },
];

export const DEFAULT_AGENCY_SETTINGS: AgencySettings = {
  agencyName: 'BrokerFlow',
  shortName: 'BrokerFlow',
  subtitle: 'Plataforma Inmobiliaria & CRM Inteligente',
  logoUrl: BRAND_ASSETS.logoHeader,
  logoFooterUrl: BRAND_ASSETS.logoFooter,
  mainSloganEs: 'Encuentre su propiedad ideal con asesoría inmobiliaria y criterio experto.',
  mainSloganEn: 'Find your ideal property with expert real estate insight and criteria.',
  taglineEs: 'Impulsamos su negocio inmobiliario con rigor técnico, análisis de plusvalía y acompañamiento integral.',
  taglineEn: 'We empower your real estate operations with technical rigor and comprehensive CRM automation.',
  generalWhatsapp: '50670255586',
  contactEmail: 'contacto@brokerflow.app',
  agents: DEFAULT_AGENTS,
  customServices: DEFAULT_AGENCY_SERVICES,
  partners: DEFAULT_AGENCY_PARTNERS,
  socialLinks: DEFAULT_AGENCY_SOCIAL_LINKS,

  // Footer default content
  footerDescriptionEs: 'Plataforma integral de gestión inmobiliaria, CRM inteligente con IA y automatizaciones 24/7.',
  footerDescriptionEn: 'Comprehensive real estate management platform, AI-powered CRM, and 24/7 automations.',
  footerCoverageEs: 'Cobertura nacional e internacional para brokers, agencias y asesores independientes.',
  footerCoverageEn: 'National and international coverage for brokers, agencies, and independent advisors.',
  footerDisclaimerEs: 'Plataforma tecnológica para la gestión comercial y automatización de bienes raíces.',
  footerDisclaimerEn: 'Technology platform for real estate commercial management and workflow automation.',
  footerCopyright: 'BrokerFlow. Todos los derechos reservados.',

  // Custom Domain & Multi-Tenant default state
  customDomain: '',
  domainStatus: 'disconnected',
  forceHttps: true,
  subdomainSlug: 'brokerflow',
  parentDomain: '',
  isSubdomainLocked: false,
  domainConnectedAt: '',
  domainDnsRecords: [
    { type: 'A', host: '@', value: '34.63.120.172', ttl: '3600 (o Auto)', status: 'configured' },
    { type: 'CNAME', host: 'www', value: '@', ttl: '3600 (o Auto)', status: 'configured' },
  ],

  // Visual Theme Preset
  themeId: 'obsidian-navy',

  // Seguridad y Control de Acceso al CRM
  emergencyPin: '0000',
  authorizedEmails: ['bermanlopezparrales@gmail.com'],
  advisorPassword: 'BrokerFlow2026*',

  lastUpdated: new Date().toISOString(),
};

/**
 * Validate and normalize agency settings to guarantee no broken fields
 */
export function normalizeAgencySettings(rawInput?: any): AgencySettings {
  if (!rawInput || typeof rawInput !== 'object') {
    return { ...DEFAULT_AGENCY_SETTINGS };
  }

  const raw = deepFixMojibake(rawInput);

  const rawAgents: any[] = Array.isArray(raw.agents) && raw.agents.length > 0
    ? raw.agents
    : DEFAULT_AGENTS;

  // Resolve single master advisor (priority: explicit isMaster, then isPrimary, then index 0)
  const masterIdx = rawAgents.findIndex((a: any) => Boolean(a.isMaster));
  const primaryIdx = rawAgents.findIndex((a: any) => Boolean(a.isPrimary));
  const resolvedMasterIndex = masterIdx >= 0 ? masterIdx : (primaryIdx >= 0 ? primaryIdx : 0);

  const agentsList: AgentProfile[] = rawAgents.map((a: any, index: number) => {
    const isMaster = index === resolvedMasterIndex;
    return {
      id: a.id || `agent-${index + 1}`,
      name: a.name || 'Asesor Inmobiliario',
      role: a.role || 'Asesor',
      roleEn: a.roleEn || a.role || 'Advisor',
      description: a.description || '',
      descriptionEn: a.descriptionEn || a.description || '',
      phoneWhatsapp: a.phoneWhatsapp ? String(a.phoneWhatsapp).replace(/\D/g, '') : '50670255586',
      phone: a.phone || (a.phoneWhatsapp ? `+${String(a.phoneWhatsapp).replace(/\D/g, '')}` : '+506 7025-5586'),
      email: a.email || '',
      photoUrl: a.photoUrl || a.avatarUrl || '',
      avatarUrl: a.avatarUrl || a.photoUrl || '',
      techBadge: a.techBadge || (isMaster ? 'Asesor Maestro' : 'Asesor Certificado'),
      isPrimary: isMaster || Boolean(a.isPrimary),
      isMaster: isMaster,
      active: a.active !== false,
      displayOrder: typeof a.displayOrder === 'number' ? a.displayOrder : index + 1,
      showInPublicWeb: a.showInPublicWeb !== false,
      slug: a.slug,
      coverUrl: a.coverUrl,
      socialLinks: a.socialLinks ? {
        instagram: a.socialLinks.instagram !== undefined && a.socialLinks.instagram !== null ? String(a.socialLinks.instagram).trim() : DEFAULT_ADVISOR_SOCIAL_LINKS.instagram,
        instagramVisible: a.socialLinks.instagramVisible === false ? false : true,
        facebook: a.socialLinks.facebook !== undefined && a.socialLinks.facebook !== null ? String(a.socialLinks.facebook).trim() : DEFAULT_ADVISOR_SOCIAL_LINKS.facebook,
        facebookVisible: a.socialLinks.facebookVisible === false ? false : true,
        linkedin: a.socialLinks.linkedin !== undefined && a.socialLinks.linkedin !== null ? String(a.socialLinks.linkedin).trim() : DEFAULT_ADVISOR_SOCIAL_LINKS.linkedin,
        linkedinVisible: a.socialLinks.linkedinVisible === false ? false : true,
        tiktok: a.socialLinks.tiktok !== undefined && a.socialLinks.tiktok !== null ? String(a.socialLinks.tiktok).trim() : DEFAULT_ADVISOR_SOCIAL_LINKS.tiktok,
        tiktokVisible: a.socialLinks.tiktokVisible === false ? false : true,
        youtube: a.socialLinks.youtube !== undefined && a.socialLinks.youtube !== null ? String(a.socialLinks.youtube).trim() : DEFAULT_ADVISOR_SOCIAL_LINKS.youtube,
        youtubeVisible: a.socialLinks.youtubeVisible === false ? false : true,
        twitter: a.socialLinks.twitter !== undefined && a.socialLinks.twitter !== null ? String(a.socialLinks.twitter).trim() : (DEFAULT_ADVISOR_SOCIAL_LINKS.twitter || ''),
        twitterVisible: a.socialLinks.twitterVisible === false ? false : true,
        website: a.socialLinks.website !== undefined && a.socialLinks.website !== null ? String(a.socialLinks.website).trim() : (DEFAULT_ADVISOR_SOCIAL_LINKS.website || ''),
        websiteVisible: a.socialLinks.websiteVisible === false ? false : true,
        customList: Array.isArray(a.socialLinks.customList) ? a.socialLinks.customList : [],
      } : { ...DEFAULT_ADVISOR_SOCIAL_LINKS },
      department: a.department,
      officeAddress: a.officeAddress,
      scheduleHours: a.scheduleHours,
      specialties: a.specialties,
    };
  });

  // 1. Agency name
  let rawAgencyName = (raw.agencyName && String(raw.agencyName).trim()) || 'BrokerFlow';

  let rawShortName = (raw.shortName && String(raw.shortName).trim()) || (rawAgencyName === 'BrokerFlow' ? 'BrokerFlow' : rawAgencyName.split(' ')[0]);

  // 2. Custom Domain: check and sanitize
  let rawCustomDomain = raw.customDomain ? String(raw.customDomain).trim().toLowerCase() : '';

  // Detect current hostname if in browser
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    const host = window.location.hostname.toLowerCase();
    if (host !== 'localhost' && host !== '127.0.0.1' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      if (!rawCustomDomain) {
        rawCustomDomain = host.replace(/^www\./, '');
      }
    }
  }

  // 3. Subdomain Slug
  let rawSlug = (raw.subdomainSlug && String(raw.subdomainSlug).trim().toLowerCase()) || '';
  if (!rawSlug) {
    if (rawCustomDomain) {
      rawSlug = rawCustomDomain.split('.')[0];
    } else if (rawAgencyName !== 'BrokerFlow') {
      rawSlug = rawAgencyName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    } else {
      rawSlug = 'brokerflow';
    }
  }

  // 4. Parent Domain
  let rawParentDomain = (raw.parentDomain && String(raw.parentDomain).trim().toLowerCase()) || rawCustomDomain || '';

  // 5. DNS Records: sanitize and guarantee the 2 simple records pointing to 34.63.120.172
  const SERVER_IP = '34.63.120.172';
  let cleanDnsRecords = DEFAULT_AGENCY_SETTINGS.domainDnsRecords;
  if (Array.isArray(raw.domainDnsRecords) && raw.domainDnsRecords.length > 0) {
    const hasOldLegacy = raw.domainDnsRecords.some((r: any) =>
      (r.value && (r.value.includes('216.239') || r.value.includes('googlehosted') || r.value.includes('agency-site-verification')))
    );
    if (!hasOldLegacy && raw.domainDnsRecords.length === 2) {
      cleanDnsRecords = raw.domainDnsRecords;
    }
  }

  const isConnectedDomain = Boolean(rawCustomDomain);

  return {
    agencyName: rawAgencyName,
    shortName: rawShortName,
    subtitle: (raw.subtitle !== undefined && raw.subtitle !== null) ? String(raw.subtitle) : DEFAULT_AGENCY_SETTINGS.subtitle,
    logoUrl: (raw.logoUrl && String(raw.logoUrl).trim()) || DEFAULT_AGENCY_SETTINGS.logoUrl,
    logoFooterUrl: (raw.logoFooterUrl && String(raw.logoFooterUrl).trim()) || DEFAULT_AGENCY_SETTINGS.logoFooterUrl,
    mainSloganEs: (raw.mainSloganEs && String(raw.mainSloganEs).trim()) || DEFAULT_AGENCY_SETTINGS.mainSloganEs,
    mainSloganEn: (raw.mainSloganEn && String(raw.mainSloganEn).trim()) || DEFAULT_AGENCY_SETTINGS.mainSloganEn,
    taglineEs: (raw.taglineEs && String(raw.taglineEs).trim()) || DEFAULT_AGENCY_SETTINGS.taglineEs,
    taglineEn: (raw.taglineEn && String(raw.taglineEn).trim()) || DEFAULT_AGENCY_SETTINGS.taglineEn,
    generalWhatsapp: (raw.generalWhatsapp && String(raw.generalWhatsapp).replace(/\D/g, '')) || DEFAULT_AGENCY_SETTINGS.generalWhatsapp,
    contactEmail: (raw.contactEmail && String(raw.contactEmail).trim()) ? String(raw.contactEmail).trim() : DEFAULT_AGENCY_SETTINGS.contactEmail,
    agents: agentsList,
    customServices: Array.isArray(raw.customServices) && raw.customServices.length > 0
      ? raw.customServices.map((s: any, idx: number) => ({
          id: s.id || `service-${idx + 1}`,
          name: String(s.name || '').trim() || `Servicio ${idx + 1}`,
          nameEn: s.nameEn ? String(s.nameEn).trim() : undefined,
          description: String(s.description || '').trim(),
          descriptionEn: s.descriptionEn ? String(s.descriptionEn).trim() : undefined,
          enabled: s.enabled !== false,
        }))
      : DEFAULT_AGENCY_SERVICES,
    partners: Array.isArray(raw.partners) && raw.partners.length > 0
      ? raw.partners.map((p: any, idx: number) => ({
          id: p.id || `partner-${idx + 1}`,
          name: String(p.name || '').trim() || `Partner ${idx + 1}`,
          logoUrl: String(p.logoUrl || '').trim(),
          description: String(p.description || '').trim(),
          descriptionEn: p.descriptionEn ? String(p.descriptionEn).trim() : undefined,
          websiteUrl: String(p.websiteUrl || '').trim(),
          category: String(p.category || 'Socio Estratégico').trim(),
          categoryEn: p.categoryEn ? String(p.categoryEn).trim() : undefined,
          active: p.active !== false,
          displayOrder: typeof p.displayOrder === 'number' ? p.displayOrder : idx + 1,
        }))
      : (Array.isArray(raw.partners) && raw.partners.length === 0 ? [] : DEFAULT_AGENCY_PARTNERS),

    // Redes Sociales Oficiales del Portal Web Inmobiliario (Públicas, independientes de los asesores)
    socialLinks: raw.socialLinks ? {
      instagram: raw.socialLinks.instagram !== undefined && raw.socialLinks.instagram !== null ? String(raw.socialLinks.instagram).trim() : DEFAULT_AGENCY_SOCIAL_LINKS.instagram,
      instagramVisible: raw.socialLinks.instagramVisible === false ? false : true,
      facebook: raw.socialLinks.facebook !== undefined && raw.socialLinks.facebook !== null ? String(raw.socialLinks.facebook).trim() : DEFAULT_AGENCY_SOCIAL_LINKS.facebook,
      facebookVisible: raw.socialLinks.facebookVisible === false ? false : true,
      linkedin: raw.socialLinks.linkedin !== undefined && raw.socialLinks.linkedin !== null ? String(raw.socialLinks.linkedin).trim() : DEFAULT_AGENCY_SOCIAL_LINKS.linkedin,
      linkedinVisible: raw.socialLinks.linkedinVisible === false ? false : true,
      tiktok: raw.socialLinks.tiktok !== undefined && raw.socialLinks.tiktok !== null ? String(raw.socialLinks.tiktok).trim() : DEFAULT_AGENCY_SOCIAL_LINKS.tiktok,
      tiktokVisible: raw.socialLinks.tiktokVisible === false ? false : true,
      youtube: raw.socialLinks.youtube !== undefined && raw.socialLinks.youtube !== null ? String(raw.socialLinks.youtube).trim() : DEFAULT_AGENCY_SOCIAL_LINKS.youtube,
      youtubeVisible: raw.socialLinks.youtubeVisible === false ? false : true,
      twitter: raw.socialLinks.twitter !== undefined && raw.socialLinks.twitter !== null ? String(raw.socialLinks.twitter).trim() : (DEFAULT_AGENCY_SOCIAL_LINKS.twitter || ''),
      twitterVisible: raw.socialLinks.twitterVisible === false ? false : true,
      website: raw.socialLinks.website !== undefined && raw.socialLinks.website !== null ? String(raw.socialLinks.website).trim() : (DEFAULT_AGENCY_SOCIAL_LINKS.website || ''),
      websiteVisible: raw.socialLinks.websiteVisible === false ? false : true,
      customList: Array.isArray(raw.socialLinks.customList) ? raw.socialLinks.customList : [],
    } : { ...DEFAULT_AGENCY_SOCIAL_LINKS },

    // Footer
    footerDescriptionEs: (raw.footerDescriptionEs && String(raw.footerDescriptionEs).trim()) || DEFAULT_AGENCY_SETTINGS.footerDescriptionEs,
    footerDescriptionEn: (raw.footerDescriptionEn && String(raw.footerDescriptionEn).trim()) || DEFAULT_AGENCY_SETTINGS.footerDescriptionEn,
    footerCoverageEs: (raw.footerCoverageEs && String(raw.footerCoverageEs).trim()) || DEFAULT_AGENCY_SETTINGS.footerCoverageEs,
    footerCoverageEn: (raw.footerCoverageEn && String(raw.footerCoverageEn).trim()) || DEFAULT_AGENCY_SETTINGS.footerCoverageEn,
    footerDisclaimerEs: (raw.footerDisclaimerEs && String(raw.footerDisclaimerEs).trim()) || DEFAULT_AGENCY_SETTINGS.footerDisclaimerEs,
    footerDisclaimerEn: (raw.footerDisclaimerEn && String(raw.footerDisclaimerEn).trim()) || DEFAULT_AGENCY_SETTINGS.footerDisclaimerEn,
    footerCopyright: `${rawAgencyName}. Todos los derechos reservados.`,

    // Custom domain
    customDomain: rawCustomDomain,
    domainStatus: (raw.domainStatus === 'disconnected' && !rawCustomDomain)
      ? 'disconnected'
      : (rawCustomDomain ? 'connected' : (raw.domainStatus || 'disconnected')),
    forceHttps: raw.forceHttps !== false,
    domainConnectedAt: (raw.domainConnectedAt && String(raw.domainConnectedAt).trim()) || (rawCustomDomain ? new Date().toISOString() : ''),
    domainDnsRecords: cleanDnsRecords,

    // Subdominio y Seguridad DNS Multi-Tenant
    subdomainSlug: rawSlug,
    parentDomain: rawParentDomain,
    isSubdomainLocked: raw.isSubdomainLocked !== false,
    pendingDomainChangeRequest: raw.pendingDomainChangeRequest ? {
      requestedSlug: String(raw.pendingDomainChangeRequest.requestedSlug || '').trim().toLowerCase(),
      requestedDomain: String(raw.pendingDomainChangeRequest.requestedDomain || '').trim().toLowerCase(),
      requestedAt: raw.pendingDomainChangeRequest.requestedAt || new Date().toISOString(),
      status: raw.pendingDomainChangeRequest.status || 'PENDING_REVIEW',
      reason: String(raw.pendingDomainChangeRequest.reason || '').trim(),
      requestedBy: raw.pendingDomainChangeRequest.requestedBy || '',
    } : undefined,

    // Theme ID validation and normalization
    themeId: isValidThemeId(raw.themeId) ? raw.themeId : (raw.themeId || DEFAULT_AGENCY_SETTINGS.themeId),

    // Seguridad y Control de Acceso al CRM
    emergencyPin: (raw.emergencyPin && String(raw.emergencyPin).trim()) || (raw.masterPin && String(raw.masterPin).trim()) || '0000',
    advisorPassword: (raw.advisorPassword && String(raw.advisorPassword).trim()) || getInstanceDefaultPassword(getActiveInstancePort()),
    authorizedEmails: (() => {
      const activePort = getActiveInstancePort();
      if (Array.isArray(raw.authorizedEmails)) {
        let emails = raw.authorizedEmails
          .map((e: any) => String(e).toLowerCase().trim())
          .filter(Boolean);

        // En 3000, 3001, 3002, 3004 nunca mostrar bermanlopezparrales@gmail.com en la lista visible
        if (activePort !== 3003) {
          emails = emails.filter((e) => e !== 'bermanlopezparrales@gmail.com');
        } else {
          // En 3003 sí es visible junto a lissetheortega02@gmail.com
          if (!emails.includes('bermanlopezparrales@gmail.com')) emails.push('bermanlopezparrales@gmail.com');
          if (!emails.includes('lissetheortega02@gmail.com')) emails.push('lissetheortega02@gmail.com');
        }

        // info@terraviacr.com SOLO en la instancia 3002
        if (activePort === 3002) {
          if (!emails.includes('info@terraviacr.com')) emails.push('info@terraviacr.com');
        } else {
          emails = emails.filter((e) => e !== 'info@terraviacr.com');
        }

        // rc_lopez123@yahoo.es en 3001
        if (activePort === 3001) {
          if (!emails.includes('rc_lopez123@yahoo.es')) emails.push('rc_lopez123@yahoo.es');
        }

        return Array.from(new Set(emails));
      }

      return getInstanceDefaultEmails(activePort);
    })(),

    lastUpdated: raw.lastUpdated || new Date().toISOString(),
  };
}

export function getActiveInstancePort(): number {
  if (typeof window !== 'undefined' && window.location) {
    const port = Number(window.location.port);
    if (port >= 3000 && port <= 3003) return port;
    const host = window.location.hostname.toLowerCase();
    if (host.includes('3001') || host.includes('rob') || host.includes('prosperidad')) return 3001;
    if (host.includes('3002') || host.includes('gei') || host.includes('terravia')) return 3002;
    if (host.includes('3003') || host.includes('ber')) return 3003;
    const initial = (window as any).__INITIAL_AGENCY_SETTINGS__;
    const slug = String(initial?.subdomainSlug || '').toLowerCase();
    if (slug.includes('rob') || slug.includes('3001')) return 3001;
    if (slug.includes('gei') || slug.includes('terravia') || slug.includes('3002')) return 3002;
    if (slug.includes('ber') || slug.includes('3003')) return 3003;
  }
  return 3000;
}

export function getInstanceDefaultEmails(port: number): string[] {
  if (port === 3001) return ['rc_lopez123@yahoo.es'];
  if (port === 3002) return ['info@terraviacr.com'];
  if (port === 3003) return ['bermanbienesraices@gmail.com', 'bermanlopezparrales@gmail.com', 'lissetheortega02@gmail.com'];
  // 3000: Libre para distribución en masa
  return [];
}

export function getInstanceDefaultPassword(port: number): string {
  if (port === 3001) return 'Rob2026*Broker';
  if (port === 3002) return 'Terravia2026*';
  if (port === 3003) return 'Berman2026*';
  return 'BrokerFlow2026*';
}

/**
 * Retrieve cached or local agency settings
 */
export function getLocalAgencySettings(): AgencySettings {
  if (typeof window === 'undefined') return DEFAULT_AGENCY_SETTINGS;
  try {
    const ssrSettings = (window as any).__INITIAL_AGENCY_SETTINGS__;
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Si el servidor Node tiene configurado un eslogan o subtítulo y el local tiene el predeterminado o vacío, adoptar el del servidor
      if (ssrSettings && ssrSettings.mainSloganEs && (!parsed.mainSloganEs || parsed.mainSloganEs === DEFAULT_AGENCY_SETTINGS.mainSloganEs)) {
        parsed.mainSloganEs = ssrSettings.mainSloganEs;
      }
      if (ssrSettings && ssrSettings.mainSloganEn && (!parsed.mainSloganEn || parsed.mainSloganEn === DEFAULT_AGENCY_SETTINGS.mainSloganEn)) {
        parsed.mainSloganEn = ssrSettings.mainSloganEn;
      }
      if (ssrSettings && ssrSettings.taglineEs && (!parsed.taglineEs || parsed.taglineEs === DEFAULT_AGENCY_SETTINGS.taglineEs)) {
        parsed.taglineEs = ssrSettings.taglineEs;
      }
      if (ssrSettings && ssrSettings.taglineEn && (!parsed.taglineEn || parsed.taglineEn === DEFAULT_AGENCY_SETTINGS.taglineEn)) {
        parsed.taglineEn = ssrSettings.taglineEn;
      }
      const standaloneTheme = localStorage.getItem('terravia_app_theme');
      if (isValidThemeId(standaloneTheme) && !parsed.themeId) {
        parsed.themeId = standaloneTheme;
      }
      return normalizeAgencySettings(parsed);
    }
    if (ssrSettings && typeof ssrSettings === 'object' && ssrSettings.agencyName) {
      return normalizeAgencySettings(ssrSettings);
    }
    const standaloneTheme = localStorage.getItem('terravia_app_theme');
    if (isValidThemeId(standaloneTheme)) {
      return { ...DEFAULT_AGENCY_SETTINGS, themeId: standaloneTheme as any };
    }
  } catch (err) {
    console.warn('[AgencySettings] Error reading from localStorage:', err);
  }
  return DEFAULT_AGENCY_SETTINGS;
}

/**
 * Retrieve agency settings synchronously (alias for getLocalAgencySettings)
 */
export function getAgencySettings(): AgencySettings {
  return getLocalAgencySettings();
}

/**
 * Save settings to localStorage and trigger local storage event
 */
export function saveLocalAgencySettings(settings: AgencySettings): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = normalizeAgencySettings(settings);
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    if (normalized.themeId) {
      localStorage.setItem('terravia_app_theme', normalized.themeId);
      applyTheme(normalized.themeId);
    }
    if (normalized.emergencyPin) {
      localStorage.setItem('terravia_crm_emergency_pin', normalized.emergencyPin);
    }
    if (normalized.authorizedEmails) {
      localStorage.setItem('terravia_crm_authorized_emails', JSON.stringify(normalized.authorizedEmails));
    }
    window.dispatchEvent(new CustomEvent('bbr_agency_settings_changed', { detail: normalized }));
  } catch (err) {
    console.warn('[AgencySettings] Error saving to localStorage:', err);
  }
}

/**
 * Persist agency settings to Firestore and localStorage
 */
export async function saveAgencySettings(settings: AgencySettings): Promise<void> {
  const normalized = normalizeAgencySettings({
    ...settings,
    lastUpdated: new Date().toISOString(),
  });

  // 1. Guardar localmente de inmediato para actualización instantánea de la interfaz
  saveLocalAgencySettings(normalized);
  if (normalized.themeId) {
    applyTheme(normalized.themeId);
  }

  // 2. Persistir de inmediato en el servidor Node.js de la instancia (/api/agency/settings)
  // Escribe directamente en disco (cached_agency_settings.json) garantizando persistencia en vivo
  if (typeof window !== 'undefined') {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('/api/agency/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalized),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (data?.settings) {
          const serverUpdated = normalizeAgencySettings(data.settings);
          saveLocalAgencySettings(serverUpdated);
          cachedSettings = serverUpdated;
          settingsListeners.forEach((cb) => cb(serverUpdated));
        }
      }
    } catch (apiErr) {
      console.warn('[AgencySettings] Advertencia guardando en servidor local:', apiErr);
    }
  }

  // 3. Sincronizar en Firestore en segundo plano con límite estricto de 1.5s
  // NUNCA bloquea la UI ni se queda pegado si la cuota de Firebase está agotada
  try {
    const docRef = doc(db, 'agency_settings', getSettingsDocId());
    const sanitized = cleanFirestoreData(normalized);
    const firestoreTimeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Firestore timeout')), 1500)
    );
    await Promise.race([setDoc(docRef, sanitized, { merge: true }), firestoreTimeout]);
  } catch (error) {
    console.warn('[AgencySettings] Sincronización secundaria Firestore en modo resiliente:', error);
  }
}

/**
 * Real-time subscription to agency settings from Firestore with local fallback
 */
let sharedSettingsUnsubscribe: (() => void) | null = null;
let settingsListeners: ((settings: AgencySettings) => void)[] = [];
let cachedSettings: AgencySettings | null = null;

let syncPollInterval: any = null;

const syncWithServer = async () => {
  if (typeof window === 'undefined') return;
  try {
    const res = await fetch('/api/agency/settings');
    if (res.ok) {
      const data = await res.json();
      if (data?.settings && data.settings.agencyName) {
        const serverSettings = normalizeAgencySettings(data.settings);
        const current = cachedSettings || getLocalAgencySettings();
        const currentDomTheme = document.documentElement.getAttribute('data-theme');
        const themeNeedsSync = Boolean(
          serverSettings.themeId &&
          (serverSettings.themeId !== current.themeId || serverSettings.themeId !== currentDomTheme)
        );
        const pinNeedsSync = Boolean(
          serverSettings.emergencyPin && serverSettings.emergencyPin !== current.emergencyPin
        );

        if (
          serverSettings.logoUrl !== current.logoUrl ||
          serverSettings.logoFooterUrl !== current.logoFooterUrl ||
          serverSettings.agencyName !== current.agencyName ||
          serverSettings.shortName !== current.shortName ||
          serverSettings.mainSloganEs !== current.mainSloganEs ||
          serverSettings.mainSloganEn !== current.mainSloganEn ||
          serverSettings.taglineEs !== current.taglineEs ||
          serverSettings.taglineEn !== current.taglineEn ||
          themeNeedsSync ||
          pinNeedsSync ||
          JSON.stringify(serverSettings.authorizedEmails) !== JSON.stringify(current.authorizedEmails) ||
          serverSettings.lastUpdated !== current.lastUpdated ||
          JSON.stringify(serverSettings.agents) !== JSON.stringify(current.agents)
        ) {
          saveLocalAgencySettings(serverSettings);
          cachedSettings = serverSettings;
          if (serverSettings.themeId) {
            applyTheme(serverSettings.themeId);
          }
          if (serverSettings.emergencyPin) {
            localStorage.setItem('terravia_crm_emergency_pin', serverSettings.emergencyPin);
          }
          settingsListeners.forEach((cb) => cb(serverSettings));
        } else if (serverSettings.themeId && currentDomTheme !== serverSettings.themeId) {
          applyTheme(serverSettings.themeId);
        }
      }
    }
  } catch (_) {}
};

export function subscribeAgencySettings(callback: (settings: AgencySettings) => void): () => void {
  // Emit initial local value immediately
  const initial = cachedSettings || getLocalAgencySettings();
  callback(initial);
  
  settingsListeners.push(callback);

  // Sincronizar de inmediato con el servidor de la instancia para soporte multi-dispositivo y sesiones nuevas
  if (typeof window !== 'undefined') {
    syncWithServer();
  }

  const handleLocalChange = (e: any) => {
    if (e.detail) {
      const normalized = normalizeAgencySettings(e.detail);
      cachedSettings = normalized;
      settingsListeners.forEach(cb => cb(normalized));
    }
  };
  
  if (settingsListeners.length === 1) {
    if (typeof window !== 'undefined') {
      window.addEventListener('bbr_agency_settings_changed', handleLocalChange);
      window.addEventListener('focus', syncWithServer);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          syncWithServer();
        }
      });
      // Sondeo liviano cada 20s para capturar cambios realizados desde otros dispositivos en tiempo real
      syncPollInterval = setInterval(syncWithServer, 20000);
    }
    
    try {
      const docRef = doc(db, 'agency_settings', getSettingsDocId());
      sharedSettingsUnsubscribe = onSnapshot(
        docRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const cloudData = snapshot.data();
            const normalized = normalizeAgencySettings(cloudData);
            // Solo sobrescribir si el snapshot de Firestore tiene lastUpdated válido Y es estrictamente más reciente que el estado local
            const local = getLocalAgencySettings();
            const hasValidCloudUpdate = Boolean(normalized.lastUpdated && !isNaN(new Date(normalized.lastUpdated).getTime()));
            const isCloudNewer = hasValidCloudUpdate && (!local.lastUpdated || new Date(normalized.lastUpdated).getTime() > new Date(local.lastUpdated).getTime());
            if (isCloudNewer) {
              saveLocalAgencySettings(normalized);
              if (normalized.themeId) {
                applyTheme(normalized.themeId);
              }
              cachedSettings = normalized;
              settingsListeners.forEach(cb => cb(normalized));
            }
          }
        },
        (error) => {
          console.warn('[AgencySettings] Firestore snapshot en modo resiliente:', error);
        }
      );
    } catch (err) {
      console.warn('[AgencySettings] Could not attach Firestore snapshot:', err);
    }
  }

  return () => {
    settingsListeners = settingsListeners.filter(cb => cb !== callback);
    if (settingsListeners.length === 0) {
      if (typeof window !== 'undefined') {
        window.removeEventListener('bbr_agency_settings_changed', handleLocalChange);
        window.removeEventListener('focus', syncWithServer);
        if (syncPollInterval) {
          clearInterval(syncPollInterval);
          syncPollInterval = null;
        }
      }
      if (sharedSettingsUnsubscribe) {
        sharedSettingsUnsubscribe();
        sharedSettingsUnsubscribe = null;
      }
    }
  };
}

/**
 * Helper to convert any Google Drive URL into direct high-performance CDN image URL
 */
export function convertGoogleDriveUrl(url: string): { directUrl: string; fileId: string | null } {
  const trimmed = (url || '').trim();
  if (!trimmed) return { directUrl: '', fileId: null };

  // Check if it's already a direct Google user content link
  if (trimmed.includes('lh3.googleusercontent.com/d/')) {
    const idMatch = trimmed.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
    return { directUrl: trimmed, fileId: idMatch ? idMatch[1] : null };
  }

  // Extract ID from standard formats:
  // https://drive.google.com/file/d/FILE_ID/view?usp=sharing
  // https://drive.google.com/open?id=FILE_ID
  // https://drive.google.com/uc?id=FILE_ID
  // https://drive.google.com/uc?export=view&id=FILE_ID
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]{20,})/i,
    /[?&]id=([a-zA-Z0-9_-]{20,})/i,
    /\/folders\/([a-zA-Z0-9_-]{20,})/i,
    /^([a-zA-Z0-9_-]{25,})$/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match && match[1]) {
      const fileId = match[1];
      // lh3.googleusercontent.com/d/ is Google's fast public direct image endpoint for Drive
      return {
        directUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
        fileId,
      };
    }
  }

  // If not Google Drive, return original URL
  return { directUrl: trimmed, fileId: null };
}

export interface ActiveAdvisorInfo {
  id: string;
  name: string;
  role: string;
  email?: string;
  phoneWhatsapp?: string;
  phone?: string;
  photoUrl?: string;
}

/**
 * Resolves the currently active advisor from the authenticated user and agency settings.
 * Accurately extracts the active agent profile, falling back safely to the primary agent or agency defaults.
 */
export function getActiveAdvisor(
  user?: { email?: string | null; displayName?: string | null; photoURL?: string | null; uid?: string } | null,
  settings?: AgencySettings | null
): ActiveAdvisorInfo {
  const userEmail = user?.email?.toLowerCase().trim();
  const userName = user?.displayName?.trim();

  const safeAgents: AgentProfile[] = Array.isArray(settings?.agents)
    ? settings.agents.filter((a): a is AgentProfile => Boolean(a && a.id))
    : [];

  // 1. Match by authenticated user's email
  if (userEmail && safeAgents.length > 0) {
    const agentByEmail = safeAgents.find(
      (a) => a && a.active !== false && a.email && a.email.toLowerCase().trim() === userEmail
    );
    if (agentByEmail) {
      const ph = agentByEmail.phoneWhatsapp || settings?.generalWhatsapp;
      return {
        id: agentByEmail.id,
        name: agentByEmail.name || 'Asesor Inmobiliario',
        role: agentByEmail.role || 'Director Inmobiliario & Perito Valuador',
        email: agentByEmail.email,
        phoneWhatsapp: ph,
        phone: ph,
        photoUrl: agentByEmail.photoUrl || agentByEmail.avatarUrl,
      };
    }
  }

  // 2. Match by authenticated user's displayName
  if (userName && safeAgents.length > 0) {
    const cleanUserName = userName.replace(/\(.*?\)/g, '').trim().toLowerCase();
    const agentByName = safeAgents.find(
      (a) => a && a.active !== false && a.name && a.name.toLowerCase().includes(cleanUserName)
    );
    if (agentByName) {
      const ph = agentByName.phoneWhatsapp || settings?.generalWhatsapp;
      return {
        id: agentByName.id,
        name: agentByName.name || cleanUserName,
        role: agentByName.role || 'Director Inmobiliario & Perito Valuador',
        email: agentByName.email,
        phoneWhatsapp: ph,
        phone: ph,
        photoUrl: agentByName.photoUrl || agentByName.avatarUrl,
      };
    }
  }

  // 3. Master / Primary agent
  const masterAgent = safeAgents.find((a) => a && a.active !== false && a.isMaster);
  if (masterAgent) {
    const ph = masterAgent.phoneWhatsapp || settings?.generalWhatsapp;
    return {
      id: masterAgent.id,
      name: masterAgent.name || 'Director Inmobiliario',
      role: masterAgent.role || 'Director Inmobiliario & Perito Valuador',
      email: masterAgent.email,
      phoneWhatsapp: ph,
      phone: ph,
      photoUrl: masterAgent.photoUrl || masterAgent.avatarUrl,
    };
  }

  const primaryAgent = safeAgents.find((a) => a && a.active !== false && a.isPrimary);
  if (primaryAgent) {
    const ph = primaryAgent.phoneWhatsapp || settings?.generalWhatsapp;
    return {
      id: primaryAgent.id,
      name: primaryAgent.name || 'Director Inmobiliario',
      role: primaryAgent.role || 'Director Inmobiliario & Perito Valuador',
      email: primaryAgent.email,
      phoneWhatsapp: ph,
      phone: ph,
      photoUrl: primaryAgent.photoUrl || primaryAgent.avatarUrl,
    };
  }

  // 4. First active agent
  const firstActive = safeAgents.find((a) => a && a.active !== false);
  if (firstActive) {
    const ph = firstActive.phoneWhatsapp || settings?.generalWhatsapp;
    return {
      id: firstActive.id,
      name: firstActive.name || 'Asesor Inmobiliario',
      role: firstActive.role || 'Asesor Inmobiliario Asociado',
      email: firstActive.email,
      phoneWhatsapp: ph,
      phone: ph,
      photoUrl: firstActive.photoUrl || firstActive.avatarUrl,
    };
  }

  // 5. Fallback based on user or agency
  const fallbackName = userName ? userName.replace(/\(.*?\)/g, '').trim() : (settings?.agencyName || 'Director Inmobiliario');
  const fallbackPhone = settings?.generalWhatsapp || '+506 7025-5586';
  return {
    id: user?.uid || 'default-advisor',
    name: fallbackName,
    role: 'Director Inmobiliario & Perito Valuador',
    email: user?.email || settings?.contactEmail || 'contacto@brokerflow.app',
    phoneWhatsapp: fallbackPhone,
    phone: fallbackPhone,
    photoUrl: user?.photoURL || undefined,
  };
}

