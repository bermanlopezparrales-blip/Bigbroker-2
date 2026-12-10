import { Env, jsonResponse, supabaseRest } from "./_shared";

export const onRequestOptions = async () => jsonResponse({ ok: true });

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const adminSecret = context.env.SAAS_ADMIN_SECRET;
  const body: any = await context.request.json().catch(() => ({}));
  const provided = context.request.headers.get("x-saas-admin-secret") || body?.adminSecret;

  if (!adminSecret || provided !== adminSecret) {
    return jsonResponse({ ok: false, error: "No autorizado." }, 403);
  }

  const { ownerEmail, months = 12 } = body;
  if (!ownerEmail) return jsonResponse({ ok: false, error: "Falta ownerEmail." }, 400);

  const emailClean = String(ownerEmail).trim().toLowerCase();
  const paidUntil = new Date();
  paidUntil.setMonth(paidUntil.getMonth() + Number(months || 12));

  await supabaseRest(context.env, "saas_tenants", "PATCH", {
    query: `owner_email=eq.${encodeURIComponent(emailClean)}`,
    body: {
      status: "active",
      paid_until: paidUntil.toISOString(),
      updated_at: new Date().toISOString(),
    },
  });

  return jsonResponse({
    ok: true,
    ownerEmail: emailClean,
    status: "active",
    paidUntil: paidUntil.toISOString(),
  });
};
