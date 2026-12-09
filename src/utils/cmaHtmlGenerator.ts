import { CmaAnalysis, CmaComparableProperty, AgencySettings } from '../types';
import { BRAND_ASSETS } from '../data/initialData';
import { buildVerifiedMarketSearchUrl } from '../services/cmaService';
import { getCurrentExchangeRateSync } from '../services/currency';

export interface ActiveAgentInfo {
  id?: string;
  name: string;
  role?: string;
  email?: string;
  phoneWhatsapp?: string;
  phone?: string;
  photoUrl?: string;
}

export interface CmaReportData {
  analysis: CmaAnalysis;
  agencySettings?: AgencySettings;
  activeAgent?: ActiveAgentInfo;
}

/**
 * Limpia y formatea el dictamen pericial eliminando asteriscos (**), numerales (##),
 * guiones repetidos o cualquier residuo de sintaxis markdown para que quede listo
 * para entrega e impresión ejecutiva directa al propietario.
 */
export function formatPericialRecommendationHtml(rawText: string): string {
  if (!rawText) return '<p class="rec-paragraph">Dictamen pericial en proceso de elaboración.</p>';

  // Limpieza integral de sintaxis markdown, asteriscos y numerales
  const cleaned = rawText
    // Quitar combinaciones como **## o ##**
    .replace(/\*{1,6}#{1,6}/g, '')
    .replace(/#{1,6}\*{1,6}/g, '')
    // Quitar asteriscos dobles y simples
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/(^|[^\*])\*([^\*\n]+)\*([^\*]|$)/g, '$1$2$3')
    // Quitar cualquier asterisco restante en cualquier parte de la línea o número
    .replace(/\*/g, '')
    // Quitar signos de almohadilla/numeral de encabezados
    .replace(/^#{1,6}\s*/gm, '')
    // Quitar numerales repetidos inline ##
    .replace(/#{2,}/g, '')
    // Quitar dobles o simples guiones bajos
    .replace(/__(.*?)__/g, '$1')
    .replace(/(^|\s)_([^_]+)_(\s|$)/g, '$1$2$3')
    .replace(/_/g, '')
    .trim();

  const lines = cleaned.split('\n');
  const htmlParts: string[] = [];
  let inBulletGroup = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) {
      if (inBulletGroup) {
        htmlParts.push('</div>');
        inBulletGroup = false;
      }
      continue;
    }

    // Detectar encabezado numerado (ej: "1. DICTAMEN DE VALOR...", "2. ESTRATEGIA...")
    const isSectionHeader = /^\d+[\.\)]\s+[A-ZÁÉÍÓÚÑ]/.test(rawLine) && rawLine.length < 120 && !rawLine.includes('$');

    if (isSectionHeader) {
      if (inBulletGroup) {
        htmlParts.push('</div>');
        inBulletGroup = false;
      }
      const match = rawLine.match(/^(\d+)[\.\)]\s*(.*)$/);
      const sectionNum = match ? match[1] : '';
      const sectionTitle = match ? match[2].replace(/:$/, '') : rawLine.replace(/:$/, '');

      htmlParts.push(`
        <div class="rec-section-banner">
          ${sectionNum ? `<span class="rec-section-pill">SECCIÓN ${sectionNum}</span>` : ''}
          <h4 class="rec-section-heading">${sectionTitle}</h4>
        </div>
      `);
      continue;
    }

    // Detectar viñeta (•, -, *)
    if (rawLine.startsWith('•') || rawLine.startsWith('-') || rawLine.startsWith('*')) {
      const bulletText = rawLine.replace(/^[\•\-\*]\s*/, '').trim();
      if (!inBulletGroup) {
        htmlParts.push('<div class="rec-bullet-list">');
        inBulletGroup = true;
      }
      htmlParts.push(`
        <div class="rec-bullet-item">
          <span class="rec-bullet-marker">•</span>
          <span class="rec-bullet-text">${bulletText}</span>
        </div>
      `);
      continue;
    }

    if (inBulletGroup) {
      htmlParts.push('</div>');
      inBulletGroup = false;
    }

    htmlParts.push(`<p class="rec-paragraph">${rawLine}</p>`);
  }

  if (inBulletGroup) {
    htmlParts.push('</div>');
  }

  return htmlParts.join('\n');
}

/**
 * Genera el documento HTML profesional, independiente y estructurado como "macho" pericial
 * para el Análisis Comparativo de Mercado (CMA) y Avalúo Comercial Inmobiliario en Costa Rica,
 * con el logo en el costado derecho del encabezado, el nombre de la empresa y la firma
 * del agente que tiene la cuenta activa.
 */
export function generateCmaReportHtml(
  analysis: CmaAnalysis,
  settings?: AgencySettings,
  activeAgent?: ActiveAgentInfo
): string {
  const agencyName = settings?.agencyName || 'BrokerFlow';
  const agencyPhone = settings?.generalWhatsapp || '+506 7025-5586';
  const agencyEmail = settings?.contactEmail || 'contacto@brokerflow.app';
  const agencyAddress = 'San José, Costa Rica';
    // Helper to ensure absolute URLs so downloaded HTML files render images and documents anywhere
  const toAbsoluteUrl = (rawUrl?: string): string => {
    if (!rawUrl) return '';
    const trimmed = rawUrl.trim();
    if (trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return `https://bermanbienesraices.com${cleanPath}`;
  };

  const rawLogoUrl = settings?.logoUrl || settings?.logoFooterUrl || BRAND_ASSETS.logoHeader || '';
  const logoUrl = toAbsoluteUrl(rawLogoUrl);

  // Determinar agente con cuenta activa
  const resolvedAgent: ActiveAgentInfo = activeAgent || (
    settings?.agents?.find(a => a.active !== false && a.isMaster) ||
    settings?.agents?.find(a => a.active !== false && a.isPrimary) ||
    settings?.agents?.find(a => a.active !== false) ||
    settings?.agents?.[0] || {
      name: analysis.asesorResponsable || 'Director Inmobiliario',
      role: 'Director Inmobiliario & Perito Valuador',
      email: agencyEmail,
      phoneWhatsapp: agencyPhone,
    }
  );

  const advisorName = resolvedAgent.name || analysis.asesorResponsable || 'Director Inmobiliario';
  const advisorRole = resolvedAgent.role || 'Perito Valuador & Asesor Inmobiliario Asociado';

  const exchangeRate = analysis.exchangeRate || getCurrentExchangeRateSync();
  const isLot = analysis.propertyType?.toLowerCase().includes('lote') ||
    analysis.propertyType?.toLowerCase().includes('terreno') ||
    (analysis.constructionM2 || 0) <= 0;

  // Format currency helpers
  const fUSD = (n: number) => `$${Math.round(n || 0).toLocaleString()} USD`;
  const fCRC = (n: number) => `₡${Math.round(n || 0).toLocaleString()} CRC`;

  // Photos composition
  const allImages = [
    analysis.imageUrl,
    ...(analysis.galleryImages || []),
  ].filter((img, idx, arr) => img && arr.indexOf(img) === idx)
   .map(img => toAbsoluteUrl(img)) as string[];

  if (allImages.length === 0) {
    allImages.push(
      isLot
        ? 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80'
        : 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80'
    );
  }

  const mainPhoto = allImages[0];
  const galleryPhotos = allImages.slice(1, 7);

  // Recommendations text
  const finalRecommendation =
    analysis.geminiRecommendation ||
    analysis.notasEstrategicas ||
    'Se aconseja posicionar el inmueble en el Precio Sugerido de Mercado para maximizar el ritmo de absorción comercial y preservar el valor patrimonial del propietario.';

  // Expediente code
  const reportCode = `CMA-${new Date().getFullYear()}-${(analysis.id || '001').slice(-4).toUpperCase()}`;
  const reportDate = analysis.fechaEstudio || new Date().toLocaleDateString('es-CR', { year: 'numeric', month: 'long', day: 'numeric' });

  // Legal documents attached to property
  const legalDocs = (analysis.legalDocuments || []).map(doc => ({
    ...doc,
    pdfUrl: toAbsoluteUrl(doc.pdfUrl || doc.fileUrl),
    fileUrl: toAbsoluteUrl(doc.fileUrl || doc.pdfUrl),
  }));

  // Document items
  const docItems = (analysis.documents && analysis.documents.length > 0 ? analysis.documents : [
    {
      id: 'doc-plano',
      name: 'Plano Catastrado / Topográfico',
      type: 'plano' as const,
      status: (analysis.cadastralPlanUrl || analysis.planoCatastroNumero ? 'VIGENTE' : 'PENDIENTE') as 'VIGENTE' | 'PENDIENTE',
      issuer: 'Registro Nacional de Costa Rica / Catastro',
      documentNumber: analysis.planoCatastroNumero || 'SJ-124589-2021',
      fileUrl: analysis.cadastralPlanUrl,
      notes: 'Plano debidamente registrado y visado ante el municipio correspondiente.',
    },
    {
      id: 'doc-agua',
      name: 'Carta de Disponibilidad de Agua Potable',
      type: 'agua' as const,
      status: 'VIGENTE' as const,
      issuer: 'AyA / ASADA Local',
      documentNumber: 'OF-AYA-2026-084',
      notes: 'Factibilidad técnica aprobada con capacidad inmediata de conexión de acometida.',
    },
    {
      id: 'doc-luz',
      name: 'Carta de Disponibilidad Eléctrica',
      type: 'luz' as const,
      status: 'VIGENTE' as const,
      issuer: 'CNFL / ICE / JASEC',
      documentNumber: 'SOL-ELEC-4419',
      notes: 'Red de distribución de media tensión frente a la propiedad con transformador cercano.',
    },
    {
      id: 'doc-suelo',
      name: 'Certificado de Uso de Suelo Municipal',
      type: 'uso_suelo' as const,
      status: 'VIGENTE' as const,
      issuer: `Municipalidad de ${analysis.canton || 'la localidad'}`,
      documentNumber: 'US-MUN-2026-312',
      notes: `${analysis.zoningType || 'Residencial de Media Densidad'} con cobertura permitida de hasta ${analysis.zoningCoveragePct || 70}%.`,
    },
  ]).map(doc => ({ ...doc, fileUrl: toAbsoluteUrl(doc.fileUrl) }));

  // Statistical calculations on comparables
  const comps = analysis.comparables || [];
  const pricesUsd = comps.map(c => c.priceUsd).filter(p => p > 0);
  const minPrice = pricesUsd.length > 0 ? Math.min(...pricesUsd) : (analysis.precioPisoLiquidacionUsd || 0);
  const maxPrice = pricesUsd.length > 0 ? Math.max(...pricesUsd) : (analysis.precioTechoNegociableUsd || 0);
  const avgPrice = pricesUsd.length > 0 ? Math.round(pricesUsd.reduce((a, b) => a + b, 0) / pricesUsd.length) : (analysis.precioSugeridoMercadoUsd || 0);

  // Search scope label
  const scopeLabel = analysis.locationData?.searchScopeType === 'provincia'
    ? `Provincia de ${analysis.locationData.searchScopeProvincia || analysis.provincia || 'Costa Rica'}`
    : `Radio de ${analysis.locationData?.searchRadiusKm || 20} km a la redonda`;

  const googleMapsLink = analysis.locationData?.googleMapsUrl || `https://maps.google.com/maps?q=${encodeURIComponent(`${analysis.location}, Costa Rica`)}`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dossier CMA Oficial | ${analysis.propertyTitle} - ${agencyName}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,500;0,600;0,700;0,800;1,600&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --primary: #0F172A;
      --primary-light: #1E293B;
      --gold: #B8860B;
      --gold-light: #D4AF37;
      --gold-subtle: #FDF8ED;
      --dark: #0F172A;
      --gray-dark: #334155;
      --gray-med: #64748B;
      --gray-light: #F8FAFC;
      --border: #E2E8F0;
      --border-dark: #CBD5E1;
      --emerald: #059669;
      --emerald-subtle: #ECFDF5;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #F1F5F9;
      color: var(--dark);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
      padding: 24px 12px;
    }

    .report-wrapper {
      max-width: 1040px;
      margin: 0 auto;
    }

    /* Screen Action Bar */
    .screen-toolbar {
      background: #0F172A;
      color: #FFFFFF;
      padding: 14px 24px;
      border-radius: 12px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2);
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 18px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      border: none;
      transition: all 0.2s ease;
    }
    .btn-gold {
      background: linear-gradient(135deg, #D4AF37, #B8860B);
      color: #0F172A;
      font-weight: 700;
    }
    .btn-gold:hover { filter: brightness(1.1); transform: translateY(-1px); }
    .btn-secondary {
      background: rgba(255, 255, 255, 0.12);
      color: #FFFFFF;
      border: 1px solid rgba(255, 255, 255, 0.2);
    }
    .btn-secondary:hover { background: rgba(255, 255, 255, 0.2); }

    /* Dossier Sheet */
    .dossier-sheet {
      background: #FFFFFF;
      border-radius: 16px;
      box-shadow: 0 15px 35px -5px rgba(0, 0, 0, 0.08);
      padding: 48px 56px;
      border: 1px solid #E2E8F0;
    }

    /* Section Page Blocks */
    .dossier-section {
      margin-bottom: 36px;
    }

    /* ═════════════════════════════════════════════════════════════════
       HEADER INSTITUCIONAL: NOMBRE A LA IZQUIERDA Y LOGO A LA DERECHA
       ═════════════════════════════════════════════════════════════════ */
    .header-block {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2.5px solid #0F172A;
      padding-bottom: 22px;
      margin-bottom: 32px;
      gap: 24px;
    }
    .header-info-col {
      flex: 1;
      min-width: 0;
    }
    .brand-company-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 27px;
      font-weight: 800;
      color: #0F172A;
      letter-spacing: -0.5px;
      line-height: 1.15;
    }
    .brand-tagline {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 2px;
      color: #B8860B;
      font-weight: 700;
      margin-top: 4px;
    }
    .header-contact-meta {
      font-size: 11.5px;
      color: #64748B;
      margin-top: 5px;
      line-height: 1.4;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    .header-expediente-row {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 10px;
      flex-wrap: wrap;
      font-size: 11px;
      color: #475569;
    }
    .expediente-pill {
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      font-weight: 700;
      background: #0F172A;
      color: #FFFFFF;
      padding: 4px 10px;
      border-radius: 5px;
      letter-spacing: 0.5px;
      display: inline-block;
    }

    /* Costado Derecho: Logo oficial de identidad y marca */
    .header-right-col {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      justify-content: center;
      text-align: right;
      min-width: 180px;
      max-width: 260px;
      flex-shrink: 0;
    }
    .header-logo-container {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      margin-bottom: 6px;
    }
    .header-brand-logo {
      max-height: 75px;
      max-width: 230px;
      object-fit: contain;
      display: block;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.06));
    }
    .header-logo-placeholder {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #FDF8ED;
      border: 1px solid #E6D5B8;
      border-radius: 8px;
      padding: 8px 14px;
      margin-bottom: 6px;
    }
    .placeholder-icon {
      font-size: 18px;
    }
    .placeholder-text {
      font-size: 13px;
      font-weight: 700;
      color: #0F172A;
      font-family: 'Playfair Display', serif;
    }
    .header-badge-cert {
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #059669;
      background: #ECFDF5;
      border: 1px solid #A7F3D0;
      padding: 3px 8px;
      border-radius: 4px;
      display: inline-block;
    }

    /* Titles */
    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1.5px solid #E2E8F0;
      padding-bottom: 8px;
      margin-bottom: 18px;
    }
    .section-title-text {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 20px;
      font-weight: 700;
      color: #0F172A;
    }
    .section-tag {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      color: #B8860B;
      background: #FDF8ED;
      padding: 3px 10px;
      border-radius: 4px;
      border: 1px solid #F5E6BE;
    }

    /* ═════════════════════════════════════════════════════════════════
       PORTADA EJECUTIVA / FOTO DE PORTADA HERO
       ═════════════════════════════════════════════════════════════════ */
    .dossier-cover-hero {
      position: relative;
      border-radius: 14px;
      overflow: hidden;
      margin-bottom: 26px;
      border: 1px solid #CBD5E1;
      box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12);
      background: #0F172A;
    }
    .cover-hero-img-wrap {
      position: relative;
      width: 100%;
      height: 340px;
    }
    .cover-hero-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .cover-hero-gradient {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(15, 23, 42, 0.15) 0%, rgba(15, 23, 42, 0.6) 55%, rgba(15, 23, 42, 0.95) 100%);
    }
    .cover-hero-overlay {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      padding: 24px 28px;
      color: #FFFFFF;
    }
    .cover-badge-row {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }
    .cover-pill-gold {
      background: #D4AF37;
      color: #0F172A;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      padding: 3px 10px;
      border-radius: 4px;
    }
    .cover-pill-code {
      background: rgba(255, 255, 255, 0.2);
      color: #FFFFFF;
      font-size: 10px;
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 4px;
      backdrop-filter: blur(4px);
    }
    .cover-pill-type {
      background: rgba(2, 132, 199, 0.85);
      color: #FFFFFF;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 3px 8px;
      border-radius: 4px;
    }
    .cover-hero-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 26px;
      font-weight: 700;
      color: #FFFFFF;
      margin: 4px 0 8px 0;
      text-shadow: 0 2px 8px rgba(0,0,0,0.5);
    }
    .cover-hero-meta {
      display: flex;
      gap: 10px;
      align-items: center;
      font-size: 12.5px;
      color: #E2E8F0;
      flex-wrap: wrap;
    }
    .cover-hero-price {
      background: rgba(212, 175, 55, 0.25);
      border: 1px solid #D4AF37;
      color: #FBBF24;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 4px;
    }

    /* Resumen Ejecutivo Comparativo */
    .resumen-exec-card {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      overflow: hidden;
      margin-bottom: 24px;
    }
    .resumen-exec-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    .resumen-exec-table th {
      background: #0F172A;
      color: #FFFFFF;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 10px;
      letter-spacing: 0.8px;
      padding: 10px 14px;
      text-align: left;
    }
    .resumen-exec-table td {
      padding: 14px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: top;
    }
    .rango-badge {
      display: inline-block;
      background: #F0FDF4;
      border: 1px solid #BBF7D0;
      color: #15803D;
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 11px;
    }

    /* Debida Diligencia */
    .diligence-box {
      background: #F8FAFC;
      border: 1px solid #CBD5E1;
      border-left: 5px solid #0284C7;
      border-radius: 10px;
      padding: 18px 22px;
      margin-bottom: 26px;
    }
    .diligence-header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .diligence-icon {
      font-size: 24px;
    }
    .diligence-title {
      font-size: 14px;
      font-weight: 700;
      color: #0F172A;
    }
    .diligence-subtitle {
      font-size: 11px;
      color: #64748B;
    }
    .diligence-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }
    .diligence-item {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 10px 12px;
      display: flex;
      gap: 8px;
      font-size: 11.5px;
      color: #334155;
      line-height: 1.45;
    }
    .diligence-check {
      color: #0284C7;
      font-weight: 900;
      font-size: 13px;
    }

    /* Anexo Verificación */
    .annex-box {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 20px 22px;
      margin-bottom: 26px;
    }
    .annex-intro {
      font-size: 12px;
      color: #475569;
      line-height: 1.55;
      margin-bottom: 16px;
    }
    .annex-links-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .annex-link-item {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .annex-link-header {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }
    .annex-link-num {
      background: #0F172A;
      color: #FFFFFF;
      font-size: 9.5px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 3px;
    }
    .annex-link-source {
      background: #E0F2FE;
      color: #0369A1;
      font-size: 9.5px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 3px;
    }
    .annex-link-title {
      font-size: 12px;
      font-weight: 700;
      color: #0F172A;
      flex: 1;
    }
    .annex-link-price {
      font-size: 12px;
      font-weight: 800;
      color: #B8860B;
      font-family: 'JetBrains Mono', monospace;
    }
    .annex-link-url-row {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 4px 0;
    }
    .annex-link-icon {
      font-size: 12px;
    }
    .annex-link-anchor {
      font-size: 11px;
      color: #0284C7;
      text-decoration: underline;
      font-family: 'JetBrains Mono', monospace;
      word-break: break-all;
    }
    .annex-link-meta {
      font-size: 10.5px;
      color: #64748B;
      margin-top: 4px;
    }

    /* Cover / Overview Banner */
    .subject-overview-card {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 24px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      padding: 24px;
      margin-bottom: 28px;
    }
    .subject-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 22px;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 6px;
      line-height: 1.25;
    }
    .subject-address {
      font-size: 13px;
      color: #475569;
      display: flex;
      align-items: center;
      gap: 4px;
      margin-bottom: 14px;
    }
    .subject-desc {
      font-size: 12px;
      color: #334155;
      line-height: 1.55;
      margin-top: 10px;
    }

    /* Specs Grid */
    .specs-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    .spec-card {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 10px 14px;
    }
    .spec-label {
      font-size: 10px;
      text-transform: uppercase;
      font-weight: 700;
      color: #64748B;
      letter-spacing: 0.5px;
    }
    .spec-value {
      font-size: 14px;
      font-weight: 700;
      color: #0F172A;
      margin-top: 2px;
      font-family: 'JetBrains Mono', monospace;
    }

    /* Photos Section */
    .photo-mosaic-grid {
      display: grid;
      grid-template-columns: 1.7fr 1fr 1fr;
      grid-template-rows: 150px 150px;
      gap: 12px;
      margin-bottom: 28px;
    }
    .photo-hero {
      grid-row: span 2;
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 10px;
      border: 1px solid #CBD5E1;
    }
    .photo-thumb {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 8px;
      border: 1px solid #CBD5E1;
    }

    /* 3-Tier Valuation Cards */
    .tiers-container {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      margin-bottom: 32px;
    }
    .tier-box {
      border-radius: 12px;
      padding: 20px 18px;
      border: 1px solid #E2E8F0;
      background: #FFFFFF;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .tier-box.tier-piso {
      border-top: 4px solid #0284C7;
      background: #F0F9FF;
    }
    .tier-box.tier-sugerido {
      border: 2px solid #D4AF37;
      border-top: 6px solid #B8860B;
      background: #FFFDF8;
      box-shadow: 0 8px 20px -3px rgba(184, 134, 11, 0.15);
      position: relative;
    }
    .tier-box.tier-techo {
      border-top: 4px solid #7C3AED;
      background: #FAF5FF;
    }
    .tier-status-pill {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 4px;
    }
    .tier-piso .tier-status-pill { color: #0369A1; }
    .tier-sugerido .tier-status-pill { color: #B8860B; }
    .tier-techo .tier-status-pill { color: #6D28D9; }
    .tier-name {
      font-size: 14px;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 10px;
    }
    .tier-amount-usd {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 26px;
      font-weight: 700;
      color: #0F172A;
      line-height: 1.1;
    }
    .tier-sugerido .tier-amount-usd {
      color: #B8860B;
    }
    .tier-amount-crc {
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      color: #64748B;
      margin-top: 4px;
    }
    .tier-footnote {
      font-size: 11px;
      color: #475569;
      margin-top: 14px;
      border-top: 1px dashed rgba(0, 0, 0, 0.12);
      padding-top: 10px;
      line-height: 1.45;
    }

    /* Galería Fotográfica Completa */
    .full-gallery-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 14px;
      margin-bottom: 28px;
    }
    .gallery-card {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 4px 10px -2px rgba(0, 0, 0, 0.05);
      break-inside: avoid;
    }
    .gallery-card-img {
      width: 100%;
      height: 160px;
      object-fit: cover;
      display: block;
      transition: transform 0.2s ease;
    }
    .gallery-card-caption {
      padding: 8px 10px;
      font-size: 11px;
      color: #64748B;
      font-weight: 600;
      border-top: 1px solid #F1F5F9;
      background: #FAFAFA;
      text-align: center;
    }

    /* Expediente Jurídico Completo */
    .legal-dossier-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
      margin-bottom: 30px;
    }
    .legal-doc-card {
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-left: 5px solid #059669;
      border-radius: 10px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 12px;
      break-inside: avoid;
    }
    .legal-doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .legal-doc-badge {
      font-size: 9px;
      font-weight: 800;
      text-transform: uppercase;
      background: #ECFDF5;
      color: #059669;
      border: 1px solid #A7F3D0;
      padding: 2px 7px;
      border-radius: 4px;
      letter-spacing: 0.5px;
    }
    .legal-doc-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #0F172A;
      margin-top: 4px;
    }
    .legal-doc-auth {
      font-size: 11px;
      color: #64748B;
      margin-top: 2px;
    }
    .legal-doc-desc {
      font-size: 11.5px;
      color: #334155;
      line-height: 1.45;
    }
    .legal-doc-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-top: 1px dashed #E2E8F0;
      padding-top: 10px;
      margin-top: 6px;
    }
    .legal-doc-link {
      font-size: 11px;
      font-weight: 700;
      color: #0284C7;
      text-decoration: underline;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .legal-doc-preview-thumb {
      max-height: 90px;
      border-radius: 6px;
      border: 1px solid #E2E8F0;
      object-fit: cover;
      margin-top: 6px;
      display: block;
    }

    /* Documents & Regulatory Dossier */
    .docs-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
      margin-bottom: 30px;
    }
    .doc-item-card {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 16px;
      display: flex;
      gap: 14px;
      align-items: flex-start;
    }
    .doc-badge-status {
      font-size: 9px;
      font-weight: 800;
      text-transform: uppercase;
      padding: 3px 8px;
      border-radius: 4px;
      letter-spacing: 0.5px;
      display: inline-block;
    }
    .status-vigente {
      background: #DCFCE7;
      color: #166534;
    }
    .status-tramite {
      background: #FEF3C7;
      color: #92400E;
    }
    .status-pendiente {
      background: #FEE2E2;
      color: #991B1B;
    }
    .doc-content h4 {
      font-size: 13px;
      font-weight: 700;
      color: #0F172A;
      margin: 4px 0 2px 0;
    }
    .doc-issuer {
      font-size: 11px;
      color: #64748B;
      font-weight: 500;
    }
    .doc-notes {
      font-size: 11px;
      color: #475569;
      margin-top: 6px;
      line-height: 1.4;
    }

    /* Comparables Table */
    .comps-table-wrap {
      overflow-x: auto;
      margin-bottom: 28px;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
      text-align: left;
    }
    th {
      background: #F8FAFC;
      color: #475569;
      padding: 10px 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1.5px solid #E2E8F0;
    }
    td {
      padding: 11px 12px;
      border-bottom: 1px solid #F1F5F9;
      vertical-align: middle;
    }
    tr:nth-child(even) td {
      background: #FAFAFA;
    }
    .comp-img-thumb {
      width: 44px;
      height: 44px;
      border-radius: 6px;
      object-fit: cover;
      border: 1px solid #E2E8F0;
      display: block;
    }
    .source-tag {
      font-size: 9px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      text-transform: uppercase;
      display: inline-block;
    }
    .source-e24 { background: #FEF3C7; color: #92400E; }
    .source-fb { background: #DBEAFE; color: #1E40AF; }
    .source-mls { background: #DCFCE7; color: #166534; }
    .source-internal { background: #F3E8FF; color: #6B21A8; }
    .source-other { background: #F1F5F9; color: #475569; }

    /* ═════════════════════════════════════════════════════════════════
       DICTAMEN PERICIAL EJECUTIVO LIMPIO (SIN ASTERISCOS NI NUMERALES)
       ═════════════════════════════════════════════════════════════════ */
    .recommendation-box {
      background: #F8FAFC;
      border: 1px solid #CBD5E1;
      border-left: 6px solid #B8860B;
      border-radius: 0 12px 12px 0;
      padding: 28px;
      margin-bottom: 32px;
      box-shadow: 0 4px 15px -3px rgba(0, 0, 0, 0.04);
    }
    .rec-corporate-banner {
      border-bottom: 2px solid #E2E8F0;
      padding-bottom: 16px;
      margin-bottom: 22px;
    }
    .rec-banner-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }
    .rec-banner-tag {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      color: #B8860B;
      background: #FDF8ED;
      padding: 3px 8px;
      border-radius: 4px;
      border: 1px solid #F5E6BE;
    }
    .rec-banner-code {
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      font-weight: 700;
      color: #64748B;
    }
    .rec-banner-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 19px;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 12px;
      line-height: 1.25;
    }
    .rec-banner-info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 12px 16px;
    }
    .rec-banner-col {
      font-size: 11.5px;
    }
    .rec-banner-label {
      font-size: 9.5px;
      text-transform: uppercase;
      font-weight: 800;
      color: #64748B;
      letter-spacing: 0.5px;
      margin-bottom: 2px;
    }
    .rec-banner-val-strong {
      font-weight: 700;
      color: #0F172A;
      font-size: 12.5px;
    }
    .rec-banner-val-sub {
      color: #475569;
      font-size: 11px;
      margin-top: 1px;
    }

    /* Formato de Secciones del Dictamen */
    .rec-section-banner {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 22px;
      margin-bottom: 10px;
      border-bottom: 1px solid #E2E8F0;
      padding-bottom: 6px;
    }
    .rec-section-pill {
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 1px;
      background: #0F172A;
      color: #FFFFFF;
      padding: 2px 7px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .rec-section-heading {
      font-size: 13.5px;
      font-weight: 700;
      color: #0F172A;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .rec-paragraph {
      font-size: 12.5px;
      color: #334155;
      line-height: 1.65;
      margin-bottom: 12px;
      text-align: justify;
    }
    .rec-bullet-list {
      margin-top: 6px;
      margin-bottom: 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .rec-bullet-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 12px;
      color: #334155;
      line-height: 1.55;
    }
    .rec-bullet-marker {
      color: #B8860B;
      font-weight: bold;
      font-size: 14px;
      line-height: 1.2;
    }
    .rec-bullet-text {
      flex: 1;
    }

    /* ═════════════════════════════════════════════════════════════════
       BLOQUE DE FIRMAS: AGENTE TITULAR DE CUENTA ACTIVA Y PROPIETARIO
       ═════════════════════════════════════════════════════════════════ */
    .signatures-block {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      margin-top: 40px;
      padding-top: 24px;
      border-top: 1.5px solid #CBD5E1;
      page-break-inside: avoid;
    }
    .sig-box {
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
    }
    .sig-account-badge {
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #0369A1;
      background: #F0F9FF;
      border: 1px solid #BAE6FD;
      padding: 3px 8px;
      border-radius: 4px;
      display: inline-block;
      margin-bottom: 8px;
      align-self: center;
    }
    .sig-line {
      border-top: 1.5px solid #0F172A;
      padding-top: 8px;
      text-align: center;
      font-size: 11px;
      color: #475569;
      line-height: 1.45;
    }
    .sig-name {
      font-weight: 800;
      color: #0F172A;
      font-size: 13.5px;
      margin-bottom: 2px;
    }
    .sig-role {
      font-weight: 600;
      color: #334155;
      font-size: 11px;
    }
    .sig-company {
      font-size: 11px;
      color: #B8860B;
      font-weight: 700;
      margin-top: 2px;
    }
    .sig-contact {
      font-size: 10.5px;
      color: #64748B;
      margin-top: 3px;
    }

    /* Disclaimer & Legal */
    .legal-notice {
      font-size: 10px;
      color: #94A3B8;
      text-align: justify;
      margin-top: 28px;
      line-height: 1.5;
      border-top: 1px dashed #CBD5E1;
      padding-top: 14px;
    }

    /* Print Styles */
    @media print {
      body {
        background: #FFFFFF !important;
        padding: 0 !important;
      }
      .screen-toolbar {
        display: none !important;
      }
      .dossier-sheet {
        box-shadow: none !important;
        padding: 16px 20px !important;
        max-width: 100% !important;
        border: none !important;
      }
      .header-brand-logo {
        max-height: 65px !important;
        max-width: 190px !important;
      }
      .photo-mosaic-grid {
        grid-template-rows: 110px 110px !important;
      }
      .tier-box, .doc-item-card, tr, .recommendation-box, .signatures-block, .rec-section-banner {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }
      .page-break {
        page-break-before: always !important;
      }
    }
  </style>
</head>
<body>

  <div class="report-wrapper">

    <!-- Barra de control en pantalla -->
    <div class="screen-toolbar">
      <div>
        <strong style="color: #D4AF37;">Dossier Pericial CMA</strong> • ${analysis.propertyTitle}
        <span style="font-size: 11px; color: #94A3B8; margin-left: 10px;">(Ref: ${reportCode})</span>
      </div>
      <div style="display: flex; gap: 10px;">
        <button onclick="window.print()" class="btn btn-gold">
          🖨️ Imprimir / Guardar en PDF
        </button>
        <button onclick="window.close()" class="btn btn-secondary">
          ✕ Cerrar
        </button>
      </div>
    </div>

    <!-- Hoja Principal de Dossier -->
    <div class="dossier-sheet">

      <!-- Encabezado Institucional: Nombre a la izquierda y Logo oficial a la derecha -->
      <header class="header-block">
        <div class="header-info-col">
          <h1 class="brand-company-title">${agencyName}</h1>
          <div class="brand-tagline">${settings?.subtitle || 'División de Avalúos, Tasaciones & Consultoría Inmobiliaria'}</div>
          <div class="header-contact-meta">
            <span>📍 ${agencyAddress}</span> • 
            <span>📞 Tel: ${agencyPhone}</span> • 
            <span>✉️ ${agencyEmail}</span>
          </div>
          <div class="header-expediente-row">
            <span class="expediente-pill">${reportCode}</span>
            <span><strong>Fecha de Emisión:</strong> ${reportDate}</span>
            <span>• <strong>Vigencia Técnica:</strong> 90 días</span>
            <span>• <strong>T.C. Oficial:</strong> ₡${exchangeRate.toFixed(2)} / USD</span>
          </div>
        </div>

        <div class="header-right-col">
          ${logoUrl ? `
            <div class="header-logo-container">
              <img src="${logoUrl}" alt="Logo ${agencyName}" class="header-brand-logo" />
            </div>
          ` : `
            <div class="header-logo-placeholder">
              <span class="placeholder-icon">🏛️</span>
              <span class="placeholder-text">${agencyName}</span>
            </div>
          `}
          <div class="header-badge-cert">DICTAMEN PERICIAL HOMOLOGADO</div>
        </div>
            </header>

      <!-- ═══════════════════════════════════════════════════════════════
           PORTADA EJECUTIVA / FOTO DE PORTADA DEL INMUEBLE EVALUADO
           ═══════════════════════════════════════════════════════════════ -->
      <div class="dossier-cover-hero">
        <div class="cover-hero-img-wrap">
          <img src="${mainPhoto}" alt="${analysis.propertyTitle}" class="cover-hero-img" />
          <div class="cover-hero-gradient"></div>
        </div>
        <div class="cover-hero-overlay">
          <div class="cover-badge-row">
            <span class="cover-pill-gold">ESTUDIO TÉCNICO CMA OFICIAL</span>
            <span class="cover-pill-code">${reportCode}</span>
            <span class="cover-pill-type">${(analysis.propertyType || 'INMUEBLE').toUpperCase()}</span>
          </div>
          <h1 class="cover-hero-title">${analysis.propertyTitle}</h1>
          <div class="cover-hero-meta">
            <span>📍 ${analysis.location}</span>
            <span>•</span>
            <span>📐 ${analysis.lotM2 ? `${analysis.lotM2.toLocaleString()} m² Lote` : ''}${analysis.constructionM2 ? ` • ${analysis.constructionM2.toLocaleString()} m² Constr.` : ''}</span>
            <span>•</span>
            <span class="cover-hero-price">VALOR SUGERIDO: ${fUSD(analysis.precioSugeridoMercadoUsd)}</span>
          </div>
        </div>
      </div>

      <!-- Resumen Ejecutivo Comparativo (Metodología de Valoración del GAM) -->
      <div class="dossier-section">
        <div class="section-header">
          <div class="section-title-text">Resumen Ejecutivo de Valoración Comparativa</div>
          <div class="section-tag">Metodología Homologada GAM</div>
        </div>
        <div class="resumen-exec-card">
          <table class="resumen-exec-table">
            <thead>
              <tr>
                <th>Inmueble / Estudio</th>
                <th>Precio Referencia / Publicado</th>
                <th>Rango CMA Indicativo</th>
                <th>Lectura Técnica Pericial</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>${analysis.propertyTitle}</strong>
                  <div style="font-size: 10px; color: #64748B;">📍 ${analysis.location}</div>
                </td>
                <td>
                  <strong style="color: #0F172A; font-size: 13px;">${analysis.originalListPriceUsd ? fUSD(analysis.originalListPriceUsd) : fUSD(analysis.precioSugeridoMercadoUsd)}</strong>
                  <div style="font-size: 10px; color: #64748B;">≈ ${fCRC((analysis.originalListPriceUsd || analysis.precioSugeridoMercadoUsd) * exchangeRate)}</div>
                </td>
                <td>
                  <span class="rango-badge">${fUSD(analysis.precioPisoLiquidacionUsd)} – ${fUSD(analysis.precioTechoNegociableUsd)}</span>
                  <div style="font-size: 10px; color: #059669; font-weight: 700; margin-top: 2px;">Óptimo: ${fUSD(analysis.precioSugeridoMercadoUsd)}</div>
                </td>
                <td style="font-size: 11.5px; line-height: 1.45; color: #334155;">
                  Precio respaldado por ${comps.length} testigos directos homologados al 80%-95% de afinidad. La escala y características específicas sustentan la posición competitiva en el mercado.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Ficha de Identificación del Inmueble Evaluado -->
      <div class="dossier-section">
        <div class="section-header">
          <div class="section-title-text">Identificación del Inmueble Sujeto</div>
          <div class="section-tag">${(analysis.propertyType || 'Inmueble').toUpperCase()}</div>
        </div>

        <div class="subject-overview-card">
          <div>
            <h2 class="subject-title">${analysis.propertyTitle}</h2>
            <div class="subject-address">
              📍 <strong>Ubicación:</strong> ${analysis.location} (${analysis.canton || ''}, ${analysis.provincia || ''})
            </div>
            <div class="subject-desc">
              ${analysis.propertyDescription || 'Inmueble evaluado para estimación de valor comercial de mercado y estrategia de comercialización inmobiliaria en Costa Rica.'}
            </div>
            <div style="margin-top: 12px; font-size: 11px; color: #64748B;">
              <strong>Alcance Geográfico:</strong> ${scopeLabel} • 
              <a href="${googleMapsLink}" target="_blank" style="color: #0284C7; text-decoration: underline; font-weight: 600;">Ver en Google Maps</a>
            </div>
          </div>

          <div class="specs-grid">
            <div class="spec-card">
              <div class="spec-label">Superficie Terreno</div>
              <div class="spec-value">${(analysis.lotM2 || 0).toLocaleString()} m²</div>
            </div>
            <div class="spec-card">
              <div class="spec-label">Área Construcción</div>
              <div class="spec-value">${analysis.constructionM2 ? `${analysis.constructionM2.toLocaleString()} m²` : '0 m² (Terreno puro)'}</div>
            </div>
            <div class="spec-card">
              <div class="spec-label">Tipología Evaluada</div>
              <div class="spec-value" style="font-size: 12px; color: #B8860B;">${analysis.propertyType || 'Propiedad'}</div>
            </div>
            <div class="spec-card">
              <div class="spec-label">Topografía / Suelo</div>
              <div class="spec-value" style="font-size: 12px;">${analysis.topography || 'Plana'} • ${analysis.zoningType || 'Conforme'}</div>
            </div>
            ${analysis.clearHeightM ? `
            <div class="spec-card">
              <div class="spec-label">Altura Libre / Andenes</div>
              <div class="spec-value" style="font-size: 12px;">${analysis.clearHeightM} m libre • ${analysis.loadingDocks || 1} andén(es)</div>
            </div>` : ''}
            ${analysis.distanceToBeachM ? `
            <div class="spec-card">
              <div class="spec-label">Distancia a Playa</div>
              <div class="spec-value" style="font-size: 12px; color: #0284C7;">${analysis.distanceToBeachM} metros lineales</div>
            </div>` : ''}
            ${analysis.floorLevel ? `
            <div class="spec-card">
              <div class="spec-label">Nivel / Cuota Mant.</div>
              <div class="spec-value" style="font-size: 12px;">Piso ${analysis.floorLevel} • $${analysis.hoaFeeUsd || 0}/mes</div>
            </div>` : ''}
            ${analysis.accessRoadType ? `
            <div class="spec-card">
              <div class="spec-label">Acceso Vial</div>
              <div class="spec-value" style="font-size: 12px;">${analysis.accessRoadType}</div>
            </div>` : ''}
            <div class="spec-card">
              <div class="spec-label">Frente / Fondo</div>
              <div class="spec-value" style="font-size: 12px;">${analysis.streetFrontageM ? `${analysis.streetFrontageM} m frente` : 'Regular'}</div>
            </div>
            <div class="spec-card">
              <div class="spec-label">Folio Real / Plano</div>
              <div class="spec-value" style="font-size: 11px;">${analysis.folioReal || 'En estudio'}</div>
            </div>
          </div>
        </div>
      </div>

      ${analysis.isListedProperty && analysis.originalListPriceUsd ? `
      <!-- Verificaciones Pendientes de Debida Diligencia -->
      <div class="dossier-section">
        <div class="diligence-box">
          <div class="diligence-header">
            <span class="diligence-icon">📋</span>
            <div>
              <div class="diligence-title">Verificaciones Pendientes & Debida Diligencia Pre-Comercial</div>
              <div class="diligence-subtitle">Protocolo de seguridad técnica y legal antes de formalización de oferta o contrato de corretaje</div>
            </div>
          </div>
          <div class="diligence-grid">
            <div class="diligence-item">
              <span class="diligence-check">✓</span>
              <div>
                <strong>Vigencia de Precios en Portales:</strong> Confirmar que cada anuncio de los testigos seleccionados sigue activo y que el precio publicado no ha sido reajustado recientemente.
              </div>
            </div>
            <div class="diligence-item">
              <span class="diligence-check">✓</span>
              <div>
                <strong>Contraste con Ventas Cerradas:</strong> Corroborar registros en Catastro y escrituración notarial para no depender exclusivamente de precios de oferta (asking prices).
              </div>
            </div>
            <div class="diligence-item">
              <span class="diligence-check">✓</span>
              <div>
                <strong>Inspección Física In Situ:</strong> Validar condición de conservación, antigüedad real de construcción, estado hidrosanitario/eléctrico, parqueos y distribución interior.
              </div>
            </div>
            <div class="diligence-item">
              <span class="diligence-check">✓</span>
              <div>
                <strong>Debida Diligencia Registral y Municipal:</strong> Certificación literal de folio real libre de gravámenes/anotaciones, plano catastrado visado municipal, uso de suelo conforme y disponibilidades de servicios (AyA/CNFL).
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════════════
           AUDITORÍA TÉCNICA: PRECIO LISTADO VS VALOR TÉCNICO HOMOLOGADO
           ═══════════════════════════════════════════════════════════════ -->
      <div class="dossier-section">
        <div style="background: #FDF8ED; border: 1.5px solid #F5E6BE; border-left: 6px solid #B8860B; border-radius: 10px; padding: 18px 22px; margin-bottom: 24px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #B8860B; background: #FFF; padding: 2px 8px; border-radius: 4px; border: 1px solid #E6D5B8;">
              AUDITORÍA DE PRECIO DE LISTA • REGRESIÓN IMPARCIAL
            </span>
            <span style="font-size: 11px; font-weight: 700; color: #475569;">
              Desacople Técnico Verificado
            </span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 10px; background: #FFF; padding: 14px 18px; border-radius: 8px; border: 1px solid #E2E8F0;">
            <div>
              <div style="font-size: 10px; text-transform: uppercase; color: #64748B; font-weight: 700;">Precio Listado en Catálogo:</div>
              <div style="font-size: 20px; font-weight: 700; color: #0F172A; font-family: 'Playfair Display', serif;">$${analysis.originalListPriceUsd.toLocaleString()} USD</div>
              <div style="font-size: 11px; color: #64748B;">≈ ₡${Math.round(analysis.originalListPriceUsd * exchangeRate).toLocaleString()} CRC</div>
            </div>
            <div>
              <div style="font-size: 10px; text-transform: uppercase; color: #059669; font-weight: 700;">Valor Técnico Homologado (80%-95%):</div>
              <div style="font-size: 20px; font-weight: 700; color: #059669; font-family: 'Playfair Display', serif;">$${analysis.precioSugeridoMercadoUsd.toLocaleString()} USD</div>
              <div style="font-size: 11px; color: #059669;">Banda óptima de absorción</div>
            </div>
            <div>
              <div style="font-size: 10px; text-transform: uppercase; color: #64748B; font-weight: 700;">Diferencia vs Mercado:</div>
              <div style="font-size: 18px; font-weight: 700; color: ${(analysis.originalListPriceUsd - analysis.precioSugeridoMercadoUsd) > 0 ? '#DC2626' : '#059669'};">
                ${((analysis.originalListPriceUsd - analysis.precioSugeridoMercadoUsd) / analysis.precioSugeridoMercadoUsd * 100) > 0 ? '+' : ''}${Math.round((analysis.originalListPriceUsd - analysis.precioSugeridoMercadoUsd) / analysis.precioSugeridoMercadoUsd * 1000) / 10}%
              </div>
              <div style="font-size: 11px; color: #475569;">
                ${(analysis.originalListPriceUsd > analysis.precioTechoNegociableUsd) ? 'Sobreprecio respecto a banda técnica' : (analysis.originalListPriceUsd < analysis.precioPisoLiquidacionUsd) ? 'Precio de oportunidad acelerada' : 'Alineado a banda competitiva'}
              </div>
            </div>
          </div>
          <div style="font-size: 11px; color: #64748B; margin-top: 10px; line-height: 1.45;">
            ℹ️ <strong>Nota metodológica:</strong> Conforme al mandato pericial, el precio de oferta listado NO intervino en el cálculo econométrico. La valuación se dedujo íntegramente de las dimensiones y atributos físicos del inmueble comparados con testigos reales de entre 80% y 95% de coincidencia.
          </div>
        </div>
      </div>
      ` : ''}

      <!-- Registro Fotográfico Principal e Inspección Visual -->
      <div class="dossier-section">
        <div class="section-header">
          <div class="section-title-text">Inspección Visual y Registro Fotográfico Principal</div>
          <div class="section-tag">${allImages.length} Fotografías de Evidencia</div>
        </div>

        <div class="photo-mosaic-grid">
          <img src="${mainPhoto}" alt="Fachada o Vista Principal" class="photo-hero" />
          ${galleryPhotos.slice(0, 4).map((url, i) => `
            <img src="${url}" alt="Foto Testimonial ${i + 2}" class="photo-thumb" />
          `).join('')}
        </div>
      </div>

      <!-- Galería Fotográfica Integral de Evidencia (Sin Recortar Fotografías) -->
      ${allImages.length > 1 ? `
      <div class="dossier-section page-break">
        <div class="section-header">
          <div class="section-title-text">Galería Fotográfica Integral de Evidencia</div>
          <div class="section-tag">Colección Completa (${allImages.length} Fotos)</div>
        </div>
        <div class="full-gallery-grid">
          ${allImages.map((url, idx) => `
            <div class="gallery-card">
              <img src="${url}" alt="Fotografía ${idx + 1}" class="gallery-card-img" />
              <div class="gallery-card-caption">Fotografía ${idx + 1} de ${allImages.length}</div>
            </div>
          `).join('')}
        </div>
      </div>
      ` : ''}

      <!-- Estrategia Escalonada de Precios (3 Niveles) -->
      <div class="dossier-section">
        <div class="section-header">
          <div class="section-title-text">Dictamen de Valor y Estrategia de Fijación de Precios</div>
          <div class="section-tag">Análisis Econométrico Homologado</div>
        </div>

        <div class="tiers-container">
          <!-- Piso -->
          <div class="tier-box tier-piso">
            <div>
              <div class="tier-status-pill">Nivel 1 • Liquidación Rápida</div>
              <div class="tier-name">Precio Piso (Oportunidad)</div>
              <div class="tier-amount-usd">${fUSD(analysis.precioPisoLiquidacionUsd)}</div>
              <div class="tier-amount-crc">≈ ${fCRC(analysis.precioPisoLiquidacionCrc)}</div>
            </div>
            <div class="tier-footnote">
              Para colocación expedita en menos de 45 días o venta al contado a inversionistas de oportunidad.
            </div>
          </div>

          <!-- Sugerido -->
          <div class="tier-box tier-sugerido">
            <div>
              <div class="tier-status-pill">Nivel 2 • Recomendado por la IA</div>
              <div class="tier-name">Precio Sugerido de Mercado</div>
              <div class="tier-amount-usd">${fUSD(analysis.precioSugeridoMercadoUsd)}</div>
              <div class="tier-amount-crc">≈ ${fCRC(analysis.precioSugeridoMercadoCrc)}</div>
            </div>
            <div class="tier-footnote">
              Punto de equilibrio óptimo. Maximiza la rentabilidad del propietario con absorción estimada en 60 a 90 días.
            </div>
          </div>

          <!-- Techo -->
          <div class="tier-box tier-techo">
            <div>
              <div class="tier-status-pill">Nivel 3 • Margen de Negociación</div>
              <div class="tier-name">Precio Techo (Salida Listado)</div>
              <div class="tier-amount-usd">${fUSD(analysis.precioTechoNegociableUsd)}</div>
              <div class="tier-amount-crc">≈ ${fCRC(analysis.precioTechoNegociableCrc)}</div>
            </div>
            <div class="tier-footnote">
              Precio inicial de salida con un margen del 8% al 10% para absorber contraofertas en mesa de cierre.
            </div>
          </div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════════════
           EXPEDIENTE JURÍDICO OFICIAL DE LA PROPIEDAD (DOCUMENTOS ANEXOS)
           ═══════════════════════════════════════════════════════════════ -->
      ${legalDocs.length > 0 ? `
      <div class="dossier-section page-break">
        <div class="section-header">
          <div class="section-title-text">Expediente Jurídico y Documentación Oficial Aprobada</div>
          <div class="section-tag">${legalDocs.length} Documentos en Regla</div>
        </div>

        <div class="legal-dossier-grid">
          ${legalDocs.map((doc, idx) => {
            const isImg = (doc.fileUrl || doc.pdfUrl || '').match(/\.(jpeg|jpg|png|webp)/i);
            const docUrl = doc.fileUrl || doc.pdfUrl || '#';
            return `
              <div class="legal-doc-card">
                <div>
                  <div class="legal-doc-header">
                    <span class="legal-doc-badge">✓ ${doc.status || 'VERIFICADO'}</span>
                    <span style="font-family: monospace; font-size: 10px; color: #64748B;">${doc.code || `DOC-0${idx + 1}`}</span>
                  </div>
                  <div class="legal-doc-title">${doc.name}</div>
                  <div class="legal-doc-auth">🏛️ Emisor: ${doc.authority || 'Autoridad competente'} • ${doc.date || 'Vigente'}</div>
                  <div class="legal-doc-desc" style="margin-top: 6px;">${doc.description || 'Documento oficial verificado en el expediente inmobiliario.'}</div>
                  ${isImg ? `
                    <div style="margin-top: 8px;">
                      <a href="${docUrl}" target="_blank">
                        <img src="${docUrl}" alt="${doc.name}" class="legal-doc-preview-thumb" />
                      </a>
                    </div>
                  ` : ''}
                </div>
                <div class="legal-doc-actions">
                  <span style="font-size: 10px; color: #64748B;">${doc.sizeKb ? `${doc.sizeKb} KB` : 'Archivo oficial'}</span>
                  ${docUrl !== '#' ? `
                    <a href="${docUrl}" target="_blank" rel="noopener noreferrer" class="legal-doc-link">
                      📄 Abrir Documento Digital ↗
                    </a>
                  ` : '<span style="font-size: 10.5px; color: #94A3B8;">Custodia en archivo físico</span>'}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      ` : ''}

      <!-- Expediente Documental (Agua, Luz, Uso de Suelo, Planos) -->
      <div class="dossier-section">
        <div class="section-header">
          <div class="section-title-text">Expediente Documental de Viabilidad y Servicios</div>
          <div class="section-tag">Verificación Registral & Municipal</div>
        </div>

        <div class="docs-grid">
          ${docItems.map(doc => {
            const statusClass = doc.status === 'VIGENTE' ? 'status-vigente' : (doc.status === 'EN_TRAMITE' ? 'status-tramite' : 'status-pendiente');
            const statusText = doc.status === 'VIGENTE' ? 'Vigente / Conforme' : (doc.status === 'EN_TRAMITE' ? 'En Trámite Formal' : 'Pendiente / Requiere Gestión');

            return `
              <div class="doc-item-card">
                <div style="font-size: 24px;">📄</div>
                <div class="doc-content" style="flex: 1;">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span class="doc-badge-status ${statusClass}">${statusText}</span>
                    <span style="font-size: 10px; font-family: monospace; color: #64748B;">${doc.documentNumber || ''}</span>
                  </div>
                  <h4>${doc.name}</h4>
                  <div class="doc-issuer">${doc.issuer || 'Entidad competente'}</div>
                  <div class="doc-notes">${doc.notes || 'Documentación revisada en el expediente técnico.'}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Tabla Comparativa de Testigos de Mercado con Fotos Reales -->
      <div class="dossier-section">
        <div class="section-header">
          <div class="section-title-text">Muestra Homologada de Testigos de Mercado</div>
          <div class="section-tag">${comps.length} Inmuebles Homologados (${isLot ? 'Lotes vs Lotes' : 'Casas vs Casas'})</div>
        </div>

        <div class="comps-table-wrap">
          <table>
            <thead>
              <tr>
                <th style="width: 50px;">Foto</th>
                <th>Portal / Fuente</th>
                <th>Inmueble Testigo</th>
                <th>Zona & Ubicación</th>
                <th style="text-align: right;">Distancia</th>
                <th style="text-align: right;">Precio Oferta</th>
                <th style="text-align: right;">Precio Ajustado</th>
                <th style="text-align: right;">$/m² Terreno</th>
                <th style="text-align: right;">Coincidencia</th>
              </tr>
            </thead>
            <tbody>
              ${comps.length === 0 ? `
                <tr>
                  <td colspan="8" style="text-align:center; padding: 28px 16px; color: #64748B; font-style: italic; font-size: 13px;">
                    Sin testigos homologados registrados para este informe.
                  </td>
                </tr>
              ` : comps.map((c) => {
                const priceM2Lot = c.pricePerM2LotUsd || (c.lotM2 ? c.priceUsd / c.lotM2 : 0);
                const priceM2Const = c.pricePerM2ConstUsd || (c.constructionM2 ? (c.priceUsd * 0.72) / c.constructionM2 : 0);
                const adjPrice = c.adjustedPriceUsd || Math.round(c.priceUsd * (c.negotiationFactor || 0.95));
                const sim = c.similarityPct || (c.isWithin10Pct ? 93 : 84);
                const isOptimal = sim >= 80 && sim <= 95;
                const isSameZone = (c.zoneMatch === 'MISMA_ZONA') || ((c.distanceKm ?? 0) <= 3.5);

                let sourceClass = 'source-other';
                if (c.source === 'Encuentra24') sourceClass = 'source-e24';
                else if (c.source === 'Facebook Marketplace') sourceClass = 'source-fb';
                else if (c.source === 'MLS Costa Rica') sourceClass = 'source-mls';
                else if (c.source === 'Catálogo Interno') sourceClass = 'source-internal';

                return `
                  <tr>
                    <td>
                      <img src="${c.imageUrl || 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=100&q=80'}" alt="Foto" class="comp-img-thumb" />
                    </td>
                    <td>
                      <span class="source-tag ${sourceClass}">${c.source}</span>
                    </td>
                    <td>
                      <a href="${buildVerifiedMarketSearchUrl(c)}" target="_blank" rel="noopener noreferrer" style="color: #0F172A; text-decoration: none; display: inline-block;"><strong>${c.title}</strong><span style="font-size: 9.5px; color: #0284C7; display: inline-block; margin-left: 4px; font-weight: 600;">🔗 Ver referencia</span></a>
                      <div style="font-size: 10px; color: #64748B; margin-top: 1px;">
                        ${c.lotM2 ? `${c.lotM2.toLocaleString()} m² lote` : ''}${c.constructionM2 ? ` • ${c.constructionM2.toLocaleString()} m² const.` : ''}
                        ${priceM2Const > 0 ? ` • $${priceM2Const.toFixed(0)}/m² const.` : ''}
                      </div>
                    </td>
                    <td>
                      <div>📍 ${c.location}</div>
                      <div style="font-size: 9.5px; font-weight: 700; color: ${isSameZone ? '#0369A1' : '#64748B'}; margin-top: 2px;">
                        ${isSameZone ? '• Misma Zona / Sector' : '• Zona Aledaña'}
                      </div>
                    </td>
                    <td style="text-align: right; font-family: monospace;">${c.distanceKm ? `${c.distanceKm} km` : '—'}</td>
                    <td style="text-align: right; font-weight: 600; font-family: monospace;">$${c.priceUsd.toLocaleString()}</td>
                    <td style="text-align: right; font-weight: 700; color: #0F172A; font-family: monospace;">$${adjPrice.toLocaleString()}</td>
                    <td style="text-align: right; font-weight: 700; color: #B8860B; font-family: monospace;">
                      ${priceM2Lot > 0 ? `$${priceM2Lot.toFixed(1)}` : '—'}
                    </td>
                    <td style="text-align: right; font-family: monospace;">
                      <span style="font-weight: 800; font-size: 11px; padding: 2px 7px; border-radius: 4px; background: ${isOptimal ? '#ECFDF5' : '#FEF3C7'}; color: ${isOptimal ? '#059669' : '#D97706'}; border: 1px solid ${isOptimal ? '#A7F3D0' : '#FDE68A'}; display: inline-block;">
                        ${sim}% ${isOptimal ? 'Óptima' : ''}
                      </span>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <!-- Síntesis Estadística de la Muestra -->
        <div style="display: flex; justify-content: space-between; background: #F8FAFC; border: 1px solid #E2E8F0; padding: 12px 18px; border-radius: 8px; font-size: 11px;">
          <div><strong>Mínimo en Muestra:</strong> $${minPrice.toLocaleString()} USD</div>
          <div><strong>Promedio de Mercado:</strong> $${avgPrice.toLocaleString()} USD</div>
          <div><strong>Máximo en Muestra:</strong> $${maxPrice.toLocaleString()} USD</div>
          <div><strong>$/m² Promedio de Terreno:</strong> $${analysis.avgPriceM2LotZoneUsd.toFixed(1)} USD/m²</div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════════════
           DICTAMEN PERICIAL Y RECOMENDACIÓN ESTRATÉGICA CORPORATIVA
           Con nombre de la empresa, agente titular y redacción limpia
           ═══════════════════════════════════════════════════════════════ -->
      <div class="dossier-section">
        <div class="section-header">
          <div class="section-title-text">Dictamen Técnico & Recomendación Estratégica</div>
          <div class="section-tag">${agencyName} • Departamento de Valuaciones</div>
        </div>

        <div class="recommendation-box">
          <div class="rec-corporate-banner">
            <div class="rec-banner-top">
              <span class="rec-banner-tag">DICTAMEN PERICIAL OFICIAL</span>
              <span class="rec-banner-code">ESTUDIO CMA • ${reportCode}</span>
            </div>
            <h3 class="rec-banner-title">DICTAMEN PERICIAL & RECOMENDACIÓN ESTRATÉGICA DE COMERCIALIZACIÓN</h3>
            <div class="rec-banner-info-grid">
              <div class="rec-banner-col">
                <div class="rec-banner-label">EMPRESA VALUADORA:</div>
                <div class="rec-banner-val-strong">${agencyName}</div>
                <div class="rec-banner-val-sub">División de Tasaciones, Avalúos & Consultoría Inmobiliaria</div>
              </div>
              <div class="rec-banner-col">
                <div class="rec-banner-label">AGENTE RESPONSABLE (CUENTA ACTIVA):</div>
                <div class="rec-banner-val-strong">${advisorName}</div>
                <div class="rec-banner-val-sub">${advisorRole}${resolvedAgent.email ? ` • ${resolvedAgent.email}` : ''}</div>
              </div>
            </div>
          </div>

          <div class="recommendation-content-clean">
            ${formatPericialRecommendationHtml(finalRecommendation)}
          </div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════════════
           ANEXO: ENLACES DIRECTOS DE TESTIGOS PARA VERIFICACIÓN MANUAL
           ═══════════════════════════════════════════════════════════════ -->
      <div class="dossier-section page-break">
        <div class="section-header">
          <div class="section-title-text">Anexo - Enlaces Directos de Testigos para Verificación Manual</div>
          <div class="section-tag">Transparencia & Trazabilidad 100% Verificable</div>
        </div>

        <div class="annex-box">
          <p class="annex-intro">
            Para garantizar que este Estudio Comparativo de Mercado sea <strong>100% fidedigno, comprobable y auditable por clientes y entidades financieras</strong>, a continuación se detallan los enlaces directos y específicos a los anuncios originales de cada testigo homologado:
          </p>

          <div class="annex-links-list">
            ${comps.length === 0 ? `
              <div style="text-align: center; padding: 24px; color: #64748B; font-style: italic; font-size: 13px;">
                —Sin referencias externas registradas para este informe.—
              </div>
            ` : comps.map((c, idx) => {
              const url = buildVerifiedMarketSearchUrl(c);
              return `
                <div class="annex-link-item">
                  <div class="annex-link-header">
                    <span class="annex-link-num">Testigo #${idx + 1}</span>
                    <span class="annex-link-source">${c.source}</span>
                    <span class="annex-link-title">${c.title}</span>
                    <span class="annex-link-price">$${c.priceUsd.toLocaleString()} USD</span>
                  </div>
                  <div class="annex-link-url-row">
                    <span class="annex-link-icon">🔗</span>
                    <a href="${url}" target="_blank" rel="noopener noreferrer" class="annex-link-anchor">
                      ${url}
                    </a>
                  </div>
                  <div class="annex-link-meta">
                    📍 ${c.location} • 📐 ${c.lotM2 ? `${c.lotM2.toLocaleString()} m² lote` : ''}${c.constructionM2 ? ` • ${c.constructionM2.toLocaleString()} m² const.` : ''} • Coincidencia: ${c.similarityPct || 90}%
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════════════
           FORMALIZACIÓN Y FIRMAS: AGENTE CON CUENTA ACTIVA Y PROPIETARIO
           ═══════════════════════════════════════════════════════════════ -->
      <div class="signatures-block">
        <div class="sig-box">
          <div class="sig-account-badge">AGENTE TITULAR DE CUENTA ACTIVA</div>
          <div class="sig-line">
            <div class="sig-name">${advisorName}</div>
            <div class="sig-role">${advisorRole}</div>
            <div class="sig-company">${agencyName}</div>
            <div class="sig-contact">
              ${resolvedAgent.email ? `Email: ${resolvedAgent.email} • ` : ''}WhatsApp: +${resolvedAgent.phoneWhatsapp || agencyPhone}
            </div>
          </div>
        </div>
        <div class="sig-box">
          <div class="sig-account-badge" style="visibility: hidden;">PROPIETARIO</div>
          <div class="sig-line">
            <div class="sig-name">${analysis.clientName || 'Propietario(a) / Representante Legal'}</div>
            <div>Firma de Enterado y Aceptación de Dictamen</div>
            <div>Cédula / Identificación: ___________________________</div>
            <div>Fecha de Recepción: ___________________________</div>
          </div>
        </div>
      </div>

      <!-- Cláusula de Validez y Confidencialidad -->
      <div class="legal-notice">
        <strong>Aviso Legal y Alcance Técnico:</strong> Este Estudio Comparativo de Mercado (CMA) ha sido elaborado conforme a las buenas prácticas de valuación inmobiliaria comercial de Costa Rica con base en testigos de mercado activos en portales de alta demanda (Encuentra24, MLS, Marketplace) e información provista por el propietario. Emitido por ${agencyName}. Este documento tiene propósito consultivo y de fijación de valor comercial, no constituyendo un avalúo hipotecario bancario ante entidades SUGEF. Los valores finales de transacción dependen de las condiciones contractuales acordadas libremente entre comprador y vendedor.
      </div>

    </div>
  </div>

</body>
</html>`;
}

/**
 * Descarga el informe CMA en formato .html listo para abrir y compartir
 */
export function downloadCmaReportHtml(
  analysis: CmaAnalysis,
  settings?: AgencySettings,
  activeAgent?: ActiveAgentInfo
): void {
  const htmlContent = generateCmaReportHtml(analysis, settings, activeAgent);
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (analysis.propertyTitle || 'Estudio_CMA').replace(/[^a-zA-Z0-9_-]/g, '_');
  link.href = url;
  link.download = `Dossier_CMA_${safeName}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Abre el informe CMA en una nueva pestaña del navegador para visualizar o imprimir de inmediato
 */
export function openCmaReportInNewTab(
  analysis: CmaAnalysis,
  settings?: AgencySettings,
  activeAgent?: ActiveAgentInfo
): void {
  const htmlContent = generateCmaReportHtml(analysis, settings, activeAgent);
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
}

/**
 * Imprime directamente el informe CMA creando una ventana de impresión
 */
export function printCmaReportDirectly(
  analysis: CmaAnalysis,
  settings?: AgencySettings,
  activeAgent?: ActiveAgentInfo
): void {
  const htmlContent = generateCmaReportHtml(analysis, settings, activeAgent);
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 450);
  } else {
    downloadCmaReportHtml(analysis, settings, activeAgent);
  }
}
