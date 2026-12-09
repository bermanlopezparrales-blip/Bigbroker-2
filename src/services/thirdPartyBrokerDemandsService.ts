import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
} from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { getExternalBrokerRequestsCollectionName } from './externalBrokerRequestsService';

export interface ThirdPartyBrokerDemand {
  id: string;
  // Corredor Solicitante
  corredorSolicitanteId?: string;
  corredorSolicitanteNombre: string;
  corredorSolicitanteEmpresa?: string;
  corredorSolicitanteTelefono: string;
  corredorSolicitanteEmail?: string;

  // Propiedad Solicitada / Vinculada
  tipoPropiedad: 'Casa' | 'Apartamento' | 'Lote' | 'Finca' | 'Edificio comercial' | 'Bodega' | 'Villa';
  operacion: 'VENTA' | 'ALQUILER';
  presupuestoMaximoUsd: number;
  presupuestoMaximoCrc?: number;
  monedaPresupuesto?: 'USD' | 'CRC';
  zonaDeseada: string;
  descripcionRequerimiento: string;
  detallesTecnicos?: string; // ej. 3 habs, 2 baños, 400 m²

  // Vinculación con Catálogo CRM Propio vs Propiedad Externa
  propertyId?: string;
  propertyRef?: string;
  propertyTitle?: string;
  propertyImageUrl?: string;
  isInventarioPropio?: boolean;

  // Tercero Localizado (quien tiene la propiedad o inventario disponible)
  terceroId?: string;
  terceroNombre?: string;
  terceroEmpresa?: string; // ej. Inmobiliaria Tercera, Dueño directo
  terceroTelefono?: string;
  terceroEmail?: string;
  propiedadTerceroRef?: string;
  propiedadTerceroLink?: string;
  precioTerceroUsd?: number;
  precioTerceroCrc?: number;
  monedaPrecioTercero?: 'USD' | 'CRC';
  estadoTercero:
    | 'POR_LOCALIZAR'
    | 'SONDEANDO'
    | 'LOCALIZADA'
    | 'VISITA_COORDINADA'
    | 'EN_NEGOCIACION'
    | 'CERRADA'
    | 'DESCARTADA';

  // CLIENTE POTENCIAL INVOLUCRADO (Evaluando la propiedad)
  clienteInvolucradoId?: string;
  clienteInvolucradoNombre?: string;
  clienteInvolucradoTelefono?: string;
  clienteInvolucradoEmail?: string;
  clienteInvolucradoStage?: string;
  clienteInvolucradoNotas?: string;
  fechaEnvioACliente?: string;

  // Porcentajes de Comisión de la Operación
  comisionTotalPct: number; // ej. 5% venta, 100% primer mes de alquiler
  nuestraComisionPct: number; // Porcentaje de comisión que llevamos nosotros en la operación (ej. 50%, 33.3%, etc.)
  comisionCorredorSolicitantePct: number; // Porcentaje para el colega solicitante
  comisionTerceroPct: number; // Porcentaje para el tercero (si aplica)

  // Montos calculados
  montoComisionTotalUsd?: number;
  montoComisionTotalCrc?: number;
  nuestraGananciaUsd?: number;
  nuestraGananciaCrc?: number;

  // Estado general de la intermediación
  status:
    | 'ACTIVA'
    | 'EN_GESTION_TERCERO'
    | 'VISITA_AGENDADA'
    | 'EN_OFERTA'
    | 'CERRADA_EXITO'
    | 'DESCARTADA_POR_CLIENTE'
    | 'CANCELADA';
  motivoDescarte?: string;
  motivoCancelacion?: string;
  fechaDescarte?: string;

  notasInternas?: string;
  asesorResponsable: string;
  createdAt: string;
  updatedAt?: string;
}

const LOCAL_STORAGE_KEY = 'terravia_demanda_colegas_terceros_local';
const EXCHANGE_RATE = 518.5;

const INITIAL_DEMANDS: ThirdPartyBrokerDemand[] = [
  {
    id: 'op-real-gus-011-huberth',
    corredorSolicitanteNombre: 'Gustavo Romero',
    corredorSolicitanteEmpresa: 'Inmobiliaria Aliada (MLS)',
    corredorSolicitanteTelefono: '+506 7258-1008',
    corredorSolicitanteEmail: 'gustavo.romero@inmobiliaria.cr',
    tipoPropiedad: 'Casa',
    operacion: 'VENTA',
    presupuestoMaximoUsd: 155340,
    presupuestoMaximoCrc: Math.round(155340 * EXCHANGE_RATE),
    zonaDeseada: 'San Antonio de Escazú',
    descripcionRequerimiento:
      'Operación activa en seguimiento: Propiedad compartida GUS-011 enviada por WhatsApp a cliente comprador. Alta interacción (46 lecturas registradas en telemetría).',
    detallesTecnicos: 'Casa contemporánea en condominio privado con seguridad y amenidades.',
    propertyId: 'gus-011',
    propertyRef: 'GUS-011',
    propertyTitle: 'EXCLUSIVA EN VENTA | ¡CASA EN VENTA EN SAN ANTONIO DE ESCAZÚ!',
    propertyImageUrl: '/api/uploads/properties/WhatsApp_Image_2026-11-07_1794091032097_aewk2w.jpg',
    isInventarioPropio: true,
    terceroNombre: 'Propietario / Broker Asociado',
    terceroEmpresa: 'Inmobiliaria Aliada',
    terceroTelefono: '+506 7258-1008',
    estadoTercero: 'VISITA_COORDINADA',
    clienteInvolucradoNombre: 'Huberth Laguna García',
    clienteInvolucradoTelefono: '+506 8477-9873',
    clienteInvolucradoStage: 'VISITA_COORDINADA',
    clienteInvolucradoNotas: 'Lead caliente evaluando ficha técnica. 46 lecturas registradas en métricas de la web.',
    comisionTotalPct: 5,
    nuestraComisionPct: 50,
    comisionCorredorSolicitantePct: 50,
    comisionTerceroPct: 0,
    montoComisionTotalUsd: 7767,
    montoComisionTotalCrc: Math.round(7767 * EXCHANGE_RATE),
    nuestraGananciaUsd: 3884,
    nuestraGananciaCrc: Math.round(3884 * EXCHANGE_RATE),
    status: 'VISITA_AGENDADA',
    notasInternas:
      'Propiedad enviada por WhatsApp al cliente el 09 de Noviembre. Acuerdo 50/50 formalizado con colega Gustavo Romero.',
    asesorResponsable: 'Berman López',
    createdAt: '2026-11-09T19:56:37.967Z',
  },
  {
    id: 'op-real-gus-007-eduardo',
    corredorSolicitanteNombre: 'Gustavo Romero',
    corredorSolicitanteEmpresa: 'Inmobiliaria Aliada',
    corredorSolicitanteTelefono: '+506 7258 1008',
    corredorSolicitanteEmail: 'gustavo.romero@inmobiliaria.cr',
    tipoPropiedad: 'Casa',
    operacion: 'ALQUILER',
    presupuestoMaximoUsd: 1950,
    presupuestoMaximoCrc: Math.round(1950 * EXCHANGE_RATE),
    zonaDeseada: 'Río Oro de Santa Ana',
    descripcionRequerimiento:
      'Operación activa de corretaje compartido: Inmueble en alquiler GUS-007 enviado a cliente interesado en condominio con piscina.',
    detallesTecnicos: '3 habitaciones, 2.5 baños, jardín privado, 2 parqueos.',
    propertyId: 'gus-007',
    propertyRef: 'GUS-007',
    propertyTitle: '¡CASA EN ALQUILER EN RÍO ORO DE SANTA ANA!',
    propertyImageUrl: '/api/uploads/properties/WhatsApp_Image_2026-10-28_1793223138468_dn0me8.jpg',
    isInventarioPropio: true,
    terceroNombre: 'Propietario Inmueble',
    terceroEmpresa: 'Inmobiliaria Aliada',
    terceroTelefono: '+506 7258 1008',
    estadoTercero: 'VISITA_COORDINADA',
    clienteInvolucradoNombre: 'Eduardo BM',
    clienteInvolucradoTelefono: '+506 6132-3262',
    clienteInvolucradoStage: 'CONTACTADO',
    clienteInvolucradoNotas: 'Cliente evaluando activamente (20 aperturas registradas en telemetría de envío).',
    comisionTotalPct: 100, // 1 mes de alquiler
    nuestraComisionPct: 50,
    comisionCorredorSolicitantePct: 50,
    comisionTerceroPct: 0,
    montoComisionTotalUsd: 1950,
    montoComisionTotalCrc: Math.round(1950 * EXCHANGE_RATE),
    nuestraGananciaUsd: 975,
    nuestraGananciaCrc: Math.round(975 * EXCHANGE_RATE),
    status: 'ACTIVA',
    notasInternas:
      'Enviada por WhatsApp. Comisión pactada 50% del primer mes de alquiler ($975 USD para nuestra agencia).',
    asesorResponsable: 'Berman López',
    createdAt: '2026-11-09T19:41:51.506Z',
  },
  {
    id: 'op-real-jen-005-fiorela',
    corredorSolicitanteNombre: 'Jenny Navarro',
    corredorSolicitanteEmpresa: 'Jenny Navarro Bienes Raíces',
    corredorSolicitanteTelefono: '+506 71478751',
    tipoPropiedad: 'Casa',
    operacion: 'VENTA',
    presupuestoMaximoUsd: 188350,
    presupuestoMaximoCrc: Math.round(188350 * EXCHANGE_RATE),
    zonaDeseada: 'Ciudad Colón / Mussi',
    descripcionRequerimiento:
      'Propiedad compartida en exclusiva con colega Jenny Navarro. Enviada a clienta Fiorela Trejos.',
    detallesTecnicos: 'Casa amplia muy cerca de Mussi. Acepta ofertas razonables.',
    propertyId: 'jen-005',
    propertyRef: 'JEN-005',
    propertyTitle: '¡CASA EN VENTA EN CIUDAD COLÓN, MUY CERCA DE MUSSI!',
    propertyImageUrl: '/api/uploads/properties/WhatsApp_Image_2026-10-27_1793211667323_uqziln.jpg',
    isInventarioPropio: true,
    terceroNombre: 'Jenny Navarro (Colega Captadora)',
    terceroEmpresa: 'Jenny Navarro',
    terceroTelefono: '+506 71478751',
    estadoTercero: 'LOCALIZADA',
    clienteInvolucradoNombre: 'Fiorela Trejos',
    clienteInvolucradoTelefono: '+506 8724-2725',
    clienteInvolucradoStage: 'LEAD',
    clienteInvolucradoNotas: 'Enviada por WhatsApp. En evaluación inicial.',
    comisionTotalPct: 5,
    nuestraComisionPct: 50,
    comisionCorredorSolicitantePct: 50,
    comisionTerceroPct: 0,
    montoComisionTotalUsd: 9418,
    montoComisionTotalCrc: Math.round(9418 * EXCHANGE_RATE),
    nuestraGananciaUsd: 4709,
    nuestraGananciaCrc: Math.round(4709 * EXCHANGE_RATE),
    status: 'ACTIVA',
    notasInternas: 'Reparto 50/50 formalizado en ficha de captación compartida.',
    asesorResponsable: 'Berman López',
    createdAt: '2026-11-09T22:58:24.596Z',
  },
  {
    id: 'op-real-jen-002-niki',
    corredorSolicitanteNombre: 'Jenny Navarro',
    corredorSolicitanteEmpresa: 'Inmobiliaria Aliada',
    corredorSolicitanteTelefono: '+506 7147-8751',
    tipoPropiedad: 'Casa',
    operacion: 'ALQUILER',
    presupuestoMaximoUsd: 1340,
    presupuestoMaximoCrc: Math.round(1340 * EXCHANGE_RATE),
    zonaDeseada: 'Sabanilla de Montes de Oca',
    descripcionRequerimiento:
      'Casa amplia en alquiler compartida con Jenny Navarro. Enviada a clienta Niki para alquiler de largo plazo.',
    detallesTecnicos: 'Casa de 3 habitaciones, 2 baños, cochera y patio.',
    propertyId: 'jen-002',
    propertyRef: 'JEN-002',
    propertyTitle: '¡CASA AMPLIA EN ALQUILER EN SABANILLA!',
    propertyImageUrl: '/api/uploads/properties/WhatsApp_Image_2026-10-27_1793131584214_xny6x0.jpg',
    isInventarioPropio: true,
    terceroNombre: 'Jenny Navarro',
    terceroTelefono: '+506 7147-8751',
    estadoTercero: 'VISITA_COORDINADA',
    clienteInvolucradoNombre: 'NIki Alquiler',
    clienteInvolucradoTelefono: '+506 6008-3840',
    clienteInvolucradoStage: 'VISITA_COORDINADA',
    clienteInvolucradoNotas: 'Clienta muy interesada: 42 aperturas registradas en telemetría de envío.',
    comisionTotalPct: 100,
    nuestraComisionPct: 50,
    comisionCorredorSolicitantePct: 50,
    comisionTerceroPct: 0,
    montoComisionTotalUsd: 1340,
    montoComisionTotalCrc: Math.round(1340 * EXCHANGE_RATE),
    nuestraGananciaUsd: 670,
    nuestraGananciaCrc: Math.round(670 * EXCHANGE_RATE),
    status: 'VISITA_AGENDADA',
    notasInternas: 'Comisión primer mes 50/50 ($670 USD).',
    asesorResponsable: 'Berman López',
    createdAt: '2026-11-09T13:18:48.760Z',
  },
  {
    id: 'op-real-gei-003-geilyn',
    corredorSolicitanteNombre: 'Geilyn Valverde',
    corredorSolicitanteEmpresa: 'Inmobiliaria Aliada Heredia',
    corredorSolicitanteTelefono: '+506 7158-8228',
    tipoPropiedad: 'Casa',
    operacion: 'VENTA',
    presupuestoMaximoUsd: 223301,
    presupuestoMaximoCrc: Math.round(223301 * EXCHANGE_RATE),
    zonaDeseada: 'San Rafael de Heredia',
    descripcionRequerimiento:
      'Propiedad en venta compartida GEI-003 con corredora Geilyn Valverde. Enviada a clientes prospectos.',
    detallesTecnicos: 'Casa de montaña contemporánea en condominio cerrado.',
    propertyId: 'gei-003',
    propertyRef: 'GEI-003',
    propertyTitle: '¡CASA EN VENTA EN SAN RAFAEL DE HEREDIA!',
    propertyImageUrl: '/api/uploads/properties/WhatsApp_Image_2026-11-05_1794077521553_mzzv4h.jpg',
    isInventarioPropio: true,
    terceroNombre: 'Geilyn Valverde',
    terceroTelefono: '+506 7158-8228',
    estadoTercero: 'LOCALIZADA',
    clienteInvolucradoNombre: 'Geilyn Valverde (Prospecto Directo)',
    clienteInvolucradoTelefono: '+506 7158-8228',
    clienteInvolucradoStage: 'CONTACTADO',
    clienteInvolucradoNotas: 'Enviada por WhatsApp. En seguimiento.',
    comisionTotalPct: 5,
    nuestraComisionPct: 50,
    comisionCorredorSolicitantePct: 50,
    comisionTerceroPct: 0,
    montoComisionTotalUsd: 11165,
    montoComisionTotalCrc: Math.round(11165 * EXCHANGE_RATE),
    nuestraGananciaUsd: 5583,
    nuestraGananciaCrc: Math.round(5583 * EXCHANGE_RATE),
    status: 'ACTIVA',
    notasInternas: 'Comisión compartida 50/50 formalizada en CRM.',
    asesorResponsable: 'Berman López',
    createdAt: '2026-11-09T16:44:05.536Z',
  },
  {
    id: 'op-real-rob-002-curridabat',
    corredorSolicitanteNombre: 'Roberto Lopez',
    corredorSolicitanteEmpresa: 'Prosperidad Inmobiliaria',
    corredorSolicitanteTelefono: '+506 6489-8613',
    tipoPropiedad: 'Apartamento',
    operacion: 'ALQUILER',
    presupuestoMaximoUsd: 550,
    presupuestoMaximoCrc: Math.round(550 * EXCHANGE_RATE),
    zonaDeseada: 'Curridabat',
    descripcionRequerimiento:
      'Oportunidad de alquiler apartamento en Curridabat compartido con Roberto López.',
    detallesTecnicos: 'Apartamento de 1 habitación, céntrico y seguro.',
    propertyId: 'rob-002',
    propertyRef: 'ROB-002',
    propertyTitle: 'Oportunidad de Alquiler Apartamento en Curridabat .',
    propertyImageUrl: '/api/uploads/properties/WhatsApp_Image_2026-10-11_1792051604169_m5otg4.jpg',
    isInventarioPropio: true,
    terceroNombre: 'Roberto Lopez',
    terceroTelefono: '+506 6489-8613',
    estadoTercero: 'LOCALIZADA',
    clienteInvolucradoNombre: 'Prospecto Web / WhatsApp',
    clienteInvolucradoStage: 'LEAD',
    clienteInvolucradoNotas: 'Interacción web orgánica registrada.',
    comisionTotalPct: 100,
    nuestraComisionPct: 50,
    comisionCorredorSolicitantePct: 50,
    comisionTerceroPct: 0,
    montoComisionTotalUsd: 550,
    montoComisionTotalCrc: Math.round(550 * EXCHANGE_RATE),
    nuestraGananciaUsd: 275,
    nuestraGananciaCrc: Math.round(275 * EXCHANGE_RATE),
    status: 'ACTIVA',
    notasInternas: 'Comisión primer mes 50/50 ($275 USD).',
    asesorResponsable: 'Berman López',
    createdAt: '2026-11-09T19:20:20.630Z',
  },
];

export function getPropertyCoverImage(demand: Partial<ThirdPartyBrokerDemand>): string {
  if (demand.propertyImageUrl) return demand.propertyImageUrl;
  switch (demand.tipoPropiedad) {
    case 'Apartamento':
      return 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80';
    case 'Lote':
    case 'Finca':
      return 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80';
    case 'Bodega':
      return 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80';
    case 'Edificio comercial':
      return 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80';
    case 'Villa':
      return 'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=800&q=80';
    case 'Casa':
    default:
      return 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80';
  }
}

export function getLocalDemands(): ThirdPartyBrokerDemand[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('Error reading local demands:', e);
  }
  return INITIAL_DEMANDS;
}

export function saveLocalDemands(list: ThirdPartyBrokerDemand[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    // Sincronizar en segundo plano con el servidor SSD
    if (typeof window !== 'undefined') {
      fetch('/api/broker-demands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(list),
      }).catch(() => {});
    }
  } catch (e) {
    console.warn('Error saving local demands:', e);
  }
}

/**
 * Fetch demands from Firestore or fallback to localStorage
 */
export async function getThirdPartyBrokerDemands(): Promise<ThirdPartyBrokerDemand[]> {
  try {
    const colRef = collection(db, getExternalBrokerRequestsCollectionName());
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const remote = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ThirdPartyBrokerDemand));
      saveLocalDemands(remote);
      return remote;
    }
  } catch (err) {
    console.warn('Firestore offline reading demands, using local:', err);
  }
  return getLocalDemands();
}

/**
 * Real-time subscription to demands collection
 */
export function subscribeThirdPartyBrokerDemands(
  onUpdate: (demands: ThirdPartyBrokerDemand[]) => void
): () => void {
  // Sincronizar en segundo plano desde el endpoint SSD del servidor
  if (typeof window !== 'undefined') {
    fetch('/api/broker-demands')
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.demands) && data.demands.length > 0) {
          saveLocalDemands(data.demands);
          onUpdate(data.demands);
        }
      })
      .catch(() => {});
  }

  try {
    const colRef = collection(db, getExternalBrokerRequestsCollectionName());
    return onSnapshot(
      colRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ThirdPartyBrokerDemand));
          saveLocalDemands(list);
          onUpdate(list);
        } else {
          onUpdate(getLocalDemands());
        }
      },
      (err) => {
        console.warn('Snapshot listener error on broker demands, using local:', err);
        onUpdate(getLocalDemands());
      }
    );
  } catch (e) {
    console.warn('Error subscribing to broker demands:', e);
    onUpdate(getLocalDemands());
    return () => {};
  }
}

/**
 * COMPILADOR AUTOMÁTICO DE OPERACIONES Y PROCESOS DE ENVÍO:
 * Compila y unifica automáticamente todas las propiedades enviadas a clientes
 * en el Radar de Métricas y Catálogo con corretaje compartido,
 * asegurando que cada envío tenga su referencia de cliente, foto de inventario y comisión 50/50.
 */
export async function syncOperationsFromTracking(): Promise<ThirdPartyBrokerDemand[]> {
  try {
    const res = await fetch('/api/broker-demands/compile', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.demands) && data.demands.length > 0) {
        saveLocalDemands(data.demands);
        return data.demands;
      }
    }
  } catch (e) {
    console.warn('[BrokerDemands] Aviso al compilar desde servidor:', e);
  }

  // Fallback a /api/broker-demands
  try {
    const res = await fetch('/api/broker-demands');
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.demands) && data.demands.length > 0) {
        saveLocalDemands(data.demands);
        return data.demands;
      }
    }
  } catch (_) {}

  return getLocalDemands();
}

/**
 * Add a new broker demand with third party sourcing and commission calculation
 */
export async function addThirdPartyBrokerDemand(
  data: Omit<ThirdPartyBrokerDemand, 'id' | 'createdAt'>
): Promise<ThirdPartyBrokerDemand> {
  const newDemand: ThirdPartyBrokerDemand = {
    ...data,
    id: `req-tercero-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };

  try {
    const colRef = collection(db, getExternalBrokerRequestsCollectionName());
    const sanitized = cleanFirestoreData(newDemand);
    const docRef = await addDoc(colRef, sanitized);
    newDemand.id = docRef.id;
  } catch (e) {
    console.warn('Error saving demand to Firestore, persisting locally:', e);
  }

  const current = getLocalDemands();
  saveLocalDemands([newDemand, ...current]);
  return newDemand;
}

/**
 * Update an existing broker demand
 */
export async function updateThirdPartyBrokerDemand(
  id: string,
  updates: Partial<ThirdPartyBrokerDemand>
): Promise<void> {
  const updatedData = { ...updates, updatedAt: new Date().toISOString() };

  try {
    const docRef = doc(db, getExternalBrokerRequestsCollectionName(), id);
    const sanitized = cleanFirestoreData(updatedData);
    await updateDoc(docRef, sanitized);
  } catch (e) {
    console.warn('Error updating demand in Firestore, updating locally:', e);
  }

  const current = getLocalDemands();
  const next = current.map((item) => (item.id === id ? { ...item, ...updatedData } : item));
  saveLocalDemands(next);
}

/**
 * Delete a broker demand
 */
export async function deleteThirdPartyBrokerDemand(id: string): Promise<void> {
  try {
    const docRef = doc(db, getExternalBrokerRequestsCollectionName(), id);
    await deleteDoc(docRef);
  } catch (e) {
    console.warn('Error deleting demand from Firestore:', e);
  }

  const current = getLocalDemands();
  const next = current.filter((item) => item.id !== id);
  saveLocalDemands(next);
}

/**
 * REGLA AUTOMÁTICA DE DESCARTE:
 * Cuando un cliente potencial involucrado rechaza la propiedad compartida (por WhatsApp o en su expediente),
 * se busca la intermediación y se actualiza a DESCARTADA_POR_CLIENTE, restándola automáticamente de la proyección.
 */
export async function syncBrokerDemandsOnClientRejection(
  clientId: string,
  propertyIdOrRef: string,
  reason: string = 'Rechazada por el cliente en conversación o expediente'
): Promise<number> {
  const current = getLocalDemands();
  let updatedCount = 0;

  const cleanPropRef = (propertyIdOrRef || '').toLowerCase().trim();

  for (const item of current) {
    // Coincidencia por cliente involucrado
    const matchClient =
      (item.clienteInvolucradoId && item.clienteInvolucradoId === clientId) ||
      (item.clienteInvolucradoTelefono && clientId && item.clienteInvolucradoTelefono.replace(/\D/g, '').includes(clientId.replace(/\D/g, '')));

    // Coincidencia por propiedad (si se pasó referencia o propiedad)
    const matchProperty =
      !cleanPropRef ||
      (item.propertyId && item.propertyId.toLowerCase() === cleanPropRef) ||
      (item.propertyRef && item.propertyRef.toLowerCase().includes(cleanPropRef)) ||
      (item.propiedadTerceroRef && item.propiedadTerceroRef.toLowerCase().includes(cleanPropRef));

    if (matchClient && matchProperty) {
      if (item.status !== 'DESCARTADA_POR_CLIENTE' && item.status !== 'CANCELADA') {
        item.status = 'DESCARTADA_POR_CLIENTE';
        item.motivoDescarte = reason;
        item.fechaDescarte = new Date().toISOString();
        item.updatedAt = new Date().toISOString();
        updatedCount++;
        // Notificar en Firestore si es posible
        try {
          const docRef = doc(db, getExternalBrokerRequestsCollectionName(), item.id);
          await updateDoc(docRef, cleanFirestoreData({
            status: 'DESCARTADA_POR_CLIENTE',
            motivoDescarte: reason,
            fechaDescarte: item.fechaDescarte,
            updatedAt: item.updatedAt,
          }));
        } catch (_) {}
      }
    }
  }

  if (updatedCount > 0) {
    saveLocalDemands(current);
    console.log(`[BrokerDemands] ⚡ Regla Automática: ${updatedCount} demanda(s) de colega marcadas como DESCARTADA_POR_CLIENTE.`);
  }

  return updatedCount;
}

/**
 * REGLA AUTOMÁTICA DE EMBUDO EN PERDIDA:
 * Si el cliente potencial involucrado se mueve a la etapa 'PERDIDA' en el embudo de ventas,
 * el negocio de corretaje compartido se cancela automáticamente y se excluye de la estimación.
 */
export async function syncBrokerDemandsOnClientStageChange(
  clientId: string,
  newStage: string,
  reason?: string
): Promise<number> {
  const current = getLocalDemands();
  let updatedCount = 0;

  for (const item of current) {
    const matchClient =
      (item.clienteInvolucradoId && item.clienteInvolucradoId === clientId) ||
      (item.clienteInvolucradoTelefono && clientId && item.clienteInvolucradoTelefono.replace(/\D/g, '').includes(clientId.replace(/\D/g, '')));

    if (matchClient) {
      item.clienteInvolucradoStage = newStage;
      item.updatedAt = new Date().toISOString();

      if (newStage === 'PERDIDA') {
        if (item.status !== 'CANCELADA' && item.status !== 'DESCARTADA_POR_CLIENTE') {
          item.status = 'CANCELADA';
          item.motivoCancelacion = reason || 'Cliente pasó a etapa PERDIDA en el embudo de ventas.';
          item.fechaDescarte = new Date().toISOString();
          updatedCount++;
        }
      } else if (newStage === 'VISITA_COORDINADA' && item.status === 'ACTIVA') {
        item.status = 'VISITA_AGENDADA';
        updatedCount++;
      } else if (newStage === 'NEGOCIACION' && (item.status === 'ACTIVA' || item.status === 'VISITA_AGENDADA')) {
        item.status = 'EN_OFERTA';
        updatedCount++;
      } else if (newStage === 'GANADA' || newStage === 'CIERRE') {
        if (newStage === 'GANADA') {
          item.status = 'CERRADA_EXITO';
          updatedCount++;
        }
      }

      try {
        const docRef = doc(db, getExternalBrokerRequestsCollectionName(), item.id);
        await updateDoc(docRef, cleanFirestoreData({
          clienteInvolucradoStage: item.clienteInvolucradoStage,
          status: item.status,
          motivoCancelacion: item.motivoCancelacion,
          fechaDescarte: item.fechaDescarte,
          updatedAt: item.updatedAt,
        }));
      } catch (_) {}
    }
  }

  if (updatedCount > 0) {
    saveLocalDemands(current);
    console.log(`[BrokerDemands] ⚡ Regla Automática de Embudo: ${updatedCount} demanda(s) sincronizadas con etapa ${newStage}.`);
  }

  return updatedCount;
}
