import {
  ClientRecord,
  Property,
  ClientNote,
  ClientActivity,
  ClientNextStepRecommendation,
  ClientPropertyShareRecord,
  SequencedBrokerLink,
  SalesFunnelStage,
  CaptationFunnelStage,
  ColegajeFunnelStage,
} from '../types';

export const DEFAULT_EXCHANGE_RATE = 455;

export interface ColegajeCommissionBreakdown {
  propertyPriceUsd: number;
  propertyPriceCrc: number;
  isRental: boolean;
  totalCommissionPct: number; // ej. 5% para venta, o 100% (1 mes) para alquiler
  totalCommissionUsd: number;
  totalCommissionCrc: number;
  brokerSplitPct: number; // Porcentaje del colega (ej. 50%)
  agencySplitPct: number; // Porcentaje de nuestra agencia (ej. 50%)
  brokerCommissionUsd: number;
  brokerCommissionCrc: number;
  agencyCommissionUsd: number;
  agencyCommissionCrc: number;
}

/**
 * Calcula con precisión matemática las comisiones correspondientes a cada asesor en colegaje,
 * tanto en dólares (USD) como en colones (CRC).
 */
export function calculateColegajeCommissions(
  propertyPriceUsd: number,
  operation: 'VENTA' | 'ALQUILER' | string = 'VENTA',
  totalCommissionPct?: number,
  brokerSplitPct: number = 50,
  exchangeRate: number = DEFAULT_EXCHANGE_RATE
): ColegajeCommissionBreakdown {
  const isRental = operation === 'ALQUILER';
  const effectivePriceUsd = Math.max(0, propertyPriceUsd || 0);
  const effectivePriceCrc = Math.round(effectivePriceUsd * exchangeRate);

  // En venta la comisión habitual es 5%; en alquiler es 1 mes de renta (100% de la cuota mensual)
  const defaultTotalPct = isRental ? 100 : 5;
  const effectiveTotalPct = totalCommissionPct !== undefined && totalCommissionPct > 0 ? totalCommissionPct : defaultTotalPct;

  let totalCommissionUsd = 0;
  if (isRental) {
    totalCommissionUsd = Math.round(effectivePriceUsd * (effectiveTotalPct / 100));
  } else {
    totalCommissionUsd = Math.round(effectivePriceUsd * (effectiveTotalPct / 100));
  }
  const totalCommissionCrc = Math.round(totalCommissionUsd * exchangeRate);

  const cleanBrokerSplit = Math.max(0, Math.min(100, brokerSplitPct || 50));
  const cleanAgencySplit = 100 - cleanBrokerSplit;

  const brokerCommissionUsd = Math.round(totalCommissionUsd * (cleanBrokerSplit / 100));
  const brokerCommissionCrc = Math.round(brokerCommissionUsd * exchangeRate);

  const agencyCommissionUsd = totalCommissionUsd - brokerCommissionUsd;
  const agencyCommissionCrc = Math.round(agencyCommissionUsd * exchangeRate);

  return {
    propertyPriceUsd: effectivePriceUsd,
    propertyPriceCrc: effectivePriceCrc,
    isRental,
    totalCommissionPct: effectiveTotalPct,
    totalCommissionUsd,
    totalCommissionCrc,
    brokerSplitPct: cleanBrokerSplit,
    agencySplitPct: cleanAgencySplit,
    brokerCommissionUsd,
    brokerCommissionCrc,
    agencyCommissionUsd,
    agencyCommissionCrc,
  };
}

/**
 * Motor Contextual de Recomendaciones de Próximos Pasos (Contextual Real Estate AI)
 * Analiza el perfil, estado, rol y documentos del cliente para sugerir 3-5 pasos prioritarios.
 */
export function calculateContextualNextSteps(
  client: ClientRecord,
  propertiesList: Property[] = []
): ClientNextStepRecommendation[] {
  const recs: ClientNextStepRecommendation[] = [];
  const rol = client.rolContacto;
  const isBroker = rol === 'ASESOR_COMISION' || client.categoria === 'ASESOR_INMOBILIARIO' || client.esAsesorExterno;

  // 1. CASO COLEGAJE / CORREDOR INMOBILIARIO
  if (isBroker) {
    const isLeSolicitamos = client.colegajeDirection === 'CORREDOR_LE_SOLICITAMOS';
    if (isLeSolicitamos) {
      recs.push({
        id: 'rec-broker-req',
        titulo: 'Solicitar ficha técnica sin contacto y validar disponibilidad',
        motivoContextual: 'Nosotros le pedimos opciones al colega para nuestro comprador; se requiere ficha limpia y verificar que el inmueble siga activo.',
        tipoActividad: 'SOLICITAR_DOCUMENTOS',
        prioridadSugerida: 'ALTA',
        diasSugeridosPlazo: 1,
      });
      recs.push({
        id: 'rec-broker-split',
        titulo: 'Formalizar acuerdo de comisión compartida por escrito (WhatsApp/Firma)',
        motivoContextual: `Asegurar el porcentaje pactado (${client.colegajeComisionPct || 50}% colega / ${100 - (client.colegajeComisionPct || 50)}% agencia) previo a presentar el cliente.`,
        tipoActividad: 'REVISION_CONTRATO',
        prioridadSugerida: 'ALTA',
        diasSugeridosPlazo: 1,
      });
    } else {
      recs.push({
        id: 'rec-broker-send-options',
        titulo: 'Enviar enlace en Modo Corredor (Marca Blanca) de las opciones afines',
        motivoContextual: 'El colega tiene al cliente; facilitarle fichas sin datos directos para que pueda promoverlas con total confianza de comisión.',
        tipoActividad: 'ENVIAR_OPCIONES',
        prioridadSugerida: 'ALTA',
        diasSugeridosPlazo: 1,
      });
      recs.push({
        id: 'rec-broker-joint-visit',
        titulo: 'Coordinar protocolo de visita conjunta con el colega y el propietario',
        motivoContextual: 'Alinear agenda de 3 partes para mostrar el inmueble respetando la relación del colega con su cliente.',
        tipoActividad: 'COORDINAR_VISITA',
        prioridadSugerida: 'MEDIA',
        diasSugeridosPlazo: 2,
      });
    }

    if (client.colegajeFunnelStage === 'VISITA_CONJUNTA' || client.colegajeFunnelStage === 'OFERTA_EN_CURSO') {
      recs.push({
        id: 'rec-broker-offer-followup',
        titulo: 'Llamada de retroalimentación de la visita y sondeo de oferta formal',
        motivoContextual: 'Conocer las impresiones del cliente del colega para ajustar precio o preparar la opción de compraventa.',
        tipoActividad: 'LLAMADA',
        prioridadSugerida: 'ALTA',
        diasSugeridosPlazo: 1,
      });
    }

    return recs;
  }

  // 2. CASO INQUILINO / CLIENTE BUSCANDO ALQUILER
  if (rol === 'INQUILINO' || client.categoria === 'CLIENTE_BUSCANDO_ALQUILER') {
    const hasDocs = Array.isArray(client.documentosBancarios) && client.documentosBancarios.length > 0;
    if (!hasDocs) {
      recs.push({
        id: 'rec-rent-docs',
        titulo: 'Solicitar cédula y comprobante de ingresos (CPA / Estados de cuenta / Salario)',
        motivoContextual: 'Requisito indispensable para que los propietarios autoricen la visita y confíen en el perfil del inquilino.',
        tipoActividad: 'SOLICITAR_DOCUMENTOS',
        prioridadSugerida: 'ALTA',
        diasSugeridosPlazo: 1,
      });
    }

    if (!client.propertyId) {
      recs.push({
        id: 'rec-rent-matching',
        titulo: `Enviar catálogo de alquileres disponibles en ${client.zonaDeseada || 'la zona consultada'}`,
        motivoContextual: 'El cliente no tiene un inmueble específico asignado aún; filtrar 2 o 3 opciones acordes a su presupuesto.',
        tipoActividad: 'ENVIAR_OPCIONES',
        prioridadSugerida: 'ALTA',
        diasSugeridosPlazo: 1,
      });
    } else {
      recs.push({
        id: 'rec-rent-visit',
        titulo: `Coordinar fecha y hora para visita a la propiedad en alquiler (${client.propertyRef || 'Ref'})`,
        motivoContextual: 'El cliente tiene un inmueble definido en la mira; asegurar espacio en agenda para revisión en sitio.',
        tipoActividad: 'COORDINAR_VISITA',
        prioridadSugerida: 'MEDIA',
        diasSugeridosPlazo: 2,
      });
    }

    return recs;
  }

  // 3. CASO PROPIETARIO / CAPTACIÓN EN VENTA O ALQUILER
  if (rol === 'PROPIETARIO' || rol === 'PROPIETARIO_ALQUILER' || client.categoria === 'PROPIETARIO_VENDIENDO' || client.categoria === 'PROPIETARIO_ALQUILER') {
    recs.push({
      id: 'rec-owner-docs',
      titulo: 'Solicitar plano catastrado, estudio de registro y uso de suelo',
      motivoContextual: 'Verificar estado legal, gravámenes y permisos para garantizar una captación blindada y publicable.',
      tipoActividad: 'SOLICITAR_DOCUMENTOS',
      prioridadSugerida: 'ALTA',
      diasSugeridosPlazo: 2,
    });
    recs.push({
      id: 'rec-owner-cma',
      titulo: 'Preparar análisis comparativo de mercado (CMA) y sugerir rango de precio',
      motivoContextual: 'Alinear las expectativas de precio del propietario con los cierres reales de la zona.',
      tipoActividad: 'REVISION_CONTRATO',
      prioridadSugerida: 'MEDIA',
      diasSugeridosPlazo: 3,
    });
    recs.push({
      id: 'rec-owner-contract',
      titulo: 'Enviar contrato de corretaje para firma digital o presencial',
      motivoContextual: 'Establecer por escrito el 5% de comisión, plazo de exclusividad o autorización de promoción MLS.',
      tipoActividad: 'REVISION_CONTRATO',
      prioridadSugerida: 'ALTA',
      diasSugeridosPlazo: 2,
    });
    return recs;
  }

  // 4. CASO COMPRADOR
  const isFinanced = client.formaPago?.toLowerCase().includes('finan') || client.formaPago?.toLowerCase().includes('crédito') || client.formaPago?.toLowerCase().includes('banco');
  if (isFinanced) {
    recs.push({
      id: 'rec-buy-bank',
      titulo: 'Coordinar precalificación bancaria con ejecutivo de crédito (BAC / BNCR / BCR)',
      motivoContextual: 'Validar capacidad de pago y porcentaje de prima disponible antes de formalizar ofertas.',
      tipoActividad: 'SEGUIMIENTO_BANCARIO',
      prioridadSugerida: 'ALTA',
      diasSugeridosPlazo: 2,
    });
  }

  if (client.subclasificacionComprador === 'SIN_PROPIEDAD' || !client.propertyId) {
    recs.push({
      id: 'rec-buy-match',
      titulo: `Ejecutar Matching Inverso y enviar 3 propiedades afines en ${client.zonaDeseada || 'Valle Central'}`,
      motivoContextual: 'Presentar opciones del catálogo para perfilar el gusto arquitectónico y distribución deseada.',
      tipoActividad: 'ENVIAR_OPCIONES',
      prioridadSugerida: 'ALTA',
      diasSugeridosPlazo: 1,
    });
  } else {
    recs.push({
      id: 'rec-buy-visit',
      titulo: `Agendar visita técnica a la propiedad seleccionada (${client.propertyRef || 'Inmueble'})`,
      motivoContextual: 'Inspeccionar en persona ubicación, iluminación, acabados y amenidades.',
      tipoActividad: 'COORDINAR_VISITA',
      prioridadSugerida: 'ALTA',
      diasSugeridosPlazo: 1,
    });
  }

  // Alerta de inactividad
  const diasSinContacto = client.ultimoContacto
    ? Math.floor((Date.now() - new Date(client.ultimoContacto).getTime()) / (1000 * 60 * 60 * 24))
    : 0;
  if (diasSinContacto >= 3) {
    recs.push({
      id: 'rec-courtesy-checkin',
      titulo: `Mensaje de seguimiento por WhatsApp (Sin contacto hace ${diasSinContacto} días)`,
      motivoContextual: 'Mantener la cercanía y consultar si ha evaluado las opciones o si desea agendar una videollamada.',
      tipoActividad: 'LLAMADA',
      prioridadSugerida: 'MEDIA',
      diasSugeridosPlazo: 1,
    });
  }

  return recs.slice(0, 4);
}

export interface FunnelAutoMoveResult {
  autoMoved: boolean;
  newSalesStage?: SalesFunnelStage;
  newCaptationStage?: CaptationFunnelStage;
  newColegajeStage?: ColegajeFunnelStage;
  reason?: string;
}

/**
 * Automatización de Embudos estilo HubSpot AI
 * Detecta si una tarea completada o nota amerita avanzar el embudo automáticamente.
 */
export function evaluateFunnelAutoMove(
  client: ClientRecord,
  action: { tipo: 'ACTIVIDAD' | 'NOTA'; titulo: string; contenido?: string; categoria?: string }
): FunnelAutoMoveResult {
  const text = `${action.titulo} ${action.contenido || ''}`.toLowerCase();
  const isBroker = client.rolContacto === 'ASESOR_COMISION' || client.categoria === 'ASESOR_INMOBILIARIO';
  const isOwner = client.rolContacto === 'PROPIETARIO' || client.rolContacto === 'PROPIETARIO_ALQUILER';

  // 1. Embudo de Colegaje
  if (isBroker) {
    if (text.includes('cierre') || text.includes('firmada') || text.includes('pagada') || text.includes('liquidada') || text.includes('comision cobrada')) {
      return { autoMoved: true, newColegajeStage: 'CIERRE_Y_COMISION', reason: 'Avance automático: Se registró el cierre o pago de comisión compartida.' };
    }
    if (text.includes('oferta') || text.includes('opcion de compra') || text.includes('negociacion') || text.includes('contraoferta')) {
      return { autoMoved: true, newColegajeStage: 'OFERTA_EN_CURSO', reason: 'Avance automático: Oferta presentada o negociación activa con el colega.' };
    }
    if (text.includes('visita') || text.includes('en sitio') || text.includes('recorrieron') || text.includes('mostro la casa')) {
      return { autoMoved: true, newColegajeStage: 'VISITA_CONJUNTA', reason: 'Avance automático: Visita conjunta realizada o programada con el colega.' };
    }
    if (text.includes('ficha enviada') || text.includes('opciones enviadas') || text.includes('propuestas') || text.includes('compartio inmueble')) {
      return { autoMoved: true, newColegajeStage: 'PROPIEDADES_PROPUESTAS', reason: 'Avance automático: Intercambio de fichas o requerimientos realizado.' };
    }
    return { autoMoved: false };
  }

  // 2. Embudo de Captación (Propietarios)
  if (isOwner) {
    if (text.includes('publicada') || text.includes('en catalogo') || text.includes('subida a web') || text.includes('activa')) {
      return { autoMoved: true, newCaptationStage: 'PUBLICADA', reason: 'Avance automático: Propiedad lista y publicada en catálogo.' };
    }
    if (text.includes('contrato firmado') || text.includes('firma corretaje') || text.includes('exclusividad firmada')) {
      return { autoMoved: true, newCaptationStage: 'CONTRATO', reason: 'Avance automático: Contrato de corretaje formalizado.' };
    }
    if (text.includes('cma') || text.includes('avaluo') || text.includes('analisis de precio') || text.includes('valoracion')) {
      return { autoMoved: true, newCaptationStage: 'VALORACION', reason: 'Avance automático: Análisis de mercado / avalúo en curso.' };
    }
    if (text.includes('plano') || text.includes('folio real') || text.includes('uso de suelo') || text.includes('evaluacion')) {
      return { autoMoved: true, newCaptationStage: 'EVALUACION', reason: 'Avance automático: Revisión técnica y legal en proceso.' };
    }
    return { autoMoved: false };
  }

  // 3. Embudo de Ventas / Alquileres (Compradores e Inquilinos)
  if (text.includes('cierre') || text.includes('firma en notaria') || text.includes('escritura') || text.includes('contrato firmado')) {
    return { autoMoved: true, newSalesStage: 'CIERRE', reason: 'Avance automático: Proceso de formalización o firma final.' };
  }
  if (text.includes('oferta') || text.includes('opcion de compra') || text.includes('negociacion') || text.includes('credito aprobado') || text.includes('reserva')) {
    return { autoMoved: true, newSalesStage: 'NEGOCIACION', reason: 'Avance automático: Negociación de precio o aprobación de financiamiento.' };
  }
  if (text.includes('visita realizada') || text.includes('visito la propiedad') || text.includes('asistio a la cita') || text.includes('coordinar visita') || text.includes('visita programada')) {
    return { autoMoved: true, newSalesStage: 'VISITA_COORDINADA', reason: 'Avance automático: Visita programada o realizada con el cliente.' };
  }
  if (text.includes('contactado') || text.includes('respondio whatsapp') || text.includes('primera llamada') || text.includes('enviadas opciones')) {
    if (client.salesFunnelStage === 'LEAD' || !client.salesFunnelStage) {
      return { autoMoved: true, newSalesStage: 'CONTACTADO', reason: 'Avance automático: Primer contacto exitoso con el cliente.' };
    }
  }

  return { autoMoved: false };
}

/**
 * Registra o actualiza el historial de una propiedad compartida o vinculada con un cliente/corredor,
 * calculando comisiones si corresponde y previniendo duplicaciones.
 */
export function recordPropertyShare(
  client: Partial<ClientRecord>,
  prop: Property,
  tipoRelacion: ClientPropertyShareRecord['tipoRelacion'],
  asesor: string,
  notas?: string,
  customSplitPct?: number,
  extraFields?: Partial<ClientPropertyShareRecord>
): ClientPropertyShareRecord[] {
  const existingList = Array.isArray(client.propiedadesCompartidas) ? [...client.propiedadesCompartidas] : [];
  const idx = existingList.findIndex((p) => p.propertyId === prop.id);

  const isBroker =
    client.rolContacto === 'ASESOR_COMISION' ||
    client.categoria === 'ASESOR_INMOBILIARIO' ||
    client.esAsesorExterno ||
    tipoRelacion === 'COLEGAJE_COMISION_COMPARTIDA' ||
    tipoRelacion === 'COLEGA_NOS_COMPARTIO' ||
    tipoRelacion === 'NEGOCIO_EN_SECUENCIA';

  const effectiveSplit = customSplitPct ?? existingList[idx]?.porcentajeComisionPactado ?? client.comisionCompartidaPct ?? client.colegajeComisionPct ?? 50;
  const commissions = isBroker
    ? calculateColegajeCommissions(prop.priceUsd || 0, prop.operation || 'VENTA', client.colegajeComisionTotalPct || 5, effectiveSplit)
    : null;

  const record: ClientPropertyShareRecord = {
    ...(idx >= 0 ? existingList[idx] : {}),
    propertyId: prop.id,
    propertyRef: prop.ref || 'SIN-REF',
    propertyTitle: prop.title || 'Propiedad Inmobiliaria',
    propertyImage: prop.imageUrl || prop.galleryImages?.[0] || undefined,
    propertyPrice: prop.priceUsd || 0,
    propertyOperation: prop.operation === 'ALQUILER' ? 'ALQUILER' : 'VENTA',
    tipoRelacion,
    compartidaEl: idx >= 0 ? existingList[idx].compartidaEl : new Date().toISOString(),
    asesor: asesor || client.asesorResponsable || 'Asesor Inmobiliario',
    porcentajeComisionPactado: isBroker ? effectiveSplit : undefined,
    comisionMontoUsd: commissions ? commissions.totalCommissionUsd : undefined,
    comisionMontoCrc: commissions ? commissions.totalCommissionCrc : undefined,
    comisionColegaMontoUsd: commissions ? commissions.brokerCommissionUsd : undefined,
    comisionColegaMontoCrc: commissions ? commissions.brokerCommissionCrc : undefined,
    comisionAgenciaMontoUsd: commissions ? commissions.agencyCommissionUsd : undefined,
    comisionAgenciaMontoCrc: commissions ? commissions.agencyCommissionCrc : undefined,
    notasEnvio: notas !== undefined ? (notas || undefined) : existingList[idx]?.notasEnvio,
    ...(extraFields || {}),
  };

  if (record.esPropiedadPrincipal) {
    existingList.forEach((item) => {
      if (item.propertyId !== prop.id) {
        item.esPropiedadPrincipal = false;
      }
    });
  }

  if (idx >= 0) {
    existingList[idx] = record;
  } else {
    existingList.unshift(record);
  }

  return existingList;
}

/**
 * Unifica todas las propiedades vinculadas a un cliente o asesor:
 * 1. Las registradas en `client.propiedadesCompartidas`
 * 2. La propiedad principal `client.propertyId` (si no estaba aún en la lista)
 * 3. Las propiedades del catálogo (`propertiesList`) donde este asesor o cliente figure como
 *    corredor colega, tercero en secuencia, corredor compartido o cliente vinculado.
 */
export function getMergedClientProperties(
  client: Partial<ClientRecord>,
  propertiesList: Property[] = []
): ClientPropertyShareRecord[] {
  const map = new Map<string, ClientPropertyShareRecord>();
  const isBroker =
    client.rolContacto === 'ASESOR_COMISION' ||
    client.categoria === 'ASESOR_INMOBILIARIO' ||
    client.esAsesorExterno;

  // 1. Propiedades ya guardadas en propiedadesCompartidas
  if (Array.isArray(client.propiedadesCompartidas)) {
    for (const item of client.propiedadesCompartidas) {
      if (item && item.propertyId) {
        map.set(item.propertyId, { ...item });
      }
    }
  }

  // 2. Propiedad principal legacy (client.propertyId)
  if (client.propertyId && !map.has(client.propertyId)) {
    const matchedProp = propertiesList.find((p) => p.id === client.propertyId);
    map.set(client.propertyId, {
      propertyId: client.propertyId,
      propertyRef: matchedProp?.ref || client.propertyRef || 'REF',
      propertyTitle: matchedProp?.title || client.propertyTitle || 'Propiedad Vinculada',
      propertyImage: matchedProp?.imageUrl || client.propertyImage || undefined,
      propertyPrice: matchedProp?.priceUsd || client.propertyPrice || 0,
      propertyOperation: (matchedProp?.operation === 'ALQUILER' || client.propertyOperation === 'ALQUILER') ? 'ALQUILER' : 'VENTA',
      tipoRelacion: isBroker
        ? (client.colegajeDirection === 'CORREDOR_LE_SOLICITAMOS' ? 'COLEGA_NOS_COMPARTIO' : 'COLEGAJE_COMISION_COMPARTIDA')
        : client.rolContacto === 'PROPIETARIO' || client.rolContacto === 'PROPIETARIO_ALQUILER'
        ? 'PROPIETARIO_INVENTARIO'
        : 'PROPIEDAD_ADECUADA',
      compartidaEl: client.fechaRegistro || new Date().toISOString(),
      asesor: client.asesorResponsable || 'Director Inmobiliario',
      esPropiedadPrincipal: true,
      porcentajeComisionPactado: isBroker ? (client.comisionCompartidaPct || client.colegajeComisionPct || 50) : undefined,
    });
  }

  // 3. Cruce automático con el catálogo de propiedades (para asesores asociados, terceros en secuencia y clientes vinculados)
  const cleanPhone = (client.telefono || '').replace(/\D/g, '');
  const cleanName = (client.nombre || '').trim().toLowerCase();

  if (client.id || (cleanPhone && cleanPhone.length >= 7) || (cleanName && cleanName.length >= 4)) {
    for (const prop of propertiesList) {
      if (!prop || !prop.id) continue;
      const owner = prop.propietario;
      const isColegaMatch =
        (client.id && owner?.corredorAsociadoId === client.id) ||
        (cleanPhone.length >= 7 && owner?.telefonoCorredorColega && owner.telefonoCorredorColega.replace(/\D/g, '').includes(cleanPhone)) ||
        (cleanName.length >= 4 && owner?.nombreCorredorColega && owner.nombreCorredorColega.trim().toLowerCase() === cleanName);

      const isTerceroMatch =
        (client.id && owner?.terceroAsociadoId === client.id) ||
        (cleanPhone.length >= 7 && owner?.telefonoTercero && owner.telefonoTercero.replace(/\D/g, '').includes(cleanPhone)) ||
        (cleanName.length >= 4 && owner?.nombreTercero && owner.nombreTercero.trim().toLowerCase() === cleanName);

      const sharedBrokerMatch = (prop.corredoresCompartidos || owner?.corredoresCompartidos || []).find(
        (b) =>
          (client.id && b.id === client.id) ||
          (cleanPhone.length >= 7 && b.telefono && b.telefono.replace(/\D/g, '').includes(cleanPhone)) ||
          (cleanName.length >= 4 && b.nombre && b.nombre.trim().toLowerCase() === cleanName)
      );

      const linkedClientMatch = (prop.clientesVinculados || []).find(
        (cv) =>
          (client.id && cv.id === client.id) ||
          (cleanPhone.length >= 7 && cv.telefono && cv.telefono.replace(/\D/g, '').includes(cleanPhone))
      );

      if (isColegaMatch || isTerceroMatch || sharedBrokerMatch || linkedClientMatch) {
        // Build sequence of other advisors on this property
        const otherBrokers: SequencedBrokerLink[] = [];
        if (owner?.nombreCorredorColega && !isColegaMatch) {
          otherBrokers.push({
            id: owner.corredorAsociadoId || `col-${prop.id}`,
            nombre: owner.nombreCorredorColega,
            empresa: owner.empresaCorredorColega,
            telefono: owner.telefonoCorredorColega,
            rolEnNegocio: 'CO_CORREDOR',
            porcentajeComision: owner.porcentajeColega || owner.porcentajeCompartido || 50,
          });
        }
        if (owner?.nombreTercero && !isTerceroMatch) {
          otherBrokers.push({
            id: owner.terceroAsociadoId || `ter-${prop.id}`,
            nombre: owner.nombreTercero,
            empresa: owner.empresaTercero,
            telefono: owner.telefonoTercero,
            rolEnNegocio: 'INTERMEDIARIO_SECUNDARIO',
            porcentajeComision: owner.porcentajeTercero || 33.3,
          });
        }

        if (!map.has(prop.id)) {
          const splitPct = isTerceroMatch
            ? (owner?.porcentajeTercero || 33.3)
            : isColegaMatch
            ? (owner?.porcentajeColega || owner?.porcentajeCompartido || 50)
            : sharedBrokerMatch?.porcentajeComision || 50;

          const relType: ClientPropertyShareRecord['tipoRelacion'] =
            isTerceroMatch || (isColegaMatch && owner?.nombreTercero)
              ? 'NEGOCIO_EN_SECUENCIA'
              : isColegaMatch || sharedBrokerMatch
              ? 'COLEGA_NOS_COMPARTIO'
              : 'VISITADA';

          const comm = isBroker
            ? calculateColegajeCommissions(prop.priceUsd || 0, prop.operation || 'VENTA', 5, splitPct)
            : null;

          map.set(prop.id, {
            propertyId: prop.id,
            propertyRef: prop.ref || 'REF',
            propertyTitle: prop.title || 'Propiedad',
            propertyImage: prop.imageUrl || prop.galleryImages?.[0],
            propertyPrice: prop.priceUsd || 0,
            propertyOperation: prop.operation === 'ALQUILER' ? 'ALQUILER' : 'VENTA',
            tipoRelacion: relType,
            compartidaEl: prop.createdAt || new Date().toISOString(),
            asesor: prop.asesorNombre || 'Director Inmobiliario',
            porcentajeComisionPactado: isBroker ? splitPct : undefined,
            comisionMontoUsd: comm?.totalCommissionUsd,
            comisionMontoCrc: comm?.totalCommissionCrc,
            comisionColegaMontoUsd: comm?.brokerCommissionUsd,
            comisionColegaMontoCrc: comm?.brokerCommissionCrc,
            comisionAgenciaMontoUsd: comm?.agencyCommissionUsd,
            comisionAgenciaMontoCrc: comm?.agencyCommissionCrc,
            asesoresEnSecuencia: otherBrokers.length > 0 ? otherBrokers : undefined,
            notasEnvio: linkedClientMatch?.notas || undefined,
          });
        } else {
          // Enrich existing record with otherBrokers if missing
          const existing = map.get(prop.id)!;
          if ((!existing.asesoresEnSecuencia || existing.asesoresEnSecuencia.length === 0) && otherBrokers.length > 0) {
            existing.asesoresEnSecuencia = otherBrokers;
          }
        }
      }
    }
  }

  return Array.from(map.values());
}

/**
 * Consulta rápida para saber si una propiedad ya ha sido compartida con este cliente/corredor.
 */
export function isPropertyAlreadyShared(
  client: ClientRecord,
  propertyId: string
): ClientPropertyShareRecord | null {
  if (!Array.isArray(client.propiedadesCompartidas)) return null;
  return client.propiedadesCompartidas.find((p) => p.propertyId === propertyId) || null;
}

/**
 * Sincroniza automáticamente una propiedad con el directorio de contactos:
 * Si la propiedad tiene corredor colega, tercero o corredores compartidos,
 * vincula formalmente el inmueble a sus expedientes en el directorio de clientes.
 */
export async function syncPropertyWithDirectoryBrokers(
  prop: Property,
  advisorName: string = 'Director Inmobiliario'
): Promise<number> {
  if (!prop || !prop.id) return 0;
  const { getLocalClients, updateClientRecord } = await import('./clientDirectory');
  const allClients = getLocalClients();
  let syncedCount = 0;

  // 1. Corredor Colega Asociado
  const colegaId = prop.propietario?.corredorAsociadoId;
  const colegaPhone = (prop.propietario?.telefonoCorredorColega || '').replace(/\D/g, '');
  const colegaNombre = (prop.propietario?.nombreCorredorColega || '').trim().toLowerCase();

  const targetColega = allClients.find((c) => {
    if (colegaId && c.id === colegaId) return true;
    if (colegaPhone && c.telefono.replace(/\D/g, '') === colegaPhone) return true;
    if (colegaNombre && c.nombre.trim().toLowerCase() === colegaNombre) return true;
    return false;
  });

  if (targetColega) {
    const splitPct = prop.propietario?.porcentajeColega || prop.propietario?.porcentajeCompartido || 50;
    const isSequence = Boolean(prop.propietario?.nombreTercero || prop.propietario?.terceroAsociadoId);
    const seqBrokers: SequencedBrokerLink[] = [];
    if (prop.propietario?.nombreTercero) {
      seqBrokers.push({
        id: prop.propietario.terceroAsociadoId || `ter-${prop.id}`,
        nombre: prop.propietario.nombreTercero,
        empresa: prop.propietario.empresaTercero,
        telefono: prop.propietario.telefonoTercero,
        rolEnNegocio: 'INTERMEDIARIO_SECUNDARIO',
        porcentajeComision: prop.propietario.porcentajeTercero || 33.3,
      });
    }
    const updatedShares = recordPropertyShare(
      targetColega,
      prop,
      isSequence ? 'NEGOCIO_EN_SECUENCIA' : 'COLEGA_NOS_COMPARTIO',
      advisorName,
      `Propiedad vinculada desde Ficha de Captación (${prop.ref}). Reparto pactado: ${splitPct}%`,
      splitPct,
      seqBrokers.length > 0 ? { asesoresEnSecuencia: seqBrokers } : undefined
    );
    await updateClientRecord(targetColega.id, {
      propiedadesCompartidas: updatedShares,
      colegajeComisionPct: splitPct,
      divisionCrm: 'CORREDOR_COMPARTE_PROPIEDAD',
      propertyId: prop.id,
      propertyRef: prop.ref,
      propertyTitle: prop.title,
    });
    syncedCount++;
  }

  // 2. Tercero Involucrado
  const terceroId = prop.propietario?.terceroAsociadoId;
  const terceroPhone = (prop.propietario?.telefonoTercero || '').replace(/\D/g, '');
  const terceroNombre = (prop.propietario?.nombreTercero || '').trim().toLowerCase();

  const targetTercero = allClients.find((c) => {
    if (terceroId && c.id === terceroId) return true;
    if (terceroPhone && c.telefono.replace(/\D/g, '') === terceroPhone) return true;
    if (terceroNombre && c.nombre.trim().toLowerCase() === terceroNombre) return true;
    return false;
  });

  if (targetTercero) {
    const splitTerceroPct = prop.propietario?.porcentajeTercero || 33.3;
    const seqBrokers: SequencedBrokerLink[] = [];
    if (prop.propietario?.nombreCorredorColega) {
      seqBrokers.push({
        id: prop.propietario.corredorAsociadoId || `col-${prop.id}`,
        nombre: prop.propietario.nombreCorredorColega,
        empresa: prop.propietario.empresaCorredorColega,
        telefono: prop.propietario.telefonoCorredorColega,
        rolEnNegocio: 'CO_CORREDOR',
        porcentajeComision: prop.propietario.porcentajeColega || 33.3,
      });
    }
    const updatedShares = recordPropertyShare(
      targetTercero,
      prop,
      'NEGOCIO_EN_SECUENCIA',
      advisorName,
      `Tercero involucrado en secuencia de negocio (${prop.ref}). Reparto pactado: ${splitTerceroPct}%`,
      splitTerceroPct,
      seqBrokers.length > 0 ? { asesoresEnSecuencia: seqBrokers } : undefined
    );
    await updateClientRecord(targetTercero.id, {
      propiedadesCompartidas: updatedShares,
      colegajeComisionPct: splitTerceroPct,
      propertyId: prop.id,
      propertyRef: prop.ref,
      propertyTitle: prop.title,
    });
    syncedCount++;
  }

  return syncedCount;
}
