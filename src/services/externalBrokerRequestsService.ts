import {
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
} from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { getSettingsDocId } from './agencySettingsService';

export function getExternalBrokerRequestsCollectionName(): string {
  return `requerimientos_colegas_terceros_${getSettingsDocId()}`;
}

export type ExternalBrokerRequirementStatus =
  | 'BUSCANDO_TERCERO'
  | 'PROPIEDAD_UBICADA'
  | 'EN_NEGOCIACION'
  | 'VISITA_AGENDADA'
  | 'EN_CIERRE'
  | 'CERRADA_COBRADA'
  | 'DESCARTADA';

export interface ExternalBrokerRequirement {
  id: string;
  ref: string; // ej. REQ-COL-101
  createdAt: string;
  updatedAt: string;
  status: ExternalBrokerRequirementStatus;
  modalidad: 'VENTA' | 'ALQUILER';

  // 1. Corredor Colega Solicitante (que busca la propiedad)
  corredorNombre: string;
  corredorEmpresa?: string;
  corredorTelefono: string;
  corredorEmail?: string;

  // 2. Características de la propiedad que busca el colega
  tipoPropiedad: string;
  zonaInteres: string;
  presupuestoMaximo: number;
  moneda: 'USD' | 'CRC';
  detallesRequerimiento?: string;
  habitacionesMin?: number;
  banosMin?: number;
  terrenoM2Min?: number;
  construccionM2Min?: number;

  // 3. Tercero que tiene o provee el inmueble (no está en inventario propio)
  terceroNombre: string;
  terceroTipo: 'PROPIETARIO_DIRECTO' | 'OTRO_CORREDOR' | 'DESARROLLADOR' | 'TERCERO_CONTACTO';
  terceroTelefono: string;
  terceroPropiedadRef?: string;
  terceroUbicacion?: string;
  terceroPrecioPretendido?: number;

  // 4. Porcentajes de Comisión de la Operación
  comisionTotalPactadaPct: number; // ej. 5% sobre venta, o 100% primer mes alquiler
  nuestroPorcentajeComision: number; // PORCENTAJE QUE LLEVAMOS NOSOTROS en la operación (ej. 50%, 40%, 30%)
  porcentajeColegaSolicitante: number; // Porcentaje que lleva el colega solicitante (ej. 50%)
  porcentajeTercero?: number; // Porcentaje que lleva el tercero si es otro corredor (opcional)

  // Montos calculados
  comisionTotalEstimadaUsd: number;
  nuestraComisionMontoEstimadaUsd: number;
  nuestraComisionMontoEstimadaCrc: number;

  // Notas y seguimiento
  notas?: string;
}

const STORAGE_KEY = 'terravia_external_broker_requirements_v1';
const EXCHANGE_RATE = 518.5; // CRC per USD

const SEED_REQUIREMENTS: ExternalBrokerRequirement[] = [
  {
    id: 'req-col-101',
    ref: 'REQ-COL-101',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 20).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    status: 'VISITA_AGENDADA',
    modalidad: 'VENTA',
    corredorNombre: 'Lic. Rodrigo Jiménez Calvo',
    corredorEmpresa: 'RE/MAX Prime Costa Rica',
    corredorTelefono: '50688849920',
    corredorEmail: 'rjimenez@remaxprime.cr',
    tipoPropiedad: 'Casa en condominio',
    zonaInteres: 'Santa Ana / Pozos',
    presupuestoMaximo: 450000,
    moneda: 'USD',
    detallesRequerimiento: 'Cliente con pre-aprobación BAC $450k busca casa de 3 habitaciones + cuarto de servicio y jardín plano en condominio con seguridad 24/7.',
    habitacionesMin: 3,
    banosMin: 2.5,
    terrenoM2Min: 320,
    construccionM2Min: 280,
    terceroNombre: 'Arq. Fernando Rojas (Propietario Tercero)',
    terceroTipo: 'PROPIETARIO_DIRECTO',
    terceroTelefono: '50687123456',
    terceroPropiedadRef: 'Casa Bosque Real #14',
    terceroUbicacion: 'Pozos de Santa Ana',
    terceroPrecioPretendido: 440000,
    comisionTotalPactadaPct: 5,
    nuestroPorcentajeComision: 50, // 50% para nosotros
    porcentajeColegaSolicitante: 50,
    comisionTotalEstimadaUsd: 22000,
    nuestraComisionMontoEstimadaUsd: 11000,
    nuestraComisionMontoEstimadaCrc: 5703500,
    notas: 'Inmueble conseguido a través de contacto directo no listado en el portal. Visita agendada para el sábado 10:00 AM con el colega y su cliente comprador.',
  },
  {
    id: 'req-col-102',
    ref: 'REQ-COL-102',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
    status: 'EN_NEGOCIACION',
    modalidad: 'ALQUILER',
    corredorNombre: 'Mariana Chacón Soto',
    corredorEmpresa: 'Keller Williams Luxury CR',
    corredorTelefono: '50683419080',
    corredorEmail: 'mchacon@kwcostarica.com',
    tipoPropiedad: 'Apartamento en torre',
    zonaInteres: 'Escazú / San Rafael',
    presupuestoMaximo: 2800,
    moneda: 'USD',
    detallesRequerimiento: 'Ejecutivo multinacional requiere apartamento amueblado de lujo 2 habs, vista panorámica, 2 parqueos bajo techo.',
    habitacionesMin: 2,
    banosMin: 2,
    construccionM2Min: 120,
    terceroNombre: 'Ing. Mauricio Alvarado (Tercero Inversionista)',
    terceroTipo: 'PROPIETARIO_DIRECTO',
    terceroTelefono: '50689991234',
    terceroPropiedadRef: 'Torre Vistas de Escazú Piso 8',
    terceroUbicacion: 'San Rafael de Escazú',
    terceroPrecioPretendido: 2600,
    comisionTotalPactadaPct: 100, // 1er mes de renta
    nuestroPorcentajeComision: 50, // 50% para nosotros
    porcentajeColegaSolicitante: 50,
    comisionTotalEstimadaUsd: 2600,
    nuestraComisionMontoEstimadaUsd: 1300,
    nuestraComisionMontoEstimadaCrc: 674050,
    notas: 'Colega KW nos solicitó la opción porque su agencia no tenía penthouse disponible. Se gestionó con inversionista tercero aliado.',
  },
  {
    id: 'req-col-103',
    ref: 'REQ-COL-103',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    status: 'PROPIEDAD_UBICADA',
    modalidad: 'VENTA',
    corredorNombre: 'Carlos Solano Mora',
    corredorEmpresa: 'Century 21 Costa Rica',
    corredorTelefono: '50687056677',
    corredorEmail: 'csolano@c21.cr',
    tipoPropiedad: 'Lote comercial',
    zonaInteres: 'Curridabat / Pinares',
    presupuestoMaximo: 650000,
    moneda: 'USD',
    detallesRequerimiento: 'Cadena de clínicas estéticas busca lote sobre calle principal con uso comercial de alta densidad (mínimo 800 m²).',
    terrenoM2Min: 800,
    terceroNombre: 'Familia Monestel (Propietarios Terceros)',
    terceroTipo: 'PROPIETARIO_DIRECTO',
    terceroTelefono: '50688223344',
    terceroPropiedadRef: 'Terreno Comercial Pinares',
    terceroUbicacion: 'Pinares de Curridabat',
    terceroPrecioPretendido: 620000,
    comisionTotalPactadaPct: 5,
    nuestroPorcentajeComision: 40, // 40% para nosotros en split tripartito
    porcentajeColegaSolicitante: 60,
    comisionTotalEstimadaUsd: 31000,
    nuestraComisionMontoEstimadaUsd: 12400,
    nuestraComisionMontoEstimadaCrc: 6429400,
    notas: 'El colega de C21 aporta el cliente comprador exclusivo. Nosotros conseguimos el terreno familiar sin cartel público.',
  }
];

export function getLocalExternalBrokerRequirements(): ExternalBrokerRequirement[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn('Error reading local external broker requirements:', e);
  }
  return [];
}

export function saveLocalExternalBrokerRequirements(items: ExternalBrokerRequirement[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    console.warn('Error saving local external broker requirements:', e);
  }
}

export async function fetchExternalBrokerRequirements(): Promise<ExternalBrokerRequirement[]> {
  try {
    const colRef = collection(db, getExternalBrokerRequestsCollectionName());
    const q = query(colRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return getLocalExternalBrokerRequirements();
    }

    const remote: ExternalBrokerRequirement[] = [];
    snapshot.forEach((d) => {
      remote.push(d.data() as ExternalBrokerRequirement);
    });

    saveLocalExternalBrokerRequirements(remote);
    return remote;
  } catch (err) {
    console.warn('Firestore fetch failed for external broker requirements, using local storage:', err);
    return getLocalExternalBrokerRequirements();
  }
}

export function subscribeExternalBrokerRequirements(
  callback: (items: ExternalBrokerRequirement[]) => void
): () => void {
  try {
    const colRef = collection(db, getExternalBrokerRequestsCollectionName());
    const q = query(colRef, orderBy('createdAt', 'desc'));

    return onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const list: ExternalBrokerRequirement[] = [];
          snapshot.forEach((d) => list.push(d.data() as ExternalBrokerRequirement));
          saveLocalExternalBrokerRequirements(list);
          callback(list);
        } else {
          callback(getLocalExternalBrokerRequirements());
        }
      },
      (err) => {
        console.warn('Snapshot listener warning on external broker requirements:', err);
        callback(getLocalExternalBrokerRequirements());
      }
    );
  } catch (err) {
    console.warn('Error setting up external broker requirements subscription:', err);
    callback(getLocalExternalBrokerRequirements());
    return () => {};
  }
}

export async function saveExternalBrokerRequirement(
  reqData: Partial<ExternalBrokerRequirement> & { corredorNombre: string; tipoPropiedad: string }
): Promise<ExternalBrokerRequirement> {
  const id = reqData.id || `req-col-${Date.now()}`;
  const ref = reqData.ref || `REQ-COL-${Math.floor(100 + Math.random() * 900)}`;

  // Cálculos automáticos de comisiones y ganancias
  const precio = Number(reqData.terceroPrecioPretendido || reqData.presupuestoMaximo || 0);
  const comisionTotalPct = Number(reqData.comisionTotalPactadaPct || (reqData.modalidad === 'ALQUILER' ? 100 : 5));
  const nuestroPct = Number(reqData.nuestroPorcentajeComision || 50);

  let totalComisionUsd = 0;
  if (reqData.modalidad === 'ALQUILER') {
    totalComisionUsd = precio * (comisionTotalPct / 100);
  } else {
    totalComisionUsd = precio * (comisionTotalPct / 100);
  }

  const nuestraComisionUsd = totalComisionUsd * (nuestroPct / 100);
  const nuestraComisionCrc = Math.round(nuestraComisionUsd * EXCHANGE_RATE);

  const fullRecord: ExternalBrokerRequirement = {
    id,
    ref,
    createdAt: reqData.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: reqData.status || 'BUSCANDO_TERCERO',
    modalidad: reqData.modalidad || 'VENTA',

    corredorNombre: reqData.corredorNombre,
    corredorEmpresa: reqData.corredorEmpresa || '',
    corredorTelefono: reqData.corredorTelefono || '',
    corredorEmail: reqData.corredorEmail || '',

    tipoPropiedad: reqData.tipoPropiedad,
    zonaInteres: reqData.zonaInteres || '',
    presupuestoMaximo: Number(reqData.presupuestoMaximo || 0),
    moneda: reqData.moneda || 'USD',
    detallesRequerimiento: reqData.detallesRequerimiento || '',
    habitacionesMin: reqData.habitacionesMin,
    banosMin: reqData.banosMin,
    terrenoM2Min: reqData.terrenoM2Min,
    construccionM2Min: reqData.construccionM2Min,

    terceroNombre: reqData.terceroNombre || '',
    terceroTipo: reqData.terceroTipo || 'PROPIETARIO_DIRECTO',
    terceroTelefono: reqData.terceroTelefono || '',
    terceroPropiedadRef: reqData.terceroPropiedadRef || '',
    terceroUbicacion: reqData.terceroUbicacion || '',
    terceroPrecioPretendido: precio,

    comisionTotalPactadaPct: comisionTotalPct,
    nuestroPorcentajeComision: nuestroPct,
    porcentajeColegaSolicitante: Number(reqData.porcentajeColegaSolicitante || (100 - nuestroPct)),
    porcentajeTercero: reqData.porcentajeTercero,

    comisionTotalEstimadaUsd: totalComisionUsd,
    nuestraComisionMontoEstimadaUsd: nuestraComisionUsd,
    nuestraComisionMontoEstimadaCrc: nuestraComisionCrc,

    notas: reqData.notas || '',
  };

  // 1. Save local
  const current = getLocalExternalBrokerRequirements();
  const index = current.findIndex((i) => i.id === id);
  if (index >= 0) {
    current[index] = fullRecord;
  } else {
    current.unshift(fullRecord);
  }
  saveLocalExternalBrokerRequirements(current);

  // 2. Save Firestore
  try {
    const docRef = doc(db, getExternalBrokerRequestsCollectionName(), id);
    await setDoc(docRef, cleanFirestoreData(fullRecord), { merge: true });
  } catch (err) {
    console.warn('Error saving external broker requirement in Firestore:', err);
  }

  return fullRecord;
}

export async function updateExternalBrokerRequirementStatus(
  id: string,
  newStatus: ExternalBrokerRequirementStatus
): Promise<void> {
  const current = getLocalExternalBrokerRequirements();
  const item = current.find((i) => i.id === id);
  if (item) {
    item.status = newStatus;
    item.updatedAt = new Date().toISOString();
    saveLocalExternalBrokerRequirements([...current]);
  }

  try {
    const docRef = doc(db, getExternalBrokerRequestsCollectionName(), id);
    await setDoc(docRef, { status: newStatus, updatedAt: new Date().toISOString() }, { merge: true });
  } catch (err) {
    console.warn('Error updating status in Firestore:', err);
  }
}

export async function deleteExternalBrokerRequirement(id: string): Promise<void> {
  const current = getLocalExternalBrokerRequirements().filter((i) => i.id !== id);
  saveLocalExternalBrokerRequirements(current);

  try {
    const docRef = doc(db, getExternalBrokerRequestsCollectionName(), id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Error deleting external broker requirement in Firestore:', err);
  }
}
