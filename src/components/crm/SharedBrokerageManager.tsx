import React, { useState, useMemo } from 'react';
import {
  Users,
  Handshake,
  Plus,
  Trash2,
  DollarSign,
  Percent,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  Building2,
  Shield,
  Phone,
  Mail,
  RefreshCw,
  Coins,
} from 'lucide-react';
import { SharedBrokerPartner, ClientRecord } from '../../types';
import { buildWhatsAppUrl, formatPhoneDisplay } from '../../utils/phoneUtils';
import { DirectoryContactPickerModal } from './DirectoryContactPickerModal';

interface SharedBrokerageManagerProps {
  brokers: SharedBrokerPartner[];
  onChangeBrokers?: (updated: SharedBrokerPartner[]) => void;
  propertyPriceUsd?: number;
  propertyPriceCrc?: number;
  propertyRentUsd?: number;
  propertyOperation?: 'VENTA' | 'ALQUILER' | 'VENTA / ALQUILER' | string;
  totalCommissionPct?: number; // ej. 5% para venta, o 100% para alquiler
  readOnly?: boolean;
  agencyBrandName?: string;
  connectedAdvisorName?: string;
}

const EXCHANGE_RATE = 518.5;

export const SharedBrokerageManager: React.FC<SharedBrokerageManagerProps> = ({
  brokers = [],
  onChangeBrokers,
  propertyPriceUsd = 0,
  propertyPriceCrc,
  propertyRentUsd = 0,
  propertyOperation = 'VENTA',
  totalCommissionPct = 5,
  readOnly = false,
  agencyBrandName = 'Terravia Bienes Raíces',
  connectedAdvisorName = 'Asesor Inmobiliario',
}) => {
  // Operation mode for commission calculation: VENTA o ALQUILER
  const isAlquiler = propertyOperation === 'ALQUILER';
  const [calculationMode, setCalculationMode] = useState<'VENTA' | 'ALQUILER'>(
    isAlquiler ? 'ALQUILER' : 'VENTA'
  );

  // Initialize at least 2 brokers if empty or less than 2
  const initialBrokers = useMemo(() => {
    if (Array.isArray(brokers) && brokers.length >= 2) {
      return brokers.slice(0, 6);
    }
    if (Array.isArray(brokers) && brokers.length === 1) {
      return [
        { ...brokers[0], porcentajeComision: brokers[0].porcentajeComision || 50 },
        {
          id: `broker-2-${Date.now()}`,
          nombre: 'Corredor Colaborador #2',
          empresa: 'Inmobiliaria Colega',
          telefono: '50688880000',
          porcentajeComision: 50,
          rol: 'CO-CORREDOR' as const,
        },
      ];
    }
    return [
      {
        id: `broker-1-${Date.now()}`,
        nombre: `${agencyBrandName} (Nuestra Agencia)`,
        empresa: agencyBrandName,
        telefono: '50670255586',
        porcentajeComision: 50,
        rol: 'CAPTADOR' as const,
      },
      {
        id: `broker-2-${Date.now() + 1}`,
        nombre: 'Corredor Colega Asociado',
        empresa: 'Franquicia Aliada / Colega',
        telefono: '50688880000',
        porcentajeComision: 50,
        rol: 'VENDEDOR' as const,
      },
    ];
  }, [brokers, agencyBrandName]);

  const [currentBrokers, setCurrentBrokers] = useState<SharedBrokerPartner[]>(initialBrokers);
  const [pickerBrokerId, setPickerBrokerId] = useState<string | null>(null);

  // Sync back if parent changes
  React.useEffect(() => {
    if (Array.isArray(brokers) && brokers.length >= 2) {
      setCurrentBrokers(brokers.slice(0, 6));
    }
  }, [brokers]);

  const updateBrokersList = (newList: SharedBrokerPartner[]) => {
    setCurrentBrokers(newList);
    if (onChangeBrokers) {
      onChangeBrokers(newList);
    }
  };

  // Base calculation amounts
  const basePriceUsd = useMemo(() => {
    if (calculationMode === 'ALQUILER') {
      return propertyRentUsd > 0 ? propertyRentUsd : (propertyPriceUsd ? Math.round(propertyPriceUsd * 0.006) : 2000);
    }
    return propertyPriceUsd > 0 ? propertyPriceUsd : 350000;
  }, [calculationMode, propertyRentUsd, propertyPriceUsd]);

  const effectiveTotalCommissionPct = calculationMode === 'ALQUILER' ? 100 : (totalCommissionPct || 5);

  const totalCommissionUsd = useMemo(() => {
    if (calculationMode === 'ALQUILER') {
      // Typically 1 full month of rent = 100% of rent price
      return basePriceUsd * (effectiveTotalCommissionPct / 100);
    }
    return basePriceUsd * (effectiveTotalCommissionPct / 100);
  }, [basePriceUsd, calculationMode, effectiveTotalCommissionPct]);

  const totalCommissionCrc = Math.round(totalCommissionUsd * EXCHANGE_RATE);

  // Sum of percentages across brokers
  const totalPercentage = useMemo(() => {
    return currentBrokers.reduce((acc, b) => acc + (Number(b.porcentajeComision) || 0), 0);
  }, [currentBrokers]);

  const isBalanced = Math.abs(totalPercentage - 100) < 0.1;

  // Add a broker (max 6)
  const handleAddBroker = () => {
    if (currentBrokers.length >= 6) return;
    const nextIndex = currentBrokers.length + 1;
    const newBroker: SharedBrokerPartner = {
      id: `broker-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      nombre: `Corredor Colega #${nextIndex}`,
      empresa: 'Inmobiliaria Aliada',
      telefono: '50688880000',
      email: '',
      porcentajeComision: 0,
      rol: 'CO-CORREDOR',
    };
    const updated = [...currentBrokers, newBroker];
    updateBrokersList(updated);
  };

  // Remove a broker (min 2)
  const handleRemoveBroker = (idToRemove: string) => {
    if (currentBrokers.length <= 2) return;
    const updated = currentBrokers.filter((b) => b.id !== idToRemove);
    updateBrokersList(updated);
  };

  // Set number of brokers directly (between 2 and 6)
  const handleSetBrokerCount = (count: number) => {
    if (count < 2 || count > 6) return;
    let list = [...currentBrokers];
    if (count > list.length) {
      while (list.length < count) {
        list.push({
          id: `broker-${Date.now()}-${list.length + 1}`,
          nombre: `Corredor Colega #${list.length + 1}`,
          empresa: 'Inmobiliaria Aliada',
          telefono: '50688880000',
          porcentajeComision: 0,
          rol: 'CO-CORREDOR',
        });
      }
    } else if (count < list.length) {
      list = list.slice(0, count);
    }
    // Equal distribution
    const equalShare = Number((100 / count).toFixed(2));
    list = list.map((b, i) => ({
      ...b,
      porcentajeComision: i === 0 ? Number((100 - equalShare * (count - 1)).toFixed(2)) : equalShare,
    }));
    updateBrokersList(list);
  };

  // Preset 50 / 50 (2 Corredores: Captador 50% / Colocador 50%)
  const handlePreset5050 = () => {
    let list: SharedBrokerPartner[] = [];
    if (currentBrokers.length >= 2) {
      list = [
        {
          ...currentBrokers[0],
          porcentajeComision: 50,
          rol: currentBrokers[0].rol || 'CAPTADOR',
        },
        {
          ...currentBrokers[1],
          porcentajeComision: 50,
          rol: currentBrokers[1].rol || 'VENDEDOR',
        },
      ];
    } else {
      list = [
        {
          id: `broker-1-${Date.now()}`,
          nombre: `${agencyBrandName} (Captador)`,
          empresa: agencyBrandName,
          telefono: '50670255586',
          porcentajeComision: 50,
          rol: 'CAPTADOR',
        },
        {
          id: `broker-2-${Date.now() + 1}`,
          nombre: 'Corredor Colega (Colocador)',
          empresa: 'Inmobiliaria Aliada',
          telefono: '50688880000',
          porcentajeComision: 50,
          rol: 'VENDEDOR',
        },
      ];
    }
    updateBrokersList(list);
  };

  // Preset 40 / 20 / 40 (3 Corredores: Captador 40% / Intermediario 20% / Colocador 40%)
  const handlePreset402040 = () => {
    const b0 = currentBrokers[0] || {
      id: `broker-1-${Date.now()}`,
      nombre: `${agencyBrandName} (Captador)`,
      empresa: agencyBrandName,
      telefono: '50670255586',
      rol: 'CAPTADOR' as const,
    };
    const b1 = currentBrokers[1] || {
      id: `broker-2-${Date.now() + 1}`,
      nombre: 'Agencia / Intermediario',
      empresa: 'Red Inmobiliaria',
      telefono: '50688881111',
      rol: 'INTERMEDIARIO' as const,
    };
    const b2 = currentBrokers[2] || {
      id: `broker-3-${Date.now() + 2}`,
      nombre: 'Corredor Colega (Colocador)',
      empresa: 'Inmobiliaria Aliada',
      telefono: '50688882222',
      rol: 'VENDEDOR' as const,
    };

    const list: SharedBrokerPartner[] = [
      { ...b0, porcentajeComision: 40, rol: 'CAPTADOR' },
      { ...b1, porcentajeComision: 20, rol: 'INTERMEDIARIO' },
      { ...b2, porcentajeComision: 40, rol: 'VENDEDOR' },
    ];
    updateBrokersList(list);
  };

  // Preset Tripartito con Terceros (33.33% Agencia / 33.33% Colega / 33.34% Tercero)
  const handlePresetTripartito = () => {
    const b0 = currentBrokers[0] || {
      id: `broker-1-${Date.now()}`,
      nombre: `${agencyBrandName} (Nuestra Agencia)`,
      empresa: agencyBrandName,
      telefono: '50670255586',
      rol: 'CAPTADOR' as const,
    };
    const b1 = currentBrokers[1] || {
      id: `broker-2-${Date.now() + 1}`,
      nombre: 'Corredor Colega Asociado',
      empresa: 'Inmobiliaria Colega',
      telefono: '50688880000',
      rol: 'CO-CORREDOR' as const,
    };
    const b2 = currentBrokers[2] || {
      id: `broker-3-${Date.now() + 2}`,
      nombre: 'Tercero Involucrado',
      empresa: 'Dueño / Inventario',
      telefono: '50688881111',
      rol: 'VENDEDOR' as const,
    };

    const list: SharedBrokerPartner[] = [
      { ...b0, porcentajeComision: 33.33, rol: 'CAPTADOR' },
      { ...b1, porcentajeComision: 33.33, rol: 'CO-CORREDOR' },
      { ...b2, porcentajeComision: 33.34, rol: 'VENDEDOR' },
    ];
    updateBrokersList(list);
  };

  // Distribute equally among current brokers
  const handleDistributeEqually = () => {
    const n = currentBrokers.length;
    if (n === 0) return;
    const equalShare = Number((100 / n).toFixed(2));
    const updated = currentBrokers.map((b, i) => ({
      ...b,
      porcentajeComision: i === 0 ? Number((100 - equalShare * (n - 1)).toFixed(2)) : equalShare,
    }));
    updateBrokersList(updated);
  };

  // Update a single broker field
  const handleBrokerFieldChange = (id: string, field: keyof SharedBrokerPartner, value: any) => {
    const updated = currentBrokers.map((b) => {
      if (b.id === id) {
        return { ...b, [field]: value };
      }
      return b;
    });
    updateBrokersList(updated);
  };

  return (
    <div className="bg-[#0A0A0A] rounded-2xl border border-white/10 p-4 sm:p-5 space-y-4 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#00FF88]/15 border border-[#00FF88]/30 flex items-center justify-center text-[#00FF88] shrink-0">
            <Handshake className="w-5 h-5 text-[#00FF88]" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide uppercase flex items-center gap-2">
              <span>Corretaje Compartido (2 a 6 Corredores)</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30">
                {currentBrokers.length} Corredores Activos
              </span>
            </h3>
            <p className="text-[11px] text-white/50">
              Distribución pactada de porcentajes de comisión por propiedad vendida o alquilada
            </p>
          </div>
        </div>

        {/* Operation Mode Selector: Venta vs Alquiler */}
        <div className="flex items-center gap-1.5 bg-[#121212] p-1 rounded-xl border border-white/10 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setCalculationMode('VENTA')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              calculationMode === 'VENTA'
                ? 'bg-[#D4AF37] text-black shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Venta ({effectiveTotalCommissionPct}%)</span>
          </button>
          <button
            type="button"
            onClick={() => setCalculationMode('ALQUILER')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              calculationMode === 'ALQUILER'
                ? 'bg-[#00FF88] text-black shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Alquiler (1 mes)</span>
          </button>
        </div>
      </div>

      {/* Broker Count & Quick Presets: 50/50, 40/20/40, Partes Iguales */}
      {!readOnly && (
        <div className="space-y-2 bg-[#121212] p-2.5 rounded-xl border border-white/5">
          {/* Quick Preset Buttons (1 Clic) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-white/70 mr-1 flex items-center gap-1">
                <span>⚡ Presets de Reparto:</span>
              </span>
              <button
                type="button"
                onClick={handlePreset5050}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                  currentBrokers.length === 2 && currentBrokers[0]?.porcentajeComision === 50 && currentBrokers[1]?.porcentajeComision === 50
                    ? 'bg-[#00FF88] text-black border-[#00FF88] shadow-sm'
                    : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
                title="Repartir 50% Captador / 50% Colocador (2 Corredores)"
              >
                50 / 50 (2 Colegas)
              </button>
              <button
                type="button"
                onClick={handlePreset402040}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                  currentBrokers.length === 3 && currentBrokers[0]?.porcentajeComision === 40 && currentBrokers[1]?.porcentajeComision === 20 && currentBrokers[2]?.porcentajeComision === 40
                    ? 'bg-[#00FF88] text-black border-[#00FF88] shadow-sm'
                    : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
                title="Repartir 40% Captador / 20% Agencia o Intermediario / 40% Colocador (3 Corredores)"
              >
                40 / 20 / 40 (3 Colegas)
              </button>
              <button
                type="button"
                onClick={handlePresetTripartito}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                  currentBrokers.length === 3 && currentBrokers[0]?.porcentajeComision === 33.33 && currentBrokers[1]?.porcentajeComision === 33.33 && currentBrokers[2]?.porcentajeComision === 33.34
                    ? 'bg-purple-400 text-black border-purple-400 shadow-sm'
                    : 'bg-purple-500/10 text-purple-300 border-purple-500/30 hover:bg-purple-500/20 hover:text-white'
                }`}
                title="Esquema Tripartito: 33.33% Nuestra Agencia / 33.33% Corredor Colega / 33.34% Tercero"
              >
                🌐 Tripartito 33% (Terceros)
              </button>
              <button
                type="button"
                onClick={handleDistributeEqually}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 text-xs font-medium transition cursor-pointer flex items-center gap-1"
                title="Dividir el 100% en partes iguales entre los corredores activos"
              >
                <RefreshCw className="w-3 h-3 text-[#D4AF37]" />
                <span>Partes Iguales</span>
              </button>
            </div>

            {currentBrokers.length < 6 && (
              <button
                type="button"
                onClick={handleAddBroker}
                className="px-2.5 py-1 rounded-lg bg-[#00FF88]/20 hover:bg-[#00FF88]/30 text-[#00FF88] border border-[#00FF88]/40 text-xs font-bold transition cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>+ Agregar Corredor</span>
              </button>
            )}
          </div>

          {/* Selector Manual de Conteo de Corredores (2 a 6) */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-[11px] text-white/60">Configurar número exacto de corredores:</span>
            <div className="flex items-center gap-1">
              {[2, 3, 4, 5, 6].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleSetBrokerCount(num)}
                  className={`w-6 h-6 rounded-md text-[11px] font-bold transition cursor-pointer border ${
                    currentBrokers.length === num
                      ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow-sm'
                      : 'bg-white/5 text-white/70 border-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                  title={`Configurar exactamente ${num} corredores`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Global Financial Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-black/60 rounded-xl border border-white/10 text-xs">
        <div>
          <span className="text-[10px] text-white/40 uppercase tracking-wider block">
            {calculationMode === 'ALQUILER' ? 'Canon de Renta Mensual' : 'Valor de la Propiedad'}
          </span>
          <span className="text-sm font-serif-luxury font-bold text-white">
            ${basePriceUsd.toLocaleString()} USD
          </span>
          <span className="text-[10px] text-white/40 block">
            ≈ ₡{Math.round(basePriceUsd * EXCHANGE_RATE).toLocaleString()} CRC
          </span>
        </div>

        <div>
          <span className="text-[10px] text-[#D4AF37] uppercase tracking-wider block font-semibold">
            Comisión Total a Repartir
          </span>
          <span className="text-sm font-mono font-bold text-[#D4AF37]">
            ${Math.round(totalCommissionUsd).toLocaleString()} USD ({effectiveTotalCommissionPct}%)
          </span>
          <span className="text-[10px] text-[#D4AF37]/70 block font-mono">
            ≈ ₡{totalCommissionCrc.toLocaleString()} CRC
          </span>
        </div>

        <div>
          <span className="text-[10px] text-white/40 uppercase tracking-wider block">
            Suma de Porcentajes Asignados
          </span>
          <div className="flex items-center gap-2 mt-0.5">
            <span
              className={`text-sm font-mono font-bold ${
                isBalanced ? 'text-[#00FF88]' : 'text-amber-400'
              }`}
            >
              {totalPercentage.toFixed(1)}% / 100%
            </span>
            {isBalanced ? (
              <span className="text-[10px] bg-[#00FF88]/15 text-[#00FF88] px-2 py-0.5 rounded-full border border-[#00FF88]/30 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Balanceado
              </span>
            ) : (
              <span className="text-[10px] bg-amber-500/15 text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/30 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {totalPercentage < 100 ? `Falta ${(100 - totalPercentage).toFixed(1)}%` : `Excede ${(totalPercentage - 100).toFixed(1)}%`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* List of 2 to 6 Brokers Cards */}
      <div className="space-y-3 pt-1">
        {currentBrokers.map((broker, index) => {
          const brokerPct = Number(broker.porcentajeComision) || 0;
          const brokerMontoUsd = Math.round(totalCommissionUsd * (brokerPct / 100));
          const brokerMontoCrc = Math.round(brokerMontoUsd * EXCHANGE_RATE);

          // WhatsApp link with valid formatting
          const cleanPhone = (broker.telefono || '').replace(/\D/g, '');
          const waMessage = `Estimado/a ${broker.nombre}, le saluda ${connectedAdvisorName} de ${agencyBrandName}. Le contacto para coordinar la comisión compartida pactada al ${brokerPct}% (${brokerMontoUsd.toLocaleString()} USD) de la propiedad en ${calculationMode.toLowerCase()}. ¿Coordinamos la visita y los acuerdos de corretaje?`;
          const waUrl = buildWhatsAppUrl(broker.telefono, waMessage);

          const isOurAgency = index === 0;

          return (
            <div
              key={broker.id || index}
              className={`p-3.5 rounded-xl border transition-all ${
                isOurAgency
                  ? 'bg-[#D4AF37]/5 border-[#D4AF37]/30 hover:border-[#D4AF37]'
                  : 'bg-[#121212] border-white/10 hover:border-[#00FF88]/40'
              }`}
            >
              {/* Top Row: Index, Name, Role and Delete */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/5">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-lg text-xs font-bold font-mono flex items-center justify-center shrink-0 ${
                      isOurAgency
                        ? 'bg-[#D4AF37] text-black'
                        : 'bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/40'
                    }`}
                  >
                    #{index + 1}
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white truncate block">
                      {broker.nombre || `Corredor #${index + 1}`}
                    </span>
                    <span className="text-[10px] text-white/50 block">
                      {broker.empresa || (isOurAgency ? agencyBrandName : 'Agencia / Independiente')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  {/* Cargar desde Directorio */}
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setPickerBrokerId(broker.id)}
                      className="px-2 py-1 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/30 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer shrink-0"
                      title="Cargar datos automáticamente desde el Directorio de Clientes y Colegas"
                    >
                      <Users className="w-3 h-3" />
                      <span>⚡ Directorio</span>
                    </button>
                  )}

                  {/* Rol del Corredor */}
                  {!readOnly ? (
                    <select
                      value={broker.rol || 'CO-CORREDOR'}
                      onChange={(e) =>
                        handleBrokerFieldChange(broker.id, 'rol', e.target.value)
                      }
                      className="bg-[#050505] text-[10px] font-semibold text-white/80 border border-white/10 rounded-lg px-2 py-1 outline-none cursor-pointer focus:border-[#D4AF37]"
                    >
                      <option value="CAPTADOR">🏠 Captador</option>
                      <option value="VENDEDOR">🤝 Vendedor</option>
                      <option value="CO-CORREDOR">⚖️ Co-Corredor</option>
                      <option value="REFERIDOR">📌 Referidor</option>
                      <option value="CO-LISTING">📋 Co-Listing</option>
                    </select>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/70 font-mono">
                      {broker.rol || 'CO-CORREDOR'}
                    </span>
                  )}

                  {/* Calculated Commission Badge */}
                  <div className="text-right px-2.5 py-1 rounded-lg bg-black/60 border border-white/10">
                    <span className="text-[10px] text-white/40 block leading-none">Honorarios:</span>
                    <span className="text-xs font-mono font-bold text-[#00FF88] leading-tight">
                      ${brokerMontoUsd.toLocaleString()} USD
                    </span>
                    <span className="text-[9px] text-white/40 font-mono block leading-none">
                      ≈ ₡{brokerMontoCrc.toLocaleString()}
                    </span>
                  </div>

                  {/* Delete button (if not read-only and > 2 brokers) */}
                  {!readOnly && currentBrokers.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveBroker(broker.id)}
                      className="p-1.5 rounded-lg text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                      title="Eliminar este corredor (mínimo 2)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Form Fields: Inputs for Name, Agency, Phone, Email and % Commission */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2.5">
                {/* Nombre */}
                <div className="sm:col-span-3">
                  <label className="block text-[10px] text-white/50 mb-1">Nombre Corredor *</label>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={broker.nombre}
                    onChange={(e) => handleBrokerFieldChange(broker.id, 'nombre', e.target.value)}
                    placeholder="Ej. Lic. Esteban Mora"
                    className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#D4AF37] disabled:opacity-60"
                  />
                </div>

                {/* Empresa / Franquicia */}
                <div className="sm:col-span-3">
                  <label className="block text-[10px] text-white/50 mb-1">Inmobiliaria / Colega</label>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={broker.empresa || ''}
                    onChange={(e) => handleBrokerFieldChange(broker.id, 'empresa', e.target.value)}
                    placeholder="Ej. RE/MAX, KW, Independiente"
                    className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#D4AF37] disabled:opacity-60"
                  />
                </div>

                {/* Teléfono / WhatsApp */}
                <div className="sm:col-span-3">
                  <label className="block text-[10px] text-white/50 mb-1">Teléfono / WhatsApp</label>
                  <div className="relative flex items-center">
                    <input
                      type="tel"
                      disabled={readOnly}
                      value={broker.telefono}
                      onChange={(e) => handleBrokerFieldChange(broker.id, 'telefono', e.target.value)}
                      placeholder="+506 8888-8888"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg pl-2.5 pr-8 py-1.5 text-xs text-white font-mono outline-none focus:border-[#00FF88] disabled:opacity-60"
                    />
                    {broker.telefono && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute right-1 text-[#00FF88] hover:text-white p-1"
                        title="Contactar al corredor por WhatsApp"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                {/* % Comisión Asignable */}
                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-bold text-[#00FF88] mb-1">
                    % Comisión Asignado *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      disabled={readOnly}
                      value={broker.porcentajeComision}
                      onChange={(e) =>
                        handleBrokerFieldChange(
                          broker.id,
                          'porcentajeComision',
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="w-20 bg-[#050505] border border-[#00FF88]/40 rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-[#00FF88] text-center outline-none focus:border-[#00FF88] disabled:opacity-60"
                    />
                    <span className="text-xs font-bold text-white/60">%</span>

                    {/* Quick percentage buttons */}
                    {!readOnly && (
                      <div className="flex items-center gap-1 ml-auto">
                        {[50, 40, 30, 25, 20].map((quickPct) => (
                          <button
                            key={quickPct}
                            type="button"
                            onClick={() =>
                              handleBrokerFieldChange(broker.id, 'porcentajeComision', quickPct)
                            }
                            className={`px-1.5 py-0.5 rounded text-[9px] font-mono transition cursor-pointer border ${
                              broker.porcentajeComision === quickPct
                                ? 'bg-[#00FF88] text-black border-[#00FF88] font-bold'
                                : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                            }`}
                          >
                            {quickPct}%
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <DirectoryContactPickerModal
        isOpen={!!pickerBrokerId}
        onClose={() => setPickerBrokerId(null)}
        filterRole="CORREDOR"
        title="Seleccionar Asesor / Colega o Tercero desde el Directorio"
        onSelectContact={(contact) => {
          if (!pickerBrokerId) return;
          const company =
            contact.empresa ||
            contact.empresaAsesor ||
            contact.colegajeAgencia ||
            (contact as any).inmobiliaria ||
            contact.notas ||
            '';
          const updated = currentBrokers.map((b) => {
            if (b.id === pickerBrokerId) {
              return {
                ...b,
                nombre: contact.nombre,
                empresa: company || b.empresa,
                telefono: contact.telefono || b.telefono,
                email: contact.email || b.email,
                porcentajeComision: contact.colegajeComisionPct ? contact.colegajeComisionPct : b.porcentajeComision,
              };
            }
            return b;
          });
          updateBrokersList(updated);
          setPickerBrokerId(null);
        }}
      />
    </div>
  );
};
