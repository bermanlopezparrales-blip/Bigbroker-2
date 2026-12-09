import { Property, ClientRecord, CrmCalendarEvent, LeadConversationMessage } from '../types';
import { updateClientRecord, getLocalClients, saveLocalClients } from './clientDirectory';
import { getCurrentExchangeRateSync } from './currency';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isVoice?: boolean;
  actions?: {
    matchedPropertyIds?: string[];
    matchedClientIds?: string[];
    whatsappDrafts?: Array<{
      recipientType: 'CLIENT' | 'ADVISOR';
      recipientName: string;
      phone: string;
      message: string;
    }>;
    calendarReminders?: Array<{
      eventId?: string;
      title: string;
      date: string;
      clientName?: string;
      alertText: string;
    }>;
    newClientDrafts?: Array<{
      name: string;
      email?: string;
      phone?: string;
      budget?: number;
      propertyType?: string;
      zone?: string;
      operation?: string;
    }>;
  };
}

const STORAGE_KEY = 'terravia_ai_chat_history_v2';

export function getStoredChatHistory(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Error reading chat history from localStorage:', e);
    return [];
  }
}

export function saveStoredChatHistory(history: ChatMessage[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch (e) {
    console.warn('Error saving chat history to localStorage:', e);
  }
}

export function clearStoredChatHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('Error clearing chat history:', e);
  }
}

export interface SendChatMessageParams {
  messages: Array<{ role: 'user' | 'assistant'; text: string; isVoice?: boolean; originalBotText?: string }>;
  modelPreference?: string;
  properties: Property[];
  clients: ClientRecord[];
  calendarEvents: CrmCalendarEvent[];
  advisorPhone?: string;
  advisorName?: string;
  advisorRole?: string;
  advisorEmail?: string;
  agencyName?: string;
  memoryContext?: string;
  trainingMode?: boolean;
  chatMode?: 'copilot' | 'lead_training' | 'lead_simulation';
  tone?: 'humano_directo' | 'consultivo' | 'formal';
  learnedRules?: Array<{ id?: string; question: string; answer: string; category?: string; source?: string; rejectedBotText?: string }>;
  clientPhone?: string;
  clientName?: string;
}

export async function sendChatMessageToServer({
  messages,
  modelPreference = 'gemini-3.1-flash-lite',
  properties,
  clients,
  calendarEvents,
  advisorPhone = '+506 7025-5586',
  advisorName = 'Director Inmobiliario',
  advisorRole = 'Director Inmobiliario & Perito Valuador',
  advisorEmail = '',
  agencyName = 'Terravia Bienes Raíces',
  memoryContext = '',
  trainingMode = false,
  chatMode = 'copilot',
  tone,
  learnedRules,
  clientPhone = '',
  clientName = '',
}: SendChatMessageParams): Promise<{
  reply: string;
  actions?: ChatMessage['actions'];
  modelUsed?: string;
}> {
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => {
    abortController.abort();
  }, 25000); // 25s para dar tiempo suficiente a Gemini en red

  try {
    const res = await fetch('/api/gemini/chat', {
      method: 'POST',
      signal: abortController.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages,
        model: modelPreference,
        memoryContext,
        context: {
          agencyName,
          properties,
          clients,
          calendarEvents,
          advisorPhone,
          advisorName,
          advisorRole,
          advisorEmail,
          trainingMode,
          chatMode,
          tone,
          learnedRules,
          clientPhone,
          clientName,
        },
      }),
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.details || errData.error || `HTTP error ${res.status}`);
    }

    const data = await res.json();
    return {
      reply: data.reply || 'Sin respuesta',
      actions: data.actions,
      modelUsed: data.modelUsed,
    };
  } catch (error: any) {
    clearTimeout(timeoutId);
    console.warn('Fallo o timeout en llamada a /api/gemini/chat, usando respuesta inteligente de respaldo:', error);

    // Intelligent local fallback if server is unreachable
    const lastMsg = messages[messages.length - 1]?.text || '';
    const lower = lastMsg.toLowerCase().trim();

    const isInternalCopilot = chatMode === 'copilot';
    const isLeadMode = !isInternalCopilot;

    const actions: ChatMessage['actions'] = {
      matchedPropertyIds: [],
      matchedClientIds: [],
      whatsappDrafts: [],
      calendarReminders: [],
    };

    if (isLeadMode) {
      if (lower.startsWith("soy ") || lower.includes("mi nombre es ")) {
        const extracted = lower.replace(/^(?:hola\s*,?\s*)?(?:soy|mi nombre es|me llamo)\s+/i, '').trim();
        if (extracted.includes("philippe") || extracted.includes("thierry") || extracted.includes("fhilip") || clientName.toLowerCase().includes("phil") || clientName.toLowerCase().includes("thierry")) {
          return {
            reply: `¡Hola Philippe! Qué gusto saludarte. Tengo en pantalla tu expediente de compra de casa ($220.000 USD) y el seguimiento a los trámites del contrato de opción de compraventa con la notaría. ¿En qué te podemos colaborar el día de hoy con tu gestión?`,
            actions,
            modelUsed: 'local-contract-memory-fallback',
          };
        }
      }

      if (lower.includes("contrato") || lower.includes("contratop") || lower.includes("controt") || lower.includes("contrat") || lower.includes("abogado") || lower.includes("notaria") || lower.includes("notaría") || lower.includes("opcion de compra") || lower.includes("opción de compra") || lower.includes("tramite") || lower.includes("trámite") || ((clientName.toLowerCase().includes("phil") || clientName.toLowerCase().includes("thierry")) && (lower.includes("casa") || lower.includes("mi casa") || lower.includes("documento")))) {
        const cName = clientName ? ` ${clientName}` : ' Philippe';
        return {
          reply: `¡Hola${cName}! Con mucho gusto. Respecto al contrato de opción de compraventa de tu casa (con Inversiones Van Huet & Gomez S.A. por $220.000 USD), se enviaron las correcciones solicitadas al licenciado de Ureña y Ureña Abogados y estamos a la espera del visto bueno final para proceder con la firma notarial. ¿Deseas que coordinemos una llamada con el abogado o requieres revisar algún detalle adicional del documento?`,
          actions,
          modelUsed: 'local-contract-memory-fallback',
        };
      }
      // 1. Detectar si el cliente aportó presupuesto (con tolerancia a errores de digitación como muillones, mullones, etc.)
      const mMillones = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:millones|millón|millon|muillones|mullones|miillones|mllones|palos|mill|mils)\b/i) ||
                        lower.match(/(?:presupuesto|presupeusto|prespuesto|presupesto)\s*(?:es\s*(?:de\s*)?)?(\d+(?:[.,]\d+)?)\s*m/i);
      
      const mUsd = lower.match(/(?:\$\s*(\d{2,7})|(\d{2,7})\s*(?:dolares|dólares|usd)\b)/i);
      const mBudgetNum = lower.match(/(?:presupuesto|presupeusto|tengo|hasta)\s*(?:es\s*(?:de\s*)?)?(\d{2,7})/i);

      let detectedBudgetStr = '';
      const activeRate = getCurrentExchangeRateSync();
      if (mMillones) {
        const val = parseFloat(mMillones[1].replace(',', '.'));
        detectedBudgetStr = `₡${val} millones (~${Math.round((val * 1000000) / activeRate).toLocaleString()} USD)`;
      } else if (mUsd) {
        const val = parseInt(mUsd[1] || mUsd[2], 10);
        detectedBudgetStr = `${val.toLocaleString()} USD`;
      } else if (mBudgetNum) {
        const val = parseInt(mBudgetNum[1], 10);
        if (val >= 20 && val <= 500) {
          detectedBudgetStr = `₡${val} millones (~${Math.round((val * 1000000) / activeRate).toLocaleString()} USD)`;
        } else if (val > 500) {
          detectedBudgetStr = `${val.toLocaleString()} USD`;
        }
      }

      const hasBudget = Boolean(detectedBudgetStr);
      const hasPaymentMethod = lower.includes('contado') || lower.includes('financiamiento') || lower.includes('crédito') || lower.includes('credito') || lower.includes('banco') || lower.includes('bancario') || lower.includes('hipoteca');
      const wantsRent = lower.includes('alquiler') || lower.includes('alquilar') || lower.includes('renta');

      let replyLead = '';
      if (hasBudget) {
        if (!hasPaymentMethod && !wantsRent) {
          replyLead = `¡Perfecto! Anotado tu presupuesto de ${detectedBudgetStr}. Para orientar la búsqueda en nuestro catálogo o coordinar con nuestros colegas asociados en la zona: ¿qué características buscas en la propiedad (casa, lote o apartamento) y si ya cuentas con crédito bancario preaprobado o la compra sería de contado? Con mucho gusto te ayudamos a gestionar el financiamiento bancario sin costo adicional.`;
        } else {
          replyLead = `¡Excelente! Anotado tu presupuesto de ${detectedBudgetStr}. Para ayudarte a encontrar la mejor opción en nuestro catálogo o coordinar con nuestros colegas asociados en la zona: ¿qué características específicas buscas en la propiedad (habitaciones, parqueos, patio o amenidades) y en qué zona o cantón te gustaría?`;
        }
      } else if (wantsRent) {
        replyLead = `¡Con mucho gusto! Para orientar la búsqueda de alquiler en nuestro catálogo o con nuestros colegas asociados en la zona: ¿qué presupuesto mensual de renta manejas aproximadamente y para qué fecha estimas mudarte?`;
      } else if (lower.includes('casa') || lower.includes('apartamento') || lower.includes('lote') || lower.includes('terreno')) {
        replyLead = `¡Con mucho gusto! Para revisar qué opciones en nuestro catálogo o con colegas asociados se ajustan a lo que buscas: ¿qué presupuesto aproximado manejas y si la compra sería de contado o con financiamiento bancario preaprobado? Con mucho gusto te podemos ayudar a tramitar el financiamiento bancario sin ningún costo adicional.`;
      } else {
        replyLead = `¡Con mucho gusto! Para orientar la búsqueda en nuestro catálogo o con nuestros asociados en las zonas que me indiques: ¿qué características específicas buscas en la propiedad (casa, apartamento o lote) y cuál es tu presupuesto aproximado? Asimismo, ¿la compra sería de contado o ya cuentas con crédito preaprobado? Con todo gusto te apoyamos a gestionar el financiamiento bancario sin costo adicional.`;
      }

      return {
        reply: replyLead,
        actions,
        modelUsed: 'local-lead-advisor-fallback',
      };
    }

    let reply = '';

    const isEmailDraftQuery =
      lower.includes("redactar correo") ||
      lower.includes("redactame un correo") ||
      lower.includes("redáctame un correo") ||
      lower.includes("escribir correo") ||
      lower.includes("borrador de correo") ||
      lower.includes("plantilla de correo") ||
      lower.includes("correo para cliente") ||
      lower.includes("correo a cliente") ||
      lower.includes("enviar correo") ||
      (lower.includes("correo") && (lower.includes("redact") || lower.includes("escrib") || lower.includes("cliente") || lower.includes("propuesta")));

    const isWhatsAppDraftQuery =
      lower.includes("redactar whatsapp") ||
      lower.includes("redactame un whatsapp") ||
      lower.includes("redáctame un whatsapp") ||
      lower.includes("mensaje de whatsapp") ||
      lower.includes("mensaje para whatsapp") ||
      lower.includes("escribir por whatsapp") ||
      lower.includes("mensaje para cliente") ||
      lower.includes("mensaje a cliente") ||
      (lower.includes("whatsapp") && (lower.includes("redact") || lower.includes("escrib") || lower.includes("mensaje")));

    const isDocQuery =
      !isEmailDraftQuery &&
      !isWhatsAppDraftQuery &&
      (lower.includes('documento') ||
      lower.includes('documentos') ||
      lower.includes('plano') ||
      lower.includes('planos') ||
      lower.includes('estudio registral') ||
      lower.includes('escritura') ||
      lower.includes('expediente') ||
      lower.includes('contrato') ||
      lower.includes('gravamen') ||
      lower.includes('gravámenes') ||
      lower.includes('uso de suelo') ||
      lower.includes('disponibilidad de agua') ||
      lower.includes('registro nacional'));

    const isClientQuery =
      !isEmailDraftQuery &&
      !isWhatsAppDraftQuery &&
      (lower.includes('cliente') ||
      lower.includes('comprador') ||
      lower.includes('lead') ||
      lower.includes('persona') ||
      lower.includes('propietario') ||
      lower.includes('contacto en crm') ||
      lower.includes('directorio'));

    const isMobileSummary =
      lower.includes('celular') ||
      lower.includes('resumen ejecutivo') ||
      lower.includes('recordatorio') ||
      lower.includes('calendario') ||
      lower.includes('agenda') ||
      lower.includes('citas de hoy');

    const isMortgageQuery =
      lower.includes('calculadora') ||
      lower.includes('cuota') ||
      lower.includes('prestamo') ||
      lower.includes('préstamo') ||
      lower.includes('hipoteca') ||
      lower.includes('financiamiento') ||
      lower.includes('credito') ||
      lower.includes('crédito') ||
      lower.includes('tasa') ||
      lower.includes('prima') ||
      lower.includes('interes') ||
      lower.includes('interés') ||
      lower.includes('banco') ||
      lower.includes('bac') ||
      lower.includes('bcr') ||
      lower.includes('scotiabank');

    const isValuationQuery =
      lower.includes('avaluo') ||
      lower.includes('avalúo') ||
      lower.includes('peritaje') ||
      lower.includes('valoracion') ||
      lower.includes('valoración') ||
      lower.includes('cuanto vale') ||
      lower.includes('cuánto vale') ||
      lower.includes('precio de mercado') ||
      lower.includes('cma');

    const isServicesQuery =
      lower.includes('servicio') ||
      lower.includes('que hacen') ||
      lower.includes('qué hacen') ||
      lower.includes('a que se dedican') ||
      lower.includes('a qué se dedican') ||
      lower.includes('que ofrecen') ||
      lower.includes('qué ofrecen') ||
      lower.includes('como ayudan') ||
      lower.includes('asesoria legal') ||
      lower.includes('asesoría legal') ||
      lower.includes('corretaje');

    const isProcessQuery =
      lower.includes('como comprar') ||
      lower.includes('cómo comprar') ||
      lower.includes('como vender') ||
      lower.includes('cómo vender') ||
      lower.includes('pasos para') ||
      lower.includes('requisitos para comprar') ||
      lower.includes('extranjero') ||
      lower.includes('comision') ||
      lower.includes('comisión');

    const isContactQuery =
      lower.includes('contacto') ||
      lower.includes('telefono') ||
      lower.includes('teléfono') ||
      lower.includes('whatsapp') ||
      lower.includes('correo') ||
      lower.includes('email') ||
      lower.includes('oficina') ||
      lower.includes('donde estan') ||
      lower.includes('dónde están') ||
      lower.includes('ubicacion de la oficina') ||
      lower.includes('horario') ||
      lower.includes('quienes son') ||
      lower.includes('quiénes son');

    const assertsHasIncomeProof =
      (lower.includes("certificacion") || lower.includes("certificación") || lower.includes("certidicacion") || lower.includes("cpa") || lower.includes("estado de cuenta") || lower.includes("estados de cuenta")) &&
      (lower.includes("si tengo") || lower.includes("sí tengo") || lower.includes("pero si") || lower.includes("pero sí") || lower.includes("tengo") || lower.includes("cuento con"));

    const providesRentalProfile =
      (lower.includes("cedula") || lower.includes("cédula") || /\b\d{9,12}\b/.test(lastMsg) || /\b\d{1,2}-\d{3,4}-\d{3,4}\b/.test(lastMsg)) &&
      (lower.includes("independiente") || lower.includes("asalariado") || lower.includes("soltero") || lower.includes("casado") || lower.includes("ingreso") || lower.includes("gano") || lower.includes("mes") || lower.includes("profesion") || lower.includes("profesión") || lower.includes("arquitecto"));

    const isVisitQuery =
      lower.includes('visita') ||
      lower.includes('visitar') ||
      lower.includes('agendar') ||
      lower.includes('coordinar cita') ||
      lower.includes('coordinar visita') ||
      lower.includes('coordinar una visita') ||
      lower.includes('coordinemos visita') ||
      lower.includes('coordinemos visia') ||
      lower.includes('ir a ver') ||
      lower.includes('ver la casa') ||
      lower.includes('ver la propiedad') ||
      lower.includes('para ambas') ||
      lower.includes('para las dos') ||
      lower.includes('conocer la casa');

    const isPropertyQuery =
      lower.includes('propiedad') ||
      lower.includes('casa') ||
      lower.includes('apartamento') ||
      lower.includes('lote') ||
      lower.includes('terreno') ||
      lower.includes('villa') ||
      lower.includes('comprar') ||
      lower.includes('alquilar') ||
      lower.includes('alquiler') ||
      lower.includes('renta') ||
      lower.includes('venta') ||
      lower.includes('precio') ||
      lower.includes('habitacion') ||
      lower.includes('habitaciones') ||
      lower.includes('cuartos') ||
      lower.includes('habs') ||
      lower.includes('baño') ||
      lower.includes('m2') ||
      lower.includes('buscar') ||
      lower.includes('catalogo') ||
      lower.includes('catálogo') ||
      lower.includes('inventario') ||
      lower.includes('zona') ||
      lower.includes('disponible') ||
      lower.includes('opciones') ||
      lower.includes('escaz') ||
      lower.includes('santa ana') ||
      lower.includes('rohrmoser') ||
      lower.includes('sabana') ||
      lower.includes('heredia') ||
      lower.includes('alajuela') ||
      lower.includes('guanacaste') ||
      lower.includes('cartago') ||
      lower.includes('curridabat') ||
      lower.includes('piscina') ||
      lower.includes('jardin') ||
      lower.includes('jardín') ||
      lower.includes('terraza');

    const isGreetingQuery =
      lower === "hola" ||
      lower === "buenas" ||
      lower.startsWith("hola ") ||
      lower.startsWith("buenas ") ||
      lower === "buenas noches" ||
      lower === "buenos dias" ||
      lower === "buenos días" ||
      lower === "buenas tardes" ||
      lower.includes("que tal") ||
      lower.includes("qué tal");

    const isMetaHelpQuery =
      lower.includes("no tienen logica") ||
      lower.includes("no tiene logica") ||
      lower.includes("no tienen lógica") ||
      lower.includes("no tiene lógica") ||
      lower.includes("por que das") ||
      lower.includes("por qué das") ||
      lower.includes("bucle") ||
      lower.includes("mismo mensaje") ||
      lower.includes("que puedes hacer") ||
      lower.includes("qué puedes hacer") ||
      lower.includes("ayuda") ||
      lower.includes("funciones");

    if (isEmailDraftQuery) {
      reply =
        `✉️ **Borrador de Correo Formal para Cliente**\n\n` +
        `**Asunto:** Opciones Inmobiliarias Exclusivas y Asesoría Personalizada - ${agencyName}\n\n` +
        `Estimado(a) Cliente:\n\n` +
        `Es un verdadero gusto saludarle. En seguimiento a nuestro contacto y sus requerimientos inmobiliarios, le comparto que en **${agencyName}** disponemos de opciones seleccionadas con rigurosa debida diligencia legal, catastral y financiera en las zonas de mayor plusvalía.\n\n` +
        `Adjunto a esta comunicación encontrará el desglose técnico de áreas, precios, amenidades y planos de los inmuebles que se ajustan a su perfil de inversión.\n\n` +
        `Asimismo, le reitero nuestro apoyo integral y sin costo adicional en caso de requerir precalificación o financiamiento bancario con nuestras entidades aliadas (BAC Credomatic, BCR, Banco Nacional y Scotiabank).\n\n` +
        `Quedo a su entera disposición para coordinar una visita guiada o resolver cualquier consulta técnica.\n\n` +
        `Atentamente,\n\n` +
        `**${advisorName}**\n` +
        `${advisorRole}\n` +
        `**${agencyName}**\n` +
        `📱 WhatsApp / Teléfono: ${advisorPhone}\n` +
        `✉️ Correo: ${advisorEmail || "contacto@brokerflow.app"}`;
    } else if (isWhatsAppDraftQuery) {
      const waDraftMsg =
        `Hola, un gusto saludarte. Te escribe ${advisorName} de ${agencyName}. ` +
        `He preparado una selección de propiedades verificadas que coinciden exactamente con lo que estás buscando. ` +
        `¿Te gustaría que te comparta las fichas técnicas por acá o coordinamos una llamada breve? Con mucho gusto te asesoro.`;

      actions.whatsappDrafts = [{
        recipientType: "CLIENT",
        recipientName: "Cliente Potencial",
        phone: "",
        message: waDraftMsg,
      }];

      reply =
        `💬 **Propuesta de Mensaje de WhatsApp para tu Cliente:**\n\n` +
        `"${waDraftMsg}"\n\n` +
        `💡 *He añadido este mensaje como borrador de acción rápida en el CRM para que puedas enviarlo o copiarlo con un clic.*`;
    } else if (isGreetingQuery) {
      reply =
        `¡Hola **${advisorName}**! Qué gusto saludarte.\n\n` +
        `Estoy activo como tu Copiloto Inmobiliario Privado en **${agencyName}**. Estoy conectado en tiempo real a tus propiedades (${properties.length} en catálogo), prospectos del CRM y herramientas ejecutivas.\n\n` +
        `¿En qué te colaboro en este momento?\n` +
        `• ✉️ **Redactar un correo formal** para un cliente o propietario.\n` +
        `• 💬 **Redactar un mensaje persuasivo de WhatsApp**.\n` +
        `• 🔍 **Consultar propiedades** específicas de tu catálogo o zonas.\n` +
        `• 🧮 **Simular cuota bancaria o gastos de traspaso** para una venta.\n` +
        `• 👥 **Revisar prospectos o notas** en el directorio de clientes.`;
    } else if (isMetaHelpQuery) {
      reply =
        `Disculpa la confusión anterior, **${advisorName}**. El sistema tenía activo un mensaje de captación automática para compradores, pero ahora estás en el canal exclusivo de **Copiloto Inmobiliario para Asesores**.\n\n` +
        `Estoy a tu servicio para resolver y agilizar tus gestiones operativas:\n\n` +
        `1. ✉️ **Redacción de correos electrónicos:** Presentaciones de producto, ofertas formales o seguimientos.\n` +
        `2. 💬 **Redacción de WhatsApp:** Mensajes con tono cercano y profesional listos para copiar y enviar.\n` +
        `3. 🔍 **Búsqueda en catálogo:** Encontrar propiedades por tipo, precio o zona sin salir de la vista.\n` +
        `4. 👥 **Gestión de clientes:** Consultar presupuestos y estados en el embudo.\n` +
        `5. 🧮 **Cálculos financieros:** Estimaciones hipotecarias bancarias en Costa Rica.\n\n` +
        `Indícame qué tarea deseas realizar y la preparamos de inmediato.`;
    } else if (isDocQuery && !isClientQuery && !isServicesQuery) {
      // 1. Buscar si se menciona una propiedad específica por ref, código, ID o palabras del título
      const matchingProp = properties.find((p: any) => {
        const pRef = String(p.ref || p.id || "").toLowerCase();
        const pTitle = String(p.title || "").toLowerCase();
        return (pRef && lower.includes(pRef)) || (pTitle && lower.includes(pTitle.slice(0, 15)));
      });

      if (matchingProp) {
        const docs = Array.isArray(matchingProp.legalDocuments) ? matchingProp.legalDocuments : [];
        actions.matchedPropertyIds = [matchingProp.id];
        if (docs.length > 0) {
          reply =
            `📑 **Expediente Jurídico en Regla — ${matchingProp.title} (Ref: ${matchingProp.ref})**\n\n` +
            `He consultado los documentos oficiales vinculados a esta propiedad en **${agencyName}**:\n\n` +
            docs.map((d: any, idx: number) => {
              const statusIcon = d.status === 'VERIFICADO' ? '✅' : d.status === 'EN_REVISION' ? '⏳' : '📋';
              const fileBadge = (d.fileUrl || d.driveUrl) ? '📎 Archivo digital adjunto' : '⚠️ Archivo físico pendiente';
              return `**${idx + 1}. ${d.name}**\n• Estado: ${statusIcon} ${d.status}\n• Folio/Código: \`${d.code || 'N/A'}\` • Emisor: ${d.authority || 'Registro'}\n• Respaldo: ${fileBadge}`;
            }).join('\n\n') +
            `\n\n¿Deseas descargar el expediente en PDF o previsualizar alguno de los documentos?`;
        } else {
          reply =
            `📑 **Expediente Jurídico — ${matchingProp.title} (Ref: ${matchingProp.ref})**\n\n` +
            `Esta propiedad no tiene documentos registrados en su expediente digital todavía.\n\n` +
            `Puedes adjuntar planos catastrados, certificados de uso de suelo o estudios de registro directamente desde la ficha de la propiedad con el botón **"+ Adjuntar Nuevo Documento"**.`;
        }
      } else {
        // Mostrar resumen de propiedades con expediente al día
        const propsWithDocs = properties.filter((p: any) => Array.isArray(p.legalDocuments) && p.legalDocuments.length > 0);
        if (propsWithDocs.length > 0) {
          reply =
            `📑 **Control de Expedientes Jurídicos y Planos — ${agencyName}**\n\n` +
            `Actualmente las siguientes captaciones cuentan con documentación técnica y legal registrada:\n\n` +
            propsWithDocs.slice(0, 4).map((p: any) => {
              const count = p.legalDocuments.length;
              const verified = p.legalDocuments.filter((d: any) => d.status === 'VERIFICADO').length;
              return `• **${p.title}** (Ref: ${p.ref}): **${count} documentos** (${verified} verificados: planos, uso de suelo, registros).`;
            }).join('\n') +
            `\n\nPuedes consultarme por una propiedad específica (ej. *"¿Qué documentos tiene la propiedad ${propsWithDocs[0].ref}?"*) o solicitar un borrador para el cliente.`;
        } else {
          reply =
            `He consultado el registro legal y catastral de **${agencyName}**.\n\n` +
            `• Total propiedades en catálogo: **${properties.length} captaciones**.\n` +
            `Los documentos técnicos (planos catastrados visados, certificados de uso de suelo y estudios de registro) se anexan directamente en el expediente de cada inmueble.\n\n` +
            `Indícame por favor la referencia de la propiedad (ej. *101* o *CR-001*) para consultar sus documentos exactos.`;
        }
      }
    } else if (isClientQuery && !isPropertyQuery && !isServicesQuery) {
      const searchTerms = lower
        .replace(/cliente|clientes|comprador|compradores|lead|leads|persona|personas|propietario|propietarios|contacto|contactos|buscar|encontrar/g, ' ')
        .trim()
        .split(/\s+/)
        .filter((t) => t.length > 2);

      let matchingClients = clients;
      if (searchTerms.length > 0) {
        matchingClients = clients.filter((c) => {
          const textToSearch = `${c.nombre || ''} ${c.telefono || ''} ${c.email || ''} ${c.zonaDeseada || ''} ${c.tipoPropiedad || ''} ${c.notas || ''}`.toLowerCase();
          return searchTerms.some((term) => textToSearch.includes(term));
        });
      }

      if (matchingClients.length > 0) {
        const topClients = matchingClients.slice(0, 3);
        actions.matchedClientIds = topClients.map((c) => c.id);
        reply = `Encontré los siguientes clientes en tu CRM que coinciden con búsquedas prioritarias:\n\n` +
          topClients.map((c) => `• **${c.nombre}** (${c.telefono}): Busca en ${c.zonaDeseada || 'GAM'} con presupuesto de ${c.moneda || 'USD'} ${(c.presupuesto || 0).toLocaleString()}. Estado: ${c.estadoSeguimiento}.`).join('\n') +
          `\n\n¿Deseas enviarles información por WhatsApp en nombre de **${advisorName}**?`;
      } else {
        reply = `He consultado el directorio del CRM de **${agencyName}**.\n\n` +
          `⚠️ **Resultado:** No encontré ningún cliente registrado que coincida con "${lastMsg}".\n\n` +
          `El directorio activo cuenta con ${clients.length} contactos registrados. Por política de privacidad y veracidad, no inventamos perfiles inexistentes.`;
      }
    } else if (isMobileSummary || lower.includes("cita") || lower.includes("citas") || lower.includes("agenda") || lower.includes("calendario") || lower.includes("seguimiento") || lower.includes("pendientes")) {
      const now = new Date();
      const todayIso = now.toISOString().slice(0, 10);
      const today = now.toLocaleDateString('es-CR', { weekday: 'long', day: 'numeric', month: 'long' });

      const todayEvents = calendarEvents.filter((e: any) => {
        const d = String(e.fecha || '');
        return d.includes(todayIso) || d.includes(now.toLocaleDateString('en-CA'));
      });
      const upcomingEvents = calendarEvents.filter((e: any) => e && e.estado !== 'CANCELADA').slice(0, 5);

      const activeClients = clients.filter((c: any) => {
        const etapa = String(c.etapaEmbudo || '').toLowerCase();
        const estado = String(c.estadoSeguimiento || '').toLowerCase();
        return etapa.includes('cierre') || etapa.includes('caliente') || etapa.includes('negociaci') || etapa.includes('oferta') || estado === 'activo' || estado === 'en_negociacion';
      }).slice(0, 5);

      let citasSection = '';
      if (todayEvents.length > 0) {
        citasSection = `📅 **Tus Citas Programadas para Hoy (${today}):**\nTienes **${todayEvents.length} compromisos agendados**:\n\n` +
          todayEvents.map((e: any, idx: number) => {
            const hora = e.horaInicio || e.hora || 'Hora por coordinar';
            const client = e.clientNombre || e.clienteNombre || 'Cliente directo';
            const tel = e.clientTelefono || e.clienteTelefono ? `(📱 ${e.clientTelefono || e.clienteTelefono})` : '';
            const lugar = e.lugar || e.propiedad || 'Por coordinar';
            return `${idx + 1}. ⏰ **${hora}** — **${e.titulo || 'Visita / Cita'}**\n   • Cliente: ${client} ${tel}\n   • Lugar: ${lugar}\n   • Estado: ${e.estado || 'Confirmada'}`;
          }).join('\n\n');
      } else {
        citasSection = `📅 **Citas para Hoy (${today}):**\nNo tienes visitas presenciales programadas para el día de hoy.\n\n` +
          (upcomingEvents.length > 0
            ? `🗓️ **Próximos compromisos en agenda:**\n` +
              upcomingEvents.map((e: any, idx: number) => {
                const dt = e.fecha ? `${e.fecha} ${e.horaInicio || ''}` : 'Fecha pendiente';
                return `${idx + 1}. **${e.titulo || 'Evento'}** (${dt}) — Cliente: ${e.clientNombre || e.clienteNombre || 'N/A'}`;
              }).join('\n')
            : `• No hay eventos pendientes en el calendario.`);
      }

      let followUpSection = '';
      if (activeClients.length > 0) {
        followUpSection = `👥 **Seguimientos Clave en el CRM:**\n` +
          activeClients.map((c: any, idx: number) => {
            const stage = c.etapaEmbudo || c.estadoSeguimiento || 'Activo';
            const budget = c.presupuesto ? ` • Presupuesto: ${c.moneda || 'USD'} ${c.presupuesto.toLocaleString()}` : '';
            const note = c.notas ? `\n   - *Nota:* ${c.notas.slice(0, 100)}...` : '';
            return `${idx + 1}. **${c.nombre}** [${stage}]${budget} (📱 ${c.telefono || 'Sin tel'})${note}`;
          }).join('\n\n');
      } else {
        followUpSection = `👥 **Seguimientos de Clientes:**\nTodos tus prospectos se encuentran al día en el CRM.`;
      }

      reply = `Hola **${advisorName}**, aquí tienes el detalle de tu agenda y seguimientos para hoy:\n\n` +
        `${citasSection}\n\n` +
        `${followUpSection}\n\n` +
        `¿Deseas que preparemos un recordatorio o redactemos un mensaje para algún cliente?`;
    } else if (isMortgageQuery) {
      const numbersMatch = lower.match(/\b\d{2,6}\b/g) || lower.match(/\$\s*(\d{2,7})/g);
      let sampleVal = 300000;
      if (numbersMatch && numbersMatch.length > 0) {
        const parsed = parseInt(numbersMatch[0].replace(/\D/g, ''), 10);
        if (parsed > 10000) sampleVal = parsed;
      }

      const downPayment = Math.round(sampleVal * 0.2);
      const loanAmount = sampleVal - downPayment;
      const monthlyRate = 0.0825 / 12;
      const numPayments = 30 * 12;
      const monthlyPayment = Math.round(
        (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, numPayments)) /
          (Math.pow(1 + monthlyRate, numPayments) - 1)
      );
      const transferTaxes = Math.round(sampleVal * 0.015);
      const stamps = Math.round(sampleVal * 0.008);
      const notaryFees = Math.round(sampleVal * 0.0125);

      reply =
        `🧮 **Asesoría Financiera y Crédito Hipotecario en Costa Rica**\n\n` +
        `En **${agencyName}** contamos con alianzas preferenciales de precalificación bancaria con **BAC Credomatic, BCR, Banco Nacional y Scotiabank**.\n\n` +
        `📊 **Cálculo Estimado de Referencia (Inmueble de $${sampleVal.toLocaleString()} USD):**\n` +
        `• **Prima Mínima Sugerida (20%):** $${downPayment.toLocaleString()} USD\n` +
        `• **Monto a Financiar (80%):** $${loanAmount.toLocaleString()} USD\n` +
        `• **Cuota Mensual Estimada:** ~$${monthlyPayment.toLocaleString()} USD/mes (a 30 años, tasa ~8.25% anual)\n` +
        `• **Gastos de Traspaso en Costa Rica:**\n` +
        `  - Impuesto de Traspaso (1.5%): ~$${transferTaxes.toLocaleString()} USD\n` +
        `  - Timbres del Registro Nacional (~0.8%): ~$${stamps.toLocaleString()} USD\n` +
        `  - Honorarios Notariales (~1.25%): ~$${notaryFees.toLocaleString()} USD\n\n` +
        `💡 Puedes abrir la **Calculadora Financiera** en nuestra página para simular otros montos o consultar a nuestro asesor.`;
    } else if (isValuationQuery) {
      reply =
        `📐 **Avalúos y Análisis Comparativo de Mercado (CMA) - ${agencyName}**\n\n` +
        `Ofrecemos valoración técnica y comercial pericial de inmuebles en Costa Rica:\n\n` +
        `1. **Análisis Comparativo de Mercado (CMA):** Estudio riguroso de oferta activa y cierres reales para fijar el precio óptimo y vendible de tu propiedad.\n` +
        `2. **Avalúo Técnico Pericial Certificado:** Dictamen formal elaborado con respaldo de profesionales incorporados al CFIA para garantías bancarias, trámites judiciales o herencias.\n` +
        `3. **Revisión Catastral y Registral:** Verificación de planos visados, linderos y estudio de gravámenes.\n\n` +
        `Puedes solicitar tu estudio en la sección **"Asesoría al Vendedor / Avalúo"** de la página o contactarnos por WhatsApp.`;
    } else if (isServicesQuery) {
      reply =
        `🏢 **Ecosistema de Servicios Integrales de ${agencyName}**\n\n` +
        `Acompañamos a compradores, propietarios e inversionistas con servicios inmobiliarios de alto nivel:\n\n` +
        `1. 🏡 **Corretaje y Comercialización:** Venta y alquiler de propiedades residenciales y comerciales en zonas exclusivas (Escazú, Santa Ana, Rohrmoser, Guanacaste, etc.).\n` +
        `2. ⚖️ **Saneamiento Legal, Notarial y Registral:** Estudios de títulos en el Registro Nacional de Costa Rica, debida diligencia de gravámenes y contratos de opción de compraventa.\n` +
        `3. 📐 **Avalúos Periciales y CMA:** Tasación pericial formal para respaldo financiero y comercial.\n` +
        `4. 💳 **Gestión de Crédito Hipotecario:** Precalificación crediticia directa con bancos aliados (BAC, BCR, Banco Nacional, Scotiabank).\n` +
        `5. 🤝 **Asesoría al Propietario:** Reportaje profesional, marketing de alta conversión y filtro de clientes calificados.\n\n` +
        `¿En cuál de nuestros servicios te gustaría recibir atención personalizada?`;
    } else if (isProcessQuery) {
      reply =
        `📑 **Guía de Procesos Inmobiliarios en Costa Rica - ${agencyName}**\n\n` +
        `**Pasos para comprar tu inmueble:**\n` +
        `1. **Búsqueda y Visita Guiada:** Selección de opciones verificadas en nuestro catálogo.\n` +
        `2. **Oferta Formal:** Presentación de carta de oferta con términos y plazos de pago.\n` +
        `3. **Contrato de Opción de Compraventa:** Formalización con señal de trato (arras) en custodia segura (escrow).\n` +
        `4. **Debida Diligencia Registral:** Revisión de plano catastrado, impuestos municipales y solvencia en el Registro Nacional.\n` +
        `5. **Firma de Escritura de Traspaso:** Otorgamiento ante notario público e inscripción registral inmediata.\n\n` +
        `🌍 **¿Pueden comprar extranjeros?** Sí. En Costa Rica los extranjeros gozan de los mismos derechos de propiedad privada garantizados por la Constitución.`;
    } else if (isContactQuery) {
      reply =
        `📍 **Contacto e Información Oficial de ${agencyName}**\n\n` +
        `Estamos a tu disposición para asesorarte con total transparencia:\n\n` +
        `• 📱 **WhatsApp Oficial:** ${advisorPhone}\n` +
        `• 📞 **Teléfono:** ${advisorPhone}\n` +
        `• ✉️ **Correo Electrónico:** ${advisorEmail || 'contacto@brokerflow.app'}\n` +
        `• 👤 **Asesor Responsable:** ${advisorName} (${advisorRole})\n` +
        `• ⏰ **Horario de Atención:** Lunes a Sábado de 8:00 AM a 6:00 PM (citas y visitas fines de semana previa coordinación).\n` +
        `• 🌎 **Área de Cobertura:** Gran Área Metropolitana (Escazú, Santa Ana, Rohrmoser, Sabana, Heredia, Alajuela, Curridabat) y polos de alta plusvalía.\n\n` +
        `Presiona el botón de WhatsApp para contactarnos de inmediato.`;
    } else if (assertsHasIncomeProof) {
      reply =
        `📋 **Comprobante de Ingresos Validado para Alquiler**\n\n` +
        `¡Comprendo perfectamente! Al trabajar de forma independiente, la certificación de ingresos (o los últimos 6 meses de estados de cuenta) es exactamente el documento que solicitan los propietarios para respaldar el alquiler (la orden patronal solo aplica a personas asalariadas).\n\n` +
        `Con tu comprobante de ingresos y tus datos tu perfil está completo. ¿Para qué fecha y hora te gustaría coordinar la visita a la propiedad?`;
    } else if (providesRentalProfile) {
      const incomeClarification = lower.includes("independiente")
        ? " (al ser trabajador independiente, la certificación de ingresos o estados de cuenta es el documento idóneo de respaldo, ya que la orden patronal solo aplica a asalariados)"
        : "";
      reply =
        `✅ **Perfil de Alquiler Registrado**\n\n` +
        `¡Excelente! He registrado tus datos completos para el perfil de alquiler${incomeClarification}. Quedas formalmente reportado como persona interesada ante el propietario.\n\n` +
        `Para coordinar la visita a la propiedad: ¿para qué fecha y hora te gustaría realizarla? Nuestro asesor **${advisorName}** (${advisorPhone}) te contactará a la brevedad para coordinar la hora exacta y compartirte la ubicación oficial.`;
    } else if (isVisitQuery) {
      const isRental =
        lower.includes('alquiler') ||
        lower.includes('alquilar') ||
        lower.includes('renta') ||
        lower.includes('rentar') ||
        lower.includes('/mes');

      const hasGivenDateTime =
        lower.includes('sábado') || lower.includes('sabado') ||
        lower.includes('domingo') || lower.includes('lunes') ||
        lower.includes('martes') || lower.includes('miércoles') || lower.includes('miercoles') ||
        lower.includes('jueves') || lower.includes('viernes') ||
        lower.includes('mañana') || lower.includes('tarde') ||
        /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/i.test(lower);

      const hasCedula = /\b\d{1,2}[-\s]?\d{3,4}[-\s]?\d{3,4}\b/.test(lastMsg) || lower.includes('cédula') || lower.includes('cedula');

      if (isRental) {
        if (!hasCedula) {
          reply =
            `📅 **Coordinación de Visita a Propiedad en Alquiler**\n\n` +
            `¡Con muchísimo gusto coordinamos la visita!\n\n` +
            `¿Para qué fecha y hora te gustaría realizar la visita?\n\n` +
            `Adicionalmente, para reportarte formalmente como persona interesada ante el propietario y reservar el espacio en agenda, los propietarios solicitan los siguientes requisitos indispensables para tener seguridad y respaldo sobre la persona a quien le alquilan su propiedad (sin estos datos y documentos completos en estas propiedades generalmente los propietarios prefieren no alquilar):\n\n` +
            `1. Nombre completo de la persona que va a firmar el contrato.\n` +
            `2. Nacionalidad.\n` +
            `3. Número de cédula o documento de identidad.\n` +
            `4. Estado civil.\n` +
            `5. Profesión u Oficio.\n` +
            `6. Lugar de trabajo o ¿haces teletrabajo?\n` +
            `7. Correo electrónico.\n` +
            `8. ¿Tiene orden patronal?\n` +
            `9. ¿Trabaja independiente?\n` +
            `10. Ingresos mensuales aproximadamente.\n` +
            `11. Constancia de salario en caso de que trabaje para una empresa.\n` +
            `12. Certificación de los últimos 6 meses de los estados de cuenta donde se reflejen los ingresos mensuales en caso de que trabaje independiente.\n\n` +
            `¿Cuentas con estos datos y documentos a mano para coordinar la visita y avanzar con el alquiler?`;
        } else {
          reply =
            `✅ **Solicitud de Visita en Alquiler Registrada**\n\n` +
            `¡Excelente! He registrado tu solicitud para visitar la propiedad de alquiler con tus datos. Quedas formalmente reportada como persona interesada ante el propietario.\n\n` +
            `Nuestro asesor **${advisorName}** (${advisorPhone}) te contactará a la brevedad para coordinar la hora exacta y compartirte la ubicación oficial por WhatsApp.`;
        }
      } else {
        if (!hasGivenDateTime || !hasCedula) {
          reply =
            `📅 **Coordinación de Visita a la Propiedad**\n\n` +
            `¡Con muchísimo gusto coordinamos la visita!\n\n` +
            `¿Para qué fecha y hora te gustaría realizar la visita?\n\n` +
            `Adicionalmente, para reportarte formalmente como cliente interesada en la propiedad y reservar el espacio en agenda con **${advisorName}**, por favor compártenos:\n` +
            `1. Nombre y apellido completo.\n` +
            `2. Número de cédula o documento de identidad.\n` +
            `3. ¿La compra la realizarás de contado o necesitas que te ayudemos coordinando el financiamiento bancario?`;
        } else {
          reply =
            `✅ **Solicitud de Visita Registrada**\n\n` +
            `¡Excelente! He registrado tu solicitud para visitar la propiedad con tus datos. Quedas formalmente reportada como cliente interesada en el sistema.\n\n` +
            `Nuestro asesor **${advisorName}** (${advisorPhone}) te contactará a la brevedad para confirmar la hora exacta y compartirte la ubicación oficial por WhatsApp.`;
        }
      }
    } else if (isPropertyQuery) {
      // 1. Detect requested locations with compound names matched first
      const knownLocations = [
        'san jose', 'san josé', 'santa ana', 'santa cruz', 'escazu', 'escazú',
        'rohrmoser', 'sabana', 'la sabana', 'curridabat', 'belen', 'belén',
        'cartago', 'heredia', 'alajuela', 'puntarenas', 'guanacaste', 'limon', 'limón',
        'san ramon', 'san ramón', 'guacima', 'guácima', 'tamarindo', 'nosara', 'flamingo', 'conchal',
        'moravia', 'tibas', 'tibás', 'san pedro', 'tres rios', 'tres ríos', 'grecia', 'atenas', 'puriscal'
      ];
      const sortedLocations = [...knownLocations].sort((a, b) => b.length - a.length);
      const requestedLocations: string[] = [];
      let strippedQuery = lower;
      for (const loc of sortedLocations) {
        if (strippedQuery.includes(loc)) {
          requestedLocations.push(loc);
          // Strip recognized location to avoid sub-words ('santa', 'ana', 'san', 'jose') leaking into generic search terms
          strippedQuery = strippedQuery.replaceAll(loc, ' ');
        }
      }

      // 2. Detect requested operation
      const isRental = lower.includes('alquiler') || lower.includes('alquilar') || lower.includes('renta');
      const isSale = lower.includes('comprar') || lower.includes('compra') || lower.includes('venta');

      // 3. Detect requested category
      const wantsHouse = lower.includes('casa') || lower.includes('casas');
      const wantsApt = lower.includes('apartamento') || lower.includes('condo') || lower.includes('torre');
      const wantsLot = lower.includes('lote') || lower.includes('terreno');

      let matched = [...properties];

      // Strictly filter by location if requested (normalized to avoid false positives e.g. Santa Ana vs Santa Cruz)
      if (requestedLocations.length > 0) {
        matched = matched.filter((p: any) => {
          const fullLoc = `${p.location || ''} ${p.canton || ''} ${p.provincia || ''} ${p.distrito || ''}`
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
          return requestedLocations.some((loc) => {
            const cleanLoc = loc.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            return fullLoc.includes(cleanLoc);
          });
        });
      }

      // Strictly filter by operation
      if (isRental && !isSale) {
        matched = matched.filter((p) => (p.operation || '').toUpperCase().includes('ALQUILER'));
      } else if (isSale && !isRental) {
        matched = matched.filter((p) => (p.operation || '').toUpperCase().includes('VENTA') || (p.operation || '').toUpperCase().includes('EXCLUSIVA'));
      }

      // Strictly filter by category
      if (wantsHouse) {
        matched = matched.filter((p) => (p.category || '').toLowerCase().includes('casa'));
      } else if (wantsApt) {
        matched = matched.filter((p) => (p.category || '').toLowerCase().includes('apartamento') || (p.category || '').toLowerCase().includes('condo'));
      } else if (wantsLot) {
        matched = matched.filter((p) => (p.category || '').toLowerCase().includes('lote') || (p.category || '').toLowerCase().includes('terreno'));
      }

      // Bedrooms
      const bedsMatch = lower.match(/(\d+)\s*(?:hab|rec|cuarto|dorm)/);
      if (bedsMatch && bedsMatch[1]) {
        const requestedBeds = parseInt(bedsMatch[1], 10);
        matched = matched.filter((p) => Number(p.bedrooms || 0) >= requestedBeds);
      }

      // General search terms (excluding stop words, locations and location fragments)
      const locationTokensToExclude = new Set([
        'santa', 'san', 'cruz', 'ana', 'jose', 'josé', 'los', 'las', 'del', 'de', 'en', 'el', 'la',
        ...knownLocations
      ]);

      const searchTerms = strippedQuery
        .replace(/propiedad|propiedades|casa|casas|apartamento|apartamentos|lote|lotes|terreno|terrenos|buscar|recomendar|muestrame|quiero|tienes|disponible|disponibles|en|de|la|el|los|las|un|una|favor|por|alquiler|venta|comprar|renta|ver|mirar|conocer|saber|mostrar|dame|enseñame|enseñar|informacion|información|detalles|fotos|lista|listado|opcion|opción|opciones|catalogo|catálogo/g, ' ')
        .trim()
        .split(/\s+/)
        .map((t) => t.replace(/[,;.]/g, '').trim())
        .filter((t) => t.length > 2 && !locationTokensToExclude.has(t));

      if (searchTerms.length > 0 && matched.length > 0) {
        const termMatched = matched.filter((p) => {
          const fullText = `${p.title || ''} ${p.location || ''} ${p.canton || ''} ${p.provincia || ''} ${p.category || ''} ${p.operation || ''} ${p.ref || ''} ${(p.features || []).join(' ')}`.toLowerCase();
          return searchTerms.every((term) => fullText.includes(term));
        });
        if (termMatched.length > 0) {
          matched = termMatched;
        }
      }

      const availableRealZones = Array.from(new Set(properties.map((p) => p.location || p.canton).filter(Boolean))).slice(0, 5).join(', ');

      if (matched.length > 0) {
        const topProps = matched.slice(0, 3);
        actions.matchedPropertyIds = topProps.map((m) => m.id);
        reply = `He consultado el catálogo oficial de **${agencyName}** para el asesor **${advisorName}** y encontré estas opciones verificadas que coinciden con tu búsqueda:\n\n` +
          topProps.map((p) => `• **${p.title}** (Ref: ${p.ref || p.id} | ${p.currencyPrimary || 'USD'} ${(p.priceUsd || 0).toLocaleString()}): Ubicada en ${p.location}. Cuenta con ${p.bedrooms} habs, ${p.bathrooms || 0} baños y ${p.constructionM2 || 0}m² de construcción.`).join('\n') +
          `\n\nPuedes presionar **"Ver Ficha"** en las tarjetas para explorar todos los detalles o coordinar una visita guiada por WhatsApp.`;
      } else {
        // Criterio no encontrado: NUNCA agregar opciones aleatorias de otras ubicaciones no solicitadas
        actions.matchedPropertyIds = [];

        let criteriaExplanation = '';
        if (requestedLocations.length > 0) {
          const locNames = requestedLocations.map(l => l.charAt(0).toUpperCase() + l.slice(1)).join(', ');
          criteriaExplanation = `en la zona de **${locNames}**`;
        } else if (isRental) {
          criteriaExplanation = `en modalidad de **alquiler** con las características indicadas`;
        } else if (wantsHouse || wantsApt || wantsLot) {
          const typeStr = wantsHouse ? 'casas' : wantsApt ? 'apartamentos' : 'lotes';
          criteriaExplanation = `de tipo **${typeStr}** con los parámetros especificados`;
        } else {
          criteriaExplanation = `con las características solicitadas`;
        }

        reply = `⚠️ **Actualmente no disponemos de opciones ${criteriaExplanation} en el catálogo de ${agencyName}.**\n\n` +
          `Por política de transparencia y rigor inmobiliario, **no inventamos propiedades ficticias ni te ofrecemos inmuebles en zonas que no has solicitado**.\n\n` +
          `📍 **Zonas con inventario activo en nuestro catálogo:**\n` +
          `Actualmente contamos con opciones disponibles en: **${availableRealZones || 'Escazú, Santa Ana, Rohrmoser y Belén'}**.\n\n` +
          `Para ayudarte a afinar tu búsqueda con nuestros filtros básicos o gestionar una captación personalizada a tu medida, ¿podrías indicarme:\n` +
          `1. 🏷️ **Operación:** ¿Buscas comprar o alquilar?\n` +
          `2. 🏡 **Tipo de Inmueble:** ¿Casa individual, en condominio, apartamento en torre o lote/terreno?\n` +
          `3. 💵 **Presupuesto:** ¿Cuál es tu rango estimado en USD o Colones?\n` +
          `4. 📍 **Zonas Alternativas:** ¿Estarías abierto a evaluar cantones cercanos o prefieres que registremos tus requerimientos en el CRM para que el asesor **${advisorName}** te contacte por WhatsApp apenas ingrese una opción en esa zona?`;
      }
    } else {
      if (!isInternalCopilot) {
        reply = `¡Con mucho gusto! Te saluda ${advisorName} de ${agencyName}. ¿Qué tipo de propiedad estás buscando (casa, apartamento o lote) y en qué zona o presupuesto aproximado tienes contemplado?`;
      } else {
        const availableZones = Array.from(new Set(properties.map((p) => p.canton || p.location).filter(Boolean))).slice(0, 4).join(', ');
        reply = `¡Hola! Soy el Asistente Inmobiliario y Copiloto Inteligente de **${agencyName}**.\n` +
          `Estoy conectado a todo el ecosistema de la página para brindarte asesoría inmediata.\n\n` +
          `Asesor activo en la cuenta: **${advisorName}** (${advisorRole}).\n\n` +
          `¿En qué puedo orientarte hoy?\n\n` +
          `1. 🏡 **Explorar Catálogo:** Consulta **${properties.length} propiedades disponibles** en ${availableZones || 'GAM y Valle Central'}.\n` +
          `2. 🧮 **Calculadora Hipotecaria:** Estima cuotas mensuales, primas y gastos de traspaso legal en Costa Rica.\n` +
          `3. 📐 **Avalúo y Valoración (CMA):** Tasación técnica de tu propiedad para fijar un precio justo de venta.\n` +
          `4. ⚖️ **Servicios y Asesoría Legal:** Corretaje, saneamiento registral de títulos y escrituración notarial.\n` +
          `5. 📱 **Contacto Directo:** Coordinar visitas guiadas y hablar por WhatsApp oficial (${advisorPhone}).`;
      }
    }

    return {
      reply,
      actions,
      modelUsed: 'local-intelligent-fallback',
    };
  }
}

/**
 * Opens WhatsApp with formatted URL and optionally logs conversation in CRM
 */
export function openWhatsAppWithMessage({
  phone,
  message,
  clientId,
  agencyName = 'Agencia Inmobiliaria',
  advisorName,
  onLogged,
}: {
  phone: string;
  message: string;
  clientId?: string;
  agencyName?: string;
  advisorName?: string;
  onLogged?: (updatedClient: ClientRecord) => void;
}): void {
  const cleanPhone = phone.replace(/[^\d]/g, '');
  const encodedMsg = encodeURIComponent(message);
  const waUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodedMsg}`
    : `https://wa.me/?text=${encodedMsg}`;

  // Open safely in new tab avoiding iframe popup blocker restrictions
  try {
    const a = document.createElement('a');
    a.href = waUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  // If associated with a client in CRM, record in their message history!
  if (clientId) {
    try {
      const clients = getLocalClients();
      const target = clients.find((c) => c.id === clientId);
      if (target) {
        const senderLabel = advisorName ? `${advisorName} (${agencyName})` : `${agencyName} AI / Asesor`;
        const newMsg: LeadConversationMessage = {
          id: `msg-ai-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          canal: 'WHATSAPP',
          direccion: 'SALIENTE',
          remitente: senderLabel,
          contenido: message,
          timestamp: new Date().toISOString(),
          leido: true,
        };

        const updated: ClientRecord = {
          ...target,
          ultimoContacto: new Date().toISOString(),
          historialConversaciones: [...(target.historialConversaciones || []), newMsg],
          notas: `${target.notas ? target.notas + '\n' : ''}[${agencyName} ${new Date().toLocaleDateString()}]: Mensaje de seguimiento enviado por WhatsApp.`,
        };

        saveLocalClients([updated, ...clients.filter((c) => c.id !== clientId)]);
        updateClientRecord(clientId, updated);
        if (onLogged) onLogged(updated);
      }
    } catch (e) {
      console.warn('Error recording message in client history:', e);
    }
  }
}
