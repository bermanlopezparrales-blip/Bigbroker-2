import * as BaileysModule from '@whiskeysockets/baileys';
import type { WASocket } from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';

// Helper de interoperabilidad para resolver makeWASocket y helpers tanto en ESM, CJS y esbuild bundles
const resolveBaileys = () => {
  const m = BaileysModule as any;
  const target = (m.default && typeof m.default === 'object' && m.default.default) ? m.default : m;
  const fn =
    typeof target.makeWASocket === 'function'
      ? target.makeWASocket
      : typeof target.default === 'function'
      ? target.default
      : typeof target === 'function'
      ? target
      : typeof m.makeWASocket === 'function'
      ? m.makeWASocket
      : typeof m.default === 'function'
      ? m.default
      : m;

  return {
    makeWASocket: fn,
    DisconnectReason: target.DisconnectReason || m.DisconnectReason,
    useMultiFileAuthState: target.useMultiFileAuthState || m.useMultiFileAuthState,
    Browsers: target.Browsers || m.Browsers,
    makeCacheableSignalKeyStore: target.makeCacheableSignalKeyStore || m.makeCacheableSignalKeyStore,
    fetchLatestBaileysVersion: target.fetchLatestBaileysVersion || m.fetchLatestBaileysVersion,
    fetchLatestWaWebVersion: target.fetchLatestWaWebVersion || m.fetchLatestWaWebVersion,
  };
};

const {
  makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  Browsers,
  makeCacheableSignalKeyStore,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
} = resolveBaileys();

export interface BaileysInstanceSession {
  advisorId: string;
  instanceId: string;
  phone?: string;
  status: 'DISCONNECTED' | 'SCAN_QR' | 'CONNECTING' | 'CONNECTED';
  qrCodeDataUrl?: string;
  qrRaw?: string;
  pairingCode?: string;
  connectedPhone?: string;
  lastError?: string;
  socket?: WASocket;
  connectedAt?: string;
  batteryLevel?: number;
  isDisconnecting?: boolean;
  qrGeneratedAt?: number;
}

const instancesMap = new Map<string, BaileysInstanceSession>();

// Directorio local de almacenamiento de sesiones
const AUTH_DIR = path.resolve(process.cwd(), process.env.WHATSAPP_AUTH_DIR || 'baileys_auth_sessions');
if (!fs.existsSync(AUTH_DIR)) {
  try {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  } catch (e) {
    console.warn('[WHATSAPP-AUTH] No se pudo crear directorio baileys_auth_sessions:', e);
  }
}

// Suscriptores de cambios de sesión en tiempo real (para SSE y WebSockets)
type SessionChangeListener = (session: BaileysInstanceSession) => void;
const sessionChangeListeners = new Set<SessionChangeListener>();

export type WhatsAppSendOrigin = 'MANUAL_CRM' | 'BOT_AUTO' | 'FOLLOWUP_AUTO' | 'REMINDER_AUTO' | 'ALERT_AUTO';

let botSilentGuardFn: (() => boolean) | null = null;
let outboundBotMessageTracker: ((msgId: string | undefined, text: string) => void) | null = null;

export function registerWhatsAppBotSilentGuard(fn: () => boolean) {
  botSilentGuardFn = fn;
}

export function registerOutboundBotMessageTracker(fn: (msgId: string | undefined, text: string) => void) {
  outboundBotMessageTracker = fn;
}

const inFlightStarts = new Map<string, Promise<BaileysInstanceSession>>();
const reconnectTimers = new Map<string, NodeJS.Timeout>();
const reconnectAttempts = new Map<string, number>();
const lastBackupTimestamps = new Map<string, number>();
const recentRawMessages = new Map<string, any>();
const MAX_RECENT_RAW_MESSAGES = 600;

function rememberRawMessage(msg: any) {
  const id = msg?.key?.id;
  if (!id) return;
  if (recentRawMessages.has(id)) {
    recentRawMessages.delete(id);
  }
  recentRawMessages.set(id, msg);
  if (recentRawMessages.size > MAX_RECENT_RAW_MESSAGES) {
    const oldestKey = recentRawMessages.keys().next().value;
    if (oldestKey) recentRawMessages.delete(oldestKey);
  }
}

function clearReconnectTimer(advisorId: string) {
  const t = reconnectTimers.get(advisorId);
  if (t) {
    clearTimeout(t);
    reconnectTimers.delete(advisorId);
  }
}

function scheduleReconnect(advisorId: string, baseDelayMs: number, fn: () => void) {
  clearReconnectTimer(advisorId);
  const attempt = (reconnectAttempts.get(advisorId) || 0) + 1;
  reconnectAttempts.set(advisorId, attempt);
  const backoffTable = [4000, 8000, 15000, 30000];
  const delay =
    baseDelayMs < 4000 && attempt === 1
      ? baseDelayMs
      : Math.min(30000, Math.max(baseDelayMs, backoffTable[Math.min(attempt - 1, backoffTable.length - 1)]));

  const timer = setTimeout(() => {
    reconnectTimers.delete(advisorId);
    fn();
  }, delay);
  reconnectTimers.set(advisorId, timer);
}

export function subscribeToSessionChanges(listener: SessionChangeListener): () => void {
  sessionChangeListeners.add(listener);
  return () => {
    sessionChangeListeners.delete(listener);
  };
}

function broadcastSessionChange(session: BaileysInstanceSession) {
  for (const listener of sessionChangeListeners) {
    try {
      listener(session);
    } catch (err) {
      console.error('[WHATSAPP-AUTH] Error en listener de sesión:', err);
    }
  }
}

export function getBaileysInstance(advisorId: string): BaileysInstanceSession | undefined {
  return instancesMap.get(advisorId);
}

export type WhatsAppMessageHandler = (advisorId: string, m: any, sock: WASocket) => void | Promise<void>;
export type WhatsAppHistoryHandler = (advisorId: string, messages: any[], sock: WASocket) => void | Promise<void>;
export type WhatsAppMessageUpdateHandler = (advisorId: string, updates: any[], sock: WASocket) => void | Promise<void>;

let registeredMessageHandler: WhatsAppMessageHandler | null = null;
let registeredHistoryHandler: WhatsAppHistoryHandler | null = null;
let registeredMessageUpdateHandler: WhatsAppMessageUpdateHandler | null = null;

export function registerWhatsAppMessageHandler(handler: WhatsAppMessageHandler) {
  registeredMessageHandler = handler;
}

export function registerWhatsAppHistoryHandler(handler: WhatsAppHistoryHandler) {
  registeredHistoryHandler = handler;
}

export function registerWhatsAppMessageUpdateHandler(handler: WhatsAppMessageUpdateHandler) {
  registeredMessageUpdateHandler = handler;
}

export function getAllBaileysInstances(): BaileysInstanceSession[] {
  return Array.from(instancesMap.values()).map((inst) => ({
    advisorId: inst.advisorId,
    instanceId: inst.instanceId,
    phone: inst.phone,
    status: inst.status,
    qrCodeDataUrl: inst.qrCodeDataUrl,
    pairingCode: inst.pairingCode,
    connectedPhone: inst.connectedPhone,
    connectedAt: inst.connectedAt,
    lastError: inst.lastError,
  }));
}

/**
 * Persistencia en Cloud Run / Google Cloud:
 * Si el contenedor reinicia, intentamos restaurar credenciales respaldadas.
 */
function backupSessionToPersistentFile(advisorId: string, sessionDir: string) {
  try {
    const credsPath = path.join(sessionDir, 'creds.json');
    if (fs.existsSync(credsPath)) {
      const credsData = fs.readFileSync(credsPath, 'utf8');
      const parsed = JSON.parse(credsData);
      // SOLO respaldar si la sesión fue efectivamente vinculada (registered === true)
      if (parsed && parsed.registered === true && parsed.me?.id) {
        const backupDir = path.join(AUTH_DIR, 'persistent_backups');
        if (!fs.existsSync(backupDir)) {
          fs.mkdirSync(backupDir, { recursive: true });
        }
        const backupFile = path.join(backupDir, `backup_${advisorId}.json`);
        fs.writeFileSync(backupFile, credsData, 'utf8');
        console.log(`[WHATSAPP-AUTH] 💾 Credenciales de sesión vinculada respaldadas con éxito para ${advisorId}`);
      }
    }
  } catch (err) {
    console.warn(`[WHATSAPP-AUTH] Error respaldando credenciales para ${advisorId}:`, err);
  }
}

function restoreSessionFromPersistentFile(advisorId: string, sessionDir: string) {
  try {
    const credsPath = path.join(sessionDir, 'creds.json');
    if (!fs.existsSync(credsPath)) {
      const backupFile = path.join(AUTH_DIR, 'persistent_backups', `backup_${advisorId}.json`);
      if (fs.existsSync(backupFile)) {
        const data = fs.readFileSync(backupFile, 'utf8');
        const parsed = JSON.parse(data);
        if (parsed && parsed.registered === true && parsed.me?.id) {
          if (!fs.existsSync(sessionDir)) {
            fs.mkdirSync(sessionDir, { recursive: true });
          }
          fs.writeFileSync(credsPath, data, 'utf8');
          console.log(`[WHATSAPP-AUTH] ♻️ Sesión vinculada restaurada desde respaldo persistente para ${advisorId}`);
        } else {
          // Si el archivo de respaldo contiene una sesión no registrada o expirada, eliminarlo
          fs.rmSync(backupFile, { force: true });
        }
      }
    }
  } catch (err) {
    console.warn(`[WHATSAPP-AUTH] Error restaurando sesión persistente para ${advisorId}:`, err);
  }
}

// =========================================================================
// GESTOR DE IDENTIDADES LID <-> TELÉFONO REAL DE WHATSAPP MULTI-DEVICE
// =========================================================================
const LID_MAPPINGS_FILE = path.join(AUTH_DIR, 'cached_lid_mappings.json');
const lidToPhoneMap = new Map<string, string>();
const phoneToLidMap = new Map<string, string>();

try {
  if (fs.existsSync(LID_MAPPINGS_FILE)) {
    const raw = fs.readFileSync(LID_MAPPINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      for (const [l, p] of Object.entries(parsed)) {
        if (typeof p === 'string' && p) {
          lidToPhoneMap.set(l, p);
          phoneToLidMap.set(p, l);
        }
      }
      console.log(`[LID-MAPPINGS] 📂 ${lidToPhoneMap.size} mapeos LID <-> Teléfono cargados desde disco.`);
    }
  }
} catch (e) {
  console.warn('[LID-MAPPINGS] Advertencia leyendo cached_lid_mappings.json:', e);
}

function saveLidMappingsToDisk() {
  try {
    const obj: Record<string, string> = {};
    for (const [l, p] of lidToPhoneMap.entries()) {
      obj[l] = p;
    }
    fs.writeFileSync(LID_MAPPINGS_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch (e) {
    console.error('[LID-MAPPINGS] Error guardando mapeos LID:', e);
  }
}

export function recordLidPhonePair(lid: string, phone: string) {
  if (!lid || !phone) return;
  const cleanLid = String(lid).replace(/@.+/, '').replace(/\D/g, '');
  const cleanPhone = String(phone).replace(/@.+/, '').replace(/\D/g, '');
  // Un LID usualmente tiene 14 o 15 dígitos y no coincide con el número telefónico
  if (cleanLid && cleanPhone && cleanLid !== cleanPhone && cleanPhone.length >= 8 && cleanPhone.length <= 13) {
    lidToPhoneMap.set(cleanLid, cleanPhone);
    phoneToLidMap.set(cleanPhone, cleanLid);
    saveLidMappingsToDisk();
    console.log(`[LID-MAPPINGS] 🔗 Mapeo registrado: LID ${cleanLid} -> Teléfono +${cleanPhone}`);
  }
}

export function recordContactLidMapping(contact: any) {
  if (!contact) return;
  const id = String(contact.id || '');
  const jid = String(contact.jid || '');
  const lid = String(contact.lid || (id.endsWith('@lid') ? id : ''));
  const pn = String(
    contact.phoneNumber ||
      (jid.endsWith('@s.whatsapp.net') ? jid : '') ||
      (id.endsWith('@s.whatsapp.net') ? id : '')
  );
  if (lid && pn) {
    recordLidPhonePair(lid, pn);
  }
}

export function getPhoneForLid(lid: string): string | null {
  const cleanLid = String(lid || '').replace(/@.+/, '').replace(/\D/g, '');
  return lidToPhoneMap.get(cleanLid) || null;
}

export function getLidForPhone(phone: string): string | null {
  const cleanPhone = String(phone || '').replace(/@.+/, '').replace(/\D/g, '');
  return phoneToLidMap.get(cleanPhone) || null;
}

export async function resolveRealPhoneAndJid(
  msg: any,
  sock?: any
): Promise<{ realPhone: string; isLid: boolean; effectiveJid: string }> {
  const key = msg?.key || {};
  const remoteJid = String(key.remoteJid || '');
  const userPart = remoteJid.split('@')[0].split(':')[0];
  let cleanRemote = userPart.replace(/\D/g, '');
  if (cleanRemote.length === 12 && cleanRemote.startsWith('506') && cleanRemote.endsWith('0')) {
    cleanRemote = cleanRemote.slice(0, 11);
  }
  const isLid = remoteJid.endsWith('@lid') || cleanRemote.length > 13;

  // Mapeo prioritario conocido para Philippe (Thierry Fhilip)
  if (cleanRemote === '65464042578004') {
    recordLidPhonePair('65464042578004', '50684888060');
    return { realPhone: '50684888060', isLid: true, effectiveJid: remoteJid };
  }

  // 1. Si no es LID y tiene longitud de teléfono estándar (8 a 13 dígitos)
  if (!isLid && cleanRemote.length >= 8 && cleanRemote.length <= 13) {
    return { realPhone: cleanRemote, isLid: false, effectiveJid: remoteJid };
  }

  // 2. Si es LID o tiene longitud anormal (> 13 dígitos), verificar remoteJidAlt / participantAlt / deviceSentMessage en Baileys
  const altCandidates = [
    key.remoteJidAlt,
    key.participantAlt,
    key.participant,
    msg?.participant,
    msg?.message?.deviceSentMessage?.destinationJid,
  ];
  for (const alt of altCandidates) {
    if (alt && typeof alt === 'string' && alt.includes('@s.whatsapp.net')) {
      const cleanAlt = alt.replace(/@.+/, '').replace(/\D/g, '');
      if (cleanAlt && cleanAlt.length >= 8 && cleanAlt.length <= 13) {
        recordLidPhonePair(remoteJid, cleanAlt);
        return { realPhone: cleanAlt, isLid: true, effectiveJid: remoteJid };
      }
    }
  }

  // 3. Consultar la tabla interna de Baileys signalRepository.lidMapping
  if (sock?.signalRepository?.lidMapping?.getPNForLID) {
    const lidCandidates = remoteJid.endsWith('@lid')
      ? [remoteJid]
      : [remoteJid, ...(cleanRemote ? [`${cleanRemote}@lid`] : [])];
    for (const lidQuery of lidCandidates) {
      try {
        const pn = await sock.signalRepository.lidMapping.getPNForLID(lidQuery);
        if (pn && typeof pn === 'string') {
          const cleanPn = pn.replace(/@.+/, '').replace(/\D/g, '');
          if (cleanPn && cleanPn.length >= 8 && cleanPn.length <= 13) {
            recordLidPhonePair(remoteJid || cleanRemote, cleanPn);
            return { realPhone: cleanPn, isLid: true, effectiveJid: remoteJid };
          }
        }
      } catch (_) {}
    }
  }

  // 4. Consultar nuestro mapa persistente en memoria y disco
  const mappedPhone = getPhoneForLid(remoteJid) || (cleanRemote ? getPhoneForLid(cleanRemote) : null);
  if (mappedPhone) {
    return { realPhone: mappedPhone, isLid: true, effectiveJid: remoteJid };
  }

  // 5. Detectar si el texto del mensaje contiene un número telefónico costarricense o internacional
  const msgObj = msg?.message;
  const rawText =
    msgObj?.conversation ||
    msgObj?.extendedTextMessage?.text ||
    msgObj?.imageMessage?.caption ||
    msgObj?.deviceSentMessage?.message?.conversation ||
    msgObj?.deviceSentMessage?.message?.extendedTextMessage?.text ||
    '';
  const text = String(rawText || '');
  const crPhoneMatch = text.match(/(?:\+?506[\s.-]?)?([24678]\d{3}[\s.-]?\d{4})\b/);
  if (crPhoneMatch && crPhoneMatch[1]) {
    const numDigits = crPhoneMatch[1].replace(/\D/g, '');
    if (numDigits.length === 8) {
      const fullCrPhone = `506${numDigits}`;
      recordLidPhonePair(remoteJid || cleanRemote, fullCrPhone);
      return { realPhone: fullCrPhone, isLid: true, effectiveJid: remoteJid };
    }
  }

  return { realPhone: cleanRemote, isLid: true, effectiveJid: remoteJid };
}

/**
 * Inicia o recupera el socket real de WhatsApp Multi-Device para un asesor
 */
export async function startBaileysForAdvisor(
  advisorId: string,
  targetPhone?: string,
  onMessageReceived?: (msg: any, sock: WASocket) => void,
  forceFresh = false
): Promise<BaileysInstanceSession> {
  if (!forceFresh && inFlightStarts.has(advisorId)) {
    return inFlightStarts.get(advisorId)!;
  }

  let session = instancesMap.get(advisorId);

  // Si ya está conectado y el socket vive, retornarlo de inmediato
  if (!forceFresh && session && session.status === 'CONNECTED' && session.socket) {
    console.log(`[WHATSAPP-AUTH] Sesión activa ya conectada para ${advisorId} (${session.connectedPhone})`);
    return session;
  }

  // Si ya tiene un código QR emitido hace menos de 25 segundos y el socket está esperando escaneo, reutilizarlo
  if (
    !forceFresh &&
    session &&
    session.status === 'SCAN_QR' &&
    session.qrCodeDataUrl &&
    session.socket &&
    session.qrGeneratedAt &&
    Date.now() - session.qrGeneratedAt < 25000
  ) {
    console.log(`[WHATSAPP-AUTH] Reutilizando código QR vigente emitido para ${advisorId}`);
    return session;
  }

  clearReconnectTimer(advisorId);

  const startPromise = (async (): Promise<BaileysInstanceSession> => {
    let currentSession = instancesMap.get(advisorId);
    const instanceId = `session_${advisorId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const sessionDir = path.join(AUTH_DIR, instanceId);

    // Limpiar socket anterior para evitar duplicaciones y colisiones de estado en Baileys
    if (currentSession?.socket) {
      try {
        console.log(`[WHATSAPP-AUTH] Cerrando socket previo de ${advisorId} antes de reconectar...`);
        currentSession.socket.ev.removeAllListeners('connection.update');
        currentSession.socket.ev.removeAllListeners('creds.update');
        currentSession.socket.ev.removeAllListeners('messages.upsert');
        currentSession.socket.ev.removeAllListeners('messages.update');
        currentSession.socket.ev.removeAllListeners('messaging-history.set');
        currentSession.socket.ev.removeAllListeners('contacts.upsert');
        currentSession.socket.ev.removeAllListeners('contacts.update');
        currentSession.socket.ev.removeAllListeners('lid-mapping.update' as any);
        currentSession.socket.end(undefined);
      } catch (_) {}
      currentSession.socket = undefined;
    }

    if (forceFresh) {
      try {
        console.log(`[WHATSAPP-AUTH] [forceFresh=true] Eliminando credenciales anteriores en ${sessionDir}`);
        fs.rmSync(sessionDir, { recursive: true, force: true });
        const backupFile = path.join(AUTH_DIR, 'persistent_backups', `backup_${advisorId}.json`);
        if (fs.existsSync(backupFile)) {
          fs.rmSync(backupFile, { force: true });
        }
      } catch (_) {}
      instancesMap.delete(advisorId);
      currentSession = undefined;
    } else {
      // Si no es forceFresh, verificar si hay respaldo que restaurar
      restoreSessionFromPersistentFile(advisorId, sessionDir);
    }

    if (!currentSession) {
      currentSession = {
        advisorId,
        instanceId,
        phone: targetPhone,
        status: 'CONNECTING',
        isDisconnecting: false,
      };
      instancesMap.set(advisorId, currentSession);
    } else {
      currentSession.status = 'CONNECTING';
      currentSession.lastError = undefined;
      currentSession.isDisconnecting = false;
    }

    broadcastSessionChange(currentSession);

    try {
      const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

      // Obtener la versión activa y real compatible con Baileys para Meta
      let version: [number, number, number] = [2, 3000, 1050162058];
      try {
        if (typeof fetchLatestBaileysVersion === 'function') {
          const bVer = await fetchLatestBaileysVersion().catch(() => null);
          if (bVer?.version) {
            version = bVer.version;
          }
        } else if (typeof fetchLatestWaWebVersion === 'function') {
          const waVer = await fetchLatestWaWebVersion().catch(() => null);
          if (waVer?.version) {
            version = waVer.version;
          }
        }
      } catch (_) {}

      console.log(`[WHATSAPP-AUTH] Inicializando socket Baileys para asesor: ${advisorId} con versión oficial de Meta ${version.join('.')}`);

      const logger = pino({ level: 'silent' }) as any;

      const sock = makeWASocket({
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, logger),
        },
        version,
        logger,
        printQRInTerminal: false,
        // Usar perfil oficial Google Chrome sobre Ubuntu reconocido por Meta para evitar error Electron en Pairing Code y QR
        browser: Browsers.ubuntu('Chrome'),
        qrTimeout: 60000,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 60000,
        keepAliveIntervalMs: 25000,
        retryRequestDelayMs: 500,
        emitOwnEvents: true,
        syncFullHistory: true,
        generateHighQualityLinkPreview: false,
        markOnlineOnConnect: true,
        getMessage: async (key: any) => {
          const id = key?.id;
          return id ? recentRawMessages.get(id)?.message : undefined;
        },
      });

      currentSession.socket = sock;

      // Guardar credenciales cuando se actualizan y respaldar (throttled a 30s) para Cloud Run
      sock.ev.on('creds.update', async () => {
        try {
          await saveCreds();
          const now = Date.now();
          const lastBackup = lastBackupTimestamps.get(advisorId) || 0;
          if (now - lastBackup >= 30000) {
            lastBackupTimestamps.set(advisorId, now);
            backupSessionToPersistentFile(advisorId, sessionDir);
          }
        } catch (saveErr) {
          console.warn('[WHATSAPP-AUTH] Error guardando credenciales:', saveErr);
        }
      });

      // Escuchar actualizaciones de conexión (QR, Conectado, Desconectado)
      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (currentSession?.isDisconnecting || currentSession?.socket !== sock) {
          return;
        }

        // Emisión de nuevo código QR oficial emitido por Meta
        if (qr) {
          currentSession!.qrRaw = qr;
          currentSession!.qrGeneratedAt = Date.now();
          try {
            const qrDataUrl = await QRCode.toDataURL(qr, {
              errorCorrectionLevel: 'M',
              margin: 2,
              width: 360,
              color: {
                dark: '#000000',
                light: '#FFFFFF',
              },
            });
            currentSession!.qrCodeDataUrl = qrDataUrl;
            currentSession!.status = 'SCAN_QR';
            console.log(`[WHATSAPP-AUTH] 📱 Código QR oficial de WhatsApp generado con éxito para asesor: ${advisorId}`);
            broadcastSessionChange(currentSession!);
          } catch (qrErr) {
            console.error('[WHATSAPP-AUTH] Error renderizando QR DataUrl:', qrErr);
          }
        }

        // Manejo de eventos de desconexión y códigos de error con servidores de Meta
        if (connection === 'close') {
          const statusCode = (lastDisconnect?.error as any)?.output?.statusCode || (lastDisconnect?.error as any)?.statusCode;
          const errorDetails = (lastDisconnect?.error as any)?.message || 'Conexión cerrada por servidor';

          console.log(`[WHATSAPP-AUTH] ⚠️ Conexión cerrada para asesor "${advisorId}". Código HTTP/WS: ${statusCode}. Detalle: "${errorDetails}"`);

          if (currentSession?.isDisconnecting) {
            currentSession.status = 'DISCONNECTED';
            currentSession.socket = undefined;
            broadcastSessionChange(currentSession);
            return;
          }

          // 1. CÓDIGO 401 / LOGGED OUT: El usuario cerró sesión en su teléfono móvil o revocó la vinculación
          if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
            console.log(`[WHATSAPP-AUTH] ❌ [401 Unauthorized / Logged Out] Sesión desvinculada por WhatsApp móvil para ${advisorId}. Limpiando credenciales.`);
            clearReconnectTimer(advisorId);
            reconnectAttempts.delete(advisorId);
            currentSession!.status = 'DISCONNECTED';
            currentSession!.qrCodeDataUrl = undefined;
            currentSession!.qrRaw = undefined;
            currentSession!.pairingCode = undefined;
            currentSession!.connectedPhone = undefined;
            currentSession!.socket = undefined;
            currentSession!.lastError = 'Sesión cerrada desde WhatsApp móvil. Escanea el código QR de nuevo.';
            try {
              fs.rmSync(sessionDir, { recursive: true, force: true });
              const backupFile = path.join(AUTH_DIR, 'persistent_backups', `backup_${advisorId}.json`);
              if (fs.existsSync(backupFile)) fs.rmSync(backupFile, { force: true });
            } catch (_) {}
            instancesMap.delete(advisorId);
            broadcastSessionChange(currentSession!);
            return;
          }

          // 2. CÓDIGO 515 / RESTART REQUIRED: Meta requiere reinicio inmediato del socket tras vincular pairing code o handshake inicial
          if (statusCode === DisconnectReason.restartRequired || statusCode === 515) {
            console.log(`[WHATSAPP-AUTH] 🔄 [515 Restart Required] Meta solicitó reinicio del socket tras vinculación para ${advisorId}. Sincronizando credenciales y reconectando...`);
            currentSession!.status = 'CONNECTING';
            broadcastSessionChange(currentSession!);

            try {
              await saveCreds();
              lastBackupTimestamps.set(advisorId, Date.now());
              backupSessionToPersistentFile(advisorId, sessionDir);
            } catch (_) {}

            currentSession.socket = undefined;

            scheduleReconnect(advisorId, 1200, () => {
              if (!currentSession?.isDisconnecting) {
                startBaileysForAdvisor(advisorId, targetPhone, onMessageReceived, false).catch((err) => {
                  console.error('[WHATSAPP-AUTH] Error en reconexión post-515:', err);
                });
              }
            });
            return;
          }

          // 3. CÓDIGO 408 / TIMED OUT: Timeout de red con servidores de Meta o QR no escaneado
          if (statusCode === DisconnectReason.timedOut || statusCode === 408) {
            const hasAuthenticatedUser = Boolean(state?.creds?.me?.id);
            if (!hasAuthenticatedUser) {
              console.log(`[WHATSAPP-AUTH] ⏹️ [408 QR Timeout] Sesión sin vincular (${advisorId}) agotó tiempo de escaneo QR. Pausando reconexión automática.`);
              currentSession!.status = 'DISCONNECTED';
              (currentSession as any)!.qrDataUrl = null;
              broadcastSessionChange(currentSession!);
              return;
            }
            console.log(`[WHATSAPP-AUTH] ⏱️ [408 Timeout] Tiempo de espera agotado con WhatsApp para ${advisorId}. Reintentando enlace con backoff...`);
            currentSession!.status = 'CONNECTING';
            broadcastSessionChange(currentSession!);
            scheduleReconnect(advisorId, 15000, () => {
              if (currentSession?.isDisconnecting) return;
              startBaileysForAdvisor(advisorId, targetPhone, onMessageReceived, false).catch(console.error);
            });
            return;
          }

          // 4. CÓDIGO 428 / CONNECTION LOST: Pérdida temporal de conexión a Internet o proxy
          if (statusCode === DisconnectReason.connectionLost || statusCode === 428) {
            console.log(`[WHATSAPP-AUTH] 🌐 [428 Connection Lost] Conexión interrumpida con Meta para ${advisorId}. Reanudando socket con backoff...`);
            currentSession!.status = 'CONNECTING';
            broadcastSessionChange(currentSession!);
            scheduleReconnect(advisorId, 8000, () => {
              if (currentSession?.isDisconnecting) return;
              startBaileysForAdvisor(advisorId, targetPhone, onMessageReceived, false).catch(console.error);
            });
            return;
          }

          // 5. CÓDIGO 440 / CONNECTION REPLACED: Conexión abierta en otra pestaña o contenedor
          if (statusCode === DisconnectReason.connectionReplaced || statusCode === 440) {
            console.log(`[WHATSAPP-AUTH] ⚠️ [440 Connection Replaced] Sesión reemplazada por otra instancia activa para ${advisorId}.`);
            clearReconnectTimer(advisorId);
            currentSession!.status = 'DISCONNECTED';
            currentSession!.lastError = 'Conexión reemplazada por otra sesión activa.';
            broadcastSessionChange(currentSession!);
            return;
          }

          // Otros códigos de desconexión transitorios (incluyendo 500 Stream Errored): reintentar con backoff exponencial
          console.log(`[WHATSAPP-AUTH] 🔄 Desconexión transitoria (${statusCode}). Reintentando conexión con backoff...`);
          currentSession!.status = 'CONNECTING';
          broadcastSessionChange(currentSession!);
          scheduleReconnect(advisorId, 4000, () => {
            if (currentSession?.isDisconnecting) return;
            const current = instancesMap.get(advisorId);
            if (current && current.status !== 'CONNECTED' && current.status !== 'DISCONNECTED') {
              startBaileysForAdvisor(advisorId, targetPhone, onMessageReceived, false).catch(console.error);
            }
          });
        } else if (connection === 'open') {
          clearReconnectTimer(advisorId);
          reconnectAttempts.set(advisorId, 0);
          currentSession!.status = 'CONNECTED';
          currentSession!.qrCodeDataUrl = undefined;
          currentSession!.qrRaw = undefined;
          currentSession!.pairingCode = undefined;
          currentSession!.lastError = undefined;
          currentSession!.connectedAt = new Date().toISOString();
          const userJid = sock.user?.id || '';
          const connectedNumber = userJid.replace(/@.+/, '').replace(/:\d+/, '');
          currentSession!.connectedPhone = `+${connectedNumber}`;
          currentSession!.phone = `+${connectedNumber}`;
          console.log(`[WHATSAPP-AUTH] ✅ ¡WHATSAPP OFICIAL CONECTADO CON ÉXITO! Asesor: ${advisorId}, Número: +${connectedNumber}`);
          lastBackupTimestamps.set(advisorId, Date.now());
          backupSessionToPersistentFile(advisorId, sessionDir);
          broadcastSessionChange(currentSession!);
        }
      });

      // Mapear contactos y LIDs para vincular números reales
      sock.ev.on('contacts.upsert' as any, (contacts: any[]) => {
        if (Array.isArray(contacts)) {
          for (const c of contacts) {
            recordContactLidMapping(c);
          }
        }
      });

      sock.ev.on('contacts.update' as any, (contacts: any[]) => {
        if (Array.isArray(contacts)) {
          for (const c of contacts) {
            recordContactLidMapping(c);
          }
        }
      });

      sock.ev.on('lid-mapping.update' as any, (mapping: any) => {
        if (mapping?.lid && mapping?.pn) {
          recordLidPhonePair(mapping.lid, mapping.pn);
        }
      });

      sock.ev.on('messaging-history.set' as any, async (history: any) => {
        if (Array.isArray(history?.contacts)) {
          for (const c of history.contacts) {
            recordContactLidMapping(c);
          }
        }
        if (Array.isArray(history?.lidPnMappings)) {
          for (const m of history.lidPnMappings) {
            if (m?.lid && m?.pn) {
              recordLidPhonePair(m.lid, m.pn);
            }
          }
        }
        if (Array.isArray(history?.messages) && history.messages.length > 0) {
          for (const hMsg of history.messages) {
            rememberRawMessage(hMsg);
          }
          if (registeredHistoryHandler) {
            try {
              await registeredHistoryHandler(advisorId, history.messages, sock);
            } catch (histErr) {
              console.warn('[WHATSAPP-AUTH] Error en registeredHistoryHandler:', histErr);
            }
          }
        }
      });

      // Escuchar ediciones y actualizaciones de mensajes
      sock.ev.on('messages.update' as any, async (updates: any[]) => {
        if (registeredMessageUpdateHandler && Array.isArray(updates) && updates.length > 0) {
          try {
            await registeredMessageUpdateHandler(advisorId, updates, sock);
          } catch (updErr) {
            console.warn('[WHATSAPP-AUTH] Error en registeredMessageUpdateHandler:', updErr);
          }
        }
      });

      // Escuchar mensajes entrantes y salientes
      sock.ev.on('messages.upsert', async (m) => {
        if (Array.isArray(m?.messages)) {
          for (const msg of m.messages) {
            rememberRawMessage(msg);
          }
        }
        if (registeredMessageHandler) {
          try {
            await registeredMessageHandler(advisorId, m, sock);
          } catch (regErr) {
            console.error('[WHATSAPP-AUTH] Error en registeredMessageHandler:', regErr);
          }
        }
        if (onMessageReceived) {
          try {
            onMessageReceived(m, sock);
          } catch (_) {}
        }
      });

      return currentSession;
    } catch (err: any) {
      console.error(`[WHATSAPP-AUTH] Error fatal iniciando socket para ${advisorId}:`, err);
      currentSession.status = 'DISCONNECTED';
      currentSession.lastError = err?.message || 'Error de conexión con WhatsApp';
      broadcastSessionChange(currentSession);
      return currentSession;
    } finally {
      if (inFlightStarts.get(advisorId) === startPromise) {
        inFlightStarts.delete(advisorId);
      }
    }
  })();

  if (!forceFresh) {
    inFlightStarts.set(advisorId, startPromise);
  }
  return startPromise;
}

/**
 * Solicita a WhatsApp el Código de Emparejamiento oficial (Pairing Code de 8 dígitos)
 * que WhatsApp reconoce en "Vincular con número de teléfono".
 */
export async function requestRealPairingCode(advisorId: string, phone: string): Promise<string> {
  let cleanPhone = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (!cleanPhone || cleanPhone.length < 7) {
    throw new Error('Número de teléfono inválido');
  }

  // Si tiene 8 dígitos (ej: 70255586 en Costa Rica), anteponer 506
  if (cleanPhone.length === 8) {
    cleanPhone = '506' + cleanPhone;
  }

  console.log(`[WHATSAPP-AUTH] 🚀 Iniciando flujo limpio de Pairing Code para ${advisorId} con teléfono: +${cleanPhone}`);

  // Si ya existía alguna sesión previa, desconectarla para garantizar un código nuevo y fresco
  await disconnectBaileys(advisorId);
  await new Promise((r) => setTimeout(r, 600));

  // Iniciar socket limpio y fresco
  const session = await startBaileysForAdvisor(advisorId, cleanPhone, undefined, true);

  if (!session || !session.socket) {
    const errorMsg = session?.lastError || 'No se pudo crear el socket de conexión.';
    throw new Error(`No se pudo inicializar WhatsApp: ${errorMsg}`);
  }

  const sock = session.socket;

  // Esperar a que el handshake WebSocket con los servidores de WhatsApp esté abierto y estabilizado
  console.log(`[WHATSAPP-AUTH] Esperando conexión activa y estabilización de llaves Noise para +${cleanPhone}...`);
  await new Promise<void>((resolve) => {
    let resolved = false;
    const maxTimeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve();
      }
    }, 8000);

    const checkReady = () => {
      const isWsOpen = (sock.ws as any)?.isOpen || (sock.ws as any)?.readyState === 1;
      if (isWsOpen && !resolved) {
        resolved = true;
        clearTimeout(maxTimeout);
        // Esperar 3000ms recomendados oficialmente por Baileys tras la apertura del WebSocket
        // para garantizar que el handshake Noise y las llaves de sesión estén 100% listas
        setTimeout(() => {
          resolve();
        }, 3000);
      }
    };

    const interval = setInterval(checkReady, 200);
    sock.ev.on('connection.update', checkReady);
    checkReady();
  });

  try {
    console.log(`[WHATSAPP-AUTH] Solicitando Pairing Code oficial a Meta para +${cleanPhone}...`);
    let rawCode = '';
    let lastPairingErr: any = null;
    for (let attempt = 1; attempt <= 6; attempt++) {
      try {
        console.log(`[WHATSAPP-AUTH] Intento ${attempt}/6 solicitando Pairing Code para +${cleanPhone}...`);
        rawCode = await sock.requestPairingCode(cleanPhone);
        if (rawCode) break;
      } catch (attemptErr: any) {
        lastPairingErr = attemptErr;
        console.warn(`[WHATSAPP-AUTH] Intento ${attempt}/6 falló (${attemptErr?.message || attemptErr}). Reintentando en 1.5s...`);
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    if (!rawCode) {
      throw lastPairingErr || new Error('No se recibió código de emparejamiento tras 6 intentos');
    }

    // Formatear código en XXXX-YYYY para máxima legibilidad
    const formatted = rawCode.length === 8 ? `${rawCode.slice(0, 4)}-${rawCode.slice(4)}` : rawCode;
    session.pairingCode = formatted;
    session.phone = `+${cleanPhone}`;
    session.status = 'SCAN_QR';
    console.log(`[WHATSAPP-AUTH] 🔑 Pairing Code oficial emitido por WhatsApp para +${cleanPhone}: ${formatted}`);
    broadcastSessionChange(session);
    return formatted;
  } catch (err: any) {
    console.error(`[WHATSAPP-AUTH] Error solicitando pairing code para +${cleanPhone}:`, err);
    session.lastError = err?.message || 'Error al solicitar código';
    broadcastSessionChange(session);
    throw new Error(
      `WhatsApp no pudo generar el código para +${cleanPhone}: ${err?.message || 'Asegúrate de que el número esté registrado en WhatsApp'}`
    );
  }
}

/**
 * Desconectar, desvincular y limpiar sesión completamente
 */
export async function disconnectBaileys(advisorId: string): Promise<void> {
  clearReconnectTimer(advisorId);
  reconnectAttempts.delete(advisorId);
  inFlightStarts.delete(advisorId);

  const session = instancesMap.get(advisorId);
  const instanceId = `session_${advisorId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const sessionDir = path.join(AUTH_DIR, instanceId);

  if (session) {
    session.isDisconnecting = true;
    session.status = 'DISCONNECTED';
    session.qrCodeDataUrl = undefined;
    session.qrRaw = undefined;
    session.pairingCode = undefined;
    session.connectedPhone = undefined;
    session.lastError = undefined;

    if (session.socket) {
      try {
        session.socket.ev.removeAllListeners('connection.update');
        session.socket.ev.removeAllListeners('creds.update');
        session.socket.ev.removeAllListeners('messages.upsert');
        session.socket.ev.removeAllListeners('messages.update');
        session.socket.ev.removeAllListeners('messaging-history.set');
        session.socket.ev.removeAllListeners('contacts.upsert');
        session.socket.ev.removeAllListeners('contacts.update');
        session.socket.ev.removeAllListeners('lid-mapping.update' as any);
      } catch (_) {}
      try {
        await session.socket.logout();
      } catch (_) {
        try {
          session.socket.end(undefined);
        } catch (__) {}
      }
      session.socket = undefined;
    }
    instancesMap.delete(advisorId);
    broadcastSessionChange(session);
  }

  try {
    if (fs.existsSync(sessionDir)) {
      fs.rmSync(sessionDir, { recursive: true, force: true });
    }
    const backupFile = path.join(AUTH_DIR, 'persistent_backups', `backup_${advisorId}.json`);
    if (fs.existsSync(backupFile)) {
      fs.rmSync(backupFile, { force: true });
    }
  } catch (e) {
    console.warn('[WHATSAPP-AUTH] Error eliminando auth sessionDir:', e);
  }
  console.log(`[WHATSAPP-AUTH] 🔌 Sesión desconectada y desvinculada completamente para: ${advisorId}`);
}

/**
 * Enviar mensaje de WhatsApp a través del socket real del asesor
 */
export async function sendWhatsAppMessageFromAdvisor(
  advisorId: string,
  toPhone: string,
  text: string,
  origin: WhatsAppSendOrigin = 'BOT_AUTO'
): Promise<boolean> {
  if (origin !== 'MANUAL_CRM' && (!botSilentGuardFn || botSilentGuardFn())) {
    console.log(`[WHATSAPP-KILL-SWITCH] 🔇 BLOQUEADO envío automático (origin=${origin}) a +${String(toPhone || '').replace(/\D/g, '')}: el suiche maestro está en SILENT_LISTENER.`);
    return false;
  }

  let session = instancesMap.get(advisorId);
  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    // Buscar cualquier sesión activa y conectada en esta instancia si advisorId difiere
    const active = Array.from(instancesMap.values()).find(s => s.status === 'CONNECTED' && s.socket);
    if (active) {
      session = active;
    }
  }

  // Si aún no hay sesión conectada en RAM, intentar auto-restaurar desde credenciales en disco
  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    try {
      await autoRestoreSavedSessions();
      const activeAfterRestore = Array.from(instancesMap.values()).find(s => s.status === 'CONNECTED' && s.socket);
      if (activeAfterRestore) {
        session = activeAfterRestore;
      }
    } catch (_) {}
  }

  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    console.warn(`[WHATSAPP-AUTH] No se puede enviar: ningún asesor conectado en esta instancia.`);
    return false;
  }

  let cleanPhone = toPhone.replace(/\D/g, '');
  if (cleanPhone.startsWith('00')) cleanPhone = cleanPhone.slice(2);
  while (cleanPhone.startsWith('506506') && cleanPhone.length >= 14) {
    cleanPhone = cleanPhone.slice(3);
  }
  if (cleanPhone.length === 8) {
    cleanPhone = '506' + cleanPhone;
  }
  let jid = `${cleanPhone}@s.whatsapp.net`;

  try {
    if (typeof session.socket.onWhatsApp === 'function') {
      try {
        const waCheck = await session.socket.onWhatsApp(cleanPhone);
        if (Array.isArray(waCheck) && waCheck[0]?.jid) {
          jid = waCheck[0].jid;
        }
      } catch (_) {}
    }
    if (origin !== 'MANUAL_CRM') {
      outboundBotMessageTracker?.(undefined, text);
    }
    const sentResult = await session.socket.sendMessage(jid, { text });
    if (sentResult?.key?.id) {
      rememberRawMessage(sentResult);
      if (origin !== 'MANUAL_CRM') {
        outboundBotMessageTracker?.(sentResult.key.id, text);
      }
    }
    return true;
  } catch (err) {
    console.error(`[WHATSAPP-AUTH] Error enviando mensaje a +${cleanPhone}:`, err);
    return false;
  }
}

/**
 * Enviar imagen suelta de WhatsApp a través del socket real del asesor
 */
export async function sendWhatsAppMediaFromAdvisor(
  advisorId: string,
  toPhone: string,
  mediaUrl: string,
  caption?: string,
  origin: WhatsAppSendOrigin = 'BOT_AUTO'
): Promise<boolean> {
  if (origin !== 'MANUAL_CRM' && (!botSilentGuardFn || botSilentGuardFn())) {
    console.log(`[WHATSAPP-KILL-SWITCH] 🔇 BLOQUEADO envío automático de media (origin=${origin}) a +${String(toPhone || '').replace(/\D/g, '')}: el suiche maestro está en SILENT_LISTENER.`);
    return false;
  }

  let session = instancesMap.get(advisorId);
  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    const active = Array.from(instancesMap.values()).find(s => s.status === 'CONNECTED' && s.socket);
    if (active) {
      session = active;
    }
  }

  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    try {
      await autoRestoreSavedSessions();
      const activeAfterRestore = Array.from(instancesMap.values()).find(s => s.status === 'CONNECTED' && s.socket);
      if (activeAfterRestore) {
        session = activeAfterRestore;
      }
    } catch (_) {}
  }

  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    console.warn(`[WHATSAPP-AUTH] No se puede enviar media: ningún asesor conectado en esta instancia.`);
    return false;
  }

  let cleanPhone = toPhone.replace(/\D/g, '');
  if (cleanPhone.startsWith('00')) cleanPhone = cleanPhone.slice(2);
  while (cleanPhone.startsWith('506506') && cleanPhone.length >= 14) {
    cleanPhone = cleanPhone.slice(3);
  }
  if (cleanPhone.length === 8) {
    cleanPhone = '506' + cleanPhone;
  }
  let jid = `${cleanPhone}@s.whatsapp.net`;

  try {
    if (typeof session.socket.onWhatsApp === 'function') {
      try {
        const waCheck = await session.socket.onWhatsApp(cleanPhone);
        if (Array.isArray(waCheck) && waCheck[0]?.jid) {
          jid = waCheck[0].jid;
        }
      } catch (_) {}
    }

    let imagePayload: any = null;

    // 1. Si la URL contiene /uploads/ o /api/uploads/, resolver directamente desde disco para máxima velocidad
    if (mediaUrl.includes('/uploads/') || mediaUrl.includes('/api/uploads/')) {
      const urlClean = mediaUrl.split('?')[0];
      const baseName = decodeURIComponent(path.basename(urlClean));
      const possibleDiskPaths = [
        path.resolve(process.cwd(), 'uploads', 'properties', baseName),
        path.resolve(process.cwd(), 'uploads', baseName),
        path.resolve(process.cwd(), 'uploads', 'logos', baseName),
        path.resolve(process.cwd(), 'uploads', 'videos', baseName),
      ];
      for (const p of possibleDiskPaths) {
        if (fs.existsSync(p)) {
          try {
            imagePayload = fs.readFileSync(p);
            break;
          } catch (_) {}
        }
      }
    }

    // 2. Si no es archivo local o no se encontró en disco, resolver según tipo de URL
    if (!imagePayload) {
      if (mediaUrl.startsWith('data:image/')) {
        const base64Data = mediaUrl.split(';base64,').pop();
        if (base64Data) {
          imagePayload = Buffer.from(base64Data, 'base64');
        }
      } else if (mediaUrl.startsWith('http://') || mediaUrl.startsWith('https://')) {
        try {
          const resp = await fetch(mediaUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
              Accept: 'image/jpeg,image/png,image/webp,image/*,*/*;q=0.8',
            },
          });
          if (resp.ok) {
            const ab = await resp.arrayBuffer();
            imagePayload = Buffer.from(ab);
          } else {
            imagePayload = { url: mediaUrl };
          }
        } catch (_) {
          imagePayload = { url: mediaUrl };
        }
      } else {
        const cleanedRel = mediaUrl.replace(/^\/api\/uploads\//, 'uploads/').replace(/^\/+/, '');
        const baseName = decodeURIComponent(path.basename(mediaUrl.split('?')[0]));
        const possiblePaths = [
          path.resolve(process.cwd(), cleanedRel),
          path.resolve(process.cwd(), 'uploads', baseName),
          path.resolve(process.cwd(), 'uploads', 'properties', baseName),
          path.resolve(process.cwd(), 'uploads', 'logos', baseName),
        ];
        for (const p of possiblePaths) {
          if (fs.existsSync(p)) {
            try {
              imagePayload = fs.readFileSync(p);
              break;
            } catch (_) {}
          }
        }
      }
    }

    if (imagePayload) {
      // WhatsApp protocol admite hasta 1024 caracteres en caption de imagen
      const safeCaption = caption && caption.trim().length > 0 ? caption.trim().slice(0, 1024) : undefined;
      if (origin !== 'MANUAL_CRM') {
        outboundBotMessageTracker?.(undefined, safeCaption || '');
      }
      const sentResult = await session.socket.sendMessage(jid, {
        image: imagePayload,
        mimetype: 'image/jpeg',
        caption: safeCaption,
      });
      if (sentResult?.key?.id) {
        rememberRawMessage(sentResult);
        if (origin !== 'MANUAL_CRM') {
          outboundBotMessageTracker?.(sentResult.key.id, safeCaption || '');
        }
      }
      return true;
    }
    return false;
  } catch (err) {
    console.error(`[WHATSAPP-AUTH] Error enviando imagen a +${cleanPhone}:`, err);
    return false;
  }
}

/**
 * Enviar archivo documento (ej. Ficha .HTML autónoma o PDF) directamente por WhatsApp
 * sin requerir descargarlo en la PC o teléfono del asesor.
 */
export async function sendWhatsAppDocumentFromAdvisor(
  advisorId: string,
  toPhone: string,
  documentBuffer: Buffer,
  fileName: string,
  mimetype = 'text/html',
  caption?: string,
  origin: WhatsAppSendOrigin = 'MANUAL_CRM'
): Promise<boolean> {
  if (origin !== 'MANUAL_CRM' && (!botSilentGuardFn || botSilentGuardFn())) {
    return false;
  }

  let session = instancesMap.get(advisorId);
  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    const active = Array.from(instancesMap.values()).find((s) => s.status === 'CONNECTED' && s.socket);
    if (active) session = active;
  }

  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    try {
      await autoRestoreSavedSessions();
      const activeAfterRestore = Array.from(instancesMap.values()).find((s) => s.status === 'CONNECTED' && s.socket);
      if (activeAfterRestore) session = activeAfterRestore;
    } catch (_) {}
  }

  if (!session || session.status !== 'CONNECTED' || !session.socket) {
    console.warn(`[WHATSAPP-AUTH] No se puede enviar documento: ningún asesor conectado en esta instancia.`);
    return false;
  }

  let cleanPhone = String(toPhone || '').replace(/\D/g, '');
  if (cleanPhone.startsWith('00')) cleanPhone = cleanPhone.slice(2);
  while (cleanPhone.startsWith('506506') && cleanPhone.length >= 14) {
    cleanPhone = cleanPhone.slice(3);
  }
  if (cleanPhone.length === 8) {
    cleanPhone = '506' + cleanPhone;
  }
  let jid = `${cleanPhone}@s.whatsapp.net`;

  try {
    if (typeof session.socket.onWhatsApp === 'function') {
      try {
        const waCheck = await session.socket.onWhatsApp(cleanPhone);
        if (Array.isArray(waCheck) && waCheck[0]?.jid) {
          jid = waCheck[0].jid;
        }
      } catch (_) {}
    }

    const safeCaption = caption && caption.trim().length > 0 ? caption.trim().slice(0, 1024) : undefined;
    const sentResult = await session.socket.sendMessage(jid, {
      document: documentBuffer,
      mimetype,
      fileName: fileName || 'Ficha_Inmobiliaria.html',
      caption: safeCaption,
    });

    if (sentResult?.key?.id) {
      rememberRawMessage(sentResult);
      if (origin !== 'MANUAL_CRM') {
        outboundBotMessageTracker?.(sentResult.key.id, safeCaption || fileName);
      }
    }
    return true;
  } catch (err) {
    console.error(`[WHATSAPP-AUTH] Error enviando documento ${fileName} a +${cleanPhone}:`, err);
    return false;
  }
}

/**
 * Comprueba si existen credenciales guardadas en disco para un asesor
 */
export function hasSavedSessionCredentials(advisorId: string): boolean {
  try {
    const instanceId = `session_${advisorId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const sessionDir = path.join(AUTH_DIR, instanceId);
    const credsPath = path.join(sessionDir, 'creds.json');
    if (fs.existsSync(credsPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(credsPath, 'utf8'));
        if (data && data.me?.id) return true;
      } catch (_) {}
    }

    const backupFile = path.join(AUTH_DIR, 'persistent_backups', `backup_${advisorId}.json`);
    if (fs.existsSync(backupFile)) {
      try {
        const bData = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
        if (bData && bData.me?.id) return true;
      } catch (_) {}
    }
  } catch (_) {}
  return false;
}

/**
 * Auto-restaura todas las sesiones de WhatsApp que tengan credenciales válidas guardadas en disco.
 * Esto asegura que el Chatbot y el estado CONECTADO sobrevivan automáticamente
 * a reinicios de PM2, actualizaciones de código o reinicios del servidor.
 */
export async function autoRestoreSavedSessions(): Promise<void> {
  try {
    if (!fs.existsSync(AUTH_DIR)) return;

    const entries = fs.readdirSync(AUTH_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith('session_')) {
        const advisorId = entry.name.replace(/^session_/, '');
        if (hasSavedSessionCredentials(advisorId)) {
          console.log(`[WHATSAPP-AUTH] 🚀 Auto-restaurando sesión persistente de WhatsApp para asesor: "${advisorId}"...`);
          try {
            await startBaileysForAdvisor(advisorId);
          } catch (err: any) {
            console.warn(`[WHATSAPP-AUTH] Advertencia auto-restaurando sesión de ${advisorId}:`, err?.message || err);
          }
        }
      }
    }

    // Revisar también copias de respaldo en persistent_backups si la carpeta de sesión se hubiera limpiado
    const backupDir = path.join(AUTH_DIR, 'persistent_backups');
    if (fs.existsSync(backupDir)) {
      const backupFiles = fs.readdirSync(backupDir).filter(f => f.startsWith('backup_') && f.endsWith('.json'));
      for (const bFile of backupFiles) {
        const advisorId = bFile.replace(/^backup_/, '').replace(/\.json$/, '');
        if (!instancesMap.has(advisorId) && hasSavedSessionCredentials(advisorId)) {
          console.log(`[WHATSAPP-AUTH] 🚀 Restaurando sesión desde backup persistente para asesor: "${advisorId}"...`);
          try {
            await startBaileysForAdvisor(advisorId);
          } catch (err: any) {
            console.warn(`[WHATSAPP-AUTH] Advertencia restaurando sesión backup de ${advisorId}:`, err?.message || err);
          }
        }
      }
    }
  } catch (err) {
    console.warn('[WHATSAPP-AUTH] Error en autoRestoreSavedSessions:', err);
  }
}

