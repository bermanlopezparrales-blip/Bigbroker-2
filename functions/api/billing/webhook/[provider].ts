import { Env, jsonResponse, supabaseRest, verifyHmacSha256Web } from "../_shared";

export const onRequestPost = async (context: { request: Request; env: Env; params: { provider?: string } }) => {
  const provider = String(context.params?.provider || "unknown").toLowerCase();
  const rawBody = await context.request.text();
  let payload: any = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    payload = {};
  }

  const secretMap: Record<string, string | undefined> = {
    onvo: context.env.ONVO_WEBHOOK_SECRET,
    tilopay: context.env.TILOPAY_WEBHOOK_SECRET,
    lemonsqueezy: context.env.LEMONSQUEEZY_WEBHOOK_SECRET,
    paddle: context.env.PADDLE_WEBHOOK_SECRET,
  };

  const sigHeader =
    context.request.headers.get("x-signature") ||
    context.request.headers.get("x-onvo-signature") ||
    context.request.headers.get("paddle-signature") ||
    context.request.headers.get("x-tilopay-signature");

  const verified = await verifyHmacSha256Web(rawBody, sigHeader, secretMap[provider]);
  const eventType = payload?.meta?.event_name || payload?.event_type || payload?.type || "unknown";
  const ownerEmail =
    payload?.data?.attributes?.user_email ||
    payload?.data?.customer?.email ||
    payload?.metadata?.ownerEmail ||
    payload?.email ||
    "";

  const isPaidEvent = /paid|succeeded|completed|order_created|subscription_payment_success|transaction\.completed/i.test(
    String(eventType)
  );
  const isFailedEvent = /failed|past_due|cancelled|expired|refunded/i.test(String(eventType));

  if (ownerEmail && (isPaidEvent || isFailedEvent)) {
    const emailClean = String(ownerEmail).trim().toLowerCase();
    const newStatus = isPaidEvent ? "active" : "past_due";
    const paidUntil = new Date();
    paidUntil.setMonth(paidUntil.getMonth() + (String(eventType).includes("annual") ? 12 : 1));

    await supabaseRest(context.env, "saas_tenants", "PATCH", {
      query: `owner_email=eq.${encodeURIComponent(emailClean)}`,
      body: {
        status: newStatus,
        ...(isPaidEvent ? { paid_until: paidUntil.toISOString() } : {}),
        updated_at: new Date().toISOString(),
      },
    });
  }

  await supabaseRest(context.env, "saas_payment_events", "POST", {
    body: {
      provider,
      event_type: String(eventType),
      verified,
      payload,
    },
  });

  return jsonResponse({ ok: true, provider, eventType, verified });
};
