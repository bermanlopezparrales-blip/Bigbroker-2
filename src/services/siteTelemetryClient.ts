// Cliente ligero de telemetría para Geo (País/Ciudad), Áreas de Página, Mapa de Calor y Blog

export type TelemetrySectionId =
  | 'hero_principal'
  | 'filtros'
  | 'catalogo'
  | 'vender_inmueble'
  | 'calculadora'
  | 'testimonios'
  | 'blog_guias'
  | 'equipo'
  | 'aliados'
  | 'footer'
  | 'whatsapp_contacto';

export type BlogClickType = 'whatsapp' | 'property' | 'share' | 'cta' | 'related_post' | 'other';

const VISITOR_KEY = 'bm_visitor_id';
const SESSION_KEY = 'bm_session_id';

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = 'v_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return 'v_anon';
  }
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = 's_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 's_anon';
  }
}

function detectDevice(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

let pendingQueue: any[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function dispatchPayload(events: any[], useBeacon = false) {
  if (typeof window === 'undefined' || events.length === 0) return;
  const body = JSON.stringify({
    visitorId: getOrCreateVisitorId(),
    sessionId: getOrCreateSessionId(),
    device: detectDevice(),
    timezone: getBrowserTimezone(),
    events,
  });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/analytics/collect', blob);
      return;
    } catch {
      // Fallback a fetch
    }
  }

  fetch('/api/analytics/collect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}

export function enqueueTelemetryEvent(ev: Record<string, any>, immediate = false) {
  if (typeof window === 'undefined') return;
  pendingQueue.push(ev);
  if (immediate || pendingQueue.length >= 12) {
    flushTelemetryQueue(false);
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushTelemetryQueue(false);
    }, 3500);
  }
}

export function flushTelemetryQueue(useBeacon = false) {
  if (pendingQueue.length === 0) return;
  const batch = pendingQueue.splice(0, pendingQueue.length);
  dispatchPayload(batch, useBeacon);
}

const SECTION_DOM_SELECTORS: Array<{ id: TelemetrySectionId; selector: string }> = [
  { id: 'hero_principal', selector: '#inicio' },
  { id: 'filtros', selector: '#filtros' },
  { id: 'catalogo', selector: '#catalogo' },
  { id: 'vender_inmueble', selector: '#vender-propiedad' },
  { id: 'calculadora', selector: '#calculadora' },
  { id: 'testimonios', selector: '#testimonios' },
  { id: 'blog_guias', selector: '#blog-guias' },
  { id: 'equipo', selector: '#equipo' },
  { id: 'aliados', selector: '#aliados' },
  { id: 'footer', selector: 'footer' },
];

function isInsideCrmView(): boolean {
  if (typeof window === 'undefined') return true;
  // Evitar contaminar telemetría pública con clics internos del CRM
  return Boolean(document.getElementById('crm-top-header') || document.querySelector('[data-crm-shell="true"]'));
}

function resolveSectionFromElement(target: HTMLElement | null): { areaId: TelemetrySectionId; containerEl: HTMLElement | null } {
  if (!target) return { areaId: 'hero_principal', containerEl: null };

  // Detectar botones de WhatsApp primero
  const waBtn = target.closest('a[href*="wa.me"], button[id*="whatsapp"], button[id*="wa-"]') as HTMLElement | null;
  if (waBtn) {
    return { areaId: 'whatsapp_contacto', containerEl: waBtn.closest('section, header, footer') as HTMLElement | null };
  }

  for (const item of SECTION_DOM_SELECTORS) {
    const found = target.closest(item.selector) as HTMLElement | null;
    if (found) {
      return { areaId: item.id, containerEl: found };
    }
  }
  return { areaId: 'hero_principal', containerEl: null };
}

function detectVisibleSection(): TelemetrySectionId {
  if (typeof window === 'undefined') return 'hero_principal';
  const viewportMid = window.scrollY + window.innerHeight * 0.42;
  let matched: TelemetrySectionId = 'hero_principal';
  for (const item of SECTION_DOM_SELECTORS) {
    const el = document.querySelector(item.selector) as HTMLElement | null;
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    if (viewportMid >= top) {
      matched = item.id;
    }
  }
  return matched;
}

let telemetryInitialized = false;

export function startPublicSiteTelemetry(): () => void {
  if (typeof window === 'undefined' || telemetryInitialized) return () => {};
  telemetryInitialized = true;

  // 1. Registrar visita de sesión una sola vez por pestaña
  const visitSentKey = 'bm_server_visit_sent_v1';
  if (!sessionStorage.getItem(visitSentKey)) {
    sessionStorage.setItem(visitSentKey, '1');
    enqueueTelemetryEvent(
      {
        type: 'visit',
        path: window.location.pathname,
        referrer: document.referrer || '',
      },
      true
    );
  }

  // 2. Rastreo de tiempo activo por sección (cada 10s visibles)
  let currentSection: TelemetrySectionId = detectVisibleSection();
  let accumulatedSec = 0;
  let maxScrollPct = 0;
  let lastReportedScroll = 0;

  const updateScroll = () => {
    if (isInsideCrmView()) return;
    currentSection = detectVisibleSection();
    const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100)));
    if (pct > maxScrollPct) maxScrollPct = pct;
  };

  const timer = setInterval(() => {
    if (document.visibilityState !== 'visible' || isInsideCrmView()) return;
    // Si estamos leyendo un artículo de blog, el tracker del blog lleva el tiempo propio
    if (window.location.pathname.startsWith('/blog/')) return;

    currentSection = detectVisibleSection();
    accumulatedSec += 2;
    if (accumulatedSec >= 8) {
      enqueueTelemetryEvent({
        type: 'section_time',
        areaId: currentSection,
        seconds: accumulatedSec,
      });
      accumulatedSec = 0;
    }

    if (maxScrollPct >= lastReportedScroll + 15) {
      lastReportedScroll = maxScrollPct;
      enqueueTelemetryEvent({
        type: 'scroll_depth',
        maxScrollPct,
      });
    }
  }, 2000);

  // 3. Captura de mapa de calor de clics en el portal público
  const handleClick = (e: MouseEvent) => {
    if (isInsideCrmView()) return;
    if (window.location.pathname.startsWith('/blog/')) return;
    const target = e.target as HTMLElement | null;
    const { areaId, containerEl } = resolveSectionFromElement(target);

    let xPct = (e.clientX / Math.max(1, window.innerWidth)) * 100;
    let yPct = 50;
    if (containerEl) {
      const rect = containerEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        xPct = ((e.clientX - rect.left) / rect.width) * 100;
        yPct = ((e.clientY - rect.top) / rect.height) * 100;
      }
    }
    const totalHeight = Math.max(1, document.documentElement.scrollHeight);
    const pageYPct = ((e.pageY || e.clientY + window.scrollY) / totalHeight) * 100;

    const interactive = target?.closest('button, a, [role="button"]') as HTMLElement | null;
    const label = (interactive?.innerText || interactive?.getAttribute('aria-label') || '').trim().slice(0, 50);

    enqueueTelemetryEvent({
      type: 'click',
      areaId,
      xPct: Math.min(100, Math.max(0, Math.round(xPct * 10) / 10)),
      yPct: Math.min(100, Math.max(0, Math.round(yPct * 10) / 10)),
      pageYPct: Math.min(100, Math.max(0, Math.round(pageYPct * 10) / 10)),
      label,
    });
  };

  const handlePageHide = () => {
    if (accumulatedSec >= 2 && !isInsideCrmView()) {
      enqueueTelemetryEvent({
        type: 'section_time',
        areaId: currentSection,
        seconds: accumulatedSec,
      });
      accumulatedSec = 0;
    }
    if (maxScrollPct > lastReportedScroll && !isInsideCrmView()) {
      lastReportedScroll = maxScrollPct;
      enqueueTelemetryEvent({
        type: 'scroll_depth',
        maxScrollPct,
      });
    }
    flushTelemetryQueue(true);
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      handlePageHide();
    }
  };

  window.addEventListener('scroll', updateScroll, { passive: true });
  document.addEventListener('click', handleClick, { passive: true });
  window.addEventListener('pagehide', handlePageHide);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    telemetryInitialized = false;
    clearInterval(timer);
    window.removeEventListener('scroll', updateScroll);
    document.removeEventListener('click', handleClick);
    window.removeEventListener('pagehide', handlePageHide);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}

// Helper para rastreo granular por artículo de Blog
export function sendBlogTelemetry(params: {
  postId: string;
  slug: string;
  title?: string;
  isNewView?: boolean;
  readingSecondsDelta?: number;
  maxScrollPct?: number;
  clicksDelta?: number;
  clickType?: BlogClickType;
  immediate?: boolean;
  useBeacon?: boolean;
}) {
  const ev = {
    type: 'blog_telemetry',
    postId: params.postId,
    slug: params.slug,
    title: params.title,
    isNewView: Boolean(params.isNewView),
    readingSecondsDelta: params.readingSecondsDelta || 0,
    maxScrollPct: params.maxScrollPct || 0,
    clicksDelta: params.clicksDelta || 0,
    clickType: params.clickType,
  };
  if (params.useBeacon) {
    dispatchPayload([ev], true);
  } else {
    enqueueTelemetryEvent(ev, Boolean(params.immediate));
  }
}

export async function fetchSiteAnalyticsInsights(): Promise<any | null> {
  try {
    const res = await fetch('/api/analytics/insights', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.success ? data : null;
  } catch {
    return null;
  }
}
