import React, { useState, useEffect } from 'react';

export interface ExchangeRateData {
  rate: number; // 1 USD in CRC (Venta BAC San José o ajuste agencia, e.g. 455.00)
  compraRate?: number; // Compra BAC San José, e.g. 441.00
  ventaRate?: number; // Venta BAC San José, e.g. 455.00
  bacVentaRate?: number; // Venta cruda detectada del BAC San José
  bacCompraRate?: number; // Compra cruda detectada del BAC San José
  mode?: 'auto' | 'manual';
  manualRate?: number;
  margin?: number;
  date: string; // Formatted date e.g. "10 nov 2026"
  rawDate?: string;
  source: string; // "BAC San José (Venta)"
  bank?: string; // "BAC San José"
  isLive: boolean;
  lastUpdated: number; // timestamp
}

const CACHE_KEY = 'cr_currency_usd_crc_bac';
const CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 horas en cliente (el servidor renueva cada 4h o al cambiar el día en CR)
const FALLBACK_BAC_RATE = 455.00; // Tasa de venta oficial referencial para BAC San José Costa Rica

function getCostaRicaTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Costa_Rica',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

let currentExchangeRate: ExchangeRateData = {
  rate: FALLBACK_BAC_RATE,
  compraRate: 441.00,
  ventaRate: FALLBACK_BAC_RATE,
  date: 'Hoy',
  source: 'BAC San José (Venta)',
  bank: 'BAC San José',
  isLive: false,
  lastUpdated: 0,
};

const subscribers = new Set<(data: ExchangeRateData) => void>();

function notifySubscribers(data: ExchangeRateData) {
  currentExchangeRate = data;
  subscribers.forEach((fn) => {
    try {
      fn(data);
    } catch (e) {
      // ignore
    }
  });
}

/**
 * Format a Date into Spanish readable string
 */
function formatDateSpanish(d: Date): string {
  try {
    return d.toLocaleDateString('es-CR', {
      timeZone: 'America/Costa_Rica',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return getCostaRicaTodayIso();
  }
}

/**
 * Consulta la tasa de cambio de venta del BAC San José Costa Rica.
 * 1. Consulta primero el endpoint de backend (/api/currency/exchange-rate) con caché persistente.
 * 2. Si no hay conexión al backend, consulta directamente la API oficial de Hacienda / BCCR.
 * 3. Si todo falla, usa el último valor almacenado en localStorage o la tasa referencial.
 */
export async function getUsdToCrcRate(forceRefresh: boolean = false): Promise<ExchangeRateData> {
  const todayCr = getCostaRicaTodayIso();
  // Check local storage cache unless forced or day changed in Costa Rica
  if (!forceRefresh && typeof window !== 'undefined') {
    try {
      const cachedStr = localStorage.getItem(CACHE_KEY);
      if (cachedStr) {
        const cached: ExchangeRateData = JSON.parse(cachedStr);
        const sameCrDay = !cached.rawDate || cached.rawDate === todayCr;
        if (sameCrDay && Date.now() - cached.lastUpdated < CACHE_TTL_MS && cached.rate > 200) {
          notifySubscribers(cached);
          return cached;
        }
      }
    } catch {
      // Ignore cache parse errors
    }
  }

  // 1. Prioridad: Backend propio de BrokerFlow con scraper ventanilla de BAC San José
  try {
    const url = `/api/currency/exchange-rate${forceRefresh ? '?force=true' : ''}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (res.ok) {
      const data = await res.json();
      const rate = Number(data?.rate || data?.ventaRate);
      if (rate && !isNaN(rate) && rate > 200) {
        const result: ExchangeRateData = {
          rate,
          compraRate: Number(data?.compraRate) || rate - 14,
          ventaRate: Number(data?.ventaRate) || rate,
          bacVentaRate: Number(data?.bacVentaRate || data?.ventaRate) || rate,
          bacCompraRate: Number(data?.bacCompraRate || data?.compraRate) || rate - 14,
          mode: data?.mode === 'manual' ? 'manual' : 'auto',
          manualRate: data?.manualRate ? Number(data.manualRate) : undefined,
          margin: typeof data?.margin === 'number' ? data.margin : 0,
          date: data?.date || formatDateSpanish(new Date()),
          rawDate: data?.rawDate || todayCr,
          source: data?.source || 'BAC San José (Venta)',
          bank: data?.bank || 'BAC San José',
          isLive: Boolean(data?.isLive ?? true),
          lastUpdated: Number(data?.lastUpdated) || Date.now(),
        };
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(result));
        } catch {}
        notifySubscribers(result);
        return result;
      }
    }
  } catch (err) {
    // Backend fetch failed or static environment
  }

  // 2. Respaldo directo en navegador: Ministerio de Hacienda Costa Rica (CORS enabled)
  try {
    const res = await fetch('https://api.hacienda.go.cr/indicadores/tc/dolar', {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const data = await res.json();
      const venta = Number(data?.venta?.valor);
      const compra = Number(data?.compra?.valor);
      if (venta && !isNaN(venta) && venta > 200) {
        const result: ExchangeRateData = {
          rate: venta,
          compraRate: compra || venta - 14,
          ventaRate: venta,
          date: formatDateSpanish(new Date(data?.venta?.fecha || Date.now())),
          rawDate: data?.venta?.fecha,
          source: 'BCCR / Hacienda CR (Venta)',
          bank: 'BAC San José (Ref BCCR)',
          isLive: true,
          lastUpdated: Date.now(),
        };
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(result));
        } catch {}
        notifySubscribers(result);
        return result;
      }
    }
  } catch (err) {
    // Hacienda direct failed
  }

  // 3. Respaldo secundario directo: tipodecambio.paginasweb.cr
  try {
    const res = await fetch('https://tipodecambio.paginasweb.cr/api', {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const data = await res.json();
      const venta = Number(data?.venta);
      const compra = Number(data?.compra);
      if (venta && !isNaN(venta) && venta > 200) {
        const result: ExchangeRateData = {
          rate: venta,
          compraRate: compra || venta - 14,
          ventaRate: venta,
          date: data?.fecha || formatDateSpanish(new Date()),
          source: 'BCCR Oficial (Venta)',
          bank: 'BAC San José',
          isLive: true,
          lastUpdated: Date.now(),
        };
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(result));
        } catch {}
        notifySubscribers(result);
        return result;
      }
    }
  } catch (err) {
    // PaginasWeb direct failed
  }

  // Fallback si completamente offline
  const fallbackResult: ExchangeRateData = {
    rate: FALLBACK_BAC_RATE,
    compraRate: 441.00,
    ventaRate: FALLBACK_BAC_RATE,
    date: formatDateSpanish(new Date()),
    source: 'BAC San José (Referencial)',
    bank: 'BAC San José',
    isLive: false,
    lastUpdated: Date.now(),
  };
  notifySubscribers(fallbackResult);
  return fallbackResult;
}

/**
 * Hook reactivo para consumir la tasa de cambio en cualquier componente
 */
export function useExchangeRate(): ExchangeRateData {
  const [data, setData] = useState<ExchangeRateData>(() => currentExchangeRate);

  useEffect(() => {
    getUsdToCrcRate().then(setData);
    const unsubscribe = (newData: ExchangeRateData) => setData(newData);
    subscribers.add(unsubscribe);
    return () => {
      subscribers.delete(unsubscribe);
    };
  }, []);

  return data;
}

/**
 * Retorna sincrónicamente la tasa de cambio vigente (BAC San José) desde memoria o localStorage.
 */
export function getCurrentExchangeRateDataSync(): ExchangeRateData {
  if (currentExchangeRate?.rate > 200 && currentExchangeRate.lastUpdated > 0) {
    return currentExchangeRate;
  }
  if (typeof window !== 'undefined') {
    try {
      const cachedStr = localStorage.getItem(CACHE_KEY);
      if (cachedStr) {
        const parsed = JSON.parse(cachedStr);
        if (Number(parsed?.rate) > 200) {
          return { ...currentExchangeRate, ...parsed, rate: Number(parsed.rate) };
        }
      }
    } catch {}
  }
  return currentExchangeRate;
}

export function getCurrentExchangeRateSync(): number {
  return getCurrentExchangeRateDataSync().rate || FALLBACK_BAC_RATE;
}

/**
 * Invalida caché local y fuerza recarga inmediata del tipo de cambio para todos los componentes suscritos.
 */
export async function invalidateAndRefreshExchangeRate(): Promise<ExchangeRateData> {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {}
  }
  return getUsdToCrcRate(true);
}

/**
 * Resuelve precios en USD y CRC usando siempre la tasa de venta diaria del BAC San José
 * (si la propiedad se fijó en CRC conserva su monto original en colones y convierte USD al día;
 * si se fijó en USD conserva su monto en dólares y recalcula colones al tipo de cambio vigente del día).
 */
export function resolvePropertyDualPrices(
  property: {
    priceUsd?: number;
    priceCrc?: number;
    rentPriceUsd?: number;
    rentPriceCrc?: number;
    currencyPrimary?: 'USD' | 'CRC' | string;
  },
  liveExchangeData?: ExchangeRateData | number
): {
  rate: number;
  rateType: 'VENTA' | 'COMPRA';
  rateLabel: string;
  compraRate: number;
  ventaRate: number;
  saleUsd: number;
  saleCrc: number;
  rentUsd: number;
  rentCrc: number;
  isCrcPrimary: boolean;
} {
  const syncData = getCurrentExchangeRateDataSync();
  let ventaRate = Number(syncData?.ventaRate || syncData?.rate || FALLBACK_BAC_RATE);
  let compraRate = Number(syncData?.compraRate || (ventaRate > 200 ? ventaRate - 14 : 440));

  if (typeof liveExchangeData === 'number' && liveExchangeData > 200) {
    ventaRate = liveExchangeData;
    compraRate = syncData?.compraRate && syncData.compraRate > 200 ? syncData.compraRate : (ventaRate - 14);
  } else if (typeof liveExchangeData === 'object' && liveExchangeData !== null) {
    if (Number(liveExchangeData.ventaRate || liveExchangeData.rate) > 200) {
      ventaRate = Number(liveExchangeData.ventaRate || liveExchangeData.rate);
    }
    if (Number(liveExchangeData.compraRate) > 200) {
      compraRate = Number(liveExchangeData.compraRate);
    } else {
      compraRate = ventaRate - 14;
    }
  }

  const isCrcPrimary = property?.currencyPrimary === 'CRC' && Number(property?.priceCrc || 0) > 0;
  
  // Regla cambiaria oficial costarricense:
  // - Si el precio original está en COLONES (CRC), para calcular su equivalente en DÓLARES se aplica la tasa de COMPRA del BAC San José (el banco compra dólares para cambiarlos a colones).
  // - Si el precio original está en DÓLARES (USD), para calcular su equivalente en COLONES se aplica la tasa de VENTA del BAC San José (el banco vende dólares a cambio de colones).
  const rate = isCrcPrimary ? compraRate : ventaRate;
  const rateType: 'VENTA' | 'COMPRA' = isCrcPrimary ? 'COMPRA' : 'VENTA';
  const rateLabel = isCrcPrimary ? 'BAC San José (Compra)' : 'BAC San José (Venta)';

  const saleCrc = isCrcPrimary
    ? Math.round(Number(property.priceCrc))
    : Math.round((Number(property?.priceUsd) || 0) * ventaRate);

  const saleUsd = isCrcPrimary
    ? Math.round(saleCrc / compraRate)
    : Math.round(Number(property?.priceUsd) || 0);

  const rawRentUsd = Number(property?.rentPriceUsd || property?.priceUsd || 0);
  const isRentCrcPrimary = property?.currencyPrimary === 'CRC' && Number(property?.rentPriceCrc || 0) > 0;
  
  const rentCrc = isRentCrcPrimary
    ? Math.round(Number(property.rentPriceCrc))
    : Math.round(rawRentUsd * ventaRate);

  const rentUsd = isRentCrcPrimary
    ? Math.round(rentCrc / compraRate)
    : Math.round(rawRentUsd);

  return {
    rate,
    rateType,
    rateLabel,
    compraRate,
    ventaRate,
    saleUsd,
    saleCrc,
    rentUsd,
    rentCrc,
    isCrcPrimary,
  };
}

/**
 * Format USD currency
 */
export function formatUSD(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

/**
 * Format CRC (Colones de Costa Rica) currency
 */
export function formatCRC(amount: number): string {
  return `₡${Math.round(amount).toLocaleString('es-CR')}`;
}

export interface DualCurrencyAmount {
  usdFormatted: string;
  crcFormatted: string;
  usdRaw: number;
  crcRaw: number;
  dualLabel: string;
}

/**
 * Genera el cálculo y formato dual en Dólares (USD) y Colones (CRC)
 * con la tasa de venta del BAC San José, garantizando paridad bi-moneda.
 */
export function formatDualCurrency(
  amountUsd: number = 0,
  amountCrc?: number,
  exchangeRate: number = FALLBACK_BAC_RATE,
  isRental: boolean = false
): DualCurrencyAmount {
  const tc = exchangeRate && exchangeRate > 100 ? exchangeRate : FALLBACK_BAC_RATE;
  const usd = Math.round(Number(amountUsd) || 0);
  const crc = Math.round(Number(amountCrc) || usd * tc);
  const suffix = isRental ? ' / mes' : '';

  return {
    usdFormatted: `$${usd.toLocaleString('en-US')} USD${suffix}`,
    crcFormatted: `₡${crc.toLocaleString('es-CR')} CRC${suffix}`,
    usdRaw: usd,
    crcRaw: crc,
    dualLabel: `$${usd.toLocaleString('en-US')} USD (≈ ₡${crc.toLocaleString('es-CR')} CRC)${suffix}`,
  };
}
