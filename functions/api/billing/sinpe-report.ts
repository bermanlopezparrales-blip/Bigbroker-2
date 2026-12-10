import { Env, jsonResponse, supabaseRest } from "./_shared";

export const onRequestOptions = async () => jsonResponse({ ok: true });

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  try {
    const body: any = await context.request.json().catch(() => ({}));
    const { ownerEmail, agencyName, planId, billingCycle, amountPaid, currency = "CRC", referenceNumber, senderPhone } = body;

    if (!ownerEmail || !referenceNumber) {
      return jsonResponse({ ok: false, error: "Indica tu correo y el número de comprobante SINPE." }, 400);
    }

    const reportId = crypto.randomUUID();
    await supabaseRest(context.env, "saas_sinpe_reports", "POST", {
      body: {
        owner_email: String(ownerEmail).trim().toLowerCase(),
        agency_name: agencyName || "Agencia",
        plan_id: planId || "master",
        billing_cycle: billingCycle || "annual",
        amount_paid: Number(amountPaid || 0),
        currency,
        reference_number: String(referenceNumber).trim(),
        sender_phone: senderPhone || "",
        status: "pending_review",
      },
    });

    return jsonResponse({
      ok: true,
      reportId,
      message: "Comprobante SINPE registrado. Tu cuenta BigBroker 2 será activada tras la verificación.",
    });
  } catch (err: any) {
    return jsonResponse({ ok: false, error: err?.message || "Error al registrar comprobante." }, 500);
  }
};
