export type PlanId = 'senior' | 'master' | 'pro' | 'promaster';
export type BillingRegion = 'CR' | 'INTL';
export type PaymentMode = 'full_100' | 'installments_bank' | 'recurring_monthly';
export type PaymentProvider = 'sinpe' | 'onvo' | 'tilopay' | 'lemonsqueezy' | 'paddle';

export interface SaasPlan {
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

export interface BillingPlansResponse {
  ok: boolean;
  brand: string;
  usdToCrcRate: number;
  plans: SaasPlan[];
  gateways: {
    CR: {
      sinpe: { enabled: boolean; feePct: number; phone: string; holder: string; ibanCrc?: string; ibanUsd?: string };
      onvo: { enabled: boolean; supportsInstallments: boolean; supportsRecurring: boolean; installmentOptions: number[] };
      tilopay: { enabled: boolean; supportsInstallments: boolean; supportsRecurring: boolean; installmentOptions: number[] };
    };
    INTL: {
      lemonsqueezy: { enabled: boolean; supportsRecurring: boolean; supportsAnnualFull: boolean; merchantOfRecord: boolean };
      paddle: { enabled: boolean; supportsRecurring: boolean; supportsAnnualFull: boolean; merchantOfRecord: boolean };
    };
  };
}

export const FALLBACK_PLANS: BillingPlansResponse = {
  ok: true,
  brand: 'BigBroker 2',
  usdToCrcRate: 510,
  plans: [
    {
      id: 'senior',
      name: 'Nivel Senior',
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
        '1 Asesor Independiente',
        'Catálogo web público + PWA (PC, Mac, Android, iOS)',
        'Fichas técnicas HTML/PDF + Tarjeta digital vCard',
        'CRM de clientes, alertas y calculadora hipotecaria',
        'WhatsApp Click-to-Chat directo',
      ],
    },
    {
      id: 'master',
      name: 'Nivel Master',
      badge: 'Más Popular',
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
        'Hasta 3 Asesores bajo la misma agencia',
        'Dominio propio + SEO aislado por agencia',
        'Copiloto IA (Gemini) para fichas, respuestas y análisis CMA',
        'Smart Matching automático entre clientes y propiedades',
        'Muro interno de asesores + Agenda compartida',
      ],
    },
    {
      id: 'pro',
      name: 'Nivel Pro',
      badge: 'Con Bot 24/7',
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
        'Hasta 6 Asesores simultáneos',
        'Bot de WhatsApp 24/7 persistente (captura y calificación IA)',
        'Almacenamiento multimedia en la nube (Cloudflare R2)',
        'Exportación de reportes y control de permisos por rol',
        'Soporte prioritario directo con ingeniería',
      ],
    },
    {
      id: 'promaster',
      name: 'Nivel ProMaster',
      badge: 'Agencias Top',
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
        'Hasta 10 Asesores + roles jerárquicos avanzados',
        'Bot WhatsApp 24/7 + Integración Google Calendar & Drive',
        'Dominio personalizado + White-Label completo',
        'Capacidad extendida de propiedades y respaldos cloud',
        'Onboarding personalizado 1-a-1 para todo tu equipo',
      ],
    },
  ],
  gateways: {
    CR: {
      sinpe: { enabled: true, feePct: 0, phone: '+506 7025-5586', holder: 'BigBroker 2 SaaS' },
      onvo: { enabled: true, supportsInstallments: true, supportsRecurring: true, installmentOptions: [3, 6, 12] },
      tilopay: { enabled: true, supportsInstallments: true, supportsRecurring: true, installmentOptions: [3, 6, 12] },
    },
    INTL: {
      lemonsqueezy: { enabled: true, supportsRecurring: true, supportsAnnualFull: true, merchantOfRecord: true },
      paddle: { enabled: true, supportsRecurring: true, supportsAnnualFull: true, merchantOfRecord: true },
    },
  },
};

export async function fetchBillingPlans(): Promise<BillingPlansResponse> {
  try {
    const res = await fetch('/api/billing/plans');
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && Array.isArray(data.plans)) return data;
    }
  } catch {
    // fallback estático para Cloudflare Pages sin backend en vivo
  }
  return FALLBACK_PLANS;
}

export async function createBillingCheckout(payload: {
  agencyName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  countryCode: string;
  region: BillingRegion;
  planId: PlanId;
  paymentMode: PaymentMode;
  billingCycle: 'monthly' | 'annual';
  provider: PaymentProvider;
  installmentsCount?: number;
}) {
  const res = await fetch('/api/billing/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function submitSinpeReport(payload: {
  orderRef: string;
  ownerEmail: string;
  agencyName: string;
  planId: PlanId;
  billingCycle: string;
  amountPaid: number;
  currency: string;
  referenceNumber: string;
  senderPhone: string;
}) {
  const res = await fetch('/api/billing/sinpe-report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}
