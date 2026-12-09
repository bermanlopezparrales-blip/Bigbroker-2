import { BANK_RATES } from '../data/initialData';
import { BankRate, Property, PropertyFinancingConditions } from '../types';

export function normalizeBankCode(code?: string): string {
  const raw = String(code || '').trim().toUpperCase();
  if (!raw) return 'TODOS';
  if (raw === 'DAVIBANCK') return 'DAVIBANK';
  if (raw === 'BAC_CREDOMATIC' || raw === 'BAC_SAN_JOSE' || raw === 'BAC SAN JOSE') return 'BAC';
  if (raw === 'BN' || raw === 'BANCO_NACIONAL') return 'BNCR';
  if (raw === 'PROMERICA_CR') return 'PROMERICA';
  if (raw === 'GENERAL' || raw === 'B_GENERAL') return 'BANCO_GENERAL';
  return raw;
}

export function findBankRateByCode(code?: string): BankRate {
  const normalized = normalizeBankCode(code);
  return BANK_RATES.find((b) => b.code === normalized) || BANK_RATES[0];
}

export function formatPctClean(val: number): string {
  const rounded = Math.round(Number(val) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function clampPrimaPct(val: number, minPct: number = 0, maxPct: number = 95): number {
  if (!Number.isFinite(val)) return minPct;
  return Math.max(minPct, Math.min(maxPct, Math.round(val * 10) / 10));
}

export function getBankMinPrimaPct(bank?: BankRate | null): number {
  if (!bank) return 10;
  const maxFin = typeof bank.maxFinancingPct === 'number' ? bank.maxFinancingPct : 90;
  return clampPrimaPct(100 - maxFin, 0, 90);
}

export function pickInitialPublicBankCode(property?: Partial<Property> | null): string {
  const normalizedPropBank = normalizeBankCode(property?.bancoFinanciamiento);
  if (normalizedPropBank && normalizedPropBank !== 'TODOS' && normalizedPropBank !== 'SOLO_CONTADO') {
    return normalizedPropBank;
  }
  const advisorPrima = property?.condicionesFinanciamiento?.primaPorDefectoPct;
  const targetPrima = typeof advisorPrima === 'number' && Number.isFinite(advisorPrima) ? advisorPrima : 10;
  const compatibleBank = BANK_RATES.find((b) => getBankMinPrimaPct(b) <= targetPrima);
  return compatibleBank?.code || BANK_RATES[0].code;
}

export function getBankDefaultPresets(bankCode?: string): {
  defaultPrimaPct: number;
  opcionesPrimaPublica: number[];
  primaSugeridaPersonalizadaPct: number | null;
  permitirCalculoMontoSuperior: boolean;
} {
  const normalized = normalizeBankCode(bankCode);
  if (!normalized || normalized === 'TODOS' || normalized === 'SOLO_CONTADO') {
    return {
      defaultPrimaPct: 10,
      opcionesPrimaPublica: [10, 20],
      primaSugeridaPersonalizadaPct: null,
      permitirCalculoMontoSuperior: true,
    };
  }

  const bank = findBankRateByCode(normalized);
  const maxFin = typeof bank.maxFinancingPct === 'number' ? bank.maxFinancingPct : 90;
  const defPrima =
    typeof bank.defaultPrimaPct === 'number'
      ? bank.defaultPrimaPct
      : typeof bank.defaultFinancingPct === 'number'
      ? Math.max(0, 100 - bank.defaultFinancingPct)
      : 10;

  let options: number[];
  if (maxFin >= 100) {
    options = [0, 10, 20];
  } else if (maxFin >= 90) {
    options = [10, 20];
  } else {
    options = [20];
  }

  if (!options.includes(defPrima)) {
    options = [defPrima, ...options];
  }

  return {
    defaultPrimaPct: defPrima,
    opcionesPrimaPublica: Array.from(new Set(options)).sort((a, b) => a - b),
    primaSugeridaPersonalizadaPct: null,
    permitirCalculoMontoSuperior: true,
  };
}

export function normalizeFinancingConditions(
  raw?: PropertyFinancingConditions | null,
  bankCode?: string
): Required<PropertyFinancingConditions> {
  const presets = getBankDefaultPresets(bankCode);
  if (!raw || typeof raw !== 'object') {
    return {
      primaPorDefectoPct: presets.defaultPrimaPct,
      opcionesPrimaPublica: presets.opcionesPrimaPublica,
      primaSugeridaPersonalizadaPct: null,
      permitirCalculoMontoSuperior: true,
    };
  }

  const customPct =
    typeof raw.primaSugeridaPersonalizadaPct === 'number' && Number.isFinite(raw.primaSugeridaPersonalizadaPct)
      ? clampPrimaPct(raw.primaSugeridaPersonalizadaPct, 0, 90)
      : null;

  const defPct =
    typeof raw.primaPorDefectoPct === 'number' && Number.isFinite(raw.primaPorDefectoPct)
      ? clampPrimaPct(raw.primaPorDefectoPct, 0, 90)
      : customPct !== null
      ? customPct
      : presets.defaultPrimaPct;

  const baseOpts = Array.isArray(raw.opcionesPrimaPublica) && raw.opcionesPrimaPublica.length > 0
    ? raw.opcionesPrimaPublica
        .filter((n) => typeof n === 'number' && Number.isFinite(n))
        .map((n) => clampPrimaPct(n, 0, 90))
    : [...presets.opcionesPrimaPublica];

  if (!baseOpts.includes(defPct)) {
    baseOpts.push(defPct);
  }
  if (customPct !== null && !baseOpts.includes(customPct)) {
    baseOpts.push(customPct);
  }

  return {
    primaPorDefectoPct: defPct,
    opcionesPrimaPublica: Array.from(new Set(baseOpts)).sort((a, b) => a - b),
    primaSugeridaPersonalizadaPct: customPct,
    permitirCalculoMontoSuperior: raw.permitirCalculoMontoSuperior !== false,
  };
}

export function resolvePublicFinancingOptions(
  property?: Partial<Property> | null,
  activeBankCode?: string
): {
  defaultPrimaPct: number;
  quickPrimaOptions: number[];
  minAllowedPrimaPct: number;
  suggestedCustomPrimaPct: number | null;
  allowHigherAmount: boolean;
  isBankLocked: boolean;
  activeBank: BankRate;
  termYears: number;
} {
  const rawPropBank = property?.bancoFinanciamiento;
  const normalizedPropBank = normalizeBankCode(rawPropBank);
  const isBankLocked = Boolean(
    normalizedPropBank &&
      normalizedPropBank !== 'TODOS' &&
      normalizedPropBank !== 'SOLO_CONTADO'
  );

  const effectiveBankCode = isBankLocked
    ? normalizedPropBank
    : normalizeBankCode(activeBankCode && activeBankCode !== 'TODOS' ? activeBankCode : BANK_RATES[0].code);

  const activeBank = findBankRateByCode(effectiveBankCode);
  const bankMinPrima = getBankMinPrimaPct(activeBank);
  const termYears = typeof activeBank.maxTermYears === 'number' && activeBank.maxTermYears > 0 ? activeBank.maxTermYears : 30;

  const hasCustomAdvisorConfig = Boolean(
    property?.condicionesFinanciamiento &&
      (typeof property.condicionesFinanciamiento.primaPorDefectoPct === 'number' ||
        (Array.isArray(property.condicionesFinanciamiento.opcionesPrimaPublica) &&
          property.condicionesFinanciamiento.opcionesPrimaPublica.length > 0) ||
        typeof property.condicionesFinanciamiento.primaSugeridaPersonalizadaPct === 'number')
  );

  if (!hasCustomAdvisorConfig) {
    const bankPresets = getBankDefaultPresets(effectiveBankCode);
    return {
      defaultPrimaPct: bankPresets.defaultPrimaPct,
      quickPrimaOptions: bankPresets.opcionesPrimaPublica,
      minAllowedPrimaPct: bankMinPrima,
      suggestedCustomPrimaPct: null,
      allowHigherAmount: true,
      isBankLocked,
      activeBank,
      termYears,
    };
  }

  const normalizedConfig = normalizeFinancingConditions(property?.condicionesFinanciamiento, normalizedPropBank);

  if (isBankLocked) {
    const quick = normalizedConfig.opcionesPrimaPublica;
    const minQuick = quick.length > 0 ? Math.min(...quick) : normalizedConfig.primaPorDefectoPct;
    return {
      defaultPrimaPct: normalizedConfig.primaPorDefectoPct,
      quickPrimaOptions: quick,
      minAllowedPrimaPct: Math.min(minQuick, normalizedConfig.primaPorDefectoPct),
      suggestedCustomPrimaPct: normalizedConfig.primaSugeridaPersonalizadaPct,
      allowHigherAmount: normalizedConfig.permitirCalculoMontoSuperior,
      isBankLocked: true,
      activeBank,
      termYears,
    };
  }

  // Modo Libre Elección ("TODOS"): respetar el mínimo del banco seleccionado actualmente por el cliente
  // manteniendo las opciones configuradas por el asesor que sean compatibles con ese banco.
  let filteredOptions = normalizedConfig.opcionesPrimaPublica.filter((pct) => pct >= bankMinPrima);
  if (filteredOptions.length === 0) {
    filteredOptions = [bankMinPrima];
  }
  const uniqueSorted = Array.from(new Set(filteredOptions)).sort((a, b) => a - b);
  const effectiveDefault =
    normalizedConfig.primaPorDefectoPct >= bankMinPrima
      ? normalizedConfig.primaPorDefectoPct
      : uniqueSorted[0];

  return {
    defaultPrimaPct: effectiveDefault,
    quickPrimaOptions: uniqueSorted,
    minAllowedPrimaPct: bankMinPrima,
    suggestedCustomPrimaPct: normalizedConfig.primaSugeridaPersonalizadaPct,
    allowHigherAmount: normalizedConfig.permitirCalculoMontoSuperior,
    isBankLocked: false,
    activeBank,
    termYears,
  };
}
