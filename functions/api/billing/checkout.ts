import {
  BillingRegion,
  Env,
  PaymentMode,
  PaymentProvider,
  SAAS_PLANS,
  jsonResponse,
  slugifyAgency,
  supabaseRest,
} from "./_shared";

export const onRequestOptions = async () => jsonResponse({ ok: true });

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  try {
    const { request, env } = context;
    const body: any = await request.json().catch(() => ({}));
    const {
      agencyName,
      ownerName,
      ownerEmail,
      ownerPhone,
      countryCode = "CR",
      region = "CR",
      planId = "master",
      paymentMode = "full_100",
      billingCycle = "annual",
      provider = "sinpe",
      installmentsCount = 1,
    } = body;

    if (!agencyName || !ownerEmail || !ownerName) {
      return jsonResponse({ ok: false, error: "Completa nombre de agencia, titular y correo electrónico." }, 400);
    }

    const plan = SAAS_PLANS.find((p) => p.id === planId);
    if (!plan) return jsonResponse({ ok: false, error: "Plan inválido." }, 400);

    const normalizedRegion: BillingRegion = region === "INTL" ? "INTL" : "CR";
    const normalizedMode: PaymentMode =
      paymentMode === "installments_bank" || paymentMode === "recurring_monthly" ? paymentMode : "full_100";
    const normalizedProvider: PaymentProvider = provider;
    const usdToCrc = Number(env.USD_TO_CRC_RATE || 510);

    let netTargetUsd = plan.annualFullCashUsd;
    let chargedUsd = plan.annualFullCashUsd;
    let feePct = 0;

    if (normalizedRegion === "CR") {
      if (normalizedMode === "full_100") {
        if (normalizedProvider === "sinpe") {
          netTargetUsd = plan.annualFullCashUsd;
          chargedUsd = plan.annualFullCashUsd;
          feePct = 0;
        } else {
          netTargetUsd = plan.annualFullCashUsd;
          chargedUsd = plan.annualFullCardUsd;
          feePct = 4.2;
        }
      } else if (normalizedMode === "installments_bank") {
        netTargetUsd = plan.annualFullCashUsd;
        chargedUsd = plan.annualInstallmentsUsd;
        feePct = 8.5;
      } else {
        netTargetUsd = plan.monthlyNetUsd;
        chargedUsd = Math.ceil(plan.monthlyNetUsd * 1.045);
        feePct = 4.5;
      }
    } else {
      if (normalizedMode === "recurring_monthly") {
        netTargetUsd = plan.monthlyNetUsd;
        chargedUsd = plan.monthlyIntlCardUsd;
        feePct = 5.5;
      } else {
        netTargetUsd = plan.annualFullCashUsd;
        chargedUsd = plan.annualIntlCardUsd;
        feePct = 5.5;
      }
    }

    const orderRef = `BB2-${plan.id.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
    const slug = slugifyAgency(agencyName);
    const emailClean = String(ownerEmail).trim().toLowerCase();
    let tenantId: string = crypto.randomUUID();

    // Persistir en Supabase si está configurado
    if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
      const existing = await supabaseRest(env, "saas_tenants", "GET", {
        query: `select=id&owner_email=eq.${encodeURIComponent(emailClean)}&limit=1`,
      });
      if (existing.ok && Array.isArray(existing.data) && existing.data[0]?.id) {
        tenantId = existing.data[0].id;
        await supabaseRest(env, "saas_tenants", "PATCH", {
          query: `id=eq.${encodeURIComponent(tenantId)}`,
          body: {
            agency_name: agencyName,
            owner_name: ownerName,
            owner_phone: ownerPhone || null,
            country_code: countryCode,
            plan_id: plan.id,
            billing_cycle: normalizedMode === "installments_bank" ? "installments" : billingCycle,
            max_users: plan.maxUsers,
            whatsapp_bot_enabled: plan.whatsappBotEnabled,
            updated_at: new Date().toISOString(),
          },
        });
      } else {
        const created = await supabaseRest(env, "saas_tenants", "POST", {
          prefer: "return=representation",
          body: {
            slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
            agency_name: agencyName,
            owner_name: ownerName,
            owner_email: emailClean,
            owner_phone: ownerPhone || null,
            country_code: countryCode,
            plan_id: plan.id,
            billing_cycle: normalizedMode === "installments_bank" ? "installments" : billingCycle,
            max_users: plan.maxUsers,
            whatsapp_bot_enabled: plan.whatsappBotEnabled,
            status: "pending_payment",
          },
        });
        if (created.ok && Array.isArray(created.data) && created.data[0]?.id) {
          tenantId = created.data[0].id;
        }
      }

      await supabaseRest(env, "saas_subscriptions", "POST", {
        body: {
          tenant_id: tenantId,
          region: normalizedRegion,
          provider: normalizedProvider,
          payment_mode: normalizedMode,
          plan_id: plan.id,
          billing_cycle: billingCycle === "monthly" ? "monthly" : "annual",
          installments_count: normalizedMode === "installments_bank" ? Number(installmentsCount || 6) : 1,
          currency: normalizedProvider === "sinpe" ? "CRC" : "USD",
          net_target_usd: netTargetUsd,
          list_price_charged: normalizedProvider === "sinpe" ? Math.round(chargedUsd * usdToCrc) : chargedUsd,
          gateway_fee_pct: feePct,
          provider_checkout_id: orderRef,
          status: "pending",
        },
      });
    }

    // Checkout vivo con Lemon Squeezy (Internacional)
    let checkoutUrl: string | null = null;
    if (normalizedProvider === "lemonsqueezy" && env.LEMONSQUEEZY_API_KEY && env.LEMONSQUEEZY_STORE_ID) {
      const variantEnvKey = `LS_VARIANT_${plan.id.toUpperCase()}_${billingCycle === "monthly" ? "MONTHLY" : "ANNUAL"}`;
      const variantId = env[variantEnvKey];
      if (variantId) {
        const lsResp = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
          method: "POST",
          headers: {
            Accept: "application/vnd.api+json",
            "Content-Type": "application/vnd.api+json",
            Authorization: `Bearer ${env.LEMONSQUEEZY_API_KEY}`,
          },
          body: JSON.stringify({
            data: {
              type: "checkouts",
              attributes: {
                checkout_data: {
                  email: emailClean,
                  name: ownerName,
                  custom: { tenant_id: tenantId, order_ref: orderRef, plan_id: plan.id },
                },
              },
              relationships: {
                store: { data: { type: "stores", id: String(env.LEMONSQUEEZY_STORE_ID) } },
                variant: { data: { type: "variants", id: String(variantId) } },
              },
            },
          }),
        });
        if (lsResp.ok) {
          const lsJson: any = await lsResp.json();
          checkoutUrl = lsJson?.data?.attributes?.url || null;
        }
      }
    }

    // Checkout vivo con Paddle (Internacional — Merchant of Record, Nicaragua / LATAM / USA / Global)
    if (normalizedProvider === "paddle" && env.PADDLE_API_KEY) {
      const PADDLE_PRICE_MAP: Record<string, { monthly: string; annual: string }> = {
        senior: {
          monthly: env.PADDLE_PRICE_SENIOR_MONTHLY || "pri_01m9q2cmz4cxm2kpwznrfxcvxm",
          annual: env.PADDLE_PRICE_SENIOR_ANNUAL || "pri_01m9q2d0x46fw5qb5s3czpzp4w",
        },
        master: {
          monthly: env.PADDLE_PRICE_MASTER_MONTHLY || "pri_01m9q2e0mrehm1rs93zb3jmmbg",
          annual: env.PADDLE_PRICE_MASTER_ANNUAL || "pri_01m9q2eex523xzwmrdw8smk5a7",
        },
        pro: {
          monthly: env.PADDLE_PRICE_PRO_MONTHLY || "pri_01m9q2f6wepr9ysdbpc8vte8mq",
          annual: env.PADDLE_PRICE_PRO_ANNUAL || "pri_01m9q2fcmg9h1de1rs7zt7tazg",
        },
        promaster: {
          monthly: env.PADDLE_PRICE_PROMASTER_MONTHLY || "pri_01m9q2g2kj14vfy8rp0t4ta0t2",
          annual: env.PADDLE_PRICE_PROMASTER_ANNUAL || "pri_01m9q2g837zebh9wpeyftex4kd",
        },
      };
      const pricePair = PADDLE_PRICE_MAP[plan.id];
      const priceId = pricePair ? (billingCycle === "monthly" ? pricePair.monthly : pricePair.annual) : null;
      if (priceId) {
        const paddleBase =
          env.PADDLE_ENVIRONMENT === "sandbox"
            ? "https://sandbox-api.paddle.com"
            : "https://api.paddle.com";
        const paddleResp = await fetch(`${paddleBase}/transactions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.PADDLE_API_KEY}`,
          },
          body: JSON.stringify({
            items: [{ price_id: priceId, quantity: 1 }],
            custom_data: {
              tenant_id: tenantId,
              order_ref: orderRef,
              plan_id: plan.id,
              owner_email: emailClean,
              agency_name: agencyName,
            },
          }),
        });
        if (paddleResp.ok) {
          const paddleJson: any = await paddleResp.json();
          checkoutUrl = paddleJson?.data?.checkout?.url || null;
        }
      }
    }

    // Checkout vivo con Onvo Pay (Costa Rica)
    if (normalizedProvider === "onvo" && env.ONVO_SECRET_KEY) {
      const base = env.ONVO_CHECKOUT_BASE_URL || "https://api.onvopay.com/v1";
      const onvoResp = await fetch(`${base}/payment-intents`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.ONVO_SECRET_KEY}`,
        },
        body: JSON.stringify({
          amount: Math.round(chargedUsd * 100),
          currency: "USD",
          description: `BigBroker 2 — ${plan.name} (${orderRef})`,
          metadata: { tenantId, orderRef, planId: plan.id, paymentMode: normalizedMode, installmentsCount },
        }),
      });
      if (onvoResp.ok) {
        const onvoJson: any = await onvoResp.json();
        checkoutUrl = onvoJson?.checkoutUrl || onvoJson?.nextAction?.redirectUrl || null;
      }
    }

    return jsonResponse({
      ok: true,
      orderRef,
      tenantId,
      checkoutUrl,
      summary: {
        planName: plan.name,
        region: normalizedRegion,
        provider: normalizedProvider,
        paymentMode: normalizedMode,
        installmentsCount: normalizedMode === "installments_bank" ? Number(installmentsCount || 6) : 1,
        chargedUsd,
        chargedCrc: Math.round(chargedUsd * usdToCrc),
        monthlyInstallmentUsd:
          normalizedMode === "installments_bank"
            ? Number((chargedUsd / Number(installmentsCount || 6)).toFixed(2))
            : chargedUsd,
        netTargetUsd,
        feePct,
      },
      sinpeInstructions:
        normalizedProvider === "sinpe"
          ? {
              phone: env.SINPE_MOVIL_PHONE || "+506 7025-5586",
              holder: env.SINPE_MOVIL_HOLDER || "BigBroker 2 SaaS",
              amountCrc: Math.round(chargedUsd * usdToCrc),
              amountUsd: chargedUsd,
              concept: orderRef,
            }
          : null,
    });
  } catch (err: any) {
    return jsonResponse({ ok: false, error: err?.message || "Error interno al generar la orden." }, 500);
  }
};
