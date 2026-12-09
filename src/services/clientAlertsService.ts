import {
  Property,
  ClientRecord,
  ClientAlertConfig,
  ClientAlertCriteria,
  ClientAlertHistoryLog,
  AutomatedAlertDispatchResult,
  AgencySettings,
  PropertyMatchEvaluation,
  RuleEvaluationResult,
} from '../types';
import { updateClientRecord, getLocalClients } from './clientDirectory';
import { getStoredProperties } from './propertiesService';
import { getAgencySettings } from './agencySettingsService';

const GLOBAL_ALERTS_STORAGE_KEY = 'bbr_crm_property_alerts_v1';

/**
 * Genera la configuración de alerta inicial a partir de los datos existentes del cliente
 */
export function getDefaultAlertConfig(client: ClientRecord): ClientAlertConfig {
  const isRental = client.categoria === 'CLIENTE_BUSCANDO_ALQUILER' || client.propertyOperation === 'ALQUILER';
  
  // Extraer tipo base
  const baseTypes: string[] = [];
  if (client.tipoPropiedad && client.tipoPropiedad !== 'General') {
    baseTypes.push(client.tipoPropiedad);
  } else {
    baseTypes.push('Casa', 'Apartamento');
  }

  // Extraer zonas solicitadas
  const zones: string[] = [];
  if (client.zonaDeseada) {
    const rawZones = client.zonaDeseada.split(/[/,;]/).map(z => z.trim()).filter(Boolean);
    if (rawZones.length > 0) {
      zones.push(...rawZones);
    } else {
      zones.push(client.zonaDeseada.trim());
    }
  }

  const criteria: ClientAlertCriteria = {
    propertyTypes: baseTypes,
    zones: zones.length > 0 ? zones : ['Valle Central'],
    minPrice: undefined,
    maxPrice: client.presupuesto && client.presupuesto > 0 ? client.presupuesto : undefined,
    currency: client.moneda || 'USD',
    operation: isRental ? 'ALQUILER' : 'VENTA',
    minBedrooms: client.habitacionesReq || undefined,
    minBathrooms: client.banosReq || undefined,
    minLandAreaM2: client.areaTerrenoMinM2 || undefined,
    minConstructionAreaM2: undefined,
    keywords: '',
  };

  return {
    enabled: client.categoria === 'CLIENTE_COMPRADOR' || client.categoria === 'CLIENTE_BUSCANDO_ALQUILER',
    channels: {
      email: Boolean(client.email),
      whatsapp: Boolean(client.telefono),
      inApp: true,
    },
    emailRecipient: client.email || '',
    whatsappRecipient: client.telefono || '',
    frequency: 'IMMEDIATE',
    minMatchScore: 65,
    criteria,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    totalAlertsSent: client.alertLogs ? client.alertLogs.length : 0,
  };
}

function normalizeSearchText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Evalúa si una propiedad coincide con los criterios de alerta de un cliente y calcula su puntuación
 * Implementa las reglas del CRM:
 * 1. Presupuesto del cliente dentro de un margen de ±5% o ±10% del costo de la propiedad activa en la página.
 * 2. Debe de coincidir el número de habitaciones y baños.
 * 3. Debe de coincidir un 20% más o menos el área de casa que busca.
 * 4. Debe de coincidir en el cantón o zona en la que busca.
 */
export function checkPropertyMatchesAlert(
  property: Property,
  client: ClientRecord
): PropertyMatchEvaluation {
  const config = client.alertConfig || getDefaultAlertConfig(client);
  const criteria = config.criteria;
  const reasons: string[] = [];

  // =========================================================================
  // 0. Operación (Venta / Alquiler) - Modalidad obligatoria
  // =========================================================================
  const propOp = property.operation === 'ALQUILER' ? 'ALQUILER' : 'VENTA';
  let operationPassed = true;
  let opScore = 0;
  if (criteria.operation === 'AMBAS' || criteria.operation === propOp) {
    opScore = 10;
    reasons.push(`Modalidad compatible (${propOp === 'ALQUILER' ? 'Alquiler' : 'Venta'})`);
  } else {
    operationPassed = false;
    return {
      isMatch: false,
      score: 0,
      reasons: [`Modalidad no coincide: el cliente busca ${criteria.operation} y el inmueble es ${propOp}`],
      rules: {
        budget: { passed: false, score: 0, maxScore: 25, label: 'Presupuesto', detail: 'Modalidad incompatible' },
        bedroomsBathrooms: { passed: false, score: 0, maxScore: 25, label: 'Habitaciones y Baños', detail: 'Modalidad incompatible' },
        constructionArea: { passed: false, score: 0, maxScore: 25, label: 'Área de Construcción', detail: 'Modalidad incompatible' },
        zoneCanton: { passed: false, score: 0, maxScore: 25, label: 'Cantón / Zona', detail: 'Modalidad incompatible' },
        operation: { passed: false, score: 0, maxScore: 10, label: 'Operación', detail: `Operación ${criteria.operation} vs ${propOp}` },
      },
    };
  }

  // =========================================================================
  // REGLA 1: Presupuesto (Margen ±5% a ±10% del costo activo)
  // =========================================================================
  const priceUsd = propOp === 'ALQUILER' && property.rentPriceUsd ? property.rentPriceUsd : property.priceUsd;
  const clientBudget = criteria.maxPrice || client.presupuesto || criteria.minPrice;
  let budgetScore = 0;
  let budgetPassed = false;
  let budgetDetail = '';
  let budgetDiffPct: number | undefined;

  if (clientBudget && clientBudget > 0 && priceUsd > 0) {
    budgetDiffPct = Math.abs(clientBudget - priceUsd) / priceUsd;
    const diffPctDisplay = (budgetDiffPct * 100).toFixed(1);

    if (budgetDiffPct <= 0.05) {
      budgetScore = 25;
      budgetPassed = true;
      budgetDetail = `Presupuesto óptimo dentro del ±5% del costo ($${clientBudget.toLocaleString()} vs $${priceUsd.toLocaleString()}, dif: ${diffPctDisplay}%)`;
      reasons.push(`✓ Regla Presupuesto: ${budgetDetail}`);
    } else if (budgetDiffPct <= 0.10) {
      budgetScore = 20;
      budgetPassed = true;
      budgetDetail = `Presupuesto en margen de negociación ±10% del costo ($${clientBudget.toLocaleString()} vs $${priceUsd.toLocaleString()}, dif: ${diffPctDisplay}%)`;
      reasons.push(`✓ Regla Presupuesto: ${budgetDetail}`);
    } else if (clientBudget >= priceUsd && clientBudget <= priceUsd * 1.25) {
      budgetScore = 18;
      budgetPassed = true;
      budgetDetail = `Presupuesto holgado suficiente ($${clientBudget.toLocaleString()} vs $${priceUsd.toLocaleString()}, +${diffPctDisplay}%)`;
      reasons.push(`✓ Regla Presupuesto: ${budgetDetail}`);
    } else {
      budgetScore = 0;
      budgetPassed = false;
      budgetDetail = `Presupuesto fuera del margen del 10% del costo ($${clientBudget.toLocaleString()} vs $${priceUsd.toLocaleString()}, dif: ${diffPctDisplay}%)`;
      reasons.push(`✗ Regla Presupuesto: ${budgetDetail}`);
    }
  } else {
    budgetScore = 18;
    budgetPassed = true;
    budgetDetail = 'Presupuesto abierto / no fijado';
    reasons.push(`ℹ Regla Presupuesto: ${budgetDetail}`);
  }

  // =========================================================================
  // REGLA 2: Coincidencia de Habitaciones y Baños
  // =========================================================================
  const clientBedrooms = client.habitacionesReq || criteria.minBedrooms;
  const clientBathrooms = client.banosReq || criteria.minBathrooms;
  const propBedrooms = typeof property.bedrooms === 'number' ? property.bedrooms : parseInt(String(property.bedrooms || 0), 10);
  const propBathrooms = typeof property.bathrooms === 'number' ? property.bathrooms : parseFloat(String(property.bathrooms || 0));

  let roomsScore = 0;
  let roomsPassed = false;
  let roomsDetail = '';

  const hasBedCriteria = typeof clientBedrooms === 'number' && clientBedrooms > 0;
  const hasBathCriteria = typeof clientBathrooms === 'number' && clientBathrooms > 0;

  if (hasBedCriteria && hasBathCriteria) {
    const bedsMatch = propBedrooms === clientBedrooms;
    const bathsMatch = Math.abs(propBathrooms - clientBathrooms) <= 0.5;

    if (bedsMatch && bathsMatch) {
      roomsScore = 25;
      roomsPassed = true;
      roomsDetail = `Coincide exactamente: ${propBedrooms} habs y ${propBathrooms} baños`;
      reasons.push(`✓ Regla Distribución: ${roomsDetail}`);
    } else if (bedsMatch || bathsMatch) {
      roomsScore = 14;
      roomsPassed = false;
      roomsDetail = bedsMatch
        ? `Coinciden habitaciones (${propBedrooms} habs) pero difieren baños (${propBathrooms} vs ${clientBathrooms} req)`
        : `Coinciden baños (${propBathrooms} baños) pero difieren habitaciones (${propBedrooms} vs ${clientBedrooms} req)`;
      reasons.push(`✗ Regla Distribución: ${roomsDetail}`);
    } else {
      roomsScore = 0;
      roomsPassed = false;
      roomsDetail = `No coinciden habs (${propBedrooms} vs ${clientBedrooms}) ni baños (${propBathrooms} vs ${clientBathrooms})`;
      reasons.push(`✗ Regla Distribución: ${roomsDetail}`);
    }
  } else if (hasBedCriteria) {
    if (propBedrooms === clientBedrooms) {
      roomsScore = 25;
      roomsPassed = true;
      roomsDetail = `Coinciden habitaciones exactamente: ${propBedrooms} habs`;
      reasons.push(`✓ Regla Distribución: ${roomsDetail}`);
    } else {
      roomsScore = 0;
      roomsPassed = false;
      roomsDetail = `Habitaciones no coinciden (${propBedrooms} vs ${clientBedrooms} req)`;
      reasons.push(`✗ Regla Distribución: ${roomsDetail}`);
    }
  } else if (hasBathCriteria) {
    if (Math.abs(propBathrooms - clientBathrooms) <= 0.5) {
      roomsScore = 25;
      roomsPassed = true;
      roomsDetail = `Coinciden baños: ${propBathrooms} baños`;
      reasons.push(`✓ Regla Distribución: ${roomsDetail}`);
    } else {
      roomsScore = 0;
      roomsPassed = false;
      roomsDetail = `Baños no coinciden (${propBathrooms} vs ${clientBathrooms} req)`;
      reasons.push(`✗ Regla Distribución: ${roomsDetail}`);
    }
  } else {
    roomsScore = 20;
    roomsPassed = true;
    roomsDetail = `Distribución abierta (${propBedrooms || '-'} habs, ${propBathrooms || '-'} baños en propiedad)`;
    reasons.push(`ℹ Regla Distribución: ${roomsDetail}`);
  }

  // =========================================================================
  // REGLA 3: Área de casa que busca (Margen ±20%)
  // =========================================================================
  const clientTargetArea =
    criteria.targetConstructionAreaM2 ||
    criteria.minConstructionAreaM2 ||
    client.areaConstruccionReq ||
    criteria.minLandAreaM2 ||
    client.areaTerrenoMinM2;

  const propArea =
    property.constructionM2 ||
    (property.category?.toLowerCase().includes('lote') ? property.lotM2 : property.constructionM2) ||
    0;

  let areaScore = 0;
  let areaPassed = false;
  let areaDetail = '';
  let areaDiffPct: number | undefined;

  if (clientTargetArea && clientTargetArea > 0 && propArea > 0) {
    areaDiffPct = Math.abs(propArea - clientTargetArea) / clientTargetArea;
    const diffDisplay = (areaDiffPct * 100).toFixed(1);

    if (areaDiffPct <= 0.20) {
      areaScore = 25;
      areaPassed = true;
      areaDetail = `Área dentro del margen de ±20%: ${propArea} m² vs ${clientTargetArea} m² buscados (dif: ${diffDisplay}%)`;
      reasons.push(`✓ Regla Área: ${areaDetail}`);
    } else {
      areaScore = 0;
      areaPassed = false;
      areaDetail = `Área fuera del margen de ±20%: ${propArea} m² vs ${clientTargetArea} m² buscados (dif: ${diffDisplay}%)`;
      reasons.push(`✗ Regla Área: ${areaDetail}`);
    }
  } else {
    areaScore = 18;
    areaPassed = true;
    areaDetail = `Área no restringida (${propArea > 0 ? `${propArea} m² disponibles` : 'Sin metraje fijado'})`;
    reasons.push(`ℹ Regla Área: ${areaDetail}`);
  }

  // =========================================================================
  // REGLA 4: Coincidencia en Cantón o Zona en la que busca
  // =========================================================================
  const propZoneNorm = normalizeSearchText(property.zone);
  const propLocNorm = normalizeSearchText(property.location);
  const propCantonNorm = normalizeSearchText(property.canton || '');
  const propProvNorm = normalizeSearchText(property.provincia || '');
  const propAllGeo = `${propZoneNorm} ${propLocNorm} ${propCantonNorm} ${propProvNorm}`;

  const clientZonesList = [
    ...(criteria.zones || []),
    ...(criteria.cantons || []),
    ...(client.zonaDeseada ? client.zonaDeseada.split(/[/,;]/) : []),
    ...(client.cantonDeseado ? [client.cantonDeseado] : []),
  ]
    .map(z => z.trim())
    .filter(Boolean);

  let zoneScore = 0;
  let zonePassed = false;
  let zoneDetail = '';

  if (clientZonesList.length === 0) {
    zoneScore = 18;
    zonePassed = true;
    zoneDetail = 'Ubicación geográfica abierta / cualquier zona';
    reasons.push(`ℹ Regla Ubicación: ${zoneDetail}`);
  } else {
    let matchedName = '';
    let isBroad = false;

    for (const z of clientZonesList) {
      const zNorm = normalizeSearchText(z);
      if (!zNorm) continue;

      if (
        zNorm === 'todas' ||
        zNorm.includes('valle central') ||
        zNorm.includes('costa rica') ||
        zNorm.includes('cualquiera')
      ) {
        isBroad = true;
        matchedName = z;
        break;
      }

      if (
        propAllGeo.includes(zNorm) ||
        (propCantonNorm && zNorm.includes(propCantonNorm)) ||
        (propZoneNorm && zNorm.includes(propZoneNorm))
      ) {
        matchedName = z;
        break;
      }

      // Comparación por cantones clave
      const knownCantons = ['santa ana', 'escazu', 'escazú', 'curridabat', 'rohrmoser', 'sabana', 'alajuela', 'heredia', 'belen', 'belén', 'pinares', 'guachipelin', 'guachipelín', 'pozos', 'lindora'];
      const foundKnown = knownCantons.find(k => zNorm.includes(normalizeSearchText(k)) && propAllGeo.includes(normalizeSearchText(k)));
      if (foundKnown) {
        matchedName = foundKnown;
        break;
      }
    }

    if (matchedName) {
      zoneScore = 25;
      zonePassed = true;
      zoneDetail = isBroad
        ? `Ubicación amplia aceptada (${matchedName})`
        : `Coincide en cantón o zona requerida (${matchedName})`;
      reasons.push(`✓ Regla Ubicación: ${zoneDetail}`);
    } else {
      zoneScore = 0;
      zonePassed = false;
      const sought = clientZonesList.slice(0, 2).join(', ');
      zoneDetail = `No coincide cantón ni zona buscada (Cliente busca: "${sought}" vs Inmueble: "${property.zone || property.canton || property.location}")`;
      reasons.push(`✗ Regla Ubicación: ${zoneDetail}`);
    }
  }

  // =========================================================================
  // Cálculo final de Coincidencia Algorítmica
  // =========================================================================
  const totalScore = Math.min(Math.round(budgetScore + roomsScore + areaScore + zoneScore), 100);
  const minThreshold = config.minMatchScore || 65;

  // Una coincidencia se considera aprobada si el score supera el umbral o pasan las reglas esenciales
  const isMatch = totalScore >= minThreshold && budgetPassed && zonePassed;

  return {
    isMatch,
    score: totalScore,
    reasons,
    rules: {
      budget: {
        passed: budgetPassed,
        score: budgetScore,
        maxScore: 25,
        label: 'Presupuesto (±5% a ±10%)',
        detail: budgetDetail,
        percentageDiff: budgetDiffPct !== undefined ? Math.round(budgetDiffPct * 100) : undefined,
      },
      bedroomsBathrooms: {
        passed: roomsPassed,
        score: roomsScore,
        maxScore: 25,
        label: 'Habitaciones y Baños',
        detail: roomsDetail,
      },
      constructionArea: {
        passed: areaPassed,
        score: areaScore,
        maxScore: 25,
        label: 'Área de Casa (±20%)',
        detail: areaDetail,
        percentageDiff: areaDiffPct !== undefined ? Math.round(areaDiffPct * 100) : undefined,
      },
      zoneCanton: {
        passed: zonePassed,
        score: zoneScore,
        maxScore: 25,
        label: 'Cantón / Zona',
        detail: zoneDetail,
      },
      operation: {
        passed: operationPassed,
        score: opScore,
        maxScore: 10,
        label: 'Modalidad',
        detail: `${propOp === 'ALQUILER' ? 'Alquiler' : 'Venta'} compatible`,
      },
    },
  };
}

/**
 * Genera el cuerpo de correo electrónico HTML y Texto con branding institucional
 */
export function generateAlertEmailContent(
  property: Property,
  client: ClientRecord,
  agencySettings?: AgencySettings
): { subject: string; htmlBody: string; textBody: string; mailtoUrl: string } {
  const settings = agencySettings || getAgencySettings();
  const agencyName = settings.agencyName || 'Inmobiliaria Premier';
  const logo = settings.logoUrl || '';
  const isRental = property.operation === 'ALQUILER';
  const formattedPrice = isRental
    ? `$${(property.rentPriceUsd || property.priceUsd || 0).toLocaleString()} / mes`
    : `$${(property.priceUsd || 0).toLocaleString()}`;

  const primaryAgent = settings.agents?.[0] || {
    name: 'Director Inmobiliario',
    phoneWhatsapp: '50670255586',
    email: settings.contactEmail || 'contacto@inmobiliaria.cr',
  };

  const subject = `🏠 Nueva Propiedad en Catálogo: ${property.title || 'Inmueble Destacado'} (${property.ref || 'REF'}) - ${agencyName}`;

  const featuresList = Array.isArray(property.features) ? property.features : [];
  const featuresSectionText = featuresList.length > 0
    ? `\nCARACTERÍSTICAS DESTACADAS:\n${featuresList.slice(0, 5).map(f => `• ${f}`).join('\n')}\n`
    : '';

  const textBody = `Estimado/a ${client.nombre || 'Cliente'},

Hemos incorporado una nueva propiedad a nuestro catálogo que coincide de forma prioritaria con los criterios de búsqueda que nos indicó para ${client.zonaDeseada || property.zone || 'Costa Rica'}.

DATOS DEL INMUEBLE:
- Referencia: ${property.ref || 'N/D'}
- Título: ${property.title || 'Propiedad en Catálogo'}
- Ubicación: ${property.location || 'Costa Rica'} (${property.zone || ''})
- Precio: ${formattedPrice}
${property.bedrooms ? `- Habitaciones: ${property.bedrooms}` : ''}
${property.bathrooms ? `- Baños: ${property.bathrooms}` : ''}
${property.constructionM2 ? `- Construcción: ${property.constructionM2} m²` : ''}
${property.lotM2 ? `- Terreno: ${property.lotM2} m²` : ''}

DESCRIPCIÓN:
${property.description || 'Consulte para obtener la memoria descriptiva y avalúo técnico.'}
${featuresSectionText}
Para coordinar una visita técnica o recibir el expediente catastral y legal completo de este inmueble, puede contactarnos directamente:
Asesor Responsable: ${client.asesorResponsable || primaryAgent.name}
Teléfono / WhatsApp: +${primaryAgent.phoneWhatsapp || '50670255586'}
Email: ${primaryAgent.email || settings.contactEmail || 'contacto@inmobiliaria.cr'}

Atentamente,
${agencyName}
${settings.subtitle || 'Bienes Raíces & Asesoría Integral en Costa Rica'}`;

  const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
    
    <!-- Header -->
    <div style="background: #0f172a; padding: 28px 32px; text-align: center; border-bottom: 3px solid #D4AF37;">
      ${logo ? `<img src="${logo}" alt="${agencyName}" style="max-height: 48px; margin-bottom: 8px;" />` : ''}
      <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em;">${agencyName}</h1>
      <p style="color: #94a3b8; margin: 4px 0 0 0; font-size: 13px;">Alerta Automática de Inmuebles Destacados</p>
    </div>

    <!-- Hero Image & Badge -->
    <div style="position: relative; background: #1e293b;">
      <img src="${property.imageUrl}" alt="${property.title}" style="width: 100%; height: 260px; object-fit: cover; display: block;" />
      <div style="background: rgba(15, 23, 42, 0.85); padding: 12px 24px; color: #ffffff; display: flex; justify-content: space-between; align-items: center;">
        <span style="background: #D4AF37; color: #0f172a; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 6px; text-transform: uppercase;">
          ${property.category} • ${property.ref}
        </span>
        <span style="font-size: 18px; font-weight: 700; color: #f8fafc;">
          ${formattedPrice}
        </span>
      </div>
    </div>

    <!-- Body Content -->
    <div style="padding: 32px;">
      <p style="font-size: 15px; margin: 0 0 16px 0; color: #334155;">
        Estimado/a <strong>${client.nombre}</strong>,
      </p>
      
      <p style="font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 20px 0;">
        Hemos ingresado una nueva propiedad a nuestro catálogo que cumple de manera óptima con los parámetros de búsqueda que usted nos solicitó en <strong>${client.zonaDeseada || property.zone || 'Costa Rica'}</strong>.
      </p>

      <!-- Property Details Box -->
      <div style="background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <h2 style="font-size: 18px; margin: 0 0 8px 0; color: #0f172a; font-weight: 700;">
          ${property.title}
        </h2>
        <p style="color: #64748b; font-size: 13px; margin: 0 0 16px 0;">
          📍 ${property.location} ${property.zone ? `• ${property.zone}` : ''}
        </p>

        <!-- Quick Specs -->
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            ${property.bedrooms ? `<td style="padding: 6px 0; color: #475569;">🛏️ <strong>${property.bedrooms}</strong> Habitaciones</td>` : ''}
            ${property.bathrooms ? `<td style="padding: 6px 0; color: #475569;">🚿 <strong>${property.bathrooms}</strong> Baños</td>` : ''}
          </tr>
          <tr>
            ${property.constructionM2 ? `<td style="padding: 6px 0; color: #475569;">📐 <strong>${property.constructionM2} m²</strong> Construcción</td>` : ''}
            ${property.lotM2 ? `<td style="padding: 6px 0; color: #475569;">🌳 <strong>${property.lotM2} m²</strong> Terreno</td>` : ''}
          </tr>
        </table>
      </div>

      <!-- Description snippet -->
      <p style="font-size: 13px; line-height: 1.6; color: #475569; margin: 0 0 24px 0;">
        ${property.description}
      </p>

      <!-- Call to Action -->
      <div style="text-align: center; margin: 28px 0;">
        <a href="https://wa.me/${primaryAgent.phoneWhatsapp || '50670255586'}?text=${encodeURIComponent(`Hola, recibí la alerta de la propiedad ${property.ref} - ${property.title}. Quisiera coordinar una visita técnica.`)}" 
           style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: 600; font-size: 14px; box-shadow: 0 2px 4px rgba(5, 150, 105, 0.2);">
          📱 Coordinar Visita por WhatsApp
        </a>
      </div>

      <!-- Advisor Card -->
      <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; display: flex; align-items: center; justify-content: space-between;">
        <div>
          <p style="font-size: 12px; color: #64748b; margin: 0 0 4px 0; text-transform: uppercase; font-weight: 600;">Asesor a Cargo</p>
          <p style="font-size: 14px; font-weight: 700; color: #0f172a; margin: 0;">${client.asesorResponsable || primaryAgent.name}</p>
          <p style="font-size: 12px; color: #64748b; margin: 2px 0 0 0;">Tel: +${primaryAgent.phoneWhatsapp || '506 7025-5586'} • ${primaryAgent.email || 'contacto@inmobiliaria.cr'}</p>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div style="background: #f1f5f9; padding: 16px 32px; text-align: center; border-top: 1px solid #e2e8f0;">
      <p style="font-size: 11px; color: #94a3b8; margin: 0;">
        Recibe este aviso porque su asesor ha configurado una alerta personalizada en el sistema CRM de ${agencyName}.
      </p>
    </div>

  </div>
</body>
</html>
`;

  const mailtoUrl = `mailto:${encodeURIComponent(client.email || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(textBody)}`;

  return { subject, htmlBody, textBody, mailtoUrl };
}

/**
 * Genera el mensaje de WhatsApp estructurado para alerta automática
 */
export function generateAlertWhatsAppMessage(
  property: Property,
  client: ClientRecord,
  agencySettings?: AgencySettings
): string {
  const settings = agencySettings || getAgencySettings();
  const agencyName = settings.agencyName || 'Inmobiliaria Premier';
  const isRental = property.operation === 'ALQUILER';
  const formattedPrice = isRental
    ? `$${(property.rentPriceUsd || property.priceUsd).toLocaleString()} / mes`
    : `$${property.priceUsd.toLocaleString()}`;

  const propDesc = property.description || '';
  const descSnippet = propDesc.length > 0
    ? `\n📋 *Resumen Técnico:*\n${propDesc.slice(0, 180)}${propDesc.length > 180 ? '...' : ''}\n`
    : '';

  return `🔔 *NUEVA PROPIEDAD DISPONIBLE - ${agencyName.toUpperCase()}*

Estimado/a *${client.nombre || 'Cliente'}*, tenemos el agrado de informarle sobre el nuevo ingreso a nuestro catálogo que coincide de forma destacada con su búsqueda en *${client.zonaDeseada || property.zone || 'Costa Rica'}*:

🏡 *${property.title || 'Inmueble Destacado'}*
🔖 *Código:* ${property.ref || 'N/D'}
📍 *Ubicación:* ${property.location || 'Costa Rica'} (${property.zone || ''})
💰 *Precio:* ${formattedPrice}
${property.bedrooms ? `🛏️ *Habitaciones:* ${property.bedrooms}` : ''}
${property.bathrooms ? `🚿 *Baños:* ${property.bathrooms}` : ''}
${property.lotM2 ? `🌳 *Terreno:* ${property.lotM2} m²` : ''}
${property.constructionM2 ? `📐 *Construcción:* ${property.constructionM2} m²` : ''}
${descSnippet}
¿Le gustaría que le compartamos el expediente digital con planos visados y fotos de alta resolución, o coordinar una visita técnica?

Quedamos a su completa disposición.
*${client.asesorResponsable || 'Dirección de Asesoría Inmobiliaria'}*`;
}

/**
 * Almacenamiento local de alertas globales disparadas
 */
export function getGlobalDispatchedAlerts(): ClientAlertHistoryLog[] {
  try {
    const raw = localStorage.getItem(GLOBAL_ALERTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn('Error leyendo alertas globales:', e);
  }
  return [];
}

export function saveGlobalDispatchedAlert(log: ClientAlertHistoryLog): void {
  try {
    const current = getGlobalDispatchedAlerts();
    const updated = [log, ...current.filter(l => l.id !== log.id)].slice(0, 300);
    localStorage.setItem(GLOBAL_ALERTS_STORAGE_KEY, JSON.stringify(updated));

    // Notificar a observadores locales
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('bbr_automated_alerts_updated', { detail: log }));
    }
  } catch (e) {
    console.warn('Error guardando alerta global:', e);
  }
}

export function clearAllGlobalDispatchedAlerts(): void {
  try {
    localStorage.removeItem(GLOBAL_ALERTS_STORAGE_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('bbr_automated_alerts_updated', { detail: null }));
    }
  } catch (e) {
    console.warn('Error limpiando alertas globales:', e);
  }
}

/**
  * Borrado en cascada del historial de alertas automáticas asociadas a un cliente
  */
export function deleteCascadeAlertsForClient(
  clientId: string,
  clientInfo?: { nombre?: string; telefono?: string; email?: string }
): void {
  try {
    const raw = localStorage.getItem(GLOBAL_ALERTS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;

    const cleanClientPhone = clientInfo?.telefono ? clientInfo.telefono.replace(/[^\d]/g, '') : '';
    const cleanClientName = clientInfo?.nombre ? clientInfo.nombre.trim().toLowerCase() : '';

    const filtered = parsed.filter((log: ClientAlertHistoryLog) => {
      if (log.clientId === clientId) return false;
      if (cleanClientName && log.clientNombre && log.clientNombre.trim().toLowerCase() === cleanClientName) return false;
      const logPhone = log.clientTelefono ? log.clientTelefono.replace(/[^\d]/g, '') : '';
      if (cleanClientPhone && logPhone && (logPhone === cleanClientPhone || logPhone.endsWith(cleanClientPhone))) return false;
      if (clientInfo?.email && log.clientEmail && log.clientEmail.trim().toLowerCase() === clientInfo.email.trim().toLowerCase()) return false;
      return true;
    });

    localStorage.setItem(GLOBAL_ALERTS_STORAGE_KEY, JSON.stringify(filtered));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('bbr_automated_alerts_updated', { detail: null }));
    }
  } catch (e) {
    console.warn('Error in deleteCascadeAlertsForClient:', e);
  }
}

/**
 * Procesa alertas automáticas para todos los clientes cuando se agrega o actualiza un nuevo inmueble al catálogo
 */
export async function processAutomatedAlertsForNewProperty(
  newProperty: Property,
  clients?: ClientRecord[],
  agencySettings?: AgencySettings
): Promise<AutomatedAlertDispatchResult> {
  const allClients = clients && clients.length > 0 ? clients : getLocalClients();
  const settings = agencySettings || getAgencySettings();
  const dispatchedAlerts: ClientAlertHistoryLog[] = [];
  const matchedClientsList: AutomatedAlertDispatchResult['matchedClients'] = [];

  for (const client of allClients) {
    // Verificar si el cliente tiene alertas activadas (o es un comprador activo con requerimientos)
    const config = client.alertConfig || getDefaultAlertConfig(client);
    if (!config.enabled) continue;

    // Ejecutar motor de coincidencia
    const match = checkPropertyMatchesAlert(newProperty, client);
    if (!match.isMatch) continue;

    const timestamp = new Date().toISOString();
    const clientLogs: ClientAlertHistoryLog[] = [];
    const safePropImg =
      typeof newProperty.imageUrl === 'string' && !newProperty.imageUrl.startsWith('data:image/')
        ? newProperty.imageUrl
        : '';

    // Generar alerta por Email si está activado el canal
    if (config.channels.email && (config.emailRecipient || client.email)) {
      const emailContent = generateAlertEmailContent(newProperty, client, settings);
      const emailLog: ClientAlertHistoryLog = {
        id: `alt-eml-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        clientId: client.id,
        clientNombre: client.nombre,
        clientEmail: config.emailRecipient || client.email,
        clientTelefono: config.whatsappRecipient || client.telefono,
        propertyId: newProperty.id,
        propertyRef: newProperty.ref,
        propertyTitle: newProperty.title,
        propertyPrice: newProperty.operation === 'ALQUILER' ? (newProperty.rentPriceUsd || newProperty.priceUsd) : newProperty.priceUsd,
        propertyLocation: newProperty.location,
        propertyImage: safePropImg,
        propertyOperation: newProperty.operation === 'ALQUILER' ? 'ALQUILER' : 'VENTA',
        channel: 'EMAIL',
        status: 'ENVIADO',
        matchScore: match.score,
        matchReasons: match.reasons,
        recipient: config.emailRecipient || client.email || '',
        timestamp,
        emailSubject: emailContent.subject,
        emailPreview: emailContent.textBody.slice(0, 200),
      };
      clientLogs.push(emailLog);
      dispatchedAlerts.push(emailLog);
      saveGlobalDispatchedAlert(emailLog);
    }

    // Generar alerta por WhatsApp si está activado el canal
    if (config.channels.whatsapp && (config.whatsappRecipient || client.telefono)) {
      const waText = generateAlertWhatsAppMessage(newProperty, client, settings);
      const waLog: ClientAlertHistoryLog = {
        id: `alt-wa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        clientId: client.id,
        clientNombre: client.nombre,
        clientEmail: config.emailRecipient || client.email,
        clientTelefono: config.whatsappRecipient || client.telefono,
        propertyId: newProperty.id,
        propertyRef: newProperty.ref,
        propertyTitle: newProperty.title,
        propertyPrice: newProperty.operation === 'ALQUILER' ? (newProperty.rentPriceUsd || newProperty.priceUsd) : newProperty.priceUsd,
        propertyLocation: newProperty.location,
        propertyImage: safePropImg,
        propertyOperation: newProperty.operation === 'ALQUILER' ? 'ALQUILER' : 'VENTA',
        channel: 'WHATSAPP',
        status: 'ENVIADO',
        matchScore: match.score,
        matchReasons: match.reasons,
        recipient: config.whatsappRecipient || client.telefono || '',
        timestamp,
        whatsappMessage: waText.slice(0, 280),
      };
      clientLogs.push(waLog);
      dispatchedAlerts.push(waLog);
      saveGlobalDispatchedAlert(waLog);
    }

    // Registrar en el cliente deduplicando y limitando a 10 entradas para evitar inflar cached_clients.json
    const existingLogs = (client.alertLogs || []).filter(
      (l) => l.propertyId !== newProperty.id && l.propertyRef !== newProperty.ref
    );
    const updatedLogs = [...clientLogs, ...existingLogs].slice(0, 10);

    const updatedConfig: ClientAlertConfig = {
      ...config,
      lastAlertSentAt: timestamp,
      totalAlertsSent: (config.totalAlertsSent || 0) + clientLogs.length,
      updatedAt: timestamp,
    };

    // Actualizar cliente de forma asíncrona pero sin bloquear
    updateClientRecord(client.id, {
      alertConfig: updatedConfig,
      alertLogs: updatedLogs,
      ultimoContacto: timestamp,
      ultimoInmuebleEnviado: newProperty.title,
    }).catch(err => {
      console.warn('Error al actualizar registro de cliente con alertas:', err);
    });

    matchedClientsList.push({
      client,
      score: match.score,
      reasons: match.reasons,
      logs: clientLogs,
    });
  }

  // Notificar al usuario con evento global en el CRM
  if (typeof window !== 'undefined' && dispatchedAlerts.length > 0) {
    window.dispatchEvent(
      new CustomEvent('bbr_new_property_alerts_dispatched', {
        detail: {
          property: newProperty,
          matchedClientsCount: matchedClientsList.length,
          totalAlertsDispatched: dispatchedAlerts.length,
        },
      })
    );
  }

  return {
    propertyId: newProperty.id,
    propertyTitle: newProperty.title,
    matchedClientsCount: matchedClientsList.length,
    dispatchedAlerts,
    matchedClients: matchedClientsList,
  };
}
