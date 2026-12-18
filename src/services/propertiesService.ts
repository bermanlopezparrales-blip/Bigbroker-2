import { Property, PropertyDispatchLog, AgencySettings, AgentProfile } from '../types';
import { isInternalBrokerageBadge, isPropertyRentalOnly } from '../utils/propertyLocalization';
import { PROPERTIES_DATA, CRM_FEATURED_PROPERTY } from '../data/initialData';
import { DEMO_BIGBROKER_PROPERTIES } from '../data/demoBigBrokerSeed';
import { DEFAULT_AGENTS, getLocalAgencySettings, getSettingsDocId } from './agencySettingsService';
import { collection, doc, setDoc, deleteDoc, onSnapshot, getDocs, writeBatch } from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { convertAnyBase64InProperty } from './imageUploadService';
import { subscribeRealtimeTopic } from './realtimeSyncClient';

export function getLocalStoragePropertiesKey(): string {
  return `bbr_crm_properties_list_${getSettingsDocId()}_v3`;
}
export function getLocalStorageInactivePropertiesKey(): string {
  return `bbr_crm_inactive_properties_${getSettingsDocId()}_v3`;
}
export function getLocalStorageDeletedPropertiesKey(): string {
  return `bbr_crm_deleted_properties_${getSettingsDocId()}_v3`;
}

export function getPropertiesCollectionName(): string {
  return `captaciones_${getSettingsDocId()}`;
}

export const MAX_PROPERTIES_CAPACITY = 150;

const PROPERTIES_CUSTOMIZED_KEY = 'brokerflow_properties_customized';

let cachedProperties: Property[] | null = null;
let cachedInactiveProperties: Property[] | null = null;
let propertiesListeners: ((props: Property[]) => void)[] = [];
let inactivePropertiesListeners: ((props: Property[]) => void)[] = [];
let sharedPropertiesUnsubscribe: (() => void) | null = null;
let isInitialSyncDone = false;

// Lápidas persistentes de propiedades (Tombstones para evitar resurrección)
let deletedPropertyIds = new Set<string>();
try {
  if (typeof window !== 'undefined') {
    const rawDel = localStorage.getItem(getLocalStorageDeletedPropertiesKey());
    if (rawDel) {
      const arr = JSON.parse(rawDel);
      if (Array.isArray(arr)) {
        deletedPropertyIds = new Set(arr.map(String));
      }
    }
  }
} catch (_) {}

function saveDeletedPropertyIdsLocally() {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(getLocalStorageDeletedPropertiesKey(), JSON.stringify(Array.from(deletedPropertyIds)));
    }
  } catch (_) {}
}

function getCoordinatesForProperty(p: Property): { lat: number; lng: number } {
  if (typeof p.lat === 'number' && typeof p.lng === 'number') {
    return { lat: p.lat, lng: p.lng };
  }
  const loc = `${p.location} ${p.zone || ''} ${p.canton || ''}`.toLowerCase();
  if (loc.includes('jaboncillos')) return { lat: 9.9168, lng: -84.1374 };
  if (loc.includes('guachipel') || loc.includes('guachipelin')) return { lat: 9.9415, lng: -84.1568 };
  if (loc.includes('escaz')) return { lat: 9.9205, lng: -84.1402 };
  if (loc.includes('rohrmoser') || loc.includes('sabana')) return { lat: 9.9389, lng: -84.1130 };
  if (loc.includes('santa ana') || loc.includes('pozos') || loc.includes('lindora')) return { lat: 9.9325, lng: -84.1825 };
  if (loc.includes('curridabat') || loc.includes('pinares') || loc.includes('granadilla')) return { lat: 9.9140, lng: -84.0328 };
  if (loc.includes('alajuela') || loc.includes('guácima') || loc.includes('guacima')) return { lat: 9.9721, lng: -84.2789 };
  if (loc.includes('heredia') || loc.includes('belén') || loc.includes('belen')) return { lat: 9.9802, lng: -84.1812 };
  if (loc.includes('manuel antonio') || loc.includes('quepos')) return { lat: 9.3872, lng: -84.1498 };
  if (loc.includes('papagayo') || loc.includes('liberia') || loc.includes('guanacaste')) return { lat: 10.6346, lng: -85.6748 };
  if (loc.includes('tamarindo')) return { lat: 10.2993, lng: -85.8371 };
  // Default to San José Central (Costa Rica)
  return { lat: 9.9281, lng: -84.0907 };
}

const FAKE_DEMO_AIDA_IMAGES = new Set([
  'https://lh3.googleusercontent.com/aida-public/AB6AXuBylfqjAMGK-uVggjfyLZPUPOm2zA_lsfWzXNs7PPuWMU0mm_6TlA89Xboepvy_RWxHvDoACvQWsHx5-xjAFETGpB3QUcz7nttZeK6LRQNYP9kZIqGokTQQSiFC5elanUvImn-HLJPIvD4KMGJ-i3QiIATVAz-7SPLxhbRUNuZj9XKPNq7stxi-76usopsy81qrPHvKLeqD8JAkgIM1LsMzRDJB8eBq8GZloOUM3rF7EwkFElGXpsA0',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuBcukEQ462-JNUersN8Xc2JMKrFS8sAmrfHba4HXY4auy2lTQJaCHKSrzk1YNeZhP3YMwlRtlZ86JyadIlsIIHjDLp_rRIqlYs83W1B9NHNM0TEwJ7SCvfNq99ZO8NdItbPHvb-avDj28AwSLg6fgnTo23rIFQgF6iwv1npPakb2a5FpRlYFjheIJt3apRXA8iiX4l83MFvT3uXhV7mPoZMZvhB5ZXf_5avznRtEjQBQ8Ot77L_cHcv',
]);

/**
 * Normaliza y preserva rigurosamente la galería fotográfica del inmueble sin mezclar ni inyectar fotos ajenas
 */
function normalizeProperty(p: Property): Property {
  const coords = getCoordinatesForProperty(p);

  const legacyImages = Array.isArray((p as any).images)
    ? ((p as any).images as any[]).filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
    : [];

  const rawGallery = Array.isArray(p.galleryImages) && p.galleryImages.length > 0
    ? p.galleryImages.filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
    : legacyImages;

  const filteredGallery = rawGallery.length > 1
    ? rawGallery.filter((img) => !FAKE_DEMO_AIDA_IMAGES.has(img))
    : rawGallery;

  const mainImg =
    (typeof p.imageUrl === 'string' && p.imageUrl.trim().length > 0 ? p.imageUrl.trim() : '') ||
    filteredGallery[0] ||
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';

  const finalGallery = filteredGallery.length > 0
    ? Array.from(new Set([mainImg, ...filteredGallery].filter(Boolean)))
    : [mainImg];

  const demoVideoUrl = p.videoUrl || (p.id === 'bbr-201' ? 'https://www.youtube.com/watch?v=1La4QzGeaaQ' : p.id === 'bbr-101' ? 'https://www.youtube.com/watch?v=ysz5S6PUM-U' : undefined);
  const demoVideoType = p.videoType || (demoVideoUrl ? 'youtube' : undefined);
  const demoVideoTitle = p.videoTitle || (p.id === 'bbr-201' ? 'Recorrido Virtual 4K • Villa Santa Ana' : p.id === 'bbr-101' ? 'Video Tour Arquitectónico • Escazú' : undefined);

  const isRentalOnly = isPropertyRentalOnly(p);
  const finalOp = isRentalOnly ? 'ALQUILER' : p.operation;
  const finalRentUsd = isRentalOnly ? (p.rentPriceUsd || p.priceUsd) : p.rentPriceUsd;

  return {
    ...p,
    operation: finalOp,
    rentPriceUsd: finalRentUsd,
    status: p.status || 'activa',
    videoUrl: demoVideoUrl,
    videoType: demoVideoType,
    videoTitle: demoVideoTitle,
    imageUrl: mainImg,
    galleryImages: finalGallery,
    lat: coords.lat,
    lng: coords.lng,
    createdAt: p.createdAt || new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    propietario: p.propietario || {
      nombre: 'Propietario Verificado Titular',
      telefono: '+506 8888-2020',
      email: 'propietario@inmobiliaria.cr',
      cedula: '1-1420-0389',
      comisionPorcentaje: 5,
      tipoContrato: 'EXCLUSIVA',
      notasConfidenciales: 'Expediente registral y plano visado al día. Trato directo con la agencia inmobiliaria.',
    },
    historialEnvios: p.historialEnvios || [],
    clientesVinculados: p.clientesVinculados || [],
    conversacionesResumen: p.conversacionesResumen || [],
    specialBadge:
      p.specialBadge && !isInternalBrokerageBadge(p.specialBadge) && !(p.specialBadge.includes('$2,200') && p.priceUsd !== 2200)
        ? p.specialBadge
        : undefined,
  };
}

function getActiveAgencyId(): string {
  try {
    const settings = getLocalAgencySettings();
    return settings.subdomainSlug || settings.shortName || 'brokerflow';
  } catch {
    return 'brokerflow';
  }
}

/**
 * Carga inicial de captaciones activas (límite estricto de 100 captaciones).
 * Respeta lo guardado en almacenamiento local y memoria, filtrando eliminadas e inactivas.
 */
export function getStoredProperties(): Property[] {
  if (cachedProperties !== null && Array.isArray(cachedProperties)) {
    return cachedProperties.filter((p) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)) && p.status !== 'inactiva' && p.status !== 'papelera');
  }
  try {
    const primaryKey = getLocalStoragePropertiesKey();
    const raw = typeof window !== 'undefined'
      ? localStorage.getItem(primaryKey)
      : null;
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const filtered = parsed
          .filter((p) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)) && p.status !== 'inactiva' && p.status !== 'papelera')
          .slice(0, MAX_PROPERTIES_CAPACITY);
        if (filtered.length > 0) {
          cachedProperties = filtered.map(normalizeProperty);
          return cachedProperties;
        }
      }
    }
  } catch (e) {
    console.warn('Error leyendo propiedades locales:', e);
  }

  // Catálogo demostrativo de BigBroker 2 (20 propiedades de alto valor con imágenes y videos, 100% sanitizadas)
  const seeded = (DEMO_BIGBROKER_PROPERTIES as Property[])
    .filter((p) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)))
    .map(normalizeProperty);
  cachedProperties = seeded;
  return seeded;
}

/**
 * Guarda el array de captaciones activas en memoria, localStorage, disco del servidor y Firestore
 */
export function saveStoredProperties(
  list: Property[],
  options?: { skipServerSync?: boolean; skipFirestoreSync?: boolean }
): void {
  const currentAgency = getActiveAgencyId();
  const clampedList = (Array.isArray(list) ? list : [])
    .filter((p) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)) && p.status !== 'inactiva' && p.status !== 'papelera')
    .slice(0, MAX_PROPERTIES_CAPACITY)
    .map((p) => ({
      ...p,
      agency_id: p.agency_id || currentAgency,
      status: 'activa' as const,
    }));
  cachedProperties = clampedList;

  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(PROPERTIES_CUSTOMIZED_KEY, 'true');
      localStorage.setItem(getLocalStoragePropertiesKey(), JSON.stringify(clampedList));
      window.dispatchEvent(new CustomEvent('properties_updated', { detail: clampedList }));
    }
  } catch (e) {
    console.warn('Advertencia al guardar propiedades en localStorage:', e);
  }

  propertiesListeners.forEach((cb) => cb(clampedList));

  // 1. Sincronización instantánea con el disco SSD del servidor Node.js (ilimitado, $0 costo)
  if (!options?.skipServerSync && typeof window !== 'undefined') {
    fetch('/api/properties', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(clampedList),
    }).catch((err) => console.warn('[PropertiesService] Aviso sync backend disco:', err));
  }

  // 2. Sincronización asíncrona asegurando previamente conversión de fotos
  if (!options?.skipFirestoreSync) {
    Promise.all(clampedList.map(convertAnyBase64InProperty))
      .then((cleanList) => {
        cachedProperties = cleanList;
        try {
          if (typeof window !== 'undefined') {
            localStorage.setItem(getLocalStoragePropertiesKey(), JSON.stringify(cleanList));
          }
        } catch (_) {}
        return syncAllPropertiesToFirestore(cleanList);
      })
      .catch((err) =>
        console.warn('[PropertiesService] Sincronización asíncrona con Firestore:', err)
      );
  }
}

/**
 * Obtiene captaciones inactivas (Papelera / Archivo de inmuebles)
 */
export function getStoredInactiveProperties(): Property[] {
  if (cachedInactiveProperties !== null && Array.isArray(cachedInactiveProperties)) {
    return cachedInactiveProperties.filter((p) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)));
  }
  try {
    const primaryKey = getLocalStorageInactivePropertiesKey();
    const raw = typeof window !== 'undefined'
      ? localStorage.getItem(primaryKey)
      : null;
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cachedInactiveProperties = parsed
          .filter((p) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)))
          .map(normalizeProperty);
        try {
          if (typeof window !== 'undefined' && !localStorage.getItem(primaryKey) && cachedInactiveProperties.length > 0) {
            localStorage.setItem(primaryKey, JSON.stringify(cachedInactiveProperties));
          }
        } catch (_) {}
        return cachedInactiveProperties;
      }
    }
  } catch (e) {
    console.warn('Error leyendo captaciones inactivas locales:', e);
  }
  cachedInactiveProperties = [];
  return [];
}

function reconcileTombstonesAndCacheInactive(
  inactiveRaw?: any[],
  deletedIdsRaw?: any[],
  activeRaw?: any[]
): Property[] {
  if (Array.isArray(deletedIdsRaw)) {
    deletedPropertyIds = new Set(deletedIdsRaw.map(String));
  }
  if (Array.isArray(inactiveRaw)) {
    for (const p of inactiveRaw) {
      if (p && p.id) deletedPropertyIds.delete(String(p.id));
    }
  }
  if (Array.isArray(activeRaw)) {
    for (const p of activeRaw) {
      if (p && p.id) deletedPropertyIds.delete(String(p.id));
    }
  }
  saveDeletedPropertyIdsLocally();

  if (Array.isArray(inactiveRaw)) {
    const listInactive = inactiveRaw
      .filter((p: any) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)))
      .map(normalizeProperty);
    cachedInactiveProperties = listInactive;
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(getLocalStorageInactivePropertiesKey(), JSON.stringify(listInactive));
        window.dispatchEvent(new CustomEvent('inactive_properties_updated', { detail: listInactive }));
      }
    } catch (_) {}
    inactivePropertiesListeners.forEach((cb) => cb(listInactive));
    return listInactive;
  }
  return getStoredInactiveProperties();
}

/**
 * Guarda captaciones inactivas en almacenamiento local y servidor
 */
export function saveStoredInactiveProperties(
  list: Property[],
  options?: { skipServerSync?: boolean }
): void {
  const currentAgency = getActiveAgencyId();
  const cleanList = (Array.isArray(list) ? list : [])
    .filter((p) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)))
    .map((p) => ({
      ...p,
      agency_id: p.agency_id || currentAgency,
      status: 'inactiva' as const,
    }));
  cachedInactiveProperties = cleanList;

  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(getLocalStorageInactivePropertiesKey(), JSON.stringify(cleanList));
      window.dispatchEvent(new CustomEvent('inactive_properties_updated', { detail: cleanList }));
    }
  } catch (e) {
    console.warn('Advertencia al guardar inactivas en localStorage:', e);
  }

  inactivePropertiesListeners.forEach((cb) => cb(cleanList));

  if (!options?.skipServerSync && typeof window !== 'undefined') {
    fetch('/api/properties/inactive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inactive: cleanList }),
    }).catch(console.warn);
  }
}

export async function refreshInactivePropertiesFromServer(): Promise<Property[]> {
  if (typeof window === 'undefined') return getStoredInactiveProperties();
  try {
    const res = await fetch('/api/properties/inactive');
    if (res.ok) {
      const data = await res.json();
      if (data && data.success && Array.isArray(data.inactive)) {
        return reconcileTombstonesAndCacheInactive(data.inactive, data.deletedIds);
      }
    }
  } catch (_) {}
  return getStoredInactiveProperties();
}

/**
 * Suscripción a cambios de captaciones inactivas
 */
export function subscribeInactiveProperties(callback: (props: Property[]) => void): () => void {
  const initial = getStoredInactiveProperties();
  callback(initial);
  inactivePropertiesListeners.push(callback);

  refreshInactivePropertiesFromServer().catch(() => {});

  return () => {
    inactivePropertiesListeners = inactivePropertiesListeners.filter((cb) => cb !== callback);
  };
}

/**
 * Mueve una captación activa a Captaciones Inactivas (Papelera / Archivo).
 * Libera 1 cupo de los 100 activos y oculta la propiedad del módulo web público,
 * preservando todas sus fotos, clientes vinculados y conversaciones.
 */
export function markPropertyAsInactive(
  propertyId: string,
  reason?: string,
  propertyFallback?: Property
): { active: Property[]; inactive: Property[] } {
  const propIdStr = String(propertyId);
  if (deletedPropertyIds.delete(propIdStr)) {
    saveDeletedPropertyIdsLocally();
  }

  const activeList = getStoredProperties();
  const target = activeList.find((p) => String(p.id) === propIdStr) || propertyFallback;
  const nextActive = activeList.filter((p) => String(p.id) !== propIdStr);

  const inactiveList = getStoredInactiveProperties();
  let nextInactive = [...inactiveList];

  if (target) {
    const inactivatedItem: Property = {
      ...target,
      status: 'inactiva',
      inactivatedAt: new Date().toISOString(),
      inactiveReason: reason || 'Retirada a captaciones inactivas (fuera de catálogo)',
    };
    nextInactive = [inactivatedItem, ...nextInactive.filter((p) => String(p.id) !== propIdStr)];
  }

  saveStoredProperties(nextActive, { skipServerSync: true, skipFirestoreSync: true });
  saveStoredInactiveProperties(nextInactive, { skipServerSync: true });

  if (typeof window !== 'undefined') {
    fetch('/api/properties/inactivate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: propIdStr, reason, property: target }),
    }).catch(console.warn);
  }

  try {
    const docRef = doc(db, getPropertiesCollectionName(), propIdStr);
    setDoc(docRef, { status: 'inactiva', inactivatedAt: new Date().toISOString(), inactiveReason: reason || 'Retirada' }, { merge: true }).catch(() => {});
  } catch (_) {}

  return { active: nextActive, inactive: nextInactive };
}

/**
 * Restaura una captación inactiva al catálogo activo (valida estrictamente límite de 100)
 */
export function restorePropertyFromInactive(propertyId: string): { success: boolean; error?: string; active: Property[]; inactive: Property[] } {
  const propIdStr = String(propertyId);
  if (deletedPropertyIds.delete(propIdStr)) {
    saveDeletedPropertyIdsLocally();
  }

  const activeList = getStoredProperties();
  if (activeList.length >= MAX_PROPERTIES_CAPACITY) {
    return {
      success: false,
      error: `Capacidad máxima alcanzada (${MAX_PROPERTIES_CAPACITY} captaciones activas). Debe mover alguna captación a inactivas o eliminar propiedades para liberar espacio.`,
      active: activeList,
      inactive: getStoredInactiveProperties(),
    };
  }

  const inactiveList = getStoredInactiveProperties();
  const target = inactiveList.find((p) => String(p.id) === propIdStr);
  const nextInactive = inactiveList.filter((p) => String(p.id) !== propIdStr);

  let nextActive = [...activeList];
  if (target) {
    const restoredItem: Property = {
      ...target,
      status: 'activa',
      restoredAt: new Date().toISOString(),
    };
    nextActive = [restoredItem, ...nextActive.filter((p) => String(p.id) !== propIdStr)];
  }

  saveStoredProperties(nextActive, { skipServerSync: true, skipFirestoreSync: true });
  saveStoredInactiveProperties(nextInactive, { skipServerSync: true });

  if (typeof window !== 'undefined') {
    fetch('/api/properties/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: propIdStr, property: target }),
    }).catch(console.warn);
  }

  try {
    const docRef = doc(db, getPropertiesCollectionName(), propIdStr);
    setDoc(docRef, { status: 'activa', restoredAt: new Date().toISOString() }, { merge: true }).catch(() => {});
  } catch (_) {}

  return { success: true, active: nextActive, inactive: nextInactive };
}

/**
 * Elimina una captación de forma permanente tanto en local, servidor (SSD) y Firestore,
 * registrando lápida (tombstone) para blindar contra resurrección en futuros inicios.
 */
export function permanentlyDeleteProperty(propertyId: string): { active: Property[]; inactive: Property[] } {
  const propIdStr = String(propertyId);
  deletedPropertyIds.add(propIdStr);
  saveDeletedPropertyIdsLocally();

  const currentActive = getStoredProperties();
  const nextActive = currentActive.filter((p) => String(p.id) !== propIdStr);

  const currentInactive = getStoredInactiveProperties();
  const nextInactive = currentInactive.filter((p) => String(p.id) !== propIdStr);

  saveStoredProperties(nextActive, { skipServerSync: true, skipFirestoreSync: true });
  saveStoredInactiveProperties(nextInactive, { skipServerSync: true });

  if (typeof window !== 'undefined') {
    fetch(`/api/properties/${propIdStr}`, { method: 'DELETE' }).catch(console.warn);
  }

  try {
    const docRef = doc(db, getPropertiesCollectionName(), propIdStr);
    deleteDoc(docRef).catch(console.warn);
  } catch (_) {}

  return { active: nextActive, inactive: nextInactive };
}

/**
 * Vincula un cliente al expediente de una propiedad (para que permanezca en la propiedad
 * incluso si el cliente es borrado del directorio de clientes).
 */
export function linkClientToProperty(
  propertyId: string,
  clientInfo: { id: string; nombre: string; telefono?: string; email?: string; fecha?: string; notas?: string; tipo?: string }
): void {
  if (!propertyId || !clientInfo) return;
  const currentActive = getStoredProperties();
  const currentInactive = getStoredInactiveProperties();

  const activeIdx = currentActive.findIndex((p) => p.id === propertyId || p.ref === propertyId);
  if (activeIdx >= 0) {
    const prop = { ...currentActive[activeIdx] };
    const existing = prop.clientesVinculados || [];
    if (!existing.some((c) => c.id === clientInfo.id)) {
      prop.clientesVinculados = [clientInfo, ...existing];
      updateStoredProperty(prop);
    }
    return;
  }

  const inactiveIdx = currentInactive.findIndex((p) => p.id === propertyId || p.ref === propertyId);
  if (inactiveIdx >= 0) {
    const prop = { ...currentInactive[inactiveIdx] };
    const existing = prop.clientesVinculados || [];
    if (!existing.some((c) => c.id === clientInfo.id)) {
      prop.clientesVinculados = [clientInfo, ...existing];
      const nextInactive = [...currentInactive];
      nextInactive[inactiveIdx] = prop;
      saveStoredInactiveProperties(nextInactive);
    }
  }
}

/**
 * Vincula un resumen de conversación de WhatsApp al expediente de una propiedad
 */
export function linkConversationToProperty(
  propertyId: string,
  convInfo: { id: string; clienteNombre: string; telefono?: string; fecha: string; ultimoMensaje: string }
): void {
  if (!propertyId || !convInfo) return;
  const currentActive = getStoredProperties();
  const currentInactive = getStoredInactiveProperties();

  const activeIdx = currentActive.findIndex((p) => p.id === propertyId || p.ref === propertyId);
  if (activeIdx >= 0) {
    const prop = { ...currentActive[activeIdx] };
    const existing = prop.conversacionesResumen || [];
    if (!existing.some((c) => c.id === convInfo.id)) {
      prop.conversacionesResumen = [convInfo, ...existing];
      updateStoredProperty(prop);
    }
    return;
  }

  const inactiveIdx = currentInactive.findIndex((p) => p.id === propertyId || p.ref === propertyId);
  if (inactiveIdx >= 0) {
    const prop = { ...currentInactive[inactiveIdx] };
    const existing = prop.conversacionesResumen || [];
    if (!existing.some((c) => c.id === convInfo.id)) {
      prop.conversacionesResumen = [convInfo, ...existing];
      const nextInactive = [...currentInactive];
      nextInactive[inactiveIdx] = prop;
      saveStoredInactiveProperties(nextInactive);
    }
  }
}

/**
 * Persiste todo el conjunto de propiedades en Firestore
 */
async function syncAllPropertiesToFirestore(list: Property[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const prop of list) {
      const docRef = doc(db, getPropertiesCollectionName(), prop.id);
      const sanitized = cleanFirestoreData({
        ...prop,
        agency_id: prop.agency_id || getActiveAgencyId(),
      });
      batch.set(docRef, sanitized, { merge: true });
    }
    await batch.commit();
  } catch (err) {
    // Si falla el batch, guardar individualmente de manera resiliente
    for (const prop of list.slice(0, 20)) {
      try {
        const docRef = doc(db, getPropertiesCollectionName(), prop.id);
        await setDoc(docRef, cleanFirestoreData(prop), { merge: true });
      } catch (singleErr) {
        // Continuar sin romper
      }
    }
  }
}

/**
 * Suscripción en tiempo real a cambios de propiedades con filtrado estricto de lápidas e inactivas.
 */
export function subscribeProperties(callback: (props: Property[]) => void): () => void {
  const initial = getStoredProperties();
  callback(initial);
  propertiesListeners.push(callback);

  let isFetching = false;
  let pendingRefetch = false;
  let lastSyncFingerprint = '';

  const syncPropertiesFromServer = () => {
    if (typeof window === 'undefined') return;
    if (isFetching) {
      pendingRefetch = true;
      return;
    }
    isFetching = true;
    fetch(`/api/properties?_t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success) {
          reconcileTombstonesAndCacheInactive(data.inactive, data.deletedIds, data.properties);

          if (data.initialized || (Array.isArray(data.properties) && data.properties.length > 0)) {
            const serverList = (data.properties || [])
              .filter((p: any) => Boolean(p && p.id) && !deletedPropertyIds.has(String(p.id)) && p.status !== 'inactiva' && p.status !== 'papelera')
              .slice(0, MAX_PROPERTIES_CAPACITY)
              .map(normalizeProperty);

            const serverIds = new Set(serverList.map((p) => String(p.id)));
            const serverRefs = new Set(serverList.map((p) => String(p.ref || '').trim()).filter(Boolean));
            const localPropsToKeep = (cachedProperties || []).filter((lp) => {
              if (!lp || !lp.id) return false;
              if (serverIds.has(String(lp.id))) return false;
              if (lp.ref && serverRefs.has(String(lp.ref).trim())) return false;
              if (deletedPropertyIds.has(String(lp.id))) return false;
              if (lp.status === 'inactiva' || lp.status === 'papelera') return false;
              const createdMs = lp.createdAt ? new Date(lp.createdAt).getTime() : 0;
              return createdMs > 0 && Date.now() - createdMs < 15000;
            });
            const reconciledList = [...localPropsToKeep, ...serverList].slice(0, MAX_PROPERTIES_CAPACITY);

            const fp = `${reconciledList.length}_${reconciledList[0]?.id || ''}_${reconciledList[0]?.updatedAt || reconciledList[0]?.priceUsd || ''}_${reconciledList[reconciledList.length - 1]?.id || ''}`;
            cachedProperties = reconciledList;
            isInitialSyncDone = true;
            if (fp !== lastSyncFingerprint) {
              lastSyncFingerprint = fp;
              try {
                localStorage.setItem(PROPERTIES_CUSTOMIZED_KEY, 'true');
                localStorage.setItem(getLocalStoragePropertiesKey(), JSON.stringify(reconciledList));
                window.dispatchEvent(new CustomEvent('properties_updated', { detail: reconciledList }));
              } catch (_) {}
              propertiesListeners.forEach((cb) => cb(reconciledList));
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        isFetching = false;
        if (pendingRefetch) {
          pendingRefetch = false;
          syncPropertiesFromServer();
        }
      });
  };

  syncPropertiesFromServer();
  const unsubRealtime = subscribeRealtimeTopic('properties', syncPropertiesFromServer);
  const pollInterval = typeof window !== 'undefined' ? setInterval(syncPropertiesFromServer, 10000) : null;
  if (typeof window !== 'undefined') {
    window.addEventListener('crm_auth_changed', syncPropertiesFromServer);
  }

  return () => {
    unsubRealtime();
    if (pollInterval) clearInterval(pollInterval);
    if (typeof window !== 'undefined') {
      window.removeEventListener('crm_auth_changed', syncPropertiesFromServer);
    }
    propertiesListeners = propertiesListeners.filter((cb) => cb !== callback);
    if (propertiesListeners.length === 0 && sharedPropertiesUnsubscribe) {
      sharedPropertiesUnsubscribe();
      sharedPropertiesUnsubscribe = null;
    }
  };
}

/**
 * Elimina una propiedad del catálogo de forma permanente
 */
export function deleteStoredProperty(propertyId: string): Property[] {
  const result = permanentlyDeleteProperty(propertyId);
  return result.active;
}

/**
 * Restaura el catálogo base de ejemplo
 */
export function restoreDefaultProperties(): Property[] {
  const initialList = [CRM_FEATURED_PROPERTY, ...PROPERTIES_DATA]
    .map(normalizeProperty)
    .slice(0, MAX_PROPERTIES_CAPACITY);
  saveStoredProperties(initialList);
  return initialList;
}

/**
 * Actualiza una propiedad existente y propaga el cambio a todos los dispositivos en Firestore y disco
 */
/**
 * Agrega de manera atómica una nueva propiedad sin riesgo de sobreescribir o perder captaciones existentes
 */
export function addStoredProperty(newProp: Property): Property[] {
  const normalized = normalizeProperty({
    ...newProp,
    agency_id: newProp.agency_id || getActiveAgencyId(),
  });
  const cleanRef = String(normalized.ref || '').trim();
  const current = getStoredProperties();
  const nextList = [
    normalized,
    ...current.filter((p) => {
      if (p.id === normalized.id) return false;
      if (cleanRef !== '' && String(p.ref || '').trim() === cleanRef) return false;
      return true;
    }),
  ].slice(0, MAX_PROPERTIES_CAPACITY);

  cachedProperties = nextList;
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(PROPERTIES_CUSTOMIZED_KEY, 'true');
      localStorage.setItem(getLocalStoragePropertiesKey(), JSON.stringify(nextList));
      window.dispatchEvent(new CustomEvent('properties_updated', { detail: nextList }));
    }
  } catch (e) {
    // ignore
  }

  propertiesListeners.forEach((cb) => cb(nextList));

  // 1. Sincronizar atómicamente en el disco SSD del servidor Node.js
  if (typeof window !== 'undefined') {
    fetch('/api/properties/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ property: normalized }),
    }).catch(() => {
      fetch('/api/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextList),
      }).catch(console.warn);
    });
  }

  // 2. Guardar en Firestore
  convertAnyBase64InProperty(normalized)
    .then((cleanDoc) => {
      try {
        const docRef = doc(db, getPropertiesCollectionName(), cleanDoc.id);
        return setDoc(docRef, cleanFirestoreData(cleanDoc), { merge: true });
      } catch (e) {
        console.warn('[PropertiesService] Error invocando setDoc en Firestore:', e);
      }
    })
    .catch((err) =>
      console.warn('[PropertiesService] Error guardando propiedad en Firestore:', err)
    );

  return nextList;
}

export function updateStoredProperty(updated: Property): Property[] {
  const normalized = normalizeProperty({
    ...updated,
    agency_id: updated.agency_id || getActiveAgencyId(),
  });
  const current = getStoredProperties();
  const index = current.findIndex((p) => p.id === normalized.id);
  let nextList: Property[];

  if (index >= 0) {
    nextList = [...current];
    nextList[index] = normalized;
  } else {
    nextList = [normalized, ...current];
  }

  cachedProperties = nextList;
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(PROPERTIES_CUSTOMIZED_KEY, 'true');
      localStorage.setItem(getLocalStoragePropertiesKey(), JSON.stringify(nextList));
      window.dispatchEvent(new CustomEvent('properties_updated', { detail: nextList }));
    }
  } catch (e) {
    // ignore
  }

  propertiesListeners.forEach((cb) => cb(nextList));

  // 1. Sincronizar atómicamente en el disco SSD del servidor Node.js (evita reenviar todo el catálogo)
  if (typeof window !== 'undefined') {
    fetch('/api/properties/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ property: normalized }),
    }).catch(() => {
      fetch('/api/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextList),
      }).catch(console.warn);
    });
  }

  // 2. Actualizar en Firestore de forma limpia evitando errores de tamaño de documento
  convertAnyBase64InProperty(normalized)
    .then((cleanDoc) => {
      try {
        const docRef = doc(db, getPropertiesCollectionName(), cleanDoc.id);
        return setDoc(docRef, cleanFirestoreData(cleanDoc), { merge: true });
      } catch (e) {
        console.warn('[PropertiesService] Error invocando setDoc en Firestore:', e);
      }
    })
    .catch((err) =>
      console.warn('[PropertiesService] Error guardando propiedad en Firestore:', err)
    );

  return nextList;
}

/**
 * Sincroniza y reasigna automáticamente propiedades cuyo asesor asignado
 * fue eliminado de la base de datos de asesores (en Identidad y Marca).
 * Asegura que ninguna propiedad conserve datos residuales de un asesor inexistente
 * y que los cambios de asesores se reflejen instantáneamente en la web pública.
 */
export function sanitizePropertiesWithAgencyAgents(settings?: AgencySettings | null): Property[] {
  const current = getStoredProperties().filter((p): p is Property => Boolean(p && p.id));
  const rawAgents = Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : DEFAULT_AGENTS;
  const allAgents = rawAgents.filter((a): a is AgentProfile => Boolean(a && a.id));
  const validAgents = allAgents.filter((a) => a && a.active !== false);

  const masterAgent =
    validAgents.find((a) => a && a.isMaster && a.active !== false) ||
    validAgents.find((a) => a && a.isPrimary && a.active !== false) ||
    validAgents[0] ||
    DEFAULT_AGENTS[0] ||
    ({
      id: 'agent-director',
      name: 'Director Inmobiliario',
      role: 'Director Inmobiliario',
      phoneWhatsapp: '50670255586',
      phone: '+506 7025-5586',
      email: 'contacto@brokerflow.app',
      active: true,
      isPrimary: true,
      isMaster: true,
    } as AgentProfile);

  const cleanPhone = (masterAgent.phoneWhatsapp || masterAgent.phone || '50670255586').replace(/\D/g, '') || '50670255586';
  const masterPhone = `+${cleanPhone}`;
  const masterPhoto = masterAgent.photoUrl || masterAgent.avatarUrl || '';

  let hasChanges = false;

  const sanitized = current.map((prop) => {
    const targetId = prop.asesorId || prop.advisorId;
    const targetName = (prop.asesorNombre || prop.advisorName || '').trim().toLowerCase();

    // 1. Buscar si el asesor existe y está activo por ID
    const matchedById = targetId ? validAgents.find((a) => a && a.id === targetId) : undefined;

    // 2. Buscar si el asesor existe y está activo por Nombre
    const matchedByName = targetName
      ? validAgents.find((a) => {
          if (!a || !a.name) return false;
          const aName = a.name.trim().toLowerCase();
          return aName === targetName || aName.includes(targetName) || targetName.includes(aName);
        })
      : undefined;

    const matchedAgent = matchedById || matchedByName;

    if (matchedAgent) {
      // El agente existe y está activo en la base de datos:
      // Sincronizamos la información más reciente de la agencia (foto actualizada, teléfono, rol)
      const agentPhone = matchedAgent.phone || (matchedAgent.phoneWhatsapp ? `+${matchedAgent.phoneWhatsapp.replace(/\D/g, '')}` : masterPhone);
      const agentPhoto = matchedAgent.photoUrl || matchedAgent.avatarUrl || '';

      if (
        prop.asesorId !== matchedAgent.id ||
        prop.asesorNombre !== matchedAgent.name ||
        prop.asesorFotoUrl !== agentPhoto ||
        prop.asesorTelefono !== agentPhone ||
        prop.advisorId !== matchedAgent.id ||
        prop.advisorName !== matchedAgent.name ||
        prop.advisorPhoto !== agentPhoto
      ) {
        hasChanges = true;
        return {
          ...prop,
          asesorId: matchedAgent.id,
          asesorNombre: matchedAgent.name,
          asesorTelefono: agentPhone,
          asesorEmail: matchedAgent.email || '',
          asesorRol: matchedAgent.role || 'Asesor Inmobiliario',
          asesorFotoUrl: agentPhoto,
          advisorId: matchedAgent.id,
          advisorName: matchedAgent.name,
          advisorPhone: agentPhone,
          advisorRole: matchedAgent.role || 'Asesor Inmobiliario',
          advisorPhoto: agentPhoto,
        };
      }
      return prop;
    }

    // El agente NO existe o fue eliminado de la base de datos de asesores en Identidad y Marca:
    // Reasignamos inmediatamente al Asesor Maestro para que la web pública nunca muestre al asesor borrado
    hasChanges = true;
    return {
      ...prop,
      asesorId: masterAgent.id,
      asesorNombre: masterAgent.name,
      asesorTelefono: masterPhone,
      asesorEmail: masterAgent.email || '',
      asesorRol: masterAgent.role || 'Asesor Inmobiliario',
      asesorFotoUrl: masterPhoto,
      advisorId: masterAgent.id,
      advisorName: masterAgent.name,
      advisorPhone: masterPhone,
      advisorRole: masterAgent.role || 'Asesor Inmobiliario',
      advisorPhoto: masterPhoto,
    };
  });

  if (hasChanges) {
    cachedProperties = sanitized;
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(getLocalStoragePropertiesKey(), JSON.stringify(sanitized));
        window.dispatchEvent(new CustomEvent('properties_updated', { detail: sanitized }));
      }
    } catch (_) {}
    propertiesListeners.forEach((cb) => cb(sanitized));
    if (isInitialSyncDone) {
      saveStoredProperties(sanitized);
    }
  }

  return sanitized;
}

/**
 * Agrega un nuevo registro de despacho / envío por WhatsApp a la propiedad
 */
export function recordPropertyDispatch(
  propertyId: string,
  logData: Omit<PropertyDispatchLog, 'id' | 'timestamp'>
): { updatedProperty: Property; newLog: PropertyDispatchLog; allProperties: Property[] } {
  const current = getStoredProperties();
  const property = current.find((p) => p.id === propertyId);

  const newLog: PropertyDispatchLog = {
    ...logData,
    id: `disp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
  };

  if (property) {
    const updatedHistory = [newLog, ...(property.historialEnvios || [])];
    const updatedProperty: Property = {
      ...property,
      historialEnvios: updatedHistory,
    };
    const nextList = updateStoredProperty(updatedProperty);
    return { updatedProperty, newLog, allProperties: nextList };
  }

  throw new Error(`Propiedad con ID ${propertyId} no encontrada`);
}

/**
 * Verifica si una propiedad fue ingresada en las últimas 24 horas
 */
export function isPropertyNew24h(prop: Property): boolean {
  if (!prop.createdAt) return false;
  const createdTime = new Date(prop.createdAt).getTime();
  if (isNaN(createdTime)) return false;
  const diffMs = Date.now() - createdTime;
  return diffMs >= 0 && diffMs <= 24 * 60 * 60 * 1000;
}

/**
 * Retorna las horas transcurridas desde la creación de la propiedad
 */
export function getHoursSinceCreation(prop: Property): number | null {
  if (!prop.createdAt) return null;
  const createdTime = new Date(prop.createdAt).getTime();
  if (isNaN(createdTime)) return null;
  const diffHours = (Date.now() - createdTime) / (1000 * 60 * 60);
  return diffHours >= 0 ? Math.floor(diffHours) : null;
}

/**
 * Reasigna todas las propiedades que pertenecían a un agente eliminado
 * hacia el Asesor Maestro / usuario titular
 */
export function reassignPropertiesFromDeletedAgent(
  deletedAgentId: string,
  deletedAgentName: string,
  masterAgent: { id: string; name: string; role?: string; phoneWhatsapp?: string; email?: string; photoUrl?: string }
): { reallocatedCount: number; updatedProperties: Property[] } {
  const current = getStoredProperties().filter((p): p is Property => Boolean(p && p.id));
  let count = 0;
  const cleanDeletedName = deletedAgentName ? deletedAgentName.trim().toLowerCase() : '';
  const cleanPhone = masterAgent.phoneWhatsapp ? String(masterAgent.phoneWhatsapp).replace(/\D/g, '') : '50670255586';
  const formattedPhone = `+${cleanPhone}`;

  const updatedProperties = current.map((prop) => {
    const propAsesorNombre = (prop.asesorNombre || '').trim().toLowerCase();
    const propAdvisorName = (prop.advisorName || '').trim().toLowerCase();

    const isAssignedToDeleted =
      prop.asesorId === deletedAgentId ||
      prop.advisorId === deletedAgentId ||
      (Boolean(cleanDeletedName) && (
        propAsesorNombre === cleanDeletedName ||
        propAdvisorName === cleanDeletedName ||
        propAsesorNombre.includes(cleanDeletedName) ||
        propAdvisorName.includes(cleanDeletedName)
      ));

    if (isAssignedToDeleted) {
      count++;
      return {
        ...prop,
        asesorId: masterAgent.id,
        asesorNombre: masterAgent.name,
        asesorTelefono: formattedPhone,
        asesorEmail: masterAgent.email || '',
        asesorRol: masterAgent.role || 'Asesor Inmobiliario',
        asesorFotoUrl: masterAgent.photoUrl || '',
        advisorId: masterAgent.id,
        advisorName: masterAgent.name,
        advisorPhone: formattedPhone,
        advisorRole: masterAgent.role || 'Asesor Inmobiliario',
        advisorPhoto: masterAgent.photoUrl || '',
      };
    }
    return prop;
  });

  if (count > 0) {
    saveStoredProperties(updatedProperties);
    try {
      window.dispatchEvent(new CustomEvent('properties_updated', { detail: updatedProperties }));
    } catch (e) {
      // ignore
    }
  }

  return { reallocatedCount: count, updatedProperties };
}
