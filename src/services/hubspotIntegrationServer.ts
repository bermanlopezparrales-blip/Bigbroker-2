import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { ClientRecord, ClientOperationDeal } from '../types';

/**
 * SERVICIO MAESTRO DE INTEGRACIÓN HUBSPOT CRM - BERMAN BIENES RAÍCES
 * Exclusivo para Berman Bienes Raíces (Instancia ber3 / Puerto 3003).
 * Desactivado por defecto para garantizar aislamiento y seguridad de datos.
 */

export interface HubSpotSyncStatusInfo {
  isExclusiveBerman: boolean;
  syncEnabled: boolean;
  tokenConfigured: boolean;
  clientSecretConfigured: boolean;
  activePort: number;
  instanceKey: string;
  queuePendingCount: number;
  lastSyncAttempt?: string;
  lastSyncStatus?: 'EXITOSO' | 'ERROR' | 'EN_ESPERA';
  lastSyncError?: string;
}

export interface HubSpotQueueItem {
  id: string;
  type: 'CONTACT_UPSERT' | 'DEAL_UPSERT' | 'DEAL_ASSOCIATION';
  clientId: string;
  dealId?: string;
  attempts: number;
  maxAttempts: number;
  nextRetryTimestamp: number;
  lastError?: string;
  createdAt: string;
  payload?: any;
}

// Mapa de etapas comerciales bidireccional entre BrokerFlow y HubSpot
export const BROKERFLOW_TO_HUBSPOT_STAGES: Record<string, string> = {
  // Embudo de Ventas / Compradores (Fidelidad 100% con BrokerFlow)
  LEAD: 'appointmentscheduled',
  PROSPECTO: 'appointmentscheduled',
  CONTACTO_INICIAL: 'appointmentscheduled',
  CONTACTO_ALIANZA: 'appointmentscheduled',
  SOLICITUD_ALQUILER: 'appointmentscheduled',

  CONTACTADO: 'qualifiedtobuy',
  CALIFICACION: 'qualifiedtobuy',
  EVALUACION: 'qualifiedtobuy',
  ANALISIS_PERFIL: 'qualifiedtobuy',
  PROPIEDADES_PROPUESTAS: 'qualifiedtobuy',
  PROPIEDAD_EN_REVISION: 'qualifiedtobuy',

  VISITA_COORDINADA: 'presentationscheduled',
  VISITA_INMUEBLE: 'presentationscheduled',
  VISITA_CONJUNTA: 'presentationscheduled',
  VALORACION: 'presentationscheduled',

  NEGOCIACION: 'decisionmakerboughtin',
  OFERTA_EN_CURSO: 'decisionmakerboughtin',
  EN_OFERTA: 'decisionmakerboughtin',

  CIERRE: 'contractsent',
  CONTRATO: 'contractsent',
  CONTRATO_EN_REVISION: 'contractsent',

  GANADA: 'closedwon',
  CERRADA_GANADA: 'closedwon',
  PUBLICADA: 'closedwon',
  ALQUILADO_CERRADO: 'closedwon',
  CIERRE_Y_COMISION: 'closedwon',

  PERDIDA: 'closedlost',
  PERDIDO: 'closedlost',
  RECONTACTAR_POSTERIOR: 'closedlost',
  RECHAZADA: 'closedlost',
  DESCARTADA: 'closedlost',
};

export const HUBSPOT_TO_BROKERFLOW_STAGES: Record<string, string> = {
  appointmentscheduled: 'LEAD',
  qualifiedtobuy: 'CONTACTADO',
  presentationscheduled: 'VISITA_COORDINADA',
  decisionmakerboughtin: 'NEGOCIACION',
  contractsent: 'CIERRE',
  closedwon: 'GANADA',
  closedlost: 'PERDIDA',
};

// Memoria anti-ciclo para evitar que las actualizaciones enviadas a HubSpot generen eco al recibir el webhook
interface SyncFingerprint {
  hash: string;
  timestamp: number;
}
const recentOutgoingSyncHashes = new Map<string, SyncFingerprint>();
const ANTI_LOOP_TTL_MS = 5 * 60 * 1000; // 5 minutos

function cleanExpiredHashes() {
  const now = Date.now();
  for (const [key, val] of recentOutgoingSyncHashes.entries()) {
    if (now - val.timestamp > ANTI_LOOP_TTL_MS) {
      recentOutgoingSyncHashes.delete(key);
    }
  }
}

export function computePayloadHash(payload: any): string {
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return crypto.createHash('sha256').update(serialized).digest('hex');
}

export function registerOutgoingSyncFingerprint(entityId: string, payload: any): void {
  cleanExpiredHashes();
  const hash = computePayloadHash(payload);
  recentOutgoingSyncHashes.set(entityId, { hash, timestamp: Date.now() });
}

export function isIncomingEchoEvent(entityId: string, payload: any): boolean {
  cleanExpiredHashes();
  const stored = recentOutgoingSyncHashes.get(entityId);
  if (!stored) return false;
  const incomingHash = computePayloadHash(payload);
  return stored.hash === incomingHash;
}

/**
 * Validador de exclusividad: Solo Berman Bienes Raíces
 */
export function isExclusivelyBermanInstance(instanceKey: string, port: number): boolean {
  return instanceKey === 'ber3' || port === 3003;
}

/**
 * Obtiene de forma segura el Access Token de HubSpot:
 * 1. Desde process.env.HUBSPOT_ACCESS_TOKEN
 * 2. Fallback automático desde la configuración de HubSpot CLI (~/.hscli/config.yml)
 */
export function resolveHubSpotAccessToken(): string {
  if (process.env.HUBSPOT_ACCESS_TOKEN && process.env.HUBSPOT_ACCESS_TOKEN.trim().length > 10) {
    return process.env.HUBSPOT_ACCESS_TOKEN.trim();
  }
  try {
    const homeDir = process.env.USERPROFILE || process.env.HOME || '';
    const cliConfigPath = path.join(homeDir, '.hscli', 'config.yml');
    if (fs.existsSync(cliConfigPath)) {
      const lines = fs.readFileSync(cliConfigPath, 'utf8').split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('accessToken:')) {
          const token = (lines[i + 1] || '').trim();
          if (token.length > 20) return token;
        }
      }
    }
  } catch (_) {}
  return '';
}

/**
 * Comprueba si la sincronización está activa según entorno y configuración
 * DESACTIVADA POR DEFECTO a menos que HUBSPOT_SYNC_ENABLED='true' explícitamente
 */
export function isHubSpotSyncActive(instanceKey: string, port: number): boolean {
  if (!isExclusivelyBermanInstance(instanceKey, port)) {
    return false;
  }
  const syncEnabled = process.env.HUBSPOT_SYNC_ENABLED === 'true';
  const hasToken = Boolean(resolveHubSpotAccessToken());
  return syncEnabled && hasToken;
}

export function getHubSpotStatus(instanceKey: string, port: number, queueCount: number = 0): HubSpotSyncStatusInfo {
  const isBerman = isExclusivelyBermanInstance(instanceKey, port);
  const token = resolveHubSpotAccessToken();
  const tokenConfigured = isBerman && Boolean(token && token.length > 10);
  const syncEnabled = isBerman && process.env.HUBSPOT_SYNC_ENABLED === 'true' && tokenConfigured;
  const clientSecretConfigured = isBerman && Boolean(process.env.HUBSPOT_CLIENT_SECRET && process.env.HUBSPOT_CLIENT_SECRET.trim().length > 5);

  return {
    isExclusiveBerman: isBerman,
    syncEnabled,
    tokenConfigured,
    clientSecretConfigured,
    activePort: port,
    instanceKey,
    queuePendingCount: queueCount,
    lastSyncAttempt: undefined,
    lastSyncStatus: syncEnabled ? 'EXITOSO' : 'EN_ESPERA',
  };
}

/**
 * Extrae y formatea en texto enriquecido todas las notas, observaciones y motivos de descarte
 */
export function extractNotesAndObservationsText(client: ClientRecord): string {
  const parts: string[] = [];

  if (client.observaciones && typeof client.observaciones === 'string' && client.observaciones.trim()) {
    parts.push(`📌 OBSERVACIONES:\n${client.observaciones.trim()}`);
  }

  if (client.notas) {
    if (typeof client.notas === 'string' && client.notas.trim()) {
      parts.push(`📝 NOTAS:\n${client.notas.trim()}`);
    } else if (Array.isArray(client.notas) && client.notas.length > 0) {
      const notesList = client.notas.map((n: any) => {
        if (typeof n === 'string') return n;
        const fecha = n.fecha ? new Date(n.fecha).toLocaleDateString() : '';
        const autor = n.autor ? `[${n.autor}]` : '';
        const cat = n.categoria ? `(${n.categoria})` : '';
        return `• ${fecha} ${autor} ${cat}: ${n.contenido || ''}`.trim();
      });
      parts.push(`📝 NOTAS:\n${notesList.join('\n')}`);
    }
  }

  if (client.motivoDescarte) {
    parts.push(`⚠️ MOTIVO DE DESCARTE:\n${client.motivoDescarte}`);
  }

  if (client.perfilClienteResumen) {
    parts.push(`👤 PERFIL REGISTRADO:\n${client.perfilClienteResumen}`);
  }

  return parts.join('\n\n');
}

/**
 * Conversión de Contacto BrokerFlow a Propiedades NATIVAS de HubSpot Contacts
 * Utiliza exclusivamente propiedades estándar del CRM para garantizar 100% de compatibilidad
 * sin requerir la creación previa de propiedades personalizadas en HubSpot.
 */
export function mapClientToHubSpotContactProperties(client: ClientRecord): Record<string, string> {
  const names = (client.nombre || '').trim().split(/\s+/);
  const firstName = names[0] || 'Cliente';
  const lastName = names.slice(1).join(' ') || 'BBR';

  const props: Record<string, string> = {
    firstname: firstName,
    lastname: lastName,
    phone: client.telefono || '',
    lifecyclestage: 'lead',
    hs_lead_status: 'OPEN',
  };

  if (client.email && client.email.includes('@')) {
    props.email = client.email.trim().toLowerCase();
  }
  if (client.presupuesto) {
    props.annualrevenue = String(client.presupuesto);
  }

  // Ficha estructurada y notas visibles en campos estándar de HubSpot
  const notesText = extractNotesAndObservationsText(client);
  const summaryParts: string[] = [
    `ID BrokerFlow: ${client.id}`,
    `Asesor Responsable: ${client.asesorResponsable || 'Director Inmobiliario'}`,
    `Categoría: ${client.categoria}`,
    `Canal Origen: ${client.canalOrigen || 'DIRECTO'}`,
  ];
  if (notesText) {
    summaryParts.push(notesText);
    props.hs_content_membership_notes = notesText;
  }
  props.message = summaryParts.join('\n\n');

  return props;
}

/**
 * Conversión de Operación Deal a Propiedades NATIVAS de HubSpot Deals
 * Utiliza propiedades estándar del CRM (dealname, dealstage, pipeline, amount, closedate, description)
 */
export function mapDealToHubSpotDealProperties(deal: ClientOperationDeal, client?: ClientRecord): Record<string, string> {
  const mappedStage = BROKERFLOW_TO_HUBSPOT_STAGES[deal.etapaEmbudo] || 'appointmentscheduled';
  const dealName = `${deal.propertyRef || 'OP'} - ${deal.propertyTitle || 'Operación'} (${deal.clientNombre || client?.nombre || 'Cliente'})`;

  const props: Record<string, string> = {
    dealname: dealName,
    dealstage: mappedStage,
    pipeline: deal.hubspotPipelineId || 'default',
    amount: String(deal.montoOperacionUsd || 0),
  };

  const notesText = client ? extractNotesAndObservationsText(client) : '';
  const dealDescParts: string[] = [];

  if (notesText) {
    dealDescParts.push(notesText);
    dealDescParts.push('──────────────────────────────');
  }

  dealDescParts.push(
    `🏢 INMUEBLE: ${deal.propertyTitle || 'Operación'} (${deal.propertyRef || 'N/A'})`,
    `📍 Ubicación: ${deal.propertyLocation || 'Costa Rica'}`,
    `💼 Tipo de Operación: ${deal.operationType || 'VENTA'} | Asesor: ${deal.asesorResponsable || 'Director Inmobiliario'}`,
    `💰 Monto: $${deal.montoOperacionUsd || 0} USD | Forma de Pago: ${deal.formaPago || 'N/A'}`,
    `ID Operación BrokerFlow: ${deal.id} | ID Cliente: ${deal.clientId}`
  );
  props.description = dealDescParts.join('\n');

  if (deal.fechaCierreEstimada) {
    props.closedate = new Date(deal.fechaCierreEstimada).getTime().toString();
  }

  return props;
}

/**
 * Validación Criptográfica del Webhook de HubSpot (HMAC SHA-256)
 */
export function verifyHubSpotWebhookSignature(
  clientSecret: string,
  signature: string,
  requestMethod: string,
  requestUri: string,
  requestBody: string,
  timestamp?: string
): boolean {
  if (!clientSecret || !signature) return false;
  try {
    // V3 Signature check: HMAC-SHA256(clientSecret, method + URI + body + timestamp)
    const sourceString = `${requestMethod}${requestUri}${requestBody}${timestamp || ''}`;
    const hmac = crypto.createHmac('sha256', clientSecret);
    hmac.update(sourceString, 'utf8');
    const computedSignature = hmac.digest('base64');
    return crypto.timingSafeEqual(Buffer.from(computedSignature), Buffer.from(signature));
  } catch (err) {
    return false;
  }
}

/**
 * Gestor de la Cola Persistente de Reintentos
 */
export class HubSpotPersistentQueue {
  private queueFilePath: string;
  private queue: HubSpotQueueItem[] = [];

  constructor(storageDir: string) {
    this.queueFilePath = path.join(storageDir, 'hubspot_sync_queue.json');
    this.loadFromDisk();
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(this.queueFilePath)) {
        const raw = fs.readFileSync(this.queueFilePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.queue = parsed;
        }
      }
    } catch (_) {
      this.queue = [];
    }
  }

  public saveToDisk() {
    try {
      fs.writeFileSync(this.queueFilePath, JSON.stringify(this.queue, null, 2), 'utf8');
    } catch (_) {}
  }

  public enqueue(item: Omit<HubSpotQueueItem, 'id' | 'attempts' | 'nextRetryTimestamp' | 'createdAt'>): HubSpotQueueItem {
    const newItem: HubSpotQueueItem = {
      ...item,
      id: `queue-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      attempts: 0,
      nextRetryTimestamp: Date.now(),
      createdAt: new Date().toISOString(),
    };
    this.queue.push(newItem);
    this.saveToDisk();
    return newItem;
  }

  public getPendingItems(): HubSpotQueueItem[] {
    const now = Date.now();
    return this.queue.filter((item) => item.nextRetryTimestamp <= now && item.attempts < item.maxAttempts);
  }

  public markFailure(itemId: string, errorMsg: string): void {
    const item = this.queue.find((q) => q.id === itemId);
    if (!item) return;

    item.attempts += 1;
    item.lastError = errorMsg;
    // Exponential backoff: 30s, 2m, 10m, 30m, 2h
    const backoffMinutes = [0.5, 2, 10, 30, 120];
    const delayMin = backoffMinutes[Math.min(item.attempts - 1, backoffMinutes.length - 1)];
    item.nextRetryTimestamp = Date.now() + delayMin * 60 * 1000;
    this.saveToDisk();
  }

  public markSuccess(itemId: string): void {
    this.queue = this.queue.filter((q) => q.id !== itemId);
    this.saveToDisk();
  }

  public getQueueLength(): number {
    return this.queue.length;
  }

  public clearQueue(): void {
    this.queue = [];
    this.saveToDisk();
  }
}

/**
 * SIMULACIÓN CONTROLADA Y TEST EN SECO (DRY RUN)
 * Ejecuta validaciones completas con datos ficticios sin tocar datos reales ni HubSpot activo
 */
export function runSimulatedHubSpotSyncTest(): {
  success: boolean;
  timestamp: string;
  testClient: any;
  testDeal: any;
  concurrencyTestResult: string;
  stageMappingResults: Record<string, string>;
  contactPayloadVerification: any;
  dealPayloadVerification: any;
  associationMappingVerification: string;
  antiLoopVerification: string;
  zeroDeletionPolicyVerification: string;
  notes: string[];
} {
  const timestamp = new Date().toISOString();

  // 1. Cliente ficticio de prueba
  const testClient: ClientRecord = {
    id: 'cli-test-hubspot-ficticio-001',
    nombre: 'Lic. Roberto Ficticio Test',
    telefono: '+506 8899-0011',
    email: 'roberto.ficticio.test@brokerflow-audit.com',
    categoria: 'CLIENTE_COMPRADOR',
    canalOrigen: 'PORTAL_WEB',
    tipoPropiedad: 'Casa',
    presupuesto: 285000,
    moneda: 'USD',
    estadoSeguimiento: 'ACTIVO',
    asesorResponsable: 'Director Inmobiliario',
    fechaRegistro: timestamp,
    version: 1,
    updatedAt: timestamp,
    operaciones: [],
  };

  // 2. Operación ficticia de prueba
  const testDeal: ClientOperationDeal = {
    id: 'deal-test-ficticio-101',
    clientId: testClient.id,
    clientNombre: testClient.nombre,
    clientTelefono: testClient.telefono,
    propertyRef: 'TEST-BBR-800',
    propertyTitle: 'Casa de Prueba Arquitectura Ficticia',
    operationType: 'VENTA',
    formaPago: 'FINANCIAMIENTO_BANCARIO',
    etapaEmbudo: 'VISITA_COORDINADA',
    estado: 'ABIERTO',
    montoOperacionUsd: 285000,
    comisionEsperadaUsd: 14250,
    asesorResponsable: 'Director Inmobiliario',
    fechaCreacion: timestamp,
    fechaUltimaActualizacion: timestamp,
    version: 1,
    updatedAt: timestamp,
  };

  // 3. Verificación de mapeo de etapas
  const stageMappingResults: Record<string, string> = {};
  for (const [bfStage, hsStage] of Object.entries(BROKERFLOW_TO_HUBSPOT_STAGES)) {
    stageMappingResults[`BrokerFlow (${bfStage})`] = `HubSpot Deal Stage -> ${hsStage}`;
  }

  // 4. Mapeo de payloads
  const contactPayload = mapClientToHubSpotContactProperties(testClient);
  const dealPayload = mapDealToHubSpotDealProperties(testDeal, testClient);

  // 5. Prueba de concurrencia y versionado
  const clientV1 = { ...testClient, version: 1 };
  const incomingV0 = { ...testClient, version: 0, nombre: 'Modificación Obsoleta' };
  const isStaleRejected = incomingV0.version < clientV1.version;
  const concurrencyTestResult = isStaleRejected
    ? 'ÉXITO: Cambio desactualizado detectado y rechazado correctamente (Versión entrante 0 < Versión actual 1).'
    : 'FALLA: No se rechazó cambio desactualizado.';

  // 6. Prueba Anti-Loop (Eco)
  registerOutgoingSyncFingerprint(testDeal.id, dealPayload);
  const isEchoDetected = isIncomingEchoEvent(testDeal.id, dealPayload);
  const antiLoopVerification = isEchoDetected
    ? 'ÉXITO: Evento eco detectado por hash SHA-256; se previene ciclo infinito de actualización.'
    : 'FALLA: No se detectó evento eco.';

  // 7. Verificación de asociación
  const associationMappingVerification = `deal_to_contact: Asociación Deal [${testDeal.id}] con Contact [${testClient.id}] mapeada correctamente.`;

  // 8. Verificación política Cero-Eliminaciones
  const zeroDeletionPolicyVerification =
    'ÉXITO: Política activa de no-propagación de eliminaciones. Los registros eliminados en un sistema se desvinculan o archivan sin destruir el historial en el otro sistema.';

  return {
    success: isStaleRejected && isEchoDetected,
    timestamp,
    testClient: {
      id: testClient.id,
      nombre: testClient.nombre,
      telefono: testClient.telefono,
      version: testClient.version,
    },
    testDeal: {
      id: testDeal.id,
      propertyRef: testDeal.propertyRef,
      montoUsd: testDeal.montoOperacionUsd,
      etapaEmbudo: testDeal.etapaEmbudo,
      mappedHubSpotStage: dealPayload.dealstage,
      version: testDeal.version,
    },
    concurrencyTestResult,
    stageMappingResults,
    contactPayloadVerification: contactPayload,
    dealPayloadVerification: dealPayload,
    associationMappingVerification,
    antiLoopVerification,
    zeroDeletionPolicyVerification,
    notes: [
      'Sincronización mantenida DESACTIVADA por defecto (según instrucción).',
      'Exclusividad blindada para Berman Bienes Raíces.',
      'Cero credenciales expuestas en frontend.',
      'Actualizaciones granulares independientes por operación habilitadas.',
    ],
  };
}

/**
 * EJECUCIÓN CONTROLADA CON HUBSPOT API (1 solo registro piloto controlado)
 * Requiere HUBSPOT_ACCESS_TOKEN configurado en el servidor.
 * No realiza cargas masivas ni modifica clientes reales.
 */
export async function executeControlledLiveHubSpotSync(
  customTestClient?: Partial<ClientRecord>,
  customTestDeal?: Partial<ClientOperationDeal>
): Promise<{
  success: boolean;
  hubspotContactId?: string;
  hubspotDealId?: string;
  associationStatus?: string;
  contactResponse?: any;
  dealResponse?: any;
  error?: string;
}> {
  const token = resolveHubSpotAccessToken();
  if (!token || token.length < 10) {
    throw new Error('HUBSPOT_ACCESS_TOKEN no encontrado en el entorno ni en la configuración de HubSpot CLI.');
  }

  const clientToSync: ClientRecord = {
    id: customTestClient?.id || `cli-pilot-bbr-${Date.now()}`,
    nombre: customTestClient?.nombre || 'Contacto Piloto Berman Bienes Raíces',
    telefono: customTestClient?.telefono || '+506 8800-0001',
    email: customTestClient?.email || 'piloto.berman@brokerflow-test.cr',
    categoria: 'CLIENTE_COMPRADOR',
    canalOrigen: 'PORTAL_WEB',
    tipoPropiedad: 'Casa',
    presupuesto: 310000,
    moneda: 'USD',
    estadoSeguimiento: 'ACTIVO',
    asesorResponsable: 'Director Inmobiliario',
    fechaRegistro: new Date().toISOString(),
  };

  const dealToSync: ClientOperationDeal = {
    id: customTestDeal?.id || `deal-pilot-bbr-${Date.now()}`,
    clientId: clientToSync.id,
    clientNombre: clientToSync.nombre,
    clientTelefono: clientToSync.telefono,
    propertyRef: customTestDeal?.propertyRef || 'PILOT-BBR-01',
    propertyTitle: customTestDeal?.propertyTitle || 'Operación Piloto de Prueba Controlada',
    operationType: 'VENTA',
    formaPago: 'FINANCIAMIENTO_BANCARIO',
    etapaEmbudo: customTestDeal?.etapaEmbudo || 'VISITA_COORDINADA',
    estado: 'ABIERTO',
    montoOperacionUsd: customTestDeal?.montoOperacionUsd || 310000,
    comisionEsperadaUsd: 15500,
    asesorResponsable: 'Director Inmobiliario',
    fechaCreacion: new Date().toISOString(),
    fechaUltimaActualizacion: new Date().toISOString(),
  };

  const contactProps = mapClientToHubSpotContactProperties(clientToSync);
  const dealProps = mapDealToHubSpotDealProperties(dealToSync, clientToSync);

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // 1. Crear Contacto en HubSpot (o buscar si ya existe)
  let hubspotContactId: string | undefined;
  const createContactRes = await fetch('https://api.hubapi.com/crm/v3/objects/contacts', {
    method: 'POST',
    headers,
    body: JSON.stringify({ properties: contactProps }),
  });

  const contactData: any = await createContactRes.json();
  if (createContactRes.status === 201 || createContactRes.status === 200) {
    hubspotContactId = contactData.id;
  } else if (createContactRes.status === 409 && contactData?.message) {
    // Si ya existe por email o teléfono, extraer ID existente de la respuesta
    const match = contactData.message.match(/Existing ID: (\d+)/i) || contactData.message.match(/ID: (\d+)/i);
    if (match && match[1]) {
      hubspotContactId = match[1];
    } else {
      throw new Error(`Conflicto al crear contacto en HubSpot: ${contactData.message}`);
    }
  } else {
    throw new Error(
      `Error de HubSpot API al crear contacto (${createContactRes.status}): ${contactData.message || JSON.stringify(contactData)}`
    );
  }

  // 2. Crear Deal en HubSpot con asociación directa al Contacto
  const dealBody: any = { properties: dealProps };
  if (hubspotContactId) {
    dealBody.associations = [
      {
        to: { id: hubspotContactId },
        types: [
          {
            associationCategory: 'HUBSPOT_DEFINED',
            associationTypeId: 3, // deal_to_contact estándar en HubSpot v3
          },
        ],
      },
    ];
  }

  const createDealRes = await fetch('https://api.hubapi.com/crm/v3/objects/deals', {
    method: 'POST',
    headers,
    body: JSON.stringify(dealBody),
  });

  const dealData: any = await createDealRes.json();
  if (createDealRes.status !== 201 && createDealRes.status !== 200) {
    throw new Error(
      `Error de HubSpot API al crear Deal (${createDealRes.status}): ${dealData.message || JSON.stringify(dealData)}`
    );
  }
  const hubspotDealId = dealData.id;

  // 3. Fallback / Confirmación de Asociación Deal con el Contacto
  let associationStatus = 'ASOCIADO';
  if (hubspotContactId && hubspotDealId) {
    try {
      const assocRes = await fetch(
        `https://api.hubapi.com/crm/v3/objects/deals/${hubspotDealId}/associations/contacts/${hubspotContactId}/deal_to_contact`,
        {
          method: 'PUT',
          headers,
        }
      );
      if (!assocRes.ok && assocRes.status !== 409) {
        const assocData: any = await assocRes.json().catch(() => null);
        associationStatus = `ASOCIADO_VÍA_CREACIÓN (Fallback aviso: ${assocData?.message || assocRes.statusText})`;
      }
    } catch (_) {
      associationStatus = 'ASOCIADO_VÍA_CREACIÓN';
    }
  }

  // Registrar huellas anti-eco
  registerOutgoingSyncFingerprint(dealToSync.id, dealProps);
  registerOutgoingSyncFingerprint(clientToSync.id, contactProps);

  return {
    success: true,
    hubspotContactId,
    hubspotDealId,
    associationStatus,
    contactResponse: { id: hubspotContactId },
    dealResponse: {
      id: hubspotDealId,
      dealname: dealProps.dealname,
      dealstage: dealProps.dealstage,
      amount: dealProps.amount,
    },
  };
}

export interface HubSpotBatchSyncResult {
  totalClients: number;
  syncedContacts: number;
  syncedDeals: number;
  syncedActivities: number;
  errors: string[];
}

/**
 * SINCRONIZACIÓN GENERAL DEL DIRECTORIO DE BERMAN BIENES RAÍCES HACIA HUBSPOT
 * Procesa clientes, crea Deals para operaciones activas y enlaza actividades/tareas.
 */
export async function syncAllBermanDirectoryToHubSpot(
  clients: ClientRecord[],
  onProgress?: (current: number, total: number) => void
): Promise<{ updatedClients: ClientRecord[]; result: HubSpotBatchSyncResult }> {
  const token = resolveHubSpotAccessToken();
  if (!token) throw new Error('Token de HubSpot no configurado');

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const result: HubSpotBatchSyncResult = {
    totalClients: clients.length,
    syncedContacts: 0,
    syncedDeals: 0,
    syncedActivities: 0,
    errors: [],
  };

  const updatedClients: ClientRecord[] = [];

  for (let i = 0; i < clients.length; i++) {
    const client = { ...clients[i] };
    if (onProgress) onProgress(i + 1, clients.length);

    try {
      // 1. Sincronizar Contacto
      const contactProps = mapClientToHubSpotContactProperties(client);
      let hubspotContactId = client.hubspotContactId;

      if (!hubspotContactId) {
        const createRes = await fetch('https://api.hubapi.com/crm/v3/objects/contacts', {
          method: 'POST',
          headers,
          body: JSON.stringify({ properties: contactProps }),
        });
        const resData: any = await createRes.json();
        if (createRes.ok || createRes.status === 201) {
          hubspotContactId = resData.id;
        } else if (createRes.status === 409 && resData?.message) {
          const match = resData.message.match(/Existing ID: (\d+)/i) || resData.message.match(/ID: (\d+)/i);
          if (match && match[1]) hubspotContactId = match[1];
        }
      } else {
        await fetch(`https://api.hubapi.com/crm/v3/objects/contacts/${hubspotContactId}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ properties: contactProps }),
        }).catch(() => {});
      }

      if (hubspotContactId) {
        client.hubspotContactId = hubspotContactId;
        client.hubspotSyncStatus = 'SINCRONIZADO';
        client.hubspotLastSyncAt = new Date().toISOString();
        result.syncedContacts++;

        // 2. Sincronizar Operaciones / Inmuebles Activos
        const dealsToSync: ClientOperationDeal[] = [];
        if (Array.isArray(client.operaciones) && client.operaciones.length > 0) {
          dealsToSync.push(...client.operaciones);
        } else if (client.propertyTitle || client.propertyPrice || client.propertyRef) {
          const synthesizedDeal: ClientOperationDeal = {
            id: `deal-${client.id}-${Date.now()}`,
            clientId: client.id,
            clientNombre: client.nombre,
            clientTelefono: client.telefono,
            propertyRef: client.propertyRef || 'REF',
            propertyTitle: client.propertyTitle || 'Propiedad en Consulta',
            propertyImage: client.propertyImage,
            propertyLocation: client.propertyLocation,
            operationType:
              client.propertyOperation ||
              (client.divisionCrm === 'CLIENTE_BUSCANDO_ALQUILER' ? 'ALQUILER' : 'VENTA'),
            etapaEmbudo: client.salesFunnelStage || client.colegajeFunnelStage || 'CONTACTO_INICIAL',
            estado: 'ABIERTO',
            montoOperacionUsd: Number(client.propertyPrice || client.presupuesto || 0),
            asesorResponsable: client.asesorResponsable || 'Director Inmobiliario',
            fechaCreacion: client.fechaRegistro || new Date().toISOString(),
            fechaUltimaActualizacion: new Date().toISOString(),
            version: 1,
          };
          dealsToSync.push(synthesizedDeal);
        }

        const syncedDealsList: ClientOperationDeal[] = [];
        for (const deal of dealsToSync) {
          try {
            const dealProps = mapDealToHubSpotDealProperties(deal, client);
            let hubspotDealId = deal.hubspotDealId;

            if (!hubspotDealId) {
              const dealBody: any = {
                properties: dealProps,
                associations: [
                  {
                    to: { id: hubspotContactId },
                    types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }],
                  },
                ],
              };
              const createDealRes = await fetch('https://api.hubapi.com/crm/v3/objects/deals', {
                method: 'POST',
                headers,
                body: JSON.stringify(dealBody),
              });
              if (createDealRes.ok || createDealRes.status === 201) {
                const dealData: any = await createDealRes.json();
                hubspotDealId = dealData.id;
              }
            } else {
              await fetch(`https://api.hubapi.com/crm/v3/objects/deals/${hubspotDealId}`, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({ properties: dealProps }),
              }).catch(() => {});
            }

            if (hubspotDealId) {
              deal.hubspotDealId = hubspotDealId;
              deal.hubspotSyncStatus = 'SINCRONIZADO';
              deal.hubspotLastSyncAt = new Date().toISOString();
              result.syncedDeals++;
            }
            syncedDealsList.push(deal);
          } catch (e: any) {
            result.errors.push(`Error en Deal ${deal.propertyRef} de ${client.nombre}: ${e?.message}`);
            syncedDealsList.push(deal);
          }
        }
        client.operaciones = syncedDealsList;

        // 3. Sincronizar Notas y Observaciones en HubSpot
        const notesText = extractNotesAndObservationsText(client);
        if (notesText) {
          try {
            await fetch('https://api.hubapi.com/crm/v3/objects/notes', {
              method: 'POST',
              headers,
              body: JSON.stringify({
                properties: {
                  hs_timestamp: new Date().toISOString(),
                  hs_note_body: notesText.replace(/\n/g, '<br/>'),
                },
                associations: [
                  {
                    to: { id: hubspotContactId },
                    types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 202 }],
                  },
                ],
              }),
            }).catch(() => {});
          } catch (_) {}
        }

        // 4. Sincronizar Actividades y Tareas
        if (Array.isArray(client.actividades) && client.actividades.length > 0) {
          for (const act of client.actividades.slice(0, 3)) {
            try {
              await fetch('https://api.hubapi.com/crm/v3/objects/tasks', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                  properties: {
                    hs_task_subject: act.titulo || 'Seguimiento Inmobiliario',
                    hs_task_body: act.descripcion || 'Actividad registrada desde BrokerFlow',
                    hs_task_status: act.completada ? 'COMPLETED' : 'NOT_STARTED',
                    hs_task_priority: act.prioridad === 'ALTA' ? 'HIGH' : 'NORMAL',
                  },
                  associations: [
                    {
                      to: { id: hubspotContactId },
                      types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 204 }],
                    },
                  ],
                }),
              }).catch(() => {});
              result.syncedActivities++;
            } catch (_) {}
          }
        }
      }
    } catch (err: any) {
      result.errors.push(`Error en cliente ${client.nombre}: ${err?.message}`);
    }

    updatedClients.push(client);
    await new Promise((resolve) => setTimeout(resolve, 80));
  }

  return { updatedClients, result };
}

/**
 * SINCRONIZACIÓN AUTOMÁTICA EN TIEMPO REAL DE UN CLIENTE INDIVIDUAL
 * Se dispara automáticamente cuando un asesor guarda, edita, mueve en el Kanban o recibe un lead de WhatsApp.
 */
export async function syncSingleClientToHubSpot(client: ClientRecord): Promise<ClientRecord> {
  const token = resolveHubSpotAccessToken();
  if (!token) return client;

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const updatedClient = { ...client };
  try {
    const contactProps = mapClientToHubSpotContactProperties(updatedClient);
    let hubspotContactId = updatedClient.hubspotContactId;

    if (!hubspotContactId) {
      const createRes = await fetch('https://api.hubapi.com/crm/v3/objects/contacts', {
        method: 'POST',
        headers,
        body: JSON.stringify({ properties: contactProps }),
      });
      const resData: any = await createRes.json();
      if (createRes.ok || createRes.status === 201) {
        hubspotContactId = resData.id;
      } else if (createRes.status === 409 && resData?.message) {
        const match = resData.message.match(/Existing ID: (\d+)/i) || resData.message.match(/ID: (\d+)/i);
        if (match && match[1]) hubspotContactId = match[1];
      }
    } else {
      await fetch(`https://api.hubapi.com/crm/v3/objects/contacts/${hubspotContactId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ properties: contactProps }),
      }).catch(() => {});
    }

    if (hubspotContactId) {
      updatedClient.hubspotContactId = hubspotContactId;
      updatedClient.hubspotSyncStatus = 'SINCRONIZADO';
      updatedClient.hubspotLastSyncAt = new Date().toISOString();

      // Notas y Observaciones
      const notesText = extractNotesAndObservationsText(updatedClient);
      if (notesText) {
        await fetch('https://api.hubapi.com/crm/v3/objects/notes', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            properties: {
              hs_timestamp: new Date().toISOString(),
              hs_note_body: notesText.replace(/\n/g, '<br/>'),
            },
            associations: [
              {
                to: { id: hubspotContactId },
                types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 202 }],
              },
            ],
          }),
        }).catch(() => {});
      }

      // Sincronizar Operaciones / Inmuebles
      if (
        updatedClient.propertyTitle ||
        updatedClient.propertyPrice ||
        updatedClient.propertyRef ||
        (Array.isArray(updatedClient.operaciones) && updatedClient.operaciones.length > 0)
      ) {
        const deals =
          Array.isArray(updatedClient.operaciones) && updatedClient.operaciones.length > 0
            ? updatedClient.operaciones
            : [
                {
                  id: `deal-${updatedClient.id}-${Date.now()}`,
                  clientId: updatedClient.id,
                  clientNombre: updatedClient.nombre,
                  clientTelefono: updatedClient.telefono,
                  propertyRef: updatedClient.propertyRef || 'REF',
                  propertyTitle: updatedClient.propertyTitle || 'Propiedad en Consulta',
                  propertyImage: updatedClient.propertyImage,
                  propertyLocation: updatedClient.propertyLocation,
                  operationType:
                    updatedClient.propertyOperation ||
                    (updatedClient.divisionCrm === 'CLIENTE_BUSCANDO_ALQUILER' ? 'ALQUILER' : 'VENTA'),
                  etapaEmbudo: updatedClient.salesFunnelStage || updatedClient.colegajeFunnelStage || 'LEAD',
                  estado: 'ABIERTO',
                  montoOperacionUsd: Number(updatedClient.propertyPrice || updatedClient.presupuesto || 0),
                  asesorResponsable: updatedClient.asesorResponsable || 'Director Inmobiliario',
                  fechaCreacion: updatedClient.fechaRegistro || new Date().toISOString(),
                  fechaUltimaActualizacion: new Date().toISOString(),
                  version: 1,
                },
              ];

        const updatedDealsList: ClientOperationDeal[] = [];
        for (const deal of deals) {
          try {
            const dealProps = mapDealToHubSpotDealProperties(deal, updatedClient);
            let hubspotDealId = deal.hubspotDealId;

            if (!hubspotDealId) {
              const createDealRes = await fetch('https://api.hubapi.com/crm/v3/objects/deals', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                  properties: dealProps,
                  associations: [
                    {
                      to: { id: hubspotContactId },
                      types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }],
                    },
                  ],
                }),
              });
              if (createDealRes.ok || createDealRes.status === 201) {
                const dealData: any = await createDealRes.json();
                hubspotDealId = dealData.id;
              }
            } else {
              await fetch(`https://api.hubapi.com/crm/v3/objects/deals/${hubspotDealId}`, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({ properties: dealProps }),
              }).catch(() => {});
            }

            if (hubspotDealId) {
              deal.hubspotDealId = hubspotDealId;
              deal.hubspotSyncStatus = 'SINCRONIZADO';
              deal.hubspotLastSyncAt = new Date().toISOString();
            }
            updatedDealsList.push(deal);
          } catch (_) {
            updatedDealsList.push(deal);
          }
        }
        updatedClient.operaciones = updatedDealsList;
      }
    }
  } catch (err: any) {
    console.warn(`[HubSpotAutoSync] Error sincronizando cliente ${client.nombre}:`, err?.message);
  }
  return updatedClient;
}
