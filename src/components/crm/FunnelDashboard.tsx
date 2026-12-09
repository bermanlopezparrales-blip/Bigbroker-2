import React, { useState, useMemo } from 'react';
import { ClientRecord, SalesFunnelStage, CaptationFunnelStage, ColegajeFunnelStage } from '../../types';
import { calculateColegajeCommissions } from '../../services/crmFollowUpService';
import { useExchangeRate } from '../../services/currency';
import { 
  Filter, 
  DollarSign, 
  Building2, 
  Search, 
  Columns3, 
  ListFilter, 
  TrendingUp, 
  ArrowRight, 
  Flame, 
  Clock, 
  Snowflake, 
  AlertCircle, 
  Phone, 
  Mail, 
  CheckCircle2, 
  XCircle, 
  ChevronRight, 
  ArrowUpRight,
  Sparkles,
  BarChart3,
  CalendarCheck,
  Percent,
  MessageCircle,
  Handshake,
  User,
  FileText,
  Trash2,
} from 'lucide-react';

interface FunnelDashboardProps {
  clients: ClientRecord[];
  onUpdateClient: (clientId: string, data: Partial<ClientRecord>) => Promise<void>;
  onOpenWhatsAppChat?: (client: ClientRecord) => void;
  onOpenClientModal?: (client: ClientRecord) => void;
  onDeleteClient?: (clientId: string) => Promise<void> | void;
}

type FunnelMode = 'VENTAS' | 'CAPTACION' | 'COLEGAJE';
type ViewMode = 'LIST' | 'KANBAN' | 'METRICS';

const SALES_STAGES: { id: SalesFunnelStage; label: string; color: string; bgSoft: string; borderSoft: string }[] = [
  { id: 'LEAD', label: 'Lead Nuevo', color: 'bg-slate-500', bgSoft: 'bg-slate-500/10', borderSoft: 'border-slate-500/30' },
  { id: 'CONTACTADO', label: 'Contactado', color: 'bg-blue-500', bgSoft: 'bg-blue-500/10', borderSoft: 'border-blue-500/30' },
  { id: 'CALIFICADO', label: 'Calificado', color: 'bg-teal-500', bgSoft: 'bg-teal-500/10', borderSoft: 'border-teal-500/30' },
  { id: 'VISITA_COORDINADA', label: 'Visita Coord.', color: 'bg-purple-500', bgSoft: 'bg-purple-500/10', borderSoft: 'border-purple-500/30' },
  { id: 'NEGOCIACION', label: 'Negociación', color: 'bg-amber-500', bgSoft: 'bg-amber-500/10', borderSoft: 'border-amber-500/30' },
  { id: 'CIERRE', label: 'En Cierre', color: 'bg-emerald-600', bgSoft: 'bg-emerald-600/10', borderSoft: 'border-emerald-600/30' },
  { id: 'GANADA', label: 'Venta Ganada', color: 'bg-green-500', bgSoft: 'bg-green-500/10', borderSoft: 'border-green-500/30' },
  { id: 'RECONTACTAR_POSTERIOR', label: 'Recontactar Posterior', color: 'bg-indigo-500', bgSoft: 'bg-indigo-500/10', borderSoft: 'border-indigo-500/30' },
  { id: 'PERDIDA', label: 'Perdida', color: 'bg-rose-500', bgSoft: 'bg-rose-500/10', borderSoft: 'border-rose-500/30' },
];

const CAPTATION_STAGES: { id: CaptationFunnelStage; label: string; color: string; bgSoft: string; borderSoft: string }[] = [
  { id: 'PROSPECTO', label: 'Prospecto', color: 'bg-slate-500', bgSoft: 'bg-slate-500/10', borderSoft: 'border-slate-500/30' },
  { id: 'EVALUACION', label: 'Evaluación', color: 'bg-blue-500', bgSoft: 'bg-blue-500/10', borderSoft: 'border-blue-500/30' },
  { id: 'VALORACION', label: 'Valoración', color: 'bg-purple-500', bgSoft: 'bg-purple-500/10', borderSoft: 'border-purple-500/30' },
  { id: 'CONTRATO', label: 'Contrato', color: 'bg-amber-500', bgSoft: 'bg-amber-500/10', borderSoft: 'border-amber-500/30' },
  { id: 'PUBLICADA', label: 'Publicada', color: 'bg-green-500', bgSoft: 'bg-green-500/10', borderSoft: 'border-green-500/30' },
  { id: 'RECHAZADA', label: 'Rechazada', color: 'bg-rose-500', bgSoft: 'bg-rose-500/10', borderSoft: 'border-rose-500/30' },
];

const COLEGAJE_STAGES: { id: ColegajeFunnelStage; label: string; color: string; bgSoft: string; borderSoft: string }[] = [
  { id: 'CONTACTO_ALIANZA', label: '1. Contacto Alianza', color: 'bg-blue-500', bgSoft: 'bg-blue-500/10', borderSoft: 'border-blue-500/30' },
  { id: 'PROPIEDADES_PROPUESTAS', label: '2. Propiedades Propuestas', color: 'bg-purple-500', bgSoft: 'bg-purple-500/10', borderSoft: 'border-purple-500/30' },
  { id: 'VISITA_CONJUNTA', label: '3. Visita Conjunta', color: 'bg-indigo-500', bgSoft: 'bg-indigo-500/10', borderSoft: 'border-indigo-500/30' },
  { id: 'OFERTA_EN_CURSO', label: '4. Oferta en Curso', color: 'bg-amber-500', bgSoft: 'bg-amber-500/10', borderSoft: 'border-amber-500/30' },
  { id: 'CIERRE_Y_COMISION', label: '5. En Cierre & Liquidación', color: 'bg-emerald-600', bgSoft: 'bg-emerald-600/10', borderSoft: 'border-emerald-600/30' },
  { id: 'GANADA', label: '🏆 Alianza Ganada / Cobrada', color: 'bg-green-500', bgSoft: 'bg-green-500/10', borderSoft: 'border-green-500/30' },
  { id: 'PERDIDA', label: '🔴 No Concretada / Cancelada', color: 'bg-rose-500', bgSoft: 'bg-rose-500/10', borderSoft: 'border-rose-500/30' },
];

export const parseNumericValue = (val: any): number => {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  if (typeof val === 'string') {
    const digits = val.replace(/[^0-9]/g, '');
    if (!digits) return 0;
    const cleaned = val.replace(/[^0-9.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }
  return 0;
};

export const resolveColegajeStage = (c: ClientRecord): ColegajeFunnelStage => {
  const canonicalStages: Record<string, ColegajeFunnelStage> = {
    'CONTACTO_ALIANZA': 'CONTACTO_ALIANZA',
    'CONTACTO_INICIAL': 'CONTACTO_ALIANZA',
    'PROPIEDADES_PROPUESTAS': 'PROPIEDADES_PROPUESTAS',
    'PROPUESTAS_ENVIADAS': 'PROPIEDADES_PROPUESTAS',
    'VISITA_CONJUNTA': 'VISITA_CONJUNTA',
    'VISITA_COORDINADA': 'VISITA_CONJUNTA',
    'OFERTA_EN_CURSO': 'OFERTA_EN_CURSO',
    'CIERRE_Y_COMISION': 'CIERRE_Y_COMISION',
    'CIERRE_ACUERDO': 'CIERRE_Y_COMISION',
    'GANADA': 'GANADA',
    'GANADA_COMISION_COBRADA': 'GANADA',
    'PERDIDA': 'PERDIDA',
  };

  if (c.colegajeFunnelStage && canonicalStages[c.colegajeFunnelStage]) {
    return canonicalStages[c.colegajeFunnelStage];
  }

  // Sincronización automática de etapa de colegaje con la etapa de ventas
  const sStage = c.salesFunnelStage;
  if (sStage === 'GANADA') return 'GANADA';
  if (sStage === 'PERDIDA') return 'PERDIDA';
  if (sStage === 'CIERRE') return 'CIERRE_Y_COMISION';
  if (sStage === 'NEGOCIACION') return 'OFERTA_EN_CURSO';
  if (sStage === 'VISITA_COORDINADA') return 'VISITA_CONJUNTA';

  // Si tiene propiedades compartidas o vinculadas
  const hasSharedProps = Array.isArray(c.propiedadesCompartidas) && c.propiedadesCompartidas.length > 0;
  const hasPropertyLink = Boolean(c.propertyId || c.propertyRef || c.ultimoInmuebleEnviado);

  if (hasSharedProps || hasPropertyLink) {
    if (c.propiedadesCompartidas?.some(p => p.tipoRelacion === 'VISITADA')) return 'VISITA_CONJUNTA';
    if (c.propiedadesCompartidas?.some(p => p.tipoRelacion === 'EN_OFERTA')) return 'OFERTA_EN_CURSO';
    if (c.propiedadesCompartidas?.some(p => p.tipoRelacion === 'CIERRE_GANADO')) return 'GANADA';
    return 'PROPIEDADES_PROPUESTAS';
  }

  return 'CONTACTO_ALIANZA';
};

export const FunnelDashboard: React.FC<FunnelDashboardProps> = ({ 
  clients = [], 
  onUpdateClient, 
  onOpenWhatsAppChat,
  onOpenClientModal,
  onDeleteClient,
}) => {
  const { rate: exchangeRate } = useExchangeRate();
  const effectiveRate = exchangeRate > 0 ? exchangeRate : 455;
  const [mode, setMode] = useState<FunnelMode>('VENTAS');
  const [viewMode, setViewMode] = useState<ViewMode>('KANBAN');
  const [draggedItem, setDraggedItem] = useState<string | null>(null);

  // Filtros para la vista de Lista
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [tempFilter, setTempFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'presupuesto' | 'nombre' | 'reciente'>('reciente');

  // Filtrado base por modo de embudo (Ventas vs Captación vs Colegaje)
  const funnelClients = useMemo(() => {
    const seen = new Set<string>();
    return (clients || []).filter(c => {
      if (!c || !c.id || seen.has(c.id)) return false;
      seen.add(c.id);

      const cat = String(c.categoria || '').toUpperCase();
      const rol = String(c.rolContacto || '').toUpperCase();
      const div = String(c.divisionCrm || '').toUpperCase();

      const isStrictBroker =
        cat === 'ASESOR_INMOBILIARIO' ||
        rol === 'ASESOR_COMISION' ||
        Boolean(c.esAsesorExterno) ||
        div.includes('CORREDOR');

      const isStrictSeller =
        cat.includes('PROPIETARIO') ||
        cat.includes('VENDEDOR') ||
        rol.includes('PROPIETARIO') ||
        div.includes('VENDEDOR');

      if (mode === 'VENTAS') {
        // En Ventas: Cualquier comprador, prospecto en búsqueda de alquiler, lead o contacto comercial general
        if (isStrictBroker || isStrictSeller) return false;
        return true;
      } else if (mode === 'CAPTACION') {
        // En Captación: Propietarios y captaciones de venta o alquiler
        if (isStrictBroker) return false;
        return (
          isStrictSeller ||
          cat.includes('CAPTACION') ||
          rol.includes('CAPTACION')
        );
      } else {
        // En Colegaje: Asesores inmobiliarios, intermediarios y alianzas con comisión compartida
        return (
          isStrictBroker ||
          Boolean(c.colegajeDirection) ||
          (Array.isArray(c.propiedadesCompartidas) && c.propiedadesCompartidas.some((p: any) => p.tipoRelacion?.includes('COLEGA')))
        );
      }
    });
  }, [clients, mode]);

  const stages = mode === 'VENTAS' ? SALES_STAGES : mode === 'CAPTACION' ? CAPTATION_STAGES : COLEGAJE_STAGES;

  // Filtrado y ordenamiento para la vista de Lista
  const filteredListClients = useMemo(() => {
    return funnelClients.filter(c => {
      // Búsqueda por texto
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (c.nombre || '').toLowerCase().includes(q) || (c.nombreCompleto || '').toLowerCase().includes(q);
        const matchPhone = (c.telefono || '').includes(q);
        const matchEmail = (c.email || '').toLowerCase().includes(q);
        const matchProp = (c.propertyTitle || '').toLowerCase().includes(q) || (c.zonaDeseada || '').toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchEmail && !matchProp) return false;
      }

      // Filtro por etapa
      const currentStage =
        mode === 'VENTAS'
          ? (c.salesFunnelStage || 'LEAD')
          : mode === 'CAPTACION'
          ? (c.captationFunnelStage || 'PROSPECTO')
          : resolveColegajeStage(c);
      if (stageFilter !== 'ALL' && currentStage !== stageFilter) {
        return false;
      }

      // Filtro por clasificación de temperatura / alerta
      if (tempFilter !== 'ALL') {
        const clientTemp = c.nivelAlerta || c.temperatura?.global;
        if (tempFilter === 'CALIENTE' && clientTemp !== 'CALIENTE') return false;
        if (tempFilter === 'TIBIO' && clientTemp !== 'TIBIO') return false;
        if (tempFilter === 'FRIO' && clientTemp !== 'FRIO') return false;
        if (tempFilter === 'DUDA' && c.nivelAlerta !== 'DUDA TÉCNICA') return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'presupuesto') {
        const valA = parseNumericValue(mode === 'VENTAS' ? (a.presupuesto ?? a.propertyPrice) : (a.propertyPrice ?? a.presupuesto));
        const valB = parseNumericValue(mode === 'VENTAS' ? (b.presupuesto ?? b.propertyPrice) : (b.propertyPrice ?? b.presupuesto));
        return valB - valA;
      }
      if (sortBy === 'nombre') {
        return (a.nombre || '').localeCompare(b.nombre || '');
      }
      return 0; // default order
    });
  }, [funnelClients, searchQuery, stageFilter, tempFilter, sortBy, mode]);

  // Manejo Drag and Drop en Kanban
  const handleDragStart = (e: React.DragEvent, clientId: string) => {
    setDraggedItem(clientId);
    e.dataTransfer.setData('text/plain', clientId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = async (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    const droppedClientId = e.dataTransfer.getData('text/plain') || draggedItem;
    if (!droppedClientId) return;
    
    if (mode === 'VENTAS') {
      await onUpdateClient(droppedClientId, { salesFunnelStage: stageId as SalesFunnelStage });
    } else if (mode === 'CAPTACION') {
      await onUpdateClient(droppedClientId, { captationFunnelStage: stageId as CaptationFunnelStage });
    } else {
      const colStage = stageId as ColegajeFunnelStage;
      const salesMap: Record<ColegajeFunnelStage, SalesFunnelStage> = {
        'CONTACTO_ALIANZA': 'LEAD',
        'PROPIEDADES_PROPUESTAS': 'CONTACTADO',
        'VISITA_CONJUNTA': 'VISITA_COORDINADA',
        'OFERTA_EN_CURSO': 'NEGOCIACION',
        'CIERRE_Y_COMISION': 'CIERRE',
        'GANADA': 'GANADA',
        'PERDIDA': 'PERDIDA',
      };
      await onUpdateClient(droppedClientId, {
        colegajeFunnelStage: colStage,
        salesFunnelStage: salesMap[colStage] || 'CONTACTADO',
      });
    }
    setDraggedItem(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const calculateStageTotals = (stageId: string) => {
    const stageClients = funnelClients.filter(c => {
      const currentStage =
        mode === 'VENTAS'
          ? (c.salesFunnelStage || 'LEAD')
          : mode === 'CAPTACION'
          ? (c.captationFunnelStage || 'PROSPECTO')
          : resolveColegajeStage(c);
      return currentStage === stageId;
    });

    let totalUsd = 0;
    let totalCrc = 0;
    let totalCommissionUsd = 0;
    let totalCommissionCrc = 0;
    let agencyCommissionUsd = 0;
    let agencyCommissionCrc = 0;
    let brokerCommissionUsd = 0;
    let brokerCommissionCrc = 0;

    stageClients.forEach(c => {
      const rawVal = mode === 'VENTAS' ? (c.presupuesto ?? c.propertyPrice ?? 0) : (c.propertyPrice ?? c.presupuesto ?? 0);
      const val = parseNumericValue(rawVal);
      const cur = c.moneda || 'USD';

      const valUsd = cur === 'USD' ? val : (val > 0 && effectiveRate > 0 ? val / effectiveRate : 0);
      const valCrc = cur === 'CRC' ? val : (val > 0 && effectiveRate > 0 ? val * effectiveRate : 0);

      totalUsd += valUsd;
      totalCrc += valCrc;

      if (mode === 'COLEGAJE') {
        const comm = calculateColegajeCommissions(
          valUsd,
          c.propertyOperation || 'VENTA',
          c.colegajeComisionTotalPct || 5,
          c.colegajeComisionPct || 50
        );
        totalCommissionUsd += comm.totalCommissionUsd;
        totalCommissionCrc += comm.totalCommissionCrc;
        agencyCommissionUsd += comm.agencyCommissionUsd;
        agencyCommissionCrc += comm.agencyCommissionCrc;
        brokerCommissionUsd += comm.brokerCommissionUsd;
        brokerCommissionCrc += comm.brokerCommissionCrc;
      } else {
        // En Ventas y Captación: Comisión estándar de la agencia (5% de comisión estimada)
        const agencySplit = 5;
        const commUsd = valUsd * (agencySplit / 100);
        const commCrc = valCrc * (agencySplit / 100);
        totalCommissionUsd += commUsd;
        totalCommissionCrc += commCrc;
        agencyCommissionUsd += commUsd;
        agencyCommissionCrc += commCrc;
      }
    });

    return {
      count: stageClients.length,
      totalUsd,
      totalCrc,
      totalCommissionUsd,
      totalCommissionCrc,
      agencyCommissionUsd,
      agencyCommissionCrc,
      brokerCommissionUsd,
      brokerCommissionCrc,
    };
  };

  // Métricas avanzadas para la Vista 3 (Embudo Métrico & Conversión)
  const funnelMetrics = useMemo(() => {
    const totalPipeline = funnelClients.reduce((acc, c) => {
      const rawVal = mode === 'VENTAS' ? (c.presupuesto ?? c.propertyPrice ?? 0) : (c.propertyPrice ?? c.presupuesto ?? 0);
      const val = parseNumericValue(rawVal);
      const cur = c.moneda || 'USD';
      return acc + (cur === 'USD' ? val : (val > 0 && effectiveRate > 0 ? val / effectiveRate : 0));
    }, 0);

    const stageData = stages.map((st, index) => {
      const currentStageClients = funnelClients.filter(c => {
        const cur =
          mode === 'VENTAS'
            ? (c.salesFunnelStage || 'LEAD')
            : mode === 'CAPTACION'
            ? (c.captationFunnelStage || 'PROSPECTO')
            : resolveColegajeStage(c);
        return cur === st.id;
      });

      const stageUsd = currentStageClients.reduce((acc, c) => {
        const rawVal = mode === 'VENTAS' ? (c.presupuesto ?? c.propertyPrice ?? 0) : (c.propertyPrice ?? c.presupuesto ?? 0);
        const val = parseNumericValue(rawVal);
        return acc + (c.moneda === 'USD' ? val : (val > 0 && effectiveRate > 0 ? val / effectiveRate : 0));
      }, 0);

      return {
        stage: st,
        count: currentStageClients.length,
        usd: stageUsd,
        index
      };
    });

    const totalLeads = funnelClients.length || 1;
    const closedCount = stageData.find(s => s.stage.id === 'GANADA' || s.stage.id === 'PUBLICADA')?.count || 0;
    const globalWinRate = Math.round((closedCount / totalLeads) * 100);

    // Detección de Cuello de Botella (etapa activa antes del cierre con mayor estancamiento o mayor caída)
    let bottleneck = stages[0]?.label || 'Lead';
    let maxClientsInStage = -1;
    stageData.forEach((st) => {
      if (st.stage.id !== 'GANADA' && st.stage.id !== 'PERDIDA' && st.stage.id !== 'RECHAZADA') {
        if (st.count > maxClientsInStage) {
          maxClientsInStage = st.count;
          bottleneck = st.stage.label;
        }
      }
    });

    return {
      totalPipelineUsd: totalPipeline,
      totalPipelineCrc: totalPipeline * effectiveRate,
      stageData,
      globalWinRate,
      bottleneck,
      avgTicket: funnelClients.length > 0 ? totalPipeline / funnelClients.length : 0
    };
  }, [funnelClients, stages, mode, effectiveRate]);

  // Helper para mover al siguiente estado rápidamente
  const handleQuickNextStage = async (clientId: string, currentStageId: string) => {
    const currentIndex = stages.findIndex(s => s.id === currentStageId);
    if (currentIndex >= 0 && currentIndex < stages.length - 1) {
      const nextStage = stages[currentIndex + 1].id;
      if (mode === 'VENTAS') {
        await onUpdateClient(clientId, { salesFunnelStage: nextStage as SalesFunnelStage });
      } else if (mode === 'CAPTACION') {
        await onUpdateClient(clientId, { captationFunnelStage: nextStage as CaptationFunnelStage });
      } else {
        await onUpdateClient(clientId, { colegajeFunnelStage: nextStage as ColegajeFunnelStage });
      }
    }
  };

  const renderTemperatureBadge = (client: ClientRecord) => {
    const nivel = client.nivelAlerta || client.temperatura?.global;
    if (nivel === 'CALIENTE') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
          <Flame className="w-3 h-3 text-rose-400 fill-rose-400 animate-pulse" /> Caliente
        </span>
      );
    }
    if (nivel === 'TIBIO') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
          <Clock className="w-3 h-3 text-amber-300" /> Tibio
        </span>
      );
    }
    if (nivel === 'DUDA TÉCNICA') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
          <AlertCircle className="w-3 h-3 text-purple-300" /> Duda Técnica
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-500/10 text-slate-400 border border-slate-500/20">
        <Snowflake className="w-3 h-3 text-slate-400" /> Frío
      </span>
    );
  };

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Barra Superior de Control: Selector de Modo (Ventas / Captación / Colegaje) y Selector de 3 Vistas */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-[#111111] p-4 rounded-xl border border-white/10 shadow-lg">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-lg font-bold text-white">
              {mode === 'VENTAS'
                ? 'Embudo de Ventas (Pipeline)'
                : mode === 'CAPTACION'
                ? 'Embudo de Captación'
                : 'Embudo de Colegaje & Comisiones'}
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-md bg-[#D4AF37]/15 text-[#D4AF37] font-semibold border border-[#D4AF37]/30">
              {funnelClients.length} {mode === 'VENTAS' ? 'Oportunidades' : mode === 'CAPTACION' ? 'Inmuebles' : 'Colegas'}
            </span>
          </div>
          <p className="text-xs text-white/50">
            {mode === 'VENTAS' 
              ? 'Control visual de prospectos, calificación automatizada y conversión a venta.' 
              : mode === 'CAPTACION'
              ? 'Gestión y avance de inmuebles en proceso de captación y firma de contrato.'
              : 'Control de alianzas con colegas, comisiones pactadas ($ y ₡) y seguimiento compartido.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          {/* Selector de Modo: Ventas vs Captación vs Colegaje */}
          <div className="flex items-center p-1 bg-[var(--bg-surface-raised)] rounded-lg border border-[var(--border-subtle)]">
            <button
              onClick={() => setMode('VENTAS')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                mode === 'VENTAS' ? 'bg-[#D4AF37] text-black shadow-md' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Ventas
            </button>
            <button
              onClick={() => setMode('CAPTACION')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                mode === 'CAPTACION' ? 'bg-[#D4AF37] text-black shadow-md' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Captación
            </button>
            <button
              onClick={() => setMode('COLEGAJE')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
                mode === 'COLEGAJE' ? 'bg-[#00FF88] text-black shadow-md' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Handshake className="w-3.5 h-3.5" />
              <span>Colegaje</span>
            </button>
          </div>

          {/* Selector de las 3 Opciones de Vista */}
          <div className="flex items-center p-1 bg-[var(--bg-surface-raised)] rounded-lg border border-[var(--border-subtle)]">
            <button
              onClick={() => setViewMode('LIST')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                viewMode === 'LIST' 
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-xs' 
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="Vista 1: Lista total con filtros de clasificación"
            >
              <ListFilter className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span className="hidden sm:inline">1. Lista Filtrada</span>
              <span className="sm:hidden">Lista</span>
            </button>

            <button
              onClick={() => setViewMode('KANBAN')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                viewMode === 'KANBAN' 
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-xs' 
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="Vista 2: Tablero Kanban arrastrable por fases"
            >
              <Columns3 className="w-3.5 h-3.5 text-blue-500" />
              <span className="hidden sm:inline">2. Kanban</span>
              <span className="sm:hidden">Kanban</span>
            </button>

            <button
              onClick={() => setViewMode('METRICS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all relative ${
                viewMode === 'METRICS' 
                  ? 'bg-gradient-to-r from-[#D4AF37]/20 to-amber-500/20 text-[#D4AF37] border border-[#D4AF37]/40 shadow-xs' 
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="Vista 3 (Recomendada): Análisis de embudo, tasas de conversión y cuellos de botella"
            >
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">3. Embudo Métrico</span>
              <span className="sm:hidden">Métrico</span>
              <span className="text-[9px] px-1 py-0.2 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded font-bold border border-emerald-500/30">
                Top
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VISTA 1: LISTA TOTAL DE CLIENTES CON FILTRO PARA CLASIFICARLO              */}
      {/* ========================================================================= */}
      {viewMode === 'LIST' && (
        <div className="space-y-4">
          {/* Barra de Filtros Multifactor */}
          <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              {/* Buscador */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-3 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  placeholder="Buscar por cliente, teléfono, email, propiedad o requerimiento..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[#D4AF37] outline-none"
                />
              </div>

              {/* Filtro por Etapa de Embudo */}
              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[#D4AF37] outline-none cursor-pointer"
                >
                  <option value="ALL">Todas las Etapas ({funnelClients.length})</option>
                  {stages.map(st => {
                    const count = funnelClients.filter(c => {
                      const cur = mode === 'VENTAS' ? (c.salesFunnelStage || 'LEAD') : (c.captationFunnelStage || 'PROSPECTO');
                      return cur === st.id;
                    }).length;
                    return (
                      <option key={st.id} value={st.id}>
                        {st.label} ({count})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Filtro por Clasificación / Temperatura del Lead */}
              <div>
                <select
                  value={tempFilter}
                  onChange={(e) => setTempFilter(e.target.value)}
                  className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[#D4AF37] outline-none cursor-pointer"
                >
                  <option value="ALL">Todas las Calificaciones</option>
                  <option value="CALIENTE">🔥 Caliente (Prioridad Inmediata)</option>
                  <option value="TIBIO">⏳ Tibio (Seguimiento 24h)</option>
                  <option value="FRIO">❄️ Frío (Informativo)</option>
                  <option value="DUDA">❓ Duda Técnica</option>
                </select>
              </div>

              {/* Ordenar Por */}
              <div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[#D4AF37] outline-none cursor-pointer"
                >
                  <option value="reciente">Más Recientes</option>
                  <option value="presupuesto">Mayor Presupuesto / Monto</option>
                  <option value="nombre">Nombre (A - Z)</option>
                </select>
              </div>
            </div>

            {/* Resumen del filtro */}
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
              <span>
                Mostrando <strong className="text-[var(--text-primary)]">{filteredListClients.length}</strong> de {funnelClients.length} clientes clasificados.
              </span>
              {(stageFilter !== 'ALL' || tempFilter !== 'ALL' || searchQuery) && (
                <button
                  onClick={() => {
                    setStageFilter('ALL');
                    setTempFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="text-[#D4AF37] hover:underline text-[11px]"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          </div>

          {/* Tabla / Lista Detallada */}
          <div className="bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-[var(--text-primary)]">
                <thead className="bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] font-semibold uppercase text-[10px] tracking-wider border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="py-3 px-4">Cliente / Contacto</th>
                    <th className="py-3 px-4">Interés / Propiedad</th>
                    <th className="py-3 px-4">Presupuesto / Valor</th>
                    <th className="py-3 px-4">Clasificación</th>
                    <th className="py-3 px-4">Etapa del Embudo</th>
                    <th className="py-3 px-4 text-right">Acción Rápida</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredListClients.map((client) => {
                    const currentStageId =
                      mode === 'VENTAS'
                        ? (client.salesFunnelStage || 'LEAD')
                        : mode === 'CAPTACION'
                        ? (client.captationFunnelStage || 'PROSPECTO')
                        : resolveColegajeStage(client);
                    const stageConfig = stages.find(s => s.id === currentStageId) || stages[0];
                    const rawVal = mode === 'VENTAS' ? (client.presupuesto ?? client.propertyPrice) : (client.propertyPrice ?? client.presupuesto);
                    const value = parseNumericValue(rawVal);
                    const currency = client.moneda || 'USD';

                    return (
                      <tr key={client.id} className="hover:bg-[var(--bg-surface-raised)]/60 transition-colors group">
                        {/* Nombre y Contacto */}
                        <td className="py-3 px-4">
                          <div className="font-bold text-[var(--text-primary)] group-hover:text-[#D4AF37] transition-colors">
                            {client.nombreCompleto || client.nombre}
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)] mt-1">
                            {client.telefono && (
                              <a
                                href={`https://wa.me/${client.telefono.replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 hover:text-emerald-500 transition-colors"
                              >
                                <Phone className="w-3 h-3 text-emerald-500" />
                                {client.telefono}
                              </a>
                            )}
                            {client.email && (
                              <span className="inline-flex items-center gap-1 truncate max-w-[150px]">
                                <Mail className="w-3 h-3" />
                                {client.email}
                              </span>
                            )}
                          </div>
                          {client.cedula && (
                            <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                              ID: {client.cedula}
                            </div>
                          )}
                          {client.ultimoMovimientoEmbudo && (
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                              <MessageCircle className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[220px]" title={`${client.ultimoMovimientoEmbudo.motivo}${client.ultimoMovimientoEmbudo.mensajeContexto ? ` - "${client.ultimoMovimientoEmbudo.mensajeContexto}"` : ''}`}>
                                {client.ultimoMovimientoEmbudo.dia || client.ultimoMovimientoEmbudo.hora ? `${client.ultimoMovimientoEmbudo.dia || ''} ${client.ultimoMovimientoEmbudo.hora || ''}: ` : ''}
                                {client.ultimoMovimientoEmbudo.motivo}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Interés / Propiedad */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                            <Building2 className="w-3.5 h-3.5 text-[#D4AF37] flex-shrink-0" />
                            <span className="truncate max-w-[200px]">
                              {client.propertyTitle || client.zonaDeseada || 'No especificada'}
                            </span>
                          </div>
                          {client.tiempoPrevisto && (
                            <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                              Plazo: {client.tiempoPrevisto}
                            </div>
                          )}
                          {client.formaPago && (
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                              Pago: {client.formaPago}
                            </div>
                          )}
                        </td>

                        {/* Presupuesto */}
                        <td className="py-3 px-4 font-mono font-bold text-[#D4AF37]">
                          {value > 0 ? (
                            <div>
                              <div>${(currency === 'USD' ? value : value / effectiveRate).toLocaleString(undefined, { maximumFractionDigits: 0 })} USD</div>
                              <div className="text-[10px] text-[var(--text-secondary)] font-normal">
                                ₡{(currency === 'CRC' ? value : value * effectiveRate).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[var(--text-secondary)] font-sans font-normal text-xs">A convenir</span>
                          )}
                        </td>

                        {/* Clasificación de Temperatura */}
                        <td className="py-3 px-4">
                          {renderTemperatureBadge(client)}
                        </td>

                        {/* Selector de Etapa Directo */}
                        <td className="py-3 px-4">
                          <select
                            value={currentStageId}
                            onChange={(e) => {
                              if (mode === 'VENTAS') {
                                onUpdateClient(client.id, { salesFunnelStage: e.target.value as SalesFunnelStage });
                              } else if (mode === 'CAPTACION') {
                                onUpdateClient(client.id, { captationFunnelStage: e.target.value as CaptationFunnelStage });
                              } else {
                                onUpdateClient(client.id, { colegajeFunnelStage: e.target.value as ColegajeFunnelStage });
                              }
                            }}
                            className={`text-xs font-semibold px-2.5 py-1 rounded-md border outline-none cursor-pointer transition-colors ${stageConfig.bgSoft} ${stageConfig.borderSoft} text-[var(--text-primary)]`}
                          >
                            {stages.map(st => (
                              <option key={st.id} value={st.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Acción rápida de avance y chat */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {onOpenClientModal && (
                              <button
                                type="button"
                                onClick={() => onOpenClientModal(client)}
                                className="px-2 py-1 rounded-md bg-white/10 hover:bg-[#D4AF37] hover:text-black text-[11px] font-semibold text-white/80 transition cursor-pointer"
                                title="Ver y editar ficha en el Directorio"
                              >
                                📋 Ficha
                              </button>
                            )}
                            {client.telefono && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onOpenWhatsAppChat) {
                                    onOpenWhatsAppChat(client);
                                  } else {
                                    const clean = client.telefono.replace(/\D/g, '');
                                    window.open(`https://wa.me/${clean}`, '_blank');
                                  }
                                }}
                                className="p-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/30 transition-all cursor-pointer"
                                title="Abrir chat en la bandeja de WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleQuickNextStage(client.id, currentStageId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--bg-surface-raised)] hover:bg-[#D4AF37] hover:text-black text-[var(--text-primary)] text-[11px] font-medium border border-[var(--border-subtle)] transition-all cursor-pointer"
                              title="Avanzar a la siguiente fase del embudo"
                            >
                              Avanzar <ChevronRight className="w-3 h-3" />
                            </button>
                            {onDeleteClient && (
                              <button
                                type="button"
                                onClick={() => {
                                  const clientName = client.nombreCompleto || client.nombre || 'este cliente';
                                  if (window.confirm(`¿Eliminar a "${clientName}" definitivamente del Embudo, Directorio y Bandeja WhatsApp?`)) {
                                    onDeleteClient(client.id);
                                  }
                                }}
                                className="p-1 rounded-md bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/20 text-xs transition cursor-pointer"
                                title="Eliminar cliente del Embudo, Directorio y WhatsApp"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {filteredListClients.length === 0 && (
                <div className="py-12 text-center text-[var(--text-secondary)]">
                  <ListFilter className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-medium">No se encontraron clientes con los filtros seleccionados.</p>
                  <button
                    onClick={() => {
                      setStageFilter('ALL');
                      setTempFilter('ALL');
                      setSearchQuery('');
                    }}
                    className="mt-2 text-xs text-[#D4AF37] hover:underline"
                  >
                    Restablecer filtros
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VISTA 2: TABLERO KANBAN (CANVAN) PARA ARRASTRAR DE ETAPA A ETAPA          */}
      {/* ========================================================================= */}
      {viewMode === 'KANBAN' && (
        <div className="flex-1 overflow-x-auto pb-4 custom-scrollbar">
          <div className="flex gap-4 min-h-[520px] h-full" style={{ width: `${stages.length * 290}px` }}>
            {stages.map((stage) => {
              const totals = calculateStageTotals(stage.id);
              const { count, totalUsd, totalCrc } = totals;
              const columnClients = funnelClients.filter(c => {
                const currentStage =
                  mode === 'VENTAS'
                    ? (c.salesFunnelStage || 'LEAD')
                    : mode === 'CAPTACION'
                    ? (c.captationFunnelStage || 'PROSPECTO')
                    : resolveColegajeStage(c);
                return currentStage === stage.id;
              });

              return (
                <div
                  key={stage.id}
                  className="w-[290px] flex-shrink-0 flex flex-col bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden transition-all hover:border-[var(--accent-primary)]/40 shadow-xs"
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, stage.id)}
                >
                  {/* Encabezado de la Columna */}
                  <div className="p-3.5 bg-[var(--bg-surface-raised)] border-b border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${stage.color} shadow-sm`} />
                        <h3 className="font-bold text-[var(--text-primary)] text-sm tracking-wide">{stage.label}</h3>
                      </div>
                      <span className="text-xs font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] px-2.5 py-0.5 rounded-full border border-[var(--border-subtle)]">
                        {count}
                      </span>
                    </div>
                    
                    {/* Montos totales de la etapa y comisión en circulación */}
                    <div className="space-y-1.5 bg-[var(--bg-main)] p-2.5 rounded-lg border border-[var(--border-subtle)]">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[var(--text-secondary)] text-[11px]">Volumen:</span>
                        <span className="text-[#D4AF37] font-bold">
                          ${totalUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })} USD
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-secondary)]">
                        <span>Colones:</span>
                        <span>₡{totalCrc.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                      </div>

                      {/* Comisión en circulación para la Agencia */}
                      <div className="pt-1.5 mt-1 border-t border-white/10 space-y-0.5 text-[10px] font-mono">
                        <div className="flex items-center justify-between text-emerald-400 font-semibold">
                          <span>💼 Com. Agencia:</span>
                          <strong>${totals.agencyCommissionUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })} USD</strong>
                        </div>
                        <div className="flex items-center justify-between text-emerald-400/80 text-[9px]">
                          <span>En Colones:</span>
                          <span>₡{totals.agencyCommissionCrc.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                        </div>
                        {mode === 'COLEGAJE' && (
                          <div className="flex items-center justify-between text-blue-300">
                            <span>🤝 Colegas Aliados:</span>
                            <strong>${totals.brokerCommissionUsd.toLocaleString()}</strong>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Tarjetas Arrastrables */}
                  <div className="flex-1 p-2.5 space-y-2.5 overflow-y-auto custom-scrollbar">
                    {columnClients.map((client, cIdx) => {
                      const latestDispatch = Array.isArray(client.historialEnviosPropiedades) && client.historialEnviosPropiedades.length > 0
                        ? client.historialEnviosPropiedades[0]
                        : null;
                      const firstShared = Array.isArray(client.propiedadesCompartidas) && client.propiedadesCompartidas.length > 0
                        ? client.propiedadesCompartidas[0]
                        : null;
                      const propTitle = firstShared?.propertyTitle || client.propertyTitle || latestDispatch?.propertyTitle || client.ultimoInmuebleEnviado;
                      const propRef = firstShared?.propertyRef || client.propertyRef || latestDispatch?.propertyRef;
                      const propRel = firstShared?.tipoRelacion;

                      const rawVal = mode === 'VENTAS'
                        ? (client.presupuesto ?? client.propertyPrice ?? firstShared?.propertyPrice)
                        : (client.propertyPrice ?? client.presupuesto ?? firstShared?.propertyPrice);
                      const value = parseNumericValue(rawVal);
                      const currency = client.moneda || 'USD';

                      // Detección de notas / requerimiento clave
                      const noteText = client.notas || client.observaciones || client.whatsappExtraction?.detallesClave?.datosParaPublicacionOBusqueda || '';
                      const cleanNote = noteText.replace(/^\[.*?\]\s*/, '').trim();

                      // Detección de comprador vinculado para colegas
                      const linkedBuyer = (client as any).clienteInvolucradoNombre || (client as any).compradorAsociadoNombre;

                      return (
                        <div
                          key={client.id ? `funnel-${stage.id}-${client.id}` : `funnel-${stage.id}-${cIdx}`}
                          draggable
                          onDragStart={(e) => handleDragStart(e, client.id)}
                          className="bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)] hover:border-[#D4AF37]/50 cursor-grab active:cursor-grabbing shadow-xs transition-all group hover:bg-[var(--bg-surface)] space-y-2"
                        >
                          {/* Encabezado de la Tarjeta */}
                          <div className="flex justify-between items-start gap-1">
                            <div className="min-w-0 flex-1">
                              <h4 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (onOpenClientModal) onOpenClientModal(client);
                                }}
                                title="Abrir ficha completa del cliente en el Directorio"
                                className="text-xs font-bold text-[var(--text-primary)] truncate group-hover:text-[#D4AF37] transition-colors cursor-pointer hover:underline"
                              >
                                {client.nombreCompleto || client.nombre}
                              </h4>
                              {client.telefono && (
                                <span className="text-[10px] text-white/40 font-mono">
                                  {client.telefono}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {onOpenClientModal && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenClientModal(client);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-[#D4AF37] hover:text-black text-[9px] font-bold text-white/80 transition cursor-pointer"
                                  title="Ver y editar ficha en el Directorio"
                                >
                                  📋 Ficha
                                </button>
                              )}
                              {onDeleteClient && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const clientName = client.nombreCompleto || client.nombre || 'este cliente';
                                    if (window.confirm(`¿Eliminar a "${clientName}" definitivamente del Embudo, Directorio y Bandeja WhatsApp?`)) {
                                      onDeleteClient(client.id);
                                    }
                                  }}
                                  className="p-1 rounded bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/20 text-[9px] transition cursor-pointer"
                                  title="Eliminar cliente del Embudo, Directorio y WhatsApp"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                </button>
                              )}
                              {renderTemperatureBadge(client)}
                            </div>
                          </div>

                          {/* Clasificación de Colegaje */}
                          {mode === 'COLEGAJE' && (
                            <div className="flex flex-wrap gap-1">
                              <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30">
                                {client.colegajeDirection === 'CORREDOR_LE_SOLICITAMOS'
                                  ? '🤝 Le Solicitamos Propiedad'
                                  : '🤝 Nos Solicita Propiedad'}
                              </span>
                              {linkedBuyer && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                                  👤 Comprador: {linkedBuyer}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Badges de Ventas: Ficha Enviada por WhatsApp o Cita Agendada */}
                          {mode === 'VENTAS' && (
                            <div className="flex flex-wrap gap-1">
                              {latestDispatch && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                                  📤 Ficha enviada por WhatsApp
                                </span>
                              )}
                              {client.salesFunnelStage === 'VISITA_COORDINADA' && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                  📅 Visita Coordinada
                                </span>
                              )}
                              {(client as any).esColegaje || (client as any).colegaAsociadoNombre ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30">
                                  🤝 En Colegaje ({(client as any).colegaAsociadoNombre || 'Colega'})
                                </span>
                              ) : null}
                            </div>
                          )}
                          
                          {/* Propiedad Asociada / Portafolio */}
                          {(propTitle || client.zonaDeseada) && (
                            <div className="p-2 bg-[var(--bg-main)]/80 rounded-lg border border-[var(--border-subtle)] space-y-0.5">
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="flex items-center gap-1 text-[var(--text-secondary)] font-medium">
                                  <Building2 className="w-3 h-3 text-[#D4AF37] shrink-0" />
                                  <span className="truncate">Inmueble Asociado:</span>
                                </span>
                                {propRel && (
                                  <span className="text-[9px] font-semibold px-1 rounded bg-[#D4AF37]/15 text-[#D4AF37] shrink-0">
                                    {propRel === 'VISITADA' ? '📅 Visitada' : propRel === 'EN_OFERTA' ? '💰 En Oferta' : propRel === 'CIERRE_GANADO' ? '🏆 Cerrada' : propRel === 'PROPIEDAD_ADECUADA' ? '⭐ Adecuada' : propRel}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                                {propRef ? <span className="font-mono text-[#D4AF37] font-bold">[{propRef}] </span> : ''}
                                {propTitle || `Busca en: ${client.zonaDeseada}`}
                              </p>
                            </div>
                          )}

                          {/* Extracto de Notas / Requerimiento */}
                          {cleanNote && (
                            <div className="text-[10px] text-white/70 bg-white/[0.03] p-1.5 rounded border border-white/5 line-clamp-2 italic" title={cleanNote}>
                              💬 "{cleanNote}"
                            </div>
                          )}

                          {/* Último Movimiento en Etapa del Embudo (Contexto WhatsApp / CRM) */}
                          {client.ultimoMovimientoEmbudo && (
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onOpenWhatsAppChat) {
                                  onOpenWhatsAppChat(client);
                                }
                              }}
                              className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 hover:border-emerald-500/40 rounded-md text-[10px] space-y-0.5 cursor-pointer transition group/mov"
                              title="Clic para ver este mensaje y abrir el chat en la Bandeja WhatsApp"
                            >
                              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                                <span className="flex items-center gap-1">
                                  <MessageCircle className="w-3 h-3 shrink-0 group-hover/mov:scale-110 transition-transform" />
                                  <span>Último Movimiento ({client.ultimoMovimientoEmbudo.origen})</span>
                                </span>
                                <span className="font-mono text-[9px] opacity-80 flex items-center gap-1">
                                  <span>
                                    {client.ultimoMovimientoEmbudo.dia || client.ultimoMovimientoEmbudo.hora
                                      ? `${client.ultimoMovimientoEmbudo.dia ? client.ultimoMovimientoEmbudo.dia + ' ' : ''}${client.ultimoMovimientoEmbudo.hora || ''}`
                                      : (client.ultimoMovimientoEmbudo.fecha ? new Date(client.ultimoMovimientoEmbudo.fecha).toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' }) : '')}
                                  </span>
                                  <ArrowUpRight className="w-2.5 h-2.5 opacity-60 group-hover/mov:opacity-100" />
                                </span>
                              </div>
                              <p className="text-[10px] text-[var(--text-primary)] font-medium leading-tight">
                                {client.ultimoMovimientoEmbudo.motivo}
                              </p>
                              {client.ultimoMovimientoEmbudo.mensajeContexto && (
                                <p className="text-[9px] text-[var(--text-secondary)] italic truncate" title={client.ultimoMovimientoEmbudo.mensajeContexto}>
                                  "{client.ultimoMovimientoEmbudo.mensajeContexto}"
                                </p>
                              )}
                            </div>
                          )}

                          {/* Contacto / Tiempo previsto */}
                          {client.tiempoPrevisto && (
                            <div className="text-[10px] text-[var(--text-secondary)]">
                              ⏱️ Plazo: <span className="text-[var(--text-primary)] font-medium">{client.tiempoPrevisto}</span>
                            </div>
                          )}

                          {/* Desglose Financiero Destacado de Comisión para Colegaje */}
                          {mode === 'COLEGAJE' && (
                            (() => {
                              const comm = calculateColegajeCommissions(
                                value,
                                client.propertyOperation || 'VENTA',
                                client.colegajeComisionTotalPct || 5,
                                client.colegajeComisionPct || 50
                              );
                              return (
                                <div className="p-2 bg-[#080808] border border-[#00FF88]/25 rounded-lg space-y-1 text-[10px]">
                                  <div className="flex items-center justify-between">
                                    <span className="text-white/50">Comisión Total ({comm.totalCommissionPct}%):</span>
                                    <span className="text-[#D4AF37] font-bold font-mono">${comm.totalCommissionUsd.toLocaleString()} USD</span>
                                  </div>
                                  <div className="flex items-center justify-between text-emerald-400 font-mono font-semibold">
                                    <span>💼 Nuestra Agencia ({comm.agencySplitPct}%):</span>
                                    <span>${comm.agencyCommissionUsd.toLocaleString()}</span>
                                  </div>
                                  <div className="flex items-center justify-between text-blue-300 font-mono font-semibold">
                                    <span>🤝 Colega ({comm.brokerSplitPct}%):</span>
                                    <span>${comm.brokerCommissionUsd.toLocaleString()}</span>
                                  </div>
                                </div>
                              );
                            })()
                          )}

                          {/* Footer de Tarjeta: Monto y Selector / Botón de Avance */}
                          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                            <div className="font-mono text-xs font-bold text-[#D4AF37]">
                              {value > 0 ? (
                                <div>
                                  <div>${(currency === 'CRC' ? value / effectiveRate : value).toLocaleString(undefined, { maximumFractionDigits: 0 })} USD</div>
                                  <div className="text-[9px] text-[var(--text-secondary)] font-normal">
                                    ₡{(currency === 'USD' ? value * effectiveRate : value).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-[var(--text-secondary)] font-normal">A convenir</span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {client.telefono && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (onOpenWhatsAppChat) {
                                      onOpenWhatsAppChat(client);
                                    } else {
                                      const clean = client.telefono.replace(/\D/g, '');
                                      window.open(`https://wa.me/${clean}`, '_blank');
                                    }
                                  }}
                                  className="p-1 rounded bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/30 text-[10px] font-bold transition cursor-pointer"
                                  title="Abrir chat en la bandeja de WhatsApp"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <select
                                value={stage.id}
                                onChange={(e) => {
                                  if (mode === 'VENTAS') {
                                    onUpdateClient(client.id, { salesFunnelStage: e.target.value as SalesFunnelStage });
                                  } else if (mode === 'CAPTACION') {
                                    onUpdateClient(client.id, { captationFunnelStage: e.target.value as CaptationFunnelStage });
                                  } else {
                                    const colStage = e.target.value as ColegajeFunnelStage;
                                    const salesMap: Record<ColegajeFunnelStage, SalesFunnelStage> = {
                                      'CONTACTO_ALIANZA': 'LEAD',
                                      'PROPIEDADES_PROPUESTAS': 'CONTACTADO',
                                      'VISITA_CONJUNTA': 'VISITA_COORDINADA',
                                      'OFERTA_EN_CURSO': 'NEGOCIACION',
                                      'CIERRE_Y_COMISION': 'CIERRE',
                                      'GANADA': 'GANADA',
                                      'PERDIDA': 'PERDIDA',
                                    };
                                    onUpdateClient(client.id, {
                                      colegajeFunnelStage: colStage,
                                      salesFunnelStage: salesMap[colStage] || 'CONTACTADO',
                                    });
                                  }
                                }}
                                className="bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-[10px] text-[var(--text-primary)] font-semibold outline-none cursor-pointer focus:border-[#D4AF37]"
                              >
                                {stages.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    
                    {columnClients.length === 0 && (
                      <div className="h-28 flex flex-col items-center justify-center border-2 border-dashed border-[var(--border-subtle)] rounded-lg text-[var(--text-secondary)] text-xs font-medium gap-1">
                        <span>Soltar prospecto aquí</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VISTA 3 (RECOMENDADA): EMBUDO MÉTRICO, CONVERSIÓN & CUELLOS DE BOTELLA      */}
      {/* ========================================================================= */}
      {viewMode === 'METRICS' && (
        <div className="space-y-6">
          {/* Tarjetas de Métricas Clave (KPIs Ejecutivos) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Tasa de Cierre / Win Rate */}
            <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs mb-2">
                <span>Tasa de Cierre (Win Rate)</span>
                <Percent className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-bold text-[var(--text-primary)] flex items-baseline gap-2">
                {funnelMetrics.globalWinRate}%
                <span className="text-xs font-normal text-emerald-600 dark:text-emerald-400">éxito global</span>
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                Leads que alcanzaron cierre exitoso
              </div>
            </div>

            {/* Pipeline Activo Total */}
            <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs mb-2">
                <span>Pipeline Total en Juego</span>
                <DollarSign className="w-4 h-4 text-[#D4AF37]" />
              </div>
              <div className="text-2xl font-bold text-[#D4AF37] font-mono">
                ${funnelMetrics.totalPipelineUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1 font-mono">
                ₡{funnelMetrics.totalPipelineCrc.toLocaleString(undefined, { maximumFractionDigits: 0 })} CRC
              </div>
            </div>

            {/* Ticket Promedio */}
            <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs mb-2">
                <span>Ticket Promedio / Inmueble</span>
                <BarChart3 className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-2xl font-bold text-[var(--text-primary)] font-mono">
                ${funnelMetrics.avgTicket.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                Presupuesto promedio por prospecto
              </div>
            </div>

            {/* Cuello de Botella Detectado */}
            <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-rose-500/20 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs mb-2">
                <span>Punto de Fricción (Cuello)</span>
                <AlertCircle className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-lg font-bold text-rose-600 dark:text-rose-300 truncate">
                {funnelMetrics.bottleneck}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                Fase con mayor acumulación de prospectos
              </div>
            </div>
          </div>

          {/* Gráfico Visual del Embudo Escalonado (Conversion Flow) */}
          <div className="bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)] shadow-xs space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-[#D4AF37]" />
                  Flujo de Conversión Escalonado por Etapas
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Visualice el porcentaje de prospectos que avanzan o se pierden en cada transición del embudo.
                </p>
              </div>
              <span className="text-xs text-[var(--text-secondary)]">
                Total en Embudo: <strong className="text-[var(--text-primary)]">{funnelClients.length}</strong>
              </span>
            </div>

            {/* Pirámide / Barras de Embudo */}
            <div className="space-y-3">
              {(funnelMetrics?.stageData || []).map((item, idx) => {
                const total = funnelClients.length || 1;
                const percentageOfTotal = Math.round((item.count / total) * 100);
                
                // Conversión respecto a la etapa previa
                const prevCount = idx > 0 ? funnelMetrics.stageData[idx - 1].count : item.count;
                const stepConversion = prevCount > 0 ? Math.round((item.count / prevCount) * 100) : 0;

                return (
                  <div key={item.stage.id} className="bg-[var(--bg-surface-raised)] p-4 rounded-lg border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${item.stage.color}`} />
                        <span className="font-bold text-[var(--text-primary)] text-sm">{item.stage.label}</span>
                        <span className="text-[var(--text-secondary)]">({item.count} clientes)</span>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        {idx > 0 && (
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            Paso previo: <strong className="text-[var(--text-primary)] font-mono">{stepConversion}%</strong>
                          </span>
                        )}
                        <span className="font-mono font-bold text-[#D4AF37]">
                          ${item.usd.toLocaleString(undefined, { maximumFractionDigits: 0 })} USD
                        </span>
                      </div>
                    </div>

                    {/* Barra de progreso visual con gradiente proporcional */}
                    <div className="w-full bg-[var(--bg-main)] h-3.5 rounded-full overflow-hidden border border-[var(--border-subtle)] flex">
                      <div
                        className={`h-full ${item.stage.color} transition-all duration-500 rounded-full`}
                        style={{ width: `${Math.max(percentageOfTotal, 3)}%` }}
                        title={`${percentageOfTotal}% del total`}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)] pt-1">
                      <span>Representa el {percentageOfTotal}% del volumen total de prospectos</span>
                      {item.count > 0 && (
                        <button
                          onClick={() => {
                            setStageFilter(item.stage.id);
                            setViewMode('LIST');
                          }}
                          className="text-[#D4AF37] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          Ver estos {item.count} clientes en Lista <ArrowRight className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recomendaciones Estratégicas Automatizadas */}
          <div className="bg-[var(--bg-surface)] p-5 rounded-xl border border-[#D4AF37]/30 flex items-start gap-4 shadow-xs">
            <div className="p-2.5 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37] flex-shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[var(--text-primary)]">
                Recomendación del Asistente Comercial de PropTech
              </h4>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {funnelMetrics.bottleneck === 'Lead Nuevo' || funnelMetrics.bottleneck === 'Prospecto'
                  ? 'Tienes prospectos recién ingresados sin primer contacto. Dispara mensajes automáticos de bienvenida vía WhatsApp para reducir el tiempo de respuesta a menos de 5 minutos.'
                  : funnelMetrics.bottleneck === 'Visita Coord.'
                  ? 'Hay una concentración de prospectos esperando visita. Confirma con ellos 24 horas antes solicitando placa del vehículo para garantizar el acceso al condominio y evitar cancelaciones.'
                  : funnelMetrics.bottleneck === 'Negociación'
                  ? 'Clientes en negociación representan el mayor valor del pipeline. Envía comparativas de costos de traspaso (3.7%) y pre-aprobación bancaria para acelerar la firma del contrato de arras.'
                  : 'El embudo mantiene un flujo saludable. Continúa calificando leads calientes para mantener el ritmo de cierres mensual.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
