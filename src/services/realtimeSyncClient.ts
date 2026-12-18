/**
 * Cliente singleton de sincronización en tiempo real (SSE + eventos PWA de primer plano).
 * Conecta 1 solo EventSource('/api/realtime/events') y notifica al instante a
 * propertiesService y clientDirectory ante cualquier cambio desde PC, escritorio o teléfono.
 */

export type RealtimeTopic = 'properties' | 'clients' | 'settings' | 'wall';

type TopicListener = () => void;

const listeners: Record<RealtimeTopic, Set<TopicListener>> = {
  properties: new Set(),
  clients: new Set(),
  settings: new Set(),
  wall: new Set(),
};

let initialized = false;
let eventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectDelayMs = 1000;

function emitTopic(topic: RealtimeTopic) {
  listeners[topic].forEach((cb) => {
    try {
      cb();
    } catch (_) {}
  });
}

function emitAllTopics() {
  emitTopic('properties');
  emitTopic('clients');
}

function connectEventSource() {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
  if (eventSource) {
    try {
      eventSource.close();
    } catch (_) {}
    eventSource = null;
  }

  try {
    const es = new EventSource('/api/realtime/events');
    eventSource = es;

    es.addEventListener('connected', () => {
      reconnectDelayMs = 1000;
    });

    es.addEventListener('properties', () => {
      emitTopic('properties');
    });

    es.addEventListener('clients', () => {
      emitTopic('clients');
    });

    es.addEventListener('settings', () => {
      emitTopic('settings');
    });

    es.addEventListener('wall', () => {
      emitTopic('wall');
    });

    es.onerror = () => {
      try {
        es.close();
      } catch (_) {}
      eventSource = null;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        reconnectDelayMs = Math.min(reconnectDelayMs * 1.5, 10000);
        connectEventSource();
      }, reconnectDelayMs);
    };
  } catch (_) {}
}

function ensureRealtimeInitialized() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  connectEventSource();

  // Crítico para PWAs instaladas en teléfono/escritorio: al volver de segundo plano,
  // refrescar inmediatamente y asegurar conexión SSE activa
  const handleResume = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    emitAllTopics();
    if (!eventSource || eventSource.readyState === EventSource.CLOSED) {
      connectEventSource();
    }
  };

  window.addEventListener('focus', handleResume);
  window.addEventListener('online', handleResume);
  window.addEventListener('pageshow', handleResume);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleResume);
  }
}

export function subscribeRealtimeTopic(topic: RealtimeTopic, callback: TopicListener): () => void {
  ensureRealtimeInitialized();
  listeners[topic].add(callback);
  return () => {
    listeners[topic].delete(callback);
  };
}
