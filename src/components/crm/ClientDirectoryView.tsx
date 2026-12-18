import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  LayoutGrid,
  List,
  Phone,
  MessageSquare,
  Building,
  DollarSign,
  Edit2,
  Trash2,
  Filter,
  CheckCircle2,
  Clock,
  Briefcase,
  Home,
  Shield,
  Layers,
  MapPin,
  ExternalLink,
  ChevronDown,
  BedDouble,
  Bath,
  Compass,
  Maximize2,
  Sparkles,
  SlidersHorizontal,
  XCircle,
  AlertCircle,
  Send,
  BarChart3,
  ShieldCheck,
  FileCheck,
  Calendar,
  MessageCircle,
  Bell,
  RefreshCw,
  Flame,
  Sun,
  Snowflake,
  Zap,
  TrendingUp,
  Check,
  ListTodo,
  Handshake,
  CalendarCheck,
} from 'lucide-react';
import {
  ClientRecord,
  ClientCategory,
  PropertyFilterType,
  Property,
  BuyerSearchStatus,
  ClientDivisionType,
  ClientWhatsAppLog,
} from '../../types';
import { formatUSD, formatCRC } from '../../services/currency';
import { resolveClientDivision, generateAutomaticClientDatabase, updateClientRecord } from '../../services/clientDirectory';
import { getMergedClientProperties } from '../../services/crmFollowUpService';
import { SendRequirementModal } from './SendRequirementModal';
import { WhatsAppMetricsModal } from './WhatsAppMetricsModal';
import { useAuth } from '../../context/AuthContext';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';
import { buildWhatsAppUrl } from '../../utils/phoneUtils';
import { ClientInverseMatchingModal } from './ClientInverseMatchingModal';
import { ClientFollowUpManager } from './ClientFollowUpManager';

interface ClientDirectoryViewProps {
  clients: ClientRecord[];
  propertiesList: Property[];
  onOpenNewClient: () => void;
  onEditClient: (client: ClientRecord) => void;
  onSaveClientRecord?: (client: ClientRecord) => Promise<void>;
  onDeleteClient: (clientId: string) => void | Promise<void>;
  onClearAllClients?: () => void | Promise<void>;
  onGenerateDemoDatabase?: () => Promise<void> | void;
  onSelectPropertyDetail?: (prop: Property) => void;
  onRecordWhatsAppDispatch?: (client: ClientRecord, log: ClientWhatsAppLog) => void;
  onOpenMesaBancaria?: (client: ClientRecord) => void;
  onOpenConversations?: (client: ClientRecord) => void;
  onScheduleForClient?: (client: ClientRecord) => void;
  onOpenAlertsTab?: () => void;
  onRefreshData?: () => Promise<void> | void;
}

export const ClientDirectoryView: React.FC<ClientDirectoryViewProps> = ({
  clients,
  propertiesList,
  onOpenNewClient,
  onEditClient,
  onSaveClientRecord,
  onDeleteClient,
  onClearAllClients,
  onGenerateDemoDatabase,
  onSelectPropertyDetail,
  onRecordWhatsAppDispatch,
  onOpenMesaBancaria,
  onOpenConversations,
  onScheduleForClient,
  onOpenAlertsTab,
  onRefreshData,
}) => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);
  const agencyBrandName = settings?.agencyName || 'Terravia Bienes Raíces';

  const [searchTerm, setSearchTerm] = useState('');
  // División CRM seleccionada (Las 7 divisiones requeridas + TODAS)
  const [selectedDivision, setSelectedDivision] = useState<'TODAS' | ClientDivisionType>('TODAS');
  const [selectedPropertyFilter, setSelectedPropertyFilter] = useState<PropertyFilterType>('TODAS');
  const [selectedTemperatureFilter, setSelectedTemperatureFilter] = useState<'TODAS' | 'CALIENTE' | 'TIBIO' | 'FRIO'>('TODAS');
  const [sortByPriority, setSortByPriority] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [isGeneratingDb, setIsGeneratingDb] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Submódulo Inverso de Matching (Cliente -> Propiedades del Catálogo)
  const [inverseMatchClient, setInverseMatchClient] = useState<ClientRecord | null>(null);

  // Estados de eliminación segura (In-App Modals, no bloqueados por iframe)
  const [clientToDelete, setClientToDelete] = useState<ClientRecord | null>(null);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filtro de Agenda / Seguimiento y Modal Rápido de Seguimiento
  const [scheduleFilter, setScheduleFilter] = useState<'TODOS' | 'HOY' | 'MANANA' | 'VENCIDAS'>('TODOS');
  const [followUpClient, setFollowUpClient] = useState<ClientRecord | null>(null);

  const scheduleCounts = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    let hoy = 0;
    let manana = 0;
    let vencidas = 0;

    clients.forEach((c) => {
      const acts = (c.actividades || []).filter((a) => a.estado === 'PENDIENTE');
      if (acts.some((a) => a.fechaLimite === todayStr)) hoy++;
      if (acts.some((a) => a.fechaLimite === tomorrowStr)) manana++;
      if (acts.some((a) => a.fechaLimite && a.fechaLimite < todayStr)) vencidas++;
    });

    return { hoy, manana, vencidas };
  }, [clients]);

  const handleConfirmDeleteSingle = async () => {
    if (!clientToDelete) return;
    setIsDeleting(true);
    try {
      await onDeleteClient(clientToDelete.id);
      setFeedbackToast(`✓ Contacto "${clientToDelete.nombre}" eliminado del directorio.`);
      setTimeout(() => setFeedbackToast(null), 3000);
    } catch (err) {
      console.error('Error al eliminar cliente:', err);
      setFeedbackToast('Error al eliminar cliente.');
      setTimeout(() => setFeedbackToast(null), 3000);
    } finally {
      setIsDeleting(false);
      setClientToDelete(null);
    }
  };

  const handleConfirmClearAll = async () => {
    if (!onClearAllClients) return;
    setIsDeleting(true);
    try {
      await onClearAllClients();
      setFeedbackToast('✓ Directorio vaciado con éxito (0 contactos).');
      setTimeout(() => setFeedbackToast(null), 3000);
    } catch (err) {
      console.error('Error al vaciar directorio:', err);
      setFeedbackToast('Error al vaciar el directorio.');
      setTimeout(() => setFeedbackToast(null), 3000);
    } finally {
      setIsDeleting(false);
      setShowClearAllConfirm(false);
    }
  };

  const handleRefresh = async () => {
    setIsGeneratingDb(true);
    try {
      if (onRefreshData) {
        await onRefreshData();
      }
      setFeedbackToast('Directorio actualizado.');
      setTimeout(() => setFeedbackToast(null), 3000);
    } catch (e) {
      console.error('Error al actualizar:', e);
      setFeedbackToast('Error al actualizar el directorio.');
      setTimeout(() => setFeedbackToast(null), 3000);
    } finally {
      setIsGeneratingDb(false);
    }
  };

  // Modales adicionales
  const [showMetricsModal, setShowMetricsModal] = useState(false);
  const [requirementClient, setRequirementClient] = useState<ClientRecord | null>(null);

  // Filtros de zona y presupuesto
  const [selectedZoneFilter, setSelectedZoneFilter] = useState<string>('TODAS');
  const [selectedBudgetFilter, setSelectedBudgetFilter] = useState<'TODOS' | 'HASTA_200K' | '200K_400K' | '400K_700K' | 'MAS_700K'>('TODOS');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [limitAlertOpen, setLimitAlertOpen] = useState(false);

  const MAX_DIRECTORY_LIMIT = 5000;

  // Calcular conteos por cada una de las 7 divisiones
  const divisionCounts = useMemo(() => {
    const counts: Record<ClientDivisionType, number> = {
      CLIENTE_VENDEDOR: 0,
      COMPRADOR_SIN_PROPIEDAD: 0,
      COMPRADOR_CON_PROPIEDAD_ENVIADA: 0,
      CLIENTE_BUSCANDO_ALQUILER: 0,
      PROPIETARIO_EN_ALQUILER: 0,
      CORREDOR_COMPARTE_PROPIEDAD: 0,
      CORREDOR_BUSCA_PROPIEDAD: 0,
    };

    clients.forEach((c) => {
      const div = resolveClientDivision(c);
      counts[div] = (counts[div] || 0) + 1;
    });

    return counts;
  }, [clients]);

  // Definición de las 7 Divisiones Requeridas (Botones Claros y Visibles sin barra movible)
  const divisionButtons: {
    id: 'TODAS' | ClientDivisionType;
    label: string;
    icon: string;
    count: number;
    badgeStyle: string;
    activeStyle: string;
  }[] = [
    {
      id: 'TODAS',
      label: 'Todos los Clientes',
      icon: '👥',
      count: clients.length,
      badgeStyle: 'text-white/70 bg-white/10',
      activeStyle: 'bg-white text-black font-bold border-white shadow-sm',
    },
    {
      id: 'CLIENTE_VENDEDOR',
      label: 'Cliente Vendedor',
      icon: '🏷️',
      count: divisionCounts.CLIENTE_VENDEDOR,
      badgeStyle: 'text-amber-400 bg-amber-500/15 border border-amber-500/30',
      activeStyle: 'bg-amber-500 text-black font-bold border-amber-500 shadow-sm',
    },
    {
      id: 'COMPRADOR_SIN_PROPIEDAD',
      label: 'Comprador Sin Propiedad',
      icon: '🔍',
      count: divisionCounts.COMPRADOR_SIN_PROPIEDAD,
      badgeStyle: 'text-[#D4AF37] bg-[#D4AF37]/15 border border-[#D4AF37]/30',
      activeStyle: 'bg-[#D4AF37] text-black font-bold border-[#D4AF37] shadow-sm',
    },
    {
      id: 'COMPRADOR_CON_PROPIEDAD_ENVIADA',
      label: 'Comprador con Propiedad Enviada',
      icon: '📩',
      count: divisionCounts.COMPRADOR_CON_PROPIEDAD_ENVIADA,
      badgeStyle: 'text-[#00FF88] bg-[#00FF88]/15 border border-[#00FF88]/30',
      activeStyle: 'bg-[#00FF88] text-black font-bold border-[#00FF88] shadow-sm',
    },
    {
      id: 'CLIENTE_BUSCANDO_ALQUILER',
      label: 'Buscando Alquiler',
      icon: '🔑',
      count: divisionCounts.CLIENTE_BUSCANDO_ALQUILER,
      badgeStyle: 'text-cyan-400 bg-cyan-500/15 border border-cyan-500/30',
      activeStyle: 'bg-cyan-500 text-black font-bold border-cyan-500 shadow-sm',
    },
    {
      id: 'PROPIETARIO_EN_ALQUILER',
      label: 'Propietario en Alquiler',
      icon: '🏢',
      count: divisionCounts.PROPIETARIO_EN_ALQUILER,
      badgeStyle: 'text-emerald-400 bg-emerald-500/15 border border-emerald-500/30',
      activeStyle: 'bg-emerald-500 text-black font-bold border-emerald-500 shadow-sm',
    },
    {
      id: 'CORREDOR_COMPARTE_PROPIEDAD',
      label: 'Socio Corredor: Comparte Propiedad',
      icon: '🤝',
      count: divisionCounts.CORREDOR_COMPARTE_PROPIEDAD,
      badgeStyle: 'text-blue-400 bg-blue-500/15 border border-blue-500/30',
      activeStyle: 'bg-blue-500 text-white font-bold border-blue-500 shadow-sm',
    },
    {
      id: 'CORREDOR_BUSCA_PROPIEDAD',
      label: 'Socio Corredor: Busca Propiedad',
      icon: '🔎',
      count: divisionCounts.CORREDOR_BUSCA_PROPIEDAD,
      badgeStyle: 'text-indigo-400 bg-indigo-500/15 border border-indigo-500/30',
      activeStyle: 'bg-indigo-500 text-white font-bold border-indigo-500 shadow-sm',
    },
  ];

  // Total de envíos de WhatsApp registrados en todos los clientes
  const totalWhatsAppLogsCount = useMemo(() => {
    return clients.reduce((acc, c) => acc + (c.historialEnviosPropiedades?.length || 0), 0);
  }, [clients]);

  // Extraer asesores registrados para el modal de compartir requerimiento
  const advisorsInCrm = useMemo(() => {
    return clients.filter(
      (c) =>
        c.categoria === 'ASESOR_INMOBILIARIO' ||
        c.esAsesorExterno ||
        c.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD' ||
        c.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD'
    );
  }, [clients]);

  // Extract available zones from existing clients
  const availableZones = useMemo(() => {
    const set = new Set<string>();
    clients.forEach((c) => {
      if (c.zonaDeseada) set.add(c.zonaDeseada.trim());
      if (c.propertyLocation) set.add(c.propertyLocation.trim());
    });
    ['Pozos, Santa Ana', 'Escazú / Guachipelín', 'Sabana / Rohrmoser', 'Pinares, Curridabat', 'Manuel Antonio, Puntarenas'].forEach((z) => set.add(z));
    return Array.from(set).filter(Boolean);
  }, [clients]);

  // Property Type Filter list
  const propertyTypeFilters: { id: PropertyFilterType; label: string }[] = [
    { id: 'TODAS', label: 'Todos los Inmuebles' },
    { id: 'CASA', label: '🏡 Casas' },
    { id: 'APARTAMENTO', label: '🏢 Apartamentos' },
    { id: 'LOTE', label: '🌱 Lotes' },
    { id: 'BODEGA', label: '🏭 Bodegas' },
    { id: 'COMERCIAL', label: '🏙️ Edificios Comerciales' },
    { id: 'ASESOR_COLABORADOR', label: '🤝 Red Colegas' },
  ];

  // Filtered clients list (with strict deduplication)
  const filteredClients = useMemo(() => {
    const seen = new Set<string>();
    let result = clients.filter((client) => {
      if (!client || !client.id || seen.has(client.id)) return false;
      seen.add(client.id);

      // 1. Search term (nombre o teléfono o zona)
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchName = String(client.nombre || '').toLowerCase().includes(term);
        const matchPhone = String(client.telefono || '').toLowerCase().includes(term);
        const matchEmail = client.email?.toLowerCase().includes(term);
        const matchProp = client.propertyTitle?.toLowerCase().includes(term);
        const matchRef = client.propertyRef?.toLowerCase().includes(term);
        const matchNotes = client.notas?.toLowerCase().includes(term);
        const matchAgency = client.empresaAsesor?.toLowerCase().includes(term);
        const matchZone = client.zonaDeseada?.toLowerCase().includes(term) || client.propertyLocation?.toLowerCase().includes(term);
        const matchSoil = client.usoSueloReq?.toLowerCase().includes(term);
        if (!matchName && !matchPhone && !matchEmail && !matchProp && !matchRef && !matchNotes && !matchAgency && !matchZone && !matchSoil) {
          return false;
        }
      }

      // 2. Filtro por División CRM (Las 7 Divisiones Requeridas)
      if (selectedDivision !== 'TODAS') {
        const clientDiv = resolveClientDivision(client);
        if (clientDiv !== selectedDivision) {
          return false;
        }
      }

      // 3. Property type filter
      if (selectedPropertyFilter !== 'TODAS') {
        if (selectedPropertyFilter === 'LOTE' && client.tipoPropiedad !== 'Lote') return false;
        if (selectedPropertyFilter === 'CASA' && client.tipoPropiedad !== 'Casa') return false;
        if (selectedPropertyFilter === 'APARTAMENTO' && client.tipoPropiedad !== 'Apartamento') return false;
        if (selectedPropertyFilter === 'BODEGA' && client.tipoPropiedad !== 'Bodega') return false;
        if (selectedPropertyFilter === 'COMERCIAL' && client.tipoPropiedad !== 'Edificio comercial') return false;
        if (selectedPropertyFilter === 'ASESOR_COLABORADOR' && !client.esAsesorExterno && client.categoria !== 'ASESOR_INMOBILIARIO') {
          return false;
        }
      }

      // 4. Zone / Location filter
      if (selectedZoneFilter !== 'TODAS') {
        const clientZone = (client.zonaDeseada || client.propertyLocation || '').toLowerCase();
        const targetZone = selectedZoneFilter.toLowerCase();
        if (!clientZone.includes(targetZone)) {
          return false;
        }
      }

      // 5. Budget range filter
      if (selectedBudgetFilter !== 'TODOS') {
        const p = client.presupuesto || client.propertyPrice || 0;
        if (selectedBudgetFilter === 'HASTA_200K' && p > 200000) return false;
        if (selectedBudgetFilter === '200K_400K' && (p < 200000 || p > 400000)) return false;
        if (selectedBudgetFilter === '400K_700K' && (p < 400000 || p > 700000)) return false;
        if (selectedBudgetFilter === 'MAS_700K' && p < 700000) return false;
      }

      // 6. Temperature filter
      if (selectedTemperatureFilter !== 'TODAS') {
        if (client.temperaturaCliente !== selectedTemperatureFilter) return false;
      }

      // 7. Filtro de Agenda de Seguimiento
      if (scheduleFilter !== 'TODOS') {
        const todayStr = new Date().toISOString().split('T')[0];
        const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split('T')[0];
        const pendingActs = (client.actividades || []).filter((a) => a.estado === 'PENDIENTE');

        if (scheduleFilter === 'HOY') {
          if (!pendingActs.some((a) => a.fechaLimite === todayStr)) return false;
        } else if (scheduleFilter === 'MANANA') {
          if (!pendingActs.some((a) => a.fechaLimite === tomorrowStr)) return false;
        } else if (scheduleFilter === 'VENCIDAS') {
          if (!pendingActs.some((a) => a.fechaLimite && a.fechaLimite < todayStr)) return false;
        }
      }

      return true;
    });

    if (sortByPriority) {
      result.sort((a, b) => {
        const scoreA = Number(a.prioridadScore) || (a.temperaturaCliente === 'CALIENTE' ? 90 : a.temperaturaCliente === 'TIBIO' ? 60 : 30);
        const scoreB = Number(b.prioridadScore) || (b.temperaturaCliente === 'CALIENTE' ? 90 : b.temperaturaCliente === 'TIBIO' ? 60 : 30);
        return scoreB - scoreA;
      });
    }

    return result;
  }, [
    clients,
    searchTerm,
    selectedDivision,
    selectedPropertyFilter,
    selectedZoneFilter,
    selectedBudgetFilter,
    selectedTemperatureFilter,
    sortByPriority,
  ]);

  const temperatureCounts = useMemo(() => {
    let calientes = 0;
    let tibios = 0;
    let frios = 0;
    for (const c of clients) {
      if (c.temperaturaCliente === 'CALIENTE') calientes++;
      else if (c.temperaturaCliente === 'TIBIO') tibios++;
      else if (c.temperaturaCliente === 'FRIO') frios++;
    }
    return { calientes, tibios, frios };
  }, [clients]);

  const getTemperatureBadge = (client: ClientRecord) => {
    const temp = client.temperaturaCliente;
    if (!temp) return null;
    if (temp === 'CALIENTE') {
      return {
        label: '🔥 Caliente',
        cls: 'bg-rose-500/25 text-rose-300 border border-rose-500/40 font-bold',
      };
    } else if (temp === 'TIBIO') {
      return {
        label: '☀️ Tibio',
        cls: 'bg-amber-500/25 text-amber-300 border border-amber-500/40 font-medium',
      };
    } else {
      return {
        label: '❄️ Frío',
        cls: 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 font-medium',
      };
    }
  };

  const getPriorityBadge = (client: ClientRecord) => {
    const prio = client.prioridadNivel;
    if (!prio) return null;
    if (prio === 'CRITICA') {
      return {
        label: `⚡ Prioridad Crítica ${client.prioridadScore ? `(${client.prioridadScore})` : ''}`,
        cls: 'bg-rose-600/30 text-rose-200 border border-rose-400 font-bold animate-pulse',
      };
    } else if (prio === 'ALTA') {
      return {
        label: `⭐ Prioridad Alta ${client.prioridadScore ? `(${client.prioridadScore})` : ''}`,
        cls: 'bg-amber-500/25 text-amber-200 border border-amber-400 font-bold',
      };
    } else if (prio === 'MEDIA') {
      return {
        label: `Prioridad Media`,
        cls: 'bg-blue-500/20 text-blue-300 border border-blue-500/30',
      };
    } else {
      return {
        label: `Prioridad Baja`,
        cls: 'bg-white/5 text-white/50 border border-white/10',
      };
    }
  };

  // Helper para insignias de la División CRM
  const getDivisionBadge = (client: ClientRecord) => {
    const div = resolveClientDivision(client);
    switch (div) {
      case 'CLIENTE_VENDEDOR':
        return {
          label: '🏷️ Cliente Vendedor',
          shortLabel: 'Vendedor',
          cls: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
        };
      case 'COMPRADOR_SIN_PROPIEDAD':
        return {
          label: '🔍 Comprador Sin Propiedad',
          shortLabel: 'Comprador (Buscando)',
          cls: 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35 font-bold',
        };
      case 'COMPRADOR_CON_PROPIEDAD_ENVIADA':
        return {
          label: '📩 Propiedad Enviada',
          shortLabel: 'Propiedad Enviada',
          cls: 'bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 font-bold',
        };
      case 'CLIENTE_BUSCANDO_ALQUILER':
        return {
          label: '🔑 Buscando Alquiler',
          shortLabel: 'Alquiler',
          cls: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30',
        };
      case 'PROPIETARIO_EN_ALQUILER':
        return {
          label: '🏢 Propietario en Alquiler',
          shortLabel: 'Propietario Alquiler',
          cls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
        };
      case 'CORREDOR_COMPARTE_PROPIEDAD':
        return {
          label: '🤝 Corredor: Comparte Propiedad',
          shortLabel: 'Corredor Aliado',
          cls: 'bg-blue-500/15 text-blue-300 border border-blue-500/30',
        };
      case 'CORREDOR_BUSCA_PROPIEDAD':
        return {
          label: '🔎 Corredor: Busca Inmueble',
          shortLabel: 'Corredor Busca',
          cls: 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30',
        };
      default:
        return {
          label: '👥 Cliente',
          shortLabel: 'Cliente',
          cls: 'bg-white/10 text-white/70 border border-white/10',
        };
    }
  };

  // Helper labels & styling
  const getCategoryBadge = (category: ClientCategory, isBroker?: boolean) => {
    switch (category) {
      case 'CLIENTE_COMPRADOR':
        return {
          label: 'Comprador',
          cls: 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30',
        };
      case 'PROPIETARIO_VENDIENDO':
        return {
          label: 'Propietario Venta',
          cls: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
        };
      case 'CLIENTE_BUSCANDO_ALQUILER':
        return {
          label: 'Buscando Alquiler',
          cls: 'bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30',
        };
      case 'PROPIETARIO_ALQUILER':
        return {
          label: 'Propietario Alquiler',
          cls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
        };
      case 'ASESOR_INMOBILIARIO':
        return {
          label: 'Asesor Inmobiliario',
          cls: 'bg-blue-500/15 text-blue-300 border border-blue-500/30',
        };
      default:
        return {
          label: isBroker ? 'Asesor Colega' : 'Cliente General',
          cls: 'bg-white/10 text-white/80 border border-white/20',
        };
    }
  };

  const getBuyerSubclassBadge = (client: ClientRecord) => {
    if (client.categoria !== 'CLIENTE_COMPRADOR') return null;
    const isEncontrada = client.subclasificacionComprador === 'PROPIEDAD_ENCONTRADA' || (!client.subclasificacionComprador && !!client.propertyId);
    
    if (isEncontrada) {
      return {
        label: '🏡 Con Casa Encontrada',
        shortLabel: '🏡 Con Casa',
        cls: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35',
        type: 'PROPIEDAD_ENCONTRADA' as const,
      };
    } else {
      return {
        label: '🔍 Sin Casa Encontrada (Búsqueda Activa)',
        shortLabel: '🔍 Sin Casa / Buscando',
        cls: 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold',
        type: 'SIN_PROPIEDAD' as const,
      };
    }
  };

  const getStatusBadge = (status: ClientRecord['estadoSeguimiento']) => {
    switch (status) {
      case 'ACTIVO':
        return { label: 'Activo', cls: 'text-[#00FF88] bg-[#00FF88]/10 border-[#00FF88]/25' };
      case 'EN_NEGOCIACION':
        return { label: 'En Negociación', cls: 'text-[#D4AF37] bg-[#D4AF37]/10 border-[#D4AF37]/25' };
      case 'VISITA_PROGRAMADA':
        return { label: 'Visita Agendada', cls: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/25' };
      case 'EN_ANALISIS':
        return { label: 'Análisis Técnico', cls: 'text-purple-300 bg-purple-500/10 border-purple-500/25' };
      case 'CERRADO':
        return { label: 'Cerrado', cls: 'text-white/40 bg-white/5 border-white/10' };
      default:
        return { label: status, cls: 'text-white/60 bg-white/5 border-white/10' };
    }
  };

  const generateWhatsAppUrl = (client: ClientRecord) => {
    let msg = `Hola ${client.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${agencyBrandName}.`;
    if (client.categoria === 'CLIENTE_COMPRADOR') {
      const isSinCasa = client.subclasificacionComprador === 'SIN_PROPIEDAD' || (!client.subclasificacionComprador && !client.propertyId);
      if (isSinCasa) {
        msg = `Hola ${client.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${agencyBrandName}. Hemos estado revisando nuevas opciones según su interés (${client.tipoPropiedad} en ${client.zonaDeseada || 'su zona'}). ¿Le gustaría que le comparta las opciones disponibles para coordinar una visita?`;
      } else {
        msg = `Hola ${client.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${agencyBrandName}. Le contacto sobre la propiedad ${client.propertyRef || ''} (${client.propertyTitle || 'en su interés'}). ¿Podemos coordinar una visita al inmueble?`;
      }
    } else if (client.categoria === 'PROPIETARIO_VENDIENDO') {
      msg = `Estimado/a ${client.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${agencyBrandName}. Le contacto para dar seguimiento a la venta de su propiedad (${client.propertyTitle || 'en cartera'}) y coordinar visita o detalles.`;
    } else if (client.categoria === 'CLIENTE_BUSCANDO_ALQUILER') {
      msg = `Hola ${client.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${agencyBrandName}. Tenemos opciones seleccionadas para su búsqueda de alquiler (${client.tipoPropiedad}). ¿Coordinamos una visita?`;
    } else if (client.categoria === 'PROPIETARIO_ALQUILER') {
      msg = `Hola ${client.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${agencyBrandName}. Le contacto respecto a la gestión de alquiler de su inmueble (${client.propertyTitle || client.tipoPropiedad}) para coordinar la visita técnica.`;
    } else if (client.categoria === 'ASESOR_INMOBILIARIO' || client.esAsesorExterno) {
      msg = `Estimado colega ${client.nombre}${client.empresaAsesor ? ` (${client.empresaAsesor})` : ''}, le saluda ${activeAdvisor.name} de ${agencyBrandName}. Le contacto para coordinar la propiedad compartida ${client.propertyRef || ''}.`;
    }
    return buildWhatsAppUrl(client.telefono, msg);
  };

  const hasActiveCustomFilters =
    selectedDivision !== 'TODAS' ||
    selectedZoneFilter !== 'TODAS' ||
    selectedBudgetFilter !== 'TODOS' ||
    selectedPropertyFilter !== 'TODAS' ||
    !!searchTerm.trim();

  const resetAllFilters = () => {
    setSelectedDivision('TODAS');
    setSelectedPropertyFilter('TODAS');
    setSelectedZoneFilter('TODAS');
    setSelectedBudgetFilter('TODOS');
    setSearchTerm('');
  };

  return (
    <section className="space-y-3.5">
      {/* Top Banner & Action Header */}
      <div className="bg-[#0A0A0A] rounded-xl p-4 border border-white/10 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest">
                  Directorio Integral CRM
                </span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono font-bold ${
                  clients.length >= MAX_DIRECTORY_LIMIT
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : clients.length >= 4500
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-white/10 text-white/70'
                }`}>
                  {clients.length.toLocaleString()} / {MAX_DIRECTORY_LIMIT.toLocaleString()} contactos
                </span>
              </div>
              <h3 className="font-serif-luxury text-base font-normal text-white leading-tight">
                Clientes, Propietarios & Asesores Aliados
              </h3>
            </div>
          </div>
          <p className="text-[11px] text-white/50 font-light mt-1">
            Gestión de compradores, propietarios de venta/alquiler y brokers aliados con división segmentada (Capacidad: 5,000 registros).
          </p>
        </div>

        {/* Buttons & View Switcher */}
        <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
          {/* Botón de Métricas e Historial WhatsApp */}
          <button
            type="button"
            onClick={() => setShowMetricsModal(true)}
            className="bg-white/5 hover:bg-white/10 text-white font-semibold px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer border border-white/10"
            title="Ver auditoría, métricas e historial de envíos por WhatsApp"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#00FF88]" />
            <span className="hidden sm:inline">Métricas WhatsApp</span>
            <span className="text-[10px] bg-[#00FF88]/15 text-[#00FF88] px-1.5 py-0.2 rounded-full font-mono font-bold">
              {totalWhatsAppLogsCount}
            </span>
          </button>

          {/* Toggle Cards (Mosaicos) / List */}
          <div className="p-1 bg-[#050505] rounded-lg border border-white/10 flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              title="Vista Mosaicos (Cuadrícula Gráfica con Foto)"
              className={`px-2 py-1 rounded-md transition cursor-pointer flex items-center gap-1 text-[11px] font-semibold ${
                viewMode === 'cards'
                  ? 'bg-[#D4AF37] text-[#050505] shadow-xs'
                  : 'text-white/40 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Mosaicos</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Vista Lista Compacta"
              className={`px-2 py-1 rounded-md transition cursor-pointer flex items-center gap-1 text-[11px] font-semibold ${
                viewMode === 'list'
                  ? 'bg-[#D4AF37] text-[#050505] shadow-xs'
                  : 'text-white/40 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Lista</span>
            </button>
          </div>

          {/* Botón Refrescar Directorio */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isGeneratingDb}
            className="bg-[#C5A880]/20 hover:bg-[#C5A880]/30 text-[#C5A880] active:scale-95 transition font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0 border border-[#C5A880]/30"
            title="Refrescar y actualizar el directorio de clientes"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingDb ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isGeneratingDb ? 'Actualizando...' : 'Refrescar Datos'}</span>
            <span className="sm:hidden">{isGeneratingDb ? '...' : 'Refrescar'}</span>
          </button>

          {/* Botón Vaciar Directorio */}
          {clients.length > 0 && onClearAllClients && (
            <button
              type="button"
              id="crm-btn-vaciar-directorio"
              onClick={() => setShowClearAllConfirm(true)}
              disabled={isDeleting}
              className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 hover:text-rose-200 border border-rose-500/30 active:scale-95 transition font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0 disabled:opacity-50"
              title="Vaciar todo el directorio y dejar en 0 clientes"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden sm:inline">Vaciar Directorio ({clients.length})</span>
              <span className="sm:hidden">Vaciar ({clients.length})</span>
            </button>
          )}

          {onOpenAlertsTab && (
            <button
              type="button"
              onClick={onOpenAlertsTab}
              className="bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/35 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
              title="Ir al gestor de alertas automáticas para clientes"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Alertas ({clients.filter((c) => c.alertConfig?.enabled).length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (clients.length >= MAX_DIRECTORY_LIMIT) {
                setLimitAlertOpen(true);
              } else {
                onOpenNewClient();
              }
            }}
            className="bg-[#D4AF37] hover:bg-[#E5C158] active:scale-95 transition text-[#050505] font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Anexar Cliente</span>
          </button>
        </div>
      </div>

      {/* Toast Feedback de Generación de BD */}
      {feedbackToast && (
        <div className="bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 px-4 py-2.5 rounded-xl text-xs flex items-center justify-between gap-2 shadow-lg animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{feedbackToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackToast(null)}
            className="text-emerald-400 hover:text-white text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Alerta de Capacidad del Directorio (Capacidad 5,000 contactos) */}
      {(clients.length >= 4500 || limitAlertOpen) && (
        <div className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs transition animate-fadeIn ${
          clients.length >= MAX_DIRECTORY_LIMIT
            ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
            : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
        }`}>
          <div className="flex items-center gap-2.5">
            <AlertCircle className={`w-5 h-5 shrink-0 ${clients.length >= MAX_DIRECTORY_LIMIT ? 'text-rose-400' : 'text-amber-400'}`} />
            <div>
              <strong className="font-bold block">
                {clients.length >= MAX_DIRECTORY_LIMIT
                  ? `⚠️ Límite Máximo del Directorio Alcanzado (${MAX_DIRECTORY_LIMIT.toLocaleString()} / ${MAX_DIRECTORY_LIMIT.toLocaleString()} Contactos)`
                  : `⚠️ Aviso de Capacidad del Directorio (${clients.length.toLocaleString()} de ${MAX_DIRECTORY_LIMIT.toLocaleString()} Contactos Utilizados)`}
              </strong>
              <p className="text-[11px] opacity-80 mt-0.5">
                {clients.length >= MAX_DIRECTORY_LIMIT
                  ? `Ha completado el límite máximo de ${MAX_DIRECTORY_LIMIT.toLocaleString()} leads y contactos. Para continuar agregando nuevos contactos, depure o archive registros que ya no estén activos.`
                  : `Restan solo ${(MAX_DIRECTORY_LIMIT - clients.length).toLocaleString()} cupos disponibles para alcanzar la cuota máxima del directorio.`}
              </p>
            </div>
          </div>
          {limitAlertOpen && (
            <button
              type="button"
              onClick={() => setLimitAlertOpen(false)}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition shrink-0 cursor-pointer"
            >
              Entendido
            </button>
          )}
        </div>
      )}

      {/* Search and Filters Section */}
      <div className="bg-[#0A0A0A] rounded-xl p-3.5 border border-white/10 space-y-3.5">
        {/* Search Bar (Nombre, Teléfono, etc.) */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar por nombre, teléfono, zona, tipo o referencia..."
            className="w-full pl-9 pr-8 py-2 bg-[#050505] border border-white/10 rounded-lg text-white text-xs outline-none focus:border-[#D4AF37] placeholder:text-white/30"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2 text-white/40 hover:text-white text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* 
          DIVISIÓN FÁCILMENTE SELECCIONABLE (Requisito Clave):
          Eliminada la barra movible / carrusel horizontal.
          Reemplazada por botones de selección claramente visibles en grid responsive.
        */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              División de Clientes CRM (Selección Directa):
            </span>
            <span className="text-[10px] text-white/40 font-mono">
              {filteredClients.length} filtrados
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {divisionButtons.map((btn) => {
              const isSelected = selectedDivision === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setSelectedDivision(btn.id)}
                  className={`p-2.5 rounded-xl border transition cursor-pointer text-left flex items-center justify-between gap-2 ${
                    isSelected
                      ? btn.activeStyle
                      : 'bg-[#050505] border-white/10 text-white/70 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">{btn.icon}</span>
                    <span className="text-xs font-semibold truncate">{btn.label}</span>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold shrink-0 ${
                      isSelected ? 'bg-black/25 text-inherit' : btn.badgeStyle
                    }`}
                  >
                    {btn.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* AGENDA DE SEGUIMIENTO & PENDIENTES GOOGLE CALENDAR */}
        <div className="p-2.5 bg-[#080808] border border-white/10 rounded-xl flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] flex items-center gap-1.5">
              <CalendarCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
              Agenda de Seguimiento & Tareas:
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setScheduleFilter('TODOS')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                scheduleFilter === 'TODOS'
                  ? 'bg-white/20 text-white border border-white/30'
                  : 'text-white/50 hover:text-white bg-white/5'
              }`}
            >
              Todos ({clients.length})
            </button>

            <button
              type="button"
              onClick={() => setScheduleFilter('HOY')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                scheduleFilter === 'HOY'
                  ? 'bg-amber-500 text-black font-bold'
                  : 'text-amber-300 hover:text-white bg-amber-500/10 border border-amber-500/30'
              }`}
            >
              <span>📅 Pendientes Hoy</span>
              <span className="px-1.5 py-0.2 rounded-full bg-black/30 text-[10px] font-mono">
                {scheduleCounts.hoy}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setScheduleFilter('MANANA')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                scheduleFilter === 'MANANA'
                  ? 'bg-indigo-500 text-white font-bold'
                  : 'text-indigo-300 hover:text-white bg-indigo-500/10 border border-indigo-500/30'
              }`}
            >
              <span>⚠️ Avisos Mañana (24h)</span>
              <span className="px-1.5 py-0.2 rounded-full bg-black/30 text-[10px] font-mono">
                {scheduleCounts.manana}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setScheduleFilter('VENCIDAS')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                scheduleFilter === 'VENCIDAS'
                  ? 'bg-rose-600 text-white font-bold'
                  : 'text-rose-400 hover:text-white bg-rose-500/10 border border-rose-500/30'
              }`}
            >
              <span>🔴 Vencidas</span>
              <span className="px-1.5 py-0.2 rounded-full bg-black/30 text-[10px] font-mono">
                {scheduleCounts.vencidas}
              </span>
            </button>
          </div>
        </div>

        {/* FILTROS AVANZADOS: TIPO, ZONA & PRESUPUESTO */}
        <div className="pt-2 border-t border-white/5 space-y-2">
          {/* Row 1: Tipo de Inmueble */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3 h-3 text-[#D4AF37]" />
              <span className="text-[10px] uppercase tracking-wider text-white/50 font-semibold">
                Tipo de Inmueble:
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {propertyTypeFilters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedPropertyFilter(f.id)}
                  className={`text-[10px] px-2 py-1 rounded-md transition cursor-pointer whitespace-nowrap border ${
                    selectedPropertyFilter === f.id
                      ? 'bg-white/15 text-white border-[#D4AF37] font-semibold'
                      : 'bg-[#050505] text-white/50 border-white/10 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: Filtro por Zona y Filtro por Presupuesto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {/* Zona / Ubicación */}
            <div className="flex items-center gap-2 bg-[#050505] px-2.5 py-1.5 rounded-lg border border-white/10">
              <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span className="text-[10px] uppercase font-bold text-white/40 shrink-0">Zona:</span>
              <select
                value={selectedZoneFilter}
                onChange={(e) => setSelectedZoneFilter(e.target.value)}
                className="w-full bg-transparent text-white text-xs outline-none cursor-pointer"
              >
                <option value="TODAS" className="bg-[#0A0A0A] text-white">Todas las Zonas</option>
                {availableZones.map((zone) => (
                  <option key={zone} value={zone} className="bg-[#0A0A0A] text-white">
                    📍 {zone}
                  </option>
                ))}
              </select>
              {selectedZoneFilter !== 'TODAS' && (
                <button
                  type="button"
                  onClick={() => setSelectedZoneFilter('TODAS')}
                  className="text-white/40 hover:text-white text-[10px] cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Presupuesto */}
            <div className="flex items-center gap-2 bg-[#050505] px-2.5 py-1.5 rounded-lg border border-white/10">
              <DollarSign className="w-3.5 h-3.5 text-[#00FF88] shrink-0" />
              <span className="text-[10px] uppercase font-bold text-white/40 shrink-0">Presupuesto:</span>
              <select
                value={selectedBudgetFilter}
                onChange={(e) => setSelectedBudgetFilter(e.target.value as any)}
                className="w-full bg-transparent text-white text-xs outline-none cursor-pointer"
              >
                <option value="TODOS" className="bg-[#0A0A0A] text-white">Cualquier Presupuesto</option>
                <option value="HASTA_200K" className="bg-[#0A0A0A] text-white">Hasta $200,000 USD</option>
                <option value="200K_400K" className="bg-[#0A0A0A] text-white">$200,000 - $400,000 USD</option>
                <option value="400K_700K" className="bg-[#0A0A0A] text-white">$400,000 - $700,000 USD</option>
                <option value="MAS_700K" className="bg-[#0A0A0A] text-white">Más de $700,000 USD</option>
              </select>
              {selectedBudgetFilter !== 'TODOS' && (
                <button
                  type="button"
                  onClick={() => setSelectedBudgetFilter('TODOS')}
                  className="text-white/40 hover:text-white text-[10px] cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Row 3: Clasificación de Temperatura & Prioridad Automática */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-white/5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] uppercase font-bold text-[#D4AF37] flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-rose-400" />
                <span>Temperatura:</span>
              </span>
              <button
                type="button"
                onClick={() => setSelectedTemperatureFilter('TODAS')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition cursor-pointer ${
                  selectedTemperatureFilter === 'TODAS'
                    ? 'bg-white/20 text-white'
                    : 'bg-white/5 text-white/50 hover:text-white'
                }`}
              >
                Todas
              </button>
              <button
                type="button"
                onClick={() => setSelectedTemperatureFilter('CALIENTE')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition cursor-pointer flex items-center gap-1 ${
                  selectedTemperatureFilter === 'CALIENTE'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25'
                }`}
              >
                <Flame className="w-3 h-3 fill-current" />
                <span>Caliente ({temperatureCounts.calientes})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTemperatureFilter('TIBIO')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition cursor-pointer flex items-center gap-1 ${
                  selectedTemperatureFilter === 'TIBIO'
                    ? 'bg-amber-500 text-black font-bold shadow-sm'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
                }`}
              >
                <Sun className="w-3 h-3 fill-current" />
                <span>Tibio ({temperatureCounts.tibios})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTemperatureFilter('FRIO')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition cursor-pointer flex items-center gap-1 ${
                  selectedTemperatureFilter === 'FRIO'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25'
                }`}
              >
                <Snowflake className="w-3 h-3 fill-current" />
                <span>Frío ({temperatureCounts.frios})</span>
              </button>
            </div>

            {/* Botón Recomendar Prioridad Automáticamente */}
            <button
              type="button"
              onClick={() => setSortByPriority(!sortByPriority)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm ${
                sortByPriority
                  ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white ring-2 ring-rose-400'
                  : 'bg-white/10 hover:bg-white/15 text-[#D4AF37] border border-[#D4AF37]/30'
              }`}
              title="Recomendar automáticamente qué clientes se deben atender primero en base a su temperatura, presupuesto y urgencia"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{sortByPriority ? '✓ Priorizando Clientes Más Calientes' : '⚡ Recomendar Prioridad'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Directory Results Counter & Reset Filter */}
      <div className="flex items-center justify-between text-[11px] text-white/50 px-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span>
            Mostrando <strong className="text-white">{filteredClients.length}</strong> de {clients.length} contactos
          </span>
          {selectedDivision !== 'TODAS' && (
            <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.2 rounded-md font-semibold">
              División: {divisionButtons.find((b) => b.id === selectedDivision)?.label}
            </span>
          )}
          {selectedZoneFilter !== 'TODAS' && (
            <span className="text-[9px] bg-white/10 text-white px-2 py-0.2 rounded-md font-semibold">
              Zona: {selectedZoneFilter}
            </span>
          )}
          {selectedBudgetFilter !== 'TODOS' && (
            <span className="text-[9px] bg-[#00FF88]/10 text-[#00FF88] px-2 py-0.2 rounded-md font-semibold">
              Presupuesto activo
            </span>
          )}
        </div>

        {hasActiveCustomFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-[10px] text-[#D4AF37] hover:underline cursor-pointer flex items-center gap-1 font-semibold"
          >
            <XCircle className="w-3 h-3" />
            <span>Limpiar todos los filtros</span>
          </button>
        )}
      </div>

      {/* Empty State */}
      {filteredClients.length === 0 && (
        <div className="p-8 text-center bg-[#0A0A0A] rounded-xl border border-white/10 space-y-3">
          <Users className="w-10 h-10 text-white/20 mx-auto" />
          <h4 className="text-sm font-semibold text-white">
            {clients.length === 0
              ? 'Directorio de Clientes Vacío (0 contactos)'
              : 'No se encontraron clientes con los filtros aplicados'}
          </h4>
          <p className="text-xs text-white/50 max-w-md mx-auto leading-relaxed">
            {clients.length === 0
              ? 'El directorio se encuentra en 0. Puede anexar clientes manualmente o cargar 10 clientes de ejemplo para realizar pruebas de seguimiento y matching.'
              : 'Prueba ajustando la división CRM, el tipo de inmueble, la zona o el presupuesto.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={onOpenNewClient}
              className="bg-[#D4AF37] hover:bg-[#E5C158] text-[#050505] font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Anexar Cliente Manualmente</span>
            </button>
            {clients.length === 0 && onGenerateDemoDatabase && (
              <button
                type="button"
                onClick={async () => {
                  setIsGeneratingDb(true);
                  try {
                    await onGenerateDemoDatabase();
                    setFeedbackToast('Base de datos de 10 clientes de ejemplo cargada.');
                    setTimeout(() => setFeedbackToast(null), 3000);
                  } finally {
                    setIsGeneratingDb(false);
                  }
                }}
                disabled={isGeneratingDb}
                className="bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 font-medium text-xs px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{isGeneratingDb ? 'Cargando...' : 'Cargar 10 Clientes de Ejemplo'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isGeneratingDb}
              className="bg-[#C5A880]/20 hover:bg-[#C5A880]/30 text-[#C5A880] font-bold text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition border border-[#C5A880]/30"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingDb ? 'animate-spin' : ''}`} />
              <span>{isGeneratingDb ? 'Actualizando...' : 'Refrescar Datos'}</span>
            </button>
            {hasActiveCustomFilters && clients.length > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="bg-white/10 hover:bg-white/20 text-white text-xs px-3.5 py-2 rounded-xl transition cursor-pointer"
              >
                Restablecer Filtros
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODE 1: VISUAL CARDS IN MOSAIC GRID (MOSAICOS) */}
      {viewMode === 'cards' && filteredClients.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredClients.map((client, idx) => {
            const divisionBadge = getDivisionBadge(client);
            const buyerBadge = getBuyerSubclassBadge(client);
            const statusBadge = getStatusBadge(client.estadoSeguimiento);
            const cleanPhone = String(client.telefono || '').replace(/[^0-9]/g, '');
            const isBuyer = client.categoria === 'CLIENTE_COMPRADOR';
            const linkedPortfolio = getMergedClientProperties(client, propertiesList);
            const isSinCasa = isBuyer && linkedPortfolio.filter((p) => p.tipoRelacion !== 'DESCARTADA').length === 0 && (client.subclasificacionComprador === 'SIN_PROPIEDAD' || (!client.subclasificacionComprador && !client.propertyId));
            const hasTechnicalReqs = Boolean(client.zonaDeseada || client.habitacionesReq || client.banosReq || client.tipoPropiedad || client.presupuesto);

            return (
              <div
                key={client.id ? `mosaic-${client.id}` : `mosaic-${idx}`}
                className={`bg-[#0A0A0A] rounded-2xl border overflow-hidden shadow-[0_6px_24px_rgba(0,0,0,0.6)] transition group ${
                  isSinCasa ? 'border-amber-500/30 hover:border-amber-500/50' : 'border-white/10 hover:border-white/20'
                }`}
              >
                {/* Propiedad Enlazada Hero Image Section */}
                <div className="relative h-36 w-full bg-neutral-900">
                  <img
                    src={
                      client.propertyImage ||
                      (isSinCasa
                        ? 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80'
                        : 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80')
                    }
                    alt={client.propertyTitle || 'Propiedad'}
                    className={`w-full h-full object-cover group-hover:scale-102 transition duration-500 ${
                      isSinCasa ? 'filter grayscale-[30%]' : ''
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/50 to-black/30"></div>

                  {/* Badges Top */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md tracking-wider backdrop-blur-xs ${divisionBadge.cls}`}>
                        {divisionBadge.label}
                      </span>
                      {buyerBadge && (
                        <span className={`text-[9px] font-semibold px-2 py-0.5 rounded-md backdrop-blur-xs ${buyerBadge.cls}`}>
                          {buyerBadge.shortLabel}
                        </span>
                      )}
                      {getTemperatureBadge(client) && (
                        <span className={`text-[9px] px-2 py-0.5 rounded-md backdrop-blur-xs ${getTemperatureBadge(client)!.cls}`}>
                          {getTemperatureBadge(client)!.label}
                        </span>
                      )}
                      {getPriorityBadge(client) && (
                        <span className={`text-[9px] px-2 py-0.5 rounded-md backdrop-blur-xs ${getPriorityBadge(client)!.cls}`}>
                          {getPriorityBadge(client)!.label}
                        </span>
                      )}
                    </div>

                    <span className={`text-[9px] font-semibold px-2 py-0.5 rounded-md border backdrop-blur-xs ${statusBadge.cls}`}>
                      {statusBadge.label}
                    </span>
                  </div>

                  {/* Property Info Bottom on Image */}
                  <div className="absolute bottom-2 left-3 right-3 text-white">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {client.propertyRef && (
                        <span className="text-[9px] bg-[#D4AF37] text-[#050505] font-bold px-1.5 py-0.2 rounded font-mono shadow-xs">
                          {client.propertyRef}
                        </span>
                      )}
                      <span className="text-[10px] text-white/80 font-medium truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#D4AF37]" />
                        {client.zonaDeseada || client.propertyLocation || 'Costa Rica'}
                      </span>
                      <span className="text-[9px] bg-black/60 text-white/70 px-1.5 py-0.2 rounded border border-white/10 ml-auto font-mono">
                        {client.tipoPropiedad}
                      </span>
                    </div>

                    <h4 className="font-serif-luxury text-sm font-normal text-white leading-tight truncate mt-0.5">
                      {isSinCasa ? (
                        <span className="text-amber-300 flex items-center gap-1 font-sans text-xs">
                          <span>🔍 Búsqueda Activa:</span>{' '}
                          <span className="text-white/80 font-serif-luxury text-sm">
                            {client.tipoPropiedad} en {client.zonaDeseada || 'Zona de Interés'}
                          </span>
                        </span>
                      ) : (
                        client.propertyTitle || 'Propiedad en cartera'
                      )}
                    </h4>
                  </div>
                </div>

                {/* Client Info Body */}
                <div className="p-3.5 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-white/5 border border-white/15 flex items-center justify-center text-[#D4AF37] font-bold text-xs shrink-0">
                          {(String(client.nombre || '?').trim().charAt(0) || '?').toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                            <span>{client.nombre || 'Contacto sin nombre'}</span>
                            {isSinCasa && (
                              <span className="text-[8px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.2 rounded font-mono">
                                Sin Casa
                              </span>
                            )}
                          </h4>
                          {client.empresaAsesor && (
                            <span className="text-[10px] text-blue-300 font-medium block truncate">
                              🏢 {client.empresaAsesor} {client.comisionCompartidaPct ? `(${client.comisionCompartidaPct}% Comisión)` : ''}
                            </span>
                          )}
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            {client.rolContacto === 'COMPRADOR' && (
                              <span className="text-[9px] bg-blue-500/15 text-blue-300 border border-blue-500/30 px-1.5 py-0.2 rounded font-medium">
                                Comprador
                              </span>
                            )}
                            {client.rolContacto === 'PROPIETARIO' && (
                              <span className="text-[9px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-medium">
                                Propietario
                              </span>
                            )}
                            {client.rolContacto === 'CAPTACION_SIN_PROPIEDAD' && (
                              <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.2 rounded font-medium">
                                Captación Sin Propiedad Aún
                              </span>
                            )}
                            {client.rolContacto === 'ASESOR_COMISION' && (
                              <span className="text-[9px] bg-purple-500/15 text-purple-300 border border-purple-500/30 px-1.5 py-0.2 rounded font-medium">
                                Asesor Colaborador ({client.comisionCompartidaPct || 50}%/50%)
                              </span>
                            )}
                            {linkedPortfolio.length > 0 && (
                              <span className="text-[9px] bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 px-1.5 py-0.2 rounded font-mono font-bold flex items-center gap-1">
                                <Handshake className="w-2.5 h-2.5" />
                                <span>
                                  {linkedPortfolio.length} {linkedPortfolio.length === 1 ? 'Propiedad Vinculada' : 'Propiedades Vinculadas'}
                                </span>
                              </span>
                            )}
                            {client.canalOrigen && client.canalOrigen !== 'DIRECTO' && (
                              <span className="text-[9px] bg-white/5 text-white/60 border border-white/10 px-1.5 py-0.2 rounded">
                                {client.canalOrigen === 'WHATSAPP'
                                  ? '💬 WhatsApp'
                                  : client.canalOrigen === 'MESSENGER_MARKETPLACE'
                                  ? '🌐 Messenger'
                                  : client.canalOrigen}
                              </span>
                            )}
                            {client.whatsappExtraction && (
                              <span className="text-[9px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-mono flex items-center gap-1">
                                <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                                <span>IA: {client.whatsappExtraction.intencionLabel || client.whatsappExtraction.intencion}</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-white/40 font-mono block mt-0.5">
                            Asesor responsable: {client.asesorResponsable}
                          </span>

                          {/* Banner de Recomendación Automática de Prioridad */}
                          {client.prioridadRecomendacion && (
                            <div className="mt-1.5 p-2 bg-gradient-to-r from-rose-950/40 to-black/60 rounded-lg border border-rose-500/25 flex items-start gap-1.5 text-[10px]">
                              <span className="text-rose-400 font-bold shrink-0">⚡ Prioridad IA:</span>
                              <span className="text-white/80 leading-tight">{client.prioridadRecomendacion}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Presupuesto / Precio Bi-Moneda */}
                    {client.presupuesto && (
                      <div className="text-right shrink-0">
                        <span className="text-[9px] uppercase tracking-wider text-white/40 block">
                          {client.categoria === 'CLIENTE_BUSCANDO_ALQUILER' || client.categoria === 'PROPIETARIO_ALQUILER'
                            ? 'Renta Est.'
                            : 'Presupuesto'}
                        </span>
                        {client.moneda === 'CRC' ? (
                          <>
                            <span className="font-serif-luxury text-sm font-semibold text-[#00FF88] block">
                              ₡{Number(client.presupuesto).toLocaleString()}{' '}
                              <span className="text-[9px] font-sans text-emerald-400">CRC</span>
                            </span>
                            <span className="text-[10px] text-white/50 font-mono block">
                              ≈ ${Math.round(Number(client.presupuesto) / 515).toLocaleString()} USD
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="font-serif-luxury text-sm font-semibold text-[#00FF88] block">
                              ${Number(client.presupuesto).toLocaleString()}{' '}
                              <span className="text-[9px] font-sans text-white/40">USD</span>
                            </span>
                            <span className="text-[10px] text-white/50 font-mono block">
                              ≈ ₡{Math.round(Number(client.presupuesto) * 515).toLocaleString()} CRC
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* REQUERIMIENTOS TÉCNICOS DETALLADOS (Habitaciones, Baños, Zona, Uso de Suelo, Área) */}
                  {(client.zonaDeseada || client.habitacionesReq || client.banosReq || client.usoSueloReq || client.areaTerrenoMinM2) && (
                    <div className="bg-[#050505] p-2.5 rounded-xl border border-white/5 space-y-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-1">
                        <SlidersHorizontal className="w-3 h-3" />
                        Requerimientos de Búsqueda & Especificaciones:
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                        {client.zonaDeseada && (
                          <div className="bg-white/5 p-1.5 rounded-lg border border-white/5">
                            <span className="text-white/40 block text-[8px] uppercase">Zona Deseada</span>
                            <span className="text-white font-medium truncate block">
                              📍 {client.zonaDeseada}
                            </span>
                          </div>
                        )}
                        {(client.habitacionesReq || client.banosReq) && (
                          <div className="bg-white/5 p-1.5 rounded-lg border border-white/5">
                            <span className="text-white/40 block text-[8px] uppercase">Distribución</span>
                            <span className="text-white font-medium block">
                              🛏️ {client.habitacionesReq || '-'} hab · 🚿 {client.banosReq || '-'} bñ
                            </span>
                          </div>
                        )}
                        {client.usoSueloReq && (
                          <div className="bg-white/5 p-1.5 rounded-lg border border-white/5">
                            <span className="text-white/40 block text-[8px] uppercase">Uso de Suelo</span>
                            <span className="text-white font-medium truncate block">
                              📜 {client.usoSueloReq}
                            </span>
                          </div>
                        )}
                        {client.areaTerrenoMinM2 && (
                          <div className="bg-white/5 p-1.5 rounded-lg border border-white/5">
                            <span className="text-white/40 block text-[8px] uppercase">Área Terreno Mín</span>
                            <span className="text-white font-medium block">
                              📐 {client.areaTerrenoMinM2} m²
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Banner de acción rápida si no tiene casa encontrada */}
                  {isSinCasa && (
                    <div className="bg-amber-500/10 border border-amber-500/25 p-2 rounded-xl flex items-center justify-between gap-2">
                      <div className="text-[10px] text-amber-300/90 leading-tight">
                        <strong>¿Encontraste una propiedad para este comprador?</strong>
                        <span className="block text-white/60 text-[9px]">
                          Enlaza una propiedad del catálogo para marcarlo como encontrado.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditClient(client)}
                        className="bg-amber-500 hover:bg-amber-400 text-black font-bold text-[10px] px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 shadow-xs"
                      >
                        + Vincular Casa
                      </button>
                    </div>
                  )}

                  {/* PORTAFOLIO MULTI-PROPIEDAD: VISTAS, RECHAZADAS, ELEGIDA Y SECUENCIA DE ASESORES */}
                  <div className="bg-[#050505] p-2.5 rounded-xl border border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-1">
                        <Home className="w-3 h-3 text-[#D4AF37]" />
                        {client.rolContacto === 'ASESOR_COMISION' || client.categoria === 'ASESOR_INMOBILIARIO'
                          ? `Propiedades Compartidas & Secuencia (${linkedPortfolio.length})`
                          : `Historial de Propiedades Evaluadas (${linkedPortfolio.length})`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditClient(client)}
                        className="text-[9px] font-bold px-2 py-0.5 rounded bg-[#D4AF37]/15 hover:bg-[#D4AF37]/30 text-[#D4AF37] border border-[#D4AF37]/30 transition cursor-pointer"
                      >
                        + Anexar / Gestionar
                      </button>
                    </div>

                    {linkedPortfolio.length === 0 ? (
                      <p className="text-[10px] text-white/40 italic">
                        Sin propiedades vinculadas aún. Haz clic en "+ Anexar / Gestionar" para asociar varios inmuebles.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                        {linkedPortfolio.map((item) => {
                          const isRejected = item.tipoRelacion === 'DESCARTADA';
                          const isChosen =
                            item.tipoRelacion === 'PROPIEDAD_ADECUADA' ||
                            item.tipoRelacion === 'CIERRE_GANADO' ||
                            item.esPropiedadPrincipal;
                          return (
                            <div
                              key={item.propertyId}
                              className={`p-1.5 rounded-lg border text-[10px] flex flex-col gap-1 ${
                                isRejected
                                  ? 'bg-rose-950/20 border-rose-500/30 text-white/60'
                                  : isChosen
                                  ? 'bg-emerald-950/20 border-emerald-500/35 text-white'
                                  : 'bg-white/[0.03] border-white/10 text-white/90'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-mono font-bold text-[9px] px-1 py-0.2 rounded bg-[#D4AF37]/20 text-[#D4AF37] shrink-0">
                                    {item.propertyRef}
                                  </span>
                                  <span className={`font-medium truncate ${isRejected ? 'line-through text-white/45' : ''}`}>
                                    {item.propertyTitle}
                                  </span>
                                </div>
                                <span
                                  className={`text-[8px] px-1.5 py-0.2 rounded font-bold shrink-0 ${
                                    isRejected
                                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                      : isChosen
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                      : item.tipoRelacion === 'EN_OFERTA'
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                      : item.tipoRelacion === 'COLEGA_NOS_COMPARTIO'
                                      ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                      : item.tipoRelacion === 'NEGOCIO_EN_SECUENCIA'
                                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                      : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                  }`}
                                >
                                  {isRejected
                                    ? '❌ Rechazada'
                                    : isChosen
                                    ? '⭐ Adecuada'
                                    : item.tipoRelacion === 'EN_OFERTA'
                                    ? '💰 En Oferta'
                                    : item.tipoRelacion === 'COLEGA_NOS_COMPARTIO'
                                    ? '📥 Nos Pasó'
                                    : item.tipoRelacion === 'NEGOCIO_EN_SECUENCIA'
                                    ? '🔗 Secuencia'
                                    : item.tipoRelacion === 'COLEGAJE_COMISION_COMPARTIDA'
                                    ? '📤 Colegaje'
                                    : '📅 Visitada'}
                                </span>
                              </div>

                              {(item.motivoRechazo || item.notasEnvio) && (
                                <span className={`text-[9px] truncate block ${isRejected ? 'text-rose-300/90' : 'text-white/50'}`}>
                                  {isRejected ? `🚫 Motivo: ${item.motivoRechazo || item.notasEnvio}` : `💬 ${item.notasEnvio}`}
                                </span>
                              )}

                              {(item.clienteEnSecuenciaNombre || (item.asesoresEnSecuencia && item.asesoresEnSecuencia.length > 0)) && (
                                <div className="flex items-center gap-1 flex-wrap">
                                  {item.clienteEnSecuenciaNombre && (
                                    <span className="text-[8px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300">
                                      👤 {item.clienteEnSecuenciaNombre}
                                    </span>
                                  )}
                                  {(item.asesoresEnSecuencia || []).map((b) => (
                                    <span key={b.id} className="text-[8px] px-1.5 py-0.2 rounded bg-blue-500/15 text-blue-300">
                                      🤝 {b.nombre}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Notas u Observaciones adicionales */}
                  {client.notas && (
                    <div className="bg-[#050505] p-2 rounded-lg border border-white/5 text-[11px] text-white/70 font-light leading-relaxed">
                      <span className="text-[9px] text-[#D4AF37] font-semibold uppercase tracking-wider block mb-0.5">
                        Observaciones & Notas:
                      </span>
                      {client.notas}
                    </div>
                  )}

                  {/* Actions & WhatsApp Direct & Mesa Bancaria & Compartir */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/5">
                    {/* Matching Inverso de Propiedades para este Cliente */}
                    <button
                      type="button"
                      onClick={() => setInverseMatchClient(client)}
                      title="Submódulo Inverso: Ver propiedades que hacen match con los requerimientos de este cliente"
                      className="py-2 px-2.5 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/30 font-semibold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Matching Propiedades</span>
                    </button>

                    {/* WhatsApp Action Button */}
                    <a
                      href={generateWhatsAppUrl(client)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2 px-2.5 rounded-xl bg-[#00FF88]/15 hover:bg-[#00FF88]/25 text-[#00FF88] border border-[#00FF88]/30 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer min-w-[120px]"
                    >
                      <MessageSquare className="w-3.5 h-3.5 fill-current" />
                      <span>WhatsApp Directo</span>
                    </a>

                    {/* Compartir Requerimiento a Colegas (WhatsApp) */}
                    {hasTechnicalReqs && (
                      <button
                        type="button"
                        onClick={() => setRequirementClient(client)}
                        title="Compartir requerimiento de búsqueda con corredores aliados"
                        className="py-2 px-2.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 font-semibold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Compartir Req.</span>
                      </button>
                    )}

                    {/* Mesa Bancaria & Documentos */}
                    {onOpenMesaBancaria && (
                      <button
                        type="button"
                        onClick={() => onOpenMesaBancaria(client)}
                        title="Mesa Bancaria: Cédula, CPA, Orden Patronal y Asesores de Bancos"
                        className="py-2 px-2.5 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/30 font-semibold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Building className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Mesa Bancaria</span>
                      </button>
                    )}

                    {/* Seguimiento, Notas, Actividades & Colegaje */}
                    <button
                      type="button"
                      onClick={() => setFollowUpClient(client)}
                      title="Bitácora, Actividades, Próximos Pasos IA y Propiedades Compartidas"
                      className="py-2 px-2.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <ListTodo className="w-3.5 h-3.5 text-purple-300" />
                      <span className="hidden sm:inline">Seguimiento</span>
                      {(client.actividades || []).filter((a) => a.estado === 'PENDIENTE').length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-purple-500 text-white font-bold text-[9px] font-mono">
                          {(client.actividades || []).filter((a) => a.estado === 'PENDIENTE').length}
                        </span>
                      )}
                    </button>

                    {/* Conversaciones WhatsApp/Messenger */}
                    {onOpenConversations && (
                      <button
                        type="button"
                        onClick={() => onOpenConversations(client)}
                        title="Historial de mensajes e interacción"
                        className="py-2 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-semibold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">
                          Chats {(client.historialConversaciones?.length || 0) > 0 ? `(${client.historialConversaciones?.length})` : ''}
                        </span>
                      </button>
                    )}

                    {/* Agendar Visita / Google Meet */}
                    {onScheduleForClient && (
                      <button
                        type="button"
                        onClick={() => onScheduleForClient(client)}
                        title="Agendar visita o reunión Google Meet"
                        className="py-2 px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-semibold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Agendar</span>
                      </button>
                    )}

                    {/* Phone Call */}
                    <a
                      href={`tel:${cleanPhone}`}
                      title={`Llamar a ${client.nombre}`}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 transition cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                    </a>

                    {/* Alertas Automáticas Toggle / Edit */}
                    <button
                      type="button"
                      onClick={() => onEditClient(client)}
                      title={
                        client.alertConfig?.enabled
                          ? `Alertas automáticas ACTIVAS (${client.alertConfig.totalAlertsSent || 0} envíos registrados)`
                          : 'Configurar alertas automáticas por email/notificación'
                      }
                      className={`p-2 rounded-xl border transition cursor-pointer flex items-center gap-1 ${
                        client.alertConfig?.enabled
                          ? 'bg-[#D4AF37]/20 border-[#D4AF37]/60 text-[#D4AF37] hover:bg-[#D4AF37]/30 shadow-[0_0_8px_rgba(212,175,55,0.2)]'
                          : 'bg-white/5 border-white/10 text-white/40 hover:text-white/80'
                      }`}
                    >
                      <Bell className="w-3.5 h-3.5" />
                      {client.alertConfig?.enabled && (
                        <span className="text-[9px] font-bold font-mono text-[#D4AF37]">
                          {client.alertConfig.totalAlertsSent || 0}
                        </span>
                      )}
                    </button>

                    {/* Edit Client */}
                    <button
                      type="button"
                      onClick={() => onEditClient(client)}
                      title="Editar datos de cliente"
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10 transition cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete / Release Client */}
                    <button
                      type="button"
                      onClick={() => setClientToDelete(client)}
                      title="Liberar cliente para liberar espacio en el directorio"
                      className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODE 2: COMPACT LIST VIEW */}
      {viewMode === 'list' && filteredClients.length > 0 && (
        <div className="bg-[#0A0A0A] rounded-2xl border border-white/10 divide-y divide-white/5 overflow-hidden shadow-sm">
          {filteredClients.map((client, idx) => {
            const catBadge = getCategoryBadge(client.categoria, client.esAsesorExterno);
            const divisionBadge = getDivisionBadge(client);
            const buyerBadge = getBuyerSubclassBadge(client);
            const statusBadge = getStatusBadge(client.estadoSeguimiento);
            const cleanPhone = String(client.telefono || '').replace(/[^0-9]/g, '');
            const isBuyer = client.categoria === 'CLIENTE_COMPRADOR';
            const isSinCasa = isBuyer && (client.subclasificacionComprador === 'SIN_PROPIEDAD' || (!client.subclasificacionComprador && !client.propertyId));

            return (
              <div
                key={client.id ? `list-${client.id}` : `list-${idx}`}
                className={`p-3 hover:bg-white/[0.02] transition flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs ${
                  isSinCasa ? 'bg-amber-500/[0.02]' : ''
                }`}
              >
                {/* Left: Thumbnail & Client Data */}
                <div className="flex items-center gap-3 min-w-0">
                  {/* Property thumbnail */}
                  <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-neutral-800 border border-white/10 relative">
                    <img
                      src={
                        client.propertyImage ||
                        (isSinCasa
                          ? 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80'
                          : 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=400&q=80')
                      }
                      alt={client.propertyTitle || 'Propiedad'}
                      className="w-full h-full object-cover"
                    />
                    {client.propertyRef && (
                      <span className="absolute bottom-0 inset-x-0 bg-black/80 text-[#D4AF37] text-[8px] text-center font-bold font-mono py-0.2">
                        {client.propertyRef}
                      </span>
                    )}
                  </div>

                  {/* Client Info */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${divisionBadge.cls}`}>
                        {divisionBadge.shortLabel}
                      </span>
                      {buyerBadge && (
                        <span className={`text-[8px] font-bold px-1.5 py-0.2 rounded border ${buyerBadge.cls}`}>
                          {buyerBadge.shortLabel}
                        </span>
                      )}
                      <span className={`text-[8px] font-medium px-1.5 py-0.2 rounded border ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                      <span className="text-[9px] text-white/40 font-mono">
                        [{client.tipoPropiedad}]
                      </span>
                    </div>

                    <h4 className="text-xs font-semibold text-white truncate mt-0.5 flex items-center gap-1.5">
                      <span>{client.nombre}</span>
                      {client.zonaDeseada && (
                        <span className="text-[9px] text-amber-300 font-normal">
                          · 📍 {client.zonaDeseada}
                        </span>
                      )}
                    </h4>

                    {/* Especificaciones compactas */}
                    <div className="flex items-center gap-2 text-[10px] text-white/50 truncate">
                      <span>{client.telefono}</span>
                      {(client.habitacionesReq || client.banosReq) && (
                        <>
                          <span>•</span>
                          <span className="text-white/70">
                            🛏️ {client.habitacionesReq || '-'} hab · 🚿 {client.banosReq || '-'} bñ
                          </span>
                        </>
                      )}
                      {client.usoSueloReq && (
                        <>
                          <span>•</span>
                          <span className="text-white/60 truncate">📜 {client.usoSueloReq}</span>
                        </>
                      )}
                      {client.propertyTitle && (
                        <>
                          <span>•</span>
                          <span className="text-white/70 truncate">{client.propertyTitle}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Presupuesto & Quick Actions */}
                <div className="flex items-center justify-between md:justify-end gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-white/5 flex-wrap">
                  {client.presupuesto && (
                    <div className="text-left md:text-right mr-1">
                      <span className="text-[8px] uppercase tracking-wider text-white/40 block">
                        Presupuesto
                      </span>
                      {client.moneda === 'CRC' ? (
                        <span className="font-serif-luxury text-xs font-semibold text-[#00FF88] block">
                          ₡{Number(client.presupuesto).toLocaleString()}{' '}
                          <span className="text-[9px] font-mono text-white/50">
                            (≈ ${Math.round(Number(client.presupuesto) / 515).toLocaleString()} USD)
                          </span>
                        </span>
                      ) : (
                        <span className="font-serif-luxury text-xs font-semibold text-[#00FF88] block">
                          ${Number(client.presupuesto).toLocaleString()}{' '}
                          <span className="text-[9px] font-mono text-white/50">
                            (≈ ₡{Math.round(Number(client.presupuesto) * 515).toLocaleString()})
                          </span>
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setInverseMatchClient(client)}
                      title="Matching Inverso: Ver propiedades recomendadas para este cliente"
                      className="px-2 py-1 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/30 font-semibold text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                      <span>Matching</span>
                    </button>

                    <a
                      href={generateWhatsAppUrl(client)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 rounded-lg bg-[#00FF88]/15 hover:bg-[#00FF88]/25 text-[#00FF88] border border-[#00FF88]/30 font-semibold text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3 fill-current" />
                      <span>WA</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setRequirementClient(client)}
                      title="Compartir requerimiento con colega"
                      className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/20 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                    </button>

                    {onOpenMesaBancaria && (
                      <button
                        type="button"
                        onClick={() => onOpenMesaBancaria(client)}
                        title="Mesa Bancaria & Documentos"
                        className="p-1.5 rounded-lg bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/20 cursor-pointer"
                      >
                        <Building className="w-3 h-3" />
                      </button>
                    )}

                    {/* Botón Seguimiento & Notas */}
                    <button
                      type="button"
                      onClick={() => setFollowUpClient(client)}
                      title="Seguimiento, Notas, Actividades & Colegaje"
                      className="px-2 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 font-semibold text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      <ListTodo className="w-3 h-3 text-purple-300" />
                      <span>Seguimiento</span>
                      {(client.actividades || []).filter((a) => a.estado === 'PENDIENTE').length > 0 && (
                        <span className="px-1 py-0.2 rounded-full bg-purple-500 text-white font-bold text-[8px] font-mono">
                          {(client.actividades || []).filter((a) => a.estado === 'PENDIENTE').length}
                        </span>
                      )}
                    </button>

                    {/* Alertas Automáticas button */}
                    <button
                      type="button"
                      onClick={() => onEditClient(client)}
                      title={
                        client.alertConfig?.enabled
                          ? `Alertas automáticas ACTIVAS (${client.alertConfig.totalAlertsSent || 0} envíos)`
                          : 'Configurar alertas automáticas'
                      }
                      className={`p-1.5 rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                        client.alertConfig?.enabled
                          ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#D4AF37]'
                          : 'bg-white/5 border-white/10 text-white/40 hover:text-white'
                      }`}
                    >
                      <Bell className="w-3 h-3" />
                      {client.alertConfig?.enabled && (
                        <span className="text-[8px] font-bold font-mono">
                          {client.alertConfig.totalAlertsSent || 0}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditClient(client)}
                      title="Editar cliente"
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setClientToDelete(client)}
                      title="Liberar cliente para liberar espacio en el directorio"
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Compartir Requerimiento con Colegas */}
      {requirementClient && (
        <SendRequirementModal
          isOpen={!!requirementClient}
          client={requirementClient}
          advisorsInCrm={advisorsInCrm}
          onClose={() => setRequirementClient(null)}
          onRecordDispatch={(client, log) => {
            onRecordWhatsAppDispatch?.(client, log);
          }}
        />
      )}

      {/* Modal: Auditoría y Métricas WhatsApp */}
      {showMetricsModal && (
        <WhatsAppMetricsModal
          isOpen={showMetricsModal}
          clients={clients}
          onClose={() => setShowMetricsModal(false)}
        />
      )}

      {/* MODAL IN-APP: Confirmación para Liberar / Eliminar un Cliente Individual */}
      {clientToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="bg-[#0A0A0A] border border-white/15 rounded-2xl max-w-md w-full p-6 shadow-2xl shadow-rose-950/20 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0 text-rose-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-white">¿Liberar cliente del directorio?</h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Esta acción eliminará permanentemente al cliente y liberará cupo en el directorio (cuota de hasta {MAX_DIRECTORY_LIMIT.toLocaleString()} clientes). Se limpiarán en cascada sus citas, alertas y registros vinculados.
                </p>
              </div>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 space-y-1">
              <p className="text-sm font-semibold text-white truncate">{clientToDelete.nombre}</p>
              <div className="flex items-center gap-3 text-xs text-white/50">
                <span>{clientToDelete.telefono}</span>
                {clientToDelete.email && <span>• {clientToDelete.email}</span>}
              </div>
              <p className="text-[11px] text-[#D4AF37] font-medium pt-1">
                {getDivisionBadge(clientToDelete).label}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setClientToDelete(null)}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                id="crm-btn-confirm-delete-client"
                disabled={isDeleting}
                onClick={handleConfirmDeleteSingle}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-lg shadow-rose-900/40 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Liberando...' : 'Sí, Liberar Cliente (Borrado en Cascada)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL IN-APP: Confirmación para Vaciar TODO el Directorio */}
      {showClearAllConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="bg-[#0A0A0A] border border-rose-500/30 rounded-2xl max-w-md w-full p-6 shadow-2xl shadow-rose-950/30 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center shrink-0 text-rose-400">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-white">¿Vaciar directorio completo?</h3>
                <p className="text-xs text-rose-300/80 mt-0.5">
                  Acción para reiniciar la base de datos de clientes y liberar todos los cupos disponibles.
                </p>
              </div>
            </div>

            <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3.5 space-y-2 text-xs text-white/70">
              <p>
                Se borrarán los <strong className="text-white font-bold">{clients.length} contactos</strong> registrados actualmente en el directorio.
              </p>
              <p className="text-[11px] text-white/50">
                El directorio quedará en <strong className="text-[#00FF88]">0 clientes</strong> con los {MAX_DIRECTORY_LIMIT.toLocaleString()} cupos totalmente disponibles. Se limpiarán en cascada citas y registros vinculados para evitar datos residuales o de ejemplo.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowClearAllConfirm(false)}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                id="crm-btn-confirm-clear-all"
                disabled={isDeleting}
                onClick={handleConfirmClearAll}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-lg shadow-rose-900/40 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Vaciando directorio...' : `Sí, Vaciar Todo (${clients.length})`}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* SUBMÓDULO INVERSO DE MATCHING: RECOMENDACIÓN DE PROPIEDADES POR CLIENTE */}
      {inverseMatchClient && (
        <ClientInverseMatchingModal
          isOpen={!!inverseMatchClient}
          client={inverseMatchClient}
          propertiesList={propertiesList}
          onClose={() => setInverseMatchClient(null)}
          onSelectPropertyDetail={onSelectPropertyDetail}
          onRecordWhatsAppDispatch={onRecordWhatsAppDispatch}
          onLinkProperty={async (cli, prop) => {
            const updatedClient: ClientRecord = {
              ...cli,
              propertyId: prop.id,
              propertyRef: prop.ref,
              propertyTitle: prop.title,
              propertyPrice: prop.priceUsd,
              propertyImage: prop.imageUrl,
              propertyLocation: prop.location,
              subclasificacionComprador: 'PROPIEDAD_ENCONTRADA',
            };
            if (onSaveClientRecord) {
              await onSaveClientRecord(updatedClient);
            } else {
              await updateClientRecord(cli.id, updatedClient);
            }
            setInverseMatchClient((prev) =>
              prev
                ? {
                    ...prev,
                    propertyId: prop.id,
                    propertyRef: prop.ref,
                    propertyTitle: prop.title,
                    subclasificacionComprador: 'PROPIEDAD_ENCONTRADA',
                  }
                : null
            );
            setFeedbackToast(`✓ Propiedad "${prop.ref}" vinculada con éxito al cliente.`);
            setTimeout(() => setFeedbackToast(null), 3500);
          }}
        />
      )}

      {/* MODAL RÁPIDO: SEGUIMIENTO, BITÁCORA, ACTIVIDADES, PRÓXIMOS PASOS IA & COLEGAJE */}
      {followUpClient && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="bg-[#0a0a0a] border border-white/10 rounded-2xl w-full max-w-4xl h-[92vh] max-h-[840px] flex flex-col shadow-2xl overflow-hidden relative">
            <button
              type="button"
              onClick={() => setFollowUpClient(null)}
              className="absolute top-3.5 right-3.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition z-20 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              ✕ Cerrar
            </button>
            <ClientFollowUpManager
              client={followUpClient}
              propertiesList={propertiesList}
              onUpdateClient={async (id, fields) => {
                const updated = { ...followUpClient, ...fields };
                setFollowUpClient(updated);
                if (onSaveClientRecord) {
                  await onSaveClientRecord(updated);
                } else {
                  await updateClientRecord(id, fields);
                }
              }}
              currentAdvisorName={activeAdvisor.name}
              onCloseModal={() => setFollowUpClient(null)}
              isModalView={true}
            />
          </div>
        </div>
      )}
    </section>
  );
};
