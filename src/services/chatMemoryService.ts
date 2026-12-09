import {
  collection,
  doc,
  setDoc,
  getDocs,
  getDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
} from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

export interface ConversationMessageRecord {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isVoice?: boolean;
  audioBase64?: string;
}

export interface ExtractedMemoryFacts {
  clientName?: string;
  phone?: string;
  budget?: string;
  preferredLocations: string[];
  propertyTypes: string[];
  operation?: 'Venta' | 'Alquiler';
  discussedProperties: string[];
  keyNotes: string[];
  lastInteractionDate: string;
}

export interface ChatSessionRecord {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ConversationMessageRecord[];
  memory: ExtractedMemoryFacts;
}

const STORAGE_SESSIONS_KEY = 'terravia_ai_chat_sessions_v2';
const STORAGE_ACTIVE_SESSION_ID_KEY = 'terravia_ai_active_session_id_v2';
const STORAGE_LAST_PURGE_KEY = 'terravia_ai_last_memory_purge_ts';

/**
 * Libera memoria y depura almacenamiento de sesiones que tengan más de 24 horas.
 * Se ejecuta automáticamente cada 24 horas y puede ser disparada manualmente por el asesor.
 */
export async function purgeExpiredChatMemoryAndStorage(forceManual: boolean = false): Promise<{ purged: boolean; reason: string }> {
  try {
    const now = Date.now();
    const lastPurgeStr = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_LAST_PURGE_KEY) : null;
    const lastPurge = lastPurgeStr ? parseInt(lastPurgeStr, 10) : 0;
    const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

    if (!forceManual && lastPurge && now - lastPurge < TWENTY_FOUR_HOURS_MS) {
      return { purged: false, reason: 'Ciclo de 24 horas no cumplido aún' };
    }

    if (typeof window !== 'undefined') {
      // 1. Filtrar sesiones de más de 24 horas en almacenamiento local
      const sessions = getLocalSessions();
      const activeId = getActiveSessionId();
      const cleanedSessions = sessions.filter((s) => {
        if (s.id === activeId) return true; // Mantener la sesión activa
        const updatedTs = new Date(s.updatedAt || s.createdAt).getTime();
        return now - updatedTs < TWENTY_FOUR_HOURS_MS;
      });

      saveLocalSessions(cleanedSessions);
      localStorage.setItem(STORAGE_LAST_PURGE_KEY, String(now));
    }

    // 2. Notificar al backend para liberar cachés, RAM y temporales en el servidor
    try {
      await fetch('/api/chat/memory/purge', { method: 'POST' });
    } catch (_) {}

    console.log('[ChatMemory] 🧹 Liberación automática de memoria (24h) ejecutada con éxito.');
    return { purged: true, reason: 'Memoria y almacenamiento de 24 horas depurados exitosamente' };
  } catch (err) {
    console.warn('[ChatMemory] Error en purga de memoria:', err);
    return { purged: false, reason: String(err) };
  }
}

const KNOWN_ZONES = [
  'Santa Ana',
  'Escazú',
  'Rohrmoser',
  'Sabana',
  'San Rafael',
  'Guachipelín',
  'Pozos',
  'Lindora',
  'Piedades',
  'Curridabat',
  'Pinares',
  'Guayabos',
  'San Pedro',
  'Tres Ríos',
  'Moravia',
  'Heredia',
  'Cariari',
  'Belén',
  'Alajuela',
  'La Guácima',
  'Atenas',
];

const KNOWN_TYPES = [
  'Casa en condominio',
  'Casa independiente',
  'Apartamento en torre',
  'Penthouse',
  'Lote residencial',
  'Quinta campestre',
  'Propiedad de lujo',
  'Oficina / Comercial',
];

/**
 * Heuristic extractor to parse memory facts from messages
 */
export function extractMemoryFactsFromMessages(
  messages: ConversationMessageRecord[],
  prevMemory?: ExtractedMemoryFacts
): ExtractedMemoryFacts {
  const memory: ExtractedMemoryFacts = {
    clientName: prevMemory?.clientName,
    phone: prevMemory?.phone,
    budget: prevMemory?.budget,
    preferredLocations: [...(prevMemory?.preferredLocations || [])],
    propertyTypes: [...(prevMemory?.propertyTypes || [])],
    operation: prevMemory?.operation,
    discussedProperties: [...(prevMemory?.discussedProperties || [])],
    keyNotes: [...(prevMemory?.keyNotes || [])],
    lastInteractionDate: new Date().toISOString(),
  };

  const userMessages = messages.filter((m) => m.role === 'user').map((m) => m.text);
  const allText = messages.map((m) => m.text).join(' \n ');

  // Detect Client Name
  for (const text of userMessages) {
    const nameMatch = text.match(/(?:me llamo|mi nombre es|soy|habla)\s+([A-ZÁÉÍÓÚ][a-záéíóú]+(?:\s+[A-ZÁÉÍÓÚ][a-záéíóú]+)?)/i);
    if (nameMatch && nameMatch[1]) {
      const candidate = nameMatch[1].trim();
      if (!['un', 'una', 'el', 'la', 'busco', 'interesado'].includes(candidate.toLowerCase())) {
        memory.clientName = candidate;
        break;
      }
    }
  }

  // Detect Phone
  for (const text of userMessages) {
    const phoneMatch = text.match(/(?:\+?506\s*)?[2678]\d{3}[-\s]?\d{4}/);
    if (phoneMatch) {
      memory.phone = phoneMatch[0].trim();
      break;
    }
  }

  // Detect Budget
  for (const text of userMessages) {
    const budgetMatch = text.match(/(?:\$|USD|dólares|presupuesto de|hasta)\s*([\d,.]+)\s*(?:k|mil|millones|usd)?/i);
    if (budgetMatch) {
      let valStr = budgetMatch[1].replace(/,/g, '');
      let num = parseFloat(valStr);
      if (/k/i.test(budgetMatch[0])) num *= 1000;
      if (/mil/i.test(budgetMatch[0]) && num < 1000) num *= 1000;
      if (/millon/i.test(budgetMatch[0]) && num < 100) num *= 1000000;

      if (!isNaN(num) && num > 10000) {
        memory.budget = `$${num.toLocaleString()} USD`;
      }
    }
  }

  // Detect Zones
  KNOWN_ZONES.forEach((zone) => {
    const regex = new RegExp(`\\b${zone}\\b`, 'i');
    if (regex.test(allText) && !memory.preferredLocations.includes(zone)) {
      memory.preferredLocations.push(zone);
    }
  });

  // Detect Property Types
  if (/apartamento|torre|condo/i.test(allText) && !memory.propertyTypes.includes('Apartamento en torre')) {
    memory.propertyTypes.push('Apartamento en torre');
  }
  if (/casa\s+en\s+condominio/i.test(allText) && !memory.propertyTypes.includes('Casa en condominio')) {
    memory.propertyTypes.push('Casa en condominio');
  } else if (/casa/i.test(allText) && !memory.propertyTypes.includes('Casa')) {
    memory.propertyTypes.push('Casa');
  }
  if (/lote|terreno/i.test(allText) && !memory.propertyTypes.includes('Lote residencial')) {
    memory.propertyTypes.push('Lote residencial');
  }

  // Detect Operation
  if (/alquiler|alquilar|rentar|renta/i.test(allText)) {
    memory.operation = 'Alquiler';
  } else if (/comprar|compra|inversion|inversión|adquirir/i.test(allText)) {
    memory.operation = 'Venta';
  }

  // Extract key constraints / notes
  const notesSet = new Set(memory.keyNotes);
  if (/mascota|perro|gato|pet friendly/i.test(allText)) {
    notesSet.add('Requiere propiedad pet-friendly (acepta mascotas)');
  }
  if (/jard[ií]n|patio/i.test(allText)) {
    notesSet.add('Requiere jardín o patio verde');
  }
  if (/piscina|amenidades|casa club/i.test(allText)) {
    notesSet.add('Interés en condominio con piscina y amenidades');
  }
  if (/cr[eé]dito|hipoteca|banco|bac|bncr/i.test(allText)) {
    notesSet.add('Financiamiento bancario / crédito hipotecario');
  }
  if (/seguridad|24\/7/i.test(allText)) {
    notesSet.add('Seguridad 24/7 y control de acceso');
  }
  memory.keyNotes = Array.from(notesSet);

  return memory;
}

/**
 * Builds a prompt injection section containing remembered facts and conversational history
 */
export function buildMemoryPromptContext(session: ChatSessionRecord | null): string {
  if (!session || session.messages.length === 0) {
    return `=== MEMORIA Y REGISTRO DE CONVERSACIÓN ===
[Primera conversación: Aún no hay historial previo registrado con este usuario. Comienza presentándote cálidamente.]`;
  }

  const { memory, messages } = session;
  const recentExchanges = messages
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Usuario' : 'Copiloto'}: ${m.text}`)
    .join('\n');

  const rememberedFacts: string[] = [];
  if (memory.clientName) rememberedFacts.push(`• Nombre del usuario: ${memory.clientName}`);
  if (memory.phone) rememberedFacts.push(`• Teléfono / WhatsApp: ${memory.phone}`);
  if (memory.budget) rememberedFacts.push(`• Presupuesto conversado: ${memory.budget}`);
  if (memory.preferredLocations.length > 0)
    rememberedFacts.push(`• Zonas de interés recordadas: ${memory.preferredLocations.join(', ')}`);
  if (memory.propertyTypes.length > 0)
    rememberedFacts.push(`• Tipos de propiedad buscados: ${memory.propertyTypes.join(', ')}`);
  if (memory.operation) rememberedFacts.push(`• Tipo de operación: ${memory.operation}`);
  if (memory.keyNotes.length > 0)
    rememberedFacts.push(`• Puntos y preferencias clave: ${memory.keyNotes.join('; ')}`);

  return `=== REGISTRO Y MEMORIA DE CONVERSACIÓN PREVIA (RECUERDO ACTIVO) ===
El usuario ya ha interactuado contigo y este es el resumen de lo conversado previamente:
${rememberedFacts.length > 0 ? rememberedFacts.join('\n') : '• Conversación en curso.'}

ÚLTIMOS INTERCAMBIOS EN MEMORIA:
${recentExchanges}

DIRECTRIZ DE MEMORIA OBLIGATORIA:
- TIENES MEMORIA: Si el usuario te pregunta "¿qué te dije?", "¿te acuerdas de mi presupuesto?", "¿qué casa estábamos viendo?" o hace referencia a algo conversado antes, responde demostrando que lo recuerdas con precisión.
- No vuelvas a preguntar datos que ya te dijo (como presupuesto, zonas o nombre) a menos que sea para confirmar o actualizar.
- En modo voz, sé conciso y natural al hacer mención a temas recordados.`;
}

/**
 * Local storage helpers
 */
export function getLocalSessions(): ChatSessionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_SESSIONS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Error cargando sesiones de memoria local:', err);
    return [];
  }
}

export function saveLocalSessions(sessions: ChatSessionRecord[]): void {
  try {
    localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(sessions));
  } catch (err) {
    console.warn('Error guardando sesiones de memoria local:', err);
  }
}

export function getActiveSessionId(): string | null {
  try {
    return localStorage.getItem(STORAGE_ACTIVE_SESSION_ID_KEY);
  } catch {
    return null;
  }
}

export function setActiveSessionId(id: string): void {
  try {
    localStorage.setItem(STORAGE_ACTIVE_SESSION_ID_KEY, id);
  } catch {}
}

/**
 * Sync entire session to Firestore collection `chat_conversations`
 * CRITICAL: Uses cleanFirestoreData to recursively purge undefined values,
 * preventing "Unsupported field value: undefined" errors in Firestore.
 */
export async function syncSessionToFirestore(session: ChatSessionRecord): Promise<boolean> {
  try {
    if (!session || !session.id) return false;
    const docRef = doc(db, 'chat_conversations', session.id);

    // Sanitize with cleanFirestoreData: strips undefined fields in memory, messages, etc.
    const payload = cleanFirestoreData({
      id: session.id,
      title: session.title || 'Conversación Inmobiliaria',
      createdAt: session.createdAt || new Date().toISOString(),
      updatedAt: session.updatedAt || new Date().toISOString(),
      messagesCount: Array.isArray(session.messages) ? session.messages.length : 0,
      memory: session.memory || {},
      messages: (session.messages || []).map((m) => ({
        id: m.id || `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        role: m.role || 'user',
        text: m.text || '',
        timestamp: m.timestamp || new Date().toISOString(),
        isVoice: !!m.isVoice,
      })),
    });

    await setDoc(docRef, payload, { merge: true });
    return true;
  } catch (err) {
    console.warn('Error sincronizando sesión de chat con Firestore:', err);
    return false;
  }
}

/**
 * Fetch all sessions from Firestore, merges with local sessions, and updates cache
 */
export async function fetchSessionsFromFirestore(): Promise<ChatSessionRecord[]> {
  try {
    const colRef = collection(db, 'chat_conversations');
    let snapshot;
    try {
      const q = query(colRef, orderBy('updatedAt', 'desc'), limit(50));
      snapshot = await getDocs(q);
    } catch {
      // Fallback query if orderBy needs an index or encounters null fields
      snapshot = await getDocs(colRef);
    }

    if (!snapshot || snapshot.empty) {
      return getLocalSessions();
    }

    const remoteSessions: ChatSessionRecord[] = [];
    snapshot.forEach((d) => {
      const data = d.data();
      remoteSessions.push({
        id: data.id || d.id,
        title: data.title || 'Conversación Inmobiliaria',
        createdAt: data.createdAt || new Date().toISOString(),
        updatedAt: data.updatedAt || new Date().toISOString(),
        messages: Array.isArray(data.messages) ? data.messages : [],
        memory: data.memory || {
          preferredLocations: [],
          propertyTypes: [],
          discussedProperties: [],
          keyNotes: [],
          lastInteractionDate: new Date().toISOString(),
        },
      });
    });

    // Merge with local sessions
    const local = getLocalSessions();
    const map = new Map<string, ChatSessionRecord>();
    for (const s of local) {
      map.set(s.id, s);
    }
    for (const r of remoteSessions) {
      const existing = map.get(r.id);
      if (!existing || new Date(r.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
        map.set(r.id, r);
      }
    }

    const merged = Array.from(map.values()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    saveLocalSessions(merged);
    return merged;
  } catch (err) {
    console.warn('Error al cargar sesiones de chat desde Firestore:', err);
    return getLocalSessions();
  }
}

/**
 * Subscribe in real time to Firestore collection `chat_conversations`
 */
export function subscribeChatSessions(
  callback: (sessions: ChatSessionRecord[]) => void
): () => void {
  try {
    const colRef = collection(db, 'chat_conversations');
    const parseSnapshot = (snapshot: any) => {
      if (!snapshot.empty) {
        const remoteSessions: ChatSessionRecord[] = [];
        snapshot.forEach((d: any) => {
          const data = d.data();
          remoteSessions.push({
            id: data.id || d.id,
            title: data.title || 'Conversación Inmobiliaria',
            createdAt: data.createdAt || new Date().toISOString(),
            updatedAt: data.updatedAt || new Date().toISOString(),
            messages: Array.isArray(data.messages) ? data.messages : [],
            memory: data.memory || {
              preferredLocations: [],
              propertyTypes: [],
              discussedProperties: [],
              keyNotes: [],
              lastInteractionDate: new Date().toISOString(),
            },
          });
        });

        // Merge with local sessions
        const local = getLocalSessions();
        const map = new Map<string, ChatSessionRecord>();
        for (const s of local) map.set(s.id, s);
        for (const r of remoteSessions) {
          const existing = map.get(r.id);
          if (!existing || new Date(r.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
            map.set(r.id, r);
          }
        }
        const merged = Array.from(map.values()).sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        saveLocalSessions(merged);
        callback(merged);
      } else {
        callback(getLocalSessions());
      }
    };

    let unsubscribe: () => void = () => {};

    try {
      const q = query(colRef, orderBy('updatedAt', 'desc'), limit(50));
      unsubscribe = onSnapshot(
        q,
        parseSnapshot,
        (err) => {
          console.warn('Advertencia en escucha de sesiones Firestore con orderBy, intentando fallback sin orden:', err);
          try {
            unsubscribe = onSnapshot(
              colRef,
              parseSnapshot,
              (err2) => {
                console.warn('Advertencia en escucha fallback de sesiones Firestore:', err2);
                callback(getLocalSessions());
              }
            );
          } catch {
            callback(getLocalSessions());
          }
        }
      );
    } catch {
      unsubscribe = onSnapshot(
        colRef,
        parseSnapshot,
        (err) => {
          console.warn('Advertencia en escucha de sesiones Firestore:', err);
          callback(getLocalSessions());
        }
      );
    }

    return () => {
      try {
        unsubscribe();
      } catch {}
    };
  } catch (err) {
    console.warn('Error iniciando suscripción de chat Firestore:', err);
    callback(getLocalSessions());
    return () => {};
  }
}

/**
 * Delete a session from Firestore and local storage
 */
export async function deleteSessionFromFirestore(sessionId: string): Promise<void> {
  try {
    const docRef = doc(db, 'chat_conversations', sessionId);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Error eliminando sesión de chat en Firestore:', err);
  }

  // Also remove from local storage
  const sessions = getLocalSessions().filter((s) => s.id !== sessionId);
  saveLocalSessions(sessions);
  const activeId = getActiveSessionId();
  if (activeId === sessionId) {
    if (sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    } else {
      createNewChatSession();
    }
  }
}

/**
 * Create a new conversation session and sync to Firestore
 */
export function createNewChatSession(initialTitle?: string): ChatSessionRecord {
  const id = `session-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const newSession: ChatSessionRecord = {
    id,
    title: initialTitle || 'Nueva Conversación Inmobiliaria',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [],
    memory: {
      preferredLocations: [],
      propertyTypes: [],
      discussedProperties: [],
      keyNotes: [],
      lastInteractionDate: new Date().toISOString(),
    },
  };

  const sessions = getLocalSessions();
  saveLocalSessions([newSession, ...sessions]);
  setActiveSessionId(id);

  // Sync to Firestore asynchronously with sanitized data
  syncSessionToFirestore(newSession).catch((e) =>
    console.warn('Firestore new session sync warning:', e)
  );

  return newSession;
}

/**
 * Load active session or create first one
 */
export function getOrCreateActiveSession(): ChatSessionRecord {
  // Disparar purga preventiva automática cada 24 horas en segundo plano
  if (typeof window !== 'undefined') {
    setTimeout(() => {
      purgeExpiredChatMemoryAndStorage(false).catch(() => {});
    }, 1000);
  }

  const sessions = getLocalSessions();
  const activeId = getActiveSessionId();

  if (activeId) {
    const found = sessions.find((s) => s.id === activeId);
    if (found) return found;
  }

  if (sessions.length > 0) {
    setActiveSessionId(sessions[0].id);
    return sessions[0];
  }

  return createNewChatSession();
}

/**
 * Append message to session, update memory, and sync to Firestore & Supabase
 */
export async function appendMessageToSession(
  sessionId: string,
  message: ConversationMessageRecord,
  brandName: string = 'Terravia'
): Promise<ChatSessionRecord> {
  const sessions = getLocalSessions();
  let session = sessions.find((s) => s.id === sessionId);

  if (!session) {
    session = createNewChatSession();
  }

  session.messages.push(message);
  session.updatedAt = new Date().toISOString();

  // Dynamically update title if default and user typed something
  if (
    session.title === 'Nueva Conversación Inmobiliaria' &&
    message.role === 'user' &&
    message.text.length > 3
  ) {
    session.title = message.text.slice(0, 45).trim() + (message.text.length > 45 ? '...' : '');
  }

  // Re-extract memory facts
  session.memory = extractMemoryFactsFromMessages(session.messages, session.memory);

  // Save local
  const updatedSessions = sessions.map((s) => (s.id === session!.id ? session! : s));
  saveLocalSessions(updatedSessions);

  // Sync to Firestore & Supabase in parallel
  syncSessionToFirestore(session).catch((err) =>
    console.warn('Firestore sync error:', err)
  );
  logTurnToSupabase(session, message, brandName).catch((err) =>
    console.warn('Supabase activity log error:', err)
  );

  return session;
}

/**
 * Log individual message to Supabase `mensajes_conversacion` so it reflects in CRM Activity Log
 */
export async function logTurnToSupabase(
  session: ChatSessionRecord,
  message: ConversationMessageRecord,
  brandName: string
): Promise<void> {
  const leadId = session.memory.phone || session.id;
  const direccion = message.role === 'user' ? 'entrante' : 'saliente';
  const prefix = message.isVoice ? '🎙️ [VOZ LIVE API]: ' : '';
  const contenido = `${prefix}${message.text}`;

  // Try direct Supabase if configured
  if (isSupabaseConfigured()) {
    try {
      const client = getSupabaseClient();
      await client.from('mensajes_conversacion').insert([
        {
          lead_id: leadId,
          direccion,
          contenido_mensaje: contenido,
          timestamp: message.timestamp || new Date().toISOString(),
        },
      ]);
    } catch (e) {
      // Fallback through backend proxy
      await logToBackendProxy(leadId, direccion, contenido);
    }
  } else {
    // Post to backend proxy
    await logToBackendProxy(leadId, direccion, contenido);
  }
}

async function logToBackendProxy(leadId: string, direccion: string, contenido: string): Promise<void> {
  try {
    await fetch('/api/supabase/activity-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lead_id: leadId,
        direccion,
        contenido_mensaje: contenido,
      }),
    });
  } catch (err) {
    // Non-blocking log failure
  }
}

/**
 * Export conversation transcript to clean text
 */
export function exportSessionTranscript(session: ChatSessionRecord): string {
  const lines: string[] = [];
  lines.push(`================================================================`);
  lines.push(`REGISTRO DE CONVERSACIÓN: ${session.title.toUpperCase()}`);
  lines.push(`Fecha de inicio: ${new Date(session.createdAt).toLocaleString()}`);
  lines.push(`Última actualización: ${new Date(session.updatedAt).toLocaleString()}`);
  lines.push(`Mensajes totales: ${session.messages.length}`);
  lines.push(`================================================================\n`);

  lines.push(`--- MEMORIA EXTRAÍDA DEL USUARIO ---`);
  if (session.memory.clientName) lines.push(`Nombre: ${session.memory.clientName}`);
  if (session.memory.phone) lines.push(`Teléfono / WhatsApp: ${session.memory.phone}`);
  if (session.memory.budget) lines.push(`Presupuesto: ${session.memory.budget}`);
  if (session.memory.preferredLocations.length > 0)
    lines.push(`Zonas de Interés: ${session.memory.preferredLocations.join(', ')}`);
  if (session.memory.propertyTypes.length > 0)
    lines.push(`Tipos de Propiedad: ${session.memory.propertyTypes.join(', ')}`);
  if (session.memory.keyNotes.length > 0)
    lines.push(`Notas Relevantes: ${session.memory.keyNotes.join('; ')}`);
  lines.push(`------------------------------------\n`);

  lines.push(`--- HISTORIAL CRONOLÓGICO DE MENSAJES ---`);
  session.messages.forEach((m) => {
    const roleTag = m.role === 'user' ? 'USUARIO' : 'COPILOTO AI';
    const voiceTag = m.isVoice ? ' [VOZ 🎙️]' : '';
    lines.push(`[${m.timestamp}] ${roleTag}${voiceTag}:`);
    lines.push(`${m.text}\n`);
  });

  return lines.join('\n');
}
