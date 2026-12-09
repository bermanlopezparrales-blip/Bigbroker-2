import { collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy, getDocs } from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { getSettingsDocId } from './agencySettingsService';

export interface MetaLead {
  id: string;
  nombre: string;
  telefono_o_id_messenger: string;
  canal_origen: 'whatsapp' | 'messenger';
  clasificacion: 'frio' | 'tibio' | 'caliente' | 'comprador' | 'inversionista';
  tipo_propiedad_buscada: string | null;
  zona_interes: string | null;
  presupuesto_maximo: string | null;
  moneda_presupuesto?: string;
  fecha_actualizacion: string;
  fecha_creacion?: string;
  notas?: string;
}

export interface CrmAlert {
  id: number;
  tipo_alerta: string;
  mensaje: string;
  activa: boolean;
  fecha_creacion?: string;
}

export function getMetaLeadsCollectionName(): string {
  return `crm_leads_${getSettingsDocId()}`;
}
export const getLocalStorageMetaLeadsKey = (): string => `terravia_meta_leads_${getSettingsDocId()}_v3`;
const LOCAL_STORAGE_KEY = 'terravia_meta_leads_cache_v2';
export const MAX_META_LEADS_CAPACITY = 5000;

export const DEFAULT_META_LEADS: MetaLead[] = [];

export function getLocalMetaLeads(): MetaLead[] {
  try {
    const raw =
      (typeof window !== 'undefined' ? localStorage.getItem(getLocalStorageMetaLeadsKey()) : null) ||
      (typeof window !== 'undefined' ? localStorage.getItem(LOCAL_STORAGE_KEY) : null);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Purgar residuos demo históricos (lead-001..lead-006)
        return parsed.filter((l: any) => l && l.id && !String(l.id).startsWith('lead-00'));
      }
    }
  } catch (e) {
    console.warn('Error leyendo leads locales:', e);
  }
  return [];
}

export function saveLocalMetaLeads(leads: MetaLead[]): void {
  try {
    if (typeof window !== 'undefined') {
      const cleanList = leads.filter((l: any) => l && l.id && !String(l.id).startsWith('lead-00'));
      localStorage.setItem(getLocalStorageMetaLeadsKey(), JSON.stringify(cleanList));
    }
  } catch (e) {
    console.warn('Error guardando leads locales:', e);
  }
}

let sharedLeadsUnsubscribe: (() => void) | null = null;
let leadsListeners: ((leads: MetaLead[]) => void)[] = [];
let cachedLeads: MetaLead[] | null = null;

/**
 * Suscripción en tiempo real a leads multicanal de Firestore
 */
export function subscribeMetaLeads(callback: (leads: MetaLead[]) => void): () => void {
  // Emit local cache immediately
  callback(cachedLeads || getLocalMetaLeads());
  leadsListeners.push(callback);

  if (!sharedLeadsUnsubscribe && db) {
    try {
      const colRef = collection(db, getMetaLeadsCollectionName());
      const q = query(colRef, orderBy('fecha_actualizacion', 'desc'));

      sharedLeadsUnsubscribe = onSnapshot(
        q,
        (snapshot) => {
          let list: MetaLead[];
          if (snapshot.empty) {
            list = getLocalMetaLeads();
          } else {
            list = snapshot.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<MetaLead, 'id'>),
            }));
            saveLocalMetaLeads(list);
          }
          cachedLeads = list;
          leadsListeners.forEach((cb) => cb(list));
        },
        (error) => {
          console.warn('Firestore leads subscription warning, using local cache:', error);
          const list = getLocalMetaLeads();
          cachedLeads = list;
          leadsListeners.forEach((cb) => cb(list));
        }
      );
    } catch (e) {
      console.warn('Could not establish Firestore leads listener:', e);
      const list = getLocalMetaLeads();
      cachedLeads = list;
      leadsListeners.forEach((cb) => cb(list));
    }
  }

  return () => {
    leadsListeners = leadsListeners.filter((cb) => cb !== callback);
    if (leadsListeners.length === 0 && sharedLeadsUnsubscribe) {
      sharedLeadsUnsubscribe();
      sharedLeadsUnsubscribe = null;
    }
  };
}

/**
 * Añadir nuevo lead a Firestore y caché local
 */
export async function addMetaLead(
  data: Omit<MetaLead, 'id' | 'fecha_actualizacion' | 'fecha_creacion'>
): Promise<MetaLead> {
  const newLead: MetaLead = {
    ...data,
    id: `lead-${Date.now()}`,
    fecha_actualizacion: new Date().toISOString(),
    fecha_creacion: new Date().toISOString(),
  };

  const current = getLocalMetaLeads();
  saveLocalMetaLeads([newLead, ...current.filter((l) => l.id !== newLead.id)]);

  try {
    const docRef = doc(db, getMetaLeadsCollectionName(), newLead.id);
    const sanitized = cleanFirestoreData(newLead);
    await setDoc(docRef, sanitized, { merge: true });
  } catch (err) {
    console.warn('Error saving lead to Firestore:', err);
  }

  return newLead;
}

/**
 * Actualizar lead existente en Firestore y local
 */
export async function updateMetaLead(
  leadId: string,
  updates: Partial<Omit<MetaLead, 'id'>>
): Promise<void> {
  const current = getLocalMetaLeads();
  const existing = current.find((l) => l.id === leadId);
  const updatedLead = {
    ...(existing || { id: leadId, nombre: 'Contacto', telefono_o_id_messenger: '', canal_origen: 'whatsapp' as const, clasificacion: 'frio' as const, tipo_propiedad_buscada: null, zona_interes: null, presupuesto_maximo: null, fecha_actualizacion: new Date().toISOString() }),
    ...updates,
    fecha_actualizacion: new Date().toISOString(),
  };

  const updatedList = current.map((l) => (l.id === leadId ? updatedLead : l));
  saveLocalMetaLeads(updatedList);

  try {
    const docRef = doc(db, getMetaLeadsCollectionName(), leadId);
    const sanitized = cleanFirestoreData(updatedLead);
    await setDoc(docRef, sanitized, { merge: true });
  } catch (err) {
    console.warn('Error updating lead in Firestore:', err);
  }
}

/**
 * Eliminar lead de Firestore y local
 */
export async function deleteMetaLead(leadId: string): Promise<void> {
  const current = getLocalMetaLeads();
  const filtered = current.filter((l) => l.id !== leadId);
  saveLocalMetaLeads(filtered);

  try {
    const docRef = doc(db, getMetaLeadsCollectionName(), leadId);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Error deleting lead from Firestore:', err);
  }
}

/**
 * Borrado en cascada de lead sincronizado con un cliente
 */
export async function deleteCascadeMetaLeadForClient(
  clientId: string,
  clientInfo?: { telefono?: string }
): Promise<void> {
  try {
    const current = getLocalMetaLeads();
    const cleanPhone = clientInfo?.telefono ? clientInfo.telefono.replace(/[^\d]/g, '') : '';
    const leadToDelete = current.find(
      (l) =>
        l.id === clientId ||
        (cleanPhone && l.telefono_o_id_messenger && l.telefono_o_id_messenger.replace(/[^\d]/g, '').endsWith(cleanPhone))
    );
    if (leadToDelete) {
      await deleteMetaLead(leadToDelete.id);
    }
  } catch (e) {
    // non-blocking
  }
}

/**
 * Exportar y reiniciar tabla de leads (límite 5000)
 */
export async function exportAndResetMetaLeads(currentLeads: MetaLead[]): Promise<string> {
  // Generar CSV
  const headers = ['ID', 'Nombre', 'Contacto', 'Canal', 'Clasificación', 'Propiedad Buscada', 'Zona', 'Presupuesto', 'Fecha'];
  const rows = currentLeads.map((l) => [
    l.id,
    `"${l.nombre.replace(/"/g, '""')}"`,
    `"${l.telefono_o_id_messenger}"`,
    l.canal_origen,
    l.clasificacion,
    `"${(l.tipo_propiedad_buscada || '').replace(/"/g, '""')}"`,
    `"${(l.zona_interes || '').replace(/"/g, '""')}"`,
    `"${l.presupuesto_maximo || ''}"`,
    l.fecha_actualizacion,
  ]);
  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

  // Eliminar de Firestore
  try {
    for (const lead of currentLeads) {
      const docRef = doc(db, getMetaLeadsCollectionName(), lead.id);
      deleteDoc(docRef).catch(() => {});
    }
  } catch (e) {
    console.warn('Error limpiando leads de Firestore:', e);
  }

  saveLocalMetaLeads([]);
  return csvContent;
}
