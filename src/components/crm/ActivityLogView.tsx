import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  MessageSquare,
  FileText,
  RefreshCw,
  Plus,
  Filter,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Database,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Calendar,
  Clock,
  User,
  Phone,
  Flame,
  Download,
  Settings,
  X,
  Share2,
  ChevronDown,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  SupabaseActivityItem,
  ActivityCategory,
  MessageDirection,
  fetchActivityLog,
  addActivityLogEntry,
  subscribeActivityLog,
} from '../../services/supabaseActivityService';
import {
  getSupabaseUrl,
  getSupabaseAnonKey,
  saveSupabaseCredentials,
  clearSupabaseCredentials,
  isSupabaseConfigured,
  testSupabaseConnection,
} from '../../services/supabaseClient';
import { getLocalMetaLeads, MetaLead } from '../../services/metaLeadsService';

interface ActivityLogViewProps {
  initialLeadId?: string;
  onOpenLeadModal?: (lead: MetaLead) => void;
}

export const ActivityLogView: React.FC<ActivityLogViewProps> = ({
  initialLeadId,
  onOpenLeadModal,
}) => {
  const [allItems, setAllItems] = useState<SupabaseActivityItem[]>([]);
  const [leadsList, setLeadsList] = useState<MetaLead[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string>(initialLeadId || 'ALL');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ActivityCategory>('ALL');
  const [selectedDirection, setSelectedDirection] = useState<'ALL' | MessageDirection>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState<number>(50);
  const [dataSource, setDataSource] = useState<'supabase' | 'local_cache'>('local_cache');

  // New Entry Modal State
  const [isNewEntryOpen, setIsNewEntryOpen] = useState(false);
  const [entryLeadId, setEntryLeadId] = useState<string>('');
  const [entryCategory, setEntryCategory] = useState<ActivityCategory>('interaction');
  const [entryDirection, setEntryDirection] = useState<MessageDirection>('saliente');
  const [entryText, setEntryText] = useState('');
  const [entryClasificacion, setEntryClasificacion] = useState<
    'frio' | 'tibio' | 'caliente' | 'comprador' | 'inversionista' | ''
  >('');
  const [isSubmittingEntry, setIsSubmittingEntry] = useState(false);

  // Supabase Settings Modal State
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [configUrl, setConfigUrl] = useState(getSupabaseUrl());
  const [configKey, setConfigKey] = useState(getSupabaseAnonKey());
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    hasTable: boolean;
  } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Sync leads list and initialLeadId prop
  useEffect(() => {
    const leads = getLocalMetaLeads();
    setLeadsList(leads);
    if (initialLeadId) {
      setSelectedLeadId(initialLeadId);
    }
    if (!entryLeadId && leads.length > 0) {
      setEntryLeadId(initialLeadId || leads[0].id);
    }
  }, [initialLeadId]);

  // Reset pagination when user changes filters
  useEffect(() => {
    setVisibleCount(50);
  }, [selectedLeadId, selectedCategory, selectedDirection, searchQuery]);

  // Load once on mount and keep realtime subscription stable (no keystroke churn)
  const loadData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    setIsRefreshing(true);
    try {
      const res = await fetchActivityLog({ limit: 300 });
      setAllItems(res.items);
      setDataSource(res.source);
    } catch (e) {
      console.warn('Error loading activity log:', e);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
    const unsubscribe = subscribeActivityLog(
      (updatedItems) => {
        setAllItems(updatedItems);
      },
      { limit: 300, skipInitialFetch: true }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  // Merge Meta Leads + WhatsApp leads resolved inside allItems
  const availableLeads = useMemo(() => {
    const map = new Map<string, MetaLead>();
    leadsList.forEach((l) => {
      if (l?.id) map.set(l.id, l);
    });
    allItems.forEach((item) => {
      if (item.lead?.id && !map.has(item.lead.id)) {
        map.set(item.lead.id, {
          ...(item.lead as any),
          fecha_actualizacion: item.timestamp,
        });
      }
    });
    return Array.from(map.values());
  }, [leadsList, allItems]);

  // Instantaneous in-memory filtering & pagination
  const items = useMemo(() => {
    let filtered = allItems;
    if (selectedLeadId && selectedLeadId !== 'ALL') {
      filtered = filtered.filter((i) => i.lead_id === selectedLeadId);
    }
    if (selectedCategory && selectedCategory !== 'ALL') {
      filtered = filtered.filter((i) => i.activityCategory === selectedCategory);
    }
    if (selectedDirection && selectedDirection !== 'ALL') {
      filtered = filtered.filter((i) => i.direccion === selectedDirection);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(
        (i) =>
          (i.cleanContent || '').toLowerCase().includes(q) ||
          (i.lead?.nombre || '').toLowerCase().includes(q) ||
          (i.lead?.telefono_o_id_messenger || '').toLowerCase().includes(q) ||
          (i.lead?.zona_interes || '').toLowerCase().includes(q)
      );
    }
    return filtered;
  }, [allItems, selectedLeadId, selectedCategory, selectedDirection, searchQuery]);

  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);

  // Aggregate stats
  const stats = useMemo(() => {
    let interactions = 0;
    let notes = 0;
    let statusUpdates = 0;
    const leadsActiveSet = new Set<string>();

    items.forEach((item) => {
      if (item.activityCategory === 'interaction') interactions++;
      else if (item.activityCategory === 'note') notes++;
      else if (item.activityCategory === 'status_update') statusUpdates++;

      if (item.lead_id) leadsActiveSet.add(item.lead_id);
    });

    return {
      total: items.length,
      interactions,
      notes,
      statusUpdates,
      activeLeadsCount: leadsActiveSet.size,
    };
  }, [items]);

  // Handle submit new activity entry
  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryLeadId) {
      showToast('Seleccione un lead antes de registrar la actividad.');
      return;
    }
    if (!entryText.trim()) {
      showToast('Por favor ingrese el contenido o nota.');
      return;
    }

    setIsSubmittingEntry(true);
    try {
      await addActivityLogEntry({
        leadId: entryLeadId,
        direccion: entryDirection,
        category: entryCategory,
        text: entryText.trim(),
        newClasificacion: entryClasificacion || undefined,
      });

      showToast('✓ Actividad registrada exitosamente en "mensajes_conversacion".');
      setIsNewEntryOpen(false);
      setEntryText('');
      setEntryClasificacion('');
      loadData(true);
    } catch (err: any) {
      console.error('Error al registrar actividad:', err);
      showToast('Error al guardar: ' + (err?.message || err));
    } finally {
      setIsSubmittingEntry(false);
    }
  };

  // Test Supabase connection
  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await testSupabaseConnection();
      setTestResult(res);
    } catch (e: any) {
      setTestResult({
        success: false,
        message: e?.message || 'Error inesperado al probar conexión.',
        hasTable: false,
      });
    } finally {
      setIsTesting(false);
    }
  };

  // Save Supabase credentials
  const handleSaveConfig = () => {
    if (!configUrl.trim() || !configKey.trim()) {
      showToast('Por favor ingrese tanto la URL como la Anon Key de Supabase.');
      return;
    }
    saveSupabaseCredentials(configUrl, configKey);
    showToast('✓ Credenciales de Supabase guardadas en el navegador.');
    handleTestConnection();
    loadData();
  };

  // Clear credentials
  const handleClearConfig = () => {
    clearSupabaseCredentials();
    setConfigUrl('');
    setConfigKey('');
    setTestResult(null);
    showToast('Credenciales restablecidas a valores predeterminados.');
    loadData();
  };

  // Export to CSV
  const handleExportCsv = () => {
    if (items.length === 0) {
      showToast('No hay registros de actividad para exportar.');
      return;
    }

    const headers = ['ID', 'Lead ID', 'Lead Nombre', 'Contacto', 'Tipo Actividad', 'Dirección', 'Contenido', 'Timestamp'];
    const rows = items.map((i) => [
      i.id || '',
      i.lead_id || '',
      `"${(i.lead?.nombre || 'Desconocido').replace(/"/g, '""')}"`,
      `"${i.lead?.telefono_o_id_messenger || ''}"`,
      i.activityCategory,
      i.direccion,
      `"${(i.cleanContent || '').replace(/"/g, '""')}"`,
      i.timestamp || '',
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `terravia_mensajes_conversacion_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Archivo CSV descargado con éxito.');
  };

  // Formatter for relative timestamps
  const formatTimeAgo = (isoString: string) => {
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return isoString || 'Reciente';
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (60 * 1000));
      const diffHours = Math.floor(diffMs / (3600 * 1000));
      const diffDays = Math.floor(diffMs / (86400 * 1000));

      if (diffMins < 1) return 'Hace un momento';
      if (diffMins < 60) return `Hace ${diffMins} min`;
      if (diffHours < 24) return `Hace ${diffHours} h`;
      if (diffDays === 1) return 'Ayer';
      if (diffDays < 7) return `Hace ${diffDays} días`;

      return date.toLocaleDateString('es-CR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const isConfigured = isSupabaseConfigured();

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-[#0A0A0A] border border-[#00FF88]/40 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs">
          <CheckCircle2 className="w-4 h-4 text-[#00FF88]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Header */}
      <section className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="p-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37]">
                <Activity className="w-5 h-5" />
              </div>
              <h2 className="font-serif-luxury text-xl sm:text-2xl text-white font-normal">
                Activity Log • Bitácora de Interacciones & Estados
              </h2>
              <span className="text-[10px] font-mono uppercase tracking-wider bg-emerald-500/15 text-emerald-400 px-2.5 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                <Database className="w-3 h-3" />
                <span>mensajes_conversacion</span>
              </span>
            </div>
            <p className="text-xs text-white/60 leading-relaxed font-light max-w-3xl">
              Monitoreo y registro unificado de cada interacción directa (WhatsApp / Messenger), notas internas del asesor y cambios de estado en el pipeline para cada lead, alimentado en tiempo real desde PostgreSQL / Supabase.
            </p>
          </div>

          {/* Header Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Connection Status Indicator */}
            <button
              type="button"
              onClick={() => setIsConfigOpen(true)}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-medium transition cursor-pointer flex items-center gap-1.5 ${
                isConfigured
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
              }`}
              title="Ver o configurar credenciales de Supabase"
            >
              <div
                className={`w-2 h-2 rounded-full ${
                  isConfigured ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span>{isConfigured ? 'Supabase Conectado' : 'Supabase Demo / Local'}</span>
              <Settings className="w-3 h-3 ml-0.5 opacity-70" />
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => loadData()}
              disabled={isRefreshing}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 transition cursor-pointer"
              title="Refrescar historial"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#D4AF37]' : ''}`} />
            </button>

            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExportCsv}
              className="py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 text-xs transition cursor-pointer flex items-center gap-1.5"
              title="Descargar historial de mensajes_conversacion en CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar</span>
            </button>

            {/* Add New Activity Entry Button */}
            <button
              type="button"
              onClick={() => {
                if (availableLeads.length > 0 && (!entryLeadId || entryLeadId === 'ALL')) {
                  setEntryLeadId(availableLeads[0].id);
                }
                setIsNewEntryOpen(true);
              }}
              className="py-1.5 px-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Entrada</span>
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3 bg-[#050505] rounded-xl border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-white/50 block">Total Actividades</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-serif-luxury text-xl font-medium text-white">{stats.total}</span>
              <span className="text-[10px] text-white/40">registros</span>
            </div>
          </div>

          <div className="p-3 bg-[#050505] rounded-xl border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-emerald-400 block flex items-center gap-1">
              <MessageSquare className="w-3 h-3" />
              <span>Interacciones</span>
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-serif-luxury text-xl font-medium text-white">{stats.interactions}</span>
              <span className="text-[10px] text-emerald-400/70">chats WA/Meta</span>
            </div>
          </div>

          <div className="p-3 bg-[#050505] rounded-xl border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-[#D4AF37] block flex items-center gap-1">
              <FileText className="w-3 h-3" />
              <span>Notas de Asesor</span>
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-serif-luxury text-xl font-medium text-white">{stats.notes}</span>
              <span className="text-[10px] text-[#D4AF37]/70">internas</span>
            </div>
          </div>

          <div className="p-3 bg-[#050505] rounded-xl border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-cyan-400 block flex items-center gap-1">
              <RefreshCw className="w-3 h-3" />
              <span>Actualizaciones</span>
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-serif-luxury text-xl font-medium text-white">{stats.statusUpdates}</span>
              <span className="text-[10px] text-cyan-400/70">estados</span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <section className="bg-[#0A0A0A] rounded-2xl p-4 border border-white/10 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Lead Filter Dropdown */}
          <div className="md:col-span-4">
            <label className="text-[10px] uppercase tracking-wider text-white/50 block mb-1">
              Filtrar por Lead Específico
            </label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-white/40 absolute left-3 top-2.5" />
              <select
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className="w-full bg-[#050505] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37] appearance-none"
              >
                <option value="ALL">Todos los Leads ({availableLeads.length})</option>
                {availableLeads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.nombre || 'Lead'} ({lead.telefono_o_id_messenger || 'Sin teléfono'}) • {(lead.clasificacion || 'lead').toUpperCase()}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          {/* Activity Category Filter Pills */}
          <div className="md:col-span-5">
            <label className="text-[10px] uppercase tracking-wider text-white/50 block mb-1">
              Tipo de Registro
            </label>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  selectedCategory === 'ALL'
                    ? 'bg-white/20 text-white font-semibold'
                    : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                Todos ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('interaction')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1 ${
                  selectedCategory === 'interaction'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                    : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                <MessageSquare className="w-3 h-3 text-emerald-400" />
                <span>Interacciones</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('note')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1 ${
                  selectedCategory === 'note'
                    ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40 font-semibold'
                    : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                <FileText className="w-3 h-3 text-[#D4AF37]" />
                <span>Notas</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('status_update')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1 ${
                  selectedCategory === 'status_update'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold'
                    : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                <RefreshCw className="w-3 h-3 text-cyan-400" />
                <span>Estados</span>
              </button>
            </div>
          </div>

          {/* Search Query */}
          <div className="md:col-span-3">
            <label className="text-[10px] uppercase tracking-wider text-white/50 block mb-1">
              Buscar en Bitácora
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nombre, teléfono o palabra..."
                className="w-full bg-[#050505] border border-white/10 rounded-xl pl-9 pr-8 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-white/40 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Active Filter Chips & Source info */}
        <div className="flex items-center justify-between text-[11px] text-white/40 pt-1 border-t border-white/5">
          <div className="flex items-center gap-2">
            <span>
              Mostrando <strong className="text-white">{items.length}</strong> eventos registrados
            </span>
            {selectedLeadId !== 'ALL' && (
              <span className="text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 rounded-md border border-[#D4AF37]/20">
                Lead: {availableLeads.find((l) => l.id === selectedLeadId)?.nombre || selectedLeadId}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[10px]">
            <span>Origen:</span>
            <span
              className={
                dataSource === 'supabase'
                  ? 'text-emerald-400 font-bold'
                  : 'text-amber-400'
              }
            >
              {dataSource === 'supabase' ? 'Supabase Table (Live)' : 'Caché Resiliente'}
            </span>
          </div>
        </div>
      </section>

      {/* Activity Timeline List */}
      <section className="space-y-3">
        {isLoading ? (
          <div className="p-12 text-center bg-[#0A0A0A] rounded-2xl border border-white/10 space-y-3">
            <RefreshCw className="w-6 h-6 text-[#D4AF37] animate-spin mx-auto" />
            <p className="text-xs text-white/60">Consultando tabla 'mensajes_conversacion' en Supabase...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center bg-[#0A0A0A] rounded-2xl border border-white/10 space-y-3">
            <Activity className="w-8 h-8 text-white/20 mx-auto" />
            <h4 className="font-serif-luxury text-base text-white">No se encontraron actividades</h4>
            <p className="text-xs text-white/50 max-w-md mx-auto">
              No hay registros que coincidan con los filtros seleccionados. Puede agregar una nueva interacción, nota o cambio de estado usando el botón superior.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedLeadId('ALL');
                setSelectedCategory('ALL');
                setSelectedDirection('ALL');
                setSearchQuery('');
              }}
              className="py-1.5 px-3 bg-white/10 hover:bg-white/15 rounded-xl text-xs text-white transition cursor-pointer"
            >
              Restablecer Filtros
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleItems.map((item) => {
              const isNote = item.activityCategory === 'note';
              const isStatusUpdate = item.activityCategory === 'status_update';
              const isIncoming = item.direccion === 'entrante';
              const lead = item.lead;

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border transition-all duration-150 ${
                    isNote
                      ? 'bg-[#0A0A0A] border-[#D4AF37]/30 hover:border-[#D4AF37]/50'
                      : isStatusUpdate
                      ? 'bg-[#0A0A0A] border-cyan-500/25 hover:border-cyan-500/40'
                      : 'bg-[#0A0A0A] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    {/* Left: Lead Identity & Header */}
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Avatar / Type Icon */}
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          isNote
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37]/30 text-[#D4AF37]'
                            : isStatusUpdate
                            ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-400'
                            : isIncoming
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : 'bg-blue-500/15 border-blue-500/30 text-blue-400'
                        }`}
                      >
                        {isNote ? (
                          <FileText className="w-5 h-5" />
                        ) : isStatusUpdate ? (
                          <RefreshCw className="w-5 h-5" />
                        ) : isIncoming ? (
                          <ArrowDownLeft className="w-5 h-5" />
                        ) : (
                          <ArrowUpRight className="w-5 h-5" />
                        )}
                      </div>

                      {/* Lead Details */}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-serif-luxury text-sm font-medium text-white truncate">
                            {lead?.nombre || `Lead #${String(item.lead_id || '').slice(-6)}`}
                          </h4>

                          {/* Classification Pill */}
                          {lead?.clasificacion && (
                            <span
                              className={`text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full font-semibold border ${
                                lead.clasificacion === 'caliente'
                                  ? 'bg-red-500/15 text-red-400 border-red-500/30'
                                  : lead.clasificacion === 'tibio'
                                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                  : lead.clasificacion === 'inversionista'
                                  ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                                  : lead.clasificacion === 'comprador'
                                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                  : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                              }`}
                            >
                              {lead.clasificacion === 'caliente' && '🔥 '}
                              {String(lead.clasificacion).toUpperCase()}
                            </span>
                          )}

                          {/* Category Badge */}
                          <span
                            className={`text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-md font-mono ${
                              isNote
                                ? 'bg-[#D4AF37]/20 text-[#D4AF37]'
                                : isStatusUpdate
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : isIncoming
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-blue-500/20 text-blue-300'
                            }`}
                          >
                            {item.badgeLabel}
                          </span>
                        </div>

                        {/* Phone & Channel details */}
                        <div className="flex items-center gap-2 text-[11px] text-white/50 flex-wrap">
                          {lead?.telefono_o_id_messenger && (
                            <a
                              href={`https://wa.me/${lead.telefono_o_id_messenger.replace(/[^\d]/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-emerald-400 flex items-center gap-1 transition"
                            >
                              <Phone className="w-3 h-3 text-emerald-400" />
                              <span>{lead.telefono_o_id_messenger}</span>
                            </a>
                          )}
                          {lead?.zona_interes && (
                            <span>• {lead.zona_interes}</span>
                          )}
                          {lead?.presupuesto_maximo && (
                            <span>• Presupuesto: ${Number(lead.presupuesto_maximo).toLocaleString()} USD</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Timestamp & Action */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 text-[11px] text-white/40 shrink-0">
                      <span className="flex items-center gap-1 font-medium text-white/70">
                        <Clock className="w-3 h-3 text-white/40" />
                        <span>{formatTimeAgo(item.timestamp)}</span>
                      </span>
                      <span className="text-[10px] text-white/30 font-mono">
                        {(() => {
                          const d = new Date(item.timestamp);
                          return isNaN(d.getTime())
                            ? ''
                            : d.toLocaleTimeString('es-CR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              });
                        })()}
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div
                    className={`mt-3 p-3 rounded-xl text-xs leading-relaxed ${
                      isNote
                        ? 'bg-[#D4AF37]/5 border border-[#D4AF37]/15 text-[#E5C158]'
                        : isStatusUpdate
                        ? 'bg-cyan-950/20 border border-cyan-500/15 text-cyan-200'
                        : 'bg-[#050505] border border-white/5 text-white/80'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{item.cleanContent}</p>
                  </div>

                  {/* Footer / Quick Actions */}
                  <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-white/40">
                    <span className="font-mono text-white/30">
                      ID: {String(item.id || '').slice(0, 12)}... • Tabla: mensajes_conversacion
                    </span>

                    <div className="flex items-center gap-2">
                      {lead?.telefono_o_id_messenger && (
                        <a
                          href={`https://wa.me/${lead.telefono_o_id_messenger.replace(/[^\d]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-400 hover:underline flex items-center gap-1"
                        >
                          <span>Responder WhatsApp</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEntryLeadId(item.lead_id);
                          setEntryCategory('note');
                          setIsNewEntryOpen(true);
                        }}
                        className="text-[#D4AF37] hover:underline cursor-pointer"
                      >
                        + Nota
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {items.length > visibleCount && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 50)}
                  className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition cursor-pointer flex items-center gap-2"
                >
                  <span>
                    Cargar 50 registros más (mostrando {visibleItems.length} de {items.length})
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* New Activity Entry Modal */}
      {isNewEntryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0D0D0D] border border-white/15 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#080808]">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-white">
                  Registrar Actividad en Supabase
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewEntryOpen(false)}
                className="text-white/60 hover:text-white text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateEntry} className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Lead Selector */}
              <div className="space-y-1">
                <label className="text-white/60 font-medium block">Lead Destinatario *</label>
                <select
                  value={entryLeadId}
                  onChange={(e) => setEntryLeadId(e.target.value)}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
                  required
                >
                  <option value="">Seleccione un lead...</option>
                  {availableLeads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.nombre || 'Lead'} ({lead.telefono_o_id_messenger || 'Sin teléfono'}) • {(lead.clasificacion || 'lead').toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Activity Type Selector */}
              <div className="space-y-1">
                <label className="text-white/60 font-medium block">Tipo de Actividad a Registrar</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setEntryCategory('interaction')}
                    className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                      entryCategory === 'interaction'
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-semibold'
                        : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4 mx-auto mb-1 text-emerald-400" />
                    <span>Interacción</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEntryCategory('note')}
                    className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                      entryCategory === 'note'
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37]/40 text-[#D4AF37] font-semibold'
                        : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <FileText className="w-4 h-4 mx-auto mb-1 text-[#D4AF37]" />
                    <span>Nota Interna</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEntryCategory('status_update')}
                    className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                      entryCategory === 'status_update'
                        ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300 font-semibold'
                        : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <RefreshCw className="w-4 h-4 mx-auto mb-1 text-cyan-400" />
                    <span>Estado</span>
                  </button>
                </div>
              </div>

              {/* Interaction Direction (if interaction) */}
              {entryCategory === 'interaction' && (
                <div className="space-y-1">
                  <label className="text-white/60 font-medium block">Dirección del Mensaje</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEntryDirection('entrante')}
                      className={`p-2 rounded-xl border text-center transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        entryDirection === 'entrante'
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-semibold'
                          : 'bg-[#050505] border-white/10 text-white/60'
                      }`}
                    >
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                      <span>Entrante (Del Lead)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEntryDirection('saliente')}
                      className={`p-2 rounded-xl border text-center transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        entryDirection === 'saliente'
                          ? 'bg-blue-500/20 border-blue-500 text-blue-300 font-semibold'
                          : 'bg-[#050505] border-white/10 text-white/60'
                      }`}
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span>Saliente (Del Asesor)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Status Update Option (if status update) */}
              {entryCategory === 'status_update' && (
                <div className="space-y-1">
                  <label className="text-white/60 font-medium block">
                    Nueva Clasificación del Lead (leads_activos)
                  </label>
                  <select
                    value={entryClasificacion}
                    onChange={(e: any) => setEntryClasificacion(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="">Mantener clasificación actual</option>
                    <option value="caliente">🔥 Caliente (Alta Urgencia / Visita / Oferta)</option>
                    <option value="tibio">🟡 Tibio (En Evaluación / Precalificación)</option>
                    <option value="frio">❄️ Frío (Contacto Inicial)</option>
                    <option value="comprador">🏷️ Comprador Calificado</option>
                    <option value="inversionista">💼 Inversionista / Desarrollador</option>
                  </select>
                </div>
              )}

              {/* Content Textarea */}
              <div className="space-y-1">
                <label className="text-white/60 font-medium block">
                  {entryCategory === 'note'
                    ? 'Contenido de la Nota Interna *'
                    : entryCategory === 'status_update'
                    ? 'Detalle del Cambio de Estado / Avance *'
                    : 'Texto de la Interacción o Mensaje *'}
                </label>
                <textarea
                  rows={4}
                  value={entryText}
                  onChange={(e) => setEntryText(e.target.value)}
                  placeholder={
                    entryCategory === 'note'
                      ? 'Ej: El cliente solicitó visita al condominio para este sábado. Cuenta con prima lista del 20%...'
                      : entryCategory === 'status_update'
                      ? 'Ej: Clasificación actualizada a caliente tras confirmación de crédito con Scotiabank...'
                      : 'Ej: Buenas tardes, le envío la ficha técnica y plano catastrado de la casa...'
                  }
                  className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-[#D4AF37] resize-none leading-relaxed"
                  required
                />
              </div>

              <div className="p-3 bg-[#050505] rounded-xl border border-white/10 text-[11px] text-white/50 space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
                  <Database className="w-3.5 h-3.5" />
                  <span>Destino de persistencia:</span>
                </div>
                <p>
                  Esta entrada se insertará directamente en la tabla <code className="text-white font-mono">mensajes_conversacion</code> y actualizará el timestamp del lead.
                </p>
              </div>

              <div className="p-4 border-t border-white/10 bg-[#080808] flex items-center justify-end gap-2 -mx-4 -mb-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsNewEntryOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEntry}
                  className="px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-md disabled:opacity-50"
                >
                  {isSubmittingEntry ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Guardar en Supabase</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supabase Configuration Modal */}
      {isConfigOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0D0D0D] border border-white/15 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#080808]">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                <h3 className="font-serif-luxury text-base text-white">
                  Conexión con Supabase (mensajes_conversacion)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsConfigOpen(false)}
                className="text-white/60 hover:text-white text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
              <p className="text-white/60 leading-relaxed font-light">
                Configure la URL de su proyecto Supabase y su clave pública anónima (Anon Public Key) para consultar e insertar en la tabla <code className="text-white font-mono">mensajes_conversacion</code> y <code className="text-white font-mono">leads_activos</code>.
              </p>

              <div className="space-y-1">
                <label className="text-white/60 font-medium block">Supabase Project URL</label>
                <input
                  type="url"
                  value={configUrl}
                  onChange={(e) => setConfigUrl(e.target.value)}
                  placeholder="https://xyzcompany.supabase.co"
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-white/60 font-medium block">Supabase Anon Key (Public API Key)</label>
                <input
                  type="password"
                  value={configKey}
                  onChange={(e) => setConfigKey(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D4AF37] font-mono text-[11px]"
                />
              </div>

              {/* Test Connection Button & Result */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={isTesting || !configUrl || !configKey}
                  className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isTesting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Probando conexión con Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Database className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Probar Conexión con 'mensajes_conversacion'</span>
                    </>
                  )}
                </button>

                {testResult && (
                  <div
                    className={`p-3 rounded-xl border text-[11px] leading-relaxed flex items-start gap-2 ${
                      testResult.success
                        ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                        : 'bg-red-950/20 border-red-500/30 text-red-300'
                    }`}
                  >
                    {testResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold">{testResult.success ? 'Conexión Exitosa' : 'Fallo de Conexión'}</p>
                      <p className="text-white/70 mt-0.5">{testResult.message}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Schema Reference Snippet */}
              <div className="p-3 bg-[#050505] rounded-xl border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-semibold block">
                    Esquema SQL en Supabase (Control Humano & Conversaciones):
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `CREATE TABLE IF NOT EXISTS whatsapp_control_humano (\n  chat_id TEXT PRIMARY KEY,\n  pausado BOOLEAN DEFAULT true,\n  motivo TEXT,\n  updated_at TIMESTAMPTZ DEFAULT NOW()\n);`
                      );
                      showToast('✓ SQL de whatsapp_control_humano copiado al portapapeles.');
                    }}
                    className="px-2 py-0.5 rounded bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#D4AF37] text-[10px] font-semibold transition cursor-pointer"
                  >
                    Copiar SQL Control Humano
                  </button>
                </div>
                <pre className="text-[10px] text-white/60 font-mono bg-black/40 p-2 rounded-lg overflow-x-auto leading-relaxed border border-white/5">
{`CREATE TABLE whatsapp_control_humano (
  chat_id TEXT PRIMARY KEY,
  pausado BOOLEAN DEFAULT true,
  motivo TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE mensajes_conversacion (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID NOT NULL REFERENCES leads_activos(id) ON DELETE CASCADE,
  direccion TEXT NOT NULL, -- 'entrante' | 'saliente'
  contenido_mensaje TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);`}
                </pre>
              </div>
            </div>

            <div className="p-4 border-t border-white/10 bg-[#080808] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleClearConfig}
                className="text-[11px] text-red-400 hover:underline cursor-pointer"
              >
                Restablecer
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfigOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs transition cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  className="px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer"
                >
                  Guardar Credenciales
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
