import React from 'react';
import { Landmark, Percent, Sparkles, Check } from 'lucide-react';
import { BANK_RATES } from '../../data/initialData';
import { PropertyFinancingConditions } from '../../types';
import {
  clampPrimaPct,
  findBankRateByCode,
  formatPctClean,
  getBankDefaultPresets,
  normalizeBankCode,
  normalizeFinancingConditions,
} from '../../utils/bankFinancingUtils';

interface CrmBankFinancingConfigSectionProps {
  bancoFinanciamiento: string;
  onChangeBanco: (nextBankCode: string) => void;
  condicionesFinanciamiento: PropertyFinancingConditions;
  onChangeCondiciones: (next: PropertyFinancingConditions) => void;
  label?: string;
}

export const CrmBankFinancingConfigSection: React.FC<CrmBankFinancingConfigSectionProps> = ({
  bancoFinanciamiento,
  onChangeBanco,
  condicionesFinanciamiento,
  onChangeCondiciones,
  label = 'Entidad Bancaria',
}) => {
  const normalizedBank = normalizeBankCode(bancoFinanciamiento);
  const isAllBanks = !normalizedBank || normalizedBank === 'TODOS' || normalizedBank === 'SOLO_CONTADO';
  const selectedBank = !isAllBanks ? findBankRateByCode(normalizedBank) : null;

  const normalizedCond = normalizeFinancingConditions(condicionesFinanciamiento, normalizedBank);
  const currentDefaultPrima = normalizedCond.primaPorDefectoPct;
  const currentSuggestedCustom = normalizedCond.primaSugeridaPersonalizadaPct;
  const currentPublicOptions = normalizedCond.opcionesPrimaPublica;

  const isCustomDefault =
    currentDefaultPrima !== 0 && currentDefaultPrima !== 10 && currentDefaultPrima !== 20;

  const [customDraft, setCustomDraft] = React.useState<string>(() => {
    if (typeof currentSuggestedCustom === 'number') return formatPctClean(currentSuggestedCustom);
    if (isCustomDefault) return formatPctClean(currentDefaultPrima);
    return '15';
  });

  React.useEffect(() => {
    if (typeof currentSuggestedCustom === 'number') {
      setCustomDraft(formatPctClean(currentSuggestedCustom));
    } else if (isCustomDefault) {
      setCustomDraft(formatPctClean(currentDefaultPrima));
    }
  }, [currentSuggestedCustom, currentDefaultPrima, isCustomDefault]);

  const handleBankSelectChange = (nextCode: string) => {
    onChangeBanco(nextCode);
    const presets = getBankDefaultPresets(nextCode);
    onChangeCondiciones({
      primaPorDefectoPct: presets.defaultPrimaPct,
      opcionesPrimaPublica: presets.opcionesPrimaPublica,
      primaSugeridaPersonalizadaPct: currentSuggestedCustom,
      permitirCalculoMontoSuperior: normalizedCond.permitirCalculoMontoSuperior,
    });
  };

  const handleSelectDefaultPrima = (pct: number) => {
    const safePct = clampPrimaPct(pct, 0, 90);
    const nextOptions = Array.from(new Set([...currentPublicOptions, safePct])).sort((a, b) => a - b);
    onChangeCondiciones({
      ...normalizedCond,
      primaPorDefectoPct: safePct,
      opcionesPrimaPublica: nextOptions,
    });
  };

  const handleApplyCustomSuggested = (rawVal: string, setAsDefault: boolean = true) => {
    setCustomDraft(rawVal);
    if (rawVal.trim() === '') {
      const fallbackDefault = currentPublicOptions.find((p) => p === 10 || p === 20) ?? 20;
      onChangeCondiciones({
        ...normalizedCond,
        primaSugeridaPersonalizadaPct: null,
        primaPorDefectoPct:
          isCustomDefault || currentDefaultPrima === currentSuggestedCustom
            ? fallbackDefault
            : currentDefaultPrima,
        opcionesPrimaPublica: currentPublicOptions.filter((p) => p !== currentSuggestedCustom),
      });
      return;
    }

    const parsed = parseFloat(rawVal);
    if (!Number.isFinite(parsed)) return;
    const clamped = clampPrimaPct(parsed, 0, 90);

    const withoutOldCustom = currentPublicOptions.filter(
      (p) => p === 0 || p === 10 || p === 20 || p !== currentSuggestedCustom
    );
    const nextOptions = Array.from(new Set([...withoutOldCustom, clamped])).sort((a, b) => a - b);

    onChangeCondiciones({
      ...normalizedCond,
      primaSugeridaPersonalizadaPct: clamped,
      primaPorDefectoPct: setAsDefault ? clamped : normalizedCond.primaPorDefectoPct,
      opcionesPrimaPublica: nextOptions,
    });
  };

  const togglePublicQuickOption = (pct: number) => {
    const exists = currentPublicOptions.includes(pct);
    if (exists) {
      // Nunca dejar vacío el listado ni quitar la opción actualmente marcada por defecto sin reasignarla
      if (currentPublicOptions.length <= 1) return;
      const filtered = currentPublicOptions.filter((p) => p !== pct);
      onChangeCondiciones({
        ...normalizedCond,
        opcionesPrimaPublica: filtered,
        primaPorDefectoPct:
          currentDefaultPrima === pct ? filtered[0] : currentDefaultPrima,
      });
    } else {
      onChangeCondiciones({
        ...normalizedCond,
        opcionesPrimaPublica: [...currentPublicOptions, pct].sort((a, b) => a - b),
      });
    }
  };

  const selectableChipValues: number[] = Array.from(
    new Set([
      0,
      10,
      20,
      ...(typeof currentSuggestedCustom === 'number' ? [currentSuggestedCustom] : []),
    ])
  ).sort((a, b) => a - b);

  return (
    <div className="space-y-2.5 pt-1.5 border-t border-white/10">
      {/* Selector de Entidad Bancaria */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <span className="text-[10px] text-white/70 shrink-0 flex items-center gap-1 font-medium">
          <Landmark className="w-3 h-3 text-[#D4AF37]" />
          <span>{label}:</span>
        </span>
        <select
          value={isAllBanks ? 'TODOS' : normalizedBank}
          onChange={(e) => handleBankSelectChange(e.target.value)}
          className="flex-1 bg-[#121212] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-[#D4AF37] outline-none cursor-pointer"
        >
          <option value="TODOS">Libre Elección (Todos los Bancos en Ficha Pública)</option>
          {BANK_RATES.map((bank) => (
            <option key={bank.code} value={bank.code}>
              {bank.name} — {bank.financingRangeLabel || '80%-90% Financ.'} (~{(bank.rateUsd || bank.rate).toFixed(2)}% USD)
            </option>
          ))}
        </select>
      </div>

      {/* Tarjeta de condiciones del banco + configuración de % Prima por defecto y % sugerible */}
      <div className="bg-[#0B0B0D] border border-white/10 rounded-xl p-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
          <span className="text-white/80 font-semibold flex items-center gap-1">
            <Percent className="w-3 h-3 text-[#D4AF37]" />
            <span>Prima / Financiamiento por Defecto en Web Pública:</span>
          </span>
          {selectedBank ? (
            <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F3E5AB] font-mono text-[10px]">
              {selectedBank.financingRangeLabel} · Hasta {selectedBank.maxTermYears || 30} años
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono text-[10px]">
              Multi-banco (según entidad elegida)
            </span>
          )}
        </div>

        {/* Botones rápidos de % por defecto (0%, 10%, 20% + % Sugerido Personalizado) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
          {[
            { pct: 0, title: '0% Prima', sub: '100% Financ.' },
            { pct: 10, title: '10% Prima', sub: '90% Financ.' },
            { pct: 20, title: '20% Prima', sub: '80% Financ.' },
          ].map((preset) => {
            const isDef = currentDefaultPrima === preset.pct;
            return (
              <button
                key={preset.pct}
                type="button"
                onClick={() => handleSelectDefaultPrima(preset.pct)}
                className={`px-2 py-1.5 rounded-lg border text-left transition cursor-pointer ${
                  isDef
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3E5AB] shadow-sm'
                    : 'bg-[#141416] border-white/10 text-white/65 hover:text-white hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{preset.title}</span>
                  {isDef && <span className="text-[9px] text-[#D4AF37]">★</span>}
                </div>
                <span className="text-[9px] opacity-75 block">{preset.sub}</span>
              </button>
            );
          })}

          {/* Bloque de % Sugerible Personalizado */}
          <div
            className={`px-2 py-1 rounded-lg border transition ${
              isCustomDefault || (typeof currentSuggestedCustom === 'number' && currentDefaultPrima === currentSuggestedCustom)
                ? 'bg-emerald-500/15 border-emerald-400/70'
                : 'bg-[#141416] border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-[9px] font-bold text-emerald-300 mb-0.5">
              <span className="flex items-center gap-0.5">
                <Sparkles className="w-2.5 h-2.5" />
                <span>% Sugerible</span>
              </span>
              <span className="font-mono text-white/60">
                Fin: {formatPctClean(100 - (parseFloat(customDraft || '15') || 0))}%
              </span>
            </div>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={0}
                max={90}
                step="0.5"
                value={customDraft}
                onChange={(e) => handleApplyCustomSuggested(e.target.value, true)}
                placeholder="Ej: 15"
                className="w-full bg-black/60 border border-white/15 rounded px-1.5 py-0.5 text-[11px] font-mono text-white focus:border-emerald-400 outline-none"
                title="Porcentaje de prima sugerido por el asesor (se fija por defecto)"
              />
              <span className="text-[10px] font-bold text-white/70">%</span>
            </div>
          </div>
        </div>

        {/* Chips de opciones visibles para el cliente en la ficha pública */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5 text-[10px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-white/55">Botones visibles en Web:</span>
            {selectableChipValues.map((pct) => {
              const enabled = currentPublicOptions.includes(pct);
              const isDef = currentDefaultPrima === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => togglePublicQuickOption(pct)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] transition cursor-pointer ${
                    enabled
                      ? isDef
                        ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#F3E5AB] font-bold'
                        : 'bg-white/10 border-white/30 text-white font-semibold'
                      : 'bg-transparent border-white/10 text-white/40 hover:text-white/75'
                  }`}
                  title={
                    enabled
                      ? 'Clic para ocultar este botón rápido (salvo que sea el único activo)'
                      : 'Clic para incluir este botón rápido en la ficha pública'
                  }
                >
                  {enabled && <Check className="w-2.5 h-2.5" />}
                  <span>{formatPctClean(pct)}%</span>
                  {isDef && <span className="text-[8px] uppercase text-[#D4AF37]">(Def)</span>}
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-1.5 text-[10px] text-emerald-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={normalizedCond.permitirCalculoMontoSuperior !== false}
              onChange={(e) =>
                onChangeCondiciones({
                  ...normalizedCond,
                  permitirCalculoMontoSuperior: e.target.checked,
                })
              }
              className="accent-emerald-500 rounded"
            />
            <span>Permitir monto o % superior en web</span>
          </label>
        </div>
      </div>
    </div>
  );
};
