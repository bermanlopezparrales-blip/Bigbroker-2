/**
 * Servicio reactivo para gestión de propiedades favoritas del usuario en el navegador (localStorage)
 * No requiere registro de usuario. Persiste entre recargas y sincroniza tabs.
 */

const STORAGE_KEY = 'brokerflow_user_favorites';
const EVENT_NAME = 'brokerflow-favorites-changed';

export function getFavorites(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export function isFavorite(idOrRef: string): boolean {
  if (!idOrRef) return false;
  const favs = getFavorites();
  const normalized = idOrRef.trim().toLowerCase();
  return favs.some((item) => item.trim().toLowerCase() === normalized);
}

export function toggleFavorite(idOrRef: string): boolean {
  if (!idOrRef) return false;
  const favs = getFavorites();
  const normalized = idOrRef.trim();
  const lower = normalized.toLowerCase();

  let nextFavs: string[];
  let nowFavorite = false;

  if (favs.some((item) => item.trim().toLowerCase() === lower)) {
    nextFavs = favs.filter((item) => item.trim().toLowerCase() !== lower);
    nowFavorite = false;
  } else {
    nextFavs = [...favs, normalized];
    nowFavorite = true;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextFavs));
  } catch (e) {
    console.error('Error saving favorites to localStorage:', e);
  }

  // Notificar a todos los componentes reactivos en la misma pestaña
  try {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { favorites: nextFavs } }));
  } catch (_) {}

  return nowFavorite;
}

export function subscribeFavorites(callback: (favorites: string[]) => void): () => void {
  const handler = (e: any) => {
    callback(e.detail?.favorites || getFavorites());
  };

  const storageHandler = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      callback(getFavorites());
    }
  };

  window.addEventListener(EVENT_NAME, handler);
  window.addEventListener('storage', storageHandler);

  return () => {
    window.removeEventListener(EVENT_NAME, handler);
    window.removeEventListener('storage', storageHandler);
  };
}
