export type PlanId = "senior" | "master" | "pro" | "promaster";
export type BillingRegion = "CR" | "INTL";
export type PaymentMode = "full_100" | "installments_bank" | "recurring_monthly";
export type PaymentProvider = "sinpe" | "onvo" | "tilopay" | "lemonsqueezy" | "paddle";

export interface Env {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  USD_TO_CRC_RATE?: string;
  SINPE_MOVIL_PHONE?: string;
  SINPE_MOVIL_HOLDER?: string;
  SINPE_IBAN_CRC?: string;
  SINPE_IBAN_USD?: string;
  ONVO_SECRET_KEY?: string;
  ONVO_WEBHOOK_SECRET?: string;
  ONVO_CHECKOUT_BASE_URL?: string;
  TILOPAY_API_KEY?: string;
  TILOPAY_WEBHOOK_SECRET?: string;
  LEMONSQUEEZY_API_KEY?: string;
  LEMONSQUEEZY_STORE_ID?: string;
  LEMONSQUEEZY_WEBHOOK_SECRET?: string;
  LS_VARIANT_SENIOR_MONTHLY?: string;
  LS_VARIANT_SENIOR_ANNUAL?: string;
  LS_VARIANT_MASTER_MONTHLY?: string;
  LS_VARIANT_MASTER_ANNUAL?: string;
  LS_VARIANT_PRO_MONTHLY?: string;
  LS_VARIANT_PRO_ANNUAL?: string;
  LS_VARIANT_PROMASTER_MONTHLY?: string;
  LS_VARIANT_PROMASTER_ANNUAL?: string;
  PADDLE_API_KEY?: string;
  PADDLE_WEBHOOK_SECRET?: string;
  SAAS_ADMIN_SECRET?: string;
  [key: string]: string | undefined;
}

export interface SaasPlanDefinition {
  id: PlanId;
  name: string;
  badge?: string;
  maxUsers: number;
  whatsappBotEnabled: boolean;
  customDomainEnabled: boolean;
  monthlyNetUsd: number;
  annualFullCashUsd: number;
  annualFullCardUsd: number;
  annualInstallmentsUsd: number;
  monthlyIntlCardUsd: number;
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

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, x-saas-admin-secret",
    },
  });
}

export function slugifyAgency(name: string): string {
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

export async function verifyHmacSha256Web(
  rawBody: string,
  signature: string | null,
  secret: string | undefined
): Promise<boolean> {
  if (!secret || !signature) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const cleanSig = signature.replace(/^sha256=/i, "").trim().toLowerCase();
  if (expectedHex.length !== cleanSig.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ cleanSig.charCodeAt(i);
  }
  return diff === 0;
}

export async function supabaseRest(
  env: Env,
  table: string,
  method: "GET" | "POST" | "PATCH",
  options: { query?: string; body?: unknown; prefer?: string } = {}
): Promise<{ ok: boolean; data: any }> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return { ok: false, data: null };
  }
  const base = env.SUPABASE_URL.replace(/\/+$/, "");
  const url = `${base}/rest/v1/${table}${options.query ? `?${options.query}` : ""}`;
  const resp = await fetch(url, {
    method,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(options.prefer ? { Prefer: options.prefer } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  let data: any = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }
  return { ok: resp.ok, data };
}
