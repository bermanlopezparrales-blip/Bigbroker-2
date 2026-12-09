import { createClient, SupabaseClient } from '@supabase/supabase-js';

const STORAGE_KEY_URL = 'terravia_supabase_url';
const STORAGE_KEY_ANON = 'terravia_supabase_anon_key';

let cachedClient: SupabaseClient | null = null;
let lastUsedUrl = '';
let lastUsedKey = '';

/**
 * Returns the configured Supabase URL (from env vars or local storage)
 */
export function getSupabaseUrl(): string {
  const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim();
  }
  try {
    const local = localStorage.getItem(STORAGE_KEY_URL);
    if (local && local.trim()) return local.trim();
  } catch (e) {
    // ignore
  }
  return '';
}

/**
 * Returns the configured Supabase Anon/Public Key (from env vars or local storage)
 */
export function getSupabaseAnonKey(): string {
  const envKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';
  if (envKey && typeof envKey === 'string' && envUrlOrKeyValid(envKey)) {
    return envKey.trim();
  }
  try {
    const local = localStorage.getItem(STORAGE_KEY_ANON);
    if (local && local.trim()) return local.trim();
  } catch (e) {
    // ignore
  }
  return '';
}

function envUrlOrKeyValid(v: string): boolean {
  return Boolean(v && v.trim().length > 0);
}

/**
 * Saves custom Supabase credentials in local storage and syncs to backend server (for whatsapp_control_humano PM2 persistence)
 */
export function saveSupabaseCredentials(url: string, anonKey: string): void {
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();
  try {
    localStorage.setItem(STORAGE_KEY_URL, cleanUrl);
    localStorage.setItem(STORAGE_KEY_ANON, cleanKey);
    // Invalidate client
    cachedClient = null;
    lastUsedUrl = '';
    lastUsedKey = '';
  } catch (e) {
    console.warn('Error saving Supabase credentials to localStorage:', e);
  }

  // Sincronizar con el servidor Node/PM2 para la tabla whatsapp_control_humano
  fetch('/api/supabase/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: cleanUrl, anonKey: cleanKey }),
  }).catch(() => {});
}

/**
 * Clears custom Supabase credentials
 */
export function clearSupabaseCredentials(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_URL);
    localStorage.removeItem(STORAGE_KEY_ANON);
    cachedClient = null;
    lastUsedUrl = '';
    lastUsedKey = '';
  } catch (e) {
    // ignore
  }
}

/**
 * Determines if Supabase credentials have been configured
 */
export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  return Boolean(url && key && url.startsWith('http'));
}

/**
 * Returns a initialized Supabase client singleton, or null if not configured
 */
export function getSupabaseClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();

  if (!url || !key || !url.startsWith('http')) {
    return null;
  }

  if (cachedClient && lastUsedUrl === url && lastUsedKey === key) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    lastUsedUrl = url;
    lastUsedKey = key;
    return cachedClient;
  } catch (err) {
    console.warn('Error initializing Supabase client:', err);
    return null;
  }
}

/**
 * Tests live connection to the Supabase database (mensajes_conversacion & whatsapp_control_humano)
 */
export async function testSupabaseConnection(): Promise<{
  success: boolean;
  message: string;
  hasTable: boolean;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      message: 'Supabase URL o Anon Key no configurados.',
      hasTable: false,
    };
  }

  // Sincronizar también al servidor PM2 al probar conexión
  fetch('/api/supabase/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: getSupabaseUrl(), anonKey: getSupabaseAnonKey() }),
  }).catch(() => {});

  try {
    const { count: msgCount, error: msgError } = await client
      .from('mensajes_conversacion')
      .select('*', { count: 'exact', head: true });

    const { count: ctrlCount, error: ctrlError } = await client
      .from('whatsapp_control_humano')
      .select('*', { count: 'exact', head: true });

    const hasMsgTable = !msgError;
    const hasCtrlTable = !ctrlError;

    if (msgError && msgError.code !== '42P01' && !msgError.message.includes('does not exist')) {
      return {
        success: false,
        message: `Error de Supabase: ${msgError.message} (Código ${msgError.code})`,
        hasTable: false,
      };
    }

    const parts: string[] = [];
    if (hasMsgTable) {
      parts.push(`"mensajes_conversacion" activa (${msgCount ?? 0} registros)`);
    } else {
      parts.push(`"mensajes_conversacion" pendiente de crear`);
    }

    if (hasCtrlTable) {
      parts.push(`"whatsapp_control_humano" activa (${ctrlCount ?? 0} chats controlados)`);
    } else {
      parts.push(`"whatsapp_control_humano" pendiente de ejecutar SQL`);
    }

    return {
      success: true,
      message: `Conexión a Supabase exitosa. Estado de tablas: ${parts.join(' • ')}.`,
      hasTable: hasMsgTable || hasCtrlTable,
    };
  } catch (e: any) {
    return {
      success: false,
      message: `Error al conectar con Supabase: ${e?.message || e}`,
      hasTable: false,
    };
  }
}
