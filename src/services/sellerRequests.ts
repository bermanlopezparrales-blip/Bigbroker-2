import { collection, addDoc, getDocs, updateDoc, doc, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { SolicitudVenta } from '../types';
import { addClientRecord } from './clientDirectory';
import { getSettingsDocId } from './agencySettingsService';

export function getSellerRequestsCollectionName(): string {
  return `solicitudes_venta_${getSettingsDocId()}`;
}
const LOCAL_STORAGE_KEY = 'bbr_solicitudes_venta_local';

/**
 * Fallback initial mock requests for CRM demo if Firestore is empty or offline
 */
const SEED_REQUESTS: SolicitudVenta[] = [
  {
    id: 'sol-101',
    nombre: 'Carlos Montero Valverde',
    telefono: '+506 8844-9912',
    email: 'carlos.montero@gmail.com',
    tipoPropiedad: 'Casas de lujo',
    modalidad: 'VENTA',
    ubicacion: 'Villa Real, Santa Ana',
    precioEstimado: 750000,
    moneda: 'USD',
    areaM2: 850,
    construccionM2: 520,
    requiereAvaluo: true,
    estadoLegal: 'Plano visado, sin hipotecas',
    detalles: 'Residencia contemporánea con piscina. Deseo fijar precio formal con avalúo técnico antes de publicar.',
    status: 'NUEVA',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
  },
  {
    id: 'sol-102',
    nombre: 'Doña Marianela Solís',
    telefono: '+506 8321-4567',
    email: 'marianela.solis@ice.co.cr',
    tipoPropiedad: 'Lote residencial',
    modalidad: 'ASESORIA',
    ubicacion: 'Guachipelín, Escazú',
    precioEstimado: 195000,
    moneda: 'USD',
    areaM2: 920,
    construccionM2: 0,
    requiereAvaluo: true,
    estadoLegal: 'Requiere segregación y estudio de curvas de nivel',
    detalles: 'Lote familiar que deseamos segregar en dos propiedades. Necesitamos asesoría técnica especializada.',
    status: 'EN_VALORACION',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
  }
];

function getLocalRequests(): SolicitudVenta[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn('Error reading local seller requests', e);
  }
  return [];
}

function saveLocalRequests(list: SolicitudVenta[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('Error saving local seller requests', e);
  }
}

function normalizeTipoPropiedad(tipo?: string): 'Lote' | 'Casa' | 'Apartamento' | 'Bodega' | 'Edificio comercial' | 'General' {
  if (!tipo) return 'Casa';
  const lower = tipo.toLowerCase();
  if (lower.includes('lote') || lower.includes('terreno') || lower.includes('finca')) return 'Lote';
  if (lower.includes('apartamento') || lower.includes('condo') || lower.includes('estudio')) return 'Apartamento';
  if (lower.includes('bodega') || lower.includes('industrial')) return 'Bodega';
  if (lower.includes('edificio') || lower.includes('comercial') || lower.includes('oficina')) return 'Edificio comercial';
  return 'Casa';
}

/**
 * Submit a new seller lead or advisory request
 */
export async function submitSellerRequest(
  data: Omit<SolicitudVenta, 'id' | 'createdAt' | 'status'>
): Promise<{ id: string; refCode: string }> {
  const refCode = `SOL-VTA-${Math.floor(1000 + Math.random() * 9000)}`;
  const newRecord: SolicitudVenta = {
    ...data,
    status: 'NUEVA',
    createdAt: new Date().toISOString(),
  };

  try {
    const colRef = collection(db, getSellerRequestsCollectionName());
    const sanitized = cleanFirestoreData(newRecord);
    const docRef = await addDoc(colRef, sanitized);
    newRecord.id = docRef.id;

    // Cache locally as well
    const current = getLocalRequests();
    saveLocalRequests([newRecord, ...current]);

    // Auto-insertar de manera automática al CRM Directorio de Clientes
    try {
      await addClientRecord({
        nombre: data.nombre,
        telefono: data.telefono,
        email: data.email || '',
        categoria: data.modalidad === 'ALQUILER' ? 'PROPIETARIO_ALQUILER' : 'PROPIETARIO_VENDIENDO',
        tipoPropiedad: normalizeTipoPropiedad(data.tipoPropiedad),
        presupuesto: data.precioEstimado || 0,
        moneda: data.moneda || 'USD',
        zonaDeseada: data.ubicacion || 'Costa Rica',
        habitacionesReq: 0,
        banosReq: 0,
        areaConstruccionReq: data.construccionM2 || 0,
        estadoSeguimiento: 'ACTIVO',
        canalOrigen: 'PORTAL_WEB',
        asesorResponsable: 'Director Inmobiliario',
        notas: `[Solicitud Web Quiero Vender - Ref: ${refCode}]: Modalidad: ${data.modalidad}. Ubicación: ${data.ubicacion}. Terreno: ${data.areaM2 || 0}m². Const: ${data.construccionM2 || 0}m². ${data.detalles || ''}`,
      });
    } catch (eClient) {
      console.warn('Error auto-insertando cliente propietario al CRM:', eClient);
    }

    return { id: docRef.id, refCode };
  } catch (err) {
    console.warn('Firestore write failed, falling back to local storage:', err);
    newRecord.id = `local-${Date.now()}`;
    const current = getLocalRequests();
    saveLocalRequests([newRecord, ...current]);

    // Fallback local: auto-insertar al CRM Directorio de Clientes
    try {
      await addClientRecord({
        nombre: data.nombre,
        telefono: data.telefono,
        email: data.email || '',
        categoria: data.modalidad === 'ALQUILER' ? 'PROPIETARIO_ALQUILER' : 'PROPIETARIO_VENDIENDO',
        tipoPropiedad: normalizeTipoPropiedad(data.tipoPropiedad),
        presupuesto: data.precioEstimado || 0,
        moneda: data.moneda || 'USD',
        zonaDeseada: data.ubicacion || 'Costa Rica',
        habitacionesReq: 0,
        banosReq: 0,
        areaConstruccionReq: data.construccionM2 || 0,
        estadoSeguimiento: 'ACTIVO',
        canalOrigen: 'PORTAL_WEB',
        asesorResponsable: 'Director Inmobiliario',
        notas: `[Solicitud Web Quiero Vender - Ref: ${refCode}]: Modalidad: ${data.modalidad}. Ubicación: ${data.ubicacion}. Terreno: ${data.areaM2 || 0}m². Const: ${data.construccionM2 || 0}m². ${data.detalles || ''}`,
      });
    } catch (eClient) {
      console.warn('Error auto-insertando cliente propietario al CRM:', eClient);
    }

    return { id: newRecord.id, refCode };
  }
}

/**
 * Fetch all seller requests (for CRM)
 */
export async function getSellerRequests(): Promise<SolicitudVenta[]> {
  try {
    const colRef = collection(db, getSellerRequestsCollectionName());
    const q = query(colRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const list: SolicitudVenta[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...(docSnap.data() as any) });
      });
      saveLocalRequests(list);
      return list;
    }
  } catch (err) {
    console.warn('Firestore read failed, using local cache:', err);
  }

  return getLocalRequests();
}

/**
 * Real-time listener for seller requests
 */
let sharedSellerRequestsUnsubscribe: (() => void) | null = null;
let sellerRequestsListeners: ((requests: SolicitudVenta[]) => void)[] = [];
let cachedSellerRequests: SolicitudVenta[] | null = null;

export function subscribeSellerRequests(
  callback: (requests: SolicitudVenta[]) => void
): () => void {
  callback(cachedSellerRequests || getLocalRequests());
  
  sellerRequestsListeners.push(callback);

  if (!sharedSellerRequestsUnsubscribe) {
    try {
      const colRef = collection(db, getSellerRequestsCollectionName());
      const q = query(colRef, orderBy('createdAt', 'desc'));
      sharedSellerRequestsUnsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: SolicitudVenta[] = [];
          snapshot.forEach((docSnap) => {
            list.push({ id: docSnap.id, ...(docSnap.data() as any) });
          });
          if (list.length > 0) {
            saveLocalRequests(list);
            cachedSellerRequests = list;
            sellerRequestsListeners.forEach(cb => cb(list));
          } else {
            const local = getLocalRequests();
            cachedSellerRequests = local;
            sellerRequestsListeners.forEach(cb => cb(local));
          }
        },
        (error) => {
          console.warn('Firestore snapshot error, falling back to local:', error);
          const local = getLocalRequests();
          cachedSellerRequests = local;
          sellerRequestsListeners.forEach(cb => cb(local));
        }
      );
    } catch (e) {
      console.warn('Could not initialize snapshot listener:', e);
      const local = getLocalRequests();
      cachedSellerRequests = local;
      sellerRequestsListeners.forEach(cb => cb(local));
    }
  }

  return () => {
    sellerRequestsListeners = sellerRequestsListeners.filter(cb => cb !== callback);
    if (sellerRequestsListeners.length === 0 && sharedSellerRequestsUnsubscribe) {
      sharedSellerRequestsUnsubscribe();
      sharedSellerRequestsUnsubscribe = null;
    }
  };
}

/**
 * Update request status in CRM
 */
export async function updateSellerRequestStatus(
  id: string,
  newStatus: SolicitudVenta['status']
): Promise<void> {
  // Update local cache
  const localList = getLocalRequests();
  const updated = localList.map((item) =>
    item.id === id ? { ...item, status: newStatus } : item
  );
  saveLocalRequests(updated);

  // Update Firestore if not local ID
  if (!id.startsWith('local-') && !id.startsWith('sol-')) {
    try {
      const docRef = doc(db, getSellerRequestsCollectionName(), id);
      await updateDoc(docRef, { status: newStatus });
    } catch (e) {
      console.warn('Firestore update failed:', e);
    }
  }
}

/**
 * Update request phone in CRM and Firestore
 */
export async function updateSellerRequestPhone(
  id: string,
  newPhone: string
): Promise<void> {
  const localList = getLocalRequests();
  const updated = localList.map((item) =>
    item.id === id ? { ...item, telefono: newPhone } : item
  );
  saveLocalRequests(updated);

  if (!id.startsWith('local-') && !id.startsWith('sol-')) {
    try {
      const docRef = doc(db, getSellerRequestsCollectionName(), id);
      await updateDoc(docRef, { telefono: newPhone });
    } catch (e) {
      console.warn('Firestore phone update failed:', e);
    }
  }
}
