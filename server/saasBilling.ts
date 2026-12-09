import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { Express, Request, Response } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";

export type PlanId = "senior" | "master" | "pro" | "promaster";
export type BillingRegion = "CR" | "INTL";
export type PaymentMode = "full_100" | "installments_bank" | "recurring_monthly";
export type PaymentProvider = "sinpe" | "onvo" | "tilopay" | "lemonsqueezy" | "paddle";

export interface SaasPlanDefinition {
  id: PlanId;
  name: string;
  badge?: string;
  maxUsers: number;
  whatsappBotEnabled: boolean;
  customDomainEnabled: boolean;
  monthlyNetUsd: number;
  /** Precio anual pago 100% contado/SINPE (20% descuento sobre 12 meses, 0% comisión en SINPE) */
  annualFullCashUsd: number;
  /** Precio anual tarjeta 1 pago (ajusta ~4% comisión pasarela para proteger margen) */
  annualFullCardUsd: number;
  /** Precio anual a plazos / Tasa Cero (ajusta +8.5% comisión bancaria para que NO salga de tu margen) */
  annualInstallmentsUsd: number;
  /** Precio mensual recurrente tarjeta internacional (ajusta ~5% Merchant of Record) */
  monthlyIntlCardUsd: number;
  /** Precio anual internacional 100% (ajusta ~5% Merchant of Record) */
  annualIntlCardUsd: number;
  features: string[];
}

export const SAAS_PLANS: SaasPlanDefinition[] = [
  {
    id: "senior",
    name: "Nivel Senior",
    maxUsers: 1,
    whatsappBotEnabled: false,
    customDomainEnabled: false,
    monthlyNetUsd: 29,
    annualFullCashUsd: 279,
    annualFullCardUsd: 292,
    annualInstallmentsUsd: 305,
    monthlyIntlCardUsd: 31,
    annualIntlCardUsd: 295,
    features: [
      "1 Asesor Independiente",
      "Catálogo web público + PWA (PC, Mac, Android, iOS)",
      "Fichas técnicas HTML/PDF + Tarjeta digital vCard",
      "CRM de clientes, alertas y calculadora hipotecaria",
      "WhatsApp Click-to-Chat (0 consumo de servidor)",
    ],
  },
  {
    id: "master",
    name: "Nivel Master",
    badge: "Más Popular",
    maxUsers: 3,
    whatsappBotEnabled: false,
    customDomainEnabled: true,
    monthlyNetUsd: 59,
    annualFullCashUsd: 565,
    annualFullCardUsd: 590,
    annualInstallmentsUsd: 615,
    monthlyIntlCardUsd: 63,
    annualIntlCardUsd: 599,
    features: [
      "Hasta 3 Asesores bajo la misma agencia",
      "Dominio propio + SEO aislado por agencia",
      "Copiloto IA (Gemini) para fichas, respuestas y análisis CMA",
      "Smart Matching automático entre clientes y propiedades",
      "Muro interno de asesores + Agenda compartida",
    ],
  },
  {
    id: "pro",
    name: "Nivel Pro",
    badge: "Con Bot 24/7",
    maxUsers: 6,
    whatsappBotEnabled: true,
    customDomainEnabled: true,
    monthlyNetUsd: 99,
    annualFullCashUsd: 950,
    annualFullCardUsd: 990,
    annualInstallmentsUsd: 1035,
    monthlyIntlCardUsd: 105,
    annualIntlCardUsd: 1005,
    features: [
      "Hasta 6 Asesores simultáneos",
      "Bot de WhatsApp 24/7 persistente (captura y calificación IA)",
      "Almacenamiento multimedia en la nube (Cloudflare R2)",
      "Exportación de reportes y control de permisos por rol",
      "Soporte prioritario directo con ingeniería",
    ],
  },
  {
    id: "promaster",
    name: "Nivel ProMaster",
    badge: "Agencias Top",
    maxUsers: 10,
    whatsappBotEnabled: true,
    customDomainEnabled: true,
    monthlyNetUsd: 149,
    annualFullCashUsd: 1430,
    annualFullCardUsd: 1490,
    annualInstallmentsUsd: 1559,
    monthlyIntlCardUsd: 158,
    annualIntlCardUsd: 1510,
    features: [
      "Hasta 10 Asesores + roles jerárquicos avanzados",
      "Bot WhatsApp 24/7 + Integración Google Calendar & Drive",
      "Dominio personalizado + White-Label completo",
      "Capacidad extendida de propiedades y respaldos cloud",
      "Onboarding personalizado 1-a-1 para todo tu equipo",
    ],
  },
];

interface LocalBillingStore {
  tenants: Record<string, any>;
  subscriptions: any[];
  sinpeReports: any[];
  events: any[];
}

const LOCAL_BILLING_FILE = path.join(process.cwd(), "bigbroker2_billing_state.json");

function loadLocalBilling(): LocalBillingStore {
  try {
    if (fs.existsSync(LOCAL_BILLING_FILE)) {
      return JSON.parse(fs.readFileSync(LOCAL_BILLING_FILE, "utf8"));
    }
  } catch {
    // ignore corrupted local cache
  }
  return { tenants: {}, subscriptions: [], sinpeReports: [], events: [] };
}

function saveLocalBilling(store: LocalBillingStore) {
  try {
    fs.writeFileSync(LOCAL_BILLING_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch (err) {
    console.warn("[BigBroker2 Billing] No se pudo escribir respaldo local:", err);
  }
}

function slugifyAgency(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 42) || `agency-${Date.now()}`
  );
}

function verifyHmacSha256(rawBody: string, signature: string | undefined, secret: string | undefined): boolean {
  if (!secret || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const cleanSig = signature.replace(/^sha256=/i, "").trim();
  if (expected.length !== cleanSig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(cleanSig));
}

export function registerSaasBillingRoutes(
  app: Express,
  deps: { getSupabase?: () => SupabaseClient | null } = {}
) {
  const getSupabase = () => deps.getSupabase?.() || null;

  // 1. Catálogo de planes, tasas y pasarelas activas (CR + Internacional)
  app.get("/api/billing/plans", (_req: Request, res: Response) => {
    const usdToCrc = Number(process.env.USD_TO_CRC_RATE || 510);
    res.json({
      ok: true,
      brand: "BigBroker 2",
      usdToCrcRate: usdToCrc,
      plans: SAAS_PLANS,
      gateways: {
        CR: {
          sinpe: {
            enabled: true,
            feePct: 0,
            phone: process.env.SINPE_MOVIL_PHONE || "+506 7025-5586",
            holder: process.env.SINPE_MOVIL_HOLDER || "BigBroker 2 SaaS",
            ibanCrc: process.env.SINPE_IBAN_CRC || "",
            ibanUsd: process.env.SINPE_IBAN_USD || "",
          },
          onvo: {
            enabled: Boolean(process.env.ONVO_SECRET_KEY),
            supportsInstallments: true,
            supportsRecurring: true,
            installmentOptions: [3, 6, 12],
          },
          tilopay: {
            enabled: Boolean(process.env.TILOPAY_API_KEY),
            supportsInstallments: true,
            supportsRecurring: true,
            installmentOptions: [3, 6, 12],
          },
        },
        INTL: {
          lemonsqueezy: {
            enabled: Boolean(process.env.LEMONSQUEEZY_API_KEY && process.env.LEMONSQUEEZY_STORE_ID),
            supportsRecurring: true,
            supportsAnnualFull: true,
            merchantOfRecord: true,
          },
          paddle: {
            enabled: Boolean(process.env.PADDLE_API_KEY),
            supportsRecurring: true,
            supportsAnnualFull: true,
            merchantOfRecord: true,
          },
        },
      },
    });
  });

  // 2. Crear orden de suscripción / checkout (CR: SINPE, Onvo, Tilopay | INTL: Lemon Squeezy, Paddle)
  app.post("/api/billing/checkout", async (req: Request, res: Response) => {
    try {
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
      } = req.body || {};

      if (!agencyName || !ownerEmail || !ownerName) {
        return res.status(400).json({ ok: false, error: "Completa nombre de agencia, titular y correo electrónico." });
      }

      const plan = SAAS_PLANS.find((p) => p.id === planId);
      if (!plan) {
        return res.status(400).json({ ok: false, error: "Plan inválido." });
      }

      const normalizedRegion: BillingRegion = region === "INTL" ? "INTL" : "CR";
      const normalizedMode: PaymentMode =
        paymentMode === "installments_bank" || paymentMode === "recurring_monthly" ? paymentMode : "full_100";
      const normalizedProvider: PaymentProvider = provider;
      const usdToCrc = Number(process.env.USD_TO_CRC_RATE || 510);

      // Cálculo de precio ajustado para proteger 100% del margen neto del desarrollador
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

      // Persistir en Supabase si está conectado; respaldo local garantizado
      const supabase = getSupabase();
      let tenantId: string = crypto.randomUUID();
      if (supabase) {
        const { data: existingTenant } = await supabase
          .from("saas_tenants")
          .select("id")
          .eq("owner_email", emailClean)
          .maybeSingle();

        if (existingTenant?.id) {
          tenantId = existingTenant.id;
          await supabase
            .from("saas_tenants")
            .update({
              agency_name: agencyName,
              owner_name: ownerName,
              owner_phone: ownerPhone || null,
              country_code: countryCode,
              plan_id: plan.id,
              billing_cycle: normalizedMode === "installments_bank" ? "installments" : billingCycle,
              max_users: plan.maxUsers,
              whatsapp_bot_enabled: plan.whatsappBotEnabled,
              updated_at: new Date().toISOString(),
            })
            .eq("id", tenantId);
        } else {
          const { data: inserted } = await supabase
            .from("saas_tenants")
            .insert({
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
            })
            .select("id")
            .single();
          if (inserted?.id) tenantId = inserted.id;
        }

        await supabase.from("saas_subscriptions").insert({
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
        });
      }

      const localStore = loadLocalBilling();
      localStore.tenants[emailClean] = {
        id: tenantId,
        slug,
        agencyName,
        ownerName,
        ownerEmail: emailClean,
        ownerPhone,
        countryCode,
        planId: plan.id,
        maxUsers: plan.maxUsers,
        whatsappBotEnabled: plan.whatsappBotEnabled,
        status: localStore.tenants[emailClean]?.status === "active" ? "active" : "pending_payment",
        updatedAt: new Date().toISOString(),
      };
      localStore.subscriptions.push({
        orderRef,
        tenantId,
        ownerEmail: emailClean,
        region: normalizedRegion,
        provider: normalizedProvider,
        paymentMode: normalizedMode,
        planId: plan.id,
        installmentsCount: normalizedMode === "installments_bank" ? Number(installmentsCount || 6) : 1,
        chargedUsd,
        chargedCrc: Math.round(chargedUsd * usdToCrc),
        netTargetUsd,
        feePct,
        status: "pending",
        createdAt: new Date().toISOString(),
      });
      saveLocalBilling(localStore);

      // Integración real con Lemon Squeezy si las llaves están configuradas
      let checkoutUrl: string | null = null;
      if (normalizedProvider === "lemonsqueezy" && process.env.LEMONSQUEEZY_API_KEY && process.env.LEMONSQUEEZY_STORE_ID) {
        const variantEnvKey = `LS_VARIANT_${plan.id.toUpperCase()}_${billingCycle === "monthly" ? "MONTHLY" : "ANNUAL"}`;
        const variantId = process.env[variantEnvKey];
        if (variantId) {
          const lsResp = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
            method: "POST",
            headers: {
              Accept: "application/vnd.api+json",
              "Content-Type": "application/vnd.api+json",
              Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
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
                  store: { data: { type: "stores", id: String(process.env.LEMONSQUEEZY_STORE_ID) } },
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

      // Integración real con Onvo Pay si está configurado
      if (normalizedProvider === "onvo" && process.env.ONVO_SECRET_KEY) {
        const base = process.env.ONVO_CHECKOUT_BASE_URL || "https://api.onvopay.com/v1";
        const onvoResp = await fetch(`${base}/payment-intents`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.ONVO_SECRET_KEY}`,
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

      return res.json({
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
                phone: process.env.SINPE_MOVIL_PHONE || "+506 7025-5586",
                holder: process.env.SINPE_MOVIL_HOLDER || "BigBroker 2 SaaS",
                amountCrc: Math.round(chargedUsd * usdToCrc),
                amountUsd: chargedUsd,
                concept: orderRef,
              }
            : null,
      });
    } catch (err: any) {
      console.error("[BigBroker2 Billing] Error creando checkout:", err);
      return res.status(500).json({ ok: false, error: err?.message || "Error interno al generar la orden." });
    }
  });

  // 3. Reporte de pago SINPE Móvil / Transferencia (0% comisión = 100% margen)
  app.post("/api/billing/sinpe-report", async (req: Request, res: Response) => {
    try {
      const { orderRef, ownerEmail, agencyName, planId, billingCycle, amountPaid, currency = "CRC", referenceNumber, senderPhone } = req.body || {};
      if (!ownerEmail || !referenceNumber) {
        return res.status(400).json({ ok: false, error: "Indica tu correo y el número de comprobante SINPE." });
      }
      const report = {
        id: crypto.randomUUID(),
        orderRef: orderRef || "MANUAL",
        ownerEmail: String(ownerEmail).trim().toLowerCase(),
        agencyName: agencyName || "Agencia",
        planId: planId || "master",
        billingCycle: billingCycle || "annual",
        amountPaid: Number(amountPaid || 0),
        currency,
        referenceNumber: String(referenceNumber).trim(),
        senderPhone: senderPhone || "",
        status: "pending_review",
        createdAt: new Date().toISOString(),
      };

      const supabase = getSupabase();
      if (supabase) {
        await supabase.from("saas_sinpe_reports").insert({
          owner_email: report.ownerEmail,
          agency_name: report.agencyName,
          plan_id: report.planId,
          billing_cycle: report.billingCycle,
          amount_paid: report.amountPaid,
          currency: report.currency,
          reference_number: report.referenceNumber,
          sender_phone: report.senderPhone,
          status: "pending_review",
        });
      }

      const store = loadLocalBilling();
      store.sinpeReports.push(report);
      saveLocalBilling(store);

      return res.json({
        ok: true,
        reportId: report.id,
        message: "Comprobante SINPE registrado. Tu cuenta BigBroker 2 será activada tras la verificación.",
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Error al registrar comprobante." });
    }
  });

  // 4. Aprobación rápida de SINPE por el desarrollador (activa tenant automáticamente)
  app.post("/api/billing/approve-sinpe", async (req: Request, res: Response) => {
    const adminSecret = process.env.SAAS_ADMIN_SECRET;
    const provided = req.headers["x-saas-admin-secret"] || req.body?.adminSecret;
    if (!adminSecret || provided !== adminSecret) {
      return res.status(403).json({ ok: false, error: "No autorizado." });
    }

    const { ownerEmail, months = 12 } = req.body || {};
    if (!ownerEmail) return res.status(400).json({ ok: false, error: "Falta ownerEmail." });

    const emailClean = String(ownerEmail).trim().toLowerCase();
    const paidUntil = new Date();
    paidUntil.setMonth(paidUntil.getMonth() + Number(months || 12));

    const supabase = getSupabase();
    if (supabase) {
      await supabase
        .from("saas_tenants")
        .update({ status: "active", paid_until: paidUntil.toISOString(), updated_at: new Date().toISOString() })
        .eq("owner_email", emailClean);
    }

    const store = loadLocalBilling();
    if (store.tenants[emailClean]) {
      store.tenants[emailClean].status = "active";
      store.tenants[emailClean].paidUntil = paidUntil.toISOString();
      saveLocalBilling(store);
    }

    return res.json({ ok: true, ownerEmail: emailClean, status: "active", paidUntil: paidUntil.toISOString() });
  });

  // 5. Webhooks unificados de pasarelas (Onvo, Tilopay, Lemon Squeezy, Paddle)
  async function handleGatewayWebhook(provider: PaymentProvider, req: Request, res: Response) {
    const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
    const secretMap: Record<string, string | undefined> = {
      onvo: process.env.ONVO_WEBHOOK_SECRET,
      tilopay: process.env.TILOPAY_WEBHOOK_SECRET,
      lemonsqueezy: process.env.LEMONSQUEEZY_WEBHOOK_SECRET,
      paddle: process.env.PADDLE_WEBHOOK_SECRET,
    };
    const sigHeader =
      (req.headers["x-signature"] as string) ||
      (req.headers["x-onvo-signature"] as string) ||
      (req.headers["paddle-signature"] as string) ||
      (req.headers["x-tilopay-signature"] as string);

    const verified = secretMap[provider] ? verifyHmacSha256(rawBody, sigHeader, secretMap[provider]) : false;
    const payload = typeof req.body === "object" ? req.body : {};
    const eventType = payload?.meta?.event_name || payload?.event_type || payload?.type || "unknown";
    const ownerEmail =
      payload?.data?.attributes?.user_email ||
      payload?.data?.customer?.email ||
      payload?.metadata?.ownerEmail ||
      payload?.email ||
      "";

    const store = loadLocalBilling();
    store.events.push({
      provider,
      eventType,
      verified,
      ownerEmail,
      receivedAt: new Date().toISOString(),
    });

    const isPaidEvent = /paid|succeeded|completed|order_created|subscription_payment_success|transaction\.completed/i.test(
      String(eventType)
    );
    const isFailedEvent = /failed|past_due|cancelled|expired|refunded/i.test(String(eventType));

    if (ownerEmail && (isPaidEvent || isFailedEvent)) {
      const emailClean = String(ownerEmail).trim().toLowerCase();
      const newStatus = isPaidEvent ? "active" : "past_due";
      const paidUntil = new Date();
      paidUntil.setMonth(paidUntil.getMonth() + (String(eventType).includes("annual") ? 12 : 1));

      if (store.tenants[emailClean]) {
        store.tenants[emailClean].status = newStatus;
        if (isPaidEvent) store.tenants[emailClean].paidUntil = paidUntil.toISOString();
      }

      const supabase = getSupabase();
      if (supabase) {
        await supabase
          .from("saas_tenants")
          .update({
            status: newStatus,
            ...(isPaidEvent ? { paid_until: paidUntil.toISOString() } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq("owner_email", emailClean);
        await supabase.from("saas_payment_events").insert({
          provider,
          event_type: String(eventType),
          verified,
          payload,
        });
      }
    }

    saveLocalBilling(store);
    return res.json({ ok: true, provider, eventType, verified });
  }

  app.post("/api/billing/webhook/onvo", (req, res) => handleGatewayWebhook("onvo", req, res));
  app.post("/api/billing/webhook/tilopay", (req, res) => handleGatewayWebhook("tilopay", req, res));
  app.post("/api/billing/webhook/lemonsqueezy", (req, res) => handleGatewayWebhook("lemonsqueezy", req, res));
  app.post("/api/billing/webhook/paddle", (req, res) => handleGatewayWebhook("paddle", req, res));

  // 6. Consultar estado de suscripción de un tenant
  app.get("/api/billing/subscription-status", async (req: Request, res: Response) => {
    const email = String(req.query.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ ok: false, error: "Parámetro email requerido." });

    const supabase = getSupabase();
    if (supabase) {
      const { data } = await supabase.from("saas_tenants").select("*").eq("owner_email", email).maybeSingle();
      if (data) return res.json({ ok: true, tenant: data });
    }

    const store = loadLocalBilling();
    const tenant = store.tenants[email] || null;
    return res.json({ ok: true, tenant });
  });
}
