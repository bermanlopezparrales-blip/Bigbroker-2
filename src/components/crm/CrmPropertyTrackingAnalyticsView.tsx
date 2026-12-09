import React, { useState, useEffect, useMemo } from 'react';
import {
  Globe,
  Flame,
  Send,
  Mail,
  MessageCircle,
  Eye,
  Clock,
  TrendingUp,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CalendarCheck,
  MapPin,
  Compass,
  Navigation,
  Search,
  Filter,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Award,
  Users,
  Zap,
  BellRing,
  Building,
  Phone,
  ArrowUpRight,
  Check,
  X,
} from 'lucide-react';
import {
  PropertyShareRecord,
  NextBestActionItem,
  PropertyRankingItem,
  TrackingAnalyticsResponse,
} from '../../types/propertyTracking';
import {
  fetchTrackingAnalytics,
  updateTrackingAction,
  triggerTrackingDigest,
} from '../../services/propertyTrackingService';
import { ClientRecord, Property } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { SmartScheduleFollowUpModal } from './SmartScheduleFollowUpModal';
import { IdentifyLeadModal } from './IdentifyLeadModal';
import { QuickFollowUpTemplatesModal } from './QuickFollowUpTemplatesModal';
import { buildWhatsAppUrl, openWhatsAppUrl } from '../../utils/phoneUtils';
import { UserCheck, UserPlus, Sparkles, MessageSquare } from 'lucide-react';

interface Props {
  clients: ClientRecord[];
  properties: Property[];
  onOpenCalendarSchedule?: (prefill: {
    title: string;
    clientName: string;
    clientPhone?: string;
    propertyRef: string;
    propertyTitle: string;
    location?: string;
    notes: string;
  }) => void;
  onSelectClient?: (client: ClientRecord) => void;
  onClientSaved?: (client: ClientRecord) => void;
}

export const CrmPropertyTrackingAnalyticsView: React.FC<Props> = ({
  clients,
  properties,
  onOpenCalendarSchedule,
  onSelectClient,
  onClientSaved,
}) => {
  const { settings } = useAgencySettings();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<TrackingAnalyticsResponse | null>(null);
  const [selectedAdvisor, setSelectedAdvisor] = useState<string>('TODOS');
  const [dateRange, setDateRange] = useState<string>('30d');
  const [channelFilter, setChannelFilter] = useState<'TODOS' | 'WHATSAPP' | 'WEB_ORGANICO' | 'EMAIL'>('TODOS');
  const [propertySearch, setPropertySearch] = useState('');
  const [selectedPropertyModal, setSelectedPropertyModal] = useState<PropertyRankingItem | null>(null);

  // Captura y vinculación rápida de teléfono directo desde el Radar
  const [inlinePhoneMap, setInlinePhoneMap] = useState<Record<string, string>>({});
  const [savingPhoneId, setSavingPhoneId] = useState<string | null>(null);

  const handleSaveInlinePhone = async (shareId: string) => {
    const raw = (inlinePhoneMap[shareId] || '').trim();
    const clean = raw.replace(/\D/g, '');
    if (clean.length < 8) {
      showToast('Ingresa un número telefónico válido (mínimo 8 dígitos).');
      return;
    }
    const finalPhone = clean.length === 8 ? `506${clean}` : clean;
    setSavingPhoneId(shareId);
    try {
      const { identifyTrackingLead } = await import('../../services/propertyTrackingService');
      const res = await identifyTrackingLead({
        shareId,
        clientTelefono: finalPhone,
        clientNombre: `Prospecto WhatsApp (${finalPhone})`,
      });
      if (res.success) {
        showToast('✅ Teléfono vinculado exitosamente.');
        loadData();
      }
    } catch (err) {
      showToast('Error al vincular teléfono.');
    } finally {
      setSavingPhoneId(null);
    }
  };

  // Estados de Modales Inteligentes
  const [scheduleModalState, setScheduleModalState] = useState<{
    isOpen: boolean;
    shareId?: string;
    clientName: string;
    clientPhone?: string;
    clientEmail?: string;
    clientId?: string;
    propertyRef: string;
    propertyTitle: string;
    propertyLocation?: string;
    telemetryContext?: string;
    advisorName?: string;
  }>({
    isOpen: false,
    clientName: '',
    propertyRef: '',
    propertyTitle: '',
  });

  const [identifyModalState, setIdentifyModalState] = useState<{
    isOpen: boolean;
    shareId: string;
    propertyRef: string;
    propertyTitle: string;
    currentName?: string;
    currentPhone?: string;
  }>({
    isOpen: false,
    shareId: '',
    propertyRef: '',
    propertyTitle: '',
  });

  const [followUpModalState, setFollowUpModalState] = useState<{
    isOpen: boolean;
    clientName: string;
    clientPhone?: string;
    propertyRef: string;
    propertyTitle: string;
    shareId?: string;
  }>({
    isOpen: false,
    clientName: '',
    propertyRef: '',
    propertyTitle: '',
  });

  // Helper para buscar y vincular clientes del Directorio CRM
  const findClientInDirectory = (item: { clientId?: string; clientTelefono?: string; clientNombre?: string }) => {
    if (item.clientId) {
      const found = clients.find((c) => c.id === item.clientId);
      if (found) return found;
    }
    if (item.clientTelefono) {
      const cleanPhone = item.clientTelefono.replace(/\D/g, '').slice(-8);
      if (cleanPhone.length >= 8) {
        const found = clients.find(
          (c) => (c.telefono || '').replace(/\D/g, '').slice(-8) === cleanPhone
        );
        if (found) return found;
      }
    }
    if (item.clientNombre && !item.clientNombre.toLowerCase().includes('prospecto web')) {
      const found = clients.find(
        (c) => c.nombre?.toLowerCase().trim() === item.clientNombre?.toLowerCase().trim()
      );
      if (found) return found;
    }
    return null;
  };

  // Helper para formatear fecha y hora exacta amigable en zona horaria local
  const formatFullDateTime = (isoDate?: string) => {
    if (!isoDate) return 'Reciente';
    try {
      const d = new Date(isoDate);
      if (isNaN(d.getTime())) return isoDate;
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

      const isToday = d.toDateString() === now.toDateString();
      const yesterday = new Date();
      yesterday.setDate(now.getDate() - 1);
      const isYesterday = d.toDateString() === yesterday.toDateString();

      if (diffMins >= 0 && diffMins < 5) return `Hace un momento (${timeStr})`;
      if (diffMins >= 5 && diffMins < 45) return `Hace ${diffMins} min (${timeStr})`;
      if (isToday) return `Hoy a las ${timeStr}`;
      if (isYesterday) return `Ayer a las ${timeStr}`;
      const dateStr = d.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: 'numeric' });
      return `${dateStr} a las ${timeStr}`;
    } catch {
      return isoDate || 'Reciente';
    }
  };

  // Digest modal / feedback
  const [isTriggeringDigest, setIsTriggeringDigest] = useState(false);
  const [digestSuccessMsg, setDigestSuccessMsg] = useState<string | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchTrackingAnalytics(selectedAdvisor, dateRange);
      setData(res);
    } catch (err) {
      console.error('[TrackingView] Error cargando analítica:', err);
      showToast('No se pudo actualizar la información de telemetría.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // Auto-refresco en tiempo real cada 8 segundos para reflejar interacciones en vivo
    const pollInterval = setInterval(() => {
      fetchTrackingAnalytics(selectedAdvisor, dateRange)
        .then((res) => setData(res))
        .catch(() => {});
    }, 8000);
    return () => clearInterval(pollInterval);
  }, [selectedAdvisor, dateRange]);

  // Lista de asesores disponibles
  const advisorsList = useMemo(() => {
    const list: string[] = [];
    if (settings?.agents) {
      settings.agents.forEach((ag) => {
        if (ag.name && !list.includes(ag.name)) list.push(ag.name);
      });
    }
    return list;
  }, [settings?.agents]);

  // Ranking filtrado por canal y búsqueda
  const filteredRanking = useMemo(() => {
    if (!data?.rankingProperties) return [];
    return data.rankingProperties.filter((p) => {
      if (channelFilter === 'WHATSAPP' && p.whatsappShares === 0) return false;
      if (channelFilter === 'WEB_ORGANICO' && (!p.organicVisits || p.organicVisits === 0)) return false;
      if (channelFilter === 'EMAIL' && p.emailShares === 0) return false;
      if (propertySearch.trim()) {
        const q = propertySearch.toLowerCase();
        const match =
          p.propertyRef.toLowerCase().includes(q) ||
          p.propertyTitle.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [data?.rankingProperties, channelFilter, propertySearch]);

  // Radar filtrado por canal
  const filteredRadar = useMemo(() => {
    if (!data?.priorityRadar) return [];
    return data.priorityRadar.filter((r) => {
      if (channelFilter === 'WHATSAPP' && r.channel !== 'WHATSAPP' && r.channel !== 'WHATSAPP_VIRAL') return false;
      if (channelFilter === 'WEB_ORGANICO' && r.channel !== 'WEB_ORGANICO') return false;
      if (channelFilter === 'EMAIL' && r.channel !== 'EMAIL') return false;
      return true;
    });
  }, [data?.priorityRadar, channelFilter]);

  // Manejar acción tomada sobre una sugerencia del radar
  const handleAction = async (
    shareId: string,
    action: 'AGENDADA' | 'CONTACTADA' | 'DESCARTADA',
    notes?: string
  ) => {
    try {
      const res = await updateTrackingAction({ shareId, action, notes });
      if (res.success) {
        showToast(
          action === 'AGENDADA'
            ? '📅 Visita marcada como agendada en agenda CRM.'
            : action === 'CONTACTADA'
            ? '✅ Cliente marcado como contactado.'
            : 'Sugerencia descartada.'
        );
        loadData();
      }
    } catch (e) {
      showToast('Error al actualizar acción.');
    }
  };

  // Disparar WhatsApp al cliente con texto sugerido
  const handleOpenWhatsAppClient = (phone?: string, text?: string, shareId?: string) => {
    if (!phone) {
      showToast('Este cliente no tiene número telefónico registrado.');
      return;
    }
    const url = buildWhatsAppUrl(phone, text || '');
    openWhatsAppUrl(url);
    if (shareId) {
      handleAction(shareId, 'CONTACTADA', 'Contacto por WhatsApp sugerido');
    }
  };

  // Disparar resumen bajo demanda
  const handleTriggerManualDigest = async (hour: '8am' | '3pm' | 'manual') => {
    setIsTriggeringDigest(true);
    setDigestSuccessMsg(null);
    try {
      const res = await triggerTrackingDigest({
        hour,
        advisorEmail: selectedAdvisor !== 'TODOS' ? undefined : undefined,
      });
      if (res.success) {
        setDigestSuccessMsg(
          `✅ Resumen ${hour.toUpperCase()} emitido exitosamente a los asesores (${res.hotLeadsFound} leads calientes reportados).`
        );
        showToast('Resumen enviado por correo electrónico.');
        loadData();
      }
    } catch (e) {
      showToast('Error al enviar resumen.');
    } finally {
      setIsTriggeringDigest(false);
    }
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '0s';
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-[9995] bg-[#D4AF37] text-black px-4 py-2.5 rounded-xl font-bold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Controls */}
      <div className="bg-[#0A0A0A] rounded-2xl p-6 border border-white/10 shadow-xl flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0 shadow-inner">
            <Flame className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Radar de Tracción & Telemetría de Propiedades
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Seguimiento WhatsApp + Gmail Activo
              </span>
            </div>
            <p className="text-white/60 text-xs sm:text-sm mt-1 max-w-3xl">
              Monitoreo en tiempo real de quién abre cada propiedad enviada, cuántos minutos dedican a
              leerla, cuántas fotos ven y qué acciones prioritarias debe tomar el asesor hoy antes de
              que se enfríen los compradores.
            </p>
          </div>
        </div>

        {/* Action button: Disparar Resumen */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => handleTriggerManualDigest('manual')}
            disabled={isTriggeringDigest}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-black font-bold text-xs hover:brightness-110 transition shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isTriggeringDigest ? (
              <RefreshCw className="w-4 h-4 animate-spin text-black" />
            ) : (
              <Zap className="w-4 h-4 text-black" />
            )}
            <span>Disparar Resumen Ahora (8 AM / 3 PM)</span>
          </button>

          <button
            onClick={loadData}
            disabled={loading}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white transition cursor-pointer"
            title="Refrescar métricas"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {digestSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{digestSuccessMsg}</span>
          </div>
          <button
            onClick={() => setDigestSuccessMsg(null)}
            className="text-emerald-400/80 hover:text-emerald-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-[#121212] rounded-2xl p-4 border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          {/* Asesor */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/50 font-medium">Asesor:</span>
            <select
              value={selectedAdvisor}
              onChange={(e) => setSelectedAdvisor(e.target.value)}
              className="bg-[#1A1A1A] border border-white/15 text-white text-xs rounded-xl px-3 py-2 outline-none focus:border-[#D4AF37]"
            >
              <option value="TODOS">Todos los Asesores</option>
              {advisorsList.map((adv) => (
                <option key={adv} value={adv}>
                  {adv}
                </option>
              ))}
            </select>
          </div>

          {/* Rango */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/50 font-medium">Rango:</span>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="bg-[#1A1A1A] border border-white/15 text-white text-xs rounded-xl px-3 py-2 outline-none focus:border-[#D4AF37]"
            >
              <option value="7d">Últimos 7 días</option>
              <option value="30d">Últimos 30 días</option>
              <option value="90d">Últimos 90 días</option>
              <option value="all">Histórico Total</option>
            </select>
          </div>

          {/* Canal */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/50 font-medium">Canal:</span>
            <div className="inline-flex rounded-xl bg-black/40 border border-white/10 p-1">
              <button
                onClick={() => setChannelFilter('TODOS')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  channelFilter === 'TODOS'
                    ? 'bg-[#D4AF37] text-black shadow'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setChannelFilter('WHATSAPP')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                  channelFilter === 'WHATSAPP'
                    ? 'bg-emerald-500 text-white shadow'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <MessageCircle className="w-3 h-3" />
                WhatsApp
              </button>
              <button
                onClick={() => setChannelFilter('WEB_ORGANICO')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                  channelFilter === 'WEB_ORGANICO'
                    ? 'bg-cyan-500 text-black shadow'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <Globe className="w-3 h-3" />
                Web Orgánico
              </button>
              <button
                onClick={() => setChannelFilter('EMAIL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                  channelFilter === 'EMAIL'
                    ? 'bg-red-500 text-white shadow'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <Mail className="w-3 h-3" />
                Email
              </button>
            </div>
          </div>
        </div>

        {/* Resumen Programado Badge */}
        <div className="flex items-center gap-2 text-xs text-white/60 bg-white/5 px-3 py-1.5 rounded-xl border border-white/10">
          <BellRing className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Resúmenes automáticos: <strong>8:00 AM</strong> y <strong>3:00 PM</strong></span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* WhatsApp */}
        <div className="bg-[#121212] rounded-2xl p-4 border border-white/10 flex flex-col justify-between shadow-lg">
          <div className="flex items-center justify-between text-emerald-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Enviadas WhatsApp
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white">
            {data?.kpis.totalWhatsApp || 0}
          </div>
          <div className="text-[11px] text-emerald-400/80 mt-1 flex items-center gap-1">
            <span>Enlace Ficha Rastreado</span>
          </div>
        </div>

        {/* Web Orgánico */}
        <div className="bg-[#121212] rounded-2xl p-4 border border-white/10 flex flex-col justify-between shadow-lg">
          <div className="flex items-center justify-between text-cyan-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Web Orgánico
            </span>
            <div className="w-8 h-8 rounded-xl bg-cyan-500/15 flex items-center justify-center">
              <Globe className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-cyan-400">
            {data?.kpis.totalOrganic || 0}
          </div>
          <div className="text-[11px] text-cyan-400/80 mt-1 flex items-center gap-1">
            <span>Buscador & Portal Web</span>
          </div>
        </div>

        {/* Email */}
        <div className="bg-[#121212] rounded-2xl p-4 border border-white/10 flex flex-col justify-between shadow-lg">
          <div className="flex items-center justify-between text-red-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Enviadas Email
            </span>
            <div className="w-8 h-8 rounded-xl bg-red-500/15 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white">
            {data?.kpis.totalEmail || 0}
          </div>
          <div className="text-[11px] text-red-400/80 mt-1 flex items-center gap-1">
            <span>Píxel 1x1 + Botón 4K</span>
          </div>
        </div>

        {/* Apertura Global */}
        <div className="bg-[#121212] rounded-2xl p-4 border border-white/10 flex flex-col justify-between shadow-lg">
          <div className="flex items-center justify-between text-blue-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Tasa de Apertura
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/15 flex items-center justify-center">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white">
            {data?.kpis.openRatePct || 0}%
          </div>
          <div className="text-[11px] text-blue-400/80 mt-1">
            {data?.kpis.totalOpens || 0} de {data?.kpis.totalShares || 0} abiertas
          </div>
        </div>

        {/* Retención Promedio */}
        <div className="bg-[#121212] rounded-2xl p-4 border border-white/10 flex flex-col justify-between shadow-lg">
          <div className="flex items-center justify-between text-[#D4AF37] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Retención Media
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#D4AF37]">
            {formatDuration(data?.kpis.avgDurationSeconds || 0)}
          </div>
          <div className="text-[11px] text-white/50 mt-1">Tiempo de lectura en ficha</div>
        </div>

        {/* Leads Calientes */}
        <div className="bg-[#121212] rounded-2xl p-4 border border-white/10 flex flex-col justify-between shadow-lg relative overflow-hidden">
          {(data?.kpis.hotLeadsCount || 0) > 0 && (
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-ping" />
          )}
          <div className="flex items-center justify-between text-amber-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Leads Calientes
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <Flame className="w-4 h-4 text-amber-400" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-400">
            {data?.kpis.hotLeadsCount || 0}
          </div>
          <div className="text-[11px] text-amber-400/80 mt-1">Requieren atención hoy</div>
        </div>
      </div>

      {/* 🎯 RADAR DE ACCIONES PRIORITARIAS (NEXT BEST ACTIONS) */}
      <div className="bg-[#0D0D0D] rounded-2xl p-5 border border-white/10 shadow-xl space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-500/20 to-amber-500/20 border border-red-500/30 flex items-center justify-center text-red-400">
              <Flame className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                Radar de Acciones Prioritarias del Día
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500 text-white uppercase tracking-wider">
                  {filteredRadar.length} Pendientes
                </span>
              </h2>
              <p className="text-xs text-white/50">
                Sugerencias inteligentes basadas en retención y comportamiento de lectura en tiempo real.
              </p>
            </div>
          </div>
        </div>

        {filteredRadar.length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-black/30 border border-white/5">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2 opacity-80" />
            <p className="text-sm font-semibold text-white">¡No hay leads calientes desatendidos!</p>
            <p className="text-xs text-white/50 mt-1 max-w-md mx-auto">
              Todos los clientes que abrieron propiedades recientemente ya tienen su seguimiento o
              visita registrada. Sigue compartiendo propiedades por WhatsApp y Email para alimentar el radar.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRadar.slice(0, 8).map((item) => {
              const matchedClient = findClientInDirectory({
                clientId: item.clientId,
                clientTelefono: item.clientTelefono,
                clientNombre: item.clientNombre,
              });
              const propData = properties.find(
                (p) => p.propertyId === item.propertyRef || p.title === item.propertyTitle
              );
              const displayName = matchedClient ? matchedClient.nombre : (item.clientNombre || 'Prospecto Web / WhatsApp');
              const displayPhone = matchedClient?.telefono || item.clientTelefono;

              return (
                <div
                  key={item.shareId}
                  className="bg-[#141414] hover:bg-[#181818] transition rounded-xl p-4 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  {/* Info Cliente & Diagnóstico */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Badge Urgencia */}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border ${
                          item.urgency === 'URGENTE'
                            ? 'bg-red-500/20 text-red-300 border-red-500/40 animate-pulse'
                            : item.urgency === 'ALTA'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                        }`}
                      >
                        {item.urgency === 'URGENTE' ? '🚨 Urgente' : item.urgency === 'ALTA' ? '🔥 Alta Prioridad' : '🟡 Seguimiento'}
                      </span>

                      {/* Canal / Origen */}
                      {item.channel === 'WEB_ORGANICO' ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
                          <Globe className="w-3 h-3" />
                          <span>Web Orgánico</span>
                        </span>
                      ) : item.channel === 'WHATSAPP_VIRAL' ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                          <RefreshCw className="w-3 h-3" />
                          <span>Recompartido</span>
                        </span>
                      ) : item.channel === 'EMAIL' ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-red-500/20 text-red-300 border border-red-500/30 flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          <span>Email</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                          <MessageCircle className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </span>
                      )}

                      {/* Nombre y Estado en Directorio */}
                      <span className="text-sm font-bold text-white truncate">
                        {displayName}
                      </span>

                      {matchedClient ? (
                        <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                          <UserCheck className="w-3 h-3" />
                          <span>En Directorio: {matchedClient.nombre}</span>
                        </span>
                      ) : displayPhone ? (
                        <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40 flex items-center gap-1">
                          <UserPlus className="w-3 h-3" />
                          <span>Nuevo Prospecto WhatsApp</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Visitante Anónimo</span>
                        </span>
                      )}

                      {displayPhone ? (
                        <span className="text-xs text-white font-mono bg-[#25D366]/15 text-[#25D366] px-2.5 py-1 rounded-lg border border-[#25D366]/30 flex items-center gap-1.5 font-bold shadow-sm">
                          <Phone className="w-3.5 h-3.5 text-[#25D366]" />
                          <span>{displayPhone}</span>
                        </span>
                      ) : (
                        <span className="text-[10px] text-white/50 font-mono bg-white/5 px-2 py-0.5 rounded-md border border-white/10 flex items-center gap-1">
                          <Globe className="w-3 h-3 text-cyan-400" />
                          <span>Lectura en Ficha (Sin teléfono capturado aún)</span>
                        </span>
                      )}

                      {item.location && (
                        <span className="text-[10px] text-cyan-300/80 bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-500/20 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-cyan-400" />
                          <span>{item.location.city || item.location.region}, {item.location.country}</span>
                        </span>
                      )}
                    </div>

                    {/* Propiedad vinculada */}
                    <div className="flex items-center gap-2 text-xs text-white/70">
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono font-bold text-[10px]">
                        {item.propertyRef}
                      </span>
                      <span className="truncate">{item.propertyTitle}</span>
                    </div>

                    {/* Métricas de retención y fecha exacta */}
                    <div className="flex items-center gap-3 text-xs text-white/50 flex-wrap">
                      <span className="text-white/80 flex items-center gap-1 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>{item.channel === 'WEB_ORGANICO' ? 'Visita Web:' : 'Última Lectura:'}</span>
                        <strong className="text-white font-bold">{formatFullDateTime(item.lastOpenedAt || item.timestamp)}</strong>
                      </span>
                      {item.timestamp && item.lastOpenedAt && item.timestamp !== item.lastOpenedAt && item.channel !== 'WEB_ORGANICO' && (
                        <span className="text-[10px] text-white/40">
                          (Enviada: {formatFullDateTime(item.timestamp)})
                        </span>
                      )}
                      <span>•</span>
                      <span className="text-[#D4AF37] font-semibold flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Lectura: {formatDuration(item.totalDurationSeconds)}
                      </span>
                      <span>•</span>
                      <span>{item.photosViewed} fotos vistas</span>
                      <span>•</span>
                      <span>{item.opensCount} {item.opensCount === 1 ? 'apertura' : 'aperturas'}</span>
                      <span>•</span>
                      <span className="text-emerald-400 font-semibold">
                        Interés: {item.interestScore}/100
                      </span>
                    </div>

                    {/* Señales captadas: Clics en CTA y Secciones Vistas */}
                    {((item.clickedCtas && item.clickedCtas.length > 0) || (item.sectionsViewed && item.sectionsViewed.length > 0)) && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        {(item.clickedCtas || []).map((cta) => {
                          const ctaLabels: Record<string, string> = {
                            CTA_AGENDAR_VISITA: '🎯 Clic: Agendar Visita',
                            FORMULARIO_CITA_ENVIADO: '📅 Envió Solicitud de Cita',
                            CTA_WHATSAPP_DIRECTO: '💬 Clic: WhatsApp Directo',
                            CTA_CONSULTAR_ASESOR: '💬 Clic: Consultar Asesor',
                            FORMULARIO_CONSULTA_ENVIADO: '📩 Envió Consulta Formal',
                            CAPTURA_TELEFONO: '📱 Dejó Teléfono Web',
                            CTA_LLAMAR: '📞 Clic: Llamar',
                          };
                          return (
                            <span
                              key={cta}
                              className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30"
                            >
                              {ctaLabels[cta] || `🎯 ${cta}`}
                            </span>
                          );
                        })}
                        {(item.sectionsViewed || []).map((sec) => {
                          const secLabels: Record<string, string> = {
                            GALERIA_FOTOS: 'Galería',
                            LIGHTBOX_HD: 'Fotos HD',
                            VIDEO_TOUR: 'Video Tour',
                            DESCRIPCION: 'Descripción',
                            CONDICIONES_FINANCIERAS: 'Financiamiento',
                            CALCULADORA_BANCARIA: 'Calculadora Bancaria',
                            MAPA_UBICACION: 'Mapa',
                            SECCION_AGENDAR_VISITA: 'Módulo Visita',
                            INFORMACION_TECNICA: 'Info Técnica',
                            DESCARGAR_FICHA: 'Descargó Ficha',
                          };
                          return (
                            <span
                              key={sec}
                              className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/5 text-white/75 border border-white/10"
                            >
                              ✓ {secLabels[sec] || sec}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Diagnóstico */}
                    <p className="text-xs text-white/80 font-medium">
                      <strong className="text-white">Acción recomendada:</strong> {item.recommendedAction}
                    </p>
                  </div>

                  {/* Botones de acción 1-Clic */}
                  <div className="flex items-center gap-2 flex-wrap lg:shrink-0">
                    {/* Botón Ver en Directorio si ya está registrado */}
                    {matchedClient && onSelectClient && (
                      <button
                        onClick={() => onSelectClient(matchedClient)}
                        className="px-2.5 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                        title="Ver perfil completo en Directorio"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Ver Ficha</span>
                      </button>
                    )}

                    {/* Botón Guardar / Identificar en Directorio si no está registrado */}
                    {!matchedClient && (
                      <button
                        onClick={() =>
                          setIdentifyModalState({
                            isOpen: true,
                            shareId: item.shareId,
                            propertyRef: item.propertyRef,
                            propertyTitle: item.propertyTitle,
                            currentName: item.clientNombre,
                            currentPhone: item.clientTelefono,
                          })
                        }
                        className="px-2.5 py-2 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/30 text-[#D4AF37] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                        title="Vincular a cliente del Directorio o guardar como nuevo lead"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Guardar en Directorio</span>
                      </button>
                    )}

                    {/* Agendar Visita en Calendario Inteligente */}
                    <button
                      onClick={() =>
                        setScheduleModalState({
                          isOpen: true,
                          shareId: item.shareId,
                          clientName: displayName,
                          clientPhone: displayPhone || '',
                          clientEmail: matchedClient?.email || '',
                          clientId: matchedClient?.id || item.clientId,
                          propertyRef: item.propertyRef,
                          propertyTitle: item.propertyTitle,
                          propertyLocation: propData?.location || 'Ubicación coordinada con el cliente',
                          telemetryContext: `Retención: ${formatDuration(item.totalDurationSeconds)}, ${item.photosViewed} fotos vistas, ${item.opensCount} aperturas, Score: ${item.interestScore}/100`,
                          advisorName: selectedAdvisor !== 'TODOS' ? selectedAdvisor : undefined,
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                      title="Agendar visita con sincronización a Google Calendar"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Agendar Visita</span>
                    </button>

                    {/* Respuestas Persuasivas WhatsApp */}
                    <button
                      onClick={() =>
                        setFollowUpModalState({
                          isOpen: true,
                          clientName: displayName,
                          clientPhone: displayPhone || '',
                          propertyRef: item.propertyRef,
                          propertyTitle: item.propertyTitle,
                          shareId: item.shareId,
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                      title="Elegir respuesta táctica de alta conversión para WhatsApp"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Sugerido</span>
                    </button>

                    {/* Marcar Atendido */}
                    <button
                      onClick={() => handleAction(item.shareId, 'CONTACTADA', 'Atendido por asesor')}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white transition cursor-pointer"
                      title="Marcar como atendido"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 🌐 SEGMENTACIÓN GEOGRÁFICA DE AUDIENCIA & CAMPAÑAS */}
      {data?.geographicStats && (
        <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-xl space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>Segmentación Geográfica de Audiencia & Campañas</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                    Cantones CR & Países
                  </span>
                </h3>
                <p className="text-xs text-white/50">
                  Distribución de dónde provienen los prospectos para segmentar campañas pagadas en Meta Ads y Google.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Top Países */}
            <div className="bg-[#141414] rounded-xl p-4 border border-white/10 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-white border-b border-white/10 pb-2">
                <span className="flex items-center gap-1.5 text-white/80">
                  <Globe className="w-3.5 h-3.5 text-cyan-400" />
                  Distribución por País
                </span>
                <span className="text-white/40">Visitas (%)</span>
              </div>
              <div className="space-y-2.5">
                {data.geographicStats.topCountries.length === 0 ? (
                  <p className="text-xs text-white/40 italic">Registrando procedencia geográfica...</p>
                ) : (
                  data.geographicStats.topCountries.map((c) => (
                    <div key={c.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white flex items-center gap-1.5">
                          <span>{c.name === 'Costa Rica' ? '🇨🇷' : c.name === 'United States' || c.name === 'Estados Unidos' ? '🇺🇸' : c.name === 'Canada' ? '🇨🇦' : '🌍'}</span>
                          {c.name}
                        </span>
                        <span className="font-mono text-cyan-400 font-bold">{c.pct}% ({c.count})</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full" style={{ width: `${Math.max(5, c.pct)}%` }} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Top Cantones / Provincias CR */}
            <div className="bg-[#141414] rounded-xl p-4 border border-white/10 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-white border-b border-white/10 pb-2">
                <span className="flex items-center gap-1.5 text-white/80">
                  <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Top Cantones & Provincias (Costa Rica)
                </span>
                <span className="text-white/40">Concentración (%)</span>
              </div>
              <div className="space-y-2.5">
                {data.geographicStats.topCantonesCR.length === 0 ? (
                  <p className="text-xs text-white/40 italic">Registrando cantones...</p>
                ) : (
                  data.geographicStats.topCantonesCR.map((canton) => (
                    <div key={canton.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white flex items-center gap-1.5">
                          <Navigation className="w-3 h-3 text-[#D4AF37]" />
                          {canton.name}
                        </span>
                        <span className="font-mono text-[#D4AF37] font-bold">{canton.pct}% ({canton.count})</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#D4AF37] to-amber-500 rounded-full" style={{ width: `${Math.max(5, canton.pct)}%` }} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Banner de Recomendación para Pauta */}
          <div className="p-3 bg-cyan-950/20 border border-cyan-500/30 rounded-xl text-xs text-cyan-200 flex items-start gap-2.5">
            <Compass className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <p>
              <strong>Recomendación para Campañas:</strong> La mayor concentración de prospectos activos proviene de las zonas listadas arriba. Configure sus anuncios en Meta Ads (Facebook/Instagram) y Google Ads geolocalizados a un radio de 10-15 km en estas ubicaciones para reducir el costo por lead y acelerar cierres.
            </p>
          </div>
        </div>
      )}

      {/* 🏆 RANKING TOP DE PROPIEDADES MÁS COMPARTIDAS & ANALIZADAS */}
      <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Ranking Top de Propiedades Más Compartidas & Vistas
              </h2>
              <p className="text-xs text-white/50">
                Propiedades ordenadas por volumen de difusión y retención de lectura de los prospectos.
              </p>
            </div>
          </div>

          {/* Búsqueda de propiedad */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por Ref o título..."
              value={propertySearch}
              onChange={(e) => setPropertySearch(e.target.value)}
              className="w-full bg-[#141414] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        {filteredRanking.length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-black/20 border border-white/5 text-white/50 text-xs">
            No se encontraron propiedades compartidas en el período seleccionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-white/50 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3">#</th>
                  <th className="py-3 px-3">Propiedad</th>
                  <th className="py-3 px-3 text-center">WhatsApp</th>
                  <th className="py-3 px-3 text-center">Web Orgánico</th>
                  <th className="py-3 px-3 text-center">Email</th>
                  <th className="py-3 px-3 text-center">Total Envíos</th>
                  <th className="py-3 px-3 text-center">Aperturas</th>
                  <th className="py-3 px-3 text-center">Retención Media</th>
                  <th className="py-3 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredRanking.map((prop, idx) => {
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`;
                  return (
                    <tr
                      key={prop.propertyId || prop.propertyRef}
                      className="hover:bg-white/[0.02] transition"
                    >
                      {/* Medalla */}
                      <td className="py-3 px-3 font-bold text-sm text-center w-8">
                        {medal}
                      </td>

                      {/* Info Propiedad */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          {prop.propertyImage ? (
                            <img
                              src={prop.propertyImage}
                              alt={prop.propertyTitle}
                              className="w-12 h-9 object-cover rounded-lg border border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/30 shrink-0">
                              <Building className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] font-mono font-bold text-[10px]">
                                {prop.propertyRef}
                              </span>
                              {prop.propertyPrice ? (
                                <span className="text-[11px] text-white/60 font-semibold">
                                  ${prop.propertyPrice.toLocaleString()} USD
                                </span>
                              ) : null}
                            </div>
                            <div className="text-white font-bold truncate max-w-xs mt-0.5">
                              {prop.propertyTitle}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* WhatsApp Envíos */}
                      <td className="py-3 px-3 text-center font-bold text-emerald-400">
                        {prop.whatsappShares}
                      </td>

                      {/* Web Orgánico */}
                      <td className="py-3 px-3 text-center font-bold text-cyan-400">
                        {prop.organicVisits || 0}
                      </td>

                      {/* Email Envíos */}
                      <td className="py-3 px-3 text-center font-bold text-red-400">
                        {prop.emailShares}
                      </td>

                      {/* Total Envíos */}
                      <td className="py-3 px-3 text-center font-extrabold text-white">
                        {prop.totalShares}
                      </td>

                      {/* Aperturas */}
                      <td className="py-3 px-3 text-center">
                        <span className="font-semibold text-white">{prop.uniqueOpens}</span>
                        <span className="text-[10px] text-white/50 block">
                          ({prop.openRatePct}%)
                        </span>
                      </td>

                      {/* Retención Media */}
                      <td className="py-3 px-3 text-center font-semibold text-[#D4AF37]">
                        {formatDuration(prop.avgDurationSeconds)}
                      </td>

                      {/* Botón Ver Receptores */}
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => setSelectedPropertyModal(prop)}
                          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition flex items-center gap-1 ml-auto cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Ver Receptores ({prop.sharesList.length})</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL DE AGENDAR VISITA INTELIGENTE */}
      <SmartScheduleFollowUpModal
        isOpen={scheduleModalState.isOpen}
        onClose={() => setScheduleModalState((prev) => ({ ...prev, isOpen: false }))}
        shareId={scheduleModalState.shareId}
        clientName={scheduleModalState.clientName}
        clientPhone={scheduleModalState.clientPhone}
        clientEmail={scheduleModalState.clientEmail}
        clientId={scheduleModalState.clientId}
        propertyRef={scheduleModalState.propertyRef}
        propertyTitle={scheduleModalState.propertyTitle}
        propertyLocation={scheduleModalState.propertyLocation}
        telemetryContext={scheduleModalState.telemetryContext}
        advisorName={scheduleModalState.advisorName}
        onScheduledSuccess={() => {
          showToast('✅ Visita agendada exitosamente en Agenda CRM y Google Calendar.');
          loadData();
        }}
      />

      {/* MODAL DE IDENTIFICAR / GUARDAR EN DIRECTORIO */}
      <IdentifyLeadModal
        isOpen={identifyModalState.isOpen}
        onClose={() => setIdentifyModalState((prev) => ({ ...prev, isOpen: false }))}
        shareId={identifyModalState.shareId}
        propertyRef={identifyModalState.propertyRef}
        propertyTitle={identifyModalState.propertyTitle}
        currentName={identifyModalState.currentName}
        currentPhone={identifyModalState.currentPhone}
        clients={clients}
        onLeadIdentified={(client) => {
          onClientSaved?.(client);
          showToast(`✅ Lead vinculado a ${client.nombre} exitosamente.`);
          loadData();
        }}
      />

      {/* MODAL DE PLANTILLAS DE RESPUESTA PERSUASIVAS WHATSAPP */}
      <QuickFollowUpTemplatesModal
        isOpen={followUpModalState.isOpen}
        onClose={() => setFollowUpModalState((prev) => ({ ...prev, isOpen: false }))}
        clientName={followUpModalState.clientName}
        clientPhone={followUpModalState.clientPhone}
        propertyRef={followUpModalState.propertyRef}
        propertyTitle={followUpModalState.propertyTitle}
        shareId={followUpModalState.shareId}
        onActionLogged={(type) => {
          if (followUpModalState.shareId) {
            handleAction(followUpModalState.shareId, 'CONTACTADA', `Respuesta táctica enviada: ${type}`);
          }
        }}
        onPhoneUpdated={(newPhone) => {
          showToast(`✅ Teléfono ${newPhone} vinculado al prospecto.`);
          loadData();
        }}
      />

      {/* MODAL RADIOGRAFÍA DE TRACCIÓN DE LA PROPIEDAD */}
      {selectedPropertyModal && (
        <div className="fixed inset-0 z-[9990] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[#111111] border border-white/15 rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-white/10 flex items-center justify-between bg-black/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#D4AF37] font-mono font-bold text-xs">
                      {selectedPropertyModal.propertyRef}
                    </span>
                    <h3 className="text-base font-bold text-white truncate max-w-md">
                      {selectedPropertyModal.propertyTitle}
                    </h3>
                  </div>
                  <p className="text-xs text-white/50 mt-0.5">
                    Compartida {selectedPropertyModal.totalShares} veces ({selectedPropertyModal.whatsappShares} WhatsApp / {selectedPropertyModal.emailShares} Email) · Retención promedio: {formatDuration(selectedPropertyModal.avgDurationSeconds)}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedPropertyModal(null)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Tabla de Receptores */}
            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white/60">
                Historial de Clientes que Recibieron esta Propiedad
              </h4>

              {selectedPropertyModal.sharesList.length === 0 ? (
                <p className="text-xs text-white/40 italic">No hay registros detallados de receptores.</p>
              ) : (
                <div className="space-y-2">
                  {selectedPropertyModal.sharesList.map((sh) => {
                    const isHot = sh.status === 'LEAD_CALIENTE' || (sh.interestScore || 0) >= 70;
                    const matchedClient = findClientInDirectory({
                      clientId: sh.clientId,
                      clientTelefono: sh.clientTelefono,
                      clientNombre: sh.clientNombre,
                    });
                    const displayName = matchedClient ? matchedClient.nombre : (sh.clientNombre || 'Prospecto Web / WhatsApp');
                    const displayPhone = matchedClient?.telefono || sh.clientTelefono;
                    const displayEmail = matchedClient?.email || sh.clientEmail;

                    return (
                      <div
                        key={sh.id}
                        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                          isHot
                            ? 'bg-red-500/10 border-red-500/30'
                            : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {sh.channel === 'WEB_ORGANICO' ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 flex items-center gap-1">
                                <Globe className="w-3 h-3" />
                                <span>Web Orgánico</span>
                              </span>
                            ) : sh.channel === 'WHATSAPP_VIRAL' ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 flex items-center gap-1">
                                <RefreshCw className="w-3 h-3" />
                                <span>Recompartido</span>
                              </span>
                            ) : sh.channel === 'EMAIL' ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-red-500/20 text-red-300 flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                <span>Email</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 flex items-center gap-1">
                                <MessageCircle className="w-3 h-3" />
                                <span>WhatsApp</span>
                              </span>
                            )}
                            <span className="text-sm font-bold text-white">
                              {displayName}
                            </span>

                            {matchedClient ? (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                                <UserCheck className="w-3 h-3" />
                                <span>En Directorio</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                <span>Sin Registrar</span>
                              </span>
                            )}

                            {displayPhone ? (
                              <span className="text-xs text-white/80 font-mono bg-white/5 px-2 py-0.5 rounded-md border border-white/10 flex items-center gap-1">
                                <Phone className="w-3 h-3 text-[#D4AF37]" />
                                {displayPhone}
                              </span>
                            ) : (
                              <div className="flex items-center gap-1 bg-black/60 p-1 rounded-lg border border-amber-500/30">
                                <span className="text-[10px] text-[#25D366] font-mono font-bold pl-1">+506</span>
                                <input
                                  type="tel"
                                  placeholder="WhatsApp (8888-8888)"
                                  value={inlinePhoneMap[sh.id] || ''}
                                  onChange={(e) => setInlinePhoneMap((prev) => ({ ...prev, [sh.id]: e.target.value }))}
                                  className="bg-black/40 border border-white/15 focus:border-[#25D366] text-white font-mono text-[11px] px-2 py-0.5 rounded outline-none w-36 placeholder:text-white/30"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlinePhone(sh.id)}
                                  disabled={savingPhoneId === sh.id}
                                  className="px-2 py-0.5 bg-[#25D366] hover:bg-[#1EBE5D] text-black font-extrabold text-[10px] rounded transition cursor-pointer"
                                >
                                  {savingPhoneId === sh.id ? '...' : 'Vincular'}
                                </button>
                              </div>
                            )}

                            {isHot && (
                              <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center gap-1 animate-pulse">
                                <Flame className="w-3 h-3" />
                                Lead Muy Caliente
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs text-white/50 flex-wrap">
                            <span className="text-white/80 flex items-center gap-1">
                              <span>{sh.channel === 'WEB_ORGANICO' ? 'Visita Web:' : 'Última Lectura:'}</span>
                              <strong className="text-white font-bold">{formatFullDateTime(sh.lastOpenedAt || sh.timestamp)}</strong>
                            </span>
                            {sh.timestamp && sh.lastOpenedAt && sh.timestamp !== sh.lastOpenedAt && sh.channel !== 'WEB_ORGANICO' && (
                              <span className="text-[10px] text-white/40">
                                (Enviada: {formatFullDateTime(sh.timestamp)})
                              </span>
                            )}
                            <span>•</span>
                            <span className="text-[#D4AF37] font-semibold">
                              Lectura: {formatDuration(sh.totalDurationSeconds)}
                            </span>
                            <span>•</span>
                            <span>{sh.photosViewed} fotos</span>
                            <span>•</span>
                            <span>{sh.opensCount} {sh.opensCount === 1 ? 'apertura' : 'aperturas'}</span>
                          </div>
                        </div>

                        {/* Botones de Acción y Seguimiento */}
                        <div className="flex items-center gap-2 flex-wrap lg:shrink-0">
                          {/* Ver Ficha Directorio */}
                          {matchedClient && onSelectClient && (
                            <button
                              onClick={() => {
                                setSelectedPropertyModal(null);
                                onSelectClient(matchedClient);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                              title="Ver ficha completa en Directorio"
                            >
                              <UserCheck className="w-3 h-3" />
                              <span>Ver Ficha</span>
                            </button>
                          )}

                          {/* Guardar en Directorio si no está registrado */}
                          {!matchedClient && (
                            <button
                              onClick={() =>
                                setIdentifyModalState({
                                  isOpen: true,
                                  shareId: sh.id,
                                  propertyRef: selectedPropertyModal.propertyRef,
                                  propertyTitle: selectedPropertyModal.propertyTitle,
                                  currentName: sh.clientNombre,
                                  currentPhone: sh.clientTelefono,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#D4AF37] font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                              title="Registrar en Directorio CRM"
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>Guardar en Directorio</span>
                            </button>
                          )}

                          {/* Agendar Visita */}
                          <button
                            onClick={() =>
                              setScheduleModalState({
                                isOpen: true,
                                shareId: sh.id,
                                clientName: displayName,
                                clientPhone: displayPhone || '',
                                clientEmail: displayEmail || '',
                                clientId: matchedClient?.id || sh.clientId,
                                propertyRef: selectedPropertyModal.propertyRef,
                                propertyTitle: selectedPropertyModal.propertyTitle,
                                propertyLocation: 'Ubicación coordinada con el cliente',
                                telemetryContext: `Lectura en ficha: ${formatDuration(sh.totalDurationSeconds)}, ${sh.photosViewed} fotos vistas`,
                                advisorName: selectedAdvisor !== 'TODOS' ? selectedAdvisor : undefined,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                            title="Agendar visita en el Calendario CRM"
                          >
                            <CalendarCheck className="w-3 h-3" />
                            <span>Agendar</span>
                          </button>

                          {/* Respuestas Sugeridas */}
                          <button
                            onClick={() =>
                              setFollowUpModalState({
                                isOpen: true,
                                clientName: displayName,
                                clientPhone: displayPhone || '',
                                propertyRef: selectedPropertyModal.propertyRef,
                                propertyTitle: selectedPropertyModal.propertyTitle,
                                shareId: sh.id,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                            title="Plantillas WhatsApp persuasivas"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>WhatsApp Sugerido</span>
                          </button>

                          {displayEmail && (
                            <a
                              href={`mailto:${displayEmail}?subject=Seguimiento:%20${encodeURIComponent(selectedPropertyModal.propertyTitle)}`}
                              className="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 font-bold text-xs flex items-center gap-1 transition"
                            >
                              <Mail className="w-3 h-3" />
                              <span>Email</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-white/10 bg-black/40 flex justify-end">
              <button
                onClick={() => setSelectedPropertyModal(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition"
              >
                Cerrar Radiografía
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
