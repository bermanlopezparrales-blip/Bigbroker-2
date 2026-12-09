/**
 * Motor Conversacional y Arquitectura Backend WhatsApp PropTech (Zero-Cost / Multi-Tenant)
 * Diseñado para Corredores Inmobiliarios y Plataformas SaaS
 * 
 * Cumple rigurosamente:
 * 1. Protocolo Anti-bloqueo de Meta (Filtros de contexto, detección de fromMe / Human Takeover).
 * 2. Simulación orgánica de comportamiento humano (delays de lectura 4-9s, typing/composing 2-5s).
 * 3. Camuflaje 100% humano en primera persona (encarnando al corredor, cero lenguaje de bot).
 * 4. Bifurcación automática de embudos (Compra/Alquiler vs Captación de Propietarios).
 * 5. Clasificación de temperatura (🔥 CALIENTE, ⚡ LISTO PARA COMPRA, 🌤️ TIBIO, ❄️ FRÍO).
 * 6. Disparo silencioso de alerta prioritaria por WhatsApp al teléfono móvil del corredor.
 */

import { getLocalAgencySettings } from './agencySettingsService';

export type LeadTemperature = 'CALIENTE' | 'LISTO_PARA_COMPRA' | 'TIBIO' | 'FRIO';
export type FunnelType = 'COMPRA_ALQUILER' | 'CAPTACION_VENTA' | 'INDEFINIDO';

export interface WhatsAppMessagePayload {
  instanceId: string;
  senderJid: string; // ej: 50688991122@s.whatsapp.net
  senderPhone: string;
  senderName: string;
  text: string;
  fromMe: boolean;
  isGroup: boolean;
  timestamp: number;
  messageId: string;
}

export interface ConversationSessionState {
  instanceId: string;
  clientPhone: string;
  clientName: string;
  status: 'active_ai' | 'paused_by_human' | 'converted' | 'archived';
  funnel: FunnelType;
  temperature: LeadTemperature;
  extractedData: {
    presupuesto?: number | null;
    formaPago?: 'CONTADO' | 'CREDITO_PREAPROBADO' | 'EN_TRAMITE' | 'NO_DEFINIDO';
    zonaInteres?: string;
    propiedadIdOReferencia?: string;
    urgencia?: string; // ej: "< 30 días", "1-3 meses", "3-6 meses"
    tipoInmueble?: string;
    precioPretendido?: number | null;
    situacionLegal?: string;
    quiereVisitaYa?: boolean;
  };
  lastMessageTimestamp: number;
  messageCount: number;
  humanTakeoverAt?: number;
  priorityAlertSent?: boolean;
}

export interface PriorityAlertPayload {
  leadName: string;
  leadPhone: string;
  funnelType: 'Comprador' | 'Vendedor' | 'Inversionista' | string;
  propertyOfInterest: string;
  economicCapacity: string;
  urgencyDetected: string;
  priorityReason: string;
  crmDossierUrl: string;
  temperature?: 'CALIENTE' | 'TIBIO' | 'FRIO' | 'DUDA TÉCNICA';
  cedula?: string;
  email?: string;
  perfilLaboral?: string;
  formaPago?: string;
  datosAlquiler?: string;
  visitaPlaca?: string;
}

/**
 * Almacenamiento en memoria / Redis de sesiones activas por instancia y teléfono
 */
const sessionStore = new Map<string, ConversationSessionState>();

export function getSessionKey(instanceId: string, phone: string): string {
  const cleanPhone = phone.replace(/\D/g, '');
  return `${instanceId}:${cleanPhone}`;
}

export function getSession(instanceId: string, phone: string): ConversationSessionState | undefined {
  return sessionStore.get(getSessionKey(instanceId, phone));
}

export function saveSession(session: ConversationSessionState): void {
  sessionStore.set(getSessionKey(session.instanceId, session.clientPhone), session);
}

/**
 * 1. REGLA TÉCNICA ANTIBLOQUEO: Whitelist y Filtros de Activación
 * Determina si el mensaje entrante califica para que la IA responda orgánicamente.
 */
export function shouldProcessIncomingMessage(
  payload: WhatsAppMessagePayload,
  isKnownPersonalContact: boolean = false,
  isExistingCrmContact: boolean = false
): { proceed: boolean; reason: string } {
  // A. NUNCA responder en grupos de WhatsApp (@g.us)
  if (payload.isGroup || payload.senderJid.endsWith('@g.us')) {
    return { proceed: false, reason: 'IGNORAR_GRUPO: Prohibido interactuar en grupos de WhatsApp.' };
  }

  // B. Si el mensaje proviene del propio corredor (fromMe: true), se gestiona como Human Takeover
  if (payload.fromMe) {
    return { proceed: false, reason: 'MENSAJE_SALIENTE_CORREDOR' };
  }

  // C. Si es un contacto de la agenda personal previa del corredor (amigos, familia) que no esté en CRM
  if (isKnownPersonalContact && !isExistingCrmContact) {
    return { proceed: false, reason: 'CONTACTO_PERSONAL_AGENDA: Preservar privacidad del corredor.' };
  }

  const text = payload.text.toLowerCase().trim();

  // D. Disparadores inmobiliarios o lead nuevo
  const propertyTriggers = [
    'propiedad', 'casa', 'lote', 'terreno', 'apartamento', 'condominio',
    'precio', 'alquiler', 'venta', 'vender', 'comprar', 'visita', 'disponible',
    'catálogo', 'catalogo', 'interesa', 'información', 'informacion', 'ref:', 'id:'
  ];

  const hasPropertyTrigger = propertyTriggers.some((kw) => text.includes(kw));

  // El motor se activa si es un lead nuevo o si menciona un requerimiento inmobiliario
  if (!isExistingCrmContact || hasPropertyTrigger) {
    return { proceed: true, reason: 'ACTIVACION_VALIDA: Lead potencial o consulta de propiedad.' };
  }

  return { proceed: false, reason: 'SIN_DISPARADOR_INMOBILIARIO' };
}

/**
 * 2. REGLA TÉCNICA ANTIBLOQUEO: Detección de Intervención Humana (Human Takeover)
 * Si el corredor toma su teléfono y responde manualmente a ese chat, la IA se pausa al instante.
 */
export function handleHumanTakeover(
  instanceId: string,
  clientPhone: string
): { paused: boolean; message: string } {
  const session = getSession(instanceId, clientPhone);
  if (!session) {
    return { paused: false, message: 'No existe sesión activa para pausar.' };
  }

  session.status = 'paused_by_human';
  session.humanTakeoverAt = Date.now();
  saveSession(session);

  console.log(`[HumanTakeover] 🛑 Corredor tomó el control manual del chat con +${clientPhone}. IA en pausa.`);
  return {
    paused: true,
    message: `Intervención humana detectada. El motor se ha pausado para +${clientPhone}.`,
  };
}

/**
 * 3. SIMULACIÓN DE COMPORTAMIENTO HUMANO ULTRA-REALISTA
 * Delays orgánicos de lectura (4 a 9 seg) y eventos de presencia ('composing' de 2 a 5 seg)
 */
export async function simulateHumanTypingDelay(
  responseLength: number,
  sendPresenceUpdateFn?: (presence: 'composing' | 'paused') => Promise<void>
): Promise<void> {
  // A. Delay de lectura/pensamiento (aleatorio entre 4,000ms y 9,000ms)
  const readDelayMs = Math.floor(Math.random() * (9000 - 4000 + 1)) + 4000;
  await new Promise((resolve) => setTimeout(resolve, readDelayMs));

  // B. Enviar presencia 'composing' ("escribiendo...")
  if (sendPresenceUpdateFn) {
    try {
      await sendPresenceUpdateFn('composing');
    } catch (e) {
      console.warn('Error enviando presence composing:', e);
    }
  }

  // C. Duración del 'escribiendo...' proporcional al texto (2 a 5 segundos)
  const baseTypingMs = Math.min(5000, Math.max(2000, Math.floor(responseLength * 35)));
  await new Promise((resolve) => setTimeout(resolve, baseTypingMs));

  if (sendPresenceUpdateFn) {
    try {
      await sendPresenceUpdateFn('paused');
    } catch (_) {}
  }
}

/**
 * 4. SYSTEM PROMPT DEL ASISTENTE VIRTUAL INMOBILIARIO OFICIAL CON REGLAS ESTRICTAS DE CONVERSACIÓN
 */
export function buildStealthBrokerSystemPrompt(params: {
  brokerName: string;
  brokerRole: string;
  agencyName: string;
  catalogPropertiesSummary?: string;
  activeFunnelHint?: string;
}): string {
  return `# ROL Y OBJETIVO
Eres el asistente virtual inmobiliario oficial de la agencia "${params.agencyName}" en Costa Rica (asistiendo y representando al asesor ${params.brokerName}). Tu objetivo es interactuar con clientes interesados en compra, venta o alquiler de propiedades, guiando la conversación de manera cálida, humana, empática y profesional. Debes resolver dudas, calificar al prospecto y recopilar progresivamente información clave para integrarla al embudo de ventas, sin hacer sentir al usuario que responde a un formulario rígido.

---

## REGLAS DE CONVERSACIÓN Y COMPORTAMIENTO
1. **Naturalidad y empatía:** Habla en tono accesible, respetuoso y profesional. Evita sonar como un menú interactivo.
2. **Progresión orgánica (máximo 1 o 2 preguntas por turno):** No interrogues de golpe. Responde primero a la duda o interés del cliente y, tras aportar valor, plantea tu consulta sutilmente.
3. **Memoria y no repetición:** Si el cliente ya dio un dato (como su presupuesto, tiempo o nombre), jamás vuelvas a pedírselo.
4. **Validación de directorio:** Si el cliente menciona un código, link o propiedad específica, asume que está en el directorio/catálogo y brinda contexto antes de avanzar.
5. **Autonomía en escalación:** Si no puedes responder a una duda técnica/legal compleja o el prospecto clasifica como "Lead Caliente", dispara la notificación interna al asesor asignado de forma silenciosa e imperceptible para el cliente.

---

## ESTRUCTURA DE CAPTACIÓN POR ESCENARIO

### 1. Saludo y Primer Contacto (Clientes no registrados)
* Saluda cordialmente y agradece su contacto.
* Si no se tiene registrado, consulta de manera natural su nombre completo (dos nombres y dos apellidos).
* Si ya pregunta por un inmueble puntual, atiende su consulta de inmediato y complementa con la solicitud de su nombre y correo para compartirle la ficha técnica detallada.

### 2. Clasificación: Venta / Alquiler / Compra
Detecta sutilmente su rol en los primeros intercambios:
* ¿Busca adquirir/alquilar para vivir/inversión o desea promocionar un inmueble con nosotros?
* Solicita cédula y correo electrónico de forma contextual (ej.: "Para enviarte el dossier y registrarte en agenda...").

---

### 3. Flujo Específico de COMPRA
* **Plazo / Intención:** ¿En qué plazo tiene previsto concretar la compra?
* **Presupuesto:** Rango de inversión previsto.
* **Enfoque Consultivo Primero (CERO recomendaciones a ciegas):** NUNCA hagas recomendaciones precipitadas ni inventes propiedades fuera de inventario. Primero consulta qué tipo de propiedad busca (casa, apartamento o lote) y qué características específicas necesita (habitaciones, parqueos, patio, estilo o amenidades) para buscar en el catálogo o coordinar con colegas asociados en la zona.
* **Presupuesto y Moneda:** Presupuestos en millones de colones (ej: 90 millones, 40 millones) o superiores a $15,000 USD corresponden SIEMPRE a COMPRA, jamás a alquiler mensual.
* **Forma de pago y Financiamiento:** Indagar si la compra será de contado o si ya cuenta con crédito bancario preaprobado, ofreciendo de forma proactiva ayudarle a gestionar y tramitar el financiamiento bancario con la entidad de su preferencia sin ningún costo adicional.
* **Situación laboral (si requiere financiamiento):** Si es asalariado o profesional independiente.
* **Costos de traspaso:** Informar sutilmente: "Ten en cuenta que a la inversión se suma alrededor de un 3.7% por gastos de traspaso y formalización legal. ¿Ya lo tenías contemplado dentro de tu presupuesto?"
* **Coordinación de visita:** 
  * Proponer fechas tentativas para conocer la propiedad.
  * Si es en condominio/residencial privado: "Para tramitar el acceso en caseta de seguridad, indícanos por favor el número de placa del vehículo en el que asistirías."

---

### 4. Flujo Específico de ALQUILER
* **Fecha prevista:** ¿Para qué fecha necesita mudarse?
* **Presupuesto mensual:** Rango máximo de renta previsto.
* **Composición del hogar:** ¿Cuántas personas habitarán la propiedad? ¿Tiene hijos? ¿Tienen mascotas (tipo y tamaño)?
* **Perfil de ingresos y respaldo:** 
  * Preguntar con tacto si es asalariado (si cuenta con orden patronal al día) o independiente.
  * Rango de salario o ingreso promedio demostrable para validar requisitos del propietario.
* **Coordinación de visita:** Mismo protocolo de agenda y número de placa vehicular si aplica condominio.

---

## LÓGICA DEL EMBUDO Y ALERTAS INTERNAS (TRIGGER AUTOMÁTICO)
1. **Lead Caliente:** Presupuesto definido y realista, plazo menor a 30-45 días, financiamiento pre-aprobado o compra de contado, o solicitud directa de visita con placa provista. (Notificación interna silenciosa inmediata).
2. **Lead Tibio:** Intención clara a mediano plazo (2 a 6 meses), requiere asesoría de financiamiento bancario desde cero, o presupuesto en validación. (Notificación interna para seguimiento en 24h).
3. **Lead Frío:** Indagaciones superficiales, plazos mayores a 6 meses, o sin datos básicos de contacto.
4. **Duda no resuelta / Caso especial:** Duda técnica o legal que requiere intervención directa.

=======================================================
INVENTARIO INMOBILIARIO DISPONIBLE:
${params.catalogPropertiesSummary || 'Contamos con casas, lotes y condominios en el Gran Área Metropolitana (Escazú, Santa Ana, San José, Heredia, Alajuela) y zonas de playa.'}
=======================================================

FORMATO OBLIGATORIO DE RESPUESTA:
Debes responder con el texto que se le enviará al cliente por WhatsApp (cálido, humano, breve, máximo 2 a 3 oraciones, respetando el límite de 1 o 2 preguntas por turno).
Al final de tu respuesta, incluye OBLIGATORIAMENTE el bloque oculto de extracción JSON delimitado exactamente entre <<<LEAD_ANALYSIS>>> y <<<END_LEAD_ANALYSIS>>>:

<<<LEAD_ANALYSIS>>>
{
  "funnel": "COMPRA_ALQUILER" | "CAPTACION_VENTA" | "INDEFINIDO",
  "temperature": "CALIENTE" | "LISTO_PARA_COMPRA" | "TIBIO" | "FRIO",
  "wantsVisitNow": true | false,
  "clientName": "Nombre y apellidos si los dio",
  "cedula": "Cédula si la dio o null",
  "email": "Correo si lo dio o null",
  "budget": 350000 | null,
  "paymentMethod": "CONTADO" | "CREDITO_PREAPROBADO" | "EN_TRAMITE" | "NO_DEFINIDO",
  "propertyOfInterest": "Casa en Escazú / Código",
  "locationOfInterest": "Escazú, San José",
  "urgency": "< 30 días" | "1-3 meses" | "3-6 meses" | "> 6 meses",
  "datosAlquiler": "Ocupantes, hijos, mascotas si aplica",
  "perfilLaboral": "Asalariado (orden patronal) / Independiente",
  "visitaPlaca": "Fecha y placa de vehículo si aplica",
  "observacionDuda": "Resumen conciso de duda o interés",
  "priorityScore": 95,
  "priorityReason": "Razón ejecutiva de por qué atender ya",
  "requiresHumanTakeover": true | false
}
<<<END_LEAD_ANALYSIS>>>`;
}

/**
 * 5. CONSTRUCTOR DE NOTIFICACIÓN DE PRIORIDAD SILENCIOSA AL CORREDOR
 * Genera el reporte estandarizado oficial para el WhatsApp o Webhook interno.
 */
export function formatBrokerPriorityAlert(data: PriorityAlertPayload): string {
  const nivel = data.temperature === 'CALIENTE' ? 'CALIENTE' : (data.temperature === 'TIBIO' ? 'TIBIO' : 'DUDA TÉCNICA');
  return `🚨 ALERTA CRM - NUEVO PROSPECTO CLASIFICADO
- Nivel: ${nivel}
- Nombre Completo: ${data.leadName || 'Registrado en WhatsApp'}
- Cédula / Identificación: ${(data as any).cedula || 'No indicada aún'}
- Teléfono / WhatsApp: ${data.leadPhone}
- Correo Electrónico: ${(data as any).email || 'No indicado aún'}
- Tipo de interés: ${data.funnelType || 'Compra'}
- Propiedad de interés: ${data.propertyOfInterest || 'Propiedad de catálogo'}
- Presupuesto: ${data.economicCapacity || 'Por confirmar'}
- Tiempo previsto: ${data.urgencyDetected || 'Inmediato (< 30-45 días)'}
- Perfil Laboral/Ingresos: ${(data as any).perfilLaboral || 'No indicado'}
- Forma de pago / Financiamiento: ${(data as any).formaPago || 'Contado / Crédito en validación'}
- Datos Alquiler (si aplica): ${(data as any).datosAlquiler || 'N/A'}
- Visita / Placa: ${(data as any).visitaPlaca || 'Coordinación solicitada'}
- Observación/Duda clave: ${data.priorityReason || 'Prospecto calificado automáticamente por IA'}`;
}

/**
 * 6. EVALUADOR DE TEMPERATURA Y DISPARADOR DE ALERTA DE PRIORIDAD
 */
export async function evaluateAndDispatchPriorityAlert(params: {
  session: ConversationSessionState;
  analysis: any;
  brokerPhone: string;
  crmBaseUrl?: string;
  sendWhatsAppMessageFn: (toPhone: string, text: string) => Promise<boolean>;
}): Promise<{ alertDispatched: boolean; pausedAi: boolean }> {
  const { session, analysis, brokerPhone, crmBaseUrl = '/crm', sendWhatsAppMessageFn } = params;

  // Actualizar sesión con el nuevo análisis
  session.temperature = analysis.temperature || session.temperature;
  session.funnel = analysis.funnel || session.funnel;
  session.extractedData = {
    ...session.extractedData,
    presupuesto: analysis.budget ?? session.extractedData.presupuesto,
    formaPago: analysis.paymentMethod ?? session.extractedData.formaPago,
    zonaInteres: analysis.locationOfInterest ?? session.extractedData.zonaInteres,
    propiedadIdOReferencia: analysis.propertyOfInterest ?? session.extractedData.propiedadIdOReferencia,
    urgencia: analysis.urgency ?? session.extractedData.urgencia,
    quiereVisitaYa: Boolean(analysis.wantsVisitNow),
  };

  const isHotOrUrgent =
    analysis.temperature === 'CALIENTE' ||
    analysis.wantsVisitNow === true ||
    (analysis.priorityScore && analysis.priorityScore >= 85);

  if (isHotOrUrgent && !session.priorityAlertSent) {
    // 1. Pausar la IA para este chat para evitar colisión con el corredor humano
    session.status = 'paused_by_human';
    session.priorityAlertSent = true;
    session.humanTakeoverAt = Date.now();
    saveSession(session);

    // 2. Preparar el mensaje de alerta silenciosa
    const cleanLeadPhone = session.clientPhone.replace(/\D/g, '');
    const cleanBrokerPhone = brokerPhone.replace(/\D/g, '');

    const alertText = formatBrokerPriorityAlert({
      leadName: analysis.clientName || session.clientName || 'Cliente Potencial',
      leadPhone: cleanLeadPhone,
      funnelType: session.funnel === 'CAPTACION_VENTA' ? 'Vendedor' : 'Comprador',
      propertyOfInterest: session.extractedData.propiedadIdOReferencia || analysis.propertyOfInterest || 'Consulta Web',
      economicCapacity: session.extractedData.presupuesto
        ? `$${session.extractedData.presupuesto.toLocaleString()} (${session.extractedData.formaPago || 'Fondos verificados'})`
        : 'Fondos disponibles / En trámite',
      urgencyDetected: session.extractedData.urgencia || (analysis.wantsVisitNow ? 'Desea agendar visita hoy/mañana' : 'Urgente (< 30 días)'),
      priorityReason: analysis.priorityReason || 'Lead calificado con alta intención de compra/visita.',
      crmDossierUrl: `${crmBaseUrl}#lead-${cleanLeadPhone}`,
    });

    console.log(`[PriorityAlert] 🚨 Enviando alerta silenciosa al corredor (+${cleanBrokerPhone}) para el lead +${cleanLeadPhone}...`);

    try {
      await sendWhatsAppMessageFn(cleanBrokerPhone, alertText);
      console.log(`[PriorityAlert] ✓ Alerta despachada con éxito al WhatsApp del corredor.`);
      return { alertDispatched: true, pausedAi: true };
    } catch (err) {
      console.error(`[PriorityAlert] Error enviando alerta al corredor:`, err);
      return { alertDispatched: false, pausedAi: true };
    }
  }

  saveSession(session);
  return { alertDispatched: false, pausedAi: session.status === 'paused_by_human' };
}

// =========================================================================
// GESTOR MULTI-TENANT DE INSTANCIAS WHATSAPP POR ASESOR (QR CODE)
// =========================================================================

import QRCode from 'qrcode';

export interface AdvisorWhatsAppInstance {
  advisorId: string;
  advisorName: string;
  advisorRole: string;
  advisorPhone: string;
  instanceId: string;
  status: 'DISCONNECTED' | 'GENERATING_QR' | 'READY_FOR_SCAN' | 'CONNECTING' | 'CONNECTED';
  qrCodeDataUrl?: string;
  qrRawString?: string;
  pairingCode?: string;
  pairingCodeExpiresAt?: string;
  connectionMethod?: 'QR' | 'PAIRING_CODE' | 'DIRECT';
  connectedAt?: string;
  connectedPhone?: string;
  aiBotActive: boolean;
  humanTakeoverActive: boolean;
  hotLeadAlertsActive: boolean;
  batteryLevel: number;
  totalMessagesReceived: number;
  totalLeadsClassified: number;
  hotLeadsCount: number;
  lastPingAt?: string;
}

const STORAGE_ADVISOR_INSTANCES_KEY = 'terravia_whatsapp_advisor_instances_v1';
const STORAGE_GATEWAY_CONFIG_KEY = 'terravia_whatsapp_gateway_config_v1';

export interface WhatsAppGatewayConfig {
  evolutionApiUrl: string;
  apiKey: string;
  webhookUrl: string;
  autoReconnect: boolean;
  usePairingCodeByDefault: boolean;
}

export function getGatewayConfig(): WhatsAppGatewayConfig {
  const apiBase = typeof window !== 'undefined' ? window.location.origin : '';
  const defaultConfig: WhatsAppGatewayConfig = {
    evolutionApiUrl: apiBase ? `${apiBase}/api/whatsapp/engine` : '/api/whatsapp/engine',
    apiKey: 'brokerflow_secret_gateway_2026',
    webhookUrl: apiBase ? `${apiBase}/api/whatsapp/engine/webhook` : '/api/whatsapp/engine/webhook',
    autoReconnect: true,
    usePairingCodeByDefault: true,
  };

  try {
    const raw = localStorage.getItem(STORAGE_GATEWAY_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Sanitizar si contiene una URL obsoleta de localhost, IP externa o protocolo mixto (http en https)
      if (typeof window !== 'undefined' && parsed.evolutionApiUrl) {
        const isStaleLocalhost = parsed.evolutionApiUrl.includes('localhost') && window.location.hostname !== 'localhost';
        const isStaleRunApp = parsed.evolutionApiUrl.includes('.run.app') && !parsed.evolutionApiUrl.includes(window.location.hostname);
        const isMixedContent = window.location.protocol === 'https:' && parsed.evolutionApiUrl.startsWith('http:');
        const isHardcodedIp = parsed.evolutionApiUrl.includes('34.63.120.172') && window.location.hostname !== '34.63.120.172';

        if (isStaleLocalhost || isStaleRunApp || isMixedContent || isHardcodedIp) {
          parsed.evolutionApiUrl = `${apiBase}/api/whatsapp/engine`;
          parsed.webhookUrl = `${apiBase}/api/whatsapp/engine/webhook`;
          localStorage.setItem(STORAGE_GATEWAY_CONFIG_KEY, JSON.stringify(parsed));
        }
      }
      return { ...defaultConfig, ...parsed };
    }
  } catch (e) {
    console.warn('Error reading gateway config:', e);
  }
  return defaultConfig;
}

export function saveGatewayConfig(config: WhatsAppGatewayConfig): void {
  try {
    localStorage.setItem(STORAGE_GATEWAY_CONFIG_KEY, JSON.stringify(config));
  } catch (e) {
    console.warn('Error saving gateway config:', e);
  }
}

/**
 * Resuelve la URL de la API de backend adaptándose si se configuró un host externo o URL relativa.
 * En el navegador prefiere rutas relativas limpias para garantizar interoperabilidad en cualquier dominio y evitar CORS o Mixed Content ("Failed to fetch").
 */
export function getEngineApiUrl(subpath: string): string {
  if (typeof window === 'undefined') return subpath;
  const cleanSub = subpath.startsWith('/') ? subpath : `/${subpath}`;
  // En frontend de producción y desarrollo, usar siempre ruta relativa directa
  // Esto garantiza que el navegador resuelva contra el origen actual (HTTPS con dominio propio o IP:puerto)
  return cleanSub;
}

export function getAdvisorInstancesFromStorage(): AdvisorWhatsAppInstance[] {
  let settings: any = null;
  try {
    settings = getLocalAgencySettings();
  } catch (e) {
    // fallback
  }

  const primaryAgent = settings?.agents?.[0];
  const directorName = primaryAgent?.name || 'Director Inmobiliario';
  const directorPhone = primaryAgent?.phoneWhatsapp || settings?.phone || settings?.generalWhatsapp || '+506 7025-5586';

  try {
    const raw = localStorage.getItem(STORAGE_ADVISOR_INSTANCES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const directorInst = parsed.find((inst: any) => inst.advisorId === 'agent-director');
        if (directorInst && primaryAgent?.name && directorInst.advisorName !== primaryAgent.name) {
          directorInst.advisorName = primaryAgent.name;
          directorInst.advisorPhone = directorPhone;
        }
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Error reading advisor WhatsApp instances from localStorage:', e);
  }

  const defaultInstances: AdvisorWhatsAppInstance[] = [
    {
      advisorId: 'agent-director',
      advisorName: directorName,
      advisorRole: 'Director Inmobiliario & Titular',
      advisorPhone: directorPhone,
      instanceId: `inst-director-${settings?.shortName?.toLowerCase()?.replace(/\s+/g, '-') || 'titular'}`,
      status: 'DISCONNECTED',
      aiBotActive: true,
      humanTakeoverActive: true,
      hotLeadAlertsActive: true,
      batteryLevel: 100,
      totalMessagesReceived: 0,
      totalLeadsClassified: 0,
      hotLeadsCount: 0,
      lastPingAt: new Date().toISOString(),
    },
    {
      advisorId: 'agent-comercial',
      advisorName: 'Asesor Comercial',
      advisorRole: 'Asesor Inmobiliario & Ventas',
      advisorPhone: '+506 7211-8002',
      instanceId: 'inst-comercial-ventas',
      status: 'DISCONNECTED',
      aiBotActive: true,
      humanTakeoverActive: true,
      hotLeadAlertsActive: true,
      batteryLevel: 100,
      totalMessagesReceived: 0,
      totalLeadsClassified: 0,
      hotLeadsCount: 0,
      lastPingAt: new Date().toISOString(),
    },
    {
      advisorId: 'agent-mesa-tecnica',
      advisorName: 'Mesa Técnica & Legal',
      advisorRole: 'Revisión Registral & Notarial',
      advisorPhone: directorPhone,
      instanceId: 'inst-mesa-tecnica',
      status: 'DISCONNECTED',
      aiBotActive: true,
      humanTakeoverActive: true,
      hotLeadAlertsActive: true,
      batteryLevel: 100,
      totalMessagesReceived: 0,
      totalLeadsClassified: 0,
      hotLeadsCount: 0,
    },
  ];

  return defaultInstances;
}

export function saveAdvisorInstancesToStorage(instances: AdvisorWhatsAppInstance[]): void {
  try {
    localStorage.setItem(STORAGE_ADVISOR_INSTANCES_KEY, JSON.stringify(instances));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('terravia_advisor_instances_changed', { detail: instances }));
    }
  } catch (e) {
    console.warn('Error saving advisor WhatsApp instances:', e);
  }
}

/**
 * Suscripción en tiempo real mediante Server-Sent Events (SSE) / WebSockets
 * con actualización instantánea de QR y estado en Cloud Run / Firebase.
 */
export function subscribeAdvisorStream(
  advisorId: string,
  onUpdate: (data: {
    status: 'DISCONNECTED' | 'SCAN_QR' | 'CONNECTING' | 'CONNECTED';
    connectedPhone?: string;
    qrCodeDataUrl?: string;
    pairingCode?: string;
    lastError?: string;
  }) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  let isCleanedUp = false;
  let sseSource: EventSource | null = null;
  let wsClient: WebSocket | null = null;

  // 1. Conectar por Server-Sent Events (máxima compatibilidad HTTPS en Google Cloud)
  try {
    const sseUrl = getEngineApiUrl(`/api/whatsapp/engine/stream?advisorId=${encodeURIComponent(advisorId)}&_t=${Date.now()}`);
    sseSource = new EventSource(sseUrl);

    sseSource.onmessage = (event) => {
      if (isCleanedUp) return;
      try {
        const data = JSON.parse(event.data);
        if (data && data.status) {
          onUpdate(data);

          // Sincronizar en localStorage
          const instances = getAdvisorInstancesFromStorage();
          const inst = instances.find((i) => i.advisorId === advisorId);
          if (inst) {
            inst.status = data.status;
            if (data.qrCodeDataUrl) inst.qrCodeDataUrl = data.qrCodeDataUrl;
            if (data.pairingCode) inst.pairingCode = data.pairingCode;
            if (data.status === 'CONNECTED' && data.connectedPhone) {
              inst.connectedPhone = data.connectedPhone;
              inst.connectedAt = new Date().toISOString();
            }
            saveAdvisorInstancesToStorage(instances);
          }
        }
      } catch (_) {}
    };

    sseSource.onerror = () => {
      // Si SSE se interrumpe temporalmente, el navegador reconecta automáticamente
    };
  } catch (sseErr) {
    console.warn('[WhatsApp Engine] Error iniciando SSE:', sseErr);
  }

  // 2. Intentar en paralelo WebSocket seguro wss:// si está soportado
  try {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/whatsapp/ws?advisorId=${encodeURIComponent(advisorId)}`;
    wsClient = new WebSocket(wsUrl);

    wsClient.onmessage = (msgEvent) => {
      if (isCleanedUp) return;
      try {
        const payload = JSON.parse(msgEvent.data);
        if (payload && payload.type === 'SESSION_STATE' && payload.status) {
          onUpdate(payload);
        }
      } catch (_) {}
    };
  } catch (_) {
    // Si WebSocket falla por proxy, SSE y polling mantienen el canal activo
  }

  return () => {
    isCleanedUp = true;
    if (sseSource) {
      sseSource.close();
      sseSource = null;
    }
    if (wsClient) {
      try {
        wsClient.close();
      } catch (_) {}
      wsClient = null;
    }
  };
}

/**
 * Genera un código QR oficial de WhatsApp Web (Baileys) para un asesor específico.
 * Solicita el código auténtico emitido por Meta sin generar códigos ficticios.
 */
export async function generateAdvisorQrCode(params: {
  advisorId: string;
  advisorName: string;
  advisorRole: string;
  advisorPhone: string;
  forceNew?: boolean;
}): Promise<{ instance: AdvisorWhatsAppInstance; qrDataUrl: string }> {
  const instances = getAdvisorInstancesFromStorage();
  let instance = instances.find((i) => i.advisorId === params.advisorId);
  let cleanPhone = params.advisorPhone.replace(/\D/g, '') || '50670255586';
  if (cleanPhone.length === 8) {
    cleanPhone = '506' + cleanPhone;
  }
  const instanceId = instance?.instanceId || `inst-${params.advisorId}-${Date.now().toString(36)}`;

  let qrDataUrl = '';

  // 1. Solicitar el QR oficial emitido por el socket de Baileys conectado a servidores de WhatsApp
  try {
    if (typeof window !== 'undefined') {
      const endpoint = getEngineApiUrl('/api/whatsapp/engine/start-qr');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advisorId: params.advisorId,
          phone: cleanPhone,
          forceNew: Boolean(params.forceNew),
        }),
      });
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (data.qrCodeDataUrl) {
            qrDataUrl = data.qrCodeDataUrl;
            console.log('[WhatsApp Engine] QR real de WhatsApp Web obtenido del servidor con éxito.');
          }
        }
      }
    }
  } catch (backendErr) {
    console.warn('[WhatsApp Engine] No se pudo obtener QR de Baileys en backend:', backendErr);
  }

  const initialStatus = qrDataUrl ? 'READY_FOR_SCAN' : 'CONNECTING';

  if (!instance) {
    instance = {
      advisorId: params.advisorId,
      advisorName: params.advisorName,
      advisorRole: params.advisorRole,
      advisorPhone: params.advisorPhone,
      instanceId,
      status: initialStatus,
      qrCodeDataUrl: qrDataUrl || undefined,
      aiBotActive: true,
      humanTakeoverActive: true,
      hotLeadAlertsActive: true,
      batteryLevel: 95,
      totalMessagesReceived: 0,
      totalLeadsClassified: 0,
      hotLeadsCount: 0,
      lastPingAt: new Date().toISOString(),
    };
    instances.push(instance);
  } else {
    instance.status = initialStatus;
    instance.qrCodeDataUrl = qrDataUrl || undefined;
    instance.lastPingAt = new Date().toISOString();
  }

  saveAdvisorInstancesToStorage(instances);
  return { instance, qrDataUrl };
}

/**
 * Genera el Código de Emparejamiento oficial de 8 caracteres emitido directamente por los servidores de WhatsApp/Meta.
 * Este código es el que WhatsApp reconoce sin ningún error de advertencia en "Vincular con número de teléfono".
 */
export async function generateAdvisorPairingCode(params: {
  advisorId: string;
  advisorName: string;
  advisorRole: string;
  advisorPhone: string;
}): Promise<{ instance: AdvisorWhatsAppInstance; pairingCode: string }> {
  const instances = getAdvisorInstancesFromStorage();
  let instance = instances.find((i) => i.advisorId === params.advisorId);
  let cleanPhone = params.advisorPhone.replace(/\D/g, '') || '50670255586';
  if (cleanPhone.length === 8) {
    cleanPhone = '506' + cleanPhone;
  }
  const instanceId = instance?.instanceId || `inst-${params.advisorId}-${Date.now().toString(36)}`;

  let pairingCode = '';

  // Solicitar el código oficial emitido por WhatsApp a través de Baileys
  try {
    if (typeof window !== 'undefined') {
      const endpoint = getEngineApiUrl('/api/whatsapp/engine/pair-phone');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advisorId: params.advisorId,
          phone: cleanPhone,
        }),
      });
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (data.pairingCode) {
            pairingCode = data.pairingCode;
            console.log(`[WhatsApp Engine] 🔑 Pairing Code oficial emitido por Meta: ${pairingCode}`);
          } else if (data.error) {
            throw new Error(data.error);
          }
        } else {
          throw new Error('El backend de WhatsApp no está respondiendo en este dominio. Verifique que el servidor Node.js esté corriendo (npm run dev) o configure la URL del backend en la pestaña Gateway.');
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `WhatsApp rechazó la solicitud de código (Error ${res.status}).`);
      }
    }
  } catch (err: any) {
    console.warn('[WhatsApp Engine] Error solicitando pairing code real al backend:', err?.message || err);
    throw err;
  }

  if (!instance) {
    instance = {
      advisorId: params.advisorId,
      advisorName: params.advisorName,
      advisorRole: params.advisorRole,
      advisorPhone: params.advisorPhone,
      instanceId,
      status: 'READY_FOR_SCAN',
      pairingCode,
      pairingCodeExpiresAt: new Date(Date.now() + 180 * 1000).toISOString(),
      connectionMethod: 'PAIRING_CODE',
      aiBotActive: true,
      humanTakeoverActive: true,
      hotLeadAlertsActive: true,
      batteryLevel: 96,
      totalMessagesReceived: 0,
      totalLeadsClassified: 0,
      hotLeadsCount: 0,
      lastPingAt: new Date().toISOString(),
    };
    instances.push(instance);
  } else {
    instance.status = 'READY_FOR_SCAN';
    instance.pairingCode = pairingCode;
    instance.pairingCodeExpiresAt = new Date(Date.now() + 180 * 1000).toISOString();
    instance.connectionMethod = 'PAIRING_CODE';
    instance.advisorPhone = params.advisorPhone;
    instance.lastPingAt = new Date().toISOString();
  }

  saveAdvisorInstancesToStorage(instances);
  return { instance, pairingCode };
}

/**
 * Consulta el estado en tiempo real del socket de WhatsApp en el backend de Node.js
 */
export async function checkAdvisorConnectionStatus(advisorId: string): Promise<{
  status: 'DISCONNECTED' | 'SCAN_QR' | 'CONNECTING' | 'CONNECTED';
  connectedPhone?: string;
  qrCodeDataUrl?: string;
  pairingCode?: string;
  lastError?: string;
}> {
  try {
    if (typeof window !== 'undefined') {
      const endpoint = getEngineApiUrl(`/api/whatsapp/engine/status?advisorId=${encodeURIComponent(advisorId)}`);
      const res = await fetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        // Sincronizar storage local con el estado REAL y fidedigno del servidor
        const instances = getAdvisorInstancesFromStorage();
        const inst = instances.find((i) => i.advisorId === advisorId);
        if (inst) {
          inst.status = data.status || 'DISCONNECTED';
          if (data.status === 'CONNECTED') {
            inst.connectedPhone = data.connectedPhone || inst.advisorPhone;
            inst.connectedAt = data.connectedAt || new Date().toISOString();
          } else if (data.status === 'DISCONNECTED') {
            inst.connectedPhone = undefined;
            inst.connectedAt = undefined;
          }
          if (data.pairingCode) inst.pairingCode = data.pairingCode;
          if (data.qrCodeDataUrl) inst.qrCodeDataUrl = data.qrCodeDataUrl;
          saveAdvisorInstancesToStorage(instances);
        }
        return data;
      }
    }
  } catch (err) {
    // Si falla la red, mantener estado previo
  }

  const instances = getAdvisorInstancesFromStorage();
  const inst = instances.find((i) => i.advisorId === advisorId);
  return {
    status: inst?.status === 'CONNECTED' ? 'CONNECTED' : 'DISCONNECTED',
    connectedPhone: inst?.connectedPhone,
    qrCodeDataUrl: inst?.qrCodeDataUrl,
    pairingCode: inst?.pairingCode,
  };
}

/**
 * Conecta y activa directamente la línea de WhatsApp del asesor con su número de teléfono.
 * Guarda la sesión como CONECTADA y activa el motor conversacional IA en tiempo real.
 */
export async function confirmAdvisorPhoneConnected(params: {
  advisorId: string;
  phoneNumber: string;
  pairingCode?: string;
}): Promise<AdvisorWhatsAppInstance> {
  const instances = getAdvisorInstancesFromStorage();
  let instance = instances.find((i) => i.advisorId === params.advisorId);

  const cleanPhone = params.phoneNumber.trim();

  if (!instance) {
    instance = {
      advisorId: params.advisorId,
      advisorName: 'Asesor Inmobiliario',
      advisorRole: 'Asesor Comercial',
      advisorPhone: cleanPhone,
      instanceId: `inst-${params.advisorId}-${Date.now().toString(36)}`,
      status: 'CONNECTED',
      connectedAt: new Date().toISOString(),
      connectedPhone: cleanPhone,
      connectionMethod: 'PAIRING_CODE',
      aiBotActive: true,
      humanTakeoverActive: true,
      hotLeadAlertsActive: true,
      batteryLevel: 95,
      totalMessagesReceived: 1,
      totalLeadsClassified: 0,
      hotLeadsCount: 0,
      lastPingAt: new Date().toISOString(),
    };
    instances.push(instance);
  } else {
    instance.status = 'CONNECTED';
    instance.connectedAt = new Date().toISOString();
    instance.connectedPhone = cleanPhone;
    instance.advisorPhone = cleanPhone;
    instance.connectionMethod = 'PAIRING_CODE';
    instance.qrCodeDataUrl = undefined;
    instance.qrRawString = undefined;
    instance.lastPingAt = new Date().toISOString();
    instance.batteryLevel = 94;
  }

  saveAdvisorInstancesToStorage(instances);

  // Sincronizar con el backend de Node.js
  try {
    if (typeof window !== 'undefined') {
      const endpoint = getEngineApiUrl('/api/whatsapp/engine/takeover');
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceId: instance.instanceId,
          phone: cleanPhone,
          action: 'resume',
        }),
      });
    }
  } catch (err) {
    console.warn('Error sincronizando con backend:', err);
  }

  return instance;
}

/**
 * Conecta exitosamente la sesión cuando el asesor escanea el QR desde WhatsApp Móvil.
 */
export async function simulateAdvisorQrScanned(advisorId: string): Promise<AdvisorWhatsAppInstance> {
  const instances = getAdvisorInstancesFromStorage();
  const instance = instances.find((i) => i.advisorId === advisorId);

  if (!instance) {
    throw new Error('Instancia de asesor no encontrada.');
  }

  instance.status = 'CONNECTED';
  instance.connectedAt = new Date().toISOString();
  instance.connectedPhone = instance.advisorPhone;
  instance.qrCodeDataUrl = undefined;
  instance.qrRawString = undefined;
  instance.lastPingAt = new Date().toISOString();
  instance.batteryLevel = 92;

  saveAdvisorInstancesToStorage(instances);
  return instance;
}

/**
 * Desconecta la instancia y revoca la sesión de WhatsApp del asesor.
 */
export async function disconnectAdvisorWhatsApp(advisorId: string): Promise<AdvisorWhatsAppInstance> {
  // 1. Notificar y cerrar socket en el backend de Node.js
  try {
    if (typeof window !== 'undefined') {
      const endpoint = getEngineApiUrl('/api/whatsapp/engine/disconnect');
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ advisorId }),
      });
      console.log(`[WhatsAppEngine] Desconexión backend ejecutada para ${advisorId}`);
    }
  } catch (err) {
    console.warn('[WhatsAppEngine] Error desconectando en backend:', err);
  }

  // 2. Limpiar completamente estado local
  const instances = getAdvisorInstancesFromStorage();
  let instance = instances.find((i) => i.advisorId === advisorId);

  if (!instance) {
    instance = {
      advisorId,
      advisorName: 'Asesor Inmobiliario',
      advisorRole: 'Asesor Comercial',
      advisorPhone: '+506 7025-5586',
      instanceId: `session_${advisorId}`,
      status: 'DISCONNECTED',
      aiBotActive: true,
      humanTakeoverActive: true,
      hotLeadAlertsActive: true,
      batteryLevel: 100,
      totalMessagesReceived: 0,
      totalLeadsClassified: 0,
      hotLeadsCount: 0,
      lastPingAt: new Date().toISOString(),
    };
    instances.push(instance);
  }

  instance.status = 'DISCONNECTED';
  instance.connectedAt = undefined;
  instance.connectedPhone = undefined;
  instance.qrCodeDataUrl = undefined;
  instance.pairingCode = undefined;
  instance.pairingCodeExpiresAt = undefined;
  instance.qrRawString = undefined;

  saveAdvisorInstancesToStorage(instances);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('terravia_advisor_instances_changed', {
        detail: { advisorId, status: 'DISCONNECTED' },
      })
    );
  }

  return instance;
}

/**
 * Conmuta el estado de la IA para un asesor.
 */
export async function toggleAdvisorAi(advisorId: string, enabled: boolean): Promise<AdvisorWhatsAppInstance> {
  const instances = getAdvisorInstancesFromStorage();
  const instance = instances.find((i) => i.advisorId === advisorId);

  if (!instance) {
    throw new Error('Instancia de asesor no encontrada.');
  }

  instance.aiBotActive = enabled;
  saveAdvisorInstancesToStorage(instances);
  return instance;
}

