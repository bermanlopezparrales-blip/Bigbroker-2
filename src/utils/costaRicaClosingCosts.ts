import { Property, PropertyCommercialModality } from '../types';
import { isPropertyRentalOnly, isPropertyHybridSaleRent } from './propertyLocalization';

export type TransferTaxPayerMode = 'COMPRADOR_100' | 'MITAD_50_50';

export interface CashFormalizationBreakdown {
  priceUsd: number;
  priceCrc: number;
  exchangeRate: number;
  traspasoMode: TransferTaxPayerMode;
  transferTaxRate: number;
  transferTaxUsd: number;
  transferTaxCrc: number;
  registryStampsRate: number;
  registryStampsUsd: number;
  registryStampsCrc: number;
  notaryFeesUsd: number;
  notaryFeesCrc: number;
  notaryVatUsd: number;
  notaryVatCrc: number;
  taxesAndStampsUsd: number;
  taxesAndStampsCrc: number;
  legalTotalUsd: number;
  legalTotalCrc: number;
  totalFormalizationUsd: number;
  totalFormalizationCrc: number;
  effectivePercent: number;
  totalCashOutlayUsd: number;
  totalCashOutlayCrc: number;
}

/**
 * Calcula los gastos reales de formalización de compra de contado (Fondos Propios) en Costa Rica:
 * - Impuesto de traspaso (Ley 6999): 1.50% (100% comprador por defecto) o 0.75% (50/50).
 * - Timbres Registrales y Fiscales de traspaso directo (sin timbres de hipoteca): ~0.85%
 *   (Registro Nacional 0.50%, Agrario 0.15%, Municipal/Archivo/Colegio ~0.20%).
 * - Honorarios Notariales según escala oficial escalonada en colones del Arancel de Costa Rica:
 *   hasta ₡11M (2.0%), ₡11M-₡16.5M (1.5%), ₡16.5M-₡33M (1.25%), exceso >₡33M (1.0%).
 * - IVA (13%) aplicable únicamente sobre honorarios notariales.
 */
export function calculateCostaRicaCashFormalization(
  priceUsdInput: number,
  exchangeRateInput: number = 515,
  traspasoMode: TransferTaxPayerMode = 'COMPRADOR_100'
): CashFormalizationBreakdown {
  const safePriceUsd = Number.isFinite(priceUsdInput) && priceUsdInput > 0 ? priceUsdInput : 0;
  const rate = Number.isFinite(exchangeRateInput) && exchangeRateInput > 0 ? exchangeRateInput : 515;
  const priceCrc = Math.round(safePriceUsd * rate);

  const transferTaxRate = traspasoMode === 'MITAD_50_50' ? 0.0075 : 0.015;
  const transferTaxUsd = Math.round(safePriceUsd * transferTaxRate);
  const transferTaxCrc = Math.round(priceCrc * transferTaxRate);

  const registryStampsRate = 0.0085;
  const registryStampsUsd = Math.round(safePriceUsd * registryStampsRate);
  const registryStampsCrc = Math.round(priceCrc * registryStampsRate);

  let notaryFeesCrc = 0;
  if (priceCrc > 0) {
    const t1 = Math.min(priceCrc, 11_000_000);
    const t2 = Math.max(0, Math.min(priceCrc, 16_500_000) - 11_000_000);
    const t3 = Math.max(0, Math.min(priceCrc, 33_000_000) - 16_500_000);
    const t4 = Math.max(0, priceCrc - 33_000_000);
    notaryFeesCrc = Math.round(t1 * 0.02 + t2 * 0.015 + t3 * 0.0125 + t4 * 0.01);
  }
  const notaryFeesUsd = rate > 0 ? Math.round(notaryFeesCrc / rate) : Math.round(safePriceUsd * 0.0125);

  const notaryVatCrc = Math.round(notaryFeesCrc * 0.13);
  const notaryVatUsd = rate > 0 ? Math.round(notaryVatCrc / rate) : Math.round(notaryFeesUsd * 0.13);

  const taxesAndStampsUsd = transferTaxUsd + registryStampsUsd;
  const taxesAndStampsCrc = transferTaxCrc + registryStampsCrc;
  const legalTotalUsd = notaryFeesUsd + notaryVatUsd;
  const legalTotalCrc = notaryFeesCrc + notaryVatCrc;

  const totalFormalizationUsd = taxesAndStampsUsd + legalTotalUsd;
  const totalFormalizationCrc = taxesAndStampsCrc + legalTotalCrc;
  const effectivePercent = safePriceUsd > 0 ? Number(((totalFormalizationUsd / safePriceUsd) * 100).toFixed(2)) : 0;

  const roundedPriceUsd = Math.round(safePriceUsd);
  const totalCashOutlayUsd = roundedPriceUsd + totalFormalizationUsd;
  const totalCashOutlayCrc = priceCrc + totalFormalizationCrc;

  return {
    priceUsd: roundedPriceUsd,
    priceCrc,
    exchangeRate: rate,
    traspasoMode,
    transferTaxRate,
    transferTaxUsd,
    transferTaxCrc,
    registryStampsRate,
    registryStampsUsd,
    registryStampsCrc,
    notaryFeesUsd,
    notaryFeesCrc,
    notaryVatUsd,
    notaryVatCrc,
    taxesAndStampsUsd,
    taxesAndStampsCrc,
    legalTotalUsd,
    legalTotalCrc,
    totalFormalizationUsd,
    totalFormalizationCrc,
    effectivePercent,
    totalCashOutlayUsd,
    totalCashOutlayCrc,
  };
}

const VALID_MODALITIES = new Set<PropertyCommercialModality>([
  'COMPRA_FINANCIAMIENTO',
  'COMPRA_FONDOS_PROPIOS',
  'ALQUILER',
  'ALQUILER_OPCION_COMPRA',
]);

/**
 * Resuelve la clasificación comercial estructural de una propiedad (retrocompatible con
 * propiedades previas sin `modalidadComercial` explícito).
 */
export function resolvePropertyCommercialModality(property?: Partial<Property> | null): PropertyCommercialModality {
  if (!property) return 'COMPRA_FINANCIAMIENTO';

  const explicit = property.modalidadComercial;
  if (explicit && VALID_MODALITIES.has(explicit)) {
    return explicit;
  }

  if (isPropertyRentalOnly(property)) {
    return 'ALQUILER';
  }
  if (isPropertyHybridSaleRent(property)) {
    return 'ALQUILER_OPCION_COMPRA';
  }
  if (property.aceptaFinanciamiento === false || property.bancoFinanciamiento === 'SOLO_CONTADO') {
    return 'COMPRA_FONDOS_PROPIOS';
  }
  return 'COMPRA_FINANCIAMIENTO';
}

/**
 * Indica si la propiedad acepta compra mediante financiamiento bancario hipotecario.
 */
export function doesPropertyAcceptFinancing(property?: Partial<Property> | null): boolean {
  if (!property) return true;
  const mod = resolvePropertyCommercialModality(property);
  if (mod === 'ALQUILER' || mod === 'COMPRA_FONDOS_PROPIOS') {
    return false;
  }
  if (property.aceptaFinanciamiento === false || property.bancoFinanciamiento === 'SOLO_CONTADO') {
    return false;
  }
  return true;
}

export function getCommercialModalityMeta(
  modality: PropertyCommercialModality,
  isEn: boolean = false,
  acceptsFinancing: boolean = true
): {
  shortLabel: string;
  fullLabel: string;
  badgeClasses: string;
} {
  switch (modality) {
    case 'COMPRA_FONDOS_PROPIOS':
      return {
        shortLabel: isEn ? 'Own Funds · Cash' : 'Fondos Propios · Contado',
        fullLabel: isEn ? 'Cash / Own Funds (Bank Transfer)' : 'Compra Fondos Propios (Contado)',
        badgeClasses: 'bg-emerald-600/90 text-white border border-emerald-300/40',
      };
    case 'ALQUILER':
      return {
        shortLabel: isEn ? 'For Rent' : 'Alquiler',
        fullLabel: isEn ? 'Monthly Lease / Rental' : 'Alquileres',
        badgeClasses: 'bg-sky-700/90 text-white border border-sky-300/40',
      };
    case 'ALQUILER_OPCION_COMPRA':
      return {
        shortLabel: acceptsFinancing
          ? (isEn ? 'Rent + Buy Option' : 'Alquiler + Opción Compra')
          : (isEn ? 'Rent + Cash Buy Option' : 'Alquiler + Compra Contado'),
        fullLabel: acceptsFinancing
          ? (isEn ? 'Rent & Purchase Option (Financing/Cash)' : 'Alquiler y Opción de Compra')
          : (isEn ? 'Rent & Cash Purchase Option (Own Funds)' : 'Alquiler y Opción Compra (Fondos Propios)'),
        badgeClasses: 'bg-indigo-700/90 text-white border border-indigo-300/40',
      };
    case 'COMPRA_FINANCIAMIENTO':
    default:
      return {
        shortLabel: isEn ? 'Bank Financing' : 'Con Financiamiento',
        fullLabel: isEn ? 'Purchase with Bank Financing' : 'Compra con Financiamiento',
        badgeClasses: 'bg-amber-600/90 text-white border border-amber-300/40',
      };
  }
}
