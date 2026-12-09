import { AgencySettings, AgentProfile, AgencyPartner, AgencyServiceItem } from '../types';
import { Language } from '../context/LanguageContext';
import { autoTranslateToEnglishSync } from '../services/brandAutoTranslationService';
import { fixMojibake } from './textEncodingFixer';

export interface LocalizedBrandInfo {
  agencyName: string;
  shortName: string;
  subtitle: string;
  mainSlogan: string;
  tagline: string;
  footerDescription: string;
  footerCoverage: string;
  footerDisclaimer: string;
  footerCopyright: string;
}

export function isObviouslySpanishOrSpanglish(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  const markers = /\b(profesional en|asociad[ao] a|c[aá]mara costarricense|corredores de|bienes ra[ií]ces|atenci[oó]n personalizada|para compradores|inversionistas|brinda asesor[ií]a|con un enfoque|en comercializaci[oó]n|inversi[oó]n inmobiliaria|propiedades urbanas|de playa|fincas y propiedades|asesor titular|director inmobiliario|precalificaci[oó]n crediticia|cr[eé]dito hipotecario|pr[eé]stamos|dep[oó]sito en garant[ií]a|custodia segura|fiduciarias|a cargo del|radicado en|construcci[oó]n de|financiera nacional|inmobiliaria exclusiva|cumplimiento sugef|ley 8204 y protocolo|zonas de cobertura|respaldo profesional)\b/i;
  return markers.test(text);
}

export function getLocalizedBrand(settings: AgencySettings, language: Language): LocalizedBrandInfo {
  const isEn = language === 'en';

  if (!isEn) {
    return {
      agencyName: fixMojibake(settings.agencyName || 'Terravía Real Estate'),
      shortName: fixMojibake(settings.shortName || 'Terravía'),
      subtitle: fixMojibake(settings.subtitle || 'Propiedades Exclusivas & Asesoría Inmobiliaria'),
      mainSlogan: fixMojibake(settings.mainSloganEs || 'Encuentre su propiedad ideal con criterio profesional y broker especializado.'),
      tagline: fixMojibake(settings.taglineEs || 'Transformamos su inversión en Costa Rica con rigor técnico, análisis de plusvalía y acompañamiento integral.'),
      footerDescription: fixMojibake(settings.footerDescriptionEs || 'Bienes Raíces & Inmobiliaria Exclusiva. Especialistas en propiedades de alta plusvalía y corretaje estratégico en Costa Rica.'),
      footerCoverage: fixMojibake(settings.footerCoverageEs || 'GAM (San José, Escazú, Santa Ana, Rohrmoser) • Pacífico Norte (Guanacaste, Playas) • Alajuela, Heredia & Cartago'),
      footerDisclaimer: fixMojibake(settings.footerDisclaimerEs || 'Cumplimiento SUGEF 12-10 • Ley 8204 y Protocolo Notarial en Costa Rica.'),
      footerCopyright: fixMojibake(settings.footerCopyright || `${settings.agencyName || 'Terravía'}. San José, Costa Rica.`),
    };
  }

  // When English is selected:
  const subtitle = (settings as any).subtitleEn && (settings as any).subtitleEn.trim() && !isObviouslySpanishOrSpanglish((settings as any).subtitleEn)
    ? (settings as any).subtitleEn
    : autoTranslateToEnglishSync(settings.subtitle || 'Exclusive Properties & Real Estate Advisory');

  const mainSlogan = settings.mainSloganEn && settings.mainSloganEn.trim() && !isObviouslySpanishOrSpanglish(settings.mainSloganEn)
    ? settings.mainSloganEn
    : autoTranslateToEnglishSync(settings.mainSloganEs || 'Find your ideal property with architectural insight and expert criteria.');

  const tagline = settings.taglineEn && settings.taglineEn.trim() && !isObviouslySpanishOrSpanglish(settings.taglineEn)
    ? settings.taglineEn
    : autoTranslateToEnglishSync(settings.taglineEs || 'We empower your investment in Costa Rica with technical rigor, capital gain analysis, and comprehensive guidance.');

  const rawFooterEn = settings.footerDescriptionEn;
  const footerDescription = rawFooterEn && rawFooterEn.trim() && !isObviouslySpanishOrSpanglish(rawFooterEn)
    ? rawFooterEn
    : autoTranslateToEnglishSync(settings.footerDescriptionEs || 'Comprehensive real estate management platform, AI-powered CRM, and 24/7 automations.');

  const footerCoverage = settings.footerCoverageEn && settings.footerCoverageEn.trim() && !isObviouslySpanishOrSpanglish(settings.footerCoverageEn)
    ? settings.footerCoverageEn
    : autoTranslateToEnglishSync(settings.footerCoverageEs || 'Central Valley (San José, Escazú, Santa Ana, Rohrmoser) • Central North Pacific • Guanacaste');

  const footerDisclaimer = settings.footerDisclaimerEn && settings.footerDisclaimerEn.trim() && !isObviouslySpanishOrSpanglish(settings.footerDisclaimerEn)
    ? settings.footerDisclaimerEn
    : autoTranslateToEnglishSync(settings.footerDisclaimerEs || 'SUGEF 12-10 Compliance • Law 8204 & Notary Commission Protocols in Costa Rica.');

  return {
    agencyName: fixMojibake(settings.agencyName || 'Terravía Real Estate'),
    shortName: fixMojibake(settings.shortName || 'Terravía'),
    subtitle: fixMojibake(subtitle),
    mainSlogan: fixMojibake(mainSlogan),
    tagline: fixMojibake(tagline),
    footerDescription: fixMojibake(footerDescription),
    footerCoverage: fixMojibake(footerCoverage),
    footerDisclaimer: fixMojibake(footerDisclaimer),
    footerCopyright: fixMojibake(settings.footerCopyright || `${settings.agencyName || 'Terravía'}. San José, Costa Rica.`),
  };
}

export function getLocalizedAgent(agent: AgentProfile, language: Language): { role: string; description: string; techBadge: string } {
  const isEn = language === 'en';
  if (!isEn) {
    return {
      role: fixMojibake(agent.role),
      description: fixMojibake(agent.description),
      techBadge: fixMojibake(agent.techBadge || 'Asesor Certificado'),
    };
  }

  const role = agent.roleEn && agent.roleEn.trim() && !isObviouslySpanishOrSpanglish(agent.roleEn)
    ? agent.roleEn
    : autoTranslateToEnglishSync(agent.role);

  const description = agent.descriptionEn && agent.descriptionEn.trim() && !isObviouslySpanishOrSpanglish(agent.descriptionEn)
    ? autoTranslateToEnglishSync(agent.descriptionEn)
    : autoTranslateToEnglishSync(agent.description);

  const techBadge = agent.techBadge
    ? autoTranslateToEnglishSync(agent.techBadge)
    : 'Certified Advisor';

  return {
    role: fixMojibake(role),
    description: fixMojibake(description),
    techBadge: fixMojibake(techBadge),
  };
}

export function getLocalizedPartner(partner: AgencyPartner, language: Language): { name: string; description: string; category: string } {
  const isEn = language === 'en';
  if (!isEn) {
    return {
      name: fixMojibake(partner.name),
      description: fixMojibake(partner.description),
      category: fixMojibake(partner.category || ''),
    };
  }

  // Robust partner identity matching
  const nameLower = (partner.name || '').toLowerCase();
  const urlLower = (partner.websiteUrl || '').toLowerCase();
  const idLower = (partner.id || '').toLowerCase();

  let category = '';
  let description = '';

  if (nameLower.includes('bac') || nameLower.includes('credomatic') || idLower.includes('bac')) {
    category = 'Mortgage Financing';
    description = 'Fast-track mortgage pre-qualification, home loan advisory, and preferential conditions for our buyers and investors.';
  } else if (nameLower.includes('escrow') || nameLower.includes('fiduciar') || urlLower.includes('ettcr') || (idLower.includes('peritaje') && nameLower.includes('escrow'))) {
    category = 'Escrow & Fiduciary Services';
    description = 'International escrow custody services for secure transactions. Safe custody and controlled release of funds for high-value cross-border transactions and fiduciary structures.';
  } else if (nameLower.includes('berman') || nameLower.includes('arquitectura') || urlLower.includes('bermanarquitectura')) {
    category = 'Architectural Design & Construction';
    description = 'Architecture and construction firm led by architect Berman López, based in Guanacaste. Custom design and high-end construction in coastal and urban settings.';
  } else if (nameLower.includes('banco nacional') || nameLower.includes('bncr') || urlLower.includes('bncr')) {
    category = 'Mortgage Financing';
    description = 'Leading national financial institution for mortgage loans, residential financing, and personal credit lines.';
  } else if (nameLower.includes('bufete') || nameLower.includes('notarial') || nameLower.includes('legal')) {
    category = 'Legal & Notary Law Firm';
    description = 'National Registry title searches, lien-free cadastral verification, parcel segregations, and drafting of formal purchase-sale option agreements.';
  } else if (nameLower.includes('topograf') || nameLower.includes('agrimensura') || nameLower.includes('cfia')) {
    category = 'Land Surveying & Certified Appraisals';
    description = 'Georeferenced topographical surveys, certified cadastral survey endorsements, and formal bank & MEIC certified property appraisals.';
  }

  if (!description) {
    const candidateDesc = (partner as any).descriptionEn && (partner as any).descriptionEn.trim() && !isObviouslySpanishOrSpanglish((partner as any).descriptionEn)
      ? (partner as any).descriptionEn
      : partner.description;
    description = autoTranslateToEnglishSync(candidateDesc);
  }

  if (!category) {
    const candidateCat = (partner as any).categoryEn && (partner as any).categoryEn.trim() && !isObviouslySpanishOrSpanglish((partner as any).categoryEn)
      ? (partner as any).categoryEn
      : (partner.category || 'Strategic Partner');
    category = autoTranslateToEnglishSync(candidateCat);
  }

  return {
    name: fixMojibake(partner.name),
    description: fixMojibake(description),
    category: fixMojibake(category),
  };
}

export function getLocalizedService(service: AgencyServiceItem, language: Language): { name: string; description: string } {
  const isEn = language === 'en';
  if (!isEn) {
    return {
      name: fixMojibake(service.name),
      description: fixMojibake(service.description),
    };
  }

  // Pre-configured official translations for default service IDs
  const defaultEnMap: Record<string, { name: string; description: string }> = {
    cma: {
      name: 'Comparative Market Analysis (CMA / Target Price)',
      description: 'Absorption study and local market comparables to establish a competitive, fast-closing asking price.',
    },
    saneamiento: {
      name: 'Legal, Title & Cadastral Due Diligence',
      description: 'Verification of liens, boundary lines, registered survey plans, and formal title clearances.',
    },
    avaluo: {
      name: 'Certified Technical Appraisal',
      description: 'Formal technical appraisal report for banking institutions, tax, and commercial backing.',
    },
    inspeccion: {
      name: 'Condition & Structural Inspection',
      description: 'Technical diagnostic of property conservation status and construction potential.',
    },
  };

  if (service.id && defaultEnMap[service.id]) {
    const def = defaultEnMap[service.id];
    const customNameEn = (service as any).nameEn;
    const customDescEn = (service as any).descriptionEn;
    return {
      name: fixMojibake(customNameEn && customNameEn.trim() && !isObviouslySpanishOrSpanglish(customNameEn) ? customNameEn : def.name),
      description: fixMojibake(customDescEn && customDescEn.trim() && !isObviouslySpanishOrSpanglish(customDescEn) ? customDescEn : def.description),
    };
  }

  const nameCandidate = (service as any).nameEn;
  const descCandidate = (service as any).descriptionEn;

  return {
    name: fixMojibake(
      nameCandidate && nameCandidate.trim() && !isObviouslySpanishOrSpanglish(nameCandidate)
        ? nameCandidate
        : autoTranslateToEnglishSync(service.name)
    ),
    description: fixMojibake(
      descCandidate && descCandidate.trim() && !isObviouslySpanishOrSpanglish(descCandidate)
        ? descCandidate
        : autoTranslateToEnglishSync(service.description)
    ),
  };
}

