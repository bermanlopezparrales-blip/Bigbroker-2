import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Lock,
  ShieldCheck,
  TrendingUp,
  Plus,
  Building,
  Share2,
  Users,
  BarChart3,
  Calculator,
  CheckCircle2,
  Eye,
  MessageCircle,
  FileText,
  Upload,
  Copy,
  Check,
  Send,
  ArrowLeft,
  BadgeCheck,
  Info,
  DollarSign,
  LogOut,
  Mail,
  Sparkles,
  Phone,
  Edit3,
  UserCheck,
  Image as ImageIcon,
  History,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  MapPin,
  User,
  HardDrive,
  Palette,
  Globe,
  Calendar,
  Video,
  Play,
  Youtube,
  CheckSquare,
  Handshake,
  BarChart2,
  Bell,
  Bot,
  MessageSquare,
  Trash2,
  RefreshCw,
  Archive,
  RotateCcw,
  MessageSquareQuote,
  Search,
  Clock,
  AlertTriangle,
  Maximize2,
  ZoomIn,
  ArrowUp,
  ArrowDown,
  Building2,
  Loader2,
} from 'lucide-react';
import { Property, LegalDocument, SolicitudVenta, ClientRecord, PropertyDispatchLog, CrmCalendarEvent, AgentProfile } from '../../types';
import { buildWhatsAppUrl, formatWhatsAppPhone, formatPhoneDisplay, openWhatsAppUrl } from '../../utils/phoneUtils';
import {
  getPropertyCommercialScheme,
  getSchemeDisplayInfo,
  isPropertyPubliclyVisible,
  getPropertyOriginCategory,
  PropertyOriginCategory,
  isPropertyRefOrIdMatch,
  matchPropertyGeneralQuery,
  matchPropertyApproxPrice,
  matchPropertyLocation,
} from '../../utils/propertyCommercialScheme';
import { isPropertyRentalOnly } from '../../utils/propertyLocalization';
import {
  restoreDefaultProperties,
  updateStoredProperty,
  MAX_PROPERTIES_CAPACITY,
  markPropertyAsInactive,
  restorePropertyFromInactive,
  permanentlyDeleteProperty,
  subscribeInactiveProperties,
  refreshInactivePropertiesFromServer,
  getStoredInactiveProperties,
} from '../../services/propertiesService';
import { DEFAULT_AGENTS } from '../../services/agencySettingsService';
import { resolvePropertyAdvisor } from '../../utils/propertyAdvisor';
import {
  CRM_FEATURED_PROPERTY,
  LEGAL_DOCS,
  BUYER_LEAD,
  BRAND_ASSETS,
} from '../../data/initialData';
import { DocPreviewModal } from './DocPreviewModal';
import { PropertyAttachDocumentModal } from './PropertyAttachDocumentModal';
import { PropertyLegalDossierModal } from './PropertyLegalDossierModal';
import {
  getPropertyLegalDocuments,
  buildDocumentWhatsAppShareUrl,
  removeDocumentFromProperty,
  reorderPropertyLegalDocuments,
} from '../../services/propertyDocumentsService';
import { NewCaptationModal } from './NewCaptationModal';
import { CaptationEditModal } from './CaptationEditModal';
import { PropertyRibbonSelector } from '../PropertyRibbonSelector';
import { MatchingClientsPanel } from './MatchingClientsPanel';
import { ClientModal } from './ClientModal';
import { ClientDirectoryView } from './ClientDirectoryView';
import { MesaBancariaPanel } from './MesaBancariaPanel';
import { MlsCatalogView } from './MlsCatalogView';
import { GoogleDriveManager } from './GoogleDriveManager';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { CrmPropertyTrackingAnalyticsView } from './CrmPropertyTrackingAnalyticsView';
import { recordPropertyShare } from '../../services/propertyTrackingService';
import { FunnelDashboard } from './FunnelDashboard';
import { CrmDashboardSummary } from './CrmDashboardSummary';
import { BrandIdentityManager } from './BrandIdentityManager';
import { DomainManager } from './DomainManager';
import { CrmCalendarView } from './CrmCalendarView';
import { LeadConversationModal } from './LeadConversationModal';
import { MetaIntegrationModal } from './MetaIntegrationModal';
import { CmaAnalysisModule } from './CmaAnalysisModule';
import { CrmEmailInboxModule } from './CrmEmailInboxModule';
import { ClientAlertsManager } from './ClientAlertsManager';
import { processAutomatedAlertsForNewProperty } from '../../services/clientAlertsService';
import { PropertyVideoManagerModal } from './PropertyVideoManagerModal';
import { CarouselMediaItem, getUnifiedMediaItems, getYouTubeEmbedUrl, extractYouTubeId, isYouTubeUrl } from '../../services/propertyMediaService';
import { useAuth } from '../../context/AuthContext';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';
import { subscribeSellerRequests, updateSellerRequestStatus, updateSellerRequestPhone } from '../../services/sellerRequests';
import {
  subscribeClients,
  addClientRecord,
  updateClientRecord,
  deleteClientRecord,
  clearAllClients,
  generateAutomaticClientDatabase,
  saveLocalClients,
  deduplicateClients,
  getLocalClients,
} from '../../services/clientDirectory';
import {
  getPropertyShareUrl,
  downloadPropertyHtmlFile,
  openPropertyHtmlInNewTab,
  generateWhatsAppShareData,
  FicheBrandingMode,
} from '../../utils/propertyHtmlGenerator';
import { Download } from 'lucide-react';
import { ImageLightboxModal } from '../common/ImageLightboxModal';
import { fetchCalendarEvents, subscribeCalendarEvents } from '../../services/calendarService';
import { CrmAiCopilotView } from './CrmAiCopilotView';
import { MetaLeadsManager } from './MetaLeadsManager';
import { ActivityLogView } from './ActivityLogView';
import { MarketingAiStudioView } from './marketing/MarketingAiStudioView';
import { CrmSidebarNav, CrmTabId } from './CrmSidebarNav';
import { AdvisorAccessSecurityManager } from './AdvisorAccessSecurityManager';
import { CrmCommunicationWallView } from './CrmCommunicationWallView';
import { BlogManagerView } from './BlogManagerView';
import { isTitularUser, canEditProperty, canReassignProperty } from '../../utils/crmPermissions';
import { CrmWhatsAppInboxSubmodule } from './CrmWhatsAppInboxSubmodule';
import { CrmBotEvaluationLab } from './CrmBotEvaluationLab';
import { ThirdPartyBrokerDemandsSubmodule } from './ThirdPartyBrokerDemandsSubmodule';
import { FicheClientWhatsAppDispatcher } from './FicheClientWhatsAppDispatcher';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { useExchangeRate, resolvePropertyDualPrices } from '../../services/currency';

interface CrmScreenProps {
  onBackToPublic: () => void;
  propertiesList: Property[];
  onAddProperty: (newProp: Property) => void;
  onUpdateProperty?: (updatedProp: Property) => void;
  onDeleteProperty?: (propertyId: string) => void;
  onInactivateProperty?: (propertyId: string) => void;
}

export const CrmScreen: React.FC<CrmScreenProps> = ({
  onBackToPublic,
  propertiesList = [],
  onAddProperty,
  onUpdateProperty,
  onDeleteProperty,
  onInactivateProperty,
}) => {
  const { user, logOut } = useAuth();
  const { settings } = useAgencySettings();
  const { rate: liveBacRate } = useExchangeRate();
  const activeAdvisor = useMemo(() => getActiveAdvisor(user, settings), [user, settings]);
  const isTitular = useMemo(() => isTitularUser(user, settings), [user, settings]);
  const currentBrandName = settings?.agencyName || 'BigBroker';
  const agencyShortName = settings?.shortName || settings?.agencyName || 'Agencia';
  const [activeTab, setActiveTab] = useState<CrmTabId>(() => {
    if (typeof window !== 'undefined') {
      const requestedTab = new URLSearchParams(window.location.search).get('crm_tab') as CrmTabId | null;
      const validTabs: CrmTabId[] = [
        'resumen',
        'muro_novedades',
        'captaciones',
        'captaciones_inactivas',
        'solicitudes',
        'directorio',
        'whatsapp_inbox',
        'laboratorio_ia',
        'alertas',
        'calendario',
        'meta',
        'embudos',
        'fichas',
        'leads',
        'metricas',
        'drive',
        'marca',
        'dominio',
        'blog_seo',
        'usuarios_seguridad',
        'cma',
        'ia_copilot',
        'marketing_studio',
        'leads_meta',
        'activity_log',
        'requerimientos_terceros',
        'correo',
      ];
      if (requestedTab && validTabs.includes(requestedTab)) {
        return requestedTab;
      }
    }
    return 'resumen';
  });
  const [metricsSubView, setMetricsSubView] = useState<'traccion' | 'trafico'>('traccion');
  const [calendarEvents, setCalendarEvents] = useState<CrmCalendarEvent[]>([]);
  const [globalBotMode, setGlobalBotMode] = useState<'SILENT_LISTENER' | 'AUTO_REPLY'>('SILENT_LISTENER');
  const [isUpdatingBotMode, setIsUpdatingBotMode] = useState(false);

  useEffect(() => {
    const onNavTab = (e: Event) => {
      const target = (e as CustomEvent).detail as CrmTabId | undefined;
      if (target) setActiveTab(target);
    };
    window.addEventListener('crm_navigate_tab', onNavTab);
    return () => window.removeEventListener('crm_navigate_tab', onNavTab);
  }, []);

  useEffect(() => {
    const titularOnlyTabs = new Set<string>([
      'marca',
      'dominio',
      'blog_seo',
      'usuarios_seguridad',
      'ia_copilot',
      'laboratorio_ia',
      'solicitudes',
      'leads_meta',
      'activity_log',
    ]);
    if (!isTitular && titularOnlyTabs.has(activeTab)) {
      setActiveTab('captaciones');
    }
  }, [isTitular, activeTab]);

  useEffect(() => {
    fetch('/api/whatsapp/bot-mode')
      .then((r) => r.json())
      .then((data) => {
        if (data?.mode) {
          setGlobalBotMode(data.mode);
        }
      })
      .catch(() => {});

    const onModeChanged = (ev: Event) => {
      const mode = (ev as CustomEvent)?.detail?.mode;
      if (mode === 'SILENT_LISTENER' || mode === 'AUTO_REPLY') {
        setGlobalBotMode(mode);
      }
    };
    window.addEventListener('whatsapp_bot_mode_changed', onModeChanged);
    return () => window.removeEventListener('whatsapp_bot_mode_changed', onModeChanged);
  }, []);

  const handleToggleGlobalBotMode = async () => {
    const nextMode = globalBotMode === 'SILENT_LISTENER' ? 'AUTO_REPLY' : 'SILENT_LISTENER';
    setIsUpdatingBotMode(true);
    try {
      const res = await fetch('/api/whatsapp/bot-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: nextMode }),
      });
      const data = await res.json();
      if (data?.success) {
        setGlobalBotMode(data.mode);
        window.dispatchEvent(new CustomEvent('whatsapp_bot_mode_changed', { detail: { mode: data.mode } }));
        showToast(
          data.mode === 'SILENT_LISTENER'
            ? '🔇 Chatbot APAGADO: Modo Copiloto Silencioso. Prohibido enviar respuestas, seguimientos o recordatorios por WhatsApp; la IA solo captura chats, actualiza el embudo y agenda citas cuando confirmas día y hora.'
            : '🤖 Chatbot ACTIVO: En modo Piloto Automático. El bot responderá automáticamente los mensajes de WhatsApp.'
        );
      }
    } catch (e) {
      showToast('No se pudo cambiar el modo del bot.');
    } finally {
      setIsUpdatingBotMode(false);
    }
  };
  const [isMetaIntegrationOpen, setIsMetaIntegrationOpen] = useState(false);
  const [conversationClient, setConversationClient] = useState<ClientRecord | null>(null);
  const [sellerRequests, setSellerRequests] = useState<SolicitudVenta[]>([]);
  const [clientsList, setClientsList] = useState<ClientRecord[]>(() => deduplicateClients(getLocalClients()));
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientToEdit, setClientToEdit] = useState<ClientRecord | null>(null);
  const [targetWhatsAppClient, setTargetWhatsAppClient] = useState<ClientRecord | null>(null);
  const [filterReqStatus, setFilterReqStatus] = useState<string>('TODAS');
  const [ficheMode, setFicheMode] = useState<FicheBrandingMode>('branded');
  const [isDownloadingHtml, setIsDownloadingHtml] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [selectedShareClient, setSelectedShareClient] = useState<ClientRecord | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<LegalDocument | null>(null);
  const [isAttachDocModalOpen, setIsAttachDocModalOpen] = useState(false);
  const [attachDocTarget, setAttachDocTarget] = useState<LegalDocument | null>(null);
  const [isDossierModalOpen, setIsDossierModalOpen] = useState(false);
  const [isNewCaptationOpen, setIsNewCaptationOpen] = useState(false);
  const [newCaptationInitialPrivate, setNewCaptationInitialPrivate] = useState(false);
  const [captationVisibilityFilter, setCaptationVisibilityFilter] = useState<'ALL' | 'DIRECTAS' | 'COLEGAJE_MOSTRAR' | 'COLEGAJE_NO_MOSTRAR' | 'PUBLICO' | 'PRIVADO_CRM'>('ALL');
  const [captationSearchId, setCaptationSearchId] = useState<string>('');
  const [captationSearchAdvisor, setCaptationSearchAdvisor] = useState<string>('');
  const [captationSearchPrice, setCaptationSearchPrice] = useState<string>('');
  const [captationSearchProvincia, setCaptationSearchProvincia] = useState<string>('');
  const [captationSearchCanton, setCaptationSearchCanton] = useState<string>('');
  const [captationSearchDistrito, setCaptationSearchDistrito] = useState<string>('');
  const [isEditCaptationOpen, setIsEditCaptationOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [editCaptationTab, setEditCaptationTab] = useState<'info' | 'images' | 'location' | 'owner' | 'documents'>('info');

  const handleOpenEditProperty = (
    prop?: Property | null,
    tab: 'info' | 'images' | 'location' | 'owner' | 'documents' = 'info'
  ) => {
    const target = prop || currentProperty;
    if (target) {
      setEditingProperty(target);
      setSelectedPropertyId(target.id);
      setEditCaptationTab(tab);
      setIsEditCaptationOpen(true);
    }
  };
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [captationPhotoIndex, setCaptationPhotoIndex] = useState<number>(0);
  const [crmImageFitMode, setCrmImageFitMode] = useState<'contain' | 'cover'>('contain');
  const [isCrmLightboxOpen, setIsCrmLightboxOpen] = useState<boolean>(false);
  const [propertyToDelete, setPropertyToDelete] = useState<Property | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    propertiesList?.[0]?.id || ''
  );
  const [selectedMarketingProperty, setSelectedMarketingProperty] = useState<Property | null>(null);
  const [selectedMesaClientId, setSelectedMesaClientId] = useState<string | undefined>(undefined);
  const [activityLeadFilter, setActivityLeadFilter] = useState<string | undefined>(undefined);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [editingPhoneReqId, setEditingPhoneReqId] = useState<string | null>(null);
  const [editingPhoneValue, setEditingPhoneValue] = useState<string>('');
  const [inactivePropertiesList, setInactivePropertiesList] = useState<Property[]>([]);
  const [selectedInactiveProperty, setSelectedInactiveProperty] = useState<Property | null>(null);
  const [isInactiveExpedienteOpen, setIsInactiveExpedienteOpen] = useState(false);
  const [inactiveSearchTerm, setInactiveSearchTerm] = useState('');
  const [inactiveReasonSelection, setInactiveReasonSelection] = useState('Propiedad Alquilada temporalmente');

  useEffect(() => {
    // Asegurar que al ingresar al CRM la pantalla inicie inmediatamente en el tope (0, 0) sin retrasos
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    }

    const unsubRequests = subscribeSellerRequests((list) => {
      setSellerRequests(Array.isArray(list) ? list : []);
    });
    const unsubClients = subscribeClients((list) => {
      setClientsList(Array.isArray(list) ? deduplicateClients(list) : []);
    });
    const unsubCalendar = subscribeCalendarEvents((list) => {
      setCalendarEvents(Array.isArray(list) ? list : []);
    });
    const unsubInactive = subscribeInactiveProperties((list) => {
      setInactivePropertiesList(Array.isArray(list) ? list : []);
    });

    // Refresh instantly on 'clients_updated' event
    const handleClientsUpdated = () => {
      setClientsList(deduplicateClients(getLocalClients()));
    };
    window.addEventListener('clients_updated', handleClientsUpdated);

    return () => {
      unsubRequests();
      unsubClients();
      unsubCalendar();
      unsubInactive();
      window.removeEventListener('clients_updated', handleClientsUpdated);
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'captaciones_inactivas') {
      refreshInactivePropertiesFromServer().catch(() => {});
    }
  }, [activeTab]);

  const safePropertiesList = useMemo(() => {
    return Array.isArray(propertiesList)
      ? propertiesList.filter((p): p is Property => Boolean(p && p.id))
      : [];
  }, [propertiesList]);

  const publicPropertiesList = useMemo(
    () => safePropertiesList.filter((p) => isPropertyPubliclyVisible(p)),
    [safePropertiesList]
  );
  const privateCrmPropertiesList = useMemo(
    () => safePropertiesList.filter((p) => !isPropertyPubliclyVisible(p)),
    [safePropertiesList]
  );
  const directasPropertiesList = useMemo(
    () => safePropertiesList.filter((p) => getPropertyOriginCategory(p) === 'DIRECTA_AGENCIA'),
    [safePropertiesList]
  );
  const colegajeMostrarPropertiesList = useMemo(
    () => safePropertiesList.filter((p) => getPropertyOriginCategory(p) === 'COLEGAJE_MOSTRAR'),
    [safePropertiesList]
  );
  const colegajeNoMostrarPropertiesList = useMemo(
    () => safePropertiesList.filter((p) => getPropertyOriginCategory(p) === 'COLEGAJE_NO_MOSTRAR'),
    [safePropertiesList]
  );

  const filteredCaptationProperties = useMemo(() => {
    let list: Property[] = [];
    if (captationVisibilityFilter === 'DIRECTAS') list = directasPropertiesList;
    else if (captationVisibilityFilter === 'COLEGAJE_MOSTRAR') list = colegajeMostrarPropertiesList;
    else if (captationVisibilityFilter === 'COLEGAJE_NO_MOSTRAR') list = colegajeNoMostrarPropertiesList;
    else if (captationVisibilityFilter === 'PUBLICO') list = publicPropertiesList;
    else if (captationVisibilityFilter === 'PRIVADO_CRM') list = privateCrmPropertiesList;
    else list = safePropertiesList;

    const normalizeStr = (s: string) =>
      (s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const rawId = (captationSearchId || '').trim();
    const rawAdv = (captationSearchAdvisor || '').trim();
    const rawPrice = (captationSearchPrice || '').trim();
    const rawProv = (captationSearchProvincia || '').trim();
    const rawCanton = (captationSearchCanton || '').trim();
    const rawDist = (captationSearchDistrito || '').trim();

    if (!rawId && !rawAdv && !rawPrice && !rawProv && !rawCanton && !rawDist) return list;

    return list.filter((p) => {
      if (!p) return false;

      // 1. Filtro inteligente multicriterio por ID, Ref, Título, Categoría o Ubicación
      if (rawId) {
        if (!matchPropertyGeneralQuery(p, rawId)) return false;
      }

      // 2. Filtro estricto por Asesor / Colega Tercerizado — INDEPENDIENTE DE LA UBICACIÓN
      if (rawAdv) {
        const term = normalizeStr(rawAdv);
        const advisor = normalizeStr(p.advisorName || p.asesorNombre || '');
        const broker = normalizeStr(p.exclusiveBroker || '');
        const tercero = normalizeStr(`${p.nombreTercero || ''} ${p.empresaTercero || ''}`);
        const owner = normalizeStr(`${p.ownerName || ''} ${p.contactName || ''}`);
        const sharedBrokers = (p.corredoresCompartidos || [])
          .map((c) => normalizeStr(`${c.nombre || ''} ${c.empresa || ''}`))
          .join(' ');
        const comisionAsesor = normalizeStr(p.comisionCompartida?.asesor || '');
        const comisionTercero = normalizeStr(`${p.comisionCompartida?.nombreTercero || ''} ${p.comisionCompartida?.empresaTercero || ''}`);

        const pool = `${advisor} ${broker} ${tercero} ${owner} ${sharedBrokers} ${comisionAsesor} ${comisionTercero}`;
        if (!pool.includes(term)) return false;
      }

      // 3. Filtro por Monto Aproximado en USD o CRC
      if (rawPrice) {
        if (!matchPropertyApproxPrice(p, rawPrice, liveBacRate)) return false;
      }

      // 4. Filtro por Ubicación (Provincia, Cantón, Distrito)
      if (rawProv || rawCanton || rawDist) {
        if (!matchPropertyLocation(p, rawProv, rawCanton, rawDist)) return false;
      }

      return true;
    });
  }, [
    safePropertiesList,
    publicPropertiesList,
    privateCrmPropertiesList,
    directasPropertiesList,
    colegajeMostrarPropertiesList,
    colegajeNoMostrarPropertiesList,
    captationVisibilityFilter,
    captationSearchId,
    captationSearchAdvisor,
    captationSearchPrice,
    captationSearchProvincia,
    captationSearchCanton,
    captationSearchDistrito,
    liveBacRate,
  ]);

  // Si se busca por filtros y hay coincidencias, auto-seleccionar la primera si la actual no coincide
  useEffect(() => {
    const hasFilter = Boolean(
      captationSearchId ||
      captationSearchAdvisor ||
      captationSearchPrice ||
      captationSearchProvincia ||
      captationSearchCanton ||
      captationSearchDistrito
    );
    if (hasFilter && filteredCaptationProperties.length > 0) {
      const match = filteredCaptationProperties.find((p) => p && p.id === selectedPropertyId);
      if (!match) {
        setSelectedPropertyId(filteredCaptationProperties[0].id);
        setCaptationPhotoIndex(0);
      }
    }
  }, [
    captationSearchId,
    captationSearchAdvisor,
    captationSearchPrice,
    captationSearchProvincia,
    captationSearchCanton,
    captationSearchDistrito,
    filteredCaptationProperties,
    selectedPropertyId,
  ]);

  const currentProperty: Property | null =
    filteredCaptationProperties.find((p) => p && p.id === selectedPropertyId) ||
    filteredCaptationProperties[0] ||
    safePropertiesList.find((p) => p && p.id === selectedPropertyId) ||
    null;

  const canModifyCurrentProperty = useMemo(
    () => canEditProperty(user, currentProperty, settings),
    [user, currentProperty, settings]
  );

  const handleReassignPropertyAdvisor = (prop: Property, newAgentId: string) => {
    if (!canReassignProperty(user, settings)) {
      showToast('Solo el Asesor Titular puede reasignar propiedades a otro asesor.');
      return;
    }
    const targetAgent = (settings?.agents || []).find((a) => a.id === newAgentId);
    if (!targetAgent) return;
    const updated: Property = {
      ...prop,
      asesorId: targetAgent.id,
      asesorNombre: targetAgent.name,
      asesorTelefono: targetAgent.phoneWhatsapp || targetAgent.phone || '',
      asesorEmail: targetAgent.email || '',
    };
    if (onUpdateProperty) {
      onUpdateProperty(updated);
    } else {
      updateStoredProperty(updated);
    }
    showToast(`🔄 Propiedad ${prop.ref} reasignada al asesor ${targetAgent.name}.`);
  };

  const handleTogglePropertyInNews = async (prop: Property) => {
    if (!isTitular) {
      showToast('Solo el Asesor Maestro puede decidir qué propiedades se muestran en Novedades.');
      return;
    }
    const nextVisible = !Boolean(prop.mostrarEnNovedades);
    try {
      const res = await fetch(`/api/properties/${encodeURIComponent(prop.id)}/toggle-news`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visible: nextVisible }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data?.error || 'No se pudo actualizar Novedades.');
        return;
      }
      const updated: Property = {
        ...prop,
        mostrarEnNovedades: nextVisible,
        novedadesPublicadoAt: data.novedadesPublicadoAt || undefined,
      };
      if (onUpdateProperty) onUpdateProperty(updated);
      showToast(
        nextVisible
          ? `⭐ ${prop.ref || prop.title} ahora visible en Novedades de tu agencia.`
          : `${prop.ref || prop.title} ocultada de Novedades.`
      );
    } catch {
      showToast('Error de conexión al actualizar Novedades.');
    }
  };

  const handleTogglePropertyVisibility = (prop: Property) => {
    if (!canEditProperty(user, prop, settings)) {
      showToast('Solo puede cambiar la visibilidad de propiedades ingresadas por usted o asignadas por el Asesor Titular.');
      return;
    }
    const currentlyPublic = isPropertyPubliclyVisible(prop);
    const nextPublic = !currentlyPublic;
    const updated: Property = {
      ...prop,
      publicarEnWebPublica: nextPublic,
      visibilidadCatalogo: nextPublic ? 'PUBLICO' : 'PRIVADO_CRM',
    };
    if (onUpdateProperty) {
      onUpdateProperty(updated);
    } else {
      updateStoredProperty(updated);
    }
    showToast(
      nextPublic
        ? `🌐 Propiedad ${prop.ref} anexada automáticamente al Catálogo Público de la Página Principal.`
        : `🔒 Propiedad ${prop.ref} pasada a Inventario Privado de Terceros (Oculta en la Web Pública, activa en CRM).`
    );
  };

  // Dynamic commission metrics derived directly from real captations (diferenciando Alquiler de Venta)
  const directProperties = safePropertiesList.filter(
    (p) => !p.isSharedMls && !p.propietario?.esCompartida && p.propietario?.tipoContrato !== 'MLS_COMPARTIDA'
  );
  const mlsProperties = safePropertiesList.filter(
    (p) => Boolean(p.isSharedMls || p.propietario?.esCompartida || p.propietario?.tipoContrato === 'MLS_COMPARTIDA')
  );

  const directCommissionsUsd = directProperties.reduce((sum, p) => {
    const isRental = isPropertyRentalOnly(p);
    if (isRental) {
      // En alquiler directo, la comisión es 1 mes de renta completo
      const rentAmount = Number(p.rentPriceUsd || p.priceUsd) || 0;
      return sum + rentAmount;
    }
    const pct = typeof p.propietario?.comisionPorcentaje === 'number' && p.propietario.comisionPorcentaje > 0
      ? p.propietario.comisionPorcentaje
      : 5;
    return sum + (Number(p.priceUsd) || 0) * (pct / 100);
  }, 0);

  const mlsCommissionsUsd = mlsProperties.reduce((sum, p) => {
    const isRental = isPropertyRentalOnly(p);
    if (isRental) {
      // En alquiler compartido MLS, la comisión para la agencia es 50% de 1 mes (medio mes)
      const rentAmount = Number(p.rentPriceUsd || p.priceUsd) || 0;
      const sharedPct = (p.propietario?.porcentajeCompartido || 50) / 100;
      return sum + (rentAmount * (1 - sharedPct));
    }
    const pct = typeof p.propietario?.comisionPorcentaje === 'number' && p.propietario.comisionPorcentaje > 0
      ? p.propietario.comisionPorcentaje
      : 2.5;
    return sum + (Number(p.priceUsd) || 0) * (pct / 100);
  }, 0);

  const totalCommissionsUsd = directCommissionsUsd + mlsCommissionsUsd;
  const colonesCommissionsM = ((totalCommissionsUsd * 518.45) / 1000000).toFixed(1);

  // Extraer todas las fotos disponibles de la captación seleccionada (portada + galería, deduplicadas)
  const allCurrentPhotos: string[] = currentProperty
    ? Array.from(
        new Set(
          [
            currentProperty.imageUrl,
            ...(Array.isArray(currentProperty.galleryImages) ? currentProperty.galleryImages : []),
          ].filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
        )
      )
    : [];
  const totalPhotosCount = allCurrentPhotos.length > 0 ? allCurrentPhotos.length : 1;
  const safePhotoIndex = Math.min(captationPhotoIndex, Math.max(0, totalPhotosCount - 1));
  const currentDisplayPhoto = allCurrentPhotos[safePhotoIndex] || currentProperty?.imageUrl || '';

  // Extraer todos los elementos multimedia (fotos y videos) de la captación seleccionada
  const allCurrentMedia: CarouselMediaItem[] = useMemo(() => {
    return getUnifiedMediaItems(currentProperty);
  }, [currentProperty]);
  const totalMediaCount = allCurrentMedia.length > 0 ? allCurrentMedia.length : 1;
  const safeMediaIndex = Math.min(captationPhotoIndex, Math.max(0, totalMediaCount - 1));
  const currentActiveMedia: CarouselMediaItem | undefined = allCurrentMedia[safeMediaIndex];

  const rawAgents = Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : DEFAULT_AGENTS;
  const allAgentsList = rawAgents.filter((a): a is AgentProfile => Boolean(a && a.id));
  const activeAgentsList = allAgentsList.filter((a) => a && a.active !== false);
  const currentAdvisor = resolvePropertyAdvisor(currentProperty, settings);

  const handleQuickAssignAdvisor = (advisorId: string) => {
    if (!currentProperty) return;
    const targetAgent = activeAgentsList.find((a) => a && a.id === advisorId);
    if (!targetAgent) return;

    const cleanPhone = (targetAgent.phoneWhatsapp || targetAgent.phone || '50670255586').replace(/\D/g, '') || '50670255586';
    const formattedPhone = `+${cleanPhone}`;
    const agentPhoto = targetAgent.photoUrl || targetAgent.avatarUrl || '';

    const updatedProp: Property = {
      ...currentProperty,
      asesorId: targetAgent.id,
      asesorNombre: targetAgent.name,
      asesorTelefono: targetAgent.phone || formattedPhone,
      asesorEmail: targetAgent.email || '',
      asesorRol: targetAgent.role || 'Asesor Inmobiliario',
      asesorFotoUrl: agentPhoto,
      advisorId: targetAgent.id,
      advisorName: targetAgent.name,
      advisorPhone: targetAgent.phone || formattedPhone,
      advisorRole: targetAgent.role || 'Asesor Inmobiliario',
      advisorPhoto: agentPhoto,
    };

    if (onUpdateProperty) {
      onUpdateProperty(updatedProp);
    } else {
      updateStoredProperty(updatedProp);
    }

    showToast(`✓ Asesor "${targetAgent.name}" asignado a ${currentProperty.ref}. Reflejado de inmediato en la web pública.`);
  };

  const handleMovePropertyToInactive = (prop: Property, reason: string) => {
    const res = markPropertyAsInactive(prop.id, reason, prop);
    setInactivePropertiesList(res.inactive);
    if (onInactivateProperty) {
      onInactivateProperty(prop.id);
    }
    showToast(`✓ Propiedad ${prop.ref} movida a Captaciones Inactivas. Espacio liberado (quedan ${res.active.length}/${MAX_PROPERTIES_CAPACITY} activas).`);
    setPropertyToDelete(null);
    setIsEditCaptationOpen(false);
    setEditingProperty(null);

    const remaining = safePropertiesList.filter((p) => p && p.id !== prop.id);
    if (remaining.length > 0) {
      setSelectedPropertyId(remaining[0]?.id || '');
      setCaptationPhotoIndex(0);
    } else {
      setSelectedPropertyId('');
    }
  };

  const handleConfirmDeleteProperty = (prop: Property) => {
    const res = permanentlyDeleteProperty(prop.id);
    setInactivePropertiesList(res.inactive);
    if (onInactivateProperty) {
      onInactivateProperty(prop.id);
    } else if (onDeleteProperty) {
      onDeleteProperty(prop.id);
    }
    showToast(`✓ Propiedad ${prop.ref} ("${prop.title}") eliminada definitivamente.`);
    setPropertyToDelete(null);
    setIsEditCaptationOpen(false);
    setEditingProperty(null);

    const remaining = safePropertiesList.filter((p) => p && p.id !== prop.id);
    if (remaining.length > 0) {
      setSelectedPropertyId(remaining[0]?.id || '');
      setCaptationPhotoIndex(0);
    } else {
      setSelectedPropertyId('');
    }
  };

  const handleRestoreProperty = (prop: Property) => {
    if (safePropertiesList.length >= MAX_PROPERTIES_CAPACITY) {
      alert(`⚠️ Capacidad máxima alcanzada (${MAX_PROPERTIES_CAPACITY} captaciones activas en el CRM). Debe mover alguna propiedad a inactivas o eliminar propiedades para liberar espacio antes de restaurar.`);
      return;
    }
    const res = restorePropertyFromInactive(prop.id);
    if (!res.success) {
      alert(res.error || 'No se pudo restaurar la propiedad');
      return;
    }
    setInactivePropertiesList(res.inactive);
    showToast(`✓ Propiedad ${prop.ref} restaurada al catálogo activo y publicada en el portal.`);
  };

  const handlePrevPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCaptationPhotoIndex((prev) => (prev > 0 ? prev - 1 : totalMediaCount - 1));
  };

  const handleNextPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCaptationPhotoIndex((prev) => (prev < totalMediaCount - 1 ? prev + 1 : 0));
  };

  const handleSaveClient = async (clientData: Partial<ClientRecord>) => {
    if (clientToEdit) {
      const saved = await updateClientRecord(clientToEdit.id, clientData, { forceManual: true });
      setClientsList(deduplicateClients(getLocalClients()));
      showToast(`Contacto de ${saved?.nombre || clientData.nombre || clientToEdit.nombre} actualizado con éxito.`);
    } else {
      await addClientRecord(clientData as Omit<ClientRecord, 'id' | 'fechaRegistro'>);
      setClientsList(deduplicateClients(getLocalClients()));
      showToast(`Nuevo cliente "${clientData.nombre}" anexado al directorio.`);
    }
  };

  const handleSaveClientRecordSilently = async (updatedClient: ClientRecord) => {
    try {
      await updateClientRecord(updatedClient.id, updatedClient);
      setClientsList((prev) => prev.map((c) => (c.id === updatedClient.id ? updatedClient : c)));
    } catch (err) {
      console.error('Error updating client record silently:', err);
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    try {
      const clientIdStr = String(clientId);
      setClientsList((prev) => prev.filter((c) => String(c.id) !== clientIdStr));
      if (targetWhatsAppClient && String(targetWhatsAppClient.id) === clientIdStr) {
        setTargetWhatsAppClient(null);
      }
      if (conversationClient && String(conversationClient.id) === clientIdStr) {
        setConversationClient(null);
      }
      if (clientToEdit && String(clientToEdit.id) === clientIdStr) {
        setClientToEdit(null);
        setIsClientModalOpen(false);
      }
      try {
        sessionStorage.removeItem('crm_target_whatsapp_client');
        localStorage.removeItem('crm_target_whatsapp_client');
      } catch (_) {}
      await deleteClientRecord(clientIdStr);
      showToast('✓ Contacto eliminado en cascada (Directorio, Embudos y WhatsApp).');
    } catch (e) {
      console.error(e);
      showToast('Error al eliminar contacto.');
    }
  };

  const handleRefreshData = async () => {
    try {
      const refreshedList = deduplicateClients(getLocalClients());
      setClientsList(refreshedList);
      showToast('Directorio de clientes actualizado correctamente.');
    } catch (e) {
      console.error(e);
      showToast('Error al actualizar el directorio.');
    }
  };

  const handleClearAllClients = async () => {
    try {
      setClientsList([]);
      await clearAllClients();
      showToast('Directorio vaciado correctamente. Total de clientes: 0.');
    } catch (e) {
      console.error(e);
      showToast('Error al vaciar directorio.');
    }
  };

  const handleGenerateDemoClients = async () => {
    try {
      const demoList = await generateAutomaticClientDatabase();
      setClientsList(demoList);
      showToast('Base de datos de demostración cargada con éxito (10 clientes).');
    } catch (e) {
      console.error(e);
      showToast('Error al cargar datos de ejemplo.');
    }
  };

  const handleSaveEditedProperty = (updated: Property) => {
    if (onUpdateProperty) {
      onUpdateProperty(updated);
    }
    showToast(`Captación ${updated.ref} actualizada con éxito (información, fotos y propietario).`);
  };

  const handleDispatchWhatsApp = async (client: ClientRecord, prop: Property) => {
    const propShareUrl = getPropertyShareUrl(prop, ficheMode);

    const agencyName = settings?.agencyName || 'Inmobiliaria & Bienes Raíces';
    const advisorName = activeAdvisor.name;

    const isRental = prop.operation === 'ALQUILER';
    const { saleUsd, saleCrc, rentUsd, rentCrc } = resolvePropertyDualPrices(prop, liveBacRate);
    const usdPrice = isRental ? rentUsd : saleUsd;
    const crcPrice = isRental ? rentCrc : saleCrc;
    const priceLine = isRental
      ? `💵 *Canon de Alquiler:* $${usdPrice.toLocaleString()} USD / mes (≈ ₡${crcPrice.toLocaleString()} CRC / mes)`
      : `💰 *Precio:* $${usdPrice.toLocaleString()} USD (≈ ₡${crcPrice.toLocaleString()} CRC)`;

    const messageText = `Estimado/a ${client.nombre}, le saluda ${advisorName} de ${agencyName}.\n\nEn atención a su búsqueda de ${client.tipoPropiedad} en ${client.zonaDeseada || 'Costa Rica'}, le comparto esta captación que coincide con sus requerimientos:\n\n🏡 *${prop.title}*\n📌 *Ref:* ${prop.ref}\n📍 *Ubicación:* ${prop.location}\n${priceLine}\n📐 *Área:* ${prop.constructionM2 || 'N/A'} m² const.${prop.lotM2 ? ` | ${prop.lotM2} m² lote` : ''}\n🛏️ *Habitaciones:* ${prop.bedrooms || '—'} | *Baños:* ${prop.bathrooms || '—'}\n\n🔗 *Ficha técnica interactiva, fotos y videos:*\n${propShareUrl}\n\n¿Gusta que coordinemos una visita guiada a la propiedad? Quedo a su disposición.`;

    const waUrl = buildWhatsAppUrl(client.telefono, messageText);
    openWhatsAppUrl(waUrl);

    const logRecord: PropertyDispatchLog = {
      id: `disp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      propertyId: prop.id,
      propertyRef: prop.ref,
      propertyTitle: prop.title,
      clientId: client.id,
      clientNombre: client.nombre,
      clientTelefono: client.telefono,
      timestamp: new Date().toISOString(),
      asesor: advisorName,
      resumenMensaje: `Ficha enviada por WhatsApp al ${client.telefono}`,
      estadoSeguimiento: client.estadoSeguimiento,
    };

    const updatedProp: Property = {
      ...prop,
      historialEnvios: [logRecord, ...(prop.historialEnvios || [])],
    };

    if (onUpdateProperty) {
      onUpdateProperty(updatedProp);
    }

    const clientHistory = [
      {
        propertyId: prop.id,
        propertyRef: prop.ref,
        propertyTitle: prop.title,
        timestamp: new Date().toISOString(),
        asesor: advisorName,
      },
      ...(client.historialEnviosPropiedades || []),
    ];

    await updateClientRecord(client.id, {
      historialEnviosPropiedades: clientHistory,
      notas: client.notas
        ? `${client.notas} | [${new Date().toLocaleDateString('es-CR')}]: Ficha ${prop.ref} enviada por WhatsApp.`
        : `[${new Date().toLocaleDateString('es-CR')}]: Ficha ${prop.ref} enviada por WhatsApp.`,
    });

    showToast(`✓ Enviado por WhatsApp a ${client.nombre} y registrado en el historial.`);
  };

  const handleLinkPropertyToClient = async (client: ClientRecord, prop: Property) => {
    await updateClientRecord(client.id, {
      subclasificacionComprador: 'PROPIEDAD_ENCONTRADA',
      estadoSeguimiento: 'VISITA_PROGRAMADA',
      propertyId: prop.id,
      propertyRef: prop.ref,
      propertyTitle: prop.title,
      propertyPrice: prop.priceUsd,
      propertyImage: prop.imageUrl,
      propertyLocation: prop.location,
      propertyOperation: prop.operation.includes('ALQUILER') ? 'ALQUILER' : 'VENTA',
      notas: client.notas
        ? `${client.notas} | Propiedad ${prop.ref} enlazada como opción seleccionada.`
        : `Propiedad ${prop.ref} enlazada como opción seleccionada.`,
    });
    showToast(`Propiedad ${prop.ref} vinculada formalmente a ${client.nombre} como "Propiedad Encontrada".`);
  };

  const handleRecordRequirementDispatch = async (client: ClientRecord, log: any) => {
    const existing = client.whatsappDispatches || [];
    const updatedDispatches = [log, ...existing];
    await updateClientRecord(client.id, {
      whatsappDispatches: updatedDispatches,
      ultimoContacto: new Date().toISOString(),
      totalEnviosWhatsapp: (client.totalEnviosWhatsapp || 0) + 1,
      ultimoInmuebleEnviado: log.propertyTitle || log.propertyRef || log.resumen,
    });
    showToast(`✓ Envío de requerimiento a ${log.destinatarioNombre || client.nombre} registrado.`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const shareUrl = currentProperty ? getPropertyShareUrl(currentProperty, ficheMode, settings?.customDomain) : '';

  const handleCopyLink = () => {
    if (!currentProperty) return;
    const cleanPhone = whatsappPhone ? formatWhatsAppPhone(whatsappPhone) : undefined;
    const finalToken = `trk_wa_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    recordPropertyShare({
      channel: 'WHATSAPP',
      property: currentProperty,
      clientTelefono: cleanPhone,
      clientNombre: cleanPhone ? `Prospecto WhatsApp (${cleanPhone})` : 'Prospecto Web / WhatsApp',
      trackingToken: finalToken,
      asesor: activeAdvisor.name,
      advisorEmail: activeAdvisor.email,
    }).catch(() => {});

    const { shareUrl: trackedShareUrl } = generateWhatsAppShareData(
      currentProperty,
      ficheMode,
      cleanPhone || undefined,
      {
        agencyName: currentBrandName,
        advisorName: activeAdvisor.name,
        advisorPhone: activeAdvisor.phoneWhatsapp,
        advisorRole: activeAdvisor.role,
        customDomain: settings?.customDomain,
        trackingToken: finalToken,
      }
    );
    navigator.clipboard.writeText(trackedShareUrl || shareUrl);
    setCopySuccess(true);
    showToast('¡Enlace con telemetría copiado al portapapeles!');
    setTimeout(() => setCopySuccess(false), 2500);
  };

  const lastWaShareTsRef = useRef<number>(0);

  const handleSendFicheWhatsapp = () => {
    if (!currentProperty) return;
    const now = Date.now();
    if (now - lastWaShareTsRef.current < 1200) return;
    lastWaShareTsRef.current = now;

    const cleanPhone = whatsappPhone ? formatWhatsAppPhone(whatsappPhone) : undefined;
    const finalToken = `trk_wa_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Buscar si el telefono coincide con un contacto en el Directorio
    const matchedClient = selectedShareClient || (cleanPhone
      ? clientsList.find((c) => (c.telefono || '').replace(/\D/g, '').slice(-8) === cleanPhone.slice(-8))
      : undefined);

    const clientNombre = matchedClient?.nombre || (cleanPhone ? `Prospecto (${cleanPhone})` : 'Prospecto Web / WhatsApp');
    const clientId = matchedClient?.id;

    // Registrar share en telemetría de BrokerFlow con token, cliente y telefono
    recordPropertyShare({
      channel: 'WHATSAPP',
      property: currentProperty,
      clientId,
      clientNombre,
      clientTelefono: cleanPhone,
      trackingToken: finalToken,
      asesor: activeAdvisor.name,
      advisorEmail: activeAdvisor.email,
    }).catch(() => {});

    const { waUrl } = generateWhatsAppShareData(
      currentProperty,
      ficheMode,
      cleanPhone || undefined,
      {
        agencyName: currentBrandName,
        advisorName: activeAdvisor.name,
        advisorPhone: activeAdvisor.phoneWhatsapp,
        advisorRole: activeAdvisor.role,
        customDomain: settings?.customDomain,
        recipientName: matchedClient?.nombre,
        clientId,
        trackingToken: finalToken,
      }
    );
    if (waUrl) {
      openWhatsAppUrl(waUrl);
    }
  };

  const handleDownloadHtml = async () => {
    if (!currentProperty) return;
    try {
      setIsDownloadingHtml(true);
      showToast(`Anexando imágenes en alta resolución en la ficha HTML de ${currentProperty.ref}...`);
      await downloadPropertyHtmlFile(currentProperty, ficheMode, {
        agencyName: currentBrandName,
        agentName: activeAdvisor?.name,
        agentPhone: activeAdvisor?.phoneWhatsapp || activeAdvisor?.phone,
        agentEmail: activeAdvisor?.email || settings?.contactEmail,
        agencyPhone: settings?.generalWhatsapp || activeAdvisor?.phoneWhatsapp || activeAdvisor?.phone,
        agencyEmail: settings?.contactEmail || activeAdvisor?.email,
        logoUrl: settings?.logoUrl,
        lang: 'es',
        themeId: settings?.themeId,
      });
      showToast(`✓ Ficha HTML de ${currentProperty.ref || 'propiedad'} descargada con portada, video/galería y mapa integrados.`);
    } catch (err) {
      console.error('Error descargando HTML:', err);
      showToast('Error al generar la ficha HTML');
    } finally {
      setIsDownloadingHtml(false);
    }
  };

  const handleOpenHtmlTab = async () => {
    if (!currentProperty) return;
    // En modo oficial o institucional, abrir la ficha oficial de la página web (con colores de marca y calculadora bancaria)
    if (ficheMode === 'branded' || ficheMode === 'agency_only') {
      const refOrId = encodeURIComponent((currentProperty.ref || currentProperty.id || '').trim());
      window.open(`/?ficha=${refOrId}`, '_blank');
      return;
    }
    await openPropertyHtmlInNewTab(currentProperty, ficheMode, {
      agencyName: currentBrandName,
      agentName: activeAdvisor?.name,
      agentPhone: activeAdvisor?.phoneWhatsapp || activeAdvisor?.phone,
      agentEmail: activeAdvisor?.email || settings?.contactEmail,
      agencyPhone: settings?.generalWhatsapp || activeAdvisor?.phoneWhatsapp || activeAdvisor?.phone,
      agencyEmail: settings?.contactEmail || activeAdvisor?.email,
      logoUrl: settings?.logoUrl,
      lang: 'es',
    });
  };

  const handleShareDocWa = (doc: LegalDocument) => {
    if (!currentProperty) return;
    const url = buildDocumentWhatsAppShareUrl(
      currentProperty,
      doc,
      activeAdvisor?.name || 'Asesor Inmobiliario',
      currentBrandName
    );
    window.open(url, '_blank');
  };

  const handleDocumentAttached = (updatedProp: Property) => {
    if (onUpdateProperty) {
      onUpdateProperty(updatedProp);
    }
    showToast('Documento legal adjuntado al expediente correctamente');
  };

  const handleDeletePropertyDoc = async (docId: string, docName: string) => {
    if (!currentProperty) return;
    if (!window.confirm(`¿Eliminar "${docName}" del expediente de esta propiedad?`)) return;
    try {
      const updated = await removeDocumentFromProperty(currentProperty, docId);
      if (onUpdateProperty) {
        onUpdateProperty(updated);
      }
      showToast(`Documento "${docName}" removido del expediente`);
    } catch (err) {
      console.error('Error removing document:', err);
      showToast('Error al remover el documento');
    }
  };

  const handleReorderDoc = async (fromIdx: number, toIdx: number) => {
    if (!currentProperty) return;
    try {
      const updated = await reorderPropertyLegalDocuments(currentProperty, fromIdx, toIdx);
      if (onUpdateProperty) {
        onUpdateProperty(updated);
      }
      showToast('Orden del expediente actualizado');
    } catch (err) {
      console.error('Error reordering document:', err);
    }
  };

  const handleSendToBacAdvisor = () => {
    const rawMsg = `Hola Lic. Esteban (Asesor BAC Credomatic), le remito el expediente crediticio calificado del cliente ${BUYER_LEAD.name} (Presupuesto $480k, Prima $90k BAC, Orden Patronal CCSS, CPA y Cédula verificados) para la aprobación final de crédito hipotecario con ${currentBrandName}. Saludos cordiales, ${activeAdvisor.name} (${activeAdvisor.role}).`;
    const cleanPhone = (activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '50670255586').replace(/\D/g, '');
    openWhatsAppUrl(buildWhatsAppUrl(cleanPhone, rawMsg));
  };

  return (
    <div className="crm-themed bg-[var(--bg-main)] min-h-screen text-[var(--text-primary)] safe-bottom-padding select-none sm:select-auto transition-colors duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 inset-x-4 z-50 max-w-sm mx-auto bg-[var(--bg-surface)] text-[var(--text-primary)] px-4 py-3 rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.4)] border border-[var(--border-subtle)] text-xs flex items-center justify-between animate-in fade-in duration-200">
          <span className="font-light">{toastMessage}</span>
          <span className="text-[#CF8B39] font-bold">✓</span>
        </div>
      )}

      {/* Top Private Header optimizado para pantalla completa en iPhone sin espacio desperdiciado */}
      <header
        className="sticky top-0 z-40 bg-[var(--bg-surface-raised)]/95 backdrop-blur-xl border-b border-[var(--border-subtle)] shadow-xs transition-colors duration-200 safe-top-header-crm"
        id="crm-top-header"
      >
        <div className="w-full px-3 sm:px-6 lg:px-8 2xl:px-12 py-1.5 sm:py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToPublic}
              className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] hover:border-[var(--accent-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition cursor-pointer shrink-0 group min-h-[38px] min-w-[38px] justify-center shadow-xs"
              title="Volver al Portal Público"
              id="crm-btn-back-to-public"
            >
              <ArrowLeft className="w-4 h-4 text-[#D4AF37] group-hover:-translate-x-0.5 transition-transform" />
              <span className="text-xs font-medium hidden sm:inline text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
                Volver al Portal
              </span>
            </button>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] shrink-0"></span>
                <span className="text-[10px] sm:text-[11px] font-bold text-[#D4AF37] uppercase tracking-[0.18em] truncate">
                  {settings?.agencyName || 'Inmobiliaria & Bienes Raíces'}
                </span>
              </div>
              <h1 className="font-serif-luxury text-base sm:text-lg font-light text-[var(--text-primary)] leading-tight truncate">
                {activeTab === 'marca'
                  ? 'Identidad & Marca'
                  : activeTab === 'usuarios_seguridad'
                  ? 'Usuarios, Accesos & Emergencia'
                  : activeTab === 'dominio'
                  ? 'Dominio Propio'
                  : activeTab === 'blog_seo'
                  ? 'Blog & Artículos SEO'
                  : activeTab === 'cma'
                  ? 'CMA • Tasación Mercado'
                  : activeTab === 'resumen'
                  ? 'Resumen Ejecutivo'
                  : activeTab === 'muro_novedades'
                  ? 'Muro de Comunicación & Novedades'
                  : activeTab === 'solicitudes'
                  ? 'Solicitudes de Venta'
                  : activeTab === 'directorio'
                  ? 'Directorio de Clientes'
                  : activeTab === 'alertas'
                  ? 'Alertas Automáticas'
                  : activeTab === 'calendario'
                  ? 'Calendario & Citas'
                  : activeTab === 'ia_copilot'
                  ? 'Copiloto AI (Gemini)'
                  : activeTab === 'marketing_studio'
                  ? 'Marketing & Redes IA (TikTok, Reels, Feed & Shorts)'
                  : activeTab === 'leads_meta'
                  ? 'Leads Meta & WhatsApp'
                  : activeTab === 'activity_log'
                  ? 'Activity Log (Supabase)'
                  : activeTab === 'embudos'
                  ? 'Embudos de Venta'
                  : activeTab === 'fichas'
                  ? 'Red MLS & Comisiones'
                  : activeTab === 'leads'
                  ? 'Mesa Bancaria & Docs'
                  : activeTab === 'drive'
                  ? 'Google Drive & Expedientes'
                  : activeTab === 'metricas'
                  ? 'Métricas & Tráfico'
                  : activeTab === 'requerimientos_terceros'
                  ? 'Colegas & Red con Terceros'
                  : activeTab === 'captaciones_inactivas'
                  ? 'Captaciones Inactivas (Papelera & Archivo)'
                  : 'Captaciones Activas'}
              </h1>
              <div className="flex items-center gap-1 text-[var(--text-secondary)]">
                <Lock className="w-3 h-3 text-[#00FF88]" />
                <span className="text-[9px] text-[#00FF88] font-mono tracking-wider truncate">
                  {user?.email || 'Asesor Autenticado'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* INTERRUPTOR MAESTRO: CHATBOT SILENCIOSO VS CHATBOT ACTIVO (EXCLUSIVO ASESOR TITULAR) */}
            {isTitular && (
            <div
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs shadow-xs transition select-none ${
                globalBotMode === 'SILENT_LISTENER'
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
              }`}
              title={
                globalBotMode === 'SILENT_LISTENER'
                  ? 'Modo Copiloto Silencioso: WhatsApp conectado, el bot NO responde mensajes al cliente, pero la IA SÍ captura y registra en el CRM todo lo que conversan con el cliente (citas, intereses, notas y embudo).'
                  : 'Modo Piloto Automático: El bot conversacional IA responderá automáticamente los mensajes de WhatsApp en primera persona.'
              }
            >
              <div className="flex items-center gap-1.5 cursor-pointer" onClick={handleToggleGlobalBotMode}>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    globalBotMode === 'SILENT_LISTENER' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-ping'
                  }`}
                />
                <div className="flex flex-col text-left">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-bold">
                      {globalBotMode === 'SILENT_LISTENER' ? '🔇 BOT SILENCIOSO' : '🤖 BOT ACTIVO'}
                    </span>
                    <span className="text-[9px] font-mono px-1 rounded bg-black/40 border border-white/10 hidden xl:inline">
                      {globalBotMode === 'SILENT_LISTENER' ? 'Solo Captura CRM' : 'Auto Responde'}
                    </span>
                  </div>
                  <span className="text-[9px] text-white/60 leading-none hidden md:inline">
                    {globalBotMode === 'SILENT_LISTENER' ? 'IA registra chats sin responder' : 'IA responde y registra chats'}
                  </span>
                </div>
              </div>

              {/* Botón Switch Toggle visual */}
              <button
                type="button"
                disabled={isUpdatingBotMode}
                onClick={handleToggleGlobalBotMode}
                className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  globalBotMode === 'AUTO_REPLY' ? 'bg-amber-500 shadow-amber-500/30' : 'bg-emerald-600 shadow-emerald-500/30'
                } ${isUpdatingBotMode ? 'opacity-50 cursor-wait' : ''}`}
                aria-label="Alternar modo del Chatbot"
                title={
                  globalBotMode === 'SILENT_LISTENER'
                    ? 'PULSAR PARA ACTIVAR: El bot comenzará a responder automáticamente.'
                    : 'PULSAR PARA SILENCIAR: El bot se mantendrá apagado pero la IA seguirá capturando toda la información de los chats.'
                }
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    globalBotMode === 'AUTO_REPLY' ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            )}

            {/* Indicador de Capacidad de Captaciones */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs">
              <Building className="w-3.5 h-3.5 text-[#D4AF37]" />
              <div className="flex items-center gap-1 font-mono">
                <span className={safePropertiesList.length >= MAX_PROPERTIES_CAPACITY ? "text-amber-500 font-bold" : "text-[var(--text-primary)] font-semibold"}>
                  {safePropertiesList.length}
                </span>
                <span className="text-[var(--text-secondary)]">/{MAX_PROPERTIES_CAPACITY} Activas</span>
              </div>
              {inactivePropertiesList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('captaciones_inactivas')}
                  className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] pl-1.5 border-l border-[var(--border-subtle)] flex items-center gap-1 transition cursor-pointer"
                  title="Ver captaciones inactivas"
                >
                  <Archive className="w-3 h-3 text-[var(--text-secondary)]" />
                  <span>{inactivePropertiesList.length} inactivas</span>
                </button>
              )}
            </div>
            <button
              onClick={async () => {
                await logOut();
                onBackToPublic();
              }}
              className="text-[11px] font-medium bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 p-2 sm:px-2.5 sm:py-1.5 rounded-lg border border-rose-500/25 transition cursor-pointer flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] shadow-xs"
              title="Cerrar sesión en CRM"
              id="crm-btn-logout"
            >
              <LogOut className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="hidden sm:inline">Salir</span>
            </button>
            <div className="w-8 h-8 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center overflow-hidden shadow-sm shrink-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Asesor'}
                  className="w-full h-full object-cover rounded-full"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full bg-[#D4AF37]/20 text-[#D4AF37] flex items-center justify-center font-bold text-xs uppercase">
                  {user?.email ? user.email.charAt(0) : 'A'}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main CRM Content */}
      <main className="w-full px-3 sm:px-6 lg:px-8 2xl:px-12 pt-4 pb-28 md:pb-12 safe-bottom-padding">
        <div className="lg:flex lg:gap-6 lg:items-start">
          {/* Submódulos Fijos a la Vista (Sidebar Lateral en Desktop, Panel Fijo sin cinta deslizante en Mobile) */}
          <CrmSidebarNav
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                window.scrollTo({ top: 120, behavior: 'smooth' });
              }
            }}
            onOpenMetaIntegration={() => setIsMetaIntegrationOpen(true)}
            onOpenNewCaptation={() => setIsNewCaptationOpen(true)}
            propertiesCount={safePropertiesList.length}
            inactivePropertiesCount={inactivePropertiesList.length}
            requestsCount={(sellerRequests || []).length}
            clientsCount={(clientsList || []).length}
            isTitular={isTitular}
          />

          {/* Columna Principal con el Submódulo Activo */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* TIRA DE CONTROL MAESTRO DEL COPILOTO WHATSAPP: SOLO ASESOR TITULAR */}
            {isTitular && (
            <div
              className={`p-3 sm:p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md transition-all select-none ${
                globalBotMode === 'SILENT_LISTENER'
                  ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                  : 'bg-amber-950/40 border-amber-500/50 text-amber-200'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span
                  className={`w-3.5 h-3.5 rounded-full shrink-0 mt-1 sm:mt-0 ${
                    globalBotMode === 'SILENT_LISTENER' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-ping'
                  }`}
                />
                <div className="text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-white text-xs sm:text-sm">
                      {globalBotMode === 'SILENT_LISTENER'
                        ? '🔇 COPILOTO WHATSAPP: MODO SILENCIOSO'
                        : '🤖 COPILOTO WHATSAPP: PILOTO AUTOMÁTICO'}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold tracking-wide ${
                        globalBotMode === 'SILENT_LISTENER'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      }`}
                    >
                      {globalBotMode === 'SILENT_LISTENER' ? 'BOT APAGADO • SOLO CAPTURA CRM' : 'BOT RESPONDE AUTOMÁTICAMENTE'}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/70 mt-1 leading-relaxed">
                    {globalBotMode === 'SILENT_LISTENER'
                      ? 'El bot tiene estrictamente prohibido enviar respuestas, seguimientos o recordatorios por WhatsApp. Solo captura conversaciones, mueve etapas del embudo y agenda citas cuando tú notificas y confirmas día y hora al cliente.'
                      : 'El bot IA responderá de forma inmediata y automática todos los mensajes de clientes en WhatsApp en primera persona.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  disabled={isUpdatingBotMode}
                  onClick={handleToggleGlobalBotMode}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-2 shadow-sm ${
                    globalBotMode === 'SILENT_LISTENER'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-black border-emerald-400'
                      : 'bg-amber-500 hover:bg-amber-400 text-black border-amber-400'
                  } ${isUpdatingBotMode ? 'opacity-50 cursor-wait' : ''}`}
                  title={
                    globalBotMode === 'SILENT_LISTENER'
                      ? 'Pulsar para encender respuestas del bot'
                      : 'Pulsar para apagar el bot y mantener solo captura de información'
                  }
                >
                  <span>{globalBotMode === 'SILENT_LISTENER' ? 'Activar Respuestas del Bot' : 'Silenciar Bot (Solo Captura)'}</span>
                  <span className="w-4 h-4 rounded-full bg-black/20 flex items-center justify-center text-[10px] font-bold">
                    {globalBotMode === 'SILENT_LISTENER' ? '🔇' : '🤖'}
                  </span>
                </button>
              </div>
            </div>
            )}
            {/* Tab Resumen: Muestra el Balance Proyectado, Pipeline y Métricas ÚNICAMENTE en Resumen Ejecutivo */}
            {activeTab === 'resumen' && (
              <ErrorBoundary fallbackTitle="Inconveniente en el Tab de Resumen y Métricas">
                <div className="space-y-6">
                  {/* TLS Security Banner & Advisor Badge */}
                  <section className="bg-[var(--bg-surface)] rounded-xl p-3.5 shadow-sm border border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                          <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#00FF88] animate-pulse"></span>
                            <span className="text-[10px] text-[#00FF88] uppercase tracking-wider truncate font-medium">
                              Acceso Autorizado • Gmail Autenticado
                            </span>
                          </div>
                          <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {user?.displayName || user?.email || (settings?.agents && settings.agents[0]?.name) || 'Asesor Inmobiliario Especializado'}
                          </span>
                          <span className="text-[10px] text-[var(--text-secondary)] font-mono truncate">
                            ID: {user?.uid ? `${user.uid.slice(0, 12)}...` : 'ADMIN-SECURE'} • SUGEF 12-10
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center -space-x-2 shrink-0">
                        {user?.photoURL && (
                          <img
                            alt="Usuario Google"
                            className="w-8 h-8 rounded-full object-cover shadow-sm ring-2 ring-[var(--bg-surface-raised)]"
                            src={user.photoURL}
                            referrerPolicy="no-referrer"
                          />
                        )}
                        {(settings?.agents || []).slice(0, 2).map((agent, i) => (
                          <img
                            key={i}
                            alt={agent.name}
                            className="w-8 h-8 rounded-full object-cover shadow-sm ring-2 ring-[var(--bg-surface-raised)]"
                            src={agent.avatarUrl || 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=256&q=80'}
                          />
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Métricas Swipeable Carousel / Cards Compactas */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h2 className="font-serif-luxury text-base font-normal text-[var(--text-primary)] flex items-center gap-1.5">
                        <DollarSign className="w-4 h-4 text-[#D4AF37]" />
                        Balance Proyectado & Pipeline
                      </h2>
                      <span className="text-[10px] bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/30 font-semibold px-2 py-0.5 rounded-full font-mono">
                        BCCR: ₡518.45
                      </span>
                    </div>

                    {/* Tarjetas de Balance Proyectado y Pipeline (Cuadrícula visible sin cinta) */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {/* Card 1: Balance Global */}
                      <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-xl p-4 flex flex-col justify-between shadow-sm border border-[var(--border-subtle)] relative overflow-hidden">
                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-secondary)] font-medium">
                              Comisiones en Curso
                            </span>
                            <span className="text-[10px] bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 px-2 py-0.5 rounded-full font-bold">
                              {safePropertiesList.length} Activas
                            </span>
                          </div>
                          <p className="font-serif-luxury text-3xl font-light tracking-tight text-[var(--text-primary)] leading-tight">
                            ${Math.round(totalCommissionsUsd).toLocaleString()} <span className="text-xs font-sans font-normal text-[var(--text-secondary)]">USD</span>
                          </p>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[var(--text-secondary)] text-[11px]">
                          <span className="flex items-center gap-1.5">
                            <TrendingUp className="w-3.5 h-3.5 text-[#00FF88]" /> Proyección Q3/Q4
                          </span>
                          <span className="text-[var(--text-primary)] font-medium font-mono">₡{colonesCommissionsM}M Colones</span>
                        </div>
                      </div>

                      {/* Card 2: Directas */}
                      <div className="bg-[var(--bg-surface)] rounded-xl p-4 flex flex-col justify-between shadow-sm border border-[var(--border-subtle)]">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-secondary)] font-medium">
                              Directas de la Agencia
                            </span>
                            <span className="text-[10px] bg-[#00FF88]/10 text-[#00FF88] border border-[#00FF88]/20 px-1.5 py-0.5 rounded font-bold">
                              5.0% Neto
                            </span>
                          </div>
                          <p className="font-serif-luxury text-2xl text-[var(--text-primary)] font-light leading-tight">
                            ${Math.round(directCommissionsUsd).toLocaleString()} <span className="text-xs font-sans text-[var(--text-secondary)]">USD</span>
                          </p>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-2 font-light">
                          {directProperties.length} inmuebles directos 100% control legal
                        </p>
                      </div>

                      {/* Card 3: MLS Compartidas */}
                      <div className="bg-[var(--bg-surface)] rounded-xl p-4 flex flex-col justify-between shadow-sm border border-[var(--border-subtle)]">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-secondary)] font-medium">
                              MLS Compartidas
                            </span>
                            <span className="text-[10px] bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/20 px-1.5 py-0.5 rounded font-bold">
                              2.5% Split
                            </span>
                          </div>
                          <p className="font-serif-luxury text-2xl text-[var(--text-primary)] font-light leading-tight">
                            ${Math.round(mlsCommissionsUsd).toLocaleString()} <span className="text-xs font-sans text-[var(--text-secondary)]">USD</span>
                          </p>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-2 font-light">
                          {mlsProperties.length} expedientes en co-corretaje activo
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* Botón de Acción Principal Primario en Resumen */}
                  <button
                    type="button"
                    onClick={() => setIsNewCaptationOpen(true)}
                    className="w-full bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#D4AF37] hover:opacity-95 active:scale-[0.99] transition-all text-[#050505] py-3.5 px-4 rounded-xl shadow-[0_4px_20px_rgba(212,175,55,0.3)] flex items-center justify-between group cursor-pointer"
                    id="crm-register-new-captation-btn"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#050505]/15 flex items-center justify-center text-[#050505]">
                        <Plus className="w-5 h-5 text-[#050505]" />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="text-sm font-semibold tracking-tight text-[#050505] leading-tight">
                          + Registrar Nueva Captación
                        </span>
                        <span className="text-[10px] text-[#050505]/70 font-medium">
                          Verificación de linderos, gravamen y uso suelo
                        </span>
                      </div>
                    </div>
                    <span className="text-[9px] bg-[#050505] px-2.5 py-1 rounded-full text-[#D4AF37] font-bold tracking-wider uppercase shrink-0 shadow-sm">
                      Gastos 100% Comprador
                    </span>
                  </button>

                  <CrmDashboardSummary
              properties={safePropertiesList}
              clients={clientsList}
              requests={sellerRequests}
              onUpdateProperty={(updatedProp) => {
                if (onUpdateProperty) {
                  onUpdateProperty(updatedProp);
                }
                showToast(`Estatus de "${updatedProp.title}" actualizado a ${updatedProp.status || 'Activa'}`);
              }}
              onSelectProperty={(prop) => {
                if (prop?.id) {
                  handleOpenEditProperty(prop, 'info');
                }
              }}
              onNavigateTab={(tab) => setActiveTab(tab as any)}
            />
                </div>
              </ErrorBoundary>
            )}

        {/* Tab Embudos */}
        {activeTab === 'embudos' && (
          <ErrorBoundary fallbackTitle="Inconveniente en el Tab de Embudos">
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm p-4 sm:p-6 mb-8 min-h-[600px]">
              <FunnelDashboard 
                clients={clientsList} 
                onDeleteClient={handleDeleteClient}
                onUpdateClient={async (id, data) => {
                  // Optimistic local update
                  setClientsList(prev => prev.map(c => c && c.id === id ? { ...c, ...data } : c));
                  await updateClientRecord(id, data);
                  showToast('Etapa del embudo actualizada.');
                }}
                onOpenWhatsAppChat={(client) => {
                  try {
                    sessionStorage.setItem('crm_target_whatsapp_client', JSON.stringify(client));
                  } catch (_) {}
                  setTargetWhatsAppClient(client);
                  setActiveTab('whatsapp_inbox');
                }}
                onOpenClientModal={(client) => {
                  setClientToEdit(client);
                  setIsClientModalOpen(true);
                }}
              />
            </div>
          </ErrorBoundary>
        )}

        {/* Tab 1: Captación Destacada & Expediente Confidencial */}
        {activeTab === 'captaciones' && (
          <div className="space-y-4">
              {/* Barra Superior de Inventario: Catálogo Público vs Inventario Privado de Terceros (Solo CRM) */}
              <div className="bg-[var(--bg-surface)] rounded-2xl p-3.5 sm:p-4 border border-[var(--border-subtle)] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCaptationVisibilityFilter('ALL')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                      captationVisibilityFilter === 'ALL'
                        ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow-sm'
                        : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <Building className="w-3.5 h-3.5" />
                    <span>Todas las Activas ({safePropertiesList.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCaptationVisibilityFilter('DIRECTAS');
                      if (directasPropertiesList[0]) setSelectedPropertyId(directasPropertiesList[0].id);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                      captationVisibilityFilter === 'DIRECTAS'
                        ? 'bg-amber-500 text-black border-amber-500 shadow-sm'
                        : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <span>⭐ Directas {agencyShortName} ({directasPropertiesList.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCaptationVisibilityFilter('COLEGAJE_MOSTRAR');
                      if (colegajeMostrarPropertiesList[0]) setSelectedPropertyId(colegajeMostrarPropertiesList[0].id);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                      captationVisibilityFilter === 'COLEGAJE_MOSTRAR'
                        ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                        : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 border-emerald-500/30'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>🤝 Colegaje (Mostrar) ({colegajeMostrarPropertiesList.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCaptationVisibilityFilter('COLEGAJE_NO_MOSTRAR');
                      if (colegajeNoMostrarPropertiesList[0]) setSelectedPropertyId(colegajeNoMostrarPropertiesList[0].id);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                      captationVisibilityFilter === 'COLEGAJE_NO_MOSTRAR'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                        : 'bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 border-rose-500/30'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>🔒 Colegaje (Solo CRM / No Mostrar) ({colegajeNoMostrarPropertiesList.length})</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewCaptationInitialPrivate(true);
                      setIsNewCaptationOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
                    title="Ingresar propiedad de asesor tercero o extraer desde link (Encuentra24, Facebook, Web) sin publicar en la página web pública"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>+ Captar de Tercero / Importar Link (Solo CRM)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewCaptationInitialPrivate(false);
                      setIsNewCaptationOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Captar Propiedad Pública</span>
                  </button>
                </div>
              </div>

              {/* Cinta de Selección Rápida de Propiedades */}
              <PropertyRibbonSelector
                properties={filteredCaptationProperties}
                selectedPropertyId={currentProperty?.id || ''}
                onSelectProperty={(prop) => {
                  setSelectedPropertyId(prop.id);
                  setCaptationPhotoIndex(0);
                }}
                onAddNewProperty={() => {
                  setNewCaptationInitialPrivate(captationVisibilityFilter === 'PRIVADO_CRM');
                  setIsNewCaptationOpen(true);
                }}
                onDeleteProperty={(prop) => {
                  if (!canEditProperty(user, prop, settings)) {
                    showToast('Solo puede eliminar propiedades ingresadas por usted o asignadas por el Asesor Titular.');
                    return;
                  }
                  setPropertyToDelete(prop);
                }}
                searchId={captationSearchId}
                onSearchIdChange={setCaptationSearchId}
                searchAdvisor={captationSearchAdvisor}
                onSearchAdvisorChange={setCaptationSearchAdvisor}
                searchPrice={captationSearchPrice}
                onSearchPriceChange={setCaptationSearchPrice}
                searchProvincia={captationSearchProvincia}
                onSearchProvinciaChange={setCaptationSearchProvincia}
                searchCanton={captationSearchCanton}
                onSearchCantonChange={setCaptationSearchCanton}
                searchDistrito={captationSearchDistrito}
                onSearchDistritoChange={setCaptationSearchDistrito}
                onClearFilters={() => {
                  setCaptationSearchId('');
                  setCaptationSearchAdvisor('');
                  setCaptationSearchPrice('');
                  setCaptationSearchProvincia('');
                  setCaptationSearchCanton('');
                  setCaptationSearchDistrito('');
                }}
                exchangeRate={liveBacRate}
                title={
                  captationVisibilityFilter === 'PRIVADO_CRM'
                    ? `🔒 Inventario Privado de Terceros — Solo CRM (${currentBrandName})`
                    : captationVisibilityFilter === 'PUBLICO'
                    ? `🌐 Catálogo Público Web (${currentBrandName})`
                    : `Catálogo de Captaciones ${currentBrandName}`
                }
                subtitle={
                  captationVisibilityFilter === 'PRIVADO_CRM'
                    ? 'Propiedades de asesores terceros ocultas en la página web principal, habilitadas para compartir por WhatsApp/Correo a clientes propios'
                    : 'Deslice y seleccione rápidamente con foto, título y precio en cinta horizontal'
                }
                showAddButton={true}
              />

              {!currentProperty ? (
                <div className="bg-[var(--bg-surface)] rounded-2xl p-10 sm:p-14 text-center border border-[var(--border-subtle)] space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] mx-auto shadow-[0_0_30px_rgba(212,175,55,0.15)]">
                    <Building className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="font-serif-luxury text-xl sm:text-2xl text-[var(--text-primary)] font-normal">
                      No hay captaciones activas en este momento
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto mt-1.5 leading-relaxed">
                      El módulo de CRM le permite administrar desde 1 única propiedad hasta 100 captaciones activas en simultáneo. Ingrese una nueva propiedad con fotos y ficha técnica o restaure el catálogo de demostración.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsNewCaptationOpen(true)}
                      className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs flex items-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Ingresar Nueva Propiedad (1-100)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const restored = restoreDefaultProperties();
                        if (restored.length > 0) {
                          setSelectedPropertyId(restored[0].id);
                          showToast('Catálogo base de demostración restaurado correctamente.');
                        }
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[var(--bg-surface-raised)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-semibold flex items-center gap-2 cursor-pointer transition"
                    >
                      <RefreshCw className="w-4 h-4 text-[#D4AF37]" />
                      <span>Restaurar Catálogo Base</span>
                    </button>
                  </div>
                </div>
              ) : (
              <>
              {/* Ficha Principal de la Captación Seleccionada (Cero Traslapes) */}
              <section className="bg-[var(--bg-surface)] rounded-2xl shadow-sm overflow-hidden border border-[var(--border-subtle)]">
                {/* 1. Visor Hero Multimedia con Navegación (Fotos & Video Tours) */}
                <div data-media-overlay="true" className={`relative w-full h-72 sm:h-96 md:h-[480px] lg:h-[540px] bg-neutral-950 overflow-hidden group flex items-center justify-center ${currentActiveMedia?.type === 'video' ? '' : 'select-none'}`}>
                  {/* Ambient Glow Backdrop (Evita vacíos o franjas rígidas, da efecto cine de lujo) */}
                  {currentActiveMedia?.type !== 'video' && (
                    <div
                      className="absolute inset-0 bg-cover bg-center filter blur-3xl scale-125 opacity-30 pointer-events-none transition-all duration-700"
                      style={{ backgroundImage: `url(${currentActiveMedia?.url || currentDisplayPhoto})` }}
                    />
                  )}

                  {currentActiveMedia?.type === 'video' ? (
                    <div className="w-full h-full bg-black relative flex items-center justify-center">
                      {(() => {
                        const isYt = currentActiveMedia.videoType === 'youtube' || Boolean(currentActiveMedia.youtubeId) || isYouTubeUrl(currentActiveMedia.url);
                        const ytId = currentActiveMedia.youtubeId || extractYouTubeId(currentActiveMedia.url);

                        if (isYt && ytId) {
                          return (
                            <div className="w-full h-full relative">
                              <iframe
                                key={ytId}
                                src={getYouTubeEmbedUrl(ytId, true)}
                                title={currentActiveMedia.title || 'Video Tour'}
                                className="w-full h-full border-0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                allowFullScreen
                              />
                              <a
                                href={`https://www.youtube.com/watch?v=${ytId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="absolute bottom-3 right-3 z-30 px-2.5 py-1.5 bg-black/85 hover:bg-rose-600 text-white text-[11px] font-bold rounded-lg flex items-center gap-1.5 border border-white/20 shadow-xl transition cursor-pointer backdrop-blur-sm"
                                title="Abrir video directamente en YouTube"
                              >
                                <Youtube className="w-3.5 h-3.5 text-red-500 fill-current" />
                                <span>Abrir en YouTube</span>
                              </a>
                            </div>
                          );
                        }

                        return (
                          <video
                            key={currentActiveMedia.url}
                            src={currentActiveMedia.url}
                            controls
                            autoPlay
                            muted
                            playsInline
                            loop
                            className="w-full h-full object-contain bg-black"
                          >
                            Tu navegador no soporta reproducción directa de video.
                          </video>
                        );
                      })()}
                    </div>
                  ) : (
                    <img
                      className={`relative z-10 w-full h-full ${
                        crmImageFitMode === 'cover' ? 'object-cover' : 'object-contain'
                      } transition-all duration-300 cursor-zoom-in`}
                      alt={currentProperty.title}
                      src={currentActiveMedia?.url || currentDisplayPhoto}
                      onClick={() => setIsCrmLightboxOpen(true)}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';
                      }}
                    />
                  )}
                  {/* Gradiente solo visible sobre fotos para no bloquear ni oscurecer controles de video */}
                  {currentActiveMedia?.type !== 'video' && (
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/50 pointer-events-none"></div>
                  )}

                  {/* Badges superiores izquierdos (Ref, Operación, CFIA) */}
                  <div className="absolute top-3.5 left-3.5 flex gap-1.5 flex-wrap items-center z-10">
                    <span className="text-xs bg-[#D4AF37] text-black font-bold px-3 py-1 rounded-md tracking-wider uppercase shadow-md">
                      {currentProperty.ref}
                    </span>
                    <span className="text-xs bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/40 backdrop-blur-md font-semibold px-2.5 py-1 rounded-md shadow-sm">
                      {currentProperty.operation}
                    </span>
                    {currentActiveMedia?.type === 'video' && (
                      <span className="text-xs bg-rose-600/90 text-white font-bold px-2.5 py-1 rounded-md shadow-md flex items-center gap-1">
                        <Play className="w-3 h-3 fill-white" />
                        <span>{currentActiveMedia.videoType === 'youtube' ? 'YouTube Tour' : 'Video Local'}</span>
                      </span>
                    )}
                    {currentProperty.specialBadge && (
                      <span className="text-xs bg-black/70 text-white border border-white/20 backdrop-blur-md font-medium px-2.5 py-1 rounded-md hidden sm:inline-block">
                        {currentProperty.specialBadge}
                      </span>
                    )}
                  </div>

                  {/* Badge superior derecho: Controles de vista, zoom y Contador Multimedia */}
                  <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 sm:gap-2 z-10">
                    {currentActiveMedia?.type !== 'video' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCrmImageFitMode((prev) => (prev === 'contain' ? 'cover' : 'contain'));
                        }}
                        className="bg-black/75 hover:bg-black/95 text-white text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-md border border-white/30 backdrop-blur-md shadow-md flex items-center gap-1 transition cursor-pointer"
                        title={crmImageFitMode === 'contain' ? 'Cambiar a modo llenar marco' : 'Cambiar a modo foto completa sin recorte'}
                      >
                        <Maximize2 className="w-3 h-3 text-[#D4AF37]" />
                        <span className="hidden sm:inline">
                          {crmImageFitMode === 'contain' ? 'Foto Completa (100%)' : 'Llenar Marco'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsCrmLightboxOpen(true);
                      }}
                      className="bg-black/75 hover:bg-black/95 text-white text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-md border border-white/30 backdrop-blur-md shadow-md flex items-center gap-1 transition cursor-pointer"
                      title="Ver fotografía en pantalla completa con zoom HD"
                    >
                      <ZoomIn className="w-3 h-3 text-[#D4AF37]" />
                      <span className="hidden sm:inline">Pantalla Completa</span>
                    </button>

                    <span className="text-xs font-mono font-semibold bg-black/80 text-[#D4AF37] border border-[#D4AF37]/30 backdrop-blur-md px-3 py-1 rounded-md shadow-md flex items-center gap-1.5">
                      {currentActiveMedia?.type === 'video' ? (
                        <>
                          <Play className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                          <span>Video Tour ({safeMediaIndex + 1} / {allCurrentMedia.length})</span>
                        </>
                      ) : (
                        <>
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Foto {safeMediaIndex + 1} / {allCurrentMedia.length}</span>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Flechas de navegación multimedia */}
                  {allCurrentMedia.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={handlePrevPhoto}
                        aria-label="Elemento anterior"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/75 hover:bg-black text-white hover:text-[#D4AF37] border border-white/20 flex items-center justify-center transition backdrop-blur-md cursor-pointer shadow-lg z-10"
                      >
                        <ChevronLeft className="w-6 h-6" />
                      </button>

                      <button
                        type="button"
                        onClick={handleNextPhoto}
                        aria-label="Elemento siguiente"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/75 hover:bg-black text-white hover:text-[#D4AF37] border border-white/20 flex items-center justify-center transition backdrop-blur-md cursor-pointer shadow-lg z-10"
                      >
                        <ChevronRight className="w-6 h-6" />
                      </button>
                    </>
                  )}

                  {/* Barra de progreso / indicadores multimedia en el borde inferior (Solo en fotos para no tapar los controles del reproductor) */}
                  {currentActiveMedia?.type !== 'video' && (
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between pointer-events-none z-10">
                      <span className="text-[11px] text-white/70 font-mono drop-shadow bg-black/50 px-2 py-0.5 rounded">
                        {currentProperty.category}
                      </span>
                      <div className="flex gap-1 overflow-hidden max-w-[60%] justify-end">
                        {allCurrentMedia.map((media, idx) => (
                          <div
                            key={idx}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              idx === safeMediaIndex
                                ? 'w-6 bg-[#D4AF37]'
                                : media.type === 'video'
                                ? 'w-2 bg-rose-500'
                                : 'w-1.5 bg-white/40'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Bloque Principal de Información (Totalmente separado de la imagen, sin traslapes) */}
                <div className="p-4 sm:p-6 space-y-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {/* Fila 1: Ubicación, Certificación y Botones de Edición Integrados */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="flex items-center gap-1 text-[#D4AF37] font-medium">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>{currentProperty.location}</span>
                      </span>
                      {currentProperty.zone && (
                        <span className="text-[var(--text-secondary)]">({currentProperty.zone})</span>
                      )}
                      {currentProperty.techCertified && (
                        <span className="text-[10px] bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 px-2 py-0.5 rounded font-mono flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Técnico Aprobado
                        </span>
                      )}

                      {/* Switch Rápido de Visibilidad: Anexar o Retirar del Catálogo Público Web */}
                      <button
                        type="button"
                        onClick={() => handleTogglePropertyVisibility(currentProperty)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer shadow-sm ${
                          isPropertyPubliclyVisible(currentProperty)
                            ? 'bg-[#00FF88]/15 hover:bg-[#00FF88]/25 text-[#00FF88] border-[#00FF88]/40'
                            : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-400/50'
                        }`}
                        title={
                          isPropertyPubliclyVisible(currentProperty)
                            ? 'Clic para ocultar de la página principal y pasar a Inventario Privado de Terceros (Solo CRM)'
                            : 'Clic para anexar automáticamente al Catálogo Público de la Página Principal'
                        }
                      >
                        {isPropertyPubliclyVisible(currentProperty) ? (
                          <>
                            <Globe className="w-3.5 h-3.5" />
                            <span>🌐 Publicada en Web (Switch: Pasar a Solo CRM)</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>🔒 Solo CRM / Terceros (Switch: Publicar en Web)</span>
                          </>
                        )}
                      </button>

                      {currentProperty.enlaceFuenteOriginal && (
                        <a
                          href={currentProperty.enlaceFuenteOriginal}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/35 text-[11px] font-semibold flex items-center gap-1 transition"
                          title="Abrir enlace original de donde se extrajo la propiedad (solo visible en CRM)"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Fuente ({currentProperty.fuenteImportacion || 'Enlace'})</span>
                        </a>
                      )}
                    </div>

                    {/* Botones de Modificación & Gestión sin colisiones ni traslapes */}
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {isTitular && Array.isArray(settings?.agents) && settings.agents.length > 0 && (
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30">
                          <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider">Asesor:</span>
                          <select
                            value={currentProperty.asesorId || ''}
                            onChange={(e) => handleReassignPropertyAdvisor(currentProperty, e.target.value)}
                            className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer"
                            title="Reasignar propiedad a otro asesor (Exclusivo Asesor Titular)"
                          >
                            <option value="" className="bg-slate-900 text-white">
                              {currentProperty.asesorNombre || 'Sin asignar'}
                            </option>
                            {settings.agents
                              .filter((ag) => ag && ag.active !== false)
                              .map((ag) => (
                                <option key={ag.id} value={ag.id} className="bg-slate-900 text-white">
                                  {ag.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      )}

                      {isTitular && (
                        <button
                          type="button"
                          onClick={() => handleTogglePropertyInNews(currentProperty)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                            currentProperty.mostrarEnNovedades
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                              : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                          }`}
                          title="Control exclusivo del Asesor Maestro: mostrar u ocultar esta propiedad en la sección Novedades de tu agencia"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>{currentProperty.mostrarEnNovedades ? '✓ En Novedades' : 'Mostrar en Novedades'}</span>
                        </button>
                      )}

                      {!canModifyCurrentProperty && (
                        <span className="px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/35 text-xs font-semibold flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Solo Lectura • Comparte con tu contacto</span>
                        </span>
                      )}

                      {canModifyCurrentProperty && (
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenEditProperty(currentProperty, 'images');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface-raised)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        title="Gestionar galería de hasta 20 imágenes"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Fotos ({allCurrentPhotos.length}/20)</span>
                      </button>
                      )}

                      {/* Botón directo para gestionar Documentos Legales en la ventana flotante */}
                      {canModifyCurrentProperty && (
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenEditProperty(currentProperty, 'documents');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        title="Subir y gestionar documentos legales (Plano catastrado, estudio de registro, uso de suelo, etc.)"
                      >
                        <FileText className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Docs Legales ({Array.isArray(currentProperty.legalDocuments) ? currentProperty.legalDocuments.length : 0})</span>
                      </button>
                      )}

                      {/* Botón directo para reproducir/ver el video de inmediato en el visor hero */}
                      {currentProperty.videoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const videoIdx = allCurrentMedia.findIndex((m) => m.type === 'video');
                            if (videoIdx !== -1) {
                              setCaptationPhotoIndex(videoIdx);
                              showToast('▶ Reproduciendo Video Tour de la propiedad en el visor principal.');
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-md animate-pulse hover:animate-none"
                          title="Ver y reproducir el video en el visor principal"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>Ver Video Corriendo</span>
                        </button>
                      )}

                      {canModifyCurrentProperty && (
                      <button
                        type="button"
                        onClick={() => setIsVideoModalOpen(true)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                          currentProperty.videoUrl
                            ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30'
                            : 'bg-[var(--bg-surface-raised)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                        }`}
                        title="Incluir video desde PC, librería de fotos o link de YouTube"
                      >
                        <Video className="w-3.5 h-3.5 text-rose-400" />
                        <span>{currentProperty.videoUrl ? 'Gestionar Video' : '+ Añadir Video'}</span>
                      </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMarketingProperty(currentProperty);
                          setActiveTab('marketing_studio');
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:from-purple-500 hover:via-pink-500 hover:to-amber-400 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-pink-500/20"
                        title="Crear contenido de redes (TikTok, Reels, Carrusel, Anuncios con logo, asesor y QR)"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-yellow-200" />
                        <span>Marketing & Redes IA</span>
                      </button>

                      {canModifyCurrentProperty && (
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenEditProperty(currentProperty, 'info');
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-md"
                        title="Modificar información, precios y detalles"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Modificar Captación</span>
                      </button>
                      )}

                      {canModifyCurrentProperty && (
                      <button
                        type="button"
                        onClick={() => setPropertyToDelete(currentProperty)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 border border-rose-500/25 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        title="Eliminar esta captación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                      )}
                    </div>
                  </div>

                  {/* Fila 2: Título de la propiedad con espaciado amplio */}
                  <div>
                    <h2 className="font-serif-luxury text-xl sm:text-2xl md:text-3xl font-normal leading-snug text-[var(--text-primary)] break-words">
                      {currentProperty?.title}
                    </h2>
                    {currentProperty?.description && (
                      <div className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2 whitespace-pre-line break-words leading-relaxed max-h-48 overflow-y-auto pr-1">
                        {currentProperty.description}
                      </div>
                    )}
                  </div>

                  {/* Fila 3: Precios Claros y Legibles (Dólares y Colones) */}
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pt-1 pb-1">
                    <div className="flex items-baseline gap-3 flex-wrap">
                      {(() => {
                        const { saleUsd: cpSaleUsd, saleCrc: cpSaleCrc } = resolvePropertyDualPrices(currentProperty, liveBacRate);
                        return currentProperty.currencyPrimary === 'CRC' ? (
                          <>
                            <div className="text-2xl sm:text-3xl font-serif-luxury font-bold text-[var(--text-primary)] tracking-tight">
                              ₡{cpSaleCrc.toLocaleString()}{' '}
                              <span className="text-xs sm:text-sm font-sans font-normal text-[#D4AF37]">CRC</span>
                            </div>
                            <span className="text-xs sm:text-sm font-mono text-[var(--text-secondary)] bg-[var(--bg-surface-raised)] px-2 py-0.5 rounded border border-[var(--border-subtle)]">
                              ≈ ${cpSaleUsd.toLocaleString()} USD
                            </span>
                          </>
                        ) : (
                          <>
                            <div className="text-2xl sm:text-3xl font-serif-luxury font-bold text-[var(--text-primary)] tracking-tight">
                              ${cpSaleUsd.toLocaleString()}{' '}
                              <span className="text-xs sm:text-sm font-sans font-normal text-[var(--text-secondary)]">USD</span>
                            </div>
                            <span className="text-xs sm:text-sm font-mono text-[#D4AF37]/90 bg-[#D4AF37]/10 px-2 py-0.5 rounded border border-[#D4AF37]/20">
                              ≈ ₡{cpSaleCrc.toLocaleString()} CRC
                            </span>
                          </>
                        );
                      })()}
                    </div>

                    {currentProperty.rentPriceUsd ? (
                      <div className="text-xs sm:text-sm text-[#00FF88] font-medium bg-[#00FF88]/10 border border-[#00FF88]/20 px-2.5 py-1 rounded-md self-start sm:self-auto">
                        Alquiler mensual: ${(currentProperty.rentPriceUsd || 0).toLocaleString()} USD
                      </div>
                    ) : null}
                  </div>

                  {/* Fila 4: Cuadrícula de Especificaciones Clave */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 pt-1 text-xs">
                    <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider block">Construcción</span>
                      <span className="text-sm font-semibold text-[var(--text-primary)] mt-0.5 block font-mono">
                        {currentProperty.constructionM2} m²
                      </span>
                    </div>

                    <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider block">Lote / Terreno</span>
                      <span className="text-sm font-semibold text-[var(--text-primary)] mt-0.5 block font-mono">
                        {currentProperty.lotM2 ? `${currentProperty.lotM2} m²` : 'N/A'}
                      </span>
                    </div>

                    <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider block">Habitaciones</span>
                      <span className="text-sm font-semibold text-[var(--text-primary)] mt-0.5 block">
                        {currentProperty.bedrooms ? `${currentProperty.bedrooms} Hab.` : 'N/A'}
                      </span>
                    </div>

                    <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider block">Baños</span>
                      <span className="text-sm font-semibold text-[var(--text-primary)] mt-0.5 block">
                        {currentProperty.bathrooms ? `${currentProperty.bathrooms} Baños` : 'N/A'}
                      </span>
                    </div>

                    <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider block">Tipo Inmueble</span>
                      <span className="text-xs font-semibold text-[var(--text-primary)] mt-0.5 block truncate">
                        {currentProperty.category}
                      </span>
                    </div>

                    <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider block">Modalidad</span>
                      <span className="text-xs font-semibold text-[#D4AF37] mt-0.5 block">
                        {currentProperty.operation}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2.5 Asesor Asignado (Propagación Instantánea a la Web Pública) */}
                <div className="p-4 bg-[var(--bg-surface-raised)] border-b border-[var(--border-subtle)] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center">
                        <UserCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-[var(--text-primary)] tracking-wide">
                            Asesor Asignado a esta Captación
                          </h4>
                          <span className="text-[9px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 rounded font-mono font-semibold">
                            Web Pública Sincronizada
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Contacto exclusivo visible en el catálogo público, ficha técnica y botón de WhatsApp de esta propiedad.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        handleOpenEditProperty(currentProperty, 'info');
                      }}
                      className="text-[11px] text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer self-start sm:self-auto shrink-0"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Editar detalles</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-[#080808] p-3 rounded-xl border border-white/10">
                    {/* Perfil del Asesor Actual */}
                    <div className="md:col-span-7 flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-[#D4AF37] bg-neutral-900 shrink-0 flex items-center justify-center shadow-md">
                        {currentAdvisor.photoUrl ? (
                          <img
                            src={currentAdvisor.photoUrl}
                            alt={currentAdvisor.name}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <span className="text-sm font-bold text-[#D4AF37]">
                            {currentAdvisor.name.substring(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white truncate">
                            {currentAdvisor.name}
                          </span>
                          <span className="text-[10px] bg-[#D4AF37]/20 text-[#D4AF37] px-2 py-0.5 rounded font-medium shrink-0">
                            {currentAdvisor.techBadge || 'Asesor Asignado'}
                          </span>
                        </div>
                        <div className="text-xs text-white/60 truncate">
                          {currentAdvisor.role || 'Asesor Inmobiliario'}
                        </div>
                        <div className="text-[11px] text-[#00FF88] font-mono mt-0.5 flex items-center gap-1.5">
                          <Phone className="w-3 h-3" />
                          <span>WhatsApp: +{currentAdvisor.phoneWhatsapp || '50670255586'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Selector de Reasignación Inmediata */}
                    <div className="md:col-span-5 flex flex-col justify-center border-t md:border-t-0 md:border-l border-white/10 pt-2 md:pt-0 md:pl-3">
                      <label className="text-[10px] text-white/50 uppercase tracking-wider block font-semibold mb-1">
                        Cambiar asesor asignado:
                      </label>
                      <select
                        value={currentAdvisor?.id || ''}
                        onChange={(e) => handleQuickAssignAdvisor(e.target.value)}
                        className="w-full bg-[#121212] border border-white/15 rounded-lg p-2 text-xs text-white focus:border-[#D4AF37] outline-none font-medium transition cursor-pointer"
                      >
                        {activeAgentsList.map((agent) => (
                          <option key={agent?.id || Math.random()} value={agent?.id || ''}>
                            {agent?.name || 'Asesor'} ({agent?.role || 'Asesor'})
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] text-white/40 mt-1">
                        Al seleccionar otro asesor, el cambio se propaga de inmediato al catálogo público.
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Carrete Multimedia Interactivo (Fotos y Videos seleccionables con un click) */}
                <div className="p-4 bg-[#050505] border-b border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
                      <Video className="w-4 h-4 text-rose-400" />
                      <h4 className="text-xs font-semibold text-white tracking-wide">
                        Carrete Multimedia ({allCurrentPhotos.length} fotos {currentProperty.videoUrl ? '• 1 Video Tour' : ''})
                      </h4>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setIsVideoModalOpen(true)}
                        className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer font-medium"
                      >
                        <Video className="w-3 h-3" />
                        <span>{currentProperty.videoUrl ? 'Modificar Video' : '+ Añadir Video'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenEditProperty(currentProperty, 'images');
                        }}
                        className="text-[11px] text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Gestionar fotos ({allCurrentPhotos.length}/20)</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pb-2 pt-1">
                    {allCurrentMedia.map((media, i) => {
                      const isCurrent = i === safeMediaIndex;
                      const isVideo = media.type === 'video';

                      return (
                        <button
                          key={media.id || i}
                          type="button"
                          onClick={() => setCaptationPhotoIndex(i)}
                          className={`relative shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 transition-all cursor-pointer group ${
                            isCurrent
                              ? isVideo
                                ? 'border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.5)] scale-105'
                                : 'border-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.4)] scale-105'
                              : isVideo
                              ? 'border-rose-500/40 opacity-80 hover:opacity-100 hover:border-rose-400'
                              : 'border-white/10 hover:border-white/40 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={media.thumbnailUrl || media.url}
                            alt={media.title || `Elemento ${i + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80';
                            }}
                          />

                          {/* Video Overlay with Play Icon */}
                          {isVideo && (
                            <>
                              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-rose-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                                  <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-white ml-0.5" />
                                </div>
                              </div>
                              <span className="absolute top-1 left-1 text-[7px] sm:text-[8px] font-bold bg-rose-600 text-white px-1.5 py-0.2 rounded shadow">
                                {media.videoType === 'youtube' ? 'YouTube' : 'Video'}
                              </span>
                            </>
                          )}

                          {!isVideo && i === 0 && (
                            <span className="absolute top-1 left-1 text-[8px] font-bold bg-[#D4AF37] text-black px-1 rounded">
                              Portada
                            </span>
                          )}

                          <span className="absolute bottom-1 right-1 text-[8px] sm:text-[9px] font-mono font-bold bg-black/80 text-white px-1 rounded">
                            #{i + 1}
                          </span>
                        </button>
                      );
                    })}

                    {/* Quick Button: Add / Modify Video Tour */}
                    <button
                      type="button"
                      onClick={() => setIsVideoModalOpen(true)}
                      className="shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-dashed border-rose-500/40 hover:border-rose-500 bg-rose-500/5 hover:bg-rose-500/10 flex flex-col items-center justify-center gap-1 text-rose-300 transition cursor-pointer"
                      title="Incluir video desde PC, librería o link de YouTube"
                    >
                      <Video className="w-4 h-4 text-rose-400" />
                      <span className="text-[8px] sm:text-[9px] text-center font-medium leading-tight">
                        {currentProperty.videoUrl ? 'Editar\nVideo' : '+ Video\nTour'}
                      </span>
                    </button>

                    {allCurrentPhotos.length < 20 && (
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenEditProperty(currentProperty, 'images');
                        }}
                        className="shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-dashed border-white/20 hover:border-[#D4AF37] bg-white/[0.02] hover:bg-[#D4AF37]/5 flex flex-col items-center justify-center gap-1 text-white/50 hover:text-[#D4AF37] transition cursor-pointer"
                        title="Añadir más fotos hasta un máximo de 20"
                      >
                        <Plus className="w-4 h-4" />
                        <span className="text-[9px] text-center font-medium leading-tight">
                          + Fotos<br />({20 - allCurrentPhotos.length} disp.)
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 4. Expediente del Propietario / Colegaje / Terceros (Confidencial - 3 Esquemas) */}
                {(() => {
                  const currentScheme = getPropertyCommercialScheme(currentProperty);
                  const isSharedBrokerage = currentScheme === 'COLEGAJE_DIRECTO' || currentScheme === 'INTERMEDIACION_TERCEROS';
                  const isTripartite = currentScheme === 'INTERMEDIACION_TERCEROS';

                  if (!canModifyCurrentProperty) {
                    return (
                      <div className="p-4 sm:p-5 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
                        <div className="flex items-start gap-3 rounded-xl p-4 bg-amber-500/10 border border-amber-500/30">
                          <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                            <Lock className="w-4 h-4" />
                          </div>
                          <div className="space-y-1 text-xs">
                            <h4 className="font-bold text-[var(--text-primary)]">
                              Expediente del Propietario Protegido (Coordinación con Asesor Titular)
                            </h4>
                            <p className="text-[var(--text-secondary)] leading-relaxed">
                              Esta propiedad pertenece a la cartera de{' '}
                              <strong className="text-[var(--text-primary)]">
                                {currentProperty.asesorNombre || 'Asesor Titular'}
                              </strong>
                              . Por políticas de privacidad de la agencia, los datos del propietario únicamente son visibles para el Asesor Titular y el asesor dueño de la captación. Si requiere coordinar visita o negociación, solicite apoyo al Asesor Titular. Puede compartir la ficha técnica oficial directamente con sus clientes (se enviará automáticamente con sus propios datos de contacto).
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="p-4 sm:p-5 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
                            isTripartite
                              ? 'bg-purple-500/15 border-purple-500/30 text-purple-300'
                              : isSharedBrokerage
                              ? 'bg-[#00FF88]/15 border-[#00FF88]/30 text-[#00FF88]'
                              : 'bg-amber-500/15 border-amber-500/30 text-[#D4AF37]'
                          }`}>
                            {isTripartite ? (
                              <Globe className="w-4 h-4" />
                            ) : isSharedBrokerage ? (
                              <Handshake className="w-4 h-4" />
                            ) : (
                              <UserCheck className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <h4 className="font-serif-luxury text-sm sm:text-base font-normal text-[var(--text-primary)] flex items-center gap-1.5 flex-wrap">
                              <span>
                                {isTripartite
                                  ? 'Intermediación con Terceros (Tripartito)'
                                  : isSharedBrokerage
                                  ? 'Colegaje & Corretaje Compartido'
                                  : 'Expediente del Propietario (100% Directa)'}
                              </span>
                              {isTripartite ? (
                                <span className="text-[9px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.2 rounded font-mono font-bold">
                                  TRIPARTITO (AGENCIA + COLEGA + TERCERO)
                                </span>
                              ) : isSharedBrokerage ? (
                                <span className="text-[9px] bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30 px-2 py-0.2 rounded font-mono font-bold">
                                  COMPARTIDA {currentProperty.propietario?.porcentajeCompartido || 50}/{100 - (currentProperty.propietario?.porcentajeCompartido || 50)}
                                </span>
                              ) : (
                                <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.2 rounded font-mono uppercase font-bold">
                                  ⭐ 100% Comisión Agencia
                                </span>
                              )}
                            </h4>
                            <p className="text-[10px] text-[var(--text-secondary)]">
                              {isTripartite
                                ? `Negocio estructurado entre ${currentBrandName}, colega asociado y tercero con inventario/propietario`
                                : isSharedBrokerage
                                ? `Alianza comercial con corredor externo compartida al ${currentProperty.propietario?.porcentajeCompartido || 50}%`
                                : 'Captación directa exclusiva con 100% de la comisión para nuestra agencia'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenEditProperty(currentProperty, isSharedBrokerage ? 'owner' : 'owner')}
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface-raised)] hover:bg-[var(--bg-surface)] text-[#D4AF37] border border-[var(--border-subtle)] text-xs font-medium transition cursor-pointer flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span className="hidden sm:inline">
                            {isSharedBrokerage ? 'Editar Colegaje' : 'Editar Propietario'}
                          </span>
                        </button>
                      </div>

                      {/* Si es compartida con corredor colega o tercero, mostrar tarjeta destacada de la alianza */}
                      {isSharedBrokerage && (
                        <div className={`p-3 bg-[var(--bg-surface-raised)] border rounded-xl space-y-3 ${
                          isTripartite ? 'border-purple-500/40' : 'border-[#00FF88]/30'
                        }`}>
                          {/* Si tiene multi-corredor (2 a 6 corredores con porcentajes) */}
                          {Array.isArray(currentProperty.propietario?.corredoresCompartidos) && currentProperty.propietario.corredoresCompartidos.length >= 2 ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                                  isTripartite ? 'text-purple-300' : 'text-[#00FF88]'
                                }`}>
                                  <Users className="w-3.5 h-3.5" />
                                  Corretaje Compartido Multi-Corredor ({(currentProperty.propietario?.corredoresCompartidos || []).length} Corredores):
                                </span>
                                <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold border ${
                                  isTripartite
                                    ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                                    : 'bg-[#00FF88]/15 text-[#00FF88] border-[#00FF88]/30'
                                }`}>
                                  Comisión Total: {currentProperty.propietario?.comisionPorcentaje || 5}%
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {(currentProperty.propietario?.corredoresCompartidos || []).map((brk, idx) => {
                                  const brkPct = brk.porcentajeComision || 0;
                                  const totalComUsd = Math.round((currentProperty.priceUsd || 0) * ((currentProperty.propietario?.comisionPorcentaje || 5) / 100));
                                  const brkUsd = Math.round(totalComUsd * (brkPct / 100));
                                  const brkCrc = Math.round(brkUsd * (liveBacRate || 455));
                                  const waMsg = `Estimado/a ${brk.nombre}, le saluda ${activeAdvisor.name} de ${currentBrandName}. Le contacto para coordinar la comisión pactada al ${brkPct}% (${brkUsd.toLocaleString()} USD) de la propiedad ${currentProperty.title} (Ref: ${currentProperty.ref}). ¿Podemos coordinar una visita técnica?`;
                                  const waUrl = buildWhatsAppUrl(brk.telefono, waMsg);

                                  return (
                                    <div key={brk.id || idx} className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl space-y-1.5 text-xs">
                                      <div className="flex items-center justify-between">
                                        <span className="font-bold text-[var(--text-primary)] truncate max-w-[130px]">{brk.nombre}</span>
                                        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                                          isTripartite && idx === 2
                                            ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                                            : 'bg-[#00FF88]/15 text-[#00FF88] border-[#00FF88]/30'
                                        }`}>
                                          {brkPct}%
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-[var(--text-secondary)] truncate">
                                        {brk.empresa || (idx === 0 ? currentBrandName : 'Inmobiliaria Aliada')} • {brk.rol || 'CO-CORREDOR'}
                                      </div>
                                      <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
                                        <div>
                                          <span className="text-[11px] font-mono font-bold text-[var(--text-primary)]">${brkUsd.toLocaleString()} USD</span>
                                          <span className="text-[9px] text-[var(--text-secondary)] block font-mono">≈ ₡{brkCrc.toLocaleString()}</span>
                                        </div>
                                        {brk.telefono && (
                                          <a
                                            href={waUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1 ${
                                              isTripartite && idx === 2
                                                ? 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border-purple-500/40'
                                                : 'bg-[#00FF88]/20 hover:bg-[#00FF88]/30 text-[#00FF88] border-[#00FF88]/30'
                                            }`}
                                          >
                                            <MessageCircle className="w-3 h-3 fill-current" />
                                            <span>WA</span>
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                                  isTripartite ? 'text-purple-300' : 'text-[#00FF88]'
                                }`}>
                                  <Handshake className="w-3.5 h-3.5" />
                                  {isTripartite ? 'Participantes en Negocio Tripartito:' : 'Corredor Inmobiliario Colega (Alianza):'}
                                </span>
                                <span className="text-[10px] bg-[#00FF88]/15 text-[#00FF88] px-2 py-0.5 rounded font-mono font-bold border border-[#00FF88]/30">
                                  {currentProperty.propietario?.porcentajeColega || currentProperty.propietario?.porcentajeCompartido || 50}% Participación Colega
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                                {/* Colega */}
                                <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-[var(--text-primary)]">
                                      🤝 {currentProperty.propietario?.nombreCorredorColega || 'Corredor Colega'}
                                    </span>
                                    <span className="text-[10px] font-mono text-[#00FF88] font-bold">
                                      {currentProperty.propietario?.porcentajeColega || currentProperty.propietario?.porcentajeCompartido || 50}%
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-[var(--text-secondary)]">
                                    {currentProperty.propietario?.empresaCorredorColega || 'Inmobiliaria Aliada'}
                                  </div>
                                  <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
                                    <span className="font-mono text-[10px] text-[var(--text-primary)]">
                                      {currentProperty.propietario?.telefonoCorredorColega || 'N/D'}
                                    </span>
                                    {currentProperty.propietario?.telefonoCorredorColega && (
                                      <a
                                        href={buildWhatsAppUrl(
                                          currentProperty.propietario.telefonoCorredorColega,
                                          `Estimado/a ${currentProperty.propietario.nombreCorredorColega || 'Colega'}, le saluda ${activeAdvisor.name} de ${currentBrandName} sobre la propiedad ${currentProperty.title} (Ref: ${currentProperty.ref}).`
                                        )}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="px-1.5 py-0.5 rounded bg-[#00FF88]/20 text-[#00FF88] text-[10px] font-bold border border-[#00FF88]/30"
                                      >
                                        WA
                                      </a>
                                    )}
                                  </div>
                                </div>

                                {/* Tercero si existe */}
                                {currentProperty.propietario?.nombreTercero && (
                                  <div className="p-2.5 rounded-lg bg-purple-950/20 border border-purple-500/30 space-y-1">
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-purple-200">
                                        🌐 {currentProperty.propietario.nombreTercero}
                                      </span>
                                      <span className="text-[10px] font-mono text-purple-300 font-bold">
                                        {currentProperty.propietario.porcentajeTercero || 33.34}%
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-purple-200/60">
                                      {currentProperty.propietario.empresaTercero || 'Tercero Involucrado'}
                                    </div>
                                    <div className="flex items-center justify-between pt-1 border-t border-purple-500/20">
                                      <span className="font-mono text-[10px] text-purple-200">
                                        {currentProperty.propietario.telefonoTercero || 'N/D'}
                                      </span>
                                      {currentProperty.propietario.telefonoTercero && (
                                        <a
                                          href={buildWhatsAppUrl(
                                            currentProperty.propietario.telefonoTercero,
                                            `Estimado/a ${currentProperty.propietario.nombreTercero}, le saluda ${activeAdvisor.name} de ${currentBrandName} sobre la intermediación de ${currentProperty.title} (Ref: ${currentProperty.ref}).`
                                          )}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold border border-purple-500/30"
                                        >
                                          WA
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                        <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)] space-y-1">
                          <span className="text-[10px] text-[var(--text-secondary)] block">Propietario Registrado</span>
                          <span className="text-[var(--text-primary)] font-medium block">
                            {currentProperty.propietario?.nombre || 'Carlos Alvarado Montero'}
                          </span>
                          <span className="text-[10px] text-[var(--text-secondary)] font-mono block">
                            Cédula: {currentProperty.propietario?.cedula || '1-0892-0451'}
                          </span>
                        </div>

                        <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)] space-y-1">
                          <span className="text-[10px] text-[var(--text-secondary)] block">Contacto Directo</span>
                          <span className="text-[var(--text-primary)] font-mono font-medium block">
                            {currentProperty.propietario?.telefono || '+506 8888-9999'}
                          </span>
                          <div className="flex items-center gap-2 pt-0.5">
                            <a
                              href={buildWhatsAppUrl(
                                currentProperty.propietario?.telefono,
                                `Estimado/a ${currentProperty.propietario?.nombre || 'Propietario'}, le saluda ${activeAdvisor.name} de ${currentBrandName} respecto a su propiedad ${currentProperty.title} (Ref: ${currentProperty.ref}). ¿Podemos coordinar una visita técnica al inmueble?`
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10px] text-[#00FF88] hover:underline flex items-center gap-1"
                            >
                              <MessageCircle className="w-2.5 h-2.5 fill-current" />
                              <span>WhatsApp</span>
                            </a>
                            <span className="text-[var(--text-secondary)]">•</span>
                            <a
                              href={`tel:${formatWhatsAppPhone(currentProperty.propietario?.telefono || '+50688889999')}`}
                              className="text-[10px] text-[#D4AF37] hover:underline flex items-center gap-1"
                            >
                              <Phone className="w-2.5 h-2.5" />
                              <span>Llamar</span>
                            </a>
                          </div>
                        </div>

                        <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)] space-y-1">
                          <span className="text-[10px] text-[var(--text-secondary)] block">Condición Comercial</span>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-serif-luxury font-bold text-[#D4AF37]">
                              {isPropertyRentalOnly(currentProperty)
                                ? '1 Mes de Alquiler (Comisión)'
                                : `${currentProperty.propietario?.comisionPorcentaje || 5}% Comisión Venta`}
                            </span>
                            <span className="text-[9px] bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 px-1.5 py-0.5 rounded font-semibold">
                              {currentProperty.propietario?.tipoContrato || 'EXCLUSIVA'}
                            </span>
                          </div>
                          <span className="text-[10px] text-[var(--text-secondary)] truncate block">
                            {currentProperty.propietario?.email || 'propietario@inmobiliaria.cr'}
                          </span>
                        </div>
                      </div>

                      {currentProperty.propietario?.notasConfidenciales && (
                        <div className="p-2.5 rounded-lg bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                          <span className="text-[10px] font-semibold text-[#D4AF37] block">Notas de Negociación:</span>
                          <span>{currentProperty.propietario.notasConfidenciales}</span>
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* Desglose Financiero Express */}
              <div className="p-4 bg-[var(--bg-surface-raised)] space-y-2 border-b border-[var(--border-subtle)]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-semibold flex items-center gap-1.5">
                    <Calculator className="w-3.5 h-3.5" />
                    Cálculo Financiero de Cierre {currentProperty.currencyPrimary === 'CRC' ? '(En Colones & USD)' : '(En USD & Colones)'}
                  </span>
                  <span className="text-[10px] bg-[var(--bg-surface)] text-[var(--text-secondary)] font-medium px-1.5 py-0.5 rounded border border-[var(--border-subtle)]">
                    {isPropertyRentalOnly(currentProperty) ? 'Alquiler (1 Mes Renta CR)' : 'Venta (Regla Mercado CR)'}
                  </span>
                </div>

                {/* Si es Alquiler vs Venta (Compartida vs Directa) */}
                {(() => {
                  const isRental = isPropertyRentalOnly(currentProperty);
                  const { saleUsd: cpSaleUsd, saleCrc: cpSaleCrc } = resolvePropertyDualPrices(currentProperty, liveBacRate);
                  const isShared = Boolean(
                    currentProperty.propietario?.esCompartida ||
                    currentProperty.propietario?.tipoCaptacion === 'COMPARTIDA_CORREDOR'
                  );
                  const sharedPct = (currentProperty.propietario?.porcentajeCompartido || 50) / 100;

                  // 1. CÁLCULO DE ALQUILER: 1 Mes de Renta de Comisión
                  if (isRental) {
                    const rentUsd = Number(currentProperty.rentPriceUsd || currentProperty.priceUsd) || cpSaleUsd;
                    const rentCrc = Math.round(rentUsd * liveBacRate);

                    if (isShared) {
                      const agencyUsd = Math.round(rentUsd * (1 - sharedPct));
                      const colegaUsd = Math.round(rentUsd * sharedPct);
                      const agencyCrc = Math.round(rentCrc * (1 - sharedPct));
                      const colegaCrc = Math.round(rentCrc * sharedPct);

                      return (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-1">
                          <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[#D4AF37]/30">
                            <span className="text-[10px] text-[var(--text-secondary)] block">
                              Honorarios {currentBrandName} ({Math.round((1 - sharedPct) * 100)}%)
                            </span>
                            <span className="text-xs text-[#D4AF37] font-serif-luxury font-bold">
                              ${agencyUsd.toLocaleString()}
                            </span>
                            <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                              ≈ ₡{agencyCrc.toLocaleString()}
                            </span>
                            <span className="text-[9px] text-amber-400/80 block mt-0.5 font-medium">
                              1/2 mes renta
                            </span>
                          </div>

                          <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[#00FF88]/30">
                            <span className="text-[10px] text-[var(--text-secondary)] block">
                              Honorarios Colega ({Math.round(sharedPct * 100)}%)
                            </span>
                            <span className="text-xs text-[#00FF88] font-serif-luxury font-bold">
                              ${colegaUsd.toLocaleString()}
                            </span>
                            <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                              ≈ ₡{colegaCrc.toLocaleString()}
                            </span>
                            <span className="text-[9px] text-[#00FF88]/80 block mt-0.5 font-medium">
                              1/2 mes renta
                            </span>
                          </div>

                          <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-subtle)]">
                            <span className="text-[10px] text-[var(--text-secondary)] block">Depósito de Garantía</span>
                            <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                              ${rentUsd.toLocaleString()}
                            </span>
                            <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                              ≈ ₡{rentCrc.toLocaleString()}
                            </span>
                            <span className="text-[9px] text-[var(--text-secondary)] block mt-0.5">
                              Custodia dueño
                            </span>
                          </div>

                          <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-subtle)]">
                            <span className="text-[10px] text-[var(--text-secondary)] block">IVA 13% s/ Comisión</span>
                            <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                              ${Math.round(agencyUsd * 0.13).toLocaleString()}
                            </span>
                            <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                              ≈ ₡{Math.round(agencyCrc * 0.13).toLocaleString()}
                            </span>
                            <span className="text-[9px] text-[var(--text-secondary)] block mt-0.5">
                              Retención legal
                            </span>
                          </div>
                        </div>
                      );
                    }

                    // Alquiler Directo
                    return (
                      <div className="grid grid-cols-3 gap-2 text-center pt-1">
                        <div className="bg-[var(--bg-surface)] p-2.5 rounded-lg border border-[#D4AF37]/30">
                          <span className="text-[10px] text-[var(--text-secondary)] block">
                            Honorarios Alquiler (1 Mes Completo)
                          </span>
                          <span className="text-xs text-[#D4AF37] font-serif-luxury font-bold">
                            ${rentUsd.toLocaleString()}
                          </span>
                          <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                            ≈ ₡{rentCrc.toLocaleString()}
                          </span>
                          <span className="text-[9px] text-amber-400/80 block mt-0.5 font-medium">
                            100% primer mes
                          </span>
                        </div>

                        <div className="bg-[var(--bg-surface)] p-2.5 rounded-lg border border-[var(--border-subtle)]">
                          <span className="text-[10px] text-[var(--text-secondary)] block">Depósito de Garantía</span>
                          <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                            ${rentUsd.toLocaleString()}
                          </span>
                          <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                            ≈ ₡{rentCrc.toLocaleString()}
                          </span>
                          <span className="text-[9px] text-[var(--text-secondary)] block mt-0.5">
                            Custodia dueño
                          </span>
                        </div>

                        <div className="bg-[var(--bg-surface)] p-2.5 rounded-lg border border-[var(--border-subtle)]">
                          <span className="text-[10px] text-[var(--text-secondary)] block">IVA 13% s/ Honorarios</span>
                          <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                            ${Math.round(rentUsd * 0.13).toLocaleString()}
                          </span>
                          <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                            ≈ ₡{Math.round(rentCrc * 0.13).toLocaleString()}
                          </span>
                          <span className="text-[9px] text-[var(--text-secondary)] block mt-0.5">
                            Tributario CR
                          </span>
                        </div>
                      </div>
                    );
                  }

                  // 2. CÁLCULO DE VENTA: 5% (o % pactado) sobre precio total
                  const commPct = (currentProperty.propietario?.comisionPorcentaje || 5) / 100;
                  return isShared ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-1">
                      <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[#D4AF37]/30">
                        <span className="text-[10px] text-[var(--text-secondary)] block">
                          Honorarios {currentBrandName} ({Math.round((1 - sharedPct) * 100)}%)
                        </span>
                        <span className="text-xs text-[#D4AF37] font-serif-luxury font-bold">
                          ${Math.round(cpSaleUsd * commPct * (1 - sharedPct)).toLocaleString()}
                        </span>
                        <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                          ≈ ₡{Math.round(cpSaleCrc * commPct * (1 - sharedPct)).toLocaleString()}
                        </span>
                      </div>

                      <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[#00FF88]/30">
                        <span className="text-[10px] text-[var(--text-secondary)] block">
                          Honorarios Colega ({Math.round(sharedPct * 100)}%)
                        </span>
                        <span className="text-xs text-[#00FF88] font-serif-luxury font-bold">
                          ${Math.round(cpSaleUsd * commPct * sharedPct).toLocaleString()}
                        </span>
                        <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                          ≈ ₡{Math.round(cpSaleCrc * commPct * sharedPct).toLocaleString()}
                        </span>
                      </div>

                      <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-secondary)] block">Traspaso Est. (3.7%)</span>
                        <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                          ${Math.round(cpSaleUsd * 0.037).toLocaleString()}
                        </span>
                        <span className="text-[9px] text-[#00FF88] block font-mono">
                          ≈ ₡{Math.round(cpSaleCrc * 0.037).toLocaleString()}
                        </span>
                      </div>

                      <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-secondary)] block">Líquido Vendedor</span>
                        <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                          ${Math.round(cpSaleUsd * (1 - commPct)).toLocaleString()}
                        </span>
                        <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                          ≈ ₡{Math.round(cpSaleCrc * (1 - commPct)).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 text-center pt-1">
                      <div className="bg-[var(--bg-surface)] p-2.5 rounded-lg border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-secondary)] block">
                          Honorarios ({currentProperty.propietario?.comisionPorcentaje || 5}%)
                        </span>
                        <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                          ${Math.round(cpSaleUsd * commPct).toLocaleString()}
                        </span>
                        <span className="text-[9px] text-[#D4AF37] block font-mono">
                          ≈ ₡{Math.round(cpSaleCrc * commPct).toLocaleString()}
                        </span>
                      </div>
                      <div className="bg-[var(--bg-surface)] p-2.5 rounded-lg border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-secondary)] block">Traspaso Est. (3.7%)</span>
                        <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                          ${Math.round(cpSaleUsd * 0.037).toLocaleString()}
                        </span>
                        <span className="text-[9px] text-[#00FF88] block font-mono">
                          ≈ ₡{Math.round(cpSaleCrc * 0.037).toLocaleString()}
                        </span>
                      </div>
                      <div className="bg-[var(--bg-surface)] p-2.5 rounded-lg border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-secondary)] block">Líquido Vendedor</span>
                        <span className="text-xs text-[var(--text-primary)] font-serif-luxury font-bold">
                          ${Math.round(cpSaleUsd * (1 - commPct)).toLocaleString()}
                        </span>
                        <span className="text-[9px] text-[var(--text-secondary)] block font-mono">
                          ≈ ₡{Math.round(cpSaleCrc * (1 - commPct)).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Lista de Documentación Legal & Técnica */}
              <div className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#D4AF37]" />
                    <h4 className="font-serif-luxury text-base font-normal text-[var(--text-primary)]">
                      Expediente Jurídico en Regla
                    </h4>
                  </div>
                  {(() => {
                    const activeDocs = currentProperty ? getPropertyLegalDocuments(currentProperty) : [];
                    const withFileCount = activeDocs.filter((d: any) => Boolean(d.fileUrl || d.driveUrl)).length;
                    return (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[#00FF88] bg-[#00FF88]/10 border border-[#00FF88]/20 px-2 py-0.5 rounded-full font-semibold">
                          {withFileCount}/{activeDocs.length} con Archivo
                        </span>
                      </div>
                    );
                  })()}
                </div>

                <div className="space-y-1.5">
                  {(() => {
                    const activeDocs = currentProperty ? getPropertyLegalDocuments(currentProperty) : [];
                    if (activeDocs.length === 0) {
                      return (
                        <div className="p-4 rounded-xl border border-dashed border-white/10 text-center text-xs text-white/50">
                          No hay documentos en este expediente aún. Haga clic en &quot;+ Adjuntar Documento&quot; para comenzar.
                        </div>
                      );
                    }
                    return activeDocs.map((doc, idx) => {
                      const hasFile = Boolean(doc.fileUrl || doc.driveUrl);
                      return (
                        <div
                          key={doc.id || idx}
                          className="flex items-center justify-between bg-[var(--bg-surface-raised)] p-2.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-all gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-[10px] font-mono font-bold text-white/35 shrink-0 w-4 text-center">
                              #{idx + 1}
                            </span>
                            {doc.status === 'VERIFICADO' ? (
                              <CheckCircle2 className="w-4 h-4 text-[#00FF88] shrink-0" />
                            ) : doc.status === 'EN_REVISION' ? (
                              <Clock className="w-4 h-4 text-[#FFB800] shrink-0" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                                {doc.name}
                              </span>
                              <span className="text-[10px] text-[var(--text-secondary)] truncate font-mono">
                                {doc.code} • {doc.authority}
                              </span>
                              {hasFile ? (
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  {doc.fileUrl && (
                                    <span className="text-[9px] bg-[#D4AF37]/10 text-[#D4AF37] px-1.5 py-0.2 rounded font-mono">
                                      📎 Adjunto {doc.sizeKb ? `(${doc.sizeKb} KB)` : ''}
                                    </span>
                                  )}
                                  {doc.driveUrl && (
                                    <span className="text-[9px] bg-blue-500/10 text-blue-400 px-1.5 py-0.2 rounded font-mono">
                                      ☁️ Drive
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[9px] text-amber-400/80 font-mono mt-0.5">
                                  ⚠️ Plantilla pendiente de adjuntar archivo
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {/* Flechas Subir / Bajar para ordenar como el usuario desee */}
                            <div className="flex items-center gap-0.5 border-r border-white/10 pr-1.5 mr-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleReorderDoc(idx, idx - 1)}
                                className="p-1 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] disabled:opacity-20 text-[var(--text-secondary)] hover:text-white transition cursor-pointer"
                                title="Mover arriba en el orden"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === activeDocs.length - 1}
                                onClick={() => handleReorderDoc(idx, idx + 1)}
                                className="p-1 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] disabled:opacity-20 text-[var(--text-secondary)] hover:text-white transition cursor-pointer"
                                title="Mover abajo en el orden"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>

                            {/* Si no tiene archivo, botón directo para adjuntárselo */}
                            {!hasFile ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setAttachDocTarget(doc);
                                  setIsAttachDocModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                                title="Subir archivo para esta plantilla"
                              >
                                <Upload className="w-3 h-3" />
                                <span>Subir Archivo</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttachDocTarget(doc);
                                    setIsAttachDocModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-white transition cursor-pointer border border-[var(--border-subtle)]"
                                  title="Reemplazar archivo o editar datos"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedDoc(doc)}
                                  className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] text-[var(--text-primary)] transition cursor-pointer border border-[var(--border-subtle)]"
                                  title="Ver / Previsualizar Documento"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={doc.fileUrl || doc.driveUrl}
                                  download={doc.name}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] text-[var(--text-primary)] transition cursor-pointer border border-[var(--border-subtle)] flex items-center justify-center"
                                  title="Descargar Archivo Original"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleShareDocWa(doc)}
                                  className="p-1.5 rounded-lg bg-[#00FF88]/10 hover:bg-[#00FF88]/20 text-[#00FF88] transition cursor-pointer border border-[#00FF88]/20"
                                  title="Compartir por WhatsApp"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 fill-current" />
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeletePropertyDoc(doc.id, doc.name)}
                              className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-muted)] hover:text-red-400 transition cursor-pointer"
                              title="Eliminar Documento del Expediente"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Acciones de Expediente */}
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsDossierModalOpen(true)}
                    className="py-2.5 px-2 rounded-lg bg-[var(--bg-surface-raised)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium text-[12px] flex items-center justify-center gap-1.5 transition-colors border border-[var(--border-subtle)] cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#D4AF37]" />
                    Expediente Legal PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAttachDocTarget(null);
                      setIsAttachDocModalOpen(true);
                    }}
                    className="py-2.5 px-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#050505] font-semibold text-[12px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                  >
                    <Upload className="w-4 h-4 text-[#050505]" />
                    + Adjuntar Nuevo Documento
                  </button>
                </div>
              </div>
            </section>

            {/* Submódulo Requerido: Matching Automático con Clientes CRM en Búsqueda & Envío WhatsApp */}
            <MatchingClientsPanel
              property={currentProperty}
              clients={clientsList}
              onDispatchWhatsApp={handleDispatchWhatsApp}
              onLinkPropertyToClient={handleLinkPropertyToClient}
              onOpenNewClient={() => {
                setClientToEdit(null);
                setIsClientModalOpen(true);
              }}
            />

            {/* Historial de Envíos Realizados de Esta Captación */}
            {Array.isArray(currentProperty.historialEnvios) && currentProperty.historialEnvios.length > 0 && (
              <section className="bg-[#0A0A0A] rounded-xl p-4 border border-white/10 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[#00FF88]" />
                    <h4 className="font-serif-luxury text-sm font-normal text-white">
                      Historial de Envíos por WhatsApp Realizados ({(currentProperty.historialEnvios || []).length})
                    </h4>
                  </div>
                  <span className="text-[10px] text-white/40 font-mono">
                    Registro de actividad CRM
                  </span>
                </div>

                <div className="space-y-2">
                  {(currentProperty.historialEnvios || []).map((log) => (
                    <div
                      key={log.id}
                      className="bg-[#050505] p-3 rounded-lg border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white">{log.clientNombre}</span>
                          <span className="text-[10px] font-mono text-[#00FF88] flex items-center gap-1">
                            <MessageCircle className="w-2.5 h-2.5 fill-current" />
                            {log.clientTelefono}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/50">{log.resumenMensaje}</p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-[10px] text-white/40 block">
                          {new Date(log.timestamp).toLocaleString('es-CR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className="text-[10px] text-[#D4AF37] font-medium block">
                          Asesor: {log.asesor}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
            </>
            )}
          </div>
        )}

        {/* Tab Solicitudes: Submódulo de Contactos para Vender & Asesoría */}
        {activeTab === 'solicitudes' && (
          <section className="space-y-3">
            {/* Header & Filter Controls */}
            <div className="bg-[#0A0A0A] rounded-xl p-4 border border-white/10 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif-luxury text-base font-normal text-white">
                      Solicitudes de Propietarios
                    </h3>
                    <p className="text-[10px] text-white/50">
                      Clientes que desean vender su propiedad o requieren asesoría técnica
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-2.5 py-1 rounded-full border border-[#D4AF37]/20">
                  {(sellerRequests || []).length} Total
                </span>
              </div>

              {/* Status Filter Chips */}
              <div className="flex flex-wrap gap-1.5 pb-0.5">
                {[
                  { id: 'TODAS', label: 'Todas' },
                  { id: 'NUEVA', label: 'Nuevas' },
                  { id: 'CONTACTADO', label: 'Contactadas' },
                  { id: 'EN_VALORACION', label: 'En Valoración Técnica' },
                  { id: 'CAPTADA', label: 'Captadas' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setFilterReqStatus(st.id)}
                    className={`text-[10px] px-2.5 py-1 rounded-full font-medium transition cursor-pointer shrink-0 ${
                      filterReqStatus === st.id
                        ? 'bg-[#D4AF37] text-[#050505] font-bold'
                        : 'bg-white/5 text-white/60 hover:text-white border border-white/5'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* List of Requests */}
            {(sellerRequests || []).filter(
              (r) => filterReqStatus === 'TODAS' || r.status === filterReqStatus
            ).length === 0 ? (
              <div className="bg-[#0A0A0A] rounded-xl p-8 text-center border border-white/10 text-white/40 text-xs">
                No hay solicitudes con el filtro "{filterReqStatus}".
              </div>
            ) : (
              <div className="space-y-3">
                {(sellerRequests || [])
                  .filter((r) => filterReqStatus === 'TODAS' || r.status === filterReqStatus)
                  .map((req) => {
                    const cleanPhone = formatWhatsAppPhone(req.telefono);
                    const waOwnerMessage =
                      req.modalidad === 'ALQUILER'
                        ? `Estimado/a ${req.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${currentBrandName}. Recibimos su solicitud para poner en alquiler su propiedad (${req.tipoPropiedad} en ${req.ubicacion}). Me gustaría coordinar con usted una visita al inmueble para conocerlo y dar inicio a la gestión de arrendamiento. ¿Qué día y horario le resultaría conveniente agendar la visita? Quedo a su disposición.`
                        : req.modalidad === 'ASESORIA'
                        ? `Estimado/a ${req.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${currentBrandName}. Recibimos su solicitud de asesoría inmobiliaria respecto a su propiedad (${req.tipoPropiedad} en ${req.ubicacion}). Con mucho gusto podemos agendar una visita o llamada técnica para orientarle con el mayor criterio profesional. ¿Cuándo le quedaría bien coordinar la cita? Saludos cordiales.`
                        : `Estimado/a ${req.nombre}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${currentBrandName}. Recibimos su solicitud para la venta de su propiedad (${req.tipoPropiedad} en ${req.ubicacion}). Me gustaría coordinar con usted una visita al inmueble para conocerlo a detalle y afinar la estrategia de venta y publicación. ¿Qué día y hora le queda mejor para agendar la visita? Quedo atento a su respuesta.`;

                    const waOwnerUrl = buildWhatsAppUrl(req.telefono, waOwnerMessage);

                    return (
                      <div
                        key={req.id}
                        className="bg-[#0A0A0A] rounded-xl p-4 border border-white/10 shadow-sm space-y-3 hover:border-[#D4AF37]/40 transition"
                      >
                        {/* Top Meta Row */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[9px] font-mono uppercase bg-[#D4AF37]/15 text-[#D4AF37] px-2 py-0.5 rounded font-bold border border-[#D4AF37]/30">
                                {req.tipoPropiedad}
                              </span>
                              <span
                                className={`text-[9px] uppercase px-2 py-0.5 rounded font-bold ${
                                  req.modalidad === 'ASESORIA'
                                    ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                                    : req.modalidad === 'ALQUILER'
                                    ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                                    : 'bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30'
                                }`}
                              >
                                {req.modalidad}
                              </span>
                            </div>
                            <h4 className="font-serif-luxury text-base font-medium text-white mt-1">
                              {req.nombre}
                            </h4>
                            <p className="text-[11px] text-white/50">{req.ubicacion}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[11px] font-mono text-[#00FF88] flex items-center gap-1 font-semibold">
                                <Phone className="w-3 h-3 text-[#00FF88]" />
                                {req.telefono ? formatPhoneDisplay(req.telefono) : 'Sin teléfono'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPhoneReqId(req.id);
                                  setEditingPhoneValue(req.telefono || '+506 ');
                                }}
                                className="text-[10px] text-white/40 hover:text-[#D4AF37] underline cursor-pointer"
                              >
                                {req.telefono ? 'Editar número' : '+ Asignar teléfono'}
                              </button>
                            </div>
                          </div>

                          {/* Status Badge & Dropdown */}
                          <div className="text-right shrink-0">
                            <select
                              value={req.status}
                              onChange={async (e) => {
                                const newStatus = e.target.value as any;
                                await updateSellerRequestStatus(req.id, newStatus);
                                showToast(`Estado de solicitud actualizado a: ${newStatus}`);
                              }}
                              className="bg-[#050505] text-[10px] font-bold text-white border border-white/20 rounded-lg p-1.5 cursor-pointer outline-none focus:border-[#D4AF37]"
                            >
                              <option value="NUEVA">🟡 NUEVA</option>
                              <option value="CONTACTADO">🔵 CONTACTADO</option>
                              <option value="EN_VALORACION">🟣 EN AVALÚO</option>
                              <option value="CAPTADA">🟢 CAPTADA</option>
                            </select>
                            <span className="text-[9px] text-white/30 block mt-1">
                              {new Date(req.createdAt).toLocaleDateString('es-CR', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>

                        {/* Editor de Teléfono en Línea (si está activo para esta solicitud) */}
                        {editingPhoneReqId === req.id && (
                          <div className="p-2.5 rounded-xl bg-black/80 border border-[#D4AF37]/50 space-y-2">
                            <label className="block text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider">
                              Asignar Teléfono / WhatsApp para {req.nombre}:
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="tel"
                                autoFocus
                                value={editingPhoneValue}
                                onChange={(e) => setEditingPhoneValue(e.target.value)}
                                placeholder="+506 8888-8888"
                                className="bg-[#111] border border-white/20 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono flex-1 outline-none focus:border-[#00FF88]"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const normalized = formatWhatsAppPhone(editingPhoneValue.trim()) || editingPhoneValue.trim();
                                  if (!normalized) return;
                                  await updateSellerRequestPhone(req.id, normalized);
                                  setSellerRequests((prev) =>
                                    prev.map((r) => (r.id === req.id ? { ...r, telefono: normalized } : r))
                                  );
                                  setEditingPhoneReqId(null);
                                  setEditingPhoneValue('');
                                  showToast('Teléfono guardado exitosamente para WhatsApp.');
                                }}
                                className="px-3 py-1.5 bg-[#00FF88] text-black font-bold text-xs rounded-lg hover:opacity-90 cursor-pointer"
                              >
                                Guardar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPhoneReqId(null);
                                  setEditingPhoneValue('');
                                }}
                                className="px-2.5 py-1.5 text-white/50 text-xs hover:text-white cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Financial & Specs Data */}
                        <div className="grid grid-cols-3 gap-2 bg-[#050505] p-2.5 rounded-lg border border-white/5 text-center">
                          <div>
                            <span className="text-[9px] text-white/40 block">Precio Estimado</span>
                            <span className="text-xs font-serif-luxury font-bold text-[#D4AF37]">
                              {req.precioEstimado
                                ? `${req.moneda === 'CRC' ? '₡' : '$'}${Number(req.precioEstimado || 0).toLocaleString()}`
                                : 'Por Evaluar'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] text-white/40 block">Terreno</span>
                            <span className="text-xs font-mono text-white">
                              {req.areaM2 ? `${req.areaM2} m²` : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] text-white/40 block">Construcción</span>
                            <span className="text-xs font-mono text-white">
                              {req.construccionM2 ? `${req.construccionM2} m²` : '—'}
                            </span>
                          </div>
                        </div>

                        {/* Details / Technical requests */}
                        {req.detalles && (
                          <div className="bg-white/[0.02] p-2 rounded-lg border border-white/5">
                            <span className="text-[9px] uppercase tracking-wider text-[#D4AF37] font-semibold block mb-0.5">
                              Detalles Técnicos & Asesoría Solicitada:
                            </span>
                            <p className="text-[11px] text-white/70 leading-relaxed font-light">
                              {req.detalles}
                            </p>
                          </div>
                        )}

                        {/* Direct Contact Actions */}
                        <div className="flex items-center gap-2 pt-1">
                          {cleanPhone ? (
                            <a
                              href={waOwnerUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 py-2 px-2.5 rounded-lg bg-[#00FF88]/15 hover:bg-[#00FF88]/25 text-[#00FF88] border border-[#00FF88]/30 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                              title={`Contactar a ${req.nombre} por WhatsApp al ${formatPhoneDisplay(req.telefono)} para coordinar visita`}
                            >
                              <MessageCircle className="w-3.5 h-3.5 fill-current" />
                              <span>WhatsApp Propietario</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPhoneReqId(req.id);
                                setEditingPhoneValue('+506 ');
                              }}
                              className="flex-1 py-2 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Indicar WhatsApp para Visita</span>
                            </button>
                          )}

                          {cleanPhone && (
                            <a
                              href={`tel:${cleanPhone.startsWith('+') ? '' : '+'}${cleanPhone}`}
                              className="py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-white border border-white/10 font-medium text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                              title={`Llamar directamente al ${formatPhoneDisplay(req.telefono)}`}
                            >
                              <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span className="hidden sm:inline">Llamar</span>
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setIsNewCaptationOpen(true);
                              showToast(`Abriendo formulario para captar propiedad de ${req.nombre}`);
                            }}
                            className="py-2 px-3 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#050505] font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer shadow-sm"
                            title="Crear captación oficial"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Captar</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>
        )}

        {/* Tab Directorio Integral de Clientes & Asesores Enlazados */}
        {activeTab === 'directorio' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Directorio de Clientes">
            <ClientDirectoryView
              clients={clientsList}
              propertiesList={propertiesList}
              onOpenNewClient={() => {
                setClientToEdit(null);
                setIsClientModalOpen(true);
              }}
              onEditClient={(client) => {
                setClientToEdit(client);
                setIsClientModalOpen(true);
              }}
              onSaveClientRecord={handleSaveClientRecordSilently}
              onDeleteClient={handleDeleteClient}
              onClearAllClients={handleClearAllClients}
              onGenerateDemoDatabase={handleGenerateDemoClients}
              onOpenMesaBancaria={(client) => {
                if (client?.id) setSelectedMesaClientId(client.id);
                setActiveTab('leads');
              }}
              onRecordWhatsAppDispatch={handleRecordRequirementDispatch}
              onOpenConversations={(client) => {
                setConversationClient(client);
              }}
              onScheduleForClient={() => {
                setActiveTab('calendario');
              }}
              onOpenAlertsTab={() => {
                setActiveTab('alertas');
              }}
              onRefreshData={handleRefreshData}
            />
          </ErrorBoundary>
        )}

        {/* Tab Submódulo Independiente: Bandeja WhatsApp (3 Columnas Vocero CRM) */}
        {activeTab === 'whatsapp_inbox' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Bandeja WhatsApp">
            <CrmWhatsAppInboxSubmodule
              propertiesList={safePropertiesList}
              targetClient={targetWhatsAppClient}
              onClearTargetClient={() => setTargetWhatsAppClient(null)}
              onDeleteClient={handleDeleteClient}
              onNavigateTab={(tab) => {
                setActiveTab(tab as any);
              }}
              onOpenClientModal={(client) => {
                setClientToEdit(client);
                setIsClientModalOpen(true);
              }}
            />
          </ErrorBoundary>
        )}

        {/* Tab Submódulo Independiente: Laboratorio de Autoevaluación IA (Vocero CRM Sandbox) */}
        {activeTab === 'laboratorio_ia' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Laboratorio de Autoevaluación IA">
            <CrmBotEvaluationLab
              propertiesList={safePropertiesList}
              onOpenChatWithLead={(phone) => {
                const clean = (phone || '').replace(/\D/g, '');
                const found = clientsList.find(c => (c.telefono || '').replace(/\D/g, '').includes(clean));
                if (found) {
                  setTargetWhatsAppClient(found);
                } else {
                  setTargetWhatsAppClient({ id: '', nombre: `Lead +${clean}`, telefono: phone } as any);
                }
                setActiveTab('whatsapp_inbox');
              }}
            />
          </ErrorBoundary>
        )}

        {/* Tab Alertas Automatizadas para Clientes CRM */}
        {activeTab === 'alertas' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Alertas Automatizadas">
            <ClientAlertsManager
              clients={clientsList}
              propertiesList={propertiesList}
              onUpdateClient={async (updated) => {
                if (updated?.id) {
                  setClientsList((prev) => prev.map((c) => (c && c.id === updated.id ? updated : c)));
                  await updateClientRecord(updated.id, updated);
                  showToast(`Configuración de alertas de ${updated.nombre} guardada con éxito.`);
                }
              }}
              onEditClient={(client) => {
                setClientToEdit(client);
                setIsClientModalOpen(true);
              }}
              onSaveClientRecord={handleSaveClientRecordSilently}
            />
          </ErrorBoundary>
        )}

        {/* Tab Calendario de Citas & Google Meet */}
        {activeTab === 'calendario' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Calendario de Citas">
            <CrmCalendarView
              clients={clientsList}
              propertiesList={propertiesList}
              onOpenClientDetails={(client) => {
                setClientToEdit(client);
                setIsClientModalOpen(true);
              }}
              onOpenConversations={(client) => {
                setConversationClient(client);
              }}
              onSaveClientRecord={handleSaveClientRecordSilently}
            />
          </ErrorBoundary>
        )}

        {/* Tab Copiloto AI Gemini (Chatbot Inmobiliario, WhatsApp & Avisos a Celular) */}
        {activeTab === 'ia_copilot' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Copiloto IA Gemini">
            <CrmAiCopilotView
              properties={propertiesList}
              clients={clientsList}
              calendarEvents={calendarEvents}
              advisorPhone={activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586'}
              advisorName={activeAdvisor.name}
              onSelectProperty={(prop) => {
                if (prop?.id) {
                  setSelectedPropertyId(prop.id);
                  setActiveTab('captaciones');
                }
              }}
              onSelectClient={(client) => {
                setClientToEdit(client);
                setIsClientModalOpen(true);
              }}
            />
          </ErrorBoundary>
        )}

        {/* Tab Marketing & Redes IA Studio (TikTok, Reels, Carruseles, Facebook, Shorts) */}
        {activeTab === 'marketing_studio' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Estudio de Marketing IA">
            <MarketingAiStudioView
              propertiesList={propertiesList}
              selectedProperty={selectedMarketingProperty || currentProperty}
              onSelectProperty={(prop) => setSelectedMarketingProperty(prop)}
              settings={settings}
              activeAdvisor={activeAdvisor}
            />
          </ErrorBoundary>
        )}

        {/* Tab Leads Meta Ads (CRM Autogestionado) */}
        {activeTab === 'leads_meta' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Leads Meta Ads">
            <MetaLeadsManager
              onViewActivityLog={(leadId) => {
                setActivityLeadFilter(leadId);
                setActiveTab('activity_log');
              }}
            />
          </ErrorBoundary>
        )}

        {/* Tab Activity Log (Supabase mensajes_conversacion) */}
        {activeTab === 'activity_log' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Historial de Actividad">
            <ActivityLogView initialLeadId={activityLeadFilter} />
          </ErrorBoundary>
        )}

        {/* Tab Red MLS & Fichas Compartibles */}
        {activeTab === 'fichas' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Red MLS & Fichas Compartibles">
            <div className="space-y-4">
              <MlsCatalogView
                properties={propertiesList}
                onSelectPropertyDetail={(prop) => {
                  if (prop?.id) {
                    setSelectedPropertyId(prop.id);
                    setActiveTab('captaciones');
                  }
                }}
                onDeleteProperty={(prop) => {
                  if (!canEditProperty(user, prop, settings)) {
                    showToast('Solo puede eliminar propiedades ingresadas por usted o asignadas por el Asesor Titular.');
                    return;
                  }
                  setPropertyToDelete(prop);
                }}
              />
            </div>
          </ErrorBoundary>
        )}

        {/* Tab Captaciones: Generador Rápido de Fichas Compartibles para Inmueble Activo */}
        {activeTab === 'captaciones' && currentProperty && (
          <section className="bg-[#0A0A0A] rounded-xl p-4 sm:p-5 shadow-sm border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share2 className="w-5 h-5 text-[#D4AF37]" />
                <div>
                  <h3 className="font-serif-luxury text-base font-normal text-white">
                    Generador Ficha Técnica & Collage HTML
                  </h3>
                  <p className="text-[11px] text-white/50">
                    Apta para abrirse en cualquier explorador web o enviarse por WhatsApp a otros asesores
                  </p>
                </div>
              </div>
              <span className="text-[10px] bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 px-2.5 py-1 rounded-full font-bold">
                100% Compatible Exploradores
              </span>
            </div>

            {/* Selector de Propiedad Activa para Ficha */}
            <div className="bg-[#121212] p-2.5 rounded-lg border border-white/5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Building className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <div className="truncate">
                  <span className="text-[10px] text-white/50 block font-mono">
                    PROPIEDAD SELECCIONADA ({currentProperty.ref})
                  </span>
                  <span className="text-xs font-semibold text-white truncate block">
                    {currentProperty.title} - ${currentProperty.priceUsd?.toLocaleString()} USD
                  </span>
                </div>
              </div>
              <span className="text-[11px] text-white/60 bg-white/5 px-2 py-0.5 rounded border border-white/5 shrink-0 font-mono">
                {currentProperty.galleryImages?.length || 1} fotos CRM
              </span>
            </div>

            {/* Switch Selector Táctil (3 Opciones: Marca & Asesor | Institucional | Colegaje MLS) */}
            <div className="p-1 bg-[#050505] rounded-lg border border-white/5 flex flex-col sm:flex-row items-stretch sm:items-center gap-1 text-center text-xs font-semibold">
              <button
                type="button"
                onClick={() => setFicheMode('branded')}
                className={`flex-1 py-2 px-2.5 rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  ficheMode === 'branded'
                    ? 'bg-[#D4AF37] text-black font-bold shadow-sm'
                    : 'text-white/50 hover:text-white hover:bg-white/5'
                }`}
                title="Opción 1: Ficha oficial con logo de marca, nombre del asesor a cargo, teléfono y correo electrónico"
              >
                <BadgeCheck className="w-4 h-4 shrink-0" />
                <span className="truncate">1. Marca & Asesor</span>
              </button>

              <button
                type="button"
                onClick={() => setFicheMode('agency_only')}
                className={`flex-1 py-2 px-2.5 rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  ficheMode === 'agency_only'
                    ? 'bg-[#00FF88] text-black font-bold shadow-sm'
                    : 'text-white/50 hover:text-white hover:bg-white/5'
                }`}
                title="Opción 2: Ficha institucional con logo de marca y contacto central de agencia"
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="truncate">2. Institucional</span>
              </button>

              <button
                type="button"
                onClick={() => setFicheMode('colegaje')}
                className={`flex-1 py-2 px-2.5 rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  ficheMode === 'colegaje' || ficheMode === 'whitelabel'
                    ? 'bg-[#38BDF8] text-black font-bold shadow-sm'
                    : 'text-white/50 hover:text-white hover:bg-white/5'
                }`}
                title="Opción 3: Ficha neutral para compartir con otros corredores sin logo de marca, sin correo y sin teléfono"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="truncate">3. Colegaje MLS (Sin Marca)</span>
              </button>
            </div>

            {/* Collage interactivo con las imágenes del CRM de esa propiedad */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-white/60">
                <span>Collage con imágenes del CRM:</span>
                <span className="text-[10px] font-medium text-[#D4AF37]">
                  {ficheMode === 'colegaje' || ficheMode === 'whitelabel'
                    ? 'Opción 3: Colegaje (Sin logo de marca, sin teléfono, sin correo)'
                    : ficheMode === 'agency_only'
                    ? 'Opción 2: Institucional (Logo y datos centrales de agencia)'
                    : 'Opción 1: Oficial (Logo de marca, asesor a cargo, teléfono y correo)'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 rounded-lg overflow-hidden h-24 bg-black border border-white/10">
                <div className="col-span-2 relative h-full">
                  <img
                    className="w-full h-full object-cover"
                    alt="Foto Principal"
                    src={allCurrentPhotos[0] || currentProperty.imageUrl}
                  />
                  <span className="absolute bottom-1 left-1 bg-black/80 text-white text-[8px] font-medium px-1.5 py-0.5 rounded border border-white/10">
                    Principal
                  </span>
                </div>
                <div className="relative h-full">
                  <img
                    className="w-full h-full object-cover"
                    alt="Interior 1"
                    src={allCurrentPhotos[1] || allCurrentPhotos[0] || currentProperty.imageUrl}
                  />
                  <span className="absolute bottom-1 left-1 bg-black/80 text-white text-[8px] font-medium px-1 py-0.5 rounded border border-white/10">
                    Foto 2
                  </span>
                </div>
                <div className="relative h-full">
                  <img
                    className="w-full h-full object-cover"
                    alt="Interior 2"
                    src={allCurrentPhotos[2] || allCurrentPhotos[1] || allCurrentPhotos[0] || currentProperty.imageUrl}
                  />
                  <span className="absolute bottom-1 left-1 bg-black/80 text-white text-[8px] font-medium px-1 py-0.5 rounded border border-white/10">
                    Foto 3
                  </span>
                </div>
              </div>
            </div>

            {/* Botones de Acción de Ficha (Ver, Descargar HTML, Copiar) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleOpenHtmlTab}
                disabled={isDownloadingHtml}
                className="bg-white/10 hover:bg-white/15 text-white py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/10 transition cursor-pointer"
                title="Abrir en nueva pestaña del navegador para verla en vivo"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Ver Ficha Web</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadHtml}
                disabled={isDownloadingHtml}
                className={`bg-white/10 hover:bg-white/15 text-white py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/10 transition cursor-pointer ${
                  isDownloadingHtml ? 'opacity-70 cursor-wait' : ''
                }`}
                title="Descargar archivo .HTML autónomo con todas las imágenes anexadas físicamente"
              >
                {isDownloadingHtml ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00FF88]" />
                    <span>Anexando fotos...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 text-[#00FF88]" />
                    <span>Descargar .HTML</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                  copySuccess
                    ? 'bg-[#00FF88]/20 text-[#00FF88] border-[#00FF88]/40'
                    : 'bg-white/5 hover:bg-white/10 text-white border-white/10'
                }`}
              >
                {copySuccess ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copySuccess ? '¡Enlace Copiado!' : 'Copiar Enlace'}</span>
              </button>
            </div>

            {/* Campo Enlace Rápido Copiable */}
            <div className="space-y-1">
              <label className="text-[11px] text-white/50 flex items-center justify-between font-normal">
                <span>
                  {ficheMode === 'colegaje' || ficheMode === 'whitelabel'
                    ? 'Enlace Modo Colegaje (Sin logo de marca, sin teléfono ni correo)'
                    : ficheMode === 'agency_only'
                    ? 'Enlace Institucional (Logo de marca y contacto central)'
                    : 'Enlace Oficial con Asesor (Logo de marca, asesor, teléfono y correo)'}
                </span>
                <span className="text-[#00FF88] font-medium">100% Autónomo en exploradores</span>
              </label>

              <div className="flex items-center gap-1.5 bg-[#050505] p-1.5 rounded-lg border border-white/10">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="bg-transparent text-[11px] text-white/80 w-full focus:outline-none truncate font-mono"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="text-[10px] px-2.5 py-1 rounded font-semibold shrink-0 bg-white/5 hover:bg-white/10 text-white border border-white/10 cursor-pointer"
                >
                  Copiar
                </button>
              </div>
            </div>

            {/* Disparo directo WhatsApp con Buscador Inteligente de Directorio y las 3 Modalidades */}
            <FicheClientWhatsAppDispatcher
              currentProperty={currentProperty}
              ficheMode={ficheMode}
              clientsList={clientsList}
              selectedShareClient={selectedShareClient}
              onSelectShareClient={setSelectedShareClient}
              whatsappPhone={whatsappPhone}
              onChangeWhatsappPhone={(val) => {
                setWhatsappPhone(val);
                if (selectedShareClient && val !== selectedShareClient.telefono) {
                  setSelectedShareClient(null);
                }
              }}
              currentBrandName={currentBrandName}
              advisorId={activeAdvisor?.id || 'agent-director'}
              advisorName={activeAdvisor?.name || 'Asesor Inmobiliario'}
              advisorPhone={activeAdvisor?.phoneWhatsapp || activeAdvisor?.phone}
              advisorEmail={activeAdvisor?.email || settings?.contactEmail}
              advisorRole={activeAdvisor?.role}
              agencyGeneralPhone={settings?.generalWhatsapp || activeAdvisor?.phoneWhatsapp || activeAdvisor?.phone}
              agencyContactEmail={settings?.contactEmail || activeAdvisor?.email}
              logoUrl={settings?.logoUrl}
              customDomain={settings?.customDomain}
              themeId={settings?.themeId}
              onOpenHtmlTab={handleOpenHtmlTab}
              onShowToast={showToast}
            />
          </section>
        )}

        {/* Tab 3: Mesa Bancaria & Comprador Calificado (Expediente y Documentación CCSS/CPA) */}
        {activeTab === 'leads' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Mesa Bancaria & Docs">
            <MesaBancariaPanel
              clients={clientsList}
              properties={propertiesList}
              preselectedClientId={selectedMesaClientId}
              onUpdateClient={async (updatedClient) => {
                if (updatedClient?.id) {
                  await updateClientRecord(updatedClient.id, updatedClient);
                  showToast(`Expediente bancario de ${updatedClient.nombre} actualizado con éxito.`);
                }
              }}
              onOpenNewClient={() => {
                setClientToEdit(null);
                setIsClientModalOpen(true);
              }}
            />
          </ErrorBoundary>
        )}

        {/* Tab 4: Métricas & Tráfico de Publicaciones */}
        {activeTab === 'metricas' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Métricas & Tráfico">
            <div className="space-y-6">
              {/* Selector de Modo de Métricas */}
              <div className="flex items-center justify-between flex-wrap gap-3 bg-[#111111] p-2 rounded-2xl border border-white/10 shadow-lg">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setMetricsSubView('traccion')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                      metricsSubView === 'traccion'
                        ? 'bg-[#D4AF37] text-black shadow-lg shadow-[#D4AF37]/20'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>🎯 Radar de Tracción & Telemetría (WhatsApp + Email)</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                      metricsSubView === 'traccion' ? 'bg-black text-[#D4AF37]' : 'bg-red-500 text-white'
                    }`}>
                      NUEVO
                    </span>
                  </button>

                  <button
                    onClick={() => setMetricsSubView('trafico')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                      metricsSubView === 'trafico'
                        ? 'bg-white/20 text-white shadow'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>📊 Tráfico Web & Visitas Globales</span>
                  </button>
                </div>
              </div>

              {metricsSubView === 'traccion' ? (
                <CrmPropertyTrackingAnalyticsView
                  clients={clientsList}
                  properties={safePropertiesList}
                  onOpenCalendarSchedule={() => {
                    setActiveTab('calendario');
                    showToast('Abriendo Calendario & Citas...');
                  }}
                  onSelectClient={(c) => {
                    setClientToEdit(c);
                    setIsClientModalOpen(true);
                  }}
                  onClientSaved={(savedClient) => {
                    if (!savedClient?.id) return;
                    setClientsList((prev) => {
                      const merged = deduplicateClients([
                        savedClient,
                        ...prev.filter((item) => item.id !== savedClient.id),
                      ]);
                      saveLocalClients(merged);
                      return merged;
                    });
                  }}
                />
              ) : (
                <AnalyticsDashboard clients={clientsList} properties={safePropertiesList} />
              )}
            </div>
          </ErrorBoundary>
        )}

        {/* Tab 7: Expedientes & Google Drive Integration */}
        {activeTab === 'drive' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Expedientes & Google Drive">
            <GoogleDriveManager targetPropertyName={currentProperty?.title} />
          </ErrorBoundary>
        )}

        {/* Tab 8: Identidad de Marca, Logotipo & Directorio de Agentes (Exclusivo Titular) */}
        {activeTab === 'marca' && isTitular && (
          <ErrorBoundary fallbackTitle="Inconveniente en Identidad de Marca & Agentes">
            <BrandIdentityManager />
          </ErrorBoundary>
        )}

        {/* Tab Independiente: Usuarios, Accesos & Código de Emergencia (Exclusivo Titular) */}
        {activeTab === 'usuarios_seguridad' && isTitular && (
          <ErrorBoundary fallbackTitle="Inconveniente en Usuarios, Accesos & Seguridad">
            <AdvisorAccessSecurityManager />
          </ErrorBoundary>
        )}

        {/* Tab Muro de Comunicación entre Asesores & Sección de Novedades */}
        {activeTab === 'muro_novedades' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Muro de Comunicación & Novedades">
            <CrmCommunicationWallView
              properties={safePropertiesList}
              onOpenPropertyInCrm={(propId) => {
                setSelectedPropertyId(propId);
                setActiveTab('captaciones');
              }}
              onPropertyNewsToggled={(propId, visible) => {
                const target = safePropertiesList.find((p) => p.id === propId);
                if (target && onUpdateProperty) {
                  onUpdateProperty({ ...target, mostrarEnNovedades: visible });
                }
              }}
              onNotify={(msg) => showToast(msg)}
            />
          </ErrorBoundary>
        )}

        {/* Tab 9: Conexión de Dominio Propio / Comprado (Exclusivo Titular) */}
        {activeTab === 'dominio' && isTitular && (
          <ErrorBoundary fallbackTitle="Inconveniente en Conexión de Dominio">
            <DomainManager />
          </ErrorBoundary>
        )}

        {/* Tab Blog & Artículos SEO (Multi-instancia Aislado, Exclusivo Titular) */}
        {activeTab === 'blog_seo' && isTitular && (
          <ErrorBoundary fallbackTitle="Inconveniente en Blog & Artículos SEO">
            <BlogManagerView
              properties={safePropertiesList}
              isHubSpotAvailable={false}
              onShowToast={(msg) => showToast(msg)}
            />
          </ErrorBoundary>
        )}

        {/* Tab 10: CMA Análisis Comparativo de Mercado */}
        {activeTab === 'cma' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Análisis Comparativo (CMA)">
            <CmaAnalysisModule properties={safePropertiesList} />
          </ErrorBoundary>
        )}

        {/* Tab Correo Gmail Oficial */}
        {activeTab === 'correo' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Módulo de Correo Gmail">
            <CrmEmailInboxModule properties={safePropertiesList} clients={clientsList} />
          </ErrorBoundary>
        )}

        {/* Tab Requerimientos de Colegas & Red con Terceros (Comisión Asignable) */}
        {activeTab === 'requerimientos_terceros' && (
          <ErrorBoundary fallbackTitle="Inconveniente en Requerimientos de Colegas">
            <ThirdPartyBrokerDemandsSubmodule onNotify={(msg) => showToast(msg)} />
          </ErrorBoundary>
        )}

        {/* Tab Submódulo: Captaciones Inactivas & Histórico Archivado (Papelera / Alquileres / Pausadas) */}
        {activeTab === 'captaciones_inactivas' && (
          <section className="space-y-4">
            {/* Cabecera & Cuota del Servidor */}
            <div className="bg-[#0A0A0A] rounded-xl p-4 sm:p-5 border border-white/10 shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                    <Archive className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-serif-luxury text-base sm:text-lg font-normal text-white">
                      Captaciones Inactivas & Histórico Archivado
                    </h2>
                    <p className="text-xs text-white/50 font-light">
                      Propiedades pausadas, alquiladas o retiradas del escaparate público web. Conservan el expediente, clientes y consultas vinculadas.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <span className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-mono font-semibold">
                    {inactivePropertiesList.length} en Archivo
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-semibold">
                    {safePropertiesList.length}/{MAX_PROPERTIES_CAPACITY} Activas
                  </span>
                </div>
              </div>

              {/* Barra de Búsqueda y Filtros de Inactivas */}
              <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5">
                <div className="relative flex-1 w-full">
                  <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={inactiveSearchTerm}
                    onChange={(e) => setInactiveSearchTerm(e.target.value)}
                    placeholder="Buscar por código (REF), título, ubicación, motivo o clientes vinculados..."
                    className="w-full bg-[#050505] text-xs text-white rounded-lg pl-9 pr-8 py-2 border border-white/10 outline-none focus:border-[#D4AF37]"
                  />
                  {inactiveSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setInactiveSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-white/40 font-light text-right shrink-0">
                  Total registradas: {inactivePropertiesList.length} captaciones
                </div>
              </div>
            </div>

            {/* Listado de Captaciones Inactivas */}
            {inactivePropertiesList.length === 0 ? (
              <div className="bg-[#0A0A0A] rounded-xl p-8 border border-white/10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-white/30">
                  <Archive className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-semibold text-white">No hay captaciones en archivo o papelera</h3>
                <p className="text-xs text-white/50 max-w-md mx-auto">
                  Todas sus captaciones están actualmente activas en el catálogo ({safePropertiesList.length}/{MAX_PROPERTIES_CAPACITY}). Si alquila una propiedad o desea retirar una temporalmente del portal público, muévala a inactivas para liberar cupo y conservar las consultas de clientes.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {inactivePropertiesList
                  .filter((p) => {
                    if (!inactiveSearchTerm) return true;
                    const q = inactiveSearchTerm.toLowerCase();
                    const refMatch = p.ref?.toLowerCase().includes(q);
                    const titleMatch = p.title?.toLowerCase().includes(q);
                    const locMatch = p.location?.toLowerCase().includes(q);
                    const reasonMatch = p.inactiveReason?.toLowerCase().includes(q);
                    const clientsMatch = p.clientesVinculados?.some((c) =>
                      c.nombre.toLowerCase().includes(q) || c.telefono.includes(q)
                    );
                    return Boolean(refMatch || titleMatch || locMatch || reasonMatch || clientsMatch);
                  })
                  .map((prop) => (
                    <div
                      key={prop.id}
                      className="bg-[#0A0A0A] border border-white/10 hover:border-amber-500/30 rounded-xl p-4 space-y-3 transition shadow-sm flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex gap-3">
                          <div className="w-20 h-20 rounded-lg overflow-hidden bg-black border border-white/10 shrink-0 relative">
                            {prop.imageUrl ? (
                              <img
                                src={prop.imageUrl}
                                alt={prop.title}
                                className="w-full h-full object-cover grayscale contrast-125 opacity-75"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-white/5 text-white/30">
                                <Building className="w-6 h-6" />
                              </div>
                            )}
                            <span className="absolute top-1 left-1 bg-amber-500/90 text-black text-[8px] font-bold px-1 rounded uppercase tracking-wider">
                              Inactiva
                            </span>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-mono text-[#D4AF37] font-semibold">{prop.ref}</span>
                              <span className="text-[11px] font-mono font-bold text-white">
                                ${prop.priceUsd?.toLocaleString()} USD
                              </span>
                            </div>
                            <h4 className="text-xs font-semibold text-white truncate" title={prop.title}>
                              {prop.title}
                            </h4>
                            <p className="text-[11px] text-white/50 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-[#D4AF37] shrink-0" />
                              <span>{prop.location} {prop.zone ? `(${prop.zone})` : ''}</span>
                            </p>
                            {prop.inactiveReason && (
                              <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-300">
                                <Info className="w-2.5 h-2.5" />
                                <span className="truncate">{prop.inactiveReason}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Metadatos de Expediente y Clientes Conservados */}
                        <div className="bg-[#050505] p-2.5 rounded-lg border border-white/5 flex items-center justify-between text-[11px]">
                          <div className="flex items-center gap-1.5 text-white/70">
                            <Users className="w-3.5 h-3.5 text-[#00FF88]" />
                            <span>
                              {prop.clientesVinculados?.length || 0} cliente(s) vinculados
                            </span>
                          </div>
                          <span className="text-[10px] text-white/40 font-mono">
                            {prop.inactivatedAt ? new Date(prop.inactivatedAt).toLocaleDateString('es-CR') : 'Archivada'}
                          </span>
                        </div>
                      </div>

                      {/* Acciones de Inactiva */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedInactiveProperty(prop);
                            setIsInactiveExpedienteOpen(true);
                          }}
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <FileText className="w-3 h-3 text-[#D4AF37]" />
                          <span>Expediente ({prop.clientesVinculados?.length || 0})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRestoreProperty(prop)}
                          className="py-1.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
                          title="Restaurar al catálogo activo y publicar de nuevo en la web pública"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Restaurar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`¿Está seguro de eliminar definitivamente la propiedad ${prop.ref} ("${prop.title}")? Esta acción es irreversible.`)) {
                              handleConfirmDeleteProperty(prop);
                            }
                          }}
                          className="py-1.5 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer"
                          title="Purgar y eliminar definitivamente de la base de datos"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Purgar</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>
        )}

        {/* Pie de Control & Aviso Deontológico */}
        <footer className="text-center py-4 space-y-1 font-light">
          <p className="text-[10px] text-white/40 uppercase tracking-widest font-medium">
            {settings.agencyName || 'Plataforma Inmobiliaria'} • Plataforma Ejecutiva Móvil & Web
          </p>
          <p className="text-[11px] text-white/30">
            Cumplimiento SUGEF 12-10 • Ley 8204 y Protocolo de Comisión Notarial en Costa Rica.
          </p>
        </footer>
          </div>
        </div>
      </main>

      {/* Floating Bottom Nav for CRM (Visible on mobile/tablet, sleek single row) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] text-white/40 shadow-[0_-8px_32px_rgba(0,0,0,0.95)]"
        id="crm-bottom-nav"
      >
        <div className="max-w-md mx-auto flex items-center justify-between gap-1 overflow-x-auto no-scrollbar py-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('resumen')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === 'resumen' ? 'text-[#D4AF37] font-semibold bg-[#D4AF37]/10' : 'hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span className="text-[9px] tracking-wider uppercase">Resumen</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('muro_novedades')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === 'muro_novedades' ? 'text-[#D4AF37] font-semibold bg-[#D4AF37]/10' : 'hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="text-[9px] tracking-wider uppercase">Muro</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('captaciones')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === 'captaciones' ? 'text-[#D4AF37] font-semibold bg-[#D4AF37]/10' : 'hover:text-white'
            }`}
          >
            <Building className="w-4 h-4" />
            <span className="text-[9px] tracking-wider uppercase">Captar</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cma')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === 'cma' ? 'text-[#D4AF37] font-semibold bg-[#D4AF37]/10' : 'hover:text-white'
            }`}
          >
            <Calculator className="w-4 h-4" />
            <span className="text-[9px] tracking-wider uppercase">CMA</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('directorio')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === 'directorio' ? 'text-[#D4AF37] font-semibold bg-[#D4AF37]/10' : 'hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span className="text-[9px] tracking-wider uppercase">Clientes</span>
          </button>

          {isTitular && (
          <button
            type="button"
            onClick={() => setActiveTab('solicitudes')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === 'solicitudes' ? 'text-[#D4AF37] font-semibold bg-[#D4AF37]/10' : 'hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span className="text-[9px] tracking-wider uppercase">Vender</span>
          </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('fichas')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === 'fichas' ? 'text-[#D4AF37] font-semibold bg-[#D4AF37]/10' : 'hover:text-white'
            }`}
          >
            <Share2 className="w-4 h-4" />
            <span className="text-[9px] tracking-wider uppercase">MLS</span>
          </button>

          {isTitular && (
          <button
            type="button"
            onClick={() => setActiveTab('marca')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === 'marca' ? 'text-[#D4AF37] font-semibold bg-[#D4AF37]/10' : 'hover:text-white'
            }`}
          >
            <Palette className="w-4 h-4 text-[#D4AF37]" />
            <span className="text-[9px] tracking-wider uppercase">Marca</span>
          </button>
          )}
        </div>
      </nav>

      {/* Document Preview Modal */}
      <DocPreviewModal
        document={selectedDoc}
        property={currentProperty}
        onClose={() => setSelectedDoc(null)}
      />

      {/* New Captation Modal */}
      <NewCaptationModal
        isOpen={isNewCaptationOpen}
        onClose={() => setIsNewCaptationOpen(false)}
        initialPrivateMode={newCaptationInitialPrivate}
        clients={clientsList}
        onAddProperty={async (prop) => {
          setCaptationVisibilityFilter('ALL');
          onAddProperty(prop);
          setSelectedPropertyId(prop.id);
          showToast(`Nueva captación "${prop.title}" guardada con éxito`);

          // Procesar alertas automáticas para clientes con criterios afines
          try {
            const alertRes = await processAutomatedAlertsForNewProperty(prop, clientsList);
            if (alertRes.matchedClientsCount > 0) {
              setTimeout(() => {
                showToast(
                  `🔔 Alertas automáticas: Se enviaron notificaciones a ${alertRes.matchedClientsCount} cliente(s) con criterios coincidentes.`
                );
              }, 1200);
            }
          } catch (e) {
            console.warn('Error al procesar alertas automáticas:', e);
          }
        }}
      />

      {/* Edit Captation Modal */}
      {editingProperty && editingProperty.id && (
        <CaptationEditModal
          key={`edit-${editingProperty.id}`}
          isOpen={isEditCaptationOpen}
          onClose={() => {
            setIsEditCaptationOpen(false);
            setEditingProperty(null);
          }}
          property={editingProperty}
          clients={clientsList}
          onSave={async (updated) => {
            await handleSaveEditedProperty(updated);
            setEditingProperty(updated);
          }}
          onDelete={(prop) => handleConfirmDeleteProperty(prop)}
          initialTab={editCaptationTab}
        />
      )}

      {/* Property Video Tour & Multimedia Manager Modal */}
      {currentProperty && currentProperty.id && (
        <PropertyVideoManagerModal
          key={`video-${currentProperty.id}`}
          isOpen={isVideoModalOpen}
          property={currentProperty}
          onClose={() => setIsVideoModalOpen(false)}
          onSave={(updatedProp) => {
            handleSaveEditedProperty(updatedProp);
            showToast('✓ Video tour actualizado y vinculado al carrusel multimedia.');
          }}
        />
      )}

      {/* Modal de Opciones para Retirar o Eliminar Propiedad */}
      {propertyToDelete && (
        <div className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121212] border border-amber-500/30 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-amber-400">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                <Archive className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h4 className="font-serif-luxury text-lg text-white font-normal">
                  Gestionar Salida de Captación
                </h4>
                <p className="text-xs text-white/50">
                  Seleccione el destino de la propiedad en el catálogo del CRM.
                </p>
              </div>
            </div>

            {/* Ficha básica */}
            <div className="bg-white/5 p-3 rounded-xl border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[#D4AF37] font-semibold">{propertyToDelete.ref}</span>
                <span className="text-white/60 font-mono">${propertyToDelete.priceUsd?.toLocaleString()} USD</span>
              </div>
              <p className="text-sm font-semibold text-white truncate">
                {propertyToDelete.title}
              </p>
              <p className="text-xs text-white/40 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#D4AF37]" />
                <span>{propertyToDelete.location} {propertyToDelete.zone ? `(${propertyToDelete.zone})` : ''}</span>
              </p>
            </div>

            {/* Opción 1: Mover a Inactivas (Recomendado) */}
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Archive className="w-3.5 h-3.5" />
                  Opción 1: Mover a Captaciones Inactivas (Recomendado)
                </span>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-mono">
                  Libera cupo del catálogo
                </span>
              </div>
              <p className="text-[11px] text-white/70 leading-relaxed font-light">
                La propiedad <strong>se retira de la web pública</strong> y libera espacio en su límite de captaciones activas (hasta 100+). Conserva su expediente, clientes y conversaciones vinculadas para poder <strong>restaurarla en cualquier momento</strong> (ideal si ya se alquiló o está en pausa).
              </p>
              <div className="space-y-1">
                <label className="text-[10px] text-white/50 uppercase tracking-wider block font-medium">
                  Motivo de Inactivación:
                </label>
                <select
                  value={inactiveReasonSelection}
                  onChange={(e) => setInactiveReasonSelection(e.target.value)}
                  className="w-full bg-[#050505] text-xs text-white border border-white/20 rounded-lg p-2 outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="Propiedad Alquilada temporalmente">Propiedad Alquilada temporalmente</option>
                  <option value="Propiedad Vendida / Cierre realizado">Propiedad Vendida / Cierre realizado</option>
                  <option value="Pausada a petición del Propietario">Pausada a petición del Propietario</option>
                  <option value="Retirada temporalmente del Escaparate Web">Retirada temporalmente del Escaparate Web</option>
                  <option value="Papelera / Descartada">Papelera / Descartada</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => handleMovePropertyToInactive(propertyToDelete, inactiveReasonSelection)}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-amber-950/30"
              >
                <Archive className="w-4 h-4" />
                <span>Mover a Captaciones Inactivas (Archivar)</span>
              </button>
            </div>

            {/* Opción 2: Eliminar Definitivamente */}
            <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5" />
                  Opción 2: Eliminar Definitivamente (Purgar)
                </span>
              </div>
              <p className="text-[11px] text-white/50 leading-relaxed font-light">
                Borra permanentemente la captación de la base de datos y memoria sin opción a restaurarla.
              </p>
              <button
                type="button"
                onClick={() => handleConfirmDeleteProperty(propertyToDelete)}
                className="w-full py-2 px-3 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/30 text-xs font-medium transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar Definitivamente</span>
              </button>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setPropertyToDelete(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Expediente de Captación Inactiva (Clientes Vinculados & Conversaciones) */}
      {isInactiveExpedienteOpen && selectedInactiveProperty && (
        <div className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121212] border border-amber-500/30 rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                  <Archive className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#D4AF37] font-semibold text-xs">{selectedInactiveProperty.ref}</span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                      INACTIVA
                    </span>
                  </div>
                  <h3 className="font-serif-luxury text-base sm:text-lg text-white font-normal">
                    {selectedInactiveProperty.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsInactiveExpedienteOpen(false);
                  setSelectedInactiveProperty(null);
                }}
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Ficha Resumen */}
            <div className="bg-[#050505] p-3 rounded-xl border border-white/5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
              <div>
                <span className="text-[10px] text-white/40 block">Precio</span>
                <span className="font-bold text-[#D4AF37]">${selectedInactiveProperty.priceUsd?.toLocaleString()} USD</span>
              </div>
              <div>
                <span className="text-[10px] text-white/40 block">Ubicación</span>
                <span className="text-white truncate block">{selectedInactiveProperty.location}</span>
              </div>
              <div>
                <span className="text-[10px] text-white/40 block">Motivo</span>
                <span className="text-amber-300 truncate block">{selectedInactiveProperty.inactiveReason || 'Archivada'}</span>
              </div>
              <div>
                <span className="text-[10px] text-white/40 block">Fecha Inactiva</span>
                <span className="text-white/60">
                  {selectedInactiveProperty.inactivatedAt ? new Date(selectedInactiveProperty.inactivatedAt).toLocaleDateString('es-CR') : '—'}
                </span>
              </div>
            </div>

            {/* Listado de Clientes y Consultas Vinculadas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#00FF88]" />
                  <span>Clientes y Consultas Vinculadas a Esta Propiedad ({selectedInactiveProperty.clientesVinculados?.length || 0})</span>
                </h4>
                <span className="text-[10px] text-white/40">Conservados aun si el cliente fue borrado del directorio</span>
              </div>

              {(!selectedInactiveProperty.clientesVinculados || selectedInactiveProperty.clientesVinculados.length === 0) ? (
                <div className="p-4 rounded-xl bg-white/5 border border-white/5 text-center text-xs text-white/40">
                  No hay registros de clientes vinculados previamente a esta captación.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {selectedInactiveProperty.clientesVinculados.map((cli: any, idx) => (
                    <div
                      key={cli.id || idx}
                      className="bg-[#050505] p-3 rounded-xl border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{cli.nombre}</span>
                          {cli.categoria && (
                            <span className="px-1.5 py-0.2 rounded bg-white/10 text-white/60 text-[9px]">
                              {cli.categoria}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-white/50">
                          <span>Tel: {cli.telefono}</span>
                          {cli.email && <span>{cli.email}</span>}
                          {cli.presupuestoMaximoUsd && (
                            <span className="text-[#D4AF37] font-mono">${cli.presupuestoMaximoUsd.toLocaleString()}</span>
                          )}
                        </div>
                        {cli.notas && <p className="text-[10px] text-white/40 italic">{cli.notas}</p>}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {cli.telefono && (
                          <a
                            href={buildWhatsAppUrl(cli.telefono, `Hola ${cli.nombre}, le contacto de ${currentBrandName} con relación a la propiedad ${selectedInactiveProperty.ref}.`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/30 transition"
                            title="WhatsApp al cliente"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {cli.telefono && (
                          <a
                            href={`tel:${cli.telefono}`}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white border border-white/10 transition"
                            title="Llamar"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Resumen de Conversaciones Históricas */}
            {selectedInactiveProperty.conversacionesResumen && selectedInactiveProperty.conversacionesResumen.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <MessageSquareQuote className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Histórico de Mensajes / Consultas ({selectedInactiveProperty.conversacionesResumen.length})</span>
                </h4>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {selectedInactiveProperty.conversacionesResumen.map((conv: any, idx) => (
                    <div key={idx} className="bg-[#050505] p-2.5 rounded-lg border border-white/5 text-xs space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-white/40">
                        <span className="font-semibold text-white/70">{conv.remitente || 'Consulta'}</span>
                        <span>{conv.fecha ? new Date(conv.fecha).toLocaleString('es-CR') : '—'}</span>
                      </div>
                      <p className="text-[11px] text-white/70">{conv.resumen}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Botones del Modal */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setIsInactiveExpedienteOpen(false);
                  setSelectedInactiveProperty(null);
                }}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition cursor-pointer"
              >
                Cerrar
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleRestoreProperty(selectedInactiveProperty);
                    setIsInactiveExpedienteOpen(false);
                    setSelectedInactiveProperty(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-lg shadow-emerald-900/30"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restaurar al Catálogo Activo</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Client Directory Modal (Create & Edit) */}
      <ClientModal
        key={clientToEdit?.id || (isClientModalOpen ? 'new-client' : 'closed')}
        isOpen={isClientModalOpen}
        onClose={() => {
          setIsClientModalOpen(false);
          setClientToEdit(null);
          const refreshed = deduplicateClients(getLocalClients());
          setClientsList(refreshed);
        }}
        onSave={handleSaveClient}
        onDelete={handleDeleteClient}
        clientToEdit={clientToEdit}
        propertiesList={propertiesList}
      />

      {/* Historial de Conversaciones del Lead (WhatsApp / Messenger) */}
      {conversationClient && (
        <LeadConversationModal
          client={conversationClient}
          onClose={() => setConversationClient(null)}
          onUpdateClient={(updated) => {
            setClientsList((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            setConversationClient(updated);
            updateClientRecord(updated.id, updated);
            showToast(`Conversación con ${updated.nombre} actualizada.`);
          }}
        />
      )}

      {/* Configuración & Simulador de Integración Meta (WhatsApp & Messenger Leads) */}
      {isMetaIntegrationOpen && (
        <MetaIntegrationModal
          clients={clientsList}
          onClose={() => setIsMetaIntegrationOpen(false)}
          onLeadCaptured={(newLead) => {
            setClientsList((prev) => {
              const withoutLead = prev.filter((c) => c.id !== newLead.id);
              const updated = [newLead, ...withoutLead];
              saveLocalClients(updated);
              return updated;
            });
            updateClientRecord(newLead.id, newLead);
            showToast(`¡Nuevo Lead captado de Meta! ${newLead.nombre} ingresado al CRM.`);
          }}
        />
      )}

      {/* Modal para Adjuntar y Subir Documento a Propiedad (Local o Google Drive) */}
      {currentProperty && (
        <PropertyAttachDocumentModal
          isOpen={isAttachDocModalOpen}
          property={currentProperty}
          targetDocument={attachDocTarget}
          onClose={() => {
            setIsAttachDocModalOpen(false);
            setAttachDocTarget(null);
          }}
          onDocumentAttached={handleDocumentAttached}
        />
      )}

      {/* Expediente Legal Completo / Vista Imprimible PDF y Compartir */}
      {currentProperty && (
        <PropertyLegalDossierModal
          isOpen={isDossierModalOpen}
          property={currentProperty}
          onClose={() => setIsDossierModalOpen(false)}
        />
      )}

      {/* Visor de Pantalla Completa & Zoom (Lightbox HD) para el CRM */}
      {currentProperty && (
        <ImageLightboxModal
          isOpen={isCrmLightboxOpen}
          items={allCurrentMedia.map((m) => ({
            url: m.url,
            title: currentProperty.title,
            type: m.type,
            videoType: m.videoType,
            youtubeId: m.youtubeId,
            thumbnailUrl: m.thumbnailUrl,
          }))}
          currentIndex={safeMediaIndex}
          onClose={() => setIsCrmLightboxOpen(false)}
          onIndexChange={(newIdx) => setCaptationPhotoIndex(newIdx)}
          title={currentProperty.title}
          subtitle={`CRM • REF: ${currentProperty.ref} • ${currentProperty.location}`}
        />
      )}
    </div>
  );
};
