import { Env, jsonResponse, supabaseRest } from "./_shared";

export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const url = new URL(context.request.url);
  const email = String(url.searchParams.get("email") || "").trim().toLowerCase();
  if (!email) return jsonResponse({ ok: false, error: "Parámetro email requerido." }, 400);

  const resp = await supabaseRest(context.env, "saas_tenants", "GET", {
    query: `select=*&owner_email=eq.${encodeURIComponent(email)}&limit=1`,
  });
  const tenant = resp.ok && Array.isArray(resp.data) ? resp.data[0] || null : null;
  return jsonResponse({ ok: true, tenant });
};
