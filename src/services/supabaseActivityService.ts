import { getSupabaseClient } from './supabaseClient';
import { getLocalMetaLeads, MetaLead } from './metaLeadsService';
import { getSettingsDocId } from './agencySettingsService';
import { getLocalWhatsAppConversations } from './whatsAppCaptureService';

export type ActivityCategory = 'interaction' | 'note' | 'status_update';
export type MessageDirection = 'entrante' | 'saliente';

export interface SupabaseActivityItem {
  id: string;
  lead_id: string;
  direccion: MessageDirection;
  contenido_mensaje: string;
  timestamp: string;
  // Resolved lead details
  lead?: {
    id: string;
    nombre: string;
    telefono_o_id_messenger: string;
    canal_origen: 'whatsapp' | 'messenger';
    clasificacion: 'frio' | 'tibio' | 'caliente' | 'comprador' | 'inversionista';
    tipo_propiedad_buscada?: string | null;
    zona_interes?: string | null;
    presupuesto_maximo?: string | number | null;
    moneda_presupuesto?: string;
  };
  // Classification
  activityCategory: ActivityCategory;
  cleanContent: string;
  displayTitle: string;
  badgeLabel: string;
  source: 'supabase' | 'local_cache';
}

export interface ActivityFilterOptions {
  leadId?: string;
  category?: 'ALL' | ActivityCategory;
  direction?: 'ALL' | MessageDirection;
  searchQuery?: string;
  limit?: number;
  skipInitialFetch?: boolean;
}

export const getLocalStorageActivityKey = (): string => `terravia_supabase_activity_${getSettingsDocId()}_v3`;
const LOCAL_STORAGE_ACTIVITY_KEY = 'terravia_supabase_mensajes_conversacion_cache_v2';

function safeTimeMs(iso?: string): number {
  const t = new Date(iso || '').getTime();
  return Number.isFinite(t) ? t : 0;
}

function convToMetaLead(conv: any): MetaLead {
  const globalTemp = conv?.extraccion?.temperatura?.global;
  return {
    id: conv.id,
    nombre: conv.clientNombre || 'Cliente WhatsApp',
    telefono_o_id_messenger: conv.clientTelefono || '',
    canal_origen: 'whatsapp',
    clasificacion: (globalTemp === 'CALIENTE'
      ? 'caliente'
      : globalTemp === 'TIBIO'
      ? 'tibio'
      : 'comprador') as any,
    tipo_propiedad_buscada: conv.extraccion?.tipoPropiedad || null,
    zona_interes: conv.extraccion?.ubicacion || null,
    presupuesto_maximo:
      conv.extraccion?.presupuestoCompra != null ? String(conv.extraccion.presupuestoCompra) : null,
    moneda_presupuesto: conv.extraccion?.moneda || 'USD',
    fecha_actualizacion: conv.ultimaActualizacion || new Date().toISOString(),
  };
}

function buildLeadLookupMap(preloadedConvs?: any[]): Map<string, MetaLead> {
  const map = new Map<string, MetaLead>();
  try {
    const currentLeads = getLocalMetaLeads();
    for (const lead of currentLeads) {
      if (lead?.id) map.set(lead.id, lead);
    }
  } catch (_) {}

  try {
    const convs = preloadedConvs ?? getLocalWhatsAppConversations();
    for (const conv of convs) {
      if (conv?.id && !map.has(conv.id)) {
        map.set(conv.id, convToMetaLead(conv));
      }
    }
  } catch (_) {}

  return map;
}

/**
 * Categorizes and parses raw text from `mensajes_conversacion`
 */
export function parseActivityContent(
  rawContent: string,
  direccion: MessageDirection,
  leadName?: string
): {
  activityCategory: ActivityCategory;
  cleanContent: string;
  displayTitle: string;
  badgeLabel: string;
} {
  const text = String(rawContent || '').trim();

  // 1. Internal Note Check
  if (
    text.startsWith('[NOTA]') ||
    text.startsWith('[NOTA INTERNA]') ||
    text.startsWith('[NOTE]') ||
    text.toLowerCase().startsWith('nota:') ||
    text.toLowerCase().startsWith('nota interna:')
  ) {
    const cleaned = text
      .replace(/^\[(?:NOTA|NOTA INTERNA|NOTE)\]\s*:?/i, '')
      .replace(/^(?:nota|nota interna):\s*/i, '')
      .trim();
    return {
      activityCategory: 'note',
      cleanContent: cleaned || text,
      displayTitle: 'Nota Interna de Asesor',
      badgeLabel: 'NOTA',
    };
  }

  // 2. Status Update Check
  if (
    text.startsWith('[ESTADO]') ||
    text.startsWith('[ACTUALIZACIÓN]') ||
    text.startsWith('[STATUS]') ||
    text.startsWith('[CAMBIO DE ESTADO]') ||
    text.includes('Clasificación actualizada a') ||
    text.includes('Estado cambiado a')
  ) {
    const cleaned = text
      .replace(/^\[(?:ESTADO|ACTUALIZACIÓN|STATUS|CAMBIO DE ESTADO)\]\s*:?/i, '')
      .trim();
    return {
      activityCategory: 'status_update',
      cleanContent: cleaned || text,
      displayTitle: 'Actualización de Estado',
      badgeLabel: 'ESTADO',
    };
  }

  // 3. Regular Conversation Interaction
  const isIncoming = direccion === 'entrante';
  return {
    activityCategory: 'interaction',
    cleanContent: text,
    displayTitle: isIncoming
      ? `Mensaje recibido de ${leadName || 'Lead'}`
      : `Respuesta enviada a ${leadName || 'Lead'}`,
    badgeLabel: isIncoming ? 'RECIBIDO' : 'ENVIADO',
  };
}

/**
 * Dataset inicial: sin datos ficticios o demo (100% conversaciones reales capturadas)
 */
export const DEFAULT_ACTIVITY_LOG_SEED: Omit<
  SupabaseActivityItem,
  'activityCategory' | 'cleanContent' | 'displayTitle' | 'badgeLabel' | 'source'
>[] = [];

/**
 * Loads cached activity records from local storage and real captured WhatsApp conversations
 */
export function getLocalActivityLog(
  preloadedConvs?: any[]
): Omit<
  SupabaseActivityItem,
  'activityCategory' | 'cleanContent' | 'displayTitle' | 'badgeLabel' | 'source'
>[] {
  let storedItems: any[] = [];
  try {
    const raw =
      (typeof window !== 'undefined' ? localStorage.getItem(getLocalStorageActivityKey()) : null) ||
      (typeof window !== 'undefined' ? localStorage.getItem(LOCAL_STORAGE_ACTIVITY_KEY) : null);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Filtrar y purgar cualquier residuo demo histórico (msg-001..msg-022 o lead-001..lead-006)
        storedItems = parsed.filter((item: any) => {
          if (!item || !item.id) return false;
          const idStr = String(item.id);
          const leadStr = String(item.lead_id || '');
          if (idStr.startsWith('msg-0') || leadStr.startsWith('lead-00')) {
            return false;
          }
          return true;
        });
      }
    }
  } catch (e) {
    console.warn('Error reading local activity log:', e);
  }

  // Integrar dinámicamente mensajes de conversaciones reales de WhatsApp capturadas (parseo único)
  try {
    const realConvs = preloadedConvs ?? getLocalWhatsAppConversations();
    const existingIds = new Set(storedItems.map((s) => s.id));
    for (const conv of realConvs) {
      if (!conv || !conv.id) continue;
      for (const m of conv.mensajes || []) {
        if (!m) continue;
        const mId = m.id || `wa-msg-${conv.id}-${m.timestamp}`;
        if (!existingIds.has(mId)) {
          storedItems.push({
            id: mId,
            lead_id: conv.id,
            direccion: (m.remitente === 'CLIENTE' ? 'entrante' : 'saliente') as MessageDirection,
            contenido_mensaje: String(m.texto || ''),
            timestamp: m.timestamp || conv.ultimaActualizacion || new Date().toISOString(),
          });
          existingIds.add(mId);
        }
      }
    }
  } catch (_) {}

  // Ordenar cronológicamente descendente
  storedItems.sort((a, b) => safeTimeMs(b?.timestamp) - safeTimeMs(a?.timestamp));

  return storedItems;
}

/**
 * Saves activity records to local storage cache
 */
export function saveLocalActivityLog(
  items: Omit<SupabaseActivityItem, 'activityCategory' | 'cleanContent' | 'displayTitle' | 'badgeLabel' | 'source'>[]
): void {
  try {
    if (typeof window !== 'undefined') {
      const cleanList = items.filter((item: any) => {
        if (!item || !item.id) return false;
        const idStr = String(item.id);
        const leadStr = String(item.lead_id || '');
        return !idStr.startsWith('msg-0') && !leadStr.startsWith('lead-00');
      });
      localStorage.setItem(getLocalStorageActivityKey(), JSON.stringify(cleanList));
    }
  } catch (e) {
    console.warn('Error saving local activity log:', e);
  }
}

let activityListeners: ((items: SupabaseActivityItem[]) => void)[] = [];

/**
 * Helper to match lead info from memory / local leads / real WhatsApp conversations
 */
function findLeadInfo(leadId: string): MetaLead | undefined {
  const currentLeads = getLocalMetaLeads();
  const found = currentLeads.find((l) => l.id === leadId);
  if (found) return found;

  try {
    const realConvs = getLocalWhatsAppConversations();
    const conv = realConvs.find((c) => c.id === leadId);
    if (conv) return convToMetaLead(conv);
  } catch (_) {}

  return undefined;
}

/**
 * Transforms raw message row to enriched SupabaseActivityItem in O(1) when leadMap is supplied
 */
function enrichActivityItem(
  rawItem: {
    id: string;
    lead_id: string;
    direccion: MessageDirection;
    contenido_mensaje: string;
    timestamp: string;
    leads_activos?: any;
    lead?: any;
  },
  source: 'supabase' | 'local_cache',
  leadMap?: Map<string, MetaLead>
): SupabaseActivityItem {
  const resolvedLead =
    rawItem.leads_activos ||
    rawItem.lead ||
    (leadMap ? leadMap.get(rawItem.lead_id) : findLeadInfo(rawItem.lead_id));
  const safeContent = String(rawItem.contenido_mensaje || '');
  const parsed = parseActivityContent(safeContent, rawItem.direccion, resolvedLead?.nombre);

  return {
    id: String(rawItem.id || ''),
    lead_id: String(rawItem.lead_id || ''),
    direccion: rawItem.direccion || 'saliente',
    contenido_mensaje: safeContent,
    timestamp: rawItem.timestamp || new Date().toISOString(),
    lead: resolvedLead,
    activityCategory: parsed.activityCategory,
    cleanContent: parsed.cleanContent,
    displayTitle: parsed.displayTitle,
    badgeLabel: parsed.badgeLabel,
    source,
  };
}

function filterAndSearchActivityItems(
  items: SupabaseActivityItem[],
  options: ActivityFilterOptions
): SupabaseActivityItem[] {
  let result = items;
  if (options.leadId && options.leadId !== 'ALL') {
    result = result.filter((i) => i.lead_id === options.leadId);
  }
  if (options.category && options.category !== 'ALL') {
    result = result.filter((i) => i.activityCategory === options.category);
  }
  if (options.direction && options.direction !== 'ALL') {
    result = result.filter((i) => i.direccion === options.direction);
  }
  if (options.searchQuery?.trim()) {
    const q = options.searchQuery.toLowerCase().trim();
    result = result.filter(
      (i) =>
        (i.cleanContent || '').toLowerCase().includes(q) ||
        (i.lead?.nombre || '').toLowerCase().includes(q) ||
        (i.lead?.telefono_o_id_messenger || '').toLowerCase().includes(q) ||
        (i.lead?.zona_interes || '').toLowerCase().includes(q)
    );
  }
  return result;
}

/**
 * Fetches recent activity entries from Supabase 'mensajes_conversacion' table
 * with fast O(1) enrichment, network timeout guard, and server/local cache fallback.
 */
export async function fetchActivityLog(
  options: ActivityFilterOptions = {}
): Promise<{
  items: SupabaseActivityItem[];
  source: 'supabase' | 'local_cache';
  error?: string;
}> {
  const effectiveLimit = options.limit ?? 300;
  const client = getSupabaseClient();

  if (client) {
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    try {
      let query = client
        .from('mensajes_conversacion')
        .select(`
          id,
          lead_id,
          direccion,
          contenido_mensaje,
          timestamp,
          leads_activos:lead_id (
            id,
            nombre,
            telefono_o_id_messenger,
            canal_origen,
            clasificacion,
            tipo_propiedad_buscada,
            zona_interes,
            presupuesto_maximo
          )
        `)
        .order('timestamp', { ascending: false })
        .limit(effectiveLimit);

      if (options.leadId && options.leadId !== 'ALL') {
        query = query.eq('lead_id', options.leadId);
      }

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => reject(new Error('Supabase query timeout (5s)')), 5000);
      });

      const { data, error } = await Promise.race([query, timeoutPromise]);
      if (timeoutHandle) clearTimeout(timeoutHandle);

      if (!error && data && Array.isArray(data)) {
        const leadMap = buildLeadLookupMap();
        let enriched = data.map((d: any) => enrichActivityItem(d, 'supabase', leadMap));
        enriched = filterAndSearchActivityItems(enriched, options);

        // Keep local cache synced
        saveLocalActivityLog(
          data.map((d: any) => ({
            id: d.id,
            lead_id: d.lead_id,
            direccion: d.direccion,
            contenido_mensaje: d.contenido_mensaje,
            timestamp: d.timestamp,
          }))
        );

        return { items: enriched.slice(0, effectiveLimit), source: 'supabase' };
      }

      console.warn('Supabase query error or empty, using local cache fallback:', error?.message);
    } catch (e: any) {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      console.warn('Supabase fetch exception/timeout, using local cache fallback:', e?.message || e);
    }
  }

  // Fallback to single-parse local cache + bounded server API fallback
  const realConvs = getLocalWhatsAppConversations();
  const leadMap = buildLeadLookupMap(realConvs);
  let localRaw = getLocalActivityLog(realConvs);

  if (localRaw.length === 0 && typeof fetch !== 'undefined') {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const fetchTimeout = controller ? setTimeout(() => controller.abort(), 4000) : null;
    try {
      const serverUrl = `/api/supabase/activity-log?limit=${effectiveLimit}`;
      const res = await fetch(serverUrl, controller ? { signal: controller.signal } : undefined);
      if (res.ok) {
        const serverData = await res.json().catch(() => null);
        if (Array.isArray(serverData) && serverData.length > 0) {
          let serverEnriched = serverData.map((d: any) => enrichActivityItem(d, 'local_cache', leadMap));
          serverEnriched.sort((a, b) => safeTimeMs(b.timestamp) - safeTimeMs(a.timestamp));
          serverEnriched = filterAndSearchActivityItems(serverEnriched, options);
          return { items: serverEnriched.slice(0, effectiveLimit), source: 'local_cache' };
        }
      }
    } catch (_) {
      // Silenciar fallback de red si está offline
    } finally {
      if (fetchTimeout) clearTimeout(fetchTimeout);
    }
  }

  const hasFilters = Boolean(
    (options.leadId && options.leadId !== 'ALL') ||
      (options.category && options.category !== 'ALL') ||
      (options.direction && options.direction !== 'ALL') ||
      options.searchQuery?.trim()
  );

  // When unfiltered, slice the already desc-sorted raw rows BEFORE enrichment
  const candidates = hasFilters ? localRaw : localRaw.slice(0, effectiveLimit);
  let localEnriched = candidates.map((d) => enrichActivityItem(d, 'local_cache', leadMap));
  if (hasFilters) {
    localEnriched = filterAndSearchActivityItems(localEnriched, options).slice(0, effectiveLimit);
  }

  return { items: localEnriched, source: 'local_cache' };
}

/**
 * Creates a new activity record in Supabase 'mensajes_conversacion' table
 * and updates local cache + server memory.
 */
export async function addActivityLogEntry(entry: {
  leadId: string;
  direccion: MessageDirection;
  category: ActivityCategory;
  text: string;
  newClasificacion?: 'frio' | 'tibio' | 'caliente' | 'comprador' | 'inversionista';
}): Promise<SupabaseActivityItem> {
  let formattedContent = entry.text.trim();
  if (entry.category === 'note' && !formattedContent.startsWith('[NOTA]')) {
    formattedContent = `[NOTA INTERNA]: ${formattedContent}`;
  } else if (
    entry.category === 'status_update' &&
    !formattedContent.startsWith('[ESTADO]') &&
    !formattedContent.startsWith('[ACTUALIZACIÓN]')
  ) {
    formattedContent = `[ACTUALIZACIÓN DE ESTADO]: ${formattedContent}`;
  }

  const newId = `msg-${Date.now()}`;
  const nowIso = new Date().toISOString();

  const rawItem = {
    id: newId,
    lead_id: entry.leadId,
    direccion: entry.direccion,
    contenido_mensaje: formattedContent,
    timestamp: nowIso,
  };

  // 1. Update local cache (empty preloadedConvs avoids duplicating WA history in second localStorage key)
  const localList = getLocalActivityLog([]);
  saveLocalActivityLog([rawItem, ...localList]);

  // 2. Persist in server memory (best effort)
  if (typeof fetch !== 'undefined') {
    fetch('/api/supabase/activity-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rawItem),
    }).catch(() => {});
  }

  // 3. Insert to Supabase if configured
  const client = getSupabaseClient();
  let savedSource: 'supabase' | 'local_cache' = 'local_cache';

  if (client) {
    try {
      const { data, error } = await client
        .from('mensajes_conversacion')
        .insert({
          lead_id: entry.leadId,
          direccion: entry.direccion,
          contenido_mensaje: formattedContent,
          timestamp: nowIso,
        })
        .select()
        .single();

      if (!error && data) {
        rawItem.id = data.id || newId;
        savedSource = 'supabase';
      } else {
        console.warn('Supabase insert warning, saved locally:', error?.message);
      }

      if (entry.newClasificacion) {
        await client
          .from('leads_activos')
          .update({
            clasificacion: entry.newClasificacion,
            fecha_actualizacion: nowIso,
          })
          .eq('id', entry.leadId);
      }
    } catch (e) {
      console.warn('Supabase insert exception, saved to local cache:', e);
    }
  }

  const enriched = enrichActivityItem(rawItem, savedSource);

  // Notify listeners
  notifyActivityListeners();

  return enriched;
}

/**
 * Subscribes to activity log updates with optional real-time Supabase postgres_changes
 */
export function subscribeActivityLog(
  callback: (items: SupabaseActivityItem[]) => void,
  options: ActivityFilterOptions = {}
): () => void {
  activityListeners.push(callback);

  // Initial fetch unless caller already loaded data directly
  if (!options.skipInitialFetch) {
    fetchActivityLog(options).then((res) => {
      callback(res.items);
    });
  }

  // Real-time Supabase subscription if available
  const client = getSupabaseClient();
  let channel: any = null;

  if (client) {
    try {
      channel = client
        .channel('mensajes_conversacion_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'mensajes_conversacion',
          },
          () => {
            fetchActivityLog(options).then((res) => {
              callback(res.items);
            });
          }
        )
        .subscribe();
    } catch (e) {
      console.warn('Could not establish Supabase real-time channel:', e);
    }
  }

  return () => {
    activityListeners = activityListeners.filter((cb) => cb !== callback);
    if (channel && client) {
      client.removeChannel(channel);
    }
  };
}

function notifyActivityListeners() {
  fetchActivityLog({ limit: 300 }).then((res) => {
    activityListeners.forEach((cb) => cb(res.items));
  });
}
