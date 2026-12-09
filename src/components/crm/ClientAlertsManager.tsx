import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  Filter,
  Search,
  ExternalLink,
  Eye,
  Copy,
  Check,
  RefreshCw,
  Play,
  Sliders,
  Sparkles,
  Home,
  MapPin,
  DollarSign,
  User,
  Clock,
  Trash2,
  ChevronRight,
  MessageSquare,
  Building,
  Smartphone,
  Info,
} from 'lucide-react';
import {
  ClientRecord,
  Property,
  ClientAlertConfig,
  ClientAlertHistoryLog,
  AgencySettings,
} from '../../types';
import {
  getGlobalDispatchedAlerts,
  clearAllGlobalDispatchedAlerts,
  checkPropertyMatchesAlert,
  generateAlertEmailContent,
  generateAlertWhatsAppMessage,
  getDefaultAlertConfig,
  processAutomatedAlertsForNewProperty,
} from '../../services/clientAlertsService';
import { updateClientRecord } from '../../services/clientDirectory';
import { useAgencySettings } from '../../context/AgencySettingsContext';

interface ClientAlertsManagerProps {
  clients: ClientRecord[];
  propertiesList: Property[];
  onOpenEditClient?: (client: ClientRecord) => void;
  onEditClient?: (client: ClientRecord) => void;
  onUpdateClient?: (client: ClientRecord) => Promise<void> | void;
  onSelectPropertyDetail?: (property: Property) => void;
  onRefreshClients?: () => void;
}

export const ClientAlertsManager: React.FC<ClientAlertsManagerProps> = ({
  clients,
  propertiesList,
  onOpenEditClient,
  onEditClient,
  onUpdateClient,
  onSelectPropertyDetail,
  onRefreshClients,
}) => {
  const handleOpenEdit = onEditClient || onOpenEditClient || (() => {});
  const { settings } = useAgencySettings();
  const [activeSubTab, setActiveSubTab] = useState<'clientes' | 'historial' | 'simulador'>('clientes');
  const [searchTerm, setSearchTerm] = useState('');
  const [channelFilter, setChannelFilter] = useState<'TODOS' | 'EMAIL' | 'WHATSAPP'>('TODOS');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'ACTIVAS' | 'PAUSADAS'>('TODOS');
  
  // Historial global de alertas
  const [alertLogs, setAlertLogs] = useState<ClientAlertHistoryLog[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal de vista previa de alerta
  const [previewLog, setPreviewLog] = useState<ClientAlertHistoryLog | null>(null);
  const [previewTab, setPreviewTab] = useState<'email' | 'whatsapp'>('email');

  // Simulador de matching
  const [simSelectedPropertyId, setSimSelectedPropertyId] = useState<string>(propertiesList[0]?.id || '');
  const [simSelectedClientId, setSimSelectedClientId] = useState<string>(clients[0]?.id || '');
  const [simSuccessMsg, setSimSuccessMsg] = useState<string | null>(null);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);

  // Cargar alertas globales
  const reloadLogs = () => {
    setAlertLogs(getGlobalDispatchedAlerts());
  };

  useEffect(() => {
    reloadLogs();

    const handleUpdate = () => {
      reloadLogs();
    };

    window.addEventListener('bbr_automated_alerts_updated', handleUpdate);
    window.addEventListener('bbr_new_property_alerts_dispatched', handleUpdate);

    return () => {
      window.removeEventListener('bbr_automated_alerts_updated', handleUpdate);
      window.removeEventListener('bbr_new_property_alerts_dispatched', handleUpdate);
    };
  }, []);

  // Lista de clientes con configuración de alertas resuelta (deduplicada)
  const clientsWithAlerts = useMemo(() => {
    const seen = new Set<string>();
    const result: (ClientRecord & { resolvedAlertConfig: ReturnType<typeof getDefaultAlertConfig> })[] = [];
    for (const client of clients) {
      if (!client || !client.id || seen.has(client.id)) continue;
      seen.add(client.id);
      const config = client.alertConfig || getDefaultAlertConfig(client);
      result.push({
        ...client,
        resolvedAlertConfig: config,
      });
    }
    return result;
  }, [clients]);

  // Métricas calculadas
  const metrics = useMemo(() => {
    const totalClients = clientsWithAlerts.length;
    const activeAlerts = clientsWithAlerts.filter(c => c.resolvedAlertConfig.enabled).length;
    const emailEnabled = clientsWithAlerts.filter(c => c.resolvedAlertConfig.enabled && c.resolvedAlertConfig.channels.email).length;
    const waEnabled = clientsWithAlerts.filter(c => c.resolvedAlertConfig.enabled && c.resolvedAlertConfig.channels.whatsapp).length;
    const totalDispatched = alertLogs.length;

    return {
      totalClients,
      activeAlerts,
      emailEnabled,
      waEnabled,
      totalDispatched,
    };
  }, [clientsWithAlerts, alertLogs]);

  // Filtrar clientes
  const filteredClients = useMemo(() => {
    return clientsWithAlerts.filter(c => {
      const matchesSearch =
        !searchTerm.trim() ||
        c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (c.telefono && c.telefono.includes(searchTerm)) ||
        (c.zonaDeseada && c.zonaDeseada.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!matchesSearch) return false;

      if (statusFilter === 'ACTIVAS' && !c.resolvedAlertConfig.enabled) return false;
      if (statusFilter === 'PAUSADAS' && c.resolvedAlertConfig.enabled) return false;

      if (channelFilter === 'EMAIL' && !c.resolvedAlertConfig.channels.email) return false;
      if (channelFilter === 'WHATSAPP' && !c.resolvedAlertConfig.channels.whatsapp) return false;

      return true;
    });
  }, [clientsWithAlerts, searchTerm, statusFilter, channelFilter]);

  // Filtrar historial
  const filteredLogs = useMemo(() => {
    return alertLogs.filter(log => {
      const matchesSearch =
        !searchTerm.trim() ||
        log.clientNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.propertyTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.propertyRef.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.propertyLocation.toLowerCase().includes(searchTerm.toLowerCase());

      if (!matchesSearch) return false;

      if (channelFilter !== 'TODOS' && log.channel !== channelFilter) return false;

      return true;
    });
  }, [alertLogs, searchTerm, channelFilter]);

  // Toggle rápido de alerta para un cliente
  const handleToggleAlert = async (client: ClientRecord) => {
    const currentConfig = client.alertConfig || getDefaultAlertConfig(client);
    const newEnabled = !currentConfig.enabled;
    const updatedConfig: ClientAlertConfig = {
      ...currentConfig,
      enabled: newEnabled,
      updatedAt: new Date().toISOString(),
    };

    try {
      const updatedClient: ClientRecord = {
        ...client,
        alertConfig: updatedConfig,
      };
      await updateClientRecord(client.id, {
        alertConfig: updatedConfig,
      });
      if (onUpdateClient) await onUpdateClient(updatedClient);
      if (onRefreshClients) onRefreshClients();
    } catch (e) {
      console.error('Error toggling alert status:', e);
    }
  };

  // Copiar al portapapeles
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Ejecutar prueba de simulación manual sobre la propiedad seleccionada
  const handleRunBatchMatch = async () => {
    const selectedProp = propertiesList.find(p => p.id === simSelectedPropertyId);
    if (!selectedProp) return;

    setIsProcessingBatch(true);
    setSimSuccessMsg(null);

    try {
      const result = await processAutomatedAlertsForNewProperty(selectedProp, clients, settings);
      reloadLogs();
      if (onRefreshClients) onRefreshClients();

      setSimSuccessMsg(
        `¡Proceso completado! Se detectaron ${result.matchedClientsCount} clientes que coinciden con "${selectedProp.title}". Se generaron ${result.dispatchedAlerts.length} alertas automáticas.`
      );
    } catch (e) {
      console.error('Error procesando alertas:', e);
    } finally {
      setIsProcessingBatch(false);
    }
  };

  // Simulación entre un cliente y una propiedad específica
  const currentSimulatedProperty = propertiesList.find(p => p.id === simSelectedPropertyId) || propertiesList[0];
  const currentSimulatedClient = clients.find(c => c.id === simSelectedClientId) || clients[0];

  const simulatedMatch = useMemo(() => {
    if (!currentSimulatedProperty || !currentSimulatedClient) return null;
    return checkPropertyMatchesAlert(currentSimulatedProperty, currentSimulatedClient);
  }, [currentSimulatedProperty, currentSimulatedClient]);

  const simulatedEmail = useMemo(() => {
    if (!currentSimulatedProperty || !currentSimulatedClient) return null;
    return generateAlertEmailContent(currentSimulatedProperty, currentSimulatedClient, settings);
  }, [currentSimulatedProperty, currentSimulatedClient, settings]);

  const simulatedWhatsApp = useMemo(() => {
    if (!currentSimulatedProperty || !currentSimulatedClient) return null;
    return generateAlertWhatsAppMessage(currentSimulatedProperty, currentSimulatedClient, settings);
  }, [currentSimulatedProperty, currentSimulatedClient, settings]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 shadow-sm relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--badge-tag-bg)] border border-[var(--border-subtle)] text-[var(--accent-primary)] text-xs font-semibold uppercase tracking-wider mb-2">
              <Bell className="w-3.5 h-3.5 animate-pulse" />
              Automatización de Catálogo CRM
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
              Alertas Automáticas de Nuevos Inmuebles para Clientes
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-2xl leading-relaxed">
              Dispara notificaciones personalizadas por correo electrónico con ficha institucional y mensajes por WhatsApp cuando se ingresa al catálogo una propiedad que cumple los requerimientos del cliente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setActiveSubTab('simulador')}
              className="px-4 py-2.5 rounded-xl bg-[var(--bg-surface-raised)] hover:opacity-90 border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-semibold transition cursor-pointer flex items-center gap-2"
            >
              <Sliders className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Simulador de Matching</span>
            </button>
            <button
              onClick={handleRunBatchMatch}
              disabled={isProcessingBatch || propertiesList.length === 0}
              className="px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold transition cursor-pointer shadow-sm disabled:opacity-50 flex items-center gap-2"
            >
              {isProcessingBatch ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Evaluando Catálogo...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Evaluar Última Propiedad</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Metric Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-[var(--border-subtle)]">
          <div className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-3">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">Clientes con Alerta Activa</span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl font-bold text-[var(--text-primary)]">{metrics.activeAlerts}</span>
              <span className="text-[11px] text-[var(--text-secondary)]">/ {metrics.totalClients} en directorio</span>
            </div>
          </div>

          <div className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-3">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">Alertas Disparadas</span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{metrics.totalDispatched}</span>
              <span className="text-[11px] text-[var(--text-secondary)]">registros</span>
            </div>
          </div>

          <div className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-3">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">Canal Email Activo</span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl font-bold text-blue-600 dark:text-blue-400">{metrics.emailEnabled}</span>
              <span className="text-[11px] text-[var(--text-secondary)]">clientes</span>
            </div>
          </div>

          <div className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-3">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">Canal WhatsApp Activo</span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl font-bold text-emerald-600 dark:text-[#25D366]">{metrics.waEnabled}</span>
              <span className="text-[11px] text-[var(--text-secondary)]">clientes</span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveSubTab('clientes')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-2 shrink-0 ${
              activeSubTab === 'clientes'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Suscripciones de Clientes ({clientsWithAlerts.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('historial')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-2 shrink-0 relative ${
              activeSubTab === 'historial'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Historial de Envíos ({alertLogs.length})</span>
            {alertLogs.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold">
                {alertLogs.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveSubTab('simulador')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-2 shrink-0 ${
              activeSubTab === 'simulador'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Simulador & Plantillas</span>
          </button>
        </div>

        {/* Search & Channel Filter */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por cliente, zona o inmueble..."
              className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          {activeSubTab === 'clientes' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none cursor-pointer"
            >
              <option value="TODOS">Estado: Todos</option>
              <option value="ACTIVAS">Alertas Activas</option>
              <option value="PAUSADAS">Pausadas</option>
            </select>
          )}

          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value as any)}
            className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none cursor-pointer"
          >
            <option value="TODOS">Canal: Todos</option>
            <option value="EMAIL">Email</option>
            <option value="WHATSAPP">WhatsApp</option>
          </select>
        </div>
      </div>

      {/* FEEDBACK BANNER */}
      {simSuccessMsg && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl flex items-center justify-between gap-3 text-xs text-emerald-200 animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{simSuccessMsg}</span>
          </div>
          <button
            onClick={() => setSimSuccessMsg(null)}
            className="text-emerald-400 hover:text-white text-xs font-semibold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: SUSCRIPCIONES DE CLIENTES Y CONFIGURACIÓN */}
      {/* ========================================================================= */}
      {activeSubTab === 'clientes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-white/50 px-1">
            <span>Mostrando {filteredClients.length} perfiles de alerta</span>
            <span>Haga clic en el interruptor para activar o pausar alertas en tiempo real</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredClients.map((client, cIdx) => {
              const cfg = client.resolvedAlertConfig;
              const crit = cfg.criteria;
              const hasEmail = Boolean(client.email || cfg.emailRecipient);
              const hasPhone = Boolean(client.telefono || cfg.whatsappRecipient);

              return (
                <div
                  key={client.id ? `alert-client-${client.id}` : `alert-client-${cIdx}`}
                  className={`bg-[var(--bg-surface)] border rounded-2xl p-4 transition duration-200 flex flex-col justify-between ${
                    cfg.enabled
                      ? 'border-[var(--border-subtle)] hover:border-[var(--accent-primary)] shadow-sm'
                      : 'border-[var(--border-subtle)] opacity-70'
                  }`}
                >
                  <div>
                    {/* Header: Name & Status Toggle */}
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                      <div>
                        <h3 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-1.5">
                          {client.nombre}
                        </h3>
                        <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5">
                          {client.categoria === 'CLIENTE_BUSCANDO_ALQUILER' ? 'Búsqueda Alquiler' : 'Búsqueda Compra'} • {client.asesorResponsable || 'Asesor Asignado'}
                        </span>
                      </div>

                      {/* Status Toggle Button */}
                      <button
                        type="button"
                        onClick={() => handleToggleAlert(client)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          cfg.enabled
                            ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                            : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:opacity-80'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${cfg.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'}`} />
                        {cfg.enabled ? 'Alerta Activa' : 'Pausada'}
                      </button>
                    </div>

                    {/* Criteria Chips */}
                    <div className="py-3 space-y-2 text-xs">
                      {/* Tipo y Operación */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 bg-[var(--badge-tag-bg)] text-[var(--accent-primary)] rounded-md font-medium text-[10px] border border-[var(--border-subtle)]">
                          {crit.operation === 'ALQUILER' ? 'ALQUILER' : 'VENTA'}
                        </span>
                        {(crit.propertyTypes || []).map((t, idx) => (
                          <span key={idx} className="px-2 py-0.5 bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] rounded-md text-[10px] border border-[var(--border-subtle)]">
                            {t}
                          </span>
                        ))}
                      </div>

                      {/* Zonas */}
                      <div className="flex items-start gap-1.5 text-[var(--text-secondary)]">
                        <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <span className="font-medium text-[var(--text-primary)]">
                          {crit.zones.length > 0 ? crit.zones.join(', ') : (client.zonaDeseada || 'Cualquier zona')}
                        </span>
                      </div>

                      {/* Presupuesto */}
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>
                          Presupuesto:{' '}
                          <strong className="text-[var(--text-primary)]">
                            {crit.maxPrice ? `$${crit.maxPrice.toLocaleString()}` : (client.presupuesto ? `$${client.presupuesto.toLocaleString()}` : 'Abierto')}
                          </strong>
                        </span>
                      </div>

                      {/* Distribución */}
                      {(crit.minBedrooms || crit.minBathrooms) && (
                        <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                          {crit.minBedrooms && <span>🛏️ Mín. {crit.minBedrooms} habs</span>}
                          {crit.minBathrooms && <span>🚿 Mín. {crit.minBathrooms} baños</span>}
                          {crit.minLandAreaM2 && <span>🌳 Mín. {crit.minLandAreaM2} m²</span>}
                        </div>
                      )}

                      {/* Canales */}
                      <div className="pt-2 flex items-center gap-2 border-t border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold">Canales:</span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 ${
                              cfg.channels.email && hasEmail
                                ? 'bg-blue-500/20 text-blue-600 dark:text-blue-300 border border-blue-500/30'
                                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] opacity-60'
                            }`}
                          >
                            <Mail className="w-3 h-3" />
                            Email
                          </span>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 ${
                              cfg.channels.whatsapp && hasPhone
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] opacity-60'
                            }`}
                          >
                            <Smartphone className="w-3 h-3" />
                            WhatsApp
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Stats & Actions */}
                  <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 mt-2">
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {cfg.totalAlertsSent || 0} alertas enviadas
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSimSelectedClientId(client.id);
                          setActiveSubTab('simulador');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface-raised)] hover:opacity-80 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium transition cursor-pointer flex items-center gap-1 border border-[var(--border-subtle)]"
                        title="Probar simulación de alerta con este cliente"
                      >
                        <Sparkles className="w-3 h-3 text-[var(--accent-primary)]" />
                        <span>Simular</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEdit(client)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--badge-tag-bg)] hover:opacity-90 text-[var(--accent-primary)] text-[11px] font-bold transition cursor-pointer flex items-center gap-1 border border-[var(--border-subtle)]"
                      >
                        <Sliders className="w-3 h-3" />
                        <span>Editar Criterios</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: HISTORIAL DE ALERTAS DISPARADAS */}
      {/* ========================================================================= */}
      {activeSubTab === 'historial' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-white/50 px-1">
            <span>{filteredLogs.length} notificaciones automáticas registradas</span>
            {filteredLogs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('¿Está seguro de limpiar todo el historial de alertas enviadas?')) {
                    clearAllGlobalDispatchedAlerts();
                    reloadLogs();
                  }
                }}
                className="text-rose-400 hover:text-rose-300 text-xs font-semibold cursor-pointer flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar Historial</span>
              </button>
            )}
          </div>

          {filteredLogs.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center mx-auto">
                <Bell className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-[var(--text-primary)] text-sm">No hay registros de alertas aún</h3>
              <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                Las alertas se generarán automáticamente cada vez que agregue o actualice una propiedad en el catálogo. También puede generar alertas ahora mismo usando el botón "Evaluar Última Propiedad".
              </p>
              <button
                type="button"
                onClick={handleRunBatchMatch}
                disabled={isProcessingBatch}
                className="px-4 py-2 bg-[var(--accent-primary)] hover:opacity-90 text-[var(--accent-contrast)] font-bold text-xs rounded-xl cursor-pointer inline-flex items-center gap-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Disparar Evaluación de Prueba</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLogs.map((log) => {
                const isEmail = log.channel === 'EMAIL';

                return (
                  <div
                    key={log.id}
                    className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] rounded-2xl p-4 transition flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm"
                  >
                    {/* Left: Property thumbnail & Title */}
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      {log.propertyImage ? (
                        <img
                          src={log.propertyImage}
                          alt={log.propertyTitle}
                          className="w-16 h-16 rounded-xl object-cover border border-[var(--border-subtle)] shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                          <Home className="w-6 h-6" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[var(--badge-tag-bg)] text-[var(--accent-primary)] border border-[var(--border-subtle)]">
                            {log.propertyRef}
                          </span>
                          <span className="font-bold text-[var(--text-primary)] text-sm truncate">
                            {log.propertyTitle}
                          </span>
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                            ${log.propertyPrice?.toLocaleString()}
                          </span>
                        </div>

                        <div className="text-xs text-[var(--text-secondary)] mt-1 flex flex-wrap items-center gap-2">
                          <span>📍 {log.propertyLocation}</span>
                          <span>•</span>
                          <span>Destinatario: <strong className="text-[var(--text-primary)]">{log.clientNombre}</strong> ({log.recipient})</span>
                        </div>

                        {/* Coincidencias */}
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                            {log.matchScore}% de Coincidencia
                          </span>
                          {log.matchReasons?.slice(0, 2).map((reason, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded text-[10px] bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                              ✓ {reason}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right: Channel & Actions */}
                    <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-2 md:pt-0 border-[var(--border-subtle)]">
                      {/* Channel Badge */}
                      <span
                        className={`px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                          isEmail
                            ? 'bg-blue-500/20 text-blue-600 dark:text-blue-300 border border-blue-500/40'
                            : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40'
                        }`}
                      >
                        {isEmail ? <Mail className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
                        {isEmail ? 'Email' : 'WhatsApp'}
                      </span>

                      {/* View Preview Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewLog(log);
                          setPreviewTab(isEmail ? 'email' : 'whatsapp');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-raised)] hover:opacity-80 text-[var(--text-primary)] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 border border-[var(--border-subtle)]"
                      >
                        <Eye className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                        <span>Ver Plantilla</span>
                      </button>

                      {/* Action Direct link */}
                      {isEmail ? (
                        <a
                          href={`mailto:${encodeURIComponent(log.recipient)}?subject=${encodeURIComponent(log.emailSubject || '')}&body=${encodeURIComponent(log.emailPreview || '')}`}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-1 shadow-sm"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Abrir Correo</span>
                        </a>
                      ) : (
                        <a
                          href={`https://wa.me/${log.recipient.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(log.whatsappMessage || '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-black font-bold text-xs transition flex items-center gap-1 shadow-sm"
                        >
                          <Send className="w-3.5 h-3.5 fill-current" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SIMULADOR DE MATCHING & VISTA PREVIA DE PLANTILLAS */}
      {/* ========================================================================= */}
      {activeSubTab === 'simulador' && (
        <div className="space-y-5">
          {/* Selectors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 shadow-sm">
            <div>
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[var(--accent-primary)] block mb-1.5">
                1. Seleccionar Cliente del Directorio
              </label>
              <select
                value={simSelectedClientId}
                onChange={(e) => setSimSelectedClientId(e.target.value)}
                className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-2.5 text-[var(--text-primary)] text-xs outline-none focus:border-[var(--accent-primary)]"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} - {c.zonaDeseada || 'Zona Abierta'} (${c.presupuesto ? c.presupuesto.toLocaleString() : 'Abierto'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[var(--accent-primary)] block mb-1.5">
                2. Seleccionar Inmueble del Catálogo
              </label>
              <select
                value={simSelectedPropertyId}
                onChange={(e) => setSimSelectedPropertyId(e.target.value)}
                className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-2.5 text-[var(--text-primary)] text-xs outline-none focus:border-[var(--accent-primary)]"
              >
                {propertiesList.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.ref}] {p.title} - ${p.priceUsd.toLocaleString()} ({p.location})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Evaluation Outcome */}
          {simulatedMatch && (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                    Evaluación Algorítmica de Coincidencia
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Comparación entre los requerimientos de <strong>{currentSimulatedClient?.nombre}</strong> y la propiedad <strong>{currentSimulatedProperty?.title}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] text-[var(--text-secondary)] block">Puntaje Técnico</span>
                    <span className={`text-xl font-extrabold ${simulatedMatch.isMatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {simulatedMatch.score}%
                    </span>
                  </div>
                  <div className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                    simulatedMatch.isMatch
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40'
                  }`}>
                    {simulatedMatch.isMatch ? '¡Coincidencia Aprobada!' : 'Por debajo de umbral'}
                  </div>
                </div>
              </div>

              {/* Grid de las 4 Reglas Específicas del CRM */}
              {simulatedMatch.rules && (
                <div className="space-y-2 pt-1">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-[var(--accent-primary)] block">
                    Reglas del Algoritmo del CRM:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Regla 1: Presupuesto */}
                    <div className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-1.5 ${
                      simulatedMatch.rules.budget.passed
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                        : 'bg-rose-500/10 border-rose-500/30 text-white'
                    }`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold">
                          <DollarSign className="w-4 h-4 text-emerald-400" />
                          <span>1. Presupuesto (±5% o ±10%)</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          simulatedMatch.rules.budget.passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}>
                          {simulatedMatch.rules.budget.score}/{simulatedMatch.rules.budget.maxScore} pts
                        </span>
                      </div>
                      <p className="text-[11px] text-white/70 leading-snug">
                        {simulatedMatch.rules.budget.detail}
                      </p>
                    </div>

                    {/* Regla 2: Habitaciones y Baños */}
                    <div className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-1.5 ${
                      simulatedMatch.rules.bedroomsBathrooms.passed
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                        : 'bg-amber-500/10 border-amber-500/30 text-white'
                    }`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold">
                          <Home className="w-4 h-4 text-blue-400" />
                          <span>2. Coincidencia Habitaciones & Baños</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          simulatedMatch.rules.bedroomsBathrooms.passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                        }`}>
                          {simulatedMatch.rules.bedroomsBathrooms.score}/{simulatedMatch.rules.bedroomsBathrooms.maxScore} pts
                        </span>
                      </div>
                      <p className="text-[11px] text-white/70 leading-snug">
                        {simulatedMatch.rules.bedroomsBathrooms.detail}
                      </p>
                    </div>

                    {/* Regla 3: Área de Casa (±20%) */}
                    <div className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-1.5 ${
                      simulatedMatch.rules.constructionArea.passed
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                        : 'bg-rose-500/10 border-rose-500/30 text-white'
                    }`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold">
                          <Sliders className="w-4 h-4 text-[#D4AF37]" />
                          <span>3. Área de Casa (Margen ±20%)</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          simulatedMatch.rules.constructionArea.passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}>
                          {simulatedMatch.rules.constructionArea.score}/{simulatedMatch.rules.constructionArea.maxScore} pts
                        </span>
                      </div>
                      <p className="text-[11px] text-white/70 leading-snug">
                        {simulatedMatch.rules.constructionArea.detail}
                      </p>
                    </div>

                    {/* Regla 4: Cantón o Zona */}
                    <div className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-1.5 ${
                      simulatedMatch.rules.zoneCanton.passed
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                        : 'bg-rose-500/10 border-rose-500/30 text-white'
                    }`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold">
                          <MapPin className="w-4 h-4 text-purple-400" />
                          <span>4. Cantón o Zona Buscada</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          simulatedMatch.rules.zoneCanton.passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}>
                          {simulatedMatch.rules.zoneCanton.score}/{simulatedMatch.rules.zoneCanton.maxScore} pts
                        </span>
                      </div>
                      <p className="text-[11px] text-white/70 leading-snug">
                        {simulatedMatch.rules.zoneCanton.detail}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Match Reasons */}
              <div>
                <span className="text-[11px] uppercase tracking-wider font-semibold text-white/40 block mb-2">
                  Registro de Evaluación y Justificaciones:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {(simulatedMatch.reasons || []).map((r, i) => (
                    <div key={i} className="p-2 bg-white/5 border border-white/5 rounded-xl text-xs text-white/80 flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Live Preview of Templates */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm">
            {/* Tabs */}
            <div className="flex items-center justify-between px-5 py-3 bg-[var(--bg-surface-raised)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTab('email')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    previewTab === 'email'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Plantilla Correo Electrónico</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewTab('whatsapp')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    previewTab === 'whatsapp'
                      ? 'bg-[#25D366] text-black shadow-sm'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mensaje WhatsApp</span>
                </button>
              </div>

              {/* Copy / Direct Action */}
              <div className="flex items-center gap-2">
                {previewTab === 'email' && simulatedEmail && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCopy(simulatedEmail.textBody, 'sim-email')}
                      className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:opacity-80 text-[var(--text-primary)] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 border border-[var(--border-subtle)]"
                    >
                      {copiedId === 'sim-email' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>¡Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar Texto</span>
                        </>
                      )}
                    </button>
                    <a
                      href={simulatedEmail.mailtoUrl}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Abrir en Cliente de Correo</span>
                    </a>
                  </>
                )}

                {previewTab === 'whatsapp' && simulatedWhatsApp && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCopy(simulatedWhatsApp, 'sim-wa')}
                      className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:opacity-80 text-[var(--text-primary)] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 border border-[var(--border-subtle)]"
                    >
                      {copiedId === 'sim-wa' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>¡Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar WhatsApp</span>
                        </>
                      )}
                    </button>
                    <a
                      href={`https://wa.me/${(currentSimulatedClient?.telefono || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(simulatedWhatsApp)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-black font-bold text-xs transition flex items-center gap-1.5 shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5 fill-current" />
                      <span>Enviar por WhatsApp</span>
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* Content Display */}
            <div className="p-5">
              {previewTab === 'email' && simulatedEmail && (
                <div className="space-y-4">
                  <div className="p-3 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl text-xs space-y-1">
                    <p className="text-[var(--text-secondary)]"><strong>Asunto:</strong> <span className="text-[var(--text-primary)]">{simulatedEmail.subject}</span></p>
                    <p className="text-[var(--text-secondary)]"><strong>Para:</strong> <span className="text-[var(--text-primary)]">{currentSimulatedClient?.email || 'cliente@ejemplo.com'}</span></p>
                  </div>

                  {/* Rendered HTML inside container */}
                  <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-4 overflow-x-auto text-[var(--text-primary)] border border-[var(--border-subtle)] max-h-[600px] overflow-y-auto">
                    <div dangerouslySetInnerHTML={{ __html: simulatedEmail.htmlBody }} />
                  </div>
                </div>
              )}

              {previewTab === 'whatsapp' && simulatedWhatsApp && (
                <div className="max-w-md mx-auto bg-[var(--bg-surface-raised)] p-4 rounded-2xl border border-[var(--border-subtle)] shadow-md space-y-3">
                  <div className="text-[10px] text-center text-[var(--text-secondary)] font-semibold uppercase tracking-wider">
                    Vista Previa de Burbuja de WhatsApp
                  </div>
                  <div className="bg-[#005c4b] text-white p-4 rounded-2xl rounded-tr-none text-xs leading-relaxed whitespace-pre-wrap shadow-sm">
                    {simulatedWhatsApp}
                    <div className="text-[10px] text-right text-emerald-200 mt-2">
                      {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ✓✓
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: VER ALERTA INDIVIDUAL DEL HISTORIAL */}
      {/* ========================================================================= */}
      {previewLog && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-surface-raised)]">
              <div className="flex items-center gap-2.5">
                <span className={`p-2 rounded-xl ${previewLog.channel === 'EMAIL' ? 'bg-blue-500/20 text-blue-600 dark:text-blue-300' : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'}`}>
                  {previewLog.channel === 'EMAIL' ? <Mail className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
                </span>
                <div>
                  <h3 className="font-bold text-[var(--text-primary)] text-sm">
                    {previewLog.channel === 'EMAIL' ? 'Detalle de Alerta por Correo' : 'Detalle de Alerta por WhatsApp'}
                  </h3>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    Enviado a {previewLog.clientNombre} ({previewLog.recipient})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewLog(null)}
                className="w-8 h-8 rounded-full bg-[var(--bg-surface)] hover:opacity-80 text-[var(--text-primary)] border border-[var(--border-subtle)] flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-3 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[var(--text-secondary)] block text-[10px]">Propiedad</span>
                  <span className="font-bold text-[var(--text-primary)]">[{previewLog.propertyRef}] {previewLog.propertyTitle}</span>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block text-[10px]">Precio</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">${previewLog.propertyPrice?.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block text-[10px]">Coincidencia</span>
                  <span className="font-bold text-[var(--accent-primary)]">{previewLog.matchScore}% de compatibilidad</span>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block text-[10px]">Fecha de Envío</span>
                  <span className="font-medium text-[var(--text-primary)]">{new Date(previewLog.timestamp).toLocaleString()}</span>
                </div>
              </div>

              {previewLog.channel === 'EMAIL' ? (
                <div className="space-y-3">
                  <div className="p-3 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)] block text-[10px]">Asunto:</span>
                    <span className="font-bold text-[var(--text-primary)]">{previewLog.emailSubject}</span>
                  </div>
                  <div className="p-4 bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-xl whitespace-pre-wrap font-mono text-xs leading-relaxed max-h-80 overflow-y-auto border border-[var(--border-subtle)]">
                    {previewLog.emailPreview}
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-[#005c4b] text-white rounded-2xl whitespace-pre-wrap text-xs leading-relaxed shadow-sm">
                  {previewLog.whatsappMessage}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewLog(null)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-surface)] hover:opacity-80 text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
