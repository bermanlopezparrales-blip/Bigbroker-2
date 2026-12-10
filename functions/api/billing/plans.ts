import { Env, SAAS_PLANS, jsonResponse } from "./_shared";

export const onRequestGet = async (context: { env: Env }) => {
  const { env } = context;
  const usdToCrc = Number(env.USD_TO_CRC_RATE || 510);

  return jsonResponse({
    ok: true,
    brand: "BigBroker 2",
    runtime: "cloudflare-pages-functions",
    usdToCrcRate: usdToCrc,
    plans: SAAS_PLANS,
    gateways: {
      CR: {
        sinpe: {
          enabled: true,
          feePct: 0,
          phone: env.SINPE_MOVIL_PHONE || "+506 7025-5586",
          holder: env.SINPE_MOVIL_HOLDER || "BigBroker 2 SaaS",
          ibanCrc: env.SINPE_IBAN_CRC || "",
          ibanUsd: env.SINPE_IBAN_USD || "",
        },
        onvo: {
          enabled: Boolean(env.ONVO_SECRET_KEY),
          supportsInstallments: true,
          supportsRecurring: true,
          installmentOptions: [3, 6, 12],
        },
        tilopay: {
          enabled: Boolean(env.TILOPAY_API_KEY),
          supportsInstallments: true,
          supportsRecurring: true,
          installmentOptions: [3, 6, 12],
        },
      },
      INTL: {
        lemonsqueezy: {
          enabled: Boolean(env.LEMONSQUEEZY_API_KEY && env.LEMONSQUEEZY_STORE_ID),
          supportsRecurring: true,
          supportsAnnualFull: true,
          merchantOfRecord: true,
        },
        paddle: {
          enabled: Boolean(env.PADDLE_API_KEY),
          supportsRecurring: true,
          supportsAnnualFull: true,
          merchantOfRecord: true,
        },
      },
    },
  });
};
