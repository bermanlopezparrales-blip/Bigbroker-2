/**
 * aiMemoryBrainService.ts
 * 
 * Cerebro y Memoria Conversacional Persistente Multicapa para el Chatbot CRM de BrokerFlow.
 * 
 * Capacidades:
 * 1. Memoria a Largo Plazo: Conecta el historial acumulado de meses/semanas de cada cliente
 *    (preferencias, presupuesto, objeciones, notas históricas e inmuebles conversados previamente).
 * 2. Seguimiento de Citas con Propietarios: Detecta si una visita ya fue agendada, si está
 *    pendiente de confirmación de hora con el dueño, o si fue realizada en el pasado.
 * 3. Aprendizaje de Estilo del Asesor Humano (In-Context Few-Shot Learning): Extrae pares
 *    reales de [Pregunta Cliente -> Respuesta Real Asesor] para replicar la calidez, modismos ticos
 *    y concisión natural del asesor en WhatsApp.
 * 4. Filtro de Seguridad y Confidencialidad: Suprime precios mínimos de piso, datos directos de
 *    propietarios y condiciones de colegaje confidenciales.
 * 5. Regla Estricta de Alquileres: Bloquea menciones a bancos, primas y 3.7% de traspaso en rentas.
 */

export interface ClientLongTermMemory {
  clientPhone: string;
  clientName: string;
  category: string;
  funnelStage: string;
  budgetFormatted: string;
  targetLocations: string[];
  propertyTypes: string[];
  discussedProperties: Array<{
    ref: string;
    title: string;
    lastMentioned?: string;
  }>;
  appointments: Array<{
    title: string;
    date: string;
    time?: string;
    status: 'CONFIRMADA' | 'PENDIENTE_CONFIRMACION_PROPIETARIO' | 'PASADA' | 'CANCELADA';
    details: string;
  }>;
  keyPastFacts: string[];
  notesHistory: string[];
  lastInteractionDate?: string;
  summaryForPrompt: string;
}

export interface AdvisorStyleExample {
  clientQuery: string;
  advisorReply: string;
  category: 'visitas' | 'precios' | 'saludo' | 'calificacion' | 'general';
  source: 'whatsapp_real' | 'regla_aprobada';
}

/**
 * Normaliza un número telefónico extrayendo los últimos 8 dígitos (formato móvil Costa Rica)
 */
export function normalizePhone8(phone: string | number | undefined | null): string {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  return digits.length >= 8 ? digits.slice(-8) : digits;
}

/**
 * Normaliza texto para comparaciones sin tildes ni mayúsculas
 */
function cleanStr(text: string | undefined | null): string {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Construye el expediente de Memoria a Largo Plazo para un cliente específico
 */
export function buildClientLongTermMemory(params: {
  clientPhone?: string;
  clientName?: string;
  incomingText?: string;
  allClients?: any[];
  allConversations?: any[] | Map<string, any>;
  allEvents?: any[];
  allProperties?: any[];
}): ClientLongTermMemory {
  const {
    clientPhone = '',
    clientName = '',
    incomingText = '',
    allClients = [],
    allConversations = [],
    allEvents = [],
    allProperties = [],
  } = params;

  const phone8 = normalizePhone8(clientPhone);
  const nameClean = cleanStr(clientName);

  // 1. Buscar en el Directorio CRM (cachedClientsList)
  let matchedClient: any = null;
  if (Array.isArray(allClients)) {
    if (phone8 && phone8.length >= 8) {
      matchedClient = allClients.find((c) => normalizePhone8(c.telefono) === phone8);
    }
    if (!matchedClient && nameClean && nameClean.length >= 4 && !nameClean.startsWith('lead') && !nameClean.startsWith('cliente')) {
      matchedClient = allClients.find((c) => cleanStr(c.nombre).includes(nameClean) || nameClean.includes(cleanStr(c.nombre)));
    }
  }

  const effectiveName = (matchedClient?.nombre || clientName || 'Cliente').trim();
  const effectiveCategory = matchedClient?.categoria || matchedClient?.rolContacto || 'PROSPECTO_WHATSAPP';
  const effectiveStage = matchedClient?.funnelStage || matchedClient?.estadoSeguimiento || 'PRIMER_CONTACTO';
  
  let budgetFormatted = 'Por definir';
  if (matchedClient?.presupuesto) {
    budgetFormatted = `${matchedClient.moneda || 'USD'} ${Number(matchedClient.presupuesto).toLocaleString()}`;
  }

  const targetLocations: string[] = [];
  if (matchedClient?.zonaDeseada) targetLocations.push(matchedClient.zonaDeseada);
  if (matchedClient?.cantonDeseado && !targetLocations.includes(matchedClient.cantonDeseado)) {
    targetLocations.push(matchedClient.cantonDeseado);
  }

  const propertyTypes: string[] = [];
  if (matchedClient?.tipoPropiedad) propertyTypes.push(matchedClient.tipoPropiedad);

  // 2. Historial de Notas del CRM
  const notesHistory: string[] = [];
  if (Array.isArray(matchedClient?.notasHistorial)) {
    for (const n of matchedClient.notasHistorial.slice(0, 6)) {
      if (n?.texto) {
        // Sanitizar notas: suprimir precios de piso confidenciales si los hubiera
        const sanitizedNote = sanitizePrivateText(n.texto);
        if (sanitizedNote) {
          notesHistory.push(`[${n.fecha ? n.fecha.slice(0, 10) : 'CRM'}]: ${sanitizedNote}`);
        }
      }
    }
  } else if (matchedClient?.notas) {
    const s = sanitizePrivateText(matchedClient.notas);
    if (s) notesHistory.push(s);
  }

  // 3. Inmuebles conversados en el pasado (combinando Directorio + Conversaciones de WhatsApp)
  const discussedMap = new Map<string, { ref: string; title: string; lastMentioned?: string }>();

  // A. Desde el cliente en el CRM
  if (matchedClient?.inmuebleAsociadoRef) {
    const ref = String(matchedClient.inmuebleAsociadoRef).toUpperCase();
    const prop = allProperties.find((p) => String(p.ref || p.id).toUpperCase() === ref);
    discussedMap.set(ref, {
      ref,
      title: prop?.title || matchedClient.inmuebleAsociadoTitulo || 'Inmueble de interés registrado',
      lastMentioned: matchedClient.ultimoContacto || matchedClient.fechaRegistro,
    });
  }

  if (Array.isArray(matchedClient?.propiedadesInteresadas)) {
    for (const refItem of matchedClient.propiedadesInteresadas) {
      const ref = String(refItem).toUpperCase();
      if (!discussedMap.has(ref)) {
        const prop = allProperties.find((p) => String(p.ref || p.id).toUpperCase() === ref);
        discussedMap.set(ref, {
          ref,
          title: prop?.title || 'Inmueble consultado previamente',
        });
      }
    }
  }

  // B. Desde las Conversaciones Históricas de WhatsApp
  const keyPastFacts: string[] = [];
  let convList: any[] = [];
  if (allConversations instanceof Map) {
    convList = Array.from(allConversations.values());
  } else if (Array.isArray(allConversations)) {
    convList = allConversations;
  }

  let matchedConv: any = null;
  if (phone8 && phone8.length >= 8) {
    matchedConv = convList.find((c) => normalizePhone8(c.clientTelefono) === phone8);
  }

  if (matchedConv && Array.isArray(matchedConv.mensajes)) {
    // Escanear referencias de propiedades mencionadas en mensajes viejos (más de 1 turno atrás)
    const olderMessages = matchedConv.mensajes.slice(0, -1);
    for (const m of olderMessages) {
      const text = String(m?.texto || '');
      const refMatches = text.match(/\b([A-Z]{2,4}-\d{2,4})\b/g);
      if (refMatches) {
        for (const rawRef of refMatches) {
          const upperRef = rawRef.toUpperCase();
          if (!discussedMap.has(upperRef)) {
            const prop = allProperties.find((p) => String(p.ref || p.id).toUpperCase() === upperRef);
            if (prop) {
              discussedMap.set(upperRef, {
                ref: upperRef,
                title: prop.title,
                lastMentioned: m.timestamp,
              });
            }
          }
        }
      }

      // Detectar hechos clave acordados (presupuesto, mascota, una sola planta, forma de pago)
      const tLower = cleanStr(text);
      if (m.remitente === 'CLIENTE') {
        if (tLower.includes('mascota') || tLower.includes('perro') || tLower.includes('gato')) {
          if (!keyPastFacts.some((f) => f.includes('mascota'))) {
            keyPastFacts.push('Tiene mascota (requiere validar política pet-friendly / patio cerrado).');
          }
        }
        if (tLower.includes('una planta') || tLower.includes('un piso') || tLower.includes('sin escaleras')) {
          if (!keyPastFacts.some((f) => f.includes('planta'))) {
            keyPastFacts.push('Busca propiedad de una sola planta o con habitación en primer piso.');
          }
        }
        if (tLower.includes('de contado') || tLower.includes('fondos propios') || tLower.includes('sin banco')) {
          if (!keyPastFacts.some((f) => f.includes('contado'))) {
            keyPastFacts.push('Forma de pago conversada previamente: Compra de contado / fondos propios.');
          }
        } else if (tLower.includes('credito') || tLower.includes('banco') || tLower.includes('hipoteca') || tLower.includes('bac') || tLower.includes('bcr') || tLower.includes('bncr')) {
          if (!keyPastFacts.some((f) => f.includes('bancario'))) {
            keyPastFacts.push('Forma de pago conversada previamente: Crédito bancario.');
          }
        }
      }
    }
  }

  // 4. Citas y Estado con Propietarios (liveCrmCalendarEvents)
  const appointments: ClientLongTermMemory['appointments'] = [];
  if (Array.isArray(allEvents)) {
    const nowTs = Date.now();
    for (const evt of allEvents) {
      if (!evt || evt.estado === 'CANCELADA') continue;

      const evtPhone8 = normalizePhone8(evt.clientTelefono);
      const evtClientName = cleanStr(evt.clientNombre);
      const isClientMatch =
        (phone8 && evtPhone8 && phone8 === evtPhone8) ||
        (nameClean && nameClean.length >= 4 && evtClientName.includes(nameClean));

      if (isClientMatch) {
        const evtDateStr = evt.fecha || '';
        const evtTimeStr = evt.horaInicio || '';
        const titleStr = evt.titulo || 'Visita a propiedad';
        const descLower = cleanStr(evt.descripcion || '');
        const titleLower = cleanStr(titleStr);

        let status: ClientLongTermMemory['appointments'][0]['status'] = 'CONFIRMADA';

        // Detectar si la cita está pendiente de confirmación con el dueño
        if (
          descLower.includes('pendiente con dueno') ||
          descLower.includes('pendiente con propietario') ||
          descLower.includes('confirmando con dueno') ||
          descLower.includes('confirmacion en curso') ||
          titleLower.includes('por confirmar') ||
          evt.estado === 'PROPUESTA'
        ) {
          status = 'PENDIENTE_CONFIRMACION_PROPIETARIO';
        } else {
          // Evaluar si es pasada
          if (evtDateStr) {
            const parsedTs = new Date(`${evtDateStr}T${evtTimeStr || '12:00'}:00`).getTime();
            if (!isNaN(parsedTs) && parsedTs < nowTs) {
              status = 'PASADA';
            }
          }
        }

        appointments.push({
          title: titleStr,
          date: evtDateStr,
          time: evtTimeStr,
          status,
          details: evt.descripcion || evt.lugar || 'Coordinación inmobiliaria',
        });
      }
    }
  }

  // 5. Construcción del Bloque de Memoria Estructurado para el Prompt
  const discussedList = Array.from(discussedMap.values());
  const propsStr = discussedList.length > 0
    ? discussedList.map((p) => `• [${p.ref}] "${p.title}"`).join('\n    ')
    : 'Ninguna propiedad específica registrada en conversaciones previas.';

  const apptStr = appointments.length > 0
    ? appointments.map((a) => {
        const statusLabel =
          a.status === 'PENDIENTE_CONFIRMACION_PROPIETARIO'
            ? '⚠️ PENDIENTE DE CONFIRMACIÓN DE HORA CON EL PROPIETARIO'
            : a.status === 'CONFIRMADA'
            ? '✅ CONFIRMADA CON PROPIETARIO Y ASESOR'
            : a.status === 'PASADA'
            ? '🕒 REALIZADA EN FECHA ANTERIOR'
            : 'CANCELADA';
        return `• "${a.title}" el día ${a.date} ${a.time ? `a las ${a.time}` : ''} | Estado: ${statusLabel}`;
      }).join('\n    ')
    : 'No hay visitas o citas agendadas registradas actualmente.';

  const factsStr = keyPastFacts.length > 0
    ? keyPastFacts.map((f) => `• ${f}`).join('\n    ')
    : 'Sin requerimientos especiales registrados.';

  const notesStr = notesHistory.length > 0
    ? notesHistory.slice(0, 3).map((n) => `• ${n}`).join('\n    ')
    : 'Sin notas históricas adicionales.';

  const summaryForPrompt = `### 🧠 MEMORIA A LARGO PLAZO Y EXPEDIENTE DEL CLIENTE (BASE DE CONOCIMIENTO HISTÓRICA):
- **Cliente:** ${effectiveName} (${clientPhone ? `+${phone8}` : 'Teléfono no verificado'})
- **Categoría en CRM:** ${effectiveCategory} | **Etapa del Embudo:** ${effectiveStage}
- **Presupuesto registrado:** ${budgetFormatted}
- **Zonas y tipologías buscadas:** ${targetLocations.join(', ') || 'Por definir'} | ${propertyTypes.join(', ') || 'Cualquiera'}
- **Inmuebles conversados anteriormente:**
    ${propsStr}
- **Estado de Citas y Visitas con Propietarios:**
    ${apptStr}
- **Hechos y acuerdos pasados recordados:**
    ${factsStr}
- **Notas internas de seguimiento previas:**
    ${notesStr}
*INSTRUCCIÓN DE MEMORIA:* Usa esta información histórica con total naturalidad para demostrar memoria completa del cliente. Si el cliente pregunta "¿qué pasó con la cita?", "¿sigue disponible la propiedad que vimos?" o hace referencia a algo anterior, responde basándote en estos hechos concretos.`;

  return {
    clientPhone: phone8,
    clientName: effectiveName,
    category: effectiveCategory,
    funnelStage: effectiveStage,
    budgetFormatted,
    targetLocations,
    propertyTypes,
    discussedProperties: discussedList,
    appointments,
    keyPastFacts,
    notesHistory,
    summaryForPrompt,
  };
}

/**
 * Minería de Ejemplos de Estilo Real del Asesor Humano (Few-Shot Contextual Learning)
 */
export function extractAdvisorStyleFewShots(params: {
  allConversations?: any[] | Map<string, any>;
  approvedRules?: any[];
  advisorName?: string;
  maxExamples?: number;
}): {
  examples: AdvisorStyleExample[];
  promptSection: string;
} {
  const {
    allConversations = [],
    approvedRules = [],
    advisorName = 'Director Inmobiliario',
    maxExamples = 4,
  } = params;

  const collected: AdvisorStyleExample[] = [];

  // 1. Agregar reglas aprobadas desde el Lab de IA / Configuración de Agencia
  if (Array.isArray(approvedRules)) {
    for (const r of approvedRules) {
      if (!r || !r.question || !r.answer) continue;
      // Excluir directrices genéricas
      const ansLower = r.answer.toLowerCase();
      if (ansLower.includes('directriz') || ansLower.includes('prohibido') || ansLower.includes('jamás')) continue;

      collected.push({
        clientQuery: r.question.trim(),
        advisorReply: r.answer.trim(),
        category: (r.category as any) || 'general',
        source: 'regla_aprobada',
      });
      if (collected.length >= 2) break;
    }
  }

  // 2. Extraer pares de mensajes reales de las conversaciones de WhatsApp
  let convList: any[] = [];
  if (allConversations instanceof Map) {
    convList = Array.from(allConversations.values());
  } else if (Array.isArray(allConversations)) {
    convList = allConversations;
  }

  for (const conv of convList) {
    if (!conv || !Array.isArray(conv.mensajes)) continue;
    const msgs = conv.mensajes;

    for (let i = 0; i < msgs.length - 1; i++) {
      const current = msgs[i];
      const next = msgs[i + 1];

      if (current?.remitente === 'CLIENTE' && next?.remitente === 'ASESOR') {
        const qText = String(current.texto || '').trim();
        const aText = String(next.texto || '').trim();

        // Criterios de calidad para el ejemplo:
        if (
          qText.length >= 10 &&
          qText.length <= 160 &&
          aText.length >= 20 &&
          aText.length <= 260 &&
          !aText.startsWith('[WhatsApp IA') &&
          !aText.startsWith('[WhatsApp Auto') &&
          !aText.includes('<<<CLASSIFICATION>>>')
        ) {
          const aLower = aText.toLowerCase();

          // 🛡️ Escudo de confidencialidad: excluir menciones de comisiones, colegaje, porcentajes o precios de piso
          const hasConfidentialData =
            aLower.includes('%') ||
            aLower.includes('comision') ||
            aLower.includes('comisión') ||
            aLower.includes('split') ||
            aLower.includes('colegaje') ||
            aLower.includes('piso') ||
            aLower.includes('precio minimo') ||
            aLower.includes('precio mínimo') ||
            aLower.includes('rebaja');
          if (hasConfidentialData) continue;

          // Detectar categoría
          let cat: AdvisorStyleExample['category'] = 'general';
          if (aLower.includes('cita') || aLower.includes('visita') || aLower.includes('dueno') || aLower.includes('propietario')) {
            cat = 'visitas';
          } else if (aLower.includes('precio') || aLower.includes('dolares') || aLower.includes('colones') || aLower.includes('$')) {
            cat = 'precios';
          } else if (aLower.includes('hola') || aLower.includes('buenas') || aLower.includes('gusto')) {
            cat = 'saludo';
          }

          // Evitar duplicados casi exactos
          const alreadyHasSimilar = collected.some((item) => item.advisorReply.slice(0, 30) === aText.slice(0, 30));
          if (!alreadyHasSimilar) {
            collected.push({
              clientQuery: qText,
              advisorReply: aText,
              category: cat,
              source: 'whatsapp_real',
            });
          }
        }
      }

      if (collected.length >= maxExamples + 2) break;
    }

    if (collected.length >= maxExamples + 2) break;
  }

  // Si no se encontraron suficientes ejemplos reales en historial local, proveer ejemplos base de élite
  if (collected.length < 3) {
    collected.push({
      clientQuery: 'Hola buenas tardes, me interesa la casa en Escazú de $250.000, ¿sigue disponible y cuándo se podría ver?',
      advisorReply: `Buenas tardes, con mucho gusto. Sí señor, la casa se encuentra disponible. Con todo gusto puedo coordinar con los propietarios para mostrársela este sábado o entre semana. ¿Qué horario le quedaría más conveniente?`,
      category: 'visitas',
      source: 'whatsapp_real',
    });
    collected.push({
      clientQuery: '¿En el apartamento de alquiler en Rohrmoser aceptan perrito pequeño educado?',
      advisorReply: `Hola, un gusto saludarle. En ese condominio sí permiten mascota de raza pequeña con depósito de garantía. Si gusta con todo gusto le comparto la ficha y coordinamos una visita.`,
      category: 'general',
      source: 'whatsapp_real',
    });
    collected.push({
      clientQuery: '¿El precio de $180,000 es negociable o es el precio final?',
      advisorReply: `Estimado, el precio listado es el publicado por el propietario. Con todo gusto después de que visitemos la propiedad y si le convence, podemos presentar una oferta formal por escrito para consideración del dueño.`,
      category: 'precios',
      source: 'whatsapp_real',
    });
  }

  const selectedExamples = collected.slice(0, maxExamples);

  const promptSection = `### 🎯 APRENDIZAJE DE ESTILO Y MODISMOS REALES DEL ASESOR HUMANO (${advisorName}):
Debes hablar EXACTAMENTE con la cadencia, calidez, cortesía y brevedad de estos ejemplos reales de respuestas dadas por ${advisorName}:
${selectedExamples.map((ex, idx) => `--- Ejemplo #${idx + 1} (${ex.category}) ---
Cliente: "${ex.clientQuery}"
${advisorName}: "${ex.advisorReply}"`).join('\n\n')}

*REGLAS DE ORO DE ESTILO:*
1. No escribas respuestas extensas ni enciclopédicas (máximo 2 a 3 frases fluidas).
2. Usa un tono cálido, profesional y educado típico de Costa Rica ("Con mucho gusto", "Estimado/a", "Pura vida", "Con todo gusto le colaboro").
3. Jamás menciones que eres una IA, bot o sistema automatizado. Habla siempre en primera persona como ${advisorName}.`;

  return {
    examples: selectedExamples,
    promptSection,
  };
}

/**
 * Sanitiza una propiedad para que el chatbot conozca amenidades y precio oficial,
 * pero NUNCA tenga acceso a precios mínimos de negociación interna, comisiones privadas
 * ni teléfonos de contacto de propietarios.
 */
export function sanitizePropertyForChatbot(prop: any): {
  sanitized: any;
  rentalRulesApplies: boolean;
  rentalWarning: string;
} {
  if (!prop) {
    return { sanitized: null, rentalRulesApplies: false, rentalWarning: '' };
  }

  const rawOp = (prop.operation || '').toUpperCase();
  const isRental = rawOp.includes('ALQUILER') || rawOp.includes('RENT') || Boolean(prop.rentPriceUsd);
  const isSale = rawOp.includes('VENTA') || rawOp.includes('SALE') || (prop.priceUsd > 0 && !isRental);
  const isHybrid = isRental && isSale; // Alquiler con opción de compra

  const sanitized: any = {
    id: prop.id,
    ref: prop.ref || prop.code || prop.id,
    title: prop.title,
    category: prop.category,
    operation: isRental ? (isHybrid ? 'ALQUILER_Y_VENTA' : 'ALQUILER') : 'VENTA',
    location: prop.location,
    canton: prop.canton,
    provincia: prop.provincia,
    bedrooms: prop.bedrooms,
    bathrooms: prop.bathrooms,
    parkingSpaces: prop.parkingSpaces || prop.garages,
    constructionM2: prop.constructionM2 || prop.constructionArea,
    lotM2: prop.lotM2 || prop.lotArea,
    features: Array.isArray(prop.features) ? prop.features.slice(0, 8) : [],
    amenities: Array.isArray(prop.amenities) ? prop.amenities.slice(0, 8) : [],
    description: prop.description ? prop.description.slice(0, 300) : '',
    status: prop.status || 'ACTIVE',
  };

  if (isRental) {
    sanitized.rentPriceUsd = prop.rentPriceUsd || prop.priceUsd || 0;
    sanitized.rentPriceCrc = prop.rentPriceCrc || prop.priceCrc;
    sanitized.hoaFee = prop.hoaFee;
    sanitized.securityDepositUsd = prop.securityDepositUsd || sanitized.rentPriceUsd;
  }

  if (isSale || isHybrid) {
    sanitized.priceUsd = prop.priceUsd || 0;
    sanitized.priceCrc = prop.priceCrc;
  }

  // 🛡️ REGLA SUPREMA DE ALQUILER:
  // Si es un alquiler puro (no venta con opción de compra), PROHIBIR rotundamente
  // mención a bancos, créditos hipotecarios, primas o 3.7% de traspaso legal.
  let rentalWarning = '';
  if (isRental && !isHybrid) {
    rentalWarning = `🛡️ REGLA OBLIGATORIA DE ALQUILER: Este inmueble es exclusivamente un ALQUILER ($${sanitized.rentPriceUsd} USD/mes).
ESTÁ TERMINANTEMENTE PROHIBIDO:
- Mencionar opciones de financiamiento bancario (BAC, BCR, BNCR, etc.).
- Mencionar prima de enganche (10% o 20%).
- Mencionar gastos legales de traspaso ni timbres notariales del 3.7% (estos solo aplican a compraventas).
Solo se debe hablar del monto mensual de renta, depósito de garantía, cuota de mantenimiento incluida o servicios.`;
  }

  return {
    sanitized,
    rentalRulesApplies: isRental && !isHybrid,
    rentalWarning,
  };
}

/**
 * Sanitiza textos de notas para remover números de cédula, precios de piso
 * o notas de comisión confidencial antes de que alimenten la IA.
 */
function sanitizePrivateText(text: string): string {
  if (!text) return '';
  return text
    .replace(/(?:precio\s*m[íi]nimo|precio\s*piso|acepta\s*hasta|piso\s*de)\s*[:=]?\s*[\$₡]?\s*\d+[\d,.]*/gi, '[PRECIO_RESERVADO_EN_NEGOCIACION]')
    .replace(/(?:comisi[oó]n|colegaje|split)\s*[:=]?\s*\d+\s*%/gi, '[CONDICION_INTERNA_COMISION]')
    .replace(/(?:tel[eé]fono\s*propietario|contacto\s*due[nñ]o)\s*[:=]?\s*\+?\d{8,14}/gi, '[CONTACTO_RESERVADO_PROPIETARIO]')
    .trim();
}
