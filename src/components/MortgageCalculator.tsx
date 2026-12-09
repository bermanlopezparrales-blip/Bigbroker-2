import React, { useState, useMemo, useEffect } from 'react';
import { Calculator, ArrowRightLeft, RefreshCw, CheckCircle2, ShieldCheck, Info } from 'lucide-react';
import { BANK_RATES } from '../data/initialData';
import { getUsdToCrcRate, ExchangeRateData, formatUSD, formatCRC } from '../services/currency';
import { useLanguage } from '../context/LanguageContext';
import { formatPctClean, getBankMinPrimaPct } from '../utils/bankFinancingUtils';

interface MortgageCalculatorProps {
  initialPrice?: number;
}

type CurrencyMode = 'USD' | 'CRC';
type DownPaymentMode = '0' | '10' | '20' | 'custom';

export const MortgageCalculator: React.FC<MortgageCalculatorProps> = ({
  initialPrice = 250000,
}) => {
  const { language, t } = useLanguage();
  const isEn = language === 'en';

  const [currency, setCurrency] = useState<CurrencyMode>('USD');
  const [propertyPrice, setPropertyPrice] = useState<number>(initialPrice);
  const [selectedBankIndex, setSelectedBankIndex] = useState<number>(0);
  
  // Variable down payment: 10%, 20%, or custom greater amount
  const [downPaymentMode, setDownPaymentMode] = useState<DownPaymentMode>('20');
  const [customDownPaymentPercent, setCustomDownPaymentPercent] = useState<number>(25);
  const [customDownPaymentAmount, setCustomDownPaymentAmount] = useState<string>('');

  // Automatic daily exchange rate state
  const [exchangeData, setExchangeData] = useState<ExchangeRateData>({
    rate: 455.00,
    date: isEn ? 'Today' : 'Hoy',
    source: 'BAC San José (Venta)',
    isLive: false,
    lastUpdated: Date.now(),
  });
  const [loadingRate, setLoadingRate] = useState<boolean>(true);

  // Fetch updated daily exchange rate automatically on mount
  const fetchRate = async (force: boolean = false) => {
    setLoadingRate(true);
    try {
      const data = await getUsdToCrcRate(force);
      setExchangeData(data);
    } catch (err) {
      console.error('Error cargando tipo de cambio:', err);
    } finally {
      setLoadingRate(false);
    }
  };

  useEffect(() => {
    fetchRate(false);
  }, []);

  const rate = exchangeData.rate || 455.00;

  // Handle switching currency with automatic conversion of current property price
  const handleCurrencyChange = (newCurrency: CurrencyMode) => {
    if (newCurrency === currency) return;

    if (newCurrency === 'CRC') {
      // USD -> CRC
      const converted = Math.round((propertyPrice * rate) / 50000) * 50000;
      setPropertyPrice(converted);
      if (customDownPaymentAmount) {
        const customNum = parseFloat(customDownPaymentAmount);
        if (!isNaN(customNum)) {
          setCustomDownPaymentAmount(String(Math.round(customNum * rate)));
        }
      }
    } else {
      // CRC -> USD
      const converted = Math.round(propertyPrice / rate / 1000) * 1000;
      setPropertyPrice(converted);
      if (customDownPaymentAmount) {
        const customNum = parseFloat(customDownPaymentAmount);
        if (!isNaN(customNum)) {
          setCustomDownPaymentAmount(String(Math.round(customNum / rate)));
        }
      }
    }
    setCurrency(newCurrency);
  };

  const selectedBank = BANK_RATES[selectedBankIndex] || BANK_RATES[0];
  const minBankPrimaPct = getBankMinPrimaPct(selectedBank);
  const bankTermYears = selectedBank.maxTermYears || 30;
  const activeRatePercent =
    currency === 'USD'
      ? selectedBank.rateUsd || selectedBank.rate
      : selectedBank.rateCrc || 9.80;

  const {
    effectiveDownPaymentPercent,
    downPayment,
    principal,
    monthlyPayment,
    closingCosts,
    totalInvestment,
    altDownPayment,
    altPrincipal,
    altMonthlyPayment,
    altClosingCosts,
    altTotalInvestment,
  } = useMemo(() => {
    const total = Number(propertyPrice) || 0;
    const minDpAmount = (total * minBankPrimaPct) / 100;

    let dp = 0;
    let effPercent = Math.max(minBankPrimaPct, 20);

    if (downPaymentMode === '0') {
      effPercent = minBankPrimaPct;
      dp = (total * effPercent) / 100;
    } else if (downPaymentMode === '10') {
      effPercent = Math.max(minBankPrimaPct, 10);
      dp = (total * effPercent) / 100;
    } else if (downPaymentMode === '20') {
      effPercent = Math.max(minBankPrimaPct, 20);
      dp = (total * effPercent) / 100;
    } else {
      if (customDownPaymentAmount.trim() !== '') {
        const amt = parseFloat(customDownPaymentAmount);
        if (!isNaN(amt) && amt >= 0 && total > 0) {
          dp = Math.max(minDpAmount, Math.min(total, amt));
          effPercent = (dp / total) * 100;
        } else {
          effPercent = Math.max(minBankPrimaPct, customDownPaymentPercent || 25);
          dp = (total * effPercent) / 100;
        }
      } else {
        effPercent = Math.max(
          minBankPrimaPct,
          Number.isFinite(customDownPaymentPercent) ? customDownPaymentPercent : 25
        );
        dp = (total * effPercent) / 100;
      }
    }

    const loanAmount = Math.max(0, total - dp);

    const annualRate = activeRatePercent / 100;
    const monthlyRate = annualRate / 12;
    const numPayments = bankTermYears * 12;

    let monthly = 0;
    if (loanAmount > 0 && monthlyRate > 0) {
      monthly =
        (loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, numPayments))) /
        (Math.pow(1 + monthlyRate, numPayments) - 1);
    }

    // Costa Rica official legal, transfer & registry costs ~3.7%
    const closing = total * 0.037;

    // DATO PRINCIPAL: Total de Inversión Requerida (Valor Inmueble + Gastos Legales y Traspaso)
    const investment = total + closing;

    // Equivalents in alternate currency
    const isUSD = currency === 'USD';
    const altDp = isUSD ? dp * rate : dp / rate;
    const altLoan = isUSD ? loanAmount * rate : loanAmount / rate;
    const altMonthly = isUSD ? monthly * rate : monthly / rate;
    const altClosing = isUSD ? closing * rate : closing / rate;
    const altInvestment = isUSD ? investment * rate : investment / rate;

    return {
      effectiveDownPaymentPercent: effPercent,
      downPayment: Math.round(dp),
      principal: Math.round(loanAmount),
      monthlyPayment: Math.round(monthly),
      closingCosts: Math.round(closing),
      totalInvestment: Math.round(investment),
      altDownPayment: Math.round(altDp),
      altPrincipal: Math.round(altLoan),
      altMonthlyPayment: Math.round(altMonthly),
      altClosingCosts: Math.round(altClosing),
      altTotalInvestment: Math.round(altInvestment),
    };
  }, [
    propertyPrice,
    downPaymentMode,
    customDownPaymentPercent,
    customDownPaymentAmount,
    activeRatePercent,
    minBankPrimaPct,
    bankTermYears,
    currency,
    rate,
  ]);

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setPropertyPrice(isNaN(val) ? 0 : val);
  };

  // Quick preset buttons based on currency
  const usdPresets = [165000, 250000, 345000, 450000, 690000];
  const crcPresets = [85000000, 125000000, 175000000, 230000000, 350000000];

  return (
    <section className="px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 pt-12 pb-6 w-full" id="calculadora">
      <div
        className="max-w-5xl mx-auto rounded-2xl p-5 sm:p-8 shadow-[var(--card-shadow)] border transition-colors duration-250"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 mb-2">
          <div
            className="p-2 rounded-xl border"
            style={{
              backgroundColor: 'var(--badge-tag-bg)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-primary)',
            }}
          >
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-serif-luxury text-xl font-normal leading-tight" style={{ color: 'var(--text-primary)' }}>
              {isEn ? 'Mortgage & Transfer Simulator' : 'Simulador Hipotecario & Traspaso'}
            </h3>
            <p className="text-[10px] uppercase tracking-[0.15em] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {isEn ? 'Costa Rica Banking Parameters (USD / CRC)' : 'Parámetros Bancarios Costa Rica (USD / CRC)'}
            </p>
          </div>
        </div>

        {/* Currency Switcher Tabs */}
        <div
          className="mt-4 p-1 rounded-xl border flex items-center gap-1"
          style={{
            backgroundColor: 'var(--bg-main)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            id="currency-usd-tab"
            onClick={() => handleCurrencyChange('USD')}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
              currency === 'USD'
                ? 'font-bold shadow-md'
                : 'hover:opacity-80'
            }`}
            style={{
              backgroundColor: currency === 'USD' ? 'var(--accent-primary)' : 'transparent',
              color: currency === 'USD' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
            }}
          >
            <span>{isEn ? 'US Dollars (USD $)' : 'Dólares (USD $)'}</span>
            {currency === 'USD' && <CheckCircle2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            id="currency-crc-tab"
            onClick={() => handleCurrencyChange('CRC')}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
              currency === 'CRC'
                ? 'font-bold shadow-md'
                : 'hover:opacity-80'
            }`}
            style={{
              backgroundColor: currency === 'CRC' ? 'var(--accent-primary)' : 'transparent',
              color: currency === 'CRC' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
            }}
          >
            <span>{isEn ? 'Colones (CRC ₡)' : 'Colones (CRC ₡)'}</span>
            {currency === 'CRC' && <CheckCircle2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Daily Automated Exchange Rate Bar */}
        <div
          className="mt-2.5 px-3 py-2 border rounded-xl flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-surface-raised)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="relative flex h-2 w-2 flex-shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <div className="text-[11px] leading-tight truncate">
              <div className="font-medium flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Daily Rate:' : 'Cambio del día:'}
                </span>
                <span className="font-mono font-bold" style={{ color: 'var(--accent-primary)' }}>1 USD = ₡{rate.toFixed(2)} CRC</span>
              </div>
              <p className="text-[9px] tracking-wide mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? `Ref: ${exchangeData.source || 'BAC San José (Sale)'} • ${exchangeData.date}` : `Ref: ${exchangeData.source || 'BAC San José (Venta)'} • ${exchangeData.date}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="refresh-rate-btn"
            title={isEn ? 'Synchronize daily official exchange rate' : 'Sincronizar tipo de cambio automático del día'}
            disabled={loadingRate}
            onClick={() => fetchRate(true)}
            className="p-1.5 rounded-lg transition flex-shrink-0 cursor-pointer disabled:opacity-50 hover:opacity-80"
            style={{ color: 'var(--text-secondary)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingRate ? 'animate-spin' : ''}`} style={{ color: loadingRate ? 'var(--accent-primary)' : 'inherit' }} />
          </button>
        </div>

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* DATO PRINCIPAL MANDATARIO: TOTAL INVERSIÓN (VALOR + GASTOS DE LEY) */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        <div
          className="mt-4 p-4 rounded-xl border shadow-sm relative overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface-raised)',
            borderColor: 'var(--accent-primary)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span
              className="text-[10px] uppercase font-bold tracking-[0.18em] flex items-center gap-1.5"
              style={{ color: 'var(--accent-primary)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              {isEn ? 'Key Metric • Total Investment Required' : 'Dato Principal • Total Inversión Requerida'}
            </span>
            <span
              className="text-[9px] px-2 py-0.5 rounded-full font-semibold border"
              style={{
                backgroundColor: 'var(--badge-tag-bg)',
                color: 'var(--accent-primary)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {isEn ? 'Value + Closing' : 'Valor + Traspaso'}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center py-2 text-center">
            <span className="text-[11px] mb-0.5" style={{ color: 'var(--text-secondary)' }}>
              {isEn ? 'Total Property Price + Legal & Transfer Fees (3.7%):' : 'Suma Total Inmueble + Gastos Legales y Traspaso (3.7%):'}
            </span>
            <span
              id="calc-total-inversion-principal"
              className="font-serif-luxury text-3xl sm:text-4xl font-light tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {currency === 'USD' ? formatUSD(totalInvestment) : formatCRC(totalInvestment)}
            </span>
            <span className="text-xs font-mono mt-1 font-semibold" style={{ color: 'var(--accent-primary)' }}>
              ≈ {currency === 'USD' ? `${formatCRC(altTotalInvestment)} CRC` : `${formatUSD(altTotalInvestment)} USD`}
            </span>
          </div>

          <div
            className="grid grid-cols-2 gap-2 pt-2 mt-1 border-t text-[10px]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-left">
              <span className="block" style={{ color: 'var(--text-secondary)' }}>{isEn ? 'Property Price:' : 'Valor Inmueble:'}</span>
              <span className="font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                {currency === 'USD' ? formatUSD(propertyPrice) : formatCRC(propertyPrice)}
              </span>
            </div>
            <div className="text-right">
              <span className="block" style={{ color: 'var(--text-secondary)' }}>{isEn ? 'Legal & Closing Fees:' : 'Gastos Legales & Traspaso:'}</span>
              <span className="text-emerald-500 font-mono font-medium">
                + {currency === 'USD' ? formatUSD(closingCosts) : formatCRC(closingCosts)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-3.5 mt-4 text-xs">
          {/* Bank selector */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-[10px] uppercase tracking-[0.2em] font-medium block" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Reference Lending Institution' : 'Entidad Bancaria de Referencia'}
              </label>
              <span className="text-[10px] font-mono font-medium" style={{ color: 'var(--accent-primary)' }}>
                {isEn ? 'Ref rate:' : 'Tasa ref:'} {activeRatePercent.toFixed(2)}% {currency}
              </span>
            </div>
            <select
              id="bank-selector"
              value={selectedBankIndex}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setSelectedBankIndex(idx);
                const nextBank = BANK_RATES[idx] || BANK_RATES[0];
                const nextMin = getBankMinPrimaPct(nextBank);
                if (downPaymentMode !== 'custom') {
                  const cur = Number(downPaymentMode);
                  if (cur < nextMin) {
                    setDownPaymentMode(nextMin <= 0 ? '0' : nextMin <= 10 ? '10' : '20');
                  }
                } else if (customDownPaymentPercent < nextMin) {
                  setCustomDownPaymentPercent(nextMin);
                }
              }}
              className="w-full border rounded-xl py-2.5 px-3 text-xs outline-none transition cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {BANK_RATES.map((bank, index) => {
                const bRate =
                  currency === 'USD'
                    ? bank.rateUsd || bank.rate
                    : bank.rateCrc || 9.80;
                const rangeText = isEn ? (bank.financingRangeLabelEn || '80%-90% Fin.') : (bank.financingRangeLabel || '80%-90% Financ.');
                return (
                  <option key={bank.code} value={index}>
                    {bank.name} · {rangeText} (~{bRate.toFixed(2)}% {currency})
                  </option>
                );
              })}
            </select>
            <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
              <span>{isEn ? (selectedBank.financingRangeLabelEn || 'Mortgage Financing') : (selectedBank.financingRangeLabel || 'Financiamiento Hipotecario')}</span>
              <span>{isEn ? `Up to ${bankTermYears} yrs` : `Hasta ${bankTermYears} años`}</span>
            </div>
          </div>

          {/* Property Amount Field */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-[10px] uppercase tracking-[0.2em] font-medium block" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Property Price' : 'Valor del Inmueble'} ({currency === 'USD' ? '$ USD' : '₡ CRC'})
              </label>
              <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                {currency === 'USD'
                  ? `≈ ${formatCRC(propertyPrice * rate)} CRC`
                  : `≈ ${formatUSD(propertyPrice / rate)} USD`}
              </span>
            </div>
            <input
              id="calc-amount"
              type="number"
              step={currency === 'USD' ? '5000' : '500000'}
              value={propertyPrice === 0 ? '' : propertyPrice}
              onChange={handlePriceChange}
              className="w-full border rounded-xl py-2.5 px-3 text-xs font-mono font-bold outline-none transition"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              placeholder={currency === 'USD' ? '250000' : '125000000'}
            />

            {/* Suggested quick price chips */}
            <div className="flex gap-1.5 mt-2">
              {(currency === 'USD' ? usdPresets : crcPresets).map((amount) => {
                const isSelected = Math.abs(propertyPrice - amount) < 100;
                const label =
                  currency === 'USD'
                    ? `$${(amount / 1000).toFixed(0)}k`
                    : `₡${(amount / 1000000).toFixed(0)}M`;
                return (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setPropertyPrice(amount)}
                    className="flex-1 py-1 text-[10px] rounded-lg transition font-mono border cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-primary)' : 'var(--bg-surface-raised)',
                      borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      color: isSelected ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                      fontWeight: isSelected ? 'bold' : 'normal',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ═════════════════════════════════════════════════════════════════ */}
          {/* PRIMA / ENGANCHE VARIABLE (10%, 20%, o MONTO MAYOR PERSONALIZADO) */}
          {/* ═════════════════════════════════════════════════════════════════ */}
          <div
            className="border p-3.5 rounded-xl space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex justify-between items-center">
              <label className="text-[10px] uppercase tracking-[0.2em] font-medium block" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Down Payment Option' : 'Opción de Prima / Enganche'}
              </label>
              <span className="text-[10px] font-mono font-semibold" style={{ color: 'var(--accent-primary)' }}>
                {isEn ? 'Effective:' : 'Efectiva:'} {effectiveDownPaymentPercent.toFixed(1)}%
              </span>
            </div>

            {/* Dynamic Down Payment buttons aligned to selected bank + Higher Custom Amount */}
            <div
              className="flex flex-wrap gap-1.5 p-1 rounded-xl border text-xs"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {minBankPrimaPct === 0 && (
                <button
                  type="button"
                  id="downpayment-0-btn"
                  onClick={() => setDownPaymentMode('0')}
                  className="flex-1 min-w-[78px] py-2 rounded-lg text-[11px] font-semibold transition cursor-pointer flex flex-col items-center justify-center"
                  style={{
                    backgroundColor: downPaymentMode === '0' ? 'var(--accent-primary)' : 'transparent',
                    color: downPaymentMode === '0' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  <span>{isEn ? '0% Down' : '0% Prima'}</span>
                  <span className="text-[9px] font-normal opacity-80">(100% Fin.)</span>
                </button>
              )}

              {minBankPrimaPct <= 10 && (
                <button
                  type="button"
                  id="downpayment-10-btn"
                  onClick={() => setDownPaymentMode('10')}
                  className="flex-1 min-w-[78px] py-2 rounded-lg text-[11px] font-semibold transition cursor-pointer flex flex-col items-center justify-center"
                  style={{
                    backgroundColor: downPaymentMode === '10' ? 'var(--accent-primary)' : 'transparent',
                    color: downPaymentMode === '10' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  <span>{isEn ? '10% Down' : '10% Prima'}</span>
                  <span className="text-[9px] font-normal opacity-80">(90% Fin.)</span>
                </button>
              )}

              <button
                type="button"
                id="downpayment-20-btn"
                onClick={() => setDownPaymentMode('20')}
                className="flex-1 min-w-[78px] py-2 rounded-lg text-[11px] font-semibold transition cursor-pointer flex flex-col items-center justify-center"
                style={{
                  backgroundColor: downPaymentMode === '20' ? 'var(--accent-primary)' : 'transparent',
                  color: downPaymentMode === '20' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                <span>{isEn ? '20% Down' : '20% Prima'}</span>
                <span className="text-[9px] font-normal opacity-80">(80% Fin.)</span>
              </button>

              <button
                type="button"
                id="downpayment-custom-btn"
                onClick={() => {
                  if (customDownPaymentPercent < minBankPrimaPct) {
                    setCustomDownPaymentPercent(Math.min(90, minBankPrimaPct + 5));
                  }
                  setDownPaymentMode('custom');
                }}
                className="flex-1 min-w-[88px] py-2 rounded-lg text-[11px] font-semibold transition cursor-pointer flex flex-col items-center justify-center"
                style={{
                  backgroundColor: downPaymentMode === 'custom' ? 'var(--accent-primary)' : 'transparent',
                  color: downPaymentMode === 'custom' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                <span>{isEn ? `Higher (+${minBankPrimaPct}%)` : `Mayor (+${minBankPrimaPct}%)`}</span>
                <span className="text-[9px] font-normal opacity-80">{isEn ? 'Custom' : 'Personalizado'}</span>
              </button>
            </div>

            {/* If Custom Mode is active: allow entering percentage > bank minimum or cash amount */}
            {downPaymentMode === 'custom' && (
              <div
                className="p-2.5 rounded-xl border space-y-2 animate-in fade-in duration-200"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--accent-primary)',
                }}
              >
                <span className="text-[10px] font-semibold block" style={{ color: 'var(--accent-primary)' }}>
                  {isEn
                    ? `Specify down payment >= ${minBankPrimaPct}% (${selectedBank.name}):`
                    : `Definir prima superior al ${minBankPrimaPct}% (${selectedBank.name}):`}
                </span>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[9px] uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Higher Percentage (%)' : 'Porcentaje Mayor (%)'}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={minBankPrimaPct}
                        max="90"
                        value={customDownPaymentPercent}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          setCustomDownPaymentPercent(isNaN(v) ? minBankPrimaPct : Math.max(minBankPrimaPct, v));
                          setCustomDownPaymentAmount('');
                        }}
                        className="w-full border rounded-lg p-2 text-xs font-mono text-center outline-none"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                        placeholder="Ej: 25, 30, 40"
                      />
                      <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>%</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? `Exact Cash (${currency === 'USD' ? '$' : '₡'})` : `O Monto Exacto (${currency === 'USD' ? '$' : '₡'})`}
                    </label>
                    <input
                      type="number"
                      value={customDownPaymentAmount}
                      onChange={(e) => {
                        setCustomDownPaymentAmount(e.target.value);
                      }}
                      className="w-full border rounded-lg p-2 text-xs font-mono outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                      placeholder={currency === 'USD' ? 'Ej: 75000' : 'Ej: 38000000'}
                    />
                  </div>
                </div>

                <div className="flex gap-1.5 pt-1">
                  {[15, 25, 30, 40, 50]
                    .filter((pct) => pct > minBankPrimaPct)
                    .slice(0, 4)
                    .map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setCustomDownPaymentPercent(pct);
                        setCustomDownPaymentAmount('');
                      }}
                      className="flex-1 py-1 text-[10px] font-mono rounded border transition"
                      style={{
                        backgroundColor: customDownPaymentPercent === pct && !customDownPaymentAmount ? 'var(--badge-tag-bg)' : 'var(--bg-surface)',
                        borderColor: customDownPaymentPercent === pct && !customDownPaymentAmount ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        color: customDownPaymentPercent === pct && !customDownPaymentAmount ? 'var(--accent-primary)' : 'var(--text-secondary)',
                        fontWeight: customDownPaymentPercent === pct && !customDownPaymentAmount ? 'bold' : 'normal',
                      }}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Calculated down payment preview row */}
            <div className="flex justify-between items-center pt-1 text-xs">
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Calculated Down Payment:' : 'Monto de Prima Calculado:'}
              </span>
              <div className="text-right font-mono">
                <span className="font-bold block" style={{ color: 'var(--text-primary)' }}>
                  {currency === 'USD' ? formatUSD(downPayment) : formatCRC(downPayment)}
                </span>
                <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  ≈ {currency === 'USD' ? formatCRC(altDownPayment) : formatUSD(altDownPayment)}
                </span>
              </div>
            </div>
          </div>

          {/* ═════════════════════════════════════════════════════════════════ */}
          {/* RESUMEN DETALLADO: MONTO A FINANCIAR & CUOTA ESTIMADA */}
          {/* ═════════════════════════════════════════════════════════════════ */}
          <div
            className="rounded-xl p-3.5 border space-y-3"
            style={{
              backgroundColor: 'var(--bg-main)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {/* Cuota Mensual Estimada */}
            <div className="flex justify-between items-start pb-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <span className="text-xs tracking-wide block" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Estimated monthly payment:' : 'Cuota mensual estimada:'}
                </span>
                <span className="text-[10px] font-mono mt-0.5 block" style={{ color: 'var(--text-secondary)' }}>
                  {currency === 'USD'
                    ? `≈ ${formatCRC(altMonthlyPayment)} CRC ${isEn ? '/ mo' : '/ mes'}`
                    : `≈ ${formatUSD(altMonthlyPayment)} USD ${isEn ? '/ mo' : '/ mes'}`}
                </span>
              </div>
              <div className="text-right">
                <span
                  id="monthly-payment-display"
                  className="font-serif-luxury text-2xl font-light text-emerald-500 block leading-tight"
                >
                  {currency === 'USD'
                    ? formatUSD(monthlyPayment)
                    : formatCRC(monthlyPayment)}
                </span>
                <span className="text-[10px] font-sans font-normal" style={{ color: 'var(--text-secondary)' }}>
                  {currency} {isEn ? `/ mo (${bankTermYears}-year term)` : `/ mes (${bankTermYears} años plazo)`}
                </span>
              </div>
            </div>

            {/* SIEMPRE MANTENER MONTO A FINANCIAR */}
            <div className="flex justify-between items-center py-1 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <span className="text-[11px] font-semibold block" style={{ color: 'var(--text-primary)' }}>
                  {isEn ? 'Total Loan to Finance (Mortgage Amount):' : 'Monto Total a Financiar (Préstamo Hipotecario):'}
                </span>
                <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  {formatPctClean(Math.max(0, 100 - effectiveDownPaymentPercent))}% {isEn ? 'of property value' : 'del valor del inmueble'}
                </span>
              </div>
              <div className="text-right font-mono">
                <span id="principal-amount-display" className="text-sm font-bold block" style={{ color: 'var(--accent-primary)' }}>
                  {currency === 'USD' ? formatUSD(principal) : formatCRC(principal)}
                </span>
                <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  ≈ {currency === 'USD' ? formatCRC(altPrincipal) : formatUSD(altPrincipal)}
                </span>
              </div>
            </div>

            {/* Gastos Legales & Traspaso */}
            <div className="flex justify-between items-center text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              <div>
                <span className="block font-medium" style={{ color: 'var(--text-primary)' }}>
                  {isEn ? 'Estimated Legal & Transfer Fees (~3.7%):' : 'Gastos Legales & Traspaso Estimados (~3.7%):'}
                </span>
                <span className="text-[9px] font-light" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Fiscal stamps, National Registry and official notary fees' : 'Timbres fiscales, Registro Nacional y notariado oficial'}
                </span>
              </div>
              <div className="text-right font-mono">
                <span id="closing-costs-display" className="font-semibold block" style={{ color: 'var(--text-primary)' }}>
                  {currency === 'USD'
                    ? `${formatUSD(closingCosts)} USD`
                    : `${formatCRC(closingCosts)} CRC`}
                </span>
                <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                  ≈ {currency === 'USD' ? formatCRC(altClosingCosts) : formatUSD(altClosingCosts)}
                </span>
              </div>
            </div>

            {/* Nota Regulatoria y Seguros */}
            <div className="pt-2 border-t space-y-1.5 text-[10px] font-light leading-relaxed" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <div className="flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
                <span>
                  {isEn
                    ? 'Insurance policies (life, unemployment, and hazard coverage) will be included upon formal quotation with your preferred lending institution.'
                    : 'El dato de seguros (pólizas de vida, desempleo e incendio) se incluye al realizar la cotización formal con el banco de su preferencia.'}
                </span>
              </div>
              <p>
                {isEn
                  ? `* Reference calculation with estimated interest rate from ${selectedBank.name}. Notarial and registry fees comply with official Costa Rican tariff laws.`
                  : `* Cálculo referencial con tasa estimada según la entidad bancaria elegida (${selectedBank.name}). Aranceles notariales y registrales sujetos a la tabla arancelaria oficial de Costa Rica.`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
