import React, { useState, useEffect } from 'react';
import {
  COSTA_RICA_PROVINCIAS,
  COSTA_RICA_GEO,
  getCantonesForProvincia,
  getDistritosForCanton,
  CostaRicaProvincia,
} from '../../data/costaRicaGeography';

interface CostaRicaGeoSelectorProps {
  provincia: string;
  canton: string;
  distrito: string;
  onChange: (geo: { provincia: string; canton: string; distrito: string }) => void;
  theme?: 'dark' | 'glass';
  className?: string;
}

export const CostaRicaGeoSelector: React.FC<CostaRicaGeoSelectorProps> = ({
  provincia,
  canton,
  distrito,
  onChange,
  theme = 'dark',
  className = '',
}) => {
  // Ensure valid province
  const currentProvincia = (COSTA_RICA_PROVINCIAS.includes(provincia as CostaRicaProvincia)
    ? provincia
    : 'San José') as CostaRicaProvincia;

  const availableCantones = getCantonesForProvincia(currentProvincia);
  const isCantonInList = availableCantones.includes(canton);
  const [customCantonMode, setCustomCantonMode] = useState(!isCantonInList && Boolean(canton));
  const [customCantonValue, setCustomCantonValue] = useState(!isCantonInList ? canton : '');

  const currentCanton = customCantonMode
    ? customCantonValue
    : isCantonInList
    ? canton
    : availableCantones[0] || '';

  const availableDistritos = getDistritosForCanton(currentProvincia, currentCanton);
  const isDistritoInList = availableDistritos.includes(distrito);
  const [customDistritoMode, setCustomDistritoMode] = useState(!isDistritoInList && Boolean(distrito));
  const [customDistritoValue, setCustomDistritoValue] = useState(!isDistritoInList ? distrito : '');

  // Keep state in sync if parent changes values externally
  useEffect(() => {
    if (!availableCantones.includes(canton) && canton) {
      setCustomCantonMode(true);
      setCustomCantonValue(canton);
    } else if (availableCantones.includes(canton)) {
      setCustomCantonMode(false);
    }
  }, [canton, availableCantones]);

  useEffect(() => {
    if (!availableDistritos.includes(distrito) && distrito) {
      setCustomDistritoMode(true);
      setCustomDistritoValue(distrito);
    } else if (availableDistritos.includes(distrito)) {
      setCustomDistritoMode(false);
    }
  }, [distrito, availableDistritos]);

  // Province change handler
  const handleProvinciaChange = (newProv: string) => {
    const nextCantones = getCantonesForProvincia(newProv);
    const nextCanton = nextCantones[0] || '';
    const nextDistritos = getDistritosForCanton(newProv, nextCanton);
    const nextDistrito = nextDistritos[0] || '';

    setCustomCantonMode(false);
    setCustomCantonValue('');
    setCustomDistritoMode(false);
    setCustomDistritoValue('');

    onChange({
      provincia: newProv,
      canton: nextCanton,
      distrito: nextDistrito,
    });
  };

  // Canton change handler
  const handleCantonSelect = (selectedVal: string) => {
    if (selectedVal === '__OTRO__') {
      setCustomCantonMode(true);
      setCustomCantonValue('');
      onChange({
        provincia: currentProvincia,
        canton: '',
        distrito: '',
      });
    } else {
      setCustomCantonMode(false);
      setCustomCantonValue('');
      const nextDistritos = getDistritosForCanton(currentProvincia, selectedVal);
      const nextDistrito = nextDistritos[0] || '';
      setCustomDistritoMode(false);
      setCustomDistritoValue('');

      onChange({
        provincia: currentProvincia,
        canton: selectedVal,
        distrito: nextDistrito,
      });
    }
  };

  // Custom Canton text handler
  const handleCustomCantonText = (text: string) => {
    setCustomCantonValue(text);
    onChange({
      provincia: currentProvincia,
      canton: text,
      distrito: customDistritoMode ? customDistritoValue : distrito,
    });
  };

  // District change handler
  const handleDistritoSelect = (selectedVal: string) => {
    if (selectedVal === '__OTRO__') {
      setCustomDistritoMode(true);
      setCustomDistritoValue('');
      onChange({
        provincia: currentProvincia,
        canton: currentCanton,
        distrito: '',
      });
    } else {
      setCustomDistritoMode(false);
      setCustomDistritoValue('');
      onChange({
        provincia: currentProvincia,
        canton: currentCanton,
        distrito: selectedVal,
      });
    }
  };

  // Custom District text handler
  const handleCustomDistritoText = (text: string) => {
    setCustomDistritoValue(text);
    onChange({
      provincia: currentProvincia,
      canton: currentCanton,
      distrito: text,
    });
  };

  const isGlass = theme === 'glass';
  const selectBg = isGlass
    ? 'bg-[var(--bg-surface-raised)] border-[var(--border-subtle)] text-[var(--text-primary)]'
    : 'bg-[#0A0A0A] border-white/15 text-white';

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {/* 1. Provincia */}
        <div>
          <label className="block text-[10px] font-medium text-white/50 mb-0.5">
            1. Provincia
          </label>
          <select
            value={currentProvincia}
            onChange={(e) => handleProvinciaChange(e.target.value)}
            className={`w-full border rounded-lg p-1.5 text-xs focus:border-[#D4AF37] outline-none cursor-pointer ${selectBg}`}
          >
            {COSTA_RICA_PROVINCIAS.map((p) => (
              <option key={p} value={p} className="bg-[#121212] text-white">
                {p}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Cantón */}
        <div>
          <label className="block text-[10px] font-medium text-white/50 mb-0.5">
            2. Cantón ({currentProvincia})
          </label>
          <select
            value={customCantonMode ? '__OTRO__' : currentCanton}
            onChange={(e) => handleCantonSelect(e.target.value)}
            className={`w-full border rounded-lg p-1.5 text-xs focus:border-[#D4AF37] outline-none cursor-pointer ${selectBg}`}
          >
            {availableCantones.map((c) => (
              <option key={c} value={c} className="bg-[#121212] text-white">
                {c}
              </option>
            ))}
            <option value="__OTRO__" className="bg-[#121212] text-[#D4AF37] font-semibold">
              ✏️ Otro cantón / Especificar...
            </option>
          </select>
        </div>

        {/* 3. Distrito */}
        <div>
          <label className="block text-[10px] font-medium text-white/50 mb-0.5">
            3. Distrito ({currentCanton || 'Cantón'})
          </label>
          <select
            value={customDistritoMode ? '__OTRO__' : distrito}
            onChange={(e) => handleDistritoSelect(e.target.value)}
            className={`w-full border rounded-lg p-1.5 text-xs focus:border-[#D4AF37] outline-none cursor-pointer ${selectBg}`}
          >
            {availableDistritos.map((d) => (
              <option key={d} value={d} className="bg-[#121212] text-white">
                {d}
              </option>
            ))}
            <option value="__OTRO__" className="bg-[#121212] text-[#D4AF37] font-semibold">
              ✏️ Otro distrito / Especificar...
            </option>
          </select>
        </div>
      </div>

      {/* Inputs auxiliares si el usuario seleccionó "Otro / Especificar" */}
      {(customCantonMode || customDistritoMode) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 animate-in fade-in duration-150">
          {customCantonMode && (
            <div>
              <label className="block text-[9px] text-[#D4AF37] mb-0.5">
                Especificar Cantón Personalizado:
              </label>
              <input
                type="text"
                value={customCantonValue}
                onChange={(e) => handleCustomCantonText(e.target.value)}
                placeholder="Nombre del cantón..."
                className={`w-full border rounded-lg p-1.5 text-xs focus:border-[#D4AF37] outline-none ${selectBg}`}
              />
            </div>
          )}
          {customDistritoMode && (
            <div>
              <label className="block text-[9px] text-[#D4AF37] mb-0.5">
                Especificar Distrito / Poblado Personalizado:
              </label>
              <input
                type="text"
                value={customDistritoValue}
                onChange={(e) => handleCustomDistritoText(e.target.value)}
                placeholder="Nombre del distrito / vecindario..."
                className={`w-full border rounded-lg p-1.5 text-xs focus:border-[#D4AF37] outline-none ${selectBg}`}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
