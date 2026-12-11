export type AnalyticsEventType =
  | 'page_view'
  | 'section_dwell'
  | 'click'
  | 'video_play'
  | 'plan_open'
  | 'session_end';

export interface AnalyticsEventPayload {
  sessionId: string;
  visitorId: string;
  eventType: AnalyticsEventType;
  sectionId?: string;
  targetLabel?: string;
  durationSec?: number;
  scrollPct?: number;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  deviceType: 'mobile' | 'desktop';
  referrer: string;
  createdAt?: string;
}

const VISITOR_KEY = 'bb2_visitor_id_v1';
const SESSION_KEY = 'bb2_session_id_v1';
const LOCAL_EVENTS_KEY = 'bb2_local_analytics_events_v1';

function randomId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function getVisitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = randomId('v');
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return randomId('v');
  }
}

function getSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = randomId('s');
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return randomId('s');
  }
}

function getUtmContext() {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
  return {
    utmSource: params.get('utm_source') || 'direct',
    utmMedium: params.get('utm_medium') || 'organic',
    utmCampaign: params.get('utm_campaign') || 'none',
    deviceType: (isMobile ? 'mobile' : 'desktop') as 'mobile' | 'desktop',
    referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
  };
}

function saveLocalEvents(events: AnalyticsEventPayload[]) {
  try {
    const prevRaw = localStorage.getItem(LOCAL_EVENTS_KEY);
    const prev: AnalyticsEventPayload[] = prevRaw ? JSON.parse(prevRaw) : [];
    const stamped = events.map((e) => ({ ...e, createdAt: e.createdAt || new Date().toISOString() }));
    const merged = [...prev, ...stamped].slice(-1200);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage quota errors
  }
}

function sendEvents(events: AnalyticsEventPayload[], useBeacon = false) {
  if (!events.length || typeof window === 'undefined') return;
  saveLocalEvents(events);

  const body = JSON.stringify({ events });
  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([body], { type: 'application/json' });
    navigator.sendBeacon('/api/analytics/track', blob);
    return;
  }

  fetch('/api/analytics/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}

export function initMicrosoftClarity() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const clarityId = (import.meta as any).env?.VITE_CLARITY_ID;
  if (!clarityId || (window as any).__bb2ClarityLoaded) return;
  (window as any).__bb2ClarityLoaded = true;
  (function (c: any, l: Document, a: string, r: string, i: string) {
    c[a] =
      c[a] ||
      function () {
        (c[a].q = c[a].q || []).push(arguments);
      };
    const t = l.createElement(r) as HTMLScriptElement;
    t.async = true;
    t.src = 'https://www.clarity.ms/tag/' + i;
    const y = l.getElementsByTagName(r)[0];
    y?.parentNode?.insertBefore(t, y);
  })(window, document, 'clarity', 'script', clarityId);
}

export function trackSaasEvent(
  eventType: AnalyticsEventType,
  sectionId: string,
  targetLabel?: string,
  extra: { durationSec?: number; scrollPct?: number } = {}
) {
  const ctx = getUtmContext();
  sendEvents([
    {
      sessionId: getSessionId(),
      visitorId: getVisitorId(),
      eventType,
      sectionId,
      targetLabel,
      durationSec: extra.durationSec || 0,
      scrollPct: extra.scrollPct || 0,
      ...ctx,
    },
  ]);
}

export function startSaasPageTracking(sectionIds: string[] = ['hero', 'videos', 'embudo', 'planes', 'faq']) {
  if (typeof window === 'undefined') return () => {};
  initMicrosoftClarity();

  const sessionStart = Date.now();
  let maxScrollPct = 0;
  const sectionEnteredAt: Record<string, number> = {};
  const sectionTotalMs: Record<string, number> = {};
  let flushed = false;

  // Initial page view
  trackSaasEvent('page_view', 'hero', window.location.pathname || '/');

  const onScroll = () => {
    const doc = document.documentElement;
    const totalScrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.round((window.scrollY / totalScrollable) * 100));
    if (pct > maxScrollPct) maxScrollPct = pct;
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  const observer = new IntersectionObserver(
    (entries) => {
      const now = Date.now();
      for (const entry of entries) {
        const id = entry.target.id;
        if (!id) continue;
        if (entry.isIntersecting) {
          if (!sectionEnteredAt[id]) sectionEnteredAt[id] = now;
        } else if (sectionEnteredAt[id]) {
          sectionTotalMs[id] = (sectionTotalMs[id] || 0) + (now - sectionEnteredAt[id]);
          delete sectionEnteredAt[id];
        }
      }
    },
    { threshold: 0.35 }
  );

  for (const id of sectionIds) {
    const el = document.getElementById(id);
    if (el) observer.observe(el);
  }

  const flushSession = () => {
    if (flushed) return;
    flushed = true;
    const now = Date.now();
    const ctx = getUtmContext();
    const sid = getSessionId();
    const vid = getVisitorId();
    const batch: AnalyticsEventPayload[] = [];

    // Close active visible sections
    for (const [id, started] of Object.entries(sectionEnteredAt)) {
      sectionTotalMs[id] = (sectionTotalMs[id] || 0) + (now - started);
      delete sectionEnteredAt[id];
    }

    for (const [id, ms] of Object.entries(sectionTotalMs)) {
      const sec = Math.round(ms / 1000);
      if (sec >= 1) {
        batch.push({
          sessionId: sid,
          visitorId: vid,
          eventType: 'section_dwell',
          sectionId: id,
          durationSec: sec,
          scrollPct: maxScrollPct,
          ...ctx,
        });
      }
    }

    const totalSec = Math.max(1, Math.round((now - sessionStart) / 1000));
    batch.push({
      sessionId: sid,
      visitorId: vid,
      eventType: 'session_end',
      sectionId: 'page',
      durationSec: totalSec,
      scrollPct: maxScrollPct,
      ...ctx,
    });

    sendEvents(batch, true);
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') flushSession();
  };

  window.addEventListener('pagehide', flushSession);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    flushSession();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pagehide', flushSession);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    observer.disconnect();
  };
}

export function getLocalAnalyticsSummary() {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    const events: AnalyticsEventPayload[] = raw ? JSON.parse(raw) : [];
    const weeklyMap: Record<string, { visitors: Set<string>; sessions: Set<string>; clicks: number }> = {};
    const sectionDwell: Record<string, { totalSec: number; count: number }> = {};
    const clickRank: Record<string, number> = {};
    const campaignMap: Record<string, { visits: Set<string>; clicks: number; leads: number }> = {};
    const sessionDurations: Record<string, number> = {};
    const sessionMaxScroll: Record<string, number> = {};
    const mobileSessions = new Set<string>();
    const desktopSessions = new Set<string>();

    const weekKey = (iso?: string) => {
      const d = new Date(iso || Date.now());
      const day = d.getUTCDay();
      const diff = (day === 0 ? -6 : 1) - day;
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff)).toISOString().slice(0, 10);
    };

    for (const ev of events) {
      const wk = weekKey(ev.createdAt);
      if (!weeklyMap[wk]) weeklyMap[wk] = { visitors: new Set(), sessions: new Set(), clicks: 0 };
      weeklyMap[wk].visitors.add(ev.visitorId);
      weeklyMap[wk].sessions.add(ev.sessionId);

      if (ev.deviceType === 'mobile') mobileSessions.add(ev.sessionId);
      else desktopSessions.add(ev.sessionId);

      const ck = `${ev.utmSource || 'direct'} / ${ev.utmCampaign || 'none'}`;
      if (!campaignMap[ck]) campaignMap[ck] = { visits: new Set(), clicks: 0, leads: 0 };
      campaignMap[ck].visits.add(ev.sessionId);

      if ((ev.scrollPct || 0) > (sessionMaxScroll[ev.sessionId] || 0)) {
        sessionMaxScroll[ev.sessionId] = ev.scrollPct || 0;
      }
      if (ev.eventType === 'session_end' && (ev.durationSec || 0) > 0) {
        sessionDurations[ev.sessionId] = Math.max(sessionDurations[ev.sessionId] || 0, ev.durationSec || 0);
      }
      if (ev.eventType === 'section_dwell' && ev.sectionId && (ev.durationSec || 0) > 0) {
        if (!sectionDwell[ev.sectionId]) sectionDwell[ev.sectionId] = { totalSec: 0, count: 0 };
        sectionDwell[ev.sectionId].totalSec += ev.durationSec || 0;
        sectionDwell[ev.sectionId].count += 1;
      }
      if (ev.eventType === 'click' || ev.eventType === 'video_play' || ev.eventType === 'plan_open') {
        weeklyMap[wk].clicks += 1;
        campaignMap[ck].clicks += 1;
        const lbl = ev.targetLabel || ev.sectionId || ev.eventType;
        clickRank[lbl] = (clickRank[lbl] || 0) + 1;
      }
    }

    const weekly = Object.entries(weeklyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([weekStart, d]) => ({ weekStart, visitors: d.visitors.size, sessions: d.sessions.size, clicks: d.clicks }));

    const sections = Object.entries(sectionDwell)
      .map(([section, d]) => ({ section, avgSeconds: Math.round(d.totalSec / Math.max(1, d.count)), views: d.count }))
      .sort((a, b) => b.avgSeconds - a.avgSeconds);

    const topClicks = Object.entries(clickRank)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    const campaigns = Object.entries(campaignMap)
      .map(([campaign, d]) => ({ campaign, visits: d.visits.size, clicks: d.clicks, leads: d.leads }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 12);

    const durs = Object.values(sessionDurations);
    const scrolls = Object.values(sessionMaxScroll);

    return {
      totalVisitors8w: new Set(events.map((e) => e.visitorId)).size,
      totalSessions8w: new Set(events.map((e) => e.sessionId)).size,
      currentWeekVisitors: weekly.length ? weekly[weekly.length - 1].visitors : 0,
      avgDurationSec: durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0,
      avgScrollPct: scrolls.length ? Math.round(scrolls.reduce((a, b) => a + b, 0) / scrolls.length) : 0,
      totalClicks: Object.values(clickRank).reduce((a, b) => a + b, 0),
      totalLeads: 0,
      mobilePct:
        mobileSessions.size + desktopSessions.size > 0
          ? Math.round((mobileSessions.size / (mobileSessions.size + desktopSessions.size)) * 100)
          : 0,
      weekly,
      sections,
      topClicks,
      campaigns,
    };
  } catch {
    return null;
  }
}
