import { Env, jsonResponse, supabaseRest } from "../billing/_shared";

export const onRequestOptions = async () => jsonResponse({ ok: true });

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  try {
    const raw = await context.request.text();
    let payload: any = {};
    try {
      payload = JSON.parse(raw);
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON" }, 400);
    }

    const items = Array.isArray(payload?.events) ? payload.events : [payload];
    const validTypes = new Set(["page_view", "section_dwell", "click", "video_play", "plan_open", "session_end"]);

    const rows = items
      .filter((e: any) => e && validTypes.has(String(e.eventType)))
      .slice(0, 30)
      .map((e: any) => ({
        session_id: String(e.sessionId || "anon").slice(0, 64),
        visitor_id: String(e.visitorId || "anon").slice(0, 64),
        event_type: String(e.eventType),
        section_id: e.sectionId ? String(e.sectionId).slice(0, 48) : null,
        target_label: e.targetLabel ? String(e.targetLabel).slice(0, 120) : null,
        duration_sec: Math.min(3600, Math.max(0, Number(e.durationSec || 0))),
        scroll_pct: Math.min(100, Math.max(0, Math.round(Number(e.scrollPct || 0)))),
        utm_source: String(e.utmSource || "direct").slice(0, 64),
        utm_medium: String(e.utmMedium || "organic").slice(0, 64),
        utm_campaign: String(e.utmCampaign || "none").slice(0, 80),
        device_type: e.deviceType === "mobile" ? "mobile" : "desktop",
        referrer: e.referrer ? String(e.referrer).slice(0, 200) : null,
      }));

    if (rows.length > 0 && context.env.SUPABASE_URL && context.env.SUPABASE_SERVICE_ROLE_KEY) {
      await supabaseRest(context.env, "saas_analytics_events", "POST", { body: rows });
    }

    return jsonResponse({ ok: true, recorded: rows.length });
  } catch (err: any) {
    return jsonResponse({ ok: false, error: err?.message || "Track error" }, 500);
  }
};
