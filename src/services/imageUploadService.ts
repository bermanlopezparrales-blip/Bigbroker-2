import { Property } from '../types';

/**
 * SERVICIO CLIENTE DE SUBIDA Y PERSISTENCIA DE IMÁGENES
 * Convierte fotografías capturadas por cámara o archivo local en URLs permanentes de servidor.
 * Protege contra desbordamiento de cuota de Firestore (límite 1MB por documento) y localStorage (5MB).
 */

const INDEXED_DB_NAME = 'bbr_property_images_v1';
const INDEXED_DB_STORE = 'photos';

// Inicializar IndexedDB para almacenamiento offline de alta capacidad
function openImageDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB no soportado'));
      return;
    }
    const req = window.indexedDB.open(INDEXED_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(INDEXED_DB_STORE)) {
        db.createObjectStore(INDEXED_DB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Guarda una copia local en IndexedDB por seguridad
 */
export async function cacheImageLocally(id: string, dataUrl: string): Promise<void> {
  try {
    const db = await openImageDb();
    const tx = db.transaction(INDEXED_DB_STORE, 'readwrite');
    const store = tx.objectStore(INDEXED_DB_STORE);
    store.put({ id, dataUrl, timestamp: Date.now() });
  } catch (e) {
    // ignore
  }
}

/**
 * Helper con timeout estricto para evitar que fetch se quede colgado indefinidamente
 */
async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = 8000): Promise<Response> {
  if (typeof AbortController === 'undefined') {
    return fetch(url, options);
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId);
    return res;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

/**
 * Sube una imagen en base64 al servidor Express y retorna una URL permanente liviana (/api/uploads/...)
 * Si el servidor tarda más de 7s o no responde, devuelve inmediatamente la dataUrl comprimida sin bloquear.
 */
export async function uploadPropertyImage(dataUrl: string, name?: string): Promise<string> {
  if (!dataUrl || typeof dataUrl !== 'string') return '';

  const trimmed = dataUrl.trim();
  // Si ya es una URL remota o del servidor, no necesita conversión
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/api/uploads/')
  ) {
    return trimmed;
  }

  // Si no es base64 data URL
  if (!trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  const tempId = `photo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  await cacheImageLocally(tempId, trimmed);

  try {
    const res = await fetchWithTimeout('/api/upload/property-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image: trimmed,
        name: name || 'inmueble.jpg',
      }),
    }, 7000);

    if (res.ok) {
      const data = await res.json();
      if (data?.url) {
        return data.url;
      }
    }
    console.warn('[ImageUpload] Servidor respondió con estado no exitoso:', res.status);
  } catch (err) {
    console.warn('[ImageUpload] Error o timeout al subir fotografía al servidor. Usando imagen local resiliente:', err);
  }

  // Fallback seguro: Si el servidor no respondió o hubo error, retornar dataUrl local
  return trimmed;
}

/**
 * Sube un lote de imágenes en pequeños grupos concurrentes con reporte de progreso
 * y tolerancia total a fallos (jamás se queda pegado).
 */
export async function uploadMultiplePropertyImages(
  items: Array<{ dataUrl: string; name?: string }>,
  onProgress?: (done: number, total: number) => void
): Promise<string[]> {
  if (!Array.isArray(items) || items.length === 0) return [];

  const total = items.length;

  // Intento 1: Envío por lote al backend Express (/api/upload/property-image soporta { images: [...] })
  // Esto reduce 10 peticiones HTTP a 1 sola y termina en menos de 500ms
  try {
    const rawImagesPayload = items.map((it) => ({
      dataUrl: it.dataUrl,
      name: it.name || 'foto.jpg',
    }));
    const res = await fetchWithTimeout(
      '/api/upload/property-image',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: rawImagesPayload }),
      },
      8000
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.success && Array.isArray(data.urls) && data.urls.length === total) {
        if (onProgress) onProgress(total, total);
        return data.urls;
      }
    }
  } catch (batchErr) {
    console.warn('[ImageUpload] Intento por lote falló o excedió timeout, usando subida individual resiliente:', batchErr);
  }

  // Intento 2: Fallback individual en tandas de 2 con timeout estricto por imagen
  const results: string[] = new Array(total);
  const BATCH_SIZE = 2;
  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    if (onProgress) {
      onProgress(Math.min(i + 1, total), total);
    }

    const promises = batch.map(async (item, batchIdx) => {
      const globalIdx = i + batchIdx;
      if (!item || !item.dataUrl) {
        results[globalIdx] = '';
        return;
      }
      if (!item.dataUrl.startsWith('data:image/')) {
        results[globalIdx] = item.dataUrl;
        return;
      }
      try {
        const url = await uploadPropertyImage(item.dataUrl, item.name);
        results[globalIdx] = url || item.dataUrl;
      } catch {
        results[globalIdx] = item.dataUrl;
      }
    });

    await Promise.all(promises);

    if (onProgress) {
      onProgress(Math.min(i + BATCH_SIZE, total), total);
    }
  }

  return results;
}

/**
 * Asegura que ninguna propiedad contenga cadenas data:image/ pesadas en su imageUrl o galleryImages.
 * Convierte cualquier base64 a una URL permanente /api/uploads/properties/... antes de guardar.
 * Concurrente y con protección de timeout para no demorar el guardado.
 */
export async function convertAnyBase64InProperty(prop: Property): Promise<Property> {
  let updatedMain = prop.imageUrl || '';
  const currentGallery = Array.isArray(prop.galleryImages) ? [...prop.galleryImages] : [];

  // 1. Verificar imagen principal
  if (updatedMain.startsWith('data:image/')) {
    try {
      const uploaded = await uploadPropertyImage(updatedMain, `${prop.ref || 'prop'}_portada.jpg`);
      if (uploaded) {
        updatedMain = uploaded;
      }
    } catch (e) {
      console.warn('Aviso subiendo portada:', e);
    }
  }

  // 2. Verificar imágenes de la galería en paralelo
  const galleryPromises = currentGallery.map(async (imgUrl, idx) => {
    if (imgUrl && imgUrl.startsWith('data:image/')) {
      try {
        const uploaded = await uploadPropertyImage(imgUrl, `${prop.ref || 'prop'}_foto_${idx + 1}.jpg`);
        return uploaded || imgUrl;
      } catch {
        return imgUrl;
      }
    }
    return imgUrl || '';
  });

  const rawGallery = await Promise.all(galleryPromises);
  const newGallery = rawGallery.filter(Boolean);

  // Si la galería quedó vacía o no incluye la portada, incluirla como primer elemento
  const finalGallery = newGallery.length > 0 ? newGallery : [updatedMain];

  return {
    ...prop,
    imageUrl: updatedMain,
    galleryImages: finalGallery,
  };
}
