import { Property, ClientRecord, PropertyDispatchLog } from '../types';
import { ThirdPartyBrokerDemand } from './thirdPartyBrokerDemandsService';
import { resolvePropertyCommercialModality, doesPropertyAcceptFinancing } from '../utils/costaRicaClosingCosts';

export interface ClientMatchResult {
  client: ClientRecord;
  score: number;
  reasons: string[];
  isHighMatch: boolean;
  matchGrade: 'EXCELENTE' | 'ALTA' | 'MODERADA';
  alreadyDispatched?: PropertyDispatchLog;
  targetPriceUsd: number;
  tipoContacto: 'CLIENTE_FINAL';
  whatsappMessage: string;
}

export interface BrokerMatchResult {
  demandId: string;
  brokerNombre: string;
  brokerEmpresa: string;
  brokerTelefono: string;
  brokerEmail?: string;
  score: number;
  reasons: string[];
  isHighMatch: boolean;
  matchGrade: 'EXCELENTE' | 'ALTA' | 'MODERADA';
  alreadyDispatched?: PropertyDispatchLog;
  presupuestoMaximoUsd: number;
  operacion: 'VENTA' | 'ALQUILER';
  comisionPactadaPct: number;
  nuestraComisionPct: number;
  detallesRequerimiento: string;
  tipoContacto: 'CORREDOR_COLEGA';
  whatsappMessage: string;
}

export interface InversePropertyMatchResult {
  property: Property;
  score: number;
  reasons: string[];
  isHighMatch: boolean;
  matchGrade: 'EXCELENTE' | 'ALTA' | 'MODERADA';
  priceDifferencePct: number;
  withinBudget: boolean;
  whatsappMessage: string;
}

/**
 * Normaliza textos para comparaciones semánticas libres de tildes y mayúsculas.
 */
function normalizeText(text?: string | null): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * 1. Calcula coincidencia entre una propiedad y un CLIENTE FINAL (Comprador / Inquilino)
 */
export function calculatePropertyToClientMatch(
  property: Property,
  client: ClientRecord
): { score: number; reasons: string[]; isHighMatch: boolean; matchGrade: 'EXCELENTE' | 'ALTA' | 'MODERADA' } {
  let score = 0;
  const reasons: string[] = [];

  const propertyCat = normalizeText(property.category);
  const clientType = normalizeText(client.tipoPropiedad || 'General');

  // A. Tipología de Inmueble (Hasta 35 pts)
  if (!client.tipoPropiedad || clientType === 'general' || propertyCat.includes(clientType) || clientType.includes(propertyCat)) {
    score += 35;
    reasons.push(`Tipo compatible (${property.category})`);
  } else if (
    (clientType.includes('casa') && (propertyCat.includes('lujo') || propertyCat.includes('villa'))) ||
    (clientType.includes('apartamento') && propertyCat.includes('condominio'))
  ) {
    score += 30;
    reasons.push('Tipología residencial afín');
  }

  // B. Zona Geográfica / Cantón (Hasta 35 pts)
  if (client.zonaDeseada) {
    const desiredZone = normalizeText(client.zonaDeseada);
    const propZone = normalizeText(property.zone);
    const propLoc = normalizeText(property.location);

    if (
      propZone.includes(desiredZone) ||
      propLoc.includes(desiredZone) ||
      desiredZone.includes(propZone) ||
      desiredZone.includes('todas') ||
      desiredZone.includes('valle central')
    ) {
      score += 35;
      reasons.push(`Ubicación coincidente: ${client.zonaDeseada}`);
    } else {
      const cantones = ['santa ana', 'escazu', 'rohrmoser', 'alajuela', 'heredia', 'curridabat', 'belen', 'moravia', 'tibas'];
      const matched = cantones.find((ct) => desiredZone.includes(ct) && (propZone.includes(ct) || propLoc.includes(ct)));
      if (matched) {
        score += 25;
        reasons.push(`Ubicación afín en ${matched.toUpperCase()}`);
      }
    }
  } else {
    score += 15;
    reasons.push('Zona abierta / Sin restricción');
  }

  // C. Capacidad Financiera / Presupuesto (Hasta 25 pts)
  const isRent = client.categoria === 'CLIENTE_BUSCANDO_ALQUILER' || property.operation === 'ALQUILER';
  const priceToCheck = isRent && property.rentPriceUsd ? property.rentPriceUsd : property.priceUsd;

  if (client.presupuesto && client.presupuesto > 0 && priceToCheck > 0) {
    if (client.presupuesto >= priceToCheck) {
      score += 25;
      reasons.push(`Presupuesto suficiente ($${client.presupuesto.toLocaleString()} vs $${priceToCheck.toLocaleString()})`);
    } else if (client.presupuesto >= priceToCheck * 0.85) {
      score += 18;
      reasons.push(`En margen de negociación (a solo ${Math.round(((priceToCheck - client.presupuesto) / priceToCheck) * 100)}% de distancia)`);
    } else if (client.presupuesto >= priceToCheck * 0.75) {
      score += 10;
      reasons.push('Requiere ajuste presupuestario (-25%)');
    }
  } else {
    score += 10;
    reasons.push('Presupuesto flexible');
  }

  // D. Distribución: Habitaciones y Baños (Hasta 10 pts)
  if (client.habitacionesReq && typeof property.bedrooms === 'number') {
    if (property.bedrooms >= client.habitacionesReq) {
      score += 10;
      reasons.push(`Cumple ${client.habitacionesReq}+ habitaciones`);
    }
  }

  // E. Compatibilidad de Financiamiento vs Solo Fondos Propios (Contado)
  const propModality = resolvePropertyCommercialModality(property);
  const propAcceptsFinancing = doesPropertyAcceptFinancing(property);
  const rawPaymentMethod = normalizeText(
    [client.formaPago, client.whatsappExtraction?.detallesClave?.formaPagoOFinanciamiento].filter(Boolean).join(' ')
  );
  const clientMentionsCash =
    rawPaymentMethod.includes('contado') ||
    rawPaymentMethod.includes('fondos propios') ||
    rawPaymentMethod.includes('efectivo') ||
    rawPaymentMethod.includes('cash');
  const clientNeedsBankLoan =
    !clientMentionsCash &&
    (rawPaymentMethod.includes('financiamiento') ||
      rawPaymentMethod.includes('credito') ||
      rawPaymentMethod.includes('hipoteca') ||
      rawPaymentMethod.includes('banco'));

  if (!propAcceptsFinancing && propModality !== 'ALQUILER') {
    if (clientNeedsBankLoan) {
      score = Math.min(score, 25);
      reasons.unshift('⚠️ Propiedad solo de contado (Fondos Propios) — no aplica crédito bancario');
    } else if (clientMentionsCash) {
      score += 10;
      reasons.push('✓ Compatible con compra de contado (Fondos Propios)');
    }
  }

  const finalScore = Math.min(score, 100);
  const grade: 'EXCELENTE' | 'ALTA' | 'MODERADA' =
    finalScore >= 85 ? 'EXCELENTE' : finalScore >= 65 ? 'ALTA' : 'MODERADA';

  return {
    score: finalScore,
    reasons,
    isHighMatch: finalScore >= 65,
    matchGrade: grade,
  };
}

/**
 * 2. Calcula coincidencia entre una propiedad y un CORREDOR / COLEGA (Demanda B2B)
 */
export function calculatePropertyToBrokerMatch(
  property: Property,
  demand: {
    tipoPropiedad?: string;
    zonaDeseada?: string;
    presupuestoMaximoUsd?: number;
    operacion?: 'VENTA' | 'ALQUILER';
    detallesTecnicos?: string;
  }
): { score: number; reasons: string[]; isHighMatch: boolean; matchGrade: 'EXCELENTE' | 'ALTA' | 'MODERADA' } {
  let score = 0;
  const reasons: string[] = [];

  const propertyCat = normalizeText(property.category);
  const demandType = normalizeText(demand.tipoPropiedad || 'General');

  // A. Tipología solicitada por el colega (Hasta 35 pts)
  if (!demand.tipoPropiedad || demandType === 'general' || propertyCat.includes(demandType) || demandType.includes(propertyCat)) {
    score += 35;
    reasons.push(`Tipo solicitado por colega (${property.category})`);
  } else if (
    (demandType.includes('casa') && (propertyCat.includes('lujo') || propertyCat.includes('villa'))) ||
    (demandType.includes('apartamento') && propertyCat.includes('condominio'))
  ) {
    score += 30;
    reasons.push('Tipología residencial compatible con la demanda');
  }

  // B. Zona de Interés del Colega (Hasta 35 pts)
  if (demand.zonaDeseada) {
    const desiredZone = normalizeText(demand.zonaDeseada);
    const propZone = normalizeText(property.zone);
    const propLoc = normalizeText(property.location);

    if (
      propZone.includes(desiredZone) ||
      propLoc.includes(desiredZone) ||
      desiredZone.includes(propZone) ||
      desiredZone.includes('todas') ||
      desiredZone.includes('valle central')
    ) {
      score += 35;
      reasons.push(`Zona solicitada por colega: ${demand.zonaDeseada}`);
    } else {
      const cantones = ['santa ana', 'escazu', 'rohrmoser', 'alajuela', 'heredia', 'curridabat', 'belen'];
      const matched = cantones.find((ct) => desiredZone.includes(ct) && (propZone.includes(ct) || propLoc.includes(ct)));
      if (matched) {
        score += 25;
        reasons.push(`Zona en cantón afín: ${matched.toUpperCase()}`);
      }
    }
  } else {
    score += 15;
    reasons.push('Colega con zona abierta');
  }

  // C. Presupuesto Máximo del Cliente del Colega (Hasta 25 pts)
  const isRent = demand.operacion === 'ALQUILER' || property.operation === 'ALQUILER';
  const priceToCheck = isRent && property.rentPriceUsd ? property.rentPriceUsd : property.priceUsd;

  if (demand.presupuestoMaximoUsd && demand.presupuestoMaximoUsd > 0 && priceToCheck > 0) {
    if (demand.presupuestoMaximoUsd >= priceToCheck) {
      score += 25;
      reasons.push(`Dentro de presupuesto del colega ($${demand.presupuestoMaximoUsd.toLocaleString()} vs $${priceToCheck.toLocaleString()})`);
    } else if (demand.presupuestoMaximoUsd >= priceToCheck * 0.88) {
      score += 18;
      reasons.push('Margen viable para oferta de colega (-12%)');
    }
  } else {
    score += 10;
  }

  // D. Modalidad Venta / Alquiler (Hasta 10 pts)
  if (demand.operacion) {
    const propOp = property.operation || 'VENTA';
    if (demand.operacion === propOp) {
      score += 10;
      reasons.push(`Modalidad coincidente: ${propOp}`);
    }
  }

  const finalScore = Math.min(score, 100);
  const grade: 'EXCELENTE' | 'ALTA' | 'MODERADA' =
    finalScore >= 85 ? 'EXCELENTE' : finalScore >= 65 ? 'ALTA' : 'MODERADA';

  return {
    score: finalScore,
    reasons,
    isHighMatch: finalScore >= 65,
    matchGrade: grade,
  };
}

/**
 * 3. MATCHING INVERSO: Dado un CLIENTE, encuentra y clasifica todas las PROPIEDADES del catálogo
 */
export function findMatchingPropertiesForClient(
  client: ClientRecord,
  propertiesList: Property[]
): InversePropertyMatchResult[] {
  if (!Array.isArray(propertiesList) || propertiesList.length === 0) return [];

  const results: InversePropertyMatchResult[] = propertiesList.map((property) => {
    const { score, reasons, isHighMatch, matchGrade } = calculatePropertyToClientMatch(property, client);

    const isRent = client.categoria === 'CLIENTE_BUSCANDO_ALQUILER' || property.operation === 'ALQUILER';
    const priceToCheck = isRent && property.rentPriceUsd ? property.rentPriceUsd : property.priceUsd;
    const clientBudget = client.presupuesto || 0;

    let diffPct = 0;
    if (clientBudget > 0 && priceToCheck > 0) {
      diffPct = Math.round(((priceToCheck - clientBudget) / clientBudget) * 100);
    }

    const withinBudget = clientBudget === 0 || clientBudget >= priceToCheck;

    const whatsappMessage = generateClientPropertyPitch({
      client,
      property,
      score,
      reasons,
    });

    return {
      property,
      score,
      reasons,
      isHighMatch,
      matchGrade,
      priceDifferencePct: diffPct,
      withinBudget,
      whatsappMessage,
    };
  });

  // Ordenar por score descendente
  return results.sort((a, b) => b.score - a.score);
}

/**
 * Genera el texto persuasivo de WhatsApp para enviar a un CLIENTE FINAL
 */
export function generateClientPropertyPitch(params: {
  client: ClientRecord;
  property: Property;
  score: number;
  reasons: string[];
}): string {
  const { client, property, score } = params;
  const firstName = (client.nombre || 'Estimado/a').split(' ')[0];
  const priceFormatted = property.priceUsd ? `$${property.priceUsd.toLocaleString()}` : 'A consultar';

  return (
    `Hola ${firstName}, un gusto saludarte. 👋\n\n` +
    `Revisando los requerimientos de tu búsqueda en nuestro sistema (${client.tipoPropiedad || 'Propiedad'} en ${client.zonaDeseada || 'la zona'}), ` +
    `acabamos de identificar esta opción que coincide al *${score}%* con lo que buscas:\n\n` +
    `🏠 *${property.title}*\n` +
    `📍 Ubicación: ${property.location} (${property.zone})\n` +
    `💰 Precio: *${priceFormatted} USD*\n` +
    `🛏️ Habitaciones: ${property.bedrooms || '-'} | 🚿 Baños: ${property.bathrooms || '-'} | 📐 Construcción: ${property.constructionM2 || '-'} m²\n` +
    `🏷️ Referencia: *${property.ref}*\n\n` +
    `¿Te gustaría que coordinemos una visita para conocerla o te comparto el dossier fotográfico completo?`
  );
}

/**
 * Genera el texto B2B para enviar a un CORREDOR / COLEGA (Corretaje Compartido)
 */
export function generateBrokerSharedPitch(params: {
  brokerNombre: string;
  brokerEmpresa?: string;
  property: Property;
  score: number;
  comisionPactadaPct?: number;
}): string {
  const { brokerNombre, brokerEmpresa, property, score, comisionPactadaPct = 50 } = params;
  const priceFormatted = property.priceUsd ? `$${property.priceUsd.toLocaleString()}` : 'A consultar';

  return (
    `Estimado/a colega ${brokerNombre}${brokerEmpresa ? ` (${brokerEmpresa})` : ''}, un gusto saludarle. 🤝\n\n` +
    `En atención al requerimiento de búsqueda que tiene registrado en nuestro sistema, le comparto esta opción en cartera que hace match al *${score}%* con la demanda de su cliente:\n\n` +
    `🏛️ *${property.title}*\n` +
    `📍 Zona: ${property.location} (${property.zone})\n` +
    `💵 Precio de Lista: *${priceFormatted} USD*\n` +
    `📐 Área: ${property.constructionM2 || '-'} m² const. / ${property.lotM2 || '-'} m² lote\n` +
    `🔖 Ref: *${property.ref}*\n\n` +
    `🤝 *Esquema de Corretaje Compartido:* Apertura formal al *${comisionPactadaPct}% / ${100 - comisionPactadaPct}%* para su agencia.\n\n` +
    `¿Le parece si coordinamos una llamada o visita conjunta para su cliente? Quedo atento a su confirmación.`
  );
}
