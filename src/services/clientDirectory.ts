import { collection, addDoc, setDoc, doc, updateDoc, deleteDoc, onSnapshot, query, orderBy, getDocs, writeBatch } from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { ClientRecord, BuyerSearchStatus, ClientDivisionType, ClientOperationDeal } from '../types';
import {
  deleteCascadeCalendarEventsForClient,
  clearAllClientCalendarEvents,
} from './calendarService';
import {
  deleteCascadeAlertsForClient,
  clearAllGlobalDispatchedAlerts,
} from './clientAlertsService';
import {
  deleteCascadeInboundNotificationsForClient,
  clearAllInboundNotifications,
} from './notificationRoutineService';
import { deleteCascadeMetaLeadForClient } from './metaLeadsService';
import { linkClientToProperty } from './propertiesService';
import { getSettingsDocId, getActiveInstancePort } from './agencySettingsService';
import { getStoredCrmSession } from '../utils/crmPermissions';
import { subscribeRealtimeTopic } from './realtimeSyncClient';
import recoveredRealClientsData from '../data/recoveredRealClients.json';
import { DEMO_BIGBROKER_CLIENTS } from '../data/demoBigBrokerSeed';

export const RECOVERED_REAL_CLIENTS: ClientRecord[] = (recoveredRealClientsData as any[]) || [];

export function getClientsCollectionName(): string {
  return `clientes_directorio_${getSettingsDocId()}`;
}
export function getLocalClientsStorageKey(): string {
  const session = getStoredCrmSession();
  if (session?.crmRole === 'ASESOR') {
    const slug = String(session.agentId || session.email || 'asesor')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_');
    return `bbr_clientes_directorio_${getSettingsDocId()}_asesor_${slug}_v3`;
  }
  return `bbr_clientes_directorio_${getSettingsDocId()}_v3`;
}

export interface ClientDuplicateCheckResult {
  exists: boolean;
  ownedByCaller?: boolean;
  assignedAdvisorName?: string;
  registeredAt?: string;
  existingClientId?: string;
  existingClientName?: string;
}

export async function checkClientDuplicateOnServer(
  telefono?: string,
  email?: string,
  excludeId?: string
): Promise<ClientDuplicateCheckResult> {
  try {
    const res = await fetch('/api/clients/check-duplicate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telefono: telefono || '', email: email || '', excludeId }),
    });
    if (!res.ok) return { exists: false };
    const data = await res.json().catch(() => null);
    if (data?.success && data.exists) {
      return {
        exists: true,
        ownedByCaller: Boolean(data.ownedByCaller),
        assignedAdvisorName: data.assignedAdvisorName || 'Asesor Titular',
        registeredAt: data.registeredAt || '',
        existingClientId: data.existingClientId,
        existingClientName: data.existingClientName,
      };
    }
    return { exists: false };
  } catch {
    return { exists: false };
  }
}
export function getDeletedClientsStorageKey(): string {
  return `bbr_deleted_clients_${getSettingsDocId()}_v3`;
}
const INITIALIZED_FLAG_KEY = `bbr_clientes_initialized_${getSettingsDocId()}_v3`;

let isDirectoryInitializedInMemory = false;

// Lápidas persistentes de clientes eliminados para blindar contra resurrección
let deletedClientIds = new Set<string>();
try {
  if (typeof window !== 'undefined') {
    const rawDel = localStorage.getItem(getDeletedClientsStorageKey());
    if (rawDel) {
      const arr = JSON.parse(rawDel);
      if (Array.isArray(arr)) {
        deletedClientIds = new Set(arr.map(String));
      }
    }
  }
} catch (_) {}

function saveDeletedClientIdsLocally() {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(getDeletedClientsStorageKey(), JSON.stringify(Array.from(deletedClientIds)));
    }
  } catch (_) {}
}

export const MAX_CLIENT_DIRECTORY_CAPACITY = 5000;

export function resolveClientDivision(client: ClientRecord): ClientDivisionType {
  // 1. Propietario en Alquiler
  if (
    client.divisionCrm === 'PROPIETARIO_EN_ALQUILER' ||
    client.categoria === 'PROPIETARIO_ALQUILER' ||
    (client as any).rolContacto === 'PROPIETARIO_ALQUILER'
  ) {
    return 'PROPIETARIO_EN_ALQUILER';
  }

  // 2. Propietario Vendedor
  if (
    client.divisionCrm === 'CLIENTE_VENDEDOR' ||
    client.categoria === 'PROPIETARIO_VENDIENDO' ||
    (client as any).rolContacto === 'PROPIETARIO'
  ) {
    return 'CLIENTE_VENDEDOR';
  }

  // 3. Asesor / Corredor Inmobiliario
  if (
    client.categoria === 'ASESOR_INMOBILIARIO' ||
    client.esAsesorExterno ||
    (client as any).rolContacto === 'ASESOR_COMISION' ||
    client.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD' ||
    client.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD'
  ) {
    // Si tiene colegajeDirection explícita o propiedades que nos compartió, priorizar esa dirección
    if (client.colegajeDirection === 'CORREDOR_LE_SOLICITAMOS') {
      return 'CORREDOR_COMPARTE_PROPIEDAD';
    }
    const hasSharedProperties =
      Array.isArray(client.propiedadesCompartidas) &&
      client.propiedadesCompartidas.some(
        (p) => p.tipoRelacion === 'COLEGA_NOS_COMPARTIO' || p.tipoRelacion === 'NEGOCIO_EN_SECUENCIA'
      );
    if (hasSharedProperties) {
      return 'CORREDOR_COMPARTE_PROPIEDAD';
    }
    if (client.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD') {
      return 'CORREDOR_COMPARTE_PROPIEDAD';
    }
    if (client.colegajeDirection === 'CORREDOR_NOS_SOLICITA') {
      return 'CORREDOR_BUSCA_PROPIEDAD';
    }
    if (client.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD') {
      return 'CORREDOR_BUSCA_PROPIEDAD';
    }
    return client.propertyId ? 'CORREDOR_COMPARTE_PROPIEDAD' : 'CORREDOR_BUSCA_PROPIEDAD';
  }

  // 4. Inquilino / Buscando Alquiler (Prioritario para detectar clientes que buscan renta)
  const isRentalInterest =
    client.divisionCrm === 'CLIENTE_BUSCANDO_ALQUILER' ||
    client.categoria === 'CLIENTE_BUSCANDO_ALQUILER' ||
    (client as any).rolContacto === 'INQUILINO' ||
    (client as any).tipoInteres?.toLowerCase().includes('alquiler') ||
    (client as any).tipoOperacion === 'ALQUILER' ||
    client.propertyOperation === 'ALQUILER' ||
    Boolean(client.presupuestoAlquiler && client.presupuestoAlquiler > 0) ||
    Boolean(client.propertyTitle && /alquiler|renta|rent/i.test(client.propertyTitle)) ||
    Boolean(client.notas && /\b(alquiler|alquilar|inquilino|renta|rentar|canon)\b/i.test(client.notas)) ||
    Boolean(client.historialConversaciones && client.historialConversaciones.some(m => /\b(alquiler|alquilar|inquilino|renta|rentar)\b/i.test(m.contenido || '')));

  if (isRentalInterest) {
    return 'CLIENTE_BUSCANDO_ALQUILER';
  }

  // 5. División explícita si ya está definida
  if (client.divisionCrm) return client.divisionCrm;

  // 6. CLIENTE_COMPRADOR (por defecto según si ya tiene inmueble asignado)
  const hasProp =
    client.subclasificacionComprador === 'PROPIEDAD_ENCONTRADA' ||
    Boolean(client.propertyId) ||
    Boolean(client.historialEnviosPropiedades && client.historialEnviosPropiedades.length > 0);
  return hasProp ? 'COMPRADOR_CON_PROPIEDAD_ENVIADA' : 'COMPRADOR_SIN_PROPIEDAD';
}

/**
 * Seed realistic client directory entries across all required categories and property types
 */
export const SEED_CLIENTS: ClientRecord[] = [
  {
    id: 'cli-001',
    nombre: 'Ing. Alejandro Fournier Solano',
    telefono: '+506 8877-2211',
    email: 'alejandro.fournier@intel.com',
    categoria: 'CLIENTE_COMPRADOR',
    divisionCrm: 'COMPRADOR_CON_PROPIEDAD_ENVIADA',
    subclasificacionComprador: 'PROPIEDAD_ENCONTRADA',
    tipoPropiedad: 'Casa',
    zonaDeseada: 'Pozos, Santa Ana',
    habitacionesReq: 3,
    banosReq: 3.5,
    usoSueloReq: 'Residencial Condominal',
    propertyId: '1',
    propertyRef: 'BER-890',
    propertyTitle: 'Casa Arquitectónica Santa Ana',
    propertyPrice: 450000,
    propertyOperation: 'VENTA',
    propertyLocation: 'Pozos, Santa Ana',
    propertyImage: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80',
    presupuesto: 480000,
    moneda: 'USD',
    estadoSeguimiento: 'EN_NEGOCIACION',
    notas: 'Casa encontrada en Pozos Santa Ana. Pre-calificado con BAC Credomatic. Prima de $90k lista. Solicitó revisión técnica de retiro catastral.',
    asesorResponsable: 'Director Inmobiliario',
    fechaRegistro: '2026-03-01T10:30:00Z',
    documentosBancarios: [
      {
        id: 'doc-001-ced',
        tipo: 'CEDULA',
        nombreArchivo: 'Cedula_Vigente_Alejandro_Fournier.pdf',
        fechaSubida: '2026-03-02T11:00:00Z',
        tamanoKb: 420,
        estado: 'VERIFICADO',
      },
      {
        id: 'doc-001-cpa',
        tipo: 'CPA',
        nombreArchivo: 'CPA_Certificacion_Ingresos_2026.pdf',
        fechaSubida: '2026-03-02T11:05:00Z',
        tamanoKb: 890,
        estado: 'VERIFICADO',
      },
      {
        id: 'doc-001-ord',
        tipo: 'ORDEN_PATRONAL',
        nombreArchivo: 'Orden_Patronal_CCSS_Digital.pdf',
        fechaSubida: '2026-03-02T11:10:00Z',
        tamanoKb: 310,
        estado: 'VERIFICADO',
      },
    ],
    historialEnviosPropiedades: [
      {
        id: 'env-01',
        propertyId: '1',
        propertyRef: 'BER-890',
        propertyTitle: 'Casa Arquitectónica Santa Ana',
        timestamp: '2026-03-02T14:30:00Z',
        asesor: 'Director Inmobiliario',
        tipoEnvio: 'FICHA_PROPIEDAD',
        destinatarioNombre: 'Ing. Alejandro Fournier Solano',
        destinatarioTelefono: '+506 8877-2211',
        resumen: 'Ficha oficial de Casa Santa Ana enviada por WhatsApp',
      },
    ],
  },
  {
    id: 'cli-007',
    nombre: 'Dra. Gabriela Solís Madrigal',
    telefono: '+506 8920-4411',
    email: 'gabi.solis@hospitalmetropolitano.com',
    categoria: 'CLIENTE_COMPRADOR',
    divisionCrm: 'COMPRADOR_SIN_PROPIEDAD',
    subclasificacionComprador: 'SIN_PROPIEDAD',
    tipoPropiedad: 'Casa',
    zonaDeseada: 'Escazú / Guachipelín',
    habitacionesReq: 4,
    banosReq: 3.5,
    usoSueloReq: 'Residencial Unifamiliar / Condominio',
    presupuesto: 420000,
    moneda: 'USD',
    estadoSeguimiento: 'ACTIVO',
    notas: 'Aún sin propiedad enviada o seleccionada. Requiere 4 dormitorios, jardín amplio para mascotas y estudio de oficina para teletrabajo en Escazú.',
    asesorResponsable: 'Director Inmobiliario',
    propertyTitle: 'Búsqueda Activa: Casa 4 Hab en Escazú',
    propertyLocation: 'Escazú / Guachipelín',
    propertyImage: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=800&q=80',
    fechaRegistro: '2026-03-08T11:00:00Z',
    documentosBancarios: [
      {
        id: 'doc-007-ced',
        tipo: 'CEDULA',
        nombreArchivo: 'Cedula_Vigente_Dra_Gabriela_Solis.pdf',
        fechaSubida: '2026-03-08T12:00:00Z',
        tamanoKb: 380,
        estado: 'VERIFICADO',
      },
      {
        id: 'doc-007-cpa',
        tipo: 'CPA',
        nombreArchivo: 'CPA_Ingresos_Medicos_Clinica.pdf',
        fechaSubida: '2026-03-08T12:05:00Z',
        tamanoKb: 750,
        estado: 'CARGADO',
      },
    ],
  },
  {
    id: 'cli-008',
    nombre: 'Ing. Esteban Valverde Castro',
    telefono: '+506 8833-7722',
    email: 'evalverde@amazon.com',
    categoria: 'CLIENTE_COMPRADOR',
    divisionCrm: 'COMPRADOR_SIN_PROPIEDAD',
    subclasificacionComprador: 'SIN_PROPIEDAD',
    tipoPropiedad: 'Apartamento',
    zonaDeseada: 'Sabana / Rohrmoser',
    habitacionesReq: 2,
    banosReq: 2,
    usoSueloReq: 'Residencial / Torre',
    presupuesto: 215000,
    moneda: 'USD',
    estadoSeguimiento: 'ACTIVO',
    notas: 'Aún sin propiedad enviada. Busca piso alto con balcón, vista y amenidades en Sabana Norte o Rohrmoser.',
    asesorResponsable: 'Liseth Ortega',
    propertyTitle: 'Búsqueda Activa: Apartamento en Sabana / Rohrmoser',
    propertyLocation: 'Sabana / Rohrmoser',
    propertyImage: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
    fechaRegistro: '2026-03-07T16:20:00Z',
  },
  {
    id: 'cli-009',
    nombre: 'Don Fernando Montero Quirós',
    telefono: '+506 8704-5511',
    email: 'fmontero@constructora.cr',
    categoria: 'CLIENTE_COMPRADOR',
    divisionCrm: 'COMPRADOR_SIN_PROPIEDAD',
    subclasificacionComprador: 'SIN_PROPIEDAD',
    tipoPropiedad: 'Lote',
    zonaDeseada: 'Curridabat / Pinares',
    areaTerrenoMinM2: 650,
    usoSueloReq: 'Residencial de Mediana Densidad / Mixto',
    presupuesto: 260000,
    moneda: 'USD',
    estadoSeguimiento: 'ACTIVO',
    notas: 'Buscando terreno plano con frente a calle pública min 14m y visado municipal para desarrollar 2 casas arquitectónicas.',
    asesorResponsable: 'Director Inmobiliario',
    propertyTitle: 'Búsqueda Activa: Lote 600m²+ Curridabat',
    propertyLocation: 'Curridabat / Pinares',
    propertyImage: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80',
    fechaRegistro: '2026-03-06T09:40:00Z',
  },
  {
    id: 'cli-002',
    nombre: 'Licda. Silvia Carvajal Mora',
    telefono: '+506 8390-1144',
    email: 'silvia.carvajal@abogados.cr',
    categoria: 'PROPIETARIO_VENDIENDO',
    divisionCrm: 'CLIENTE_VENDEDOR',
    tipoPropiedad: 'Lote',
    zonaDeseada: 'Pinares, Curridabat',
    usoSueloReq: 'Residencial',
    areaTerrenoMinM2: 720,
    propertyId: '3',
    propertyRef: 'BER-210',
    propertyTitle: 'Lote Residencial Panorámico',
    propertyPrice: 195000,
    propertyOperation: 'VENTA',
    propertyLocation: 'Pinares, Curridabat',
    propertyImage: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80',
    presupuesto: 195000,
    moneda: 'USD',
    estadoSeguimiento: 'ACTIVO',
    notas: 'Propietaria directa vendedora. Plano catastrado SJ-49201 con visado catastral y municipalidad. Disponibilidad de agua AYA aprobada.',
    asesorResponsable: 'Liseth Ortega',
    fechaRegistro: '2026-02-24T14:15:00Z',
  },
  {
    id: 'cli-003',
    nombre: 'Dra. Stephanie Morales Cordero',
    telefono: '+506 7102-3388',
    email: 'smorales@citi.com',
    categoria: 'CLIENTE_BUSCANDO_ALQUILER',
    divisionCrm: 'CLIENTE_BUSCANDO_ALQUILER',
    tipoPropiedad: 'Apartamento',
    zonaDeseada: 'Sabana Norte, San José',
    habitacionesReq: 2,
    banosReq: 2,
    propertyId: '4',
    propertyRef: 'BER-405',
    propertyTitle: 'Penthouse Vista Parque La Sabana',
    propertyPrice: 2400,
    propertyOperation: 'ALQUILER',
    propertyLocation: 'Sabana Norte, San José',
    propertyImage: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
    presupuesto: 2500,
    moneda: 'USD',
    estadoSeguimiento: 'VISITA_PROGRAMADA',
    notas: 'Directora regional en Citi Corp buscando apartamento en alquiler corporativo a 2 años con línea blanca.',
    asesorResponsable: 'Liseth Ortega',
    fechaRegistro: '2026-03-05T09:00:00Z',
  },
  {
    id: 'cli-004',
    nombre: 'Don Roberto Pacheco Dent',
    telefono: '+506 8812-9900',
    email: 'rpacheco@inversionespacheco.com',
    categoria: 'PROPIETARIO_ALQUILER',
    divisionCrm: 'PROPIETARIO_EN_ALQUILER',
    tipoPropiedad: 'Bodega',
    zonaDeseada: 'Lindora, Santa Ana',
    usoSueloReq: 'Industrial / Almacenaje',
    propertyId: '8',
    propertyRef: 'BER-704',
    propertyTitle: 'Bodega Industrial & Logística Lindora',
    propertyPrice: 3800,
    propertyOperation: 'ALQUILER',
    propertyLocation: 'Lindora, Santa Ana',
    propertyImage: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80',
    presupuesto: 3800,
    moneda: 'USD',
    estadoSeguimiento: 'ACTIVO',
    notas: 'Propietario de complejo de 3 bodegas industriales de 650 m² para arrendar con andén de carga y trifásica. Busca inquilino calificado.',
    asesorResponsable: 'Director Inmobiliario',
    fechaRegistro: '2026-01-20T16:45:00Z',
  },
  {
    id: 'cli-005',
    nombre: 'Lic. Carlos Arguedas Calderón',
    telefono: '+506 8722-6655',
    email: 'carguedas@broker-aliado.cr',
    categoria: 'ASESOR_INMOBILIARIO',
    divisionCrm: 'CORREDOR_COMPARTE_PROPIEDAD',
    tipoPropiedad: 'Edificio comercial',
    zonaDeseada: 'Rohrmoser, Pavas',
    usoSueloReq: 'Comercial / Oficinas',
    esAsesorExterno: true,
    empresaAsesor: 'Broker Colega / Alianza MLS',
    propertyId: '7',
    propertyRef: 'BER-520',
    propertyTitle: 'Edificio Corporativo en Rohrmoser',
    propertyPrice: 1200000,
    propertyOperation: 'VENTA',
    propertyLocation: 'Rohrmoser, Pavas',
    propertyImage: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80',
    presupuesto: 1200000,
    moneda: 'USD',
    estadoSeguimiento: 'EN_ANALISIS',
    notas: 'Socio corredor que comparte propiedad comercial para co-corretaje y publicación oficial. Comisión pactada 50/50.',
    asesorResponsable: 'Director Inmobiliario',
    fechaRegistro: '2026-03-02T11:20:00Z',
  },
  {
    id: 'cli-010',
    nombre: 'Licda. Marianela Soto Quesada',
    telefono: '+506 8388-9933',
    email: 'msoto@remax-platinum.cr',
    categoria: 'ASESOR_INMOBILIARIO',
    divisionCrm: 'CORREDOR_BUSCA_PROPIEDAD',
    tipoPropiedad: 'Casa',
    zonaDeseada: 'Santa Ana / Guachipelín',
    habitacionesReq: 3,
    banosReq: 3,
    esAsesorExterno: true,
    empresaAsesor: 'ReMax Platinum Costa Rica',
    presupuesto: 520000,
    moneda: 'USD',
    estadoSeguimiento: 'ACTIVO',
    notas: 'Socia corredora con cliente comprador precalificado buscando casa en condominio cerrado en Santa Ana o Guachipelín. Pide opciones para compartir 50/50.',
    asesorResponsable: 'Director Inmobiliario',
    fechaRegistro: '2026-03-09T15:00:00Z',
  },
  {
    id: 'cli-006',
    nombre: 'Mauricio Quesada Brenes',
    telefono: '+506 8311-5544',
    email: 'mquesada@brenes.co.cr',
    categoria: 'CLIENTE_COMPRADOR',
    divisionCrm: 'COMPRADOR_CON_PROPIEDAD_ENVIADA',
    subclasificacionComprador: 'PROPIEDAD_ENCONTRADA',
    tipoPropiedad: 'Lote',
    zonaDeseada: 'Manuel Antonio, Puntarenas',
    areaTerrenoMinM2: 1200,
    usoSueloReq: 'Turístico / Comercial',
    propertyId: '5',
    propertyRef: 'BER-312',
    propertyTitle: 'Lote de Playa Vista Océano',
    propertyPrice: 320000,
    propertyOperation: 'VENTA',
    propertyLocation: 'Manuel Antonio, Puntarenas',
    propertyImage: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    presupuesto: 350000,
    moneda: 'USD',
    estadoSeguimiento: 'VISITA_PROGRAMADA',
    notas: 'Lote enviado y seleccionado en Manuel Antonio. Inversionista nacional para desarrollo de 3 villas boutique bioclimáticas con asesoría técnica.',
    asesorResponsable: 'Director Inmobiliario',
    fechaRegistro: '2026-02-18T15:10:00Z',
    documentosBancarios: [
      {
        id: 'doc-006-ced',
        tipo: 'CEDULA',
        nombreArchivo: 'Cedula_Mauricio_Quesada.pdf',
        fechaSubida: '2026-02-20T10:00:00Z',
        tamanoKb: 410,
        estado: 'VERIFICADO',
      },
    ],
  },
];

export function isGenericClientName(name?: string): boolean {
  if (!name) return true;
  const n = name.trim().toLowerCase();
  return (
    n === 'contacto whatsapp' ||
    n === 'cliente whatsapp' ||
    n === 'cliente whatsapp web' ||
    n === 'nuevo contacto' ||
    n === 'nuevo prospecto' ||
    n === 'prospecto web' ||
    n === 'prospecto whatsapp' ||
    n === 'prospecto web / whatsapp' ||
    n === 'cliente interesado' ||
    n === 'prospecto' ||
    n === 'lead' ||
    n.startsWith('prospecto ') ||
    n.startsWith('prospecto+') ||
    n.startsWith('prospecto (') ||
    n.startsWith('contacto +') ||
    n.startsWith('lead +') ||
    n.startsWith('lead ')
  );
}

// Protege mutaciones manuales recientes contra respuestas retrasadas del polling de 4s
const pendingClientMutations = new Map<string, { client: ClientRecord; phoneKey: string; until: number }>();

function trackPendingClientMutation(client: ClientRecord, ttlMs = 12000) {
  const until = Date.now() + ttlMs;
  const phoneKey = normalizePhoneKey(client.telefono);
  pendingClientMutations.set(String(client.id), { client, phoneKey, until });
}

function purgeExpiredPendingMutations() {
  const now = Date.now();
  for (const [key, entry] of pendingClientMutations.entries()) {
    if (entry.until < now) {
      pendingClientMutations.delete(key);
    }
  }
}

export function normalizePhoneKey(phone?: string): string {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('506') && digits.endsWith('0')) {
    digits = digits.slice(0, 11);
  }
  if (digits.length >= 8) {
    return digits.slice(-8);
  }
  return digits;
}

export function deduplicateClients(list: ClientRecord[]): ClientRecord[] {
  if (!Array.isArray(list)) return [];
  const seenIds = new Set<string>();
  const phoneToClientIndex = new Map<string, number>();
  const result: ClientRecord[] = [];

  for (const client of list) {
    if (!client || !client.id) continue;
    if (seenIds.has(client.id)) continue;

    const phoneKey = normalizePhoneKey(client.telefono);

    if (phoneKey && phoneKey.length >= 8 && phoneToClientIndex.has(phoneKey)) {
      // Fusionar con registro existente que comparte el mismo teléfono
      const existingIdx = phoneToClientIndex.get(phoneKey)!;
      const existing = result[existingIdx];

      // El nombre manual o real siempre prevalece sobre nombres genéricos
      const existingIsGeneric = isGenericClientName(existing.nombre);
      const incomingIsGeneric = isGenericClientName(client.nombre);
      let chosenName = existing.nombre;
      if (existing.nombreManual && !client.nombreManual && !existingIsGeneric) {
        chosenName = existing.nombre;
      } else if (client.nombreManual && !incomingIsGeneric) {
        chosenName = client.nombre;
      } else if (existingIsGeneric && !incomingIsGeneric) {
        chosenName = client.nombre;
      } else if (!incomingIsGeneric && client.nombre) {
        const existingTs = new Date(existing.edicionManualAt || existing.updatedAt || 0).getTime();
        const incomingTs = new Date(client.edicionManualAt || client.updatedAt || 0).getTime();
        const existingVer = Number(existing.version || 0);
        const incomingVer = Number(client.version || 0);
        if (incomingVer > existingVer || incomingTs >= existingTs) {
          chosenName = client.nombre;
        }
      }

      // Preservar propiedad vinculada
      const chosenPropertyId = client.propertyId || existing.propertyId;
      const chosenPropertyRef = client.propertyRef || existing.propertyRef;
      const chosenPropertyTitle = client.propertyTitle || existing.propertyTitle;
      const chosenPropertyPrice = client.propertyPrice || existing.propertyPrice;
      const chosenPropertyImage = client.propertyImage || existing.propertyImage;
      const chosenPropertyLocation = client.propertyLocation || existing.propertyLocation;
      const chosenPropertyOperation = client.propertyOperation || existing.propertyOperation;

      // Combinar portafolio de propiedades sin duplicados
      const mergedPortfolioMap = new Map<string, any>();
      (existing.propiedadesCompartidas || []).forEach((p) => {
        if (p && (p.propertyId || p.propertyRef)) mergedPortfolioMap.set(p.propertyId || p.propertyRef, p);
      });
      (client.propiedadesCompartidas || []).forEach((p) => {
        if (p && (p.propertyId || p.propertyRef)) {
          const key = p.propertyId || p.propertyRef;
          const prev = mergedPortfolioMap.get(key);
          mergedPortfolioMap.set(key, prev ? { ...prev, ...p } : p);
        }
      });

      // Combinar operaciones comerciales individuales (HubSpot Deals)
      const mergedOpsMap = new Map<string, any>();
      (existing.operaciones || []).forEach((op) => {
        if (op && op.id) mergedOpsMap.set(op.id, op);
      });
      (client.operaciones || []).forEach((op) => {
        if (op && op.id) {
          const prev = mergedOpsMap.get(op.id);
          mergedOpsMap.set(op.id, prev ? { ...prev, ...op } : op);
        }
      });

      // Combinar historial de notas
      const mergedNotes = [...(client.notasHistorial || []), ...(existing.notasHistorial || [])];
      const seenNoteIds = new Set<string>();
      const dedupedNotes = mergedNotes.filter((n) => {
        if (!n || !n.id) return false;
        if (seenNoteIds.has(n.id)) return false;
        seenNoteIds.add(n.id);
        return true;
      });

      const existingTs = new Date(existing.edicionManualAt || existing.updatedAt || 0).getTime();
      const incomingTs = new Date(client.edicionManualAt || client.updatedAt || 0).getTime();
      const existingVer = Number(existing.version || 0);
      const incomingVer = Number(client.version || 0);
      const preferIncoming =
        (Boolean(client.edicionManual) && !existing.edicionManual) ||
        incomingTs > existingTs ||
        (incomingTs === existingTs && incomingVer >= existingVer);

      const baseMerged = preferIncoming ? { ...existing, ...client } : { ...client, ...existing };
      const pickedAdvisor = preferIncoming
        ? (client.asesorResponsable || existing.asesorResponsable)
        : (existing.asesorResponsable || client.asesorResponsable);

      result[existingIdx] = {
        ...baseMerged,
        id: existing.id,
        nombre: chosenName,
        nombreCompleto: chosenName || baseMerged.nombreCompleto,
        asesorResponsable: pickedAdvisor,
        nombreManual: Boolean(existing.nombreManual || client.nombreManual) && !isGenericClientName(chosenName),
        clasificacionManual: Boolean(existing.clasificacionManual || client.clasificacionManual),
        edicionManual: Boolean(existing.edicionManual || client.edicionManual),
        edicionManualAt:
          incomingTs >= existingTs
            ? (client.edicionManualAt || existing.edicionManualAt)
            : (existing.edicionManualAt || client.edicionManualAt),
        telefono: baseMerged.telefono || client.telefono || existing.telefono,
        propertyId: chosenPropertyId,
        propertyRef: chosenPropertyRef,
        propertyTitle: chosenPropertyTitle,
        propertyPrice: chosenPropertyPrice,
        propertyImage: chosenPropertyImage,
        propertyLocation: chosenPropertyLocation,
        propertyOperation: chosenPropertyOperation,
        propiedadesCompartidas: Array.from(mergedPortfolioMap.values()),
        operaciones: Array.from(mergedOpsMap.values()),
        notasHistorial: dedupedNotes,
        notas: cleanRemnantObservationText(client.notas || existing.notas),
      };
      seenIds.add(client.id);
      continue;
    }

    seenIds.add(client.id);
    const sanitizedClient: ClientRecord = {
      ...client,
      notas: cleanRemnantObservationText(client.notas),
      zonaDeseada:
        client.zonaDeseada === 'Gran Área Metropolitana (GAM), Costa Rica' ||
        client.zonaDeseada === 'Costa Rica'
          ? ''
          : client.zonaDeseada,
      whatsappExtraction: client.whatsappExtraction
        ? {
            ...client.whatsappExtraction,
            detallesClave: {
              ...(client.whatsappExtraction.detallesClave || {}),
              datosParaPublicacionOBusqueda: cleanRemnantObservationText(
                client.whatsappExtraction.detallesClave?.datosParaPublicacionOBusqueda
              ),
            },
          }
        : undefined,
    };

    const newIndex = result.length;
    result.push(sanitizedClient);
    if (phoneKey && phoneKey.length >= 8) {
      phoneToClientIndex.set(phoneKey, newIndex);
    }
  }
  return result;
}

export function getLocalClients(): ClientRecord[] {
  try {
    if (typeof window === 'undefined') return [];

    // 1. Priorizar caché en memoria si ya fue cargada y tiene datos
    if (cachedClients && cachedClients.length > 0) {
      return cachedClients;
    }

    const storageKey = getLocalClientsStorageKey();
    const raw = localStorage.getItem(storageKey);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Deduplicate parsed records
        const cleanParsed = deduplicateClients(parsed);
        // Normalize divisionCrm & buyer subclassification if missing on older cached items
        const normalized: ClientRecord[] = cleanParsed.map((c: ClientRecord): ClientRecord => {
          let updated = { ...c };
          const resolvedDiv = resolveClientDivision(updated);
          updated.divisionCrm = resolvedDiv;
          if (resolvedDiv === 'CLIENTE_BUSCANDO_ALQUILER') {
            updated.categoria = 'CLIENTE_BUSCANDO_ALQUILER';
            if (!updated.rolContacto || updated.rolContacto === 'COMPRADOR') {
              updated.rolContacto = 'INQUILINO';
            }
          } else if (resolvedDiv === 'PROPIETARIO_EN_ALQUILER') {
            updated.categoria = 'PROPIETARIO_ALQUILER';
            updated.rolContacto = 'PROPIETARIO_ALQUILER';
          } else if (resolvedDiv === 'CORREDOR_COMPARTE_PROPIEDAD') {
            updated.categoria = 'ASESOR_INMOBILIARIO';
            updated.rolContacto = 'ASESOR_COMISION';
            updated.esAsesorExterno = true;
            updated.colegajeDirection = 'CORREDOR_LE_SOLICITAMOS';
          } else if (resolvedDiv === 'CORREDOR_BUSCA_PROPIEDAD') {
            updated.categoria = 'ASESOR_INMOBILIARIO';
            updated.rolContacto = 'ASESOR_COMISION';
            updated.esAsesorExterno = true;
            if (!updated.colegajeDirection) {
              updated.colegajeDirection = 'CORREDOR_NOS_SOLICITA';
            }
          }
          if (updated.categoria === 'CLIENTE_COMPRADOR' && !updated.subclasificacionComprador) {
            updated.subclasificacionComprador = (updated.propertyId ? 'PROPIEDAD_ENCONTRADA' : 'SIN_PROPIEDAD') as BuyerSearchStatus;
          }
          return updated;
        });
        let safeList = normalized;
        const activePort = getActiveInstancePort();
        const isBermanInstance = (activePort === 3003) || (typeof window !== 'undefined' && window.location.hostname.toLowerCase().includes('berman'));

        // Aislamiento estricto: Si no es la instancia de Berman, eliminar cualquier cliente perteneciente a Berman que haya quedado en caché local
        if (!isBermanInstance && RECOVERED_REAL_CLIENTS && RECOVERED_REAL_CLIENTS.length > 0) {
          const bermanIds = new Set(RECOVERED_REAL_CLIENTS.map((c) => String(c.id)));
          safeList = safeList.filter((c) => !bermanIds.has(String(c.id)));
        }

        const finalClients = deduplicateClients(safeList);
        cachedClients = finalClients;
        return finalClients;
      }
    }

    // 2. Respaldo exclusivo de clientes reales para Berman Bienes Raíces (Puerto 3003 o bermanbienesraices.com)
    // NUNCA inyectar para rol ASESOR ni en las demás instancias (Rob 3001, Geilyn 3002, BigBroker 3000)
    const activeSession = getStoredCrmSession();
    if (activeSession?.crmRole === 'ASESOR') {
      return [];
    }
    const activePort = getActiveInstancePort();
    const isBermanInstance = (activePort === 3003) || (typeof window !== 'undefined' && window.location.hostname.toLowerCase().includes('berman'));

    if (isBermanInstance && RECOVERED_REAL_CLIENTS && RECOVERED_REAL_CLIENTS.length > 0) {
      const activeReal = RECOVERED_REAL_CLIENTS.filter((c) => !deletedClientIds.has(String(c.id)));
      if (activeReal.length > 0) {
        const cleanReal = deduplicateClients(
          activeReal.map((c) => ({
            ...c,
            divisionCrm: resolveClientDivision(c),
          }))
        );
        cachedClients = cleanReal;
        try {
          localStorage.setItem(storageKey, JSON.stringify(cleanReal));
        } catch (_) {}
        return cleanReal;
      }
    }

    // 3. Semilla demostrativa de BigBroker 2 (20 clientes ficticios con presupuestos y zonas reales para probar Smart Matching)
    if (DEMO_BIGBROKER_CLIENTS && DEMO_BIGBROKER_CLIENTS.length > 0) {
      const demoSeed = deduplicateClients(
        (DEMO_BIGBROKER_CLIENTS as ClientRecord[])
          .filter((c) => !deletedClientIds.has(String(c.id)))
          .map((c) => ({
            ...c,
            divisionCrm: resolveClientDivision(c),
          }))
      );
      cachedClients = demoSeed;
      return demoSeed;
    }

    return [];
  } catch (e) {
    console.warn('Error leyendo clientes locales', e);
    return [];
  }
}

export function saveLocalClients(list: ClientRecord[], options?: { skipServerSync?: boolean }) {
  try {
    const cleanList = deduplicateClients(list);
    const storageKey = getLocalClientsStorageKey();
    localStorage.setItem(storageKey, JSON.stringify(cleanList));
    cachedClients = cleanList;
    // Dispatch custom event for cross-component sync
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('clients_updated', { detail: cleanList }));
      if (!options?.skipServerSync) {
        fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cleanList),
        }).catch((e) => console.warn('[ClientDirectory] Aviso sync disco SSD:', e));
      }
    }
  } catch (e) {
    console.warn('Error guardando clientes locales', e);
  }
}

/**
 * Subscribes to real-time Client Directory changes with isolated local server storage
 */
let clientsListeners: ((clients: ClientRecord[]) => void)[] = [];
let cachedClients: ClientRecord[] | null = null;

export function subscribeClients(callback: (clients: ClientRecord[]) => void): () => void {
  // Always emit local cache first for instant responsiveness
  const initialData = cachedClients !== null ? cachedClients : deduplicateClients(getLocalClients());
  callback(initialData);
  
  clientsListeners.push(callback);

  // Sincronizar desde el servidor Node.js (disco SSD permanente multi-dispositivo)
  let lastClientsSyncFingerprint = '';
  const syncClientsFromServer = () => {
    if (typeof window === 'undefined') return;
    fetch(`/api/clients?_t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.blocked) {
          console.warn('[CRM Client Directory] Guardia del servidor bloqueó sincronización destructiva:', data.error);
          if (Array.isArray(data.clients)) {
            cachedClients = data.clients;
            clientsListeners.forEach((cb) => cb(data.clients));
          }
          return;
        }

        if (data && data.success) {
          if (Array.isArray(data.deletedIds)) {
            deletedClientIds = new Set(data.deletedIds.map(String));
            saveDeletedClientIdsLocally();
          }

          if (Array.isArray(data.clients) && data.clients.length > 0) {
            // Todo cliente activo en el servidor se desmarca irrevocablemente de lápidas
            data.clients.forEach((c: any) => {
              if (c && c.id) deletedClientIds.delete(String(c.id));
            });
            saveDeletedClientIdsLocally();

            const rawServerList = deduplicateClients(
              data.clients.filter((c: any) => !deletedClientIds.has(String(c.id)))
            );
            const serverList = rawServerList.map((c: ClientRecord): ClientRecord => {
              const resolvedDiv = resolveClientDivision(c);
              return {
                ...c,
                divisionCrm: resolvedDiv,
                colegajeDirection:
                  resolvedDiv === 'CORREDOR_COMPARTE_PROPIEDAD'
                    ? 'CORREDOR_LE_SOLICITAMOS'
                    : resolvedDiv === 'CORREDOR_BUSCA_PROPIEDAD'
                    ? (c.colegajeDirection || 'CORREDOR_NOS_SOLICITA')
                    : c.colegajeDirection,
              };
            });
            // Superponer mutaciones manuales recientes sobre la respuesta del servidor para evitar parpadeos o reversiones por polling
            purgeExpiredPendingMutations();
            const serverIds = new Set(serverList.map((c) => String(c.id)));
            const serverPhones = new Set(
              serverList.map((c) => normalizePhoneKey(c.telefono)).filter((pk) => pk.length >= 8)
            );
            const currentLocal = getLocalClients();
            const pendingOverrides = Array.from(pendingClientMutations.values()).map((p) => p.client);
            const unsyncedDrafts = currentLocal.filter((c) => {
              const pk = normalizePhoneKey(c.telefono);
              return !serverIds.has(String(c.id)) && (!pk || !serverPhones.has(pk));
            });

            // Para cada registro del servidor, aplicar si hay un override manual pendiente más reciente
            const serverWithPending = serverList.map((srv) => {
              const srvPk = normalizePhoneKey(srv.telefono);
              const pending = pendingOverrides.find(
                (p) => String(p.id) === String(srv.id) || (srvPk.length >= 8 && normalizePhoneKey(p.telefono) === srvPk)
              );
              if (!pending) return srv;
              const pendingTs = new Date(pending.edicionManualAt || pending.updatedAt || 0).getTime();
              const srvTs = new Date(srv.edicionManualAt || srv.updatedAt || 0).getTime();
              return pendingTs >= srvTs ? { ...srv, ...pending, id: srv.id } : srv;
            });

            const merged = deduplicateClients([...pendingOverrides, ...serverWithPending, ...unsyncedDrafts]);
            const mergedFp = `${merged.length}_${merged[0]?.id || ''}_${merged[0]?.edicionManualAt || ''}_${merged[merged.length - 1]?.id || ''}_${pendingOverrides.length}`;
            if (mergedFp === lastClientsSyncFingerprint) {
              return; // Sin cambios en el directorio, evitar escrituras repetidas a disco y re-renders
            }
            lastClientsSyncFingerprint = mergedFp;
            cachedClients = merged;
            try {
              localStorage.setItem(getLocalClientsStorageKey(), JSON.stringify(merged));
              localStorage.setItem(INITIALIZED_FLAG_KEY, 'true');
              window.dispatchEvent(new CustomEvent('clients_updated', { detail: merged }));
            } catch (_) {}
            clientsListeners.forEach((cb) => cb(merged));
          } else if (data.success && (!data.clients || data.clients.length === 0)) {
            if (data.scoped) {
              // Vista aislada por asesor sin clientes aún: respetar vacío sin subir caché de otro usuario
              cachedClients = [];
              try {
                localStorage.setItem(getLocalClientsStorageKey(), JSON.stringify([]));
              } catch (_) {}
              clientsListeners.forEach((cb) => cb([]));
            } else {
              // El servidor respondió vacío: NUNCA destruir el almacenamiento local del Titular
              const currentLocal = getLocalClients();
              if (currentLocal.length > 0) {
                fetch('/api/clients', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(currentLocal),
                }).catch(() => {});
                cachedClients = currentLocal;
                clientsListeners.forEach((cb) => cb(currentLocal));
              }
            }
          }
        }
      })
      .catch(() => {
        const localFallback = getLocalClients();
        if (localFallback.length > 0) {
          cachedClients = localFallback;
          clientsListeners.forEach((cb) => cb(localFallback));
        }
      });
  };

  const handleAuthChange = () => {
    cachedClients = null;
    lastClientsSyncFingerprint = '';
    syncClientsFromServer();
  };

  syncClientsFromServer();
  const unsubRealtimeClients = subscribeRealtimeTopic('clients', syncClientsFromServer);
  const pollInterval = setInterval(syncClientsFromServer, 8000);
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', syncClientsFromServer);
    window.addEventListener('crm_auth_changed', handleAuthChange);
  }

  return () => {
    unsubRealtimeClients();
    clearInterval(pollInterval);
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', syncClientsFromServer);
      window.removeEventListener('crm_auth_changed', handleAuthChange);
    }
    clientsListeners = clientsListeners.filter((cb) => cb !== callback);
  };
}

/**
 * Add a new client to the directory
 */
export async function addClientRecord(client: Omit<ClientRecord, 'id' | 'fechaRegistro'>): Promise<ClientRecord> {
  const newClient: ClientRecord = {
    ...client,
    id: `cli-${Date.now()}`,
    fechaRegistro: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(INITIALIZED_FLAG_KEY, 'true');
    } catch (e) {}
  }

  // Update local cache immediately without firing racing bulk POST /api/clients
  const current = getLocalClients();
  trackPendingClientMutation(newClient);
  const nextList = deduplicateClients([newClient, ...current.filter((c) => c.id !== newClient.id)]);
  saveLocalClients(nextList, { skipServerSync: true });

  // Sync individual client directly to server SSD storage (bypasses any 5% bulk guard)
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/clients/upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client: newClient, forceManual: true }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.client) {
          trackPendingClientMutation(data.client, 5000);
          const confirmed = deduplicateClients([data.client, ...getLocalClients().filter((c) => c.id !== data.client.id)]);
          saveLocalClients(confirmed, { skipServerSync: true });
          return data.client as ClientRecord;
        }
      } else if (res.status === 409) {
        const errData = await res.json().catch(() => null);
        if (errData?.duplicateOtherAdvisor) {
          pendingClientMutations.delete(String(newClient.id));
          const reverted = getLocalClients().filter((c) => c.id !== newClient.id);
          saveLocalClients(reverted, { skipServerSync: true });
          throw new Error(
            errData.error ||
              `Este cliente ya está registrado en la base de datos y asignado al asesor ${errData.assignedAdvisorName || 'Titular'}.`
          );
        }
      }
    } catch (err: any) {
      if (err?.message && /ya está registrado/i.test(err.message)) {
        throw err;
      }
    }
  }

  // Si el cliente viene enlazado a una propiedad, registrarlo en la propiedad inmediatamente
  const propTargetId = newClient.propertyId || newClient.propertyRef;
  if (propTargetId) {
    linkClientToProperty(propTargetId, {
      id: newClient.id,
      nombre: newClient.nombre,
      telefono: newClient.telefono,
      email: newClient.email,
      fecha: newClient.fechaRegistro,
      notas: newClient.notas,
      tipo: newClient.categoria,
    });
  }

  return newClient;
}

/**
 * Update an existing client in the directory
 */
export async function updateClientRecord(
  clientId: string,
  updatedFields: Partial<Omit<ClientRecord, 'id'>>,
  options?: { forceManual?: boolean }
): Promise<ClientRecord | null> {
  const current = getLocalClients();
  const targetPhoneKey = normalizePhoneKey(updatedFields.telefono);
  let existingClient = current.find((c) => c.id === clientId);
  if (!existingClient && targetPhoneKey.length >= 8) {
    existingClient = current.find((c) => normalizePhoneKey(c.telefono) === targetPhoneKey);
  }

  const now = new Date().toISOString();
  const baseId = existingClient?.id || clientId;
  const nextVersion = (Number(existingClient?.version) || 0) + 1;
  const incomingHasRealName = Boolean(updatedFields.nombre && !isGenericClientName(updatedFields.nombre));
  const isManualEdit =
    options?.forceManual === true ||
    (options?.forceManual !== false &&
      Boolean(
        updatedFields.edicionManual ||
        updatedFields.nombreManual ||
        incomingHasRealName ||
        updatedFields.asesorResponsable ||
        updatedFields.cedula !== undefined ||
        updatedFields.notas !== undefined ||
        updatedFields.presupuesto !== undefined ||
        updatedFields.zonaDeseada !== undefined
      ));

  const explicitUnlockAutoName = Boolean(isManualEdit && updatedFields.nombreManual === false);
  const existingHasManualLock = Boolean(
    existingClient?.nombreManual &&
    existingClient?.nombre?.trim() &&
    !isGenericClientName(existingClient.nombre)
  );

  let nameFieldsPatch: Partial<ClientRecord> = {};
  if (!isManualEdit && existingHasManualLock) {
    nameFieldsPatch = {
      nombre: existingClient!.nombre.trim(),
      nombreCompleto: existingClient!.nombre.trim(),
      nombreManual: true,
    };
  } else if (explicitUnlockAutoName) {
    nameFieldsPatch = {
      nombreManual: false,
    };
  } else if ((isManualEdit && incomingHasRealName) || updatedFields.nombreManual === true) {
    const cleanName = incomingHasRealName
      ? String(updatedFields.nombre).trim()
      : (existingClient?.nombre?.trim() || '');
    if (cleanName && !isGenericClientName(cleanName)) {
      nameFieldsPatch = {
        nombre: cleanName,
        nombreCompleto: cleanName,
        nombreManual: true,
      };
    }
  } else if (incomingHasRealName) {
    const cleanName = String(updatedFields.nombre).trim();
    nameFieldsPatch = {
      nombre: cleanName,
      nombreCompleto: cleanName,
      nombreManual: Boolean(existingClient?.nombreManual),
    };
  }

  const mergedFields: Partial<ClientRecord> = {
    ...updatedFields,
    ...nameFieldsPatch,
    ...(isManualEdit
      ? {
          edicionManual: true,
          edicionManualAt: now,
        }
      : {}),
  };

  const updatedClient: ClientRecord = existingClient
    ? { ...existingClient, ...mergedFields, id: existingClient.id, version: nextVersion, updatedAt: now }
    : ({
        categoria: 'CLIENTE_COMPRADOR',
        tipoPropiedad: 'Casa',
        estadoSeguimiento: 'ACTIVO',
        asesorResponsable: 'Director Inmobiliario',
        nombre: String(updatedFields.nombre || 'Nuevo Contacto'),
        telefono: String(updatedFields.telefono || ''),
        fechaRegistro: now,
        ...mergedFields,
        id: baseId,
        version: nextVersion,
        updatedAt: now,
      } as ClientRecord);

  // Proteger en caché local contra cualquier polling en vuelo
  trackPendingClientMutation(updatedClient);

  const others = current.filter((c) => c.id !== existingClient?.id && c.id !== baseId);
  const updatedList = deduplicateClients([updatedClient, ...others]);
  saveLocalClients(updatedList, { skipServerSync: true });

  // Guardar de forma atómica en el servidor Node.js sin disparar POST masivo paralelo
  let finalSavedClient: ClientRecord = updatedClient;
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/clients/upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client: updatedClient, forceManual: isManualEdit }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.client) {
          finalSavedClient = data.client;
          trackPendingClientMutation(finalSavedClient, 5000);
          const freshClients = deduplicateClients([
            finalSavedClient,
            ...getLocalClients().filter((c) => c.id !== finalSavedClient.id && c.id !== baseId),
          ]);
          saveLocalClients(freshClients, { skipServerSync: true });
        }
      } else if (res.status === 409) {
        const data = await res.json().catch(() => null);
        if (data?.client && !isManualEdit) {
          finalSavedClient = data.client;
          const freshClients = deduplicateClients([
            data.client,
            ...getLocalClients().filter((c) => c.id !== data.client.id),
          ]);
          saveLocalClients(freshClients, { skipServerSync: true });
        }
      }
    } catch (err) {
      console.warn('[ClientsStorage] Error en /api/clients/upsert:', err);
    }
  }

  if (updatedClient) {
    const propTargetId = updatedClient.propertyId || updatedClient.propertyRef;
    if (propTargetId) {
      linkClientToProperty(propTargetId, {
        id: updatedClient.id,
        nombre: updatedClient.nombre,
        telefono: updatedClient.telefono,
        email: updatedClient.email,
        fecha: updatedClient.fechaRegistro,
        notas: updatedClient.notas,
        tipo: updatedClient.categoria,
      });
    }
  }

  // ⚡ REGLA AUTOMÁTICA COLEGAJE: Sincronizar demandas de corredores/terceros ante cambios de embudo o descarte
  if (updatedFields.salesFunnelStage) {
    if (finalSavedClient && (finalSavedClient.categoria === 'ASESOR_INMOBILIARIO' || finalSavedClient.rolContacto === 'ASESOR_COMISION')) {
      const colMap: Record<string, string> = {
        VISITA_COORDINADA: 'VISITA_CONJUNTA',
        NEGOCIACION: 'OFERTA_EN_CURSO',
        CIERRE: 'CIERRE_Y_COMISION',
        GANADA: 'GANADA',
        PERDIDA: 'PERDIDA',
      };
      if (colMap[updatedFields.salesFunnelStage]) {
        updatedFields.colegajeFunnelStage = colMap[updatedFields.salesFunnelStage] as any;
        finalSavedClient.colegajeFunnelStage = colMap[updatedFields.salesFunnelStage] as any;
      }
    }
    import('./thirdPartyBrokerDemandsService').then(({ syncBrokerDemandsOnClientStageChange }) => {
      syncBrokerDemandsOnClientStageChange(baseId, updatedFields.salesFunnelStage!, updatedFields.motivoPerdida);
    }).catch(() => {});
  }
  if (updatedFields.colegajeFunnelStage) {
    const salesMap: Record<string, string> = {
      CONTACTO_ALIANZA: 'LEAD',
      PROPIEDADES_PROPUESTAS: 'CONTACTADO',
      VISITA_CONJUNTA: 'VISITA_COORDINADA',
      OFERTA_EN_CURSO: 'NEGOCIACION',
      CIERRE_Y_COMISION: 'CIERRE',
      GANADA: 'GANADA',
      PERDIDA: 'PERDIDA',
    };
    if (salesMap[updatedFields.colegajeFunnelStage]) {
      updatedFields.salesFunnelStage = salesMap[updatedFields.colegajeFunnelStage] as any;
      finalSavedClient.salesFunnelStage = salesMap[updatedFields.colegajeFunnelStage] as any;
    }
  }
  if (Array.isArray(updatedFields.propiedadesCompartidas)) {
    const descartadas = updatedFields.propiedadesCompartidas.filter((p) => p.tipoRelacion === 'DESCARTADA');
    if (descartadas.length > 0) {
      import('./thirdPartyBrokerDemandsService').then(({ syncBrokerDemandsOnClientRejection }) => {
        descartadas.forEach((d) => {
          syncBrokerDemandsOnClientRejection(baseId, d.propertyRef || d.propertyId, d.notas || 'Descartada por cliente');
        });
      }).catch(() => {});
    }
  }

  try {
    const docRef = doc(db, getClientsCollectionName(), baseId);
    const sanitized = cleanFirestoreData(finalSavedClient);
    setDoc(docRef, sanitized, { merge: true }).catch((err) => {
      console.warn('Error updating client in Firestore, local cache updated:', err);
    });
  } catch (err) {
    console.warn('Error preparing client Firestore update:', err);
  }

  return finalSavedClient;
}

/**
 * Limpia textos remanentes de plantillas automáticas o alertas internas
 * para que el campo de Observaciones Clave aparezca siempre limpio.
 */
export function cleanRemnantObservationText(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const text = raw.trim();
  if (!text) return '';

  if (
    text.includes('🚨 ALERTA CRM') ||
    text.includes('- Datos Alquiler (si aplica):') ||
    text.includes('- Visita / Placa:') ||
    text.includes('- Observación/Duda clave:') ||
    text.includes('Consulta técnica/legal sobre plano, gravamen o uso de suelo en estudio') ||
    text.startsWith('[WhatsApp IA -') ||
    text.startsWith('[WhatsApp Automático') ||
    text.startsWith('Interacción directa vía botón WhatsApp') ||
    text.startsWith('Prospecto de WhatsApp +')
  ) {
    return '';
  }

  return text;
}

/**
 * Elimina un cliente de forma 100% no bloqueante con lápida persistente (Tombstone).
 * La memoria, localStorage y UI se actualizan en 0ms para evitar cualquier congelamiento.
 * Las tareas en cascada (Firestore, calendario, alertas) se ejecutan en segundo plano.
 */
export async function deleteClientRecord(clientId: string): Promise<void> {
  const clientIdStr = String(clientId);
  deletedClientIds.add(clientIdStr);
  saveDeletedClientIdsLocally();

  isDirectoryInitializedInMemory = true;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(INITIALIZED_FLAG_KEY, 'true');
    } catch (e) {}
  }

  const current = getLocalClients();
  const clientToDelete = current.find((c) => String(c.id) === clientIdStr);
  const clientInfo = clientToDelete
    ? { nombre: clientToDelete.nombre, telefono: clientToDelete.telefono, email: clientToDelete.email }
    : undefined;

  // Si el cliente tenía una propiedad vinculada, preservarlo en el expediente de la propiedad
  if (clientToDelete) {
    const propTargetId = clientToDelete.propertyId || clientToDelete.propertyRef;
    if (propTargetId) {
      linkClientToProperty(propTargetId, {
        id: clientToDelete.id,
        nombre: clientToDelete.nombre,
        telefono: clientToDelete.telefono,
        email: clientToDelete.email,
        fecha: clientToDelete.fechaRegistro,
        notas: clientToDelete.notas,
        tipo: clientToDelete.categoria,
      });
    }
  }

  // 1. Eliminar de caché local y emitir eventos en 0 ms
  const nextList = current.filter((c) => String(c.id) !== clientIdStr);
  saveLocalClients(nextList);
  cachedClients = nextList;
  clientsListeners.forEach((cb) => cb(nextList));

  // Limpiar cualquier cliente seleccionado en sesión o almacenamiento
  if (typeof window !== 'undefined') {
    try {
      const stored = sessionStorage.getItem('crm_target_whatsapp_client');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && (String(parsed.id) === clientIdStr || (clientInfo?.telefono && parsed.telefono === clientInfo.telefono))) {
          sessionStorage.removeItem('crm_target_whatsapp_client');
        }
      }
    } catch (_) {}
    try {
      const storedLocal = localStorage.getItem('crm_target_whatsapp_client');
      if (storedLocal) {
        const parsed = JSON.parse(storedLocal);
        if (parsed && (String(parsed.id) === clientIdStr || (clientInfo?.telefono && parsed.telefono === clientInfo.telefono))) {
          localStorage.removeItem('crm_target_whatsapp_client');
        }
      }
    } catch (_) {}
  }

  try {
    window.dispatchEvent(new CustomEvent('clients_updated', { detail: nextList }));
    window.dispatchEvent(new Event('storage'));
  } catch (e) {}

  // 2. Eliminar de inmediato las conversaciones y mensajes de WhatsApp vinculados
  try {
    const { deleteWhatsAppConversationsForClient } = await import('./whatsAppCaptureService');
    await deleteWhatsAppConversationsForClient(clientIdStr, clientInfo);
  } catch (err) {
    console.warn('[ClientDirectory] Advertencia eliminando WhatsApp en cascada:', err);
  }

  // 3. Notificar al servidor Node.js en SSD (no bloqueante)
  if (typeof window !== 'undefined') {
    fetch(`/api/clients/${clientIdStr}`, { method: 'DELETE' }).catch(console.warn);
  }

  // 4. Cascada en segundo plano (asíncrona y desacoplada del hilo de renderizado)
  setTimeout(async () => {
    try {
      await deleteCascadeCalendarEventsForClient(clientIdStr, clientInfo);
    } catch (_) {}
    try {
      deleteCascadeAlertsForClient(clientIdStr, clientInfo);
    } catch (_) {}
    try {
      deleteCascadeInboundNotificationsForClient(clientInfo);
    } catch (_) {}
    try {
      await deleteCascadeMetaLeadForClient(clientIdStr, clientInfo);
    } catch (_) {}
    try {
      const docRef = doc(db, getClientsCollectionName(), clientIdStr);
      await deleteDoc(docRef);
    } catch (_) {}
  }, 10);
}

/**
 * Vacia el directorio de clientes en 0ms sin bloquear ni congelar la ventana del explorador.
 * Registra lápidas persistentes para todos los clientes actuales y ejecuta la limpieza
 * en cascada y Firestore en segundo plano de manera 100% resiliente.
 */
export async function clearAllClients(): Promise<void> {
  const current = getLocalClients();

  // Preservar clientes vinculados en el expediente de cada propiedad antes de vaciar
  current.forEach((client) => {
    const propTargetId = client.propertyId || client.propertyRef;
    if (propTargetId) {
      linkClientToProperty(propTargetId, {
        id: client.id,
        nombre: client.nombre,
        telefono: client.telefono,
        email: client.email,
        fecha: client.fechaRegistro,
        notas: client.notas,
        tipo: client.categoria,
      });
    }
    deletedClientIds.add(String(client.id));
  });
  saveDeletedClientIdsLocally();

  isDirectoryInitializedInMemory = true;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(INITIALIZED_FLAG_KEY, 'true');
    } catch (e) {}
  }

  // 1. Vaciar caché local e informar a la UI en 0 ms (cero congelamiento)
  saveLocalClients([]);
  cachedClients = [];
  clientsListeners.forEach((cb) => cb([]));

  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem('crm_target_whatsapp_client');
      localStorage.removeItem('crm_target_whatsapp_client');
    } catch (_) {}
  }

  try {
    window.dispatchEvent(new CustomEvent('clients_updated', { detail: [] }));
    window.dispatchEvent(new Event('storage'));
  } catch (e) {}

  // Vaciar conversaciones de WhatsApp vinculadas
  try {
    const { clearAllWhatsAppConversations } = await import('./whatsAppCaptureService');
    clearAllWhatsAppConversations();
  } catch (_) {}

  // 2. Vaciar en disco SSD del servidor Node.js
  if (typeof window !== 'undefined') {
    fetch('/api/clients', { method: 'DELETE' }).catch(console.warn);
  }

  // 3. Ejecutar limpieza profunda en segundo plano sin bloquear el hilo principal
  setTimeout(async () => {
    try {
      await clearAllClientCalendarEvents();
    } catch (_) {}
    try {
      clearAllGlobalDispatchedAlerts();
    } catch (_) {}
    try {
      clearAllInboundNotifications();
    } catch (_) {}

    try {
      const colRef = collection(db, getClientsCollectionName());
      const snapshot = await getDocs(colRef);
      if (!snapshot.empty) {
        const docs = snapshot.docs;
        const chunkSize = 400;
        for (let i = 0; i < docs.length; i += chunkSize) {
          const chunk = docs.slice(i, i + chunkSize);
          try {
            const batch = writeBatch(db);
            chunk.forEach((d) => batch.delete(d.ref));
            await batch.commit();
          } catch (batchErr) {
            const deletePromises = chunk.map((d) => deleteDoc(d.ref));
            await Promise.allSettled(deletePromises);
          }
        }
      }
    } catch (err) {
      console.warn('Limpieza en segundo plano de clientes finalizada con aviso:', err);
    }
  }, 10);
}

/**
 * Genera y puebla la base de datos automática del directorio con clientes de demostración
 * Escribe todos los contactos semilla estructurados en Firestore y caché local
 */
export async function generateAutomaticClientDatabase(): Promise<ClientRecord[]> {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(INITIALIZED_FLAG_KEY, 'true');
    } catch (e) {}
  }

  const seedList: ClientRecord[] = SEED_CLIENTS.map((c, idx) => ({
    ...c,
    id: c.id || `auto-${Date.now()}-${idx}`,
    fechaRegistro: new Date(Date.now() - idx * 3600000 * 12).toISOString(),
    divisionCrm: resolveClientDivision(c),
  }));

  // Guardar en caché local inmediatamente para despliegue instantáneo
  saveLocalClients(seedList);

  // Sincronizar en Firestore con setDoc (evita duplicados y preserva IDs)
  try {
    for (const client of seedList) {
      try {
        const docRef = doc(db, getClientsCollectionName(), client.id);
        const sanitized = cleanFirestoreData(client);
        await setDoc(docRef, sanitized, { merge: true });
      } catch (e) {
        // Fallback si no tiene permisos o error de red
      }
    }
  } catch (err) {
    console.warn('Error sincronizando directorio automático en Firestore:', err);
  }

  // Notificar actualización de almacenamiento
  try {
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new CustomEvent('clients_updated', { detail: seedList }));
  } catch (e) {
    // Non-browser context
  }

  return seedList;
}

/**
 * Reasigna todos los clientes cuyo asesor responsable era el agente eliminado
 * hacia el nuevo asesor maestro / titular
 */
export async function reassignClientsFromDeletedAgent(
  deletedAgentName: string,
  newMasterAgentName: string
): Promise<number> {
  const current = getLocalClients();
  let count = 0;
  const cleanDeletedName = deletedAgentName.trim().toLowerCase();

  const updated = current.map((c) => {
    const assignedName = (c.asesorResponsable || '').trim().toLowerCase();
    if (assignedName === cleanDeletedName || (cleanDeletedName && assignedName.includes(cleanDeletedName))) {
      count++;
      return {
        ...c,
        asesorResponsable: newMasterAgentName,
      };
    }
    return c;
  });

  if (count > 0) {
    saveLocalClients(updated);

    // Sync in Firestore if available
    try {
      for (const client of updated) {
        if (client.asesorResponsable === newMasterAgentName) {
          try {
            const docRef = doc(db, getClientsCollectionName(), client.id);
            await setDoc(docRef, { asesorResponsable: newMasterAgentName }, { merge: true });
          } catch (e) {
            // ignore network/permissions
          }
        }
      }
    } catch (err) {
      console.warn('Error syncing reassigned clients in Firestore:', err);
    }
  }

  return count;
}

/**
 * Obtener las operaciones comerciales individuales (Deals) registradas para un cliente
 */
export function getClientOperationDeals(clientId: string): ClientOperationDeal[] {
  const clients = getLocalClients();
  const client = clients.find((c) => c.id === clientId);
  return Array.isArray(client?.operaciones) ? client.operaciones : [];
}

/**
 * Agregar una nueva operación comercial individual (Deal) para un cliente.
 * Utiliza actualización granular independiente y atómica para evitar sobrescrituras.
 */
export async function addClientOperationDeal(
  clientId: string,
  dealData: Omit<ClientOperationDeal, 'id' | 'clientId' | 'fechaCreacion' | 'fechaUltimaActualizacion'>
): Promise<ClientOperationDeal> {
  const clients = getLocalClients();
  const client = clients.find((c) => c.id === clientId);
  if (!client) {
    throw new Error(`Cliente no encontrado con ID: ${clientId}`);
  }

  const now = new Date().toISOString();
  const newDeal: ClientOperationDeal = {
    ...dealData,
    id: `deal-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    clientId,
    clientNombre: dealData.clientNombre || client.nombre,
    clientTelefono: dealData.clientTelefono || client.telefono,
    version: 1,
    fechaCreacion: now,
    fechaUltimaActualizacion: now,
    updatedAt: now,
  };

  // 1. Actualización local optimista
  const existingDeals = Array.isArray(client.operaciones) ? client.operaciones : [];
  const updatedDeals = [newDeal, ...existingDeals.filter((d) => d.id !== newDeal.id)];
  const nextClientVersion = (Number(client.version) || 0) + 1;

  const updatedClient: ClientRecord = {
    ...client,
    operaciones: updatedDeals,
    version: nextClientVersion,
    updatedAt: now,
  };
  const updatedList = deduplicateClients(
    clients.map((c) => (c.id === clientId ? updatedClient : c))
  );
  saveLocalClients(updatedList);

  // 2. Persistencia granular atómica en servidor (actualiza sólo esta operación)
  if (typeof window !== 'undefined') {
    fetch(`/api/clients/${clientId}/deals/upsert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deal: newDeal }),
    }).catch(() => {});
  }

  return newDeal;
}

/**
 * Actualizar una operación comercial existente (Deal) de un cliente.
 * Utiliza actualización granular independiente con control de versión.
 */
export async function updateClientOperationDeal(
  clientId: string,
  dealId: string,
  updates: Partial<ClientOperationDeal>
): Promise<void> {
  const clients = getLocalClients();
  const client = clients.find((c) => c.id === clientId);
  if (!client) return;

  const existingDeals = Array.isArray(client.operaciones) ? client.operaciones : [];
  const targetDeal = existingDeals.find((d) => d.id === dealId);
  if (!targetDeal) return;

  const now = new Date().toISOString();
  const nextDealVersion = (Number(targetDeal.version) || 1) + 1;
  const updatedDeal: ClientOperationDeal = {
    ...targetDeal,
    ...updates,
    version: nextDealVersion,
    fechaUltimaActualizacion: now,
    updatedAt: now,
  };

  const updatedDeals = existingDeals.map((d) => (d.id === dealId ? updatedDeal : d));
  const nextClientVersion = (Number(client.version) || 0) + 1;

  const updatedClient: ClientRecord = {
    ...client,
    operaciones: updatedDeals,
    version: nextClientVersion,
    updatedAt: now,
  };
  const updatedList = deduplicateClients(
    clients.map((c) => (c.id === clientId ? updatedClient : c))
  );
  saveLocalClients(updatedList);

  // Persistencia granular en servidor con detección de conflicto 409
  if (typeof window !== 'undefined') {
    fetch(`/api/clients/${clientId}/deals/upsert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deal: updatedDeal }),
    })
      .then(async (res) => {
        if (res.status === 409) {
          console.warn(`[ClientDirectory] ⚠️ Conflicto 409 en operación ${dealId}. Rechazada modificación desactualizada.`);
          const data = await res.json().catch(() => null);
          if (data?.currentDeal) {
            // Sincronizar con el estado más reciente del servidor
            const freshClientDeals = updatedDeals.map((d) => (d.id === dealId ? data.currentDeal : d));
            const freshClient = { ...client, operaciones: freshClientDeals };
            saveLocalClients(deduplicateClients(clients.map((c) => (c.id === clientId ? freshClient : c))));
          }
        }
      })
      .catch(() => {});
  }
}

/**
 * Eliminar una operación comercial de un cliente (sin propagar eliminación destructiva a HubSpot)
 */
export async function deleteClientOperationDeal(
  clientId: string,
  dealId: string
): Promise<void> {
  const clients = getLocalClients();
  const client = clients.find((c) => c.id === clientId);
  if (!client) return;

  const existingDeals = Array.isArray(client.operaciones) ? client.operaciones : [];
  const updatedDeals = existingDeals.filter((d) => d.id !== dealId);
  const nextClientVersion = (Number(client.version) || 0) + 1;

  const updatedClient: ClientRecord = {
    ...client,
    operaciones: updatedDeals,
    version: nextClientVersion,
    updatedAt: new Date().toISOString(),
  };
  const updatedList = deduplicateClients(
    clients.map((c) => (c.id === clientId ? updatedClient : c))
  );
  saveLocalClients(updatedList);

  if (typeof window !== 'undefined') {
    fetch(`/api/clients/${clientId}/deals/${dealId}`, {
      method: 'DELETE',
    }).catch(() => {});
  }
}
