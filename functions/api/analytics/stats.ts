import { Env, jsonResponse, supabaseRest } from "../billing/_shared";

export const onRequestOptions = async () => jsonResponse({ ok: true });

function getWeekKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Desconocida";
  // Monday-based week start (YYYY-MM-DD)
  const day = d.getUTCDay();
  const diff = (day === 0 ? -6 : 1) - day;
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff));
  return monday.toISOString().slice(0, 10);
}

export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const expectedKey = context.env.SAAS_ADMIN_SECRET || "BIGBROKER2026";
  const url = new URL(context.request.url);
  const provided =
    context.request.headers.get("x-saas-admin-secret") ||
    url.searchParams.get("key") ||
    "";

  if (provided !== expectedKey) {
    return jsonResponse({ ok: false, error: "Clave de acceso incorrecta." }, 403);
  }

  const supabaseConnected = Boolean(context.env.SUPABASE_URL && context.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!supabaseConnected) {
    return jsonResponse({
      ok: true,
      source: "local_only",
      supabaseConnected: false,
      summary: null,
    });
  }

  const since = new Date(Date.now() - 56 * 86400 * 1000).toISOString(); // last 8 weeks
  const [eventsResp, leadsResp] = await Promise.all([
    supabaseRest(context.env, "saas_analytics_events", "GET", {
      query: `select=session_id,visitor_id,event_type,section_id,target_label,duration_sec,scroll_pct,utm_source,utm_campaign,device_type,created_at&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=5000`,
    }),
    supabaseRest(context.env, "saas_marketing_leads", "GET", {
      query: `select=id,utm_source,utm_campaign,created_at&created_at=gte.${encodeURIComponent(since)}&limit=1000`,
    }),
  ]);

  const events: any[] = eventsResp.ok && Array.isArray(eventsResp.data) ? eventsResp.data : [];
  const leads: any[] = leadsResp.ok && Array.isArray(leadsResp.data) ? leadsResp.data : [];

  const weeklyMap: Record<string, { visitors: Set<string>; sessions: Set<string>; clicks: number }> = {};
  const sectionDwell: Record<string, { totalSec: number; count: number }> = {};
  const clickRank: Record<string, number> = {};
  const campaignMap: Record<string, { visits: Set<string>; clicks: number; leads: number }> = {};
  const sessionDurations: Record<string, number> = {};
  const sessionMaxScroll: Record<string, number> = {};
  let mobileSessions = new Set<string>();
  let desktopSessions = new Set<string>();

  for (const ev of events) {
    const wk = getWeekKey(ev.created_at);
    if (!weeklyMap[wk]) weeklyMap[wk] = { visitors: new Set(), sessions: new Set(), clicks: 0 };
    weeklyMap[wk].visitors.add(ev.visitor_id);
    weeklyMap[wk].sessions.add(ev.session_id);

    if (ev.device_type === "mobile") mobileSessions.add(ev.session_id);
    else desktopSessions.add(ev.session_id);

    const campKey = `${ev.utm_source || "direct"} / ${ev.utm_campaign || "none"}`;
    if (!campaignMap[campKey]) campaignMap[campKey] = { visits: new Set(), clicks: 0, leads: 0 };
    campaignMap[campKey].visits.add(ev.session_id);

    if (ev.scroll_pct > (sessionMaxScroll[ev.session_id] || 0)) {
      sessionMaxScroll[ev.session_id] = Number(ev.scroll_pct || 0);
    }

    if (ev.event_type === "session_end" && Number(ev.duration_sec) > 0) {
      sessionDurations[ev.session_id] = Math.max(sessionDurations[ev.session_id] || 0, Number(ev.duration_sec));
    }

    if (ev.event_type === "section_dwell" && ev.section_id && Number(ev.duration_sec) > 0) {
      if (!sectionDwell[ev.section_id]) sectionDwell[ev.section_id] = { totalSec: 0, count: 0 };
      sectionDwell[ev.section_id].totalSec += Number(ev.duration_sec);
      sectionDwell[ev.section_id].count += 1;
    }

    if (ev.event_type === "click" || ev.event_type === "video_play" || ev.event_type === "plan_open") {
      weeklyMap[wk].clicks += 1;
      campaignMap[campKey].clicks += 1;
      const label = ev.target_label || ev.section_id || ev.event_type;
      clickRank[label] = (clickRank[label] || 0) + 1;
    }
  }

  for (const ld of leads) {
    const campKey = `${ld.utm_source || "direct"} / ${ld.utm_campaign || "none"}`;
    if (!campaignMap[campKey]) campaignMap[campKey] = { visits: new Set(), clicks: 0, leads: 0 };
    campaignMap[campKey].leads += 1;
  }

  const weekly = Object.entries(weeklyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, d]) => ({
      weekStart,
      visitors: d.visitors.size,
      sessions: d.sessions.size,
      clicks: d.clicks,
    }));

  const sections = Object.entries(sectionDwell)
    .map(([section, d]) => ({
      section,
      avgSeconds: Math.round(d.totalSec / Math.max(1, d.count)),
      views: d.count,
    }))
    .sort((a, b) => b.avgSeconds - a.avgSeconds);

  const topClicks = Object.entries(clickRank)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const campaigns = Object.entries(campaignMap)
    .map(([campaign, d]) => ({
      campaign,
      visits: d.visits.size,
      clicks: d.clicks,
      leads: d.leads,
    }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 12);

  const durVals = Object.values(sessionDurations);
  const scrollVals = Object.values(sessionMaxScroll);
  const avgDurationSec = durVals.length ? Math.round(durVals.reduce((a, b) => a + b, 0) / durVals.length) : 0;
  const avgScrollPct = scrollVals.length ? Math.round(scrollVals.reduce((a, b) => a + b, 0) / scrollVals.length) : 0;

  return jsonResponse({
    ok: true,
    source: "supabase_cloud",
    supabaseConnected: true,
    summary: {
      totalVisitors8w: new Set(events.map((e) => e.visitor_id)).size,
      totalSessions8w: new Set(events.map((e) => e.session_id)).size,
      currentWeekVisitors: weekly.length ? weekly[weekly.length - 1].visitors : 0,
      avgDurationSec,
      avgScrollPct,
      totalClicks: Object.values(clickRank).reduce((a, b) => a + b, 0),
      totalLeads: leads.length,
      mobilePct:
        mobileSessions.size + desktopSessions.size > 0
          ? Math.round((mobileSessions.size / (mobileSessions.size + desktopSessions.size)) * 100)
          : 0,
      weekly,
      sections,
      topClicks,
      campaigns,
    },
  });
};
