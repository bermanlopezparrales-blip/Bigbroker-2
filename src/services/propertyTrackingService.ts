import {
  PropertyShareRecord,
  TrackingAnalyticsResponse,
  TrackingChannel,
  TrackingActionTaken,
} from '../types/propertyTracking';
import { Property } from '../types';

export interface RecordShareParams {
  channel: TrackingChannel;
  property: Property;
  clientId?: string;
  clientNombre?: string;
  clientTelefono?: string;
  clientEmail?: string;
  asesor?: string;
  advisorEmail?: string;
  trackingToken?: string;
}

export interface TelemetryHeartbeatParams {
  trackingToken?: string;
  propertyId?: string;
  propertyRef?: string;
  propertyTitle?: string;
  propertyPrice?: number;
  propertyImage?: string;
  clientId?: string;
  clientNombre?: string;
  clientTelefono?: string;
  clientEmail?: string;
  channel?: TrackingChannel;
  asesor?: string;
  durationSeconds: number;
  photosViewed?: number;
  interactedWithGallery?: boolean;
  downloadedPdf?: boolean;
  eventOnly?: boolean;
  sectionsViewed?: string[];
  clickedCtas?: string[];
  interactionEvent?: { type: string; label: string };
}

/**
 * Registra un envío de propiedad (WhatsApp o Email) en el servidor y obtiene el enlace con tracking
 */
export async function recordPropertyShare(
  params: RecordShareParams
): Promise<{ success: boolean; share?: PropertyShareRecord; trackingUrl?: string; trackingToken?: string }> {
  try {
    const res = await fetch('/api/tracking/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: params.channel,
        propertyId: params.property.id,
        propertyRef: params.property.ref,
        propertyTitle: params.property.title,
        propertyPrice: params.property.priceUsd || params.property.priceCrc,
        propertyImage: params.property.imageUrl || (params.property.galleryImages && params.property.galleryImages[0]),
        clientId: params.clientId,
        clientNombre: params.clientNombre,
        clientTelefono: params.clientTelefono,
        clientEmail: params.clientEmail,
        asesor: params.asesor,
        advisorEmail: params.advisorEmail,
        trackingToken: params.trackingToken,
      }),
    });
    if (!res.ok) {
      throw new Error(`Error en servidor: ${res.statusText}`);
    }
    const data = await res.json();
    if (data?.trackingToken && params.property?.ref) {
      try {
        sessionStorage.setItem(`bf_trk_${params.property.ref}`, data.trackingToken);
      } catch (_) {}
    }
    return data;
  } catch (err) {
    console.warn('[TrackingService] Fallback local al registrar share:', err);
    return { success: false };
  }
}

/**
 * Envía un latido de telemetría midiendo tiempo de lectura y fotos vistas.
 * Funciona de manera autónoma incluso si el enlace no traía token previo.
 */
export async function sendTelemetryHeartbeat(
  params: TelemetryHeartbeatParams
): Promise<{ success: boolean; interestScore?: number; status?: string; trackingToken?: string }> {
  try {
    // Si no trae token en URL, buscar en sessionStorage si ya se había asignado uno para esta propiedad
    let effectiveToken = params.trackingToken;
    if (!effectiveToken && params.propertyRef && typeof sessionStorage !== 'undefined') {
      try {
        effectiveToken = sessionStorage.getItem(`bf_trk_${params.propertyRef}`) || undefined;
      } catch (_) {}
    }

    const payload = {
      ...params,
      trackingToken: effectiveToken,
    };

    const bodyStr = JSON.stringify(payload);

    // Intentar sendBeacon si la página se está cerrando
    if (typeof navigator !== 'undefined' && navigator.sendBeacon && params.durationSeconds > 0) {
      const blob = new Blob([bodyStr], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/tracking/heartbeat', blob);
      if (sent) return { success: true };
    }

    const res = await fetch('/api/tracking/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyStr,
      keepalive: Boolean(params.eventOnly || params.durationSeconds > 0),
    });
    if (!res.ok) throw new Error('Error al enviar telemetría');
    const data = await res.json();

    // Guardar token asignado por el servidor para próximos latidos de la misma visita
    if (data?.trackingToken && params.propertyRef && typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(`bf_trk_${params.propertyRef}`, data.trackingToken);
      } catch (_) {}
    }

    return data;
  } catch (e) {
    // Falla silenciosa para no interrumpir navegación del usuario
    return { success: false };
  }
}

/**
 * Extrae token, contacto y canal desde la URL actual y almacenamiento local de sesión.
 */
export function extractTelemetryUrlContext(advisorName?: string): {
  trackingToken?: string;
  clientId?: string;
  clientTelefono?: string;
  clientNombre?: string;
  channel: TrackingChannel;
  asesor?: string;
} {
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const trackingToken = searchParams?.get('tid') || searchParams?.get('trk') || undefined;
  const clientId = searchParams?.get('cid') || undefined;
  const rawPhone = searchParams?.get('tel') || searchParams?.get('phone') || undefined;
  const rawName = searchParams?.get('cli') || searchParams?.get('name') || searchParams?.get('client') || undefined;

  let storedPhone: string | null = null;
  try {
    storedPhone =
      (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('bf_user_phone') : null) ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('bf_user_phone') : null);
  } catch (_) {}

  const rawDig = (rawPhone || storedPhone || '').replace(/\D/g, '');
  const clientTelefono = rawDig.length >= 8 ? rawDig : undefined;
  let clientNombre: string | undefined;
  if (rawName && !rawName.toLowerCase().includes('prospecto web')) {
    try {
      clientNombre = decodeURIComponent(rawName);
    } catch {
      clientNombre = rawName;
    }
  }

  const rawRefSrc = (searchParams?.get('ref_src') || searchParams?.get('src') || '').toLowerCase();
  const isWaRef = rawRefSrc === 'wa' || rawRefSrc === 'whatsapp';
  const hasWaToken = Boolean(trackingToken && trackingToken.startsWith('trk_wa')) || Boolean(clientTelefono);
  const isMlsViral = Boolean(trackingToken && trackingToken.startsWith('trk_mls'));

  let channel: TrackingChannel = 'WEB_ORGANICO';
  if (rawRefSrc === 'email') {
    channel = 'EMAIL';
  } else if (isWaRef || hasWaToken) {
    channel = 'WHATSAPP';
  } else if (isMlsViral) {
    channel = 'WHATSAPP_VIRAL';
  }

  return {
    trackingToken,
    clientId,
    clientTelefono,
    clientNombre,
    channel,
    asesor: advisorName,
  };
}

/**
 * Registra una interacción o clic en CTA sin incrementar el contador de aperturas.
 */
export function recordTelemetryInteraction(
  params: Omit<TelemetryHeartbeatParams, 'durationSeconds'> & {
    interactionEvent: { type: string; label: string };
  }
) {
  return sendTelemetryHeartbeat({
    ...params,
    durationSeconds: 0,
    eventOnly: true,
  });
}

/**
 * Obtiene todas las métricas, rankings, radar de prioridades y resúmenes automáticos
 */
export async function fetchTrackingAnalytics(
  advisor?: string,
  range?: string
): Promise<TrackingAnalyticsResponse> {
  const query = new URLSearchParams();
  if (advisor && advisor !== 'TODOS') query.append('asesor', advisor);
  if (range) query.append('range', range);

  const res = await fetch(`/api/tracking/analytics?${query.toString()}`);
  if (!res.ok) {
    throw new Error('Error al obtener analítica de tracción');
  }
  return await res.json();
}

/**
 * Actualiza el estado de una acción recomendada del radar
 */
export async function updateTrackingAction(params: {
  shareId: string;
  action: TrackingActionTaken;
  notes?: string;
  appointmentId?: string;
}): Promise<{ success: boolean }> {
  const res = await fetch('/api/tracking/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Error al actualizar acción');
  return await res.json();
}

/**
 * Dispara manualmente el resumen de leads calientes (8:00 AM o 3:00 PM) para prueba o despacho manual
 */
export async function triggerTrackingDigest(params: {
  hour: '8am' | '3pm' | 'manual';
  advisorEmail?: string;
  advisorPhone?: string;
}): Promise<{ success: boolean; message: string; hotLeadsFound: number }> {
  const res = await fetch('/api/tracking/trigger-digest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Error al disparar resumen');
  return await res.json();
}

/**
 * Identifica o vincula un prospecto captado por telemetría a un cliente del Directorio
 */
export async function identifyTrackingLead(params: {
  shareId: string;
  clientId?: string;
  clientNombre?: string;
  clientTelefono?: string;
  clientEmail?: string;
  categoria?: string;
  createInDirectory?: boolean;
  notas?: string;
}): Promise<{ success: boolean; share?: PropertyShareRecord; client?: any }> {
  const res = await fetch('/api/tracking/identify-lead', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Error al vincular lead');
  return await res.json();
}
