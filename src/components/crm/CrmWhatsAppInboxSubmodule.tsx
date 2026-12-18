import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';

// Formateadores de fecha y hora ultra rápidos reutilizables a nivel de módulo (evitan instanciar Intl en cada mensaje)
const timeFormatterCR = new Intl.DateTimeFormat('es-CR', { hour: '2-digit', minute: '2-digit', hour12: true });
const dateFormatterCR = new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short' });
import {
  MessageCircle,
  MessageSquare,
  Flame,
  Snowflake,
  Sun,
  Sparkles,
  Zap,
  TrendingUp,
  Search,
  Filter,
  Plus,
  Send,
  UserCheck,
  CheckCircle2,
  Phone,
  Clock,
  MapPin,
  DollarSign,
  Home,
  Building,
  Check,
  ArrowRight,
  RefreshCw,
  Copy,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  SlidersHorizontal,
  ChevronRight,
  Bot,
  User,
  Trash2,
  QrCode,
  LayoutList,
  LayoutGrid,
  Columns3,
  Calendar,
  Layers,
  Share2,
  Tag,
  CheckCheck,
  ArrowDown,
  Users,
  Key,
  ShoppingBag,
  FileText,
  Edit3,
  Save,
  X,
} from 'lucide-react';
import {
  WhatsAppCapturedConversation,
  WhatsAppExtractedCustomerInfo,
  LeadTemperature,
  LeadPriorityLevel,
  CustomerOperationIntent,
  ClientRecord,
  Property,
  SalesFunnelStage,
  ColegajeFunnelStage,
} from '../../types';
import {
  subscribeWhatsAppConversations,
  saveWhatsAppConversation,
  deleteWhatsAppConversation,
  clearAllWhatsAppConversations,
  syncWhatsAppConversationToClient,
  extractCustomerInfoWithAI,
  SEED_WHATSAPP_CONVERSATIONS,
  excludeWhatsAppContact,
  classifyWhatsAppContact,
  isAdvisorProfileName,
  consolidateWhatsAppConversations,
  saveLocalWhatsAppConversations,
  getLocalWhatsAppConversations,
  unmarkDeletedConversation,
  isConversationDeleted,
  recordDeletedConversationId,
} from '../../services/whatsAppCaptureService';
import {
  updateClientRecord,
  getLocalClients,
  saveLocalClients,
  subscribeClients,
  isGenericClientName,
  normalizePhoneKey,
  deduplicateClients,
} from '../../services/clientDirectory';
import { buildWhatsAppUrl, openWhatsAppUrl } from '../../utils/phoneUtils';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';
import { WhatsAppAdvisorQrModal } from './whatsapp/WhatsAppAdvisorQrModal';

interface CrmWhatsAppInboxSubmoduleProps {
  onOpenClientModal?: (client: ClientRecord) => void;
  propertiesList?: Property[];
  onNavigateTab?: (tab: string) => void;
  targetClient?: ClientRecord | null;
  onClearTargetClient?: () => void;
  onDeleteClient?: (clientId: string) => Promise<void> | void;
}

const FUNNEL_STAGES: { id: SalesFunnelStage; label: string; color: string }[] = [
  { id: 'LEAD', label: '1. Lead Nuevo', color: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
  { id: 'CONTACTADO', label: '2. En Conversación', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  { id: 'VISITA_COORDINADA', label: '3. Visita Agendada', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  { id: 'NEGOCIACION', label: '4. En Negociación', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  { id: 'CIERRE', label: '5. En Cierre', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  { id: 'GANADA', label: '6. Venta Ganada', color: 'bg-green-500/20 text-green-300 border-green-500/30' },
  { id: 'PERDIDA', label: '7. Perdida', color: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
];

const normalizeSearch = (s?: string): string =>
  (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const cleanPhoneKey = (p?: string): string => {
  if (!p) return '';
  let d = String(p).replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('506') && d.endsWith('0')) d = d.slice(0, 11);
  return d;
};

export const matchClientToConv = (conv: WhatsAppCapturedConversation, client: ClientRecord): boolean => {
  if (!conv || !client) return false;

  const targetDigits = cleanPhoneKey(client.telefono);
  const cDigits = cleanPhoneKey(conv.clientTelefono);

  // 1. Coincidencia exacta de teléfono completo (números nacionales o internacionales)
  if (targetDigits && cDigits && targetDigits === cDigits) {
    return true;
  }

  // 2. Coincidencia por clientId explícito
  if (conv.clientId && client.id && String(conv.clientId).trim() === String(client.id).trim() && String(client.id).length >= 5) {
    return true;
  }

  const t8 = targetDigits.length >= 8 ? targetDigits.slice(-8) : '';
  const c8 = cDigits.length >= 8 ? cDigits.slice(-8) : '';

  // 3. Regla cardinal: Si ambos tienen números telefónicos de 8 dígitos y NO coinciden, NUNCA son la misma persona
  if (t8 && c8 && t8 !== c8) {
    return false;
  }

  // 4. Coincidencia estricta por los últimos 8 dígitos del teléfono
  if (t8 && c8 && t8 === c8) {
    return true;
  }

  // 5. Coincidencia por ID de conversación que contenga los dígitos telefónicos del cliente (ej: wa-live-50670184614 contiene 70184614)
  if (t8 && conv.id && conv.id.includes(t8)) {
    return true;
  }
  if (targetDigits.length >= 7 && conv.id && conv.id.includes(targetDigits)) {
    return true;
  }

  // 5. Coincidencia por nombre exacto completo (solo si ninguno tiene teléfono conflictivo y ambos nombres son reales)
  const cNorm = normalizeSearch(conv.clientNombre || (conv as any).nombre || (conv as any).contactName);
  const targetNorm = normalizeSearch(client.nombre);
  if (
    cNorm &&
    targetNorm &&
    cNorm.length >= 5 &&
    !isGenericClientName(cNorm) &&
    !isGenericClientName(targetNorm) &&
    !isAdvisorProfileName(cNorm) &&
    !isAdvisorProfileName(targetNorm)
  ) {
    if (cNorm === targetNorm && (!t8 || !c8)) {
      return true;
    }
  }

  return false;
};

export const buildSyntheticConvForClient = (client: ClientRecord, advisorName: string): WhatsAppCapturedConversation => {
  const rawTel = (client.telefono || '').replace(/\D/g, '');
  const newConvId = `conv_funnel_${client.id || rawTel || Date.now()}`;
  const contextDate = client.ultimoMovimientoEmbudo?.fechaHora || client.fechaActualizacion || client.fechaCreacion || new Date().toISOString();

  const messages: any[] = [];
  const seenTexts = new Set<string>();
  const propInterest = client.propertyTitle || client.inmuebleTitulo || client.inmuebleInteres || client.inmuebleId;

  const addMsg = (remitente: 'CLIENTE' | 'ASESOR', texto: string, rawTs?: any) => {
    const t = (texto || '').trim();
    if (!t) return;
    const sig = `${remitente}_${t.slice(0, 50)}`;
    if (seenTexts.has(sig)) return;
    seenTexts.add(sig);

    const ts = rawTs || contextDate;
    const dt = new Date(ts);
    const valid = !isNaN(dt.getTime());
    const hora = valid ? timeFormatterCR.format(dt) : '';
    const diaMes = valid ? dateFormatterCR.format(dt) : '';
    const legible = valid ? `${diaMes}, ${hora}` : '';

    messages.push({
      id: `msg_ext_${client.id || Date.now()}_${messages.length}`,
      remitente,
      sender: remitente === 'ASESOR' ? 'ASESOR' : 'CLIENT',
      senderName: remitente === 'ASESOR' ? (client.asesorResponsable || advisorName || 'Berman López') : client.nombre,
      texto: t,
      text: t,
      timestamp: valid ? dt.toISOString() : contextDate,
      dia: diaMes,
      hora: hora,
      fechaHoraLegible: legible,
      estado: remitente === 'ASESOR' ? 'ENTREGADO' : 'LEIDO',
    });
  };

  // 1. Historial previo de conversaciones si ya estaba registrado
  if (Array.isArray(client.historialConversaciones) && client.historialConversaciones.length > 0) {
    client.historialConversaciones.forEach((m) => {
      if (!m) return;
      const isOut = m.direccion === 'SALIENTE' || m.remitente === 'ASESOR';
      addMsg(isOut ? 'ASESOR' : 'CLIENTE', m.contenido || m.texto, m.timestamp);
    });
  }

  // 2. Extraer mensajes auténticos capturados en notasHistorial
  if (Array.isArray(client.notasHistorial) && client.notasHistorial.length > 0) {
    client.notasHistorial.forEach((n) => {
      if (!n || !n.texto) return;
      const txt = String(n.texto).trim();
      const nTs = n.fecha;

      // WhatsApp multi-line export: [hh:mm a. m., dd/mm/yyyy] Sender: text
      if (txt.includes('[') && txt.includes(']') && txt.includes(':')) {
        const regex = /\[([^\]]+)\]\s*([^:\n]+):\s*([^\n]+)/g;
        let match;
        let matchedAny = false;
        while ((match = regex.exec(txt)) !== null) {
          matchedAny = true;
          const sender = match[2].trim().toLowerCase();
          const content = match[3].trim();
          const isAdv = sender.includes('berman') || sender.includes('asesor') || sender.includes('agencia') || sender.includes('arquitectura');
          addMsg(isAdv ? 'ASESOR' : 'CLIENTE', content, nTs);
        }
        if (matchedAny) return;
      }

      // Single message: Registro inicial de WhatsApp [date]: "..." or Mensaje de WhatsApp: "..."
      const mSingle = txt.match(/(?:Registro inicial de WhatsApp|Mensaje de WhatsApp)(?:\s*\[([^\]]+)\])?:\s*"([^"]+)"/);
      if (mSingle && mSingle[2]) {
        addMsg('CLIENTE', mSingle[2].trim(), nTs);
        return;
      }

      // Diálogos en notas tipo Cliente: ... / Asesor: ...
      if (txt.includes('Cliente:') || txt.includes('Asesor:')) {
        for (const line of txt.split('\n')) {
          const l = line.trim();
          if (l.toLowerCase().startsWith('cliente:')) {
            addMsg('CLIENTE', l.slice(8).trim(), nTs);
          } else if (l.toLowerCase().startsWith('asesor:')) {
            addMsg('ASESOR', l.slice(7).trim(), nTs);
          }
        }
        return;
      }
    });
  }

  const isSyntheticNote = (txt: string, msgId?: string) => {
    const id = String(msgId || '').trim();
    if (id.startsWith('cli_msg_') || id.startsWith('syn_') || id.startsWith('msg_syn_')) return true;
    const low = String(txt || '').toLowerCase().trim();
    if (!low) return true;
    if (/^tipo:\s*[^|\n]+\|\s*zona:/i.test(String(txt || '').trim())) return true;
    return (
      low.includes('enriquecimiento automático de requerimientos') ||
      low.includes('enriquecimiento automatico de requerimientos') ||
      low.includes('contacto sincronizado automáticamente desde hubspot') ||
      low.includes('contacto sincronizado automaticamente desde hubspot') ||
      low.includes('calificado automáticamente por requerimientos') ||
      low.includes('calificado automaticamente por requerimientos') ||
      low.includes('calificado automaticamente al ingresar') ||
      low.includes('calificado automáticamente al ingresar') ||
      low.startsWith('prospecto registrado desde ') ||
      low.startsWith('📋 [perfil y requerimientos detectados]') ||
      low.startsWith('📊 [embudo actualizado]')
    );
  };

  // Filtrar mensajes sintéticos que pudieran venir de historial antiguo
  for (let i = messages.length - 1; i >= 0; i--) {
    if (isSyntheticNote(messages[i].texto, messages[i].id)) {
      messages.splice(i, 1);
    }
  }

  // NUNCA convertir client.notas, ultimoMovimientoEmbudo ni textos de sistema en mensajes falsos de WhatsApp.
  // Si el contacto aún no tiene mensajes reales de WhatsApp, messages queda vacío ([]).

  // Ordenar cronológicamente
  messages.sort((a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime());

  const lastMsg = messages[messages.length - 1];
  const lastTs = lastMsg?.timestamp || client.ultimoContacto || client.fechaActualizacion || client.fechaCreacion || contextDate;
  const lastDt = new Date(lastTs);
  const lastValid = !isNaN(lastDt.getTime());
  const finalHora = lastValid ? timeFormatterCR.format(lastDt) : '';
  const finalDiaMes = lastValid ? dateFormatterCR.format(lastDt) : '';
  const finalLegible = lastValid ? `${finalDiaMes}, ${finalHora}` : '';

  const primarySummary = lastMsg?.texto || 'Sin mensajes de WhatsApp registrados aún';

  return {
    id: newConvId,
    clientId: client.id,
    clientTelefono: client.telefono || '',
    clientNombre: client.nombre,
    nombreManual: true,
    agencyAdvisorName: client.asesorResponsable || advisorName || 'Director Inmobiliario',
    fechaCaptura: client.fechaCreacion || lastTs,
    ultimaActualizacion: lastTs,
    dia: finalDiaMes,
    hora: finalHora,
    fechaHoraLegible: finalLegible,
    estadoCrm: 'SINCRONIZADO',
    mensajes: messages,
    extraccion: {
      intencion: (client.divisionCrm === 'CLIENTE_VENDEDOR' ? 'VENTA' : client.divisionCrm === 'CLIENTE_BUSCANDO_ALQUILER' ? 'ALQUILER' : 'COMPRA') as any,
      intencionLabel: client.divisionCrm === 'CLIENTE_VENDEDOR' ? 'Propietario Vendedor (Captación)' : 'Cliente Comprador / Inversionista',
      tipoPropiedad: propInterest || 'Inmueble Comercial / Residencial',
      ubicacion: client.zonaDeseada || 'Costa Rica',
      presupuestoCompra: client.presupuesto || undefined,
      temperatura: { global: 'TIBIO', paraCompra: 'TIBIO', justificacion: 'Contacto derivado desde el Embudo de Ventas' },
      prioridad: { nivel: 'ALTA', score: 85, recomendacion: 'Revisar requerimientos y dar seguimiento inmediato' },
      detallesClave: {
        inmuebleAsociado: propInterest || '',
        etapaEmbudo: client.embudoVentaEtapa || client.salesFunnelStage || 'Lead Nuevo',
      },
      resumenEjecutivo: primarySummary,
    },
  };
};

export const CrmWhatsAppInboxSubmodule: React.FC<CrmWhatsAppInboxSubmoduleProps> = ({
  onOpenClientModal,
  propertiesList = [],
  onNavigateTab,
  targetClient,
  onClearTargetClient,
  onDeleteClient,
}) => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);
  const agencyWhatsappNumber = settings.generalWhatsapp || '50670255586';

  // Resolver cliente objetivo activo (pasado por props o respaldado en sessionStorage)
  const effectiveTargetClient = useMemo<ClientRecord | null>(() => {
    if (targetClient) return targetClient;
    try {
      if (typeof window !== 'undefined') {
        const stored = sessionStorage.getItem('crm_target_whatsapp_client');
        if (stored) return JSON.parse(stored);
      }
    } catch (_) {}
    return null;
  }, [targetClient]);

  const [conversations, setConversations] = useState<WhatsAppCapturedConversation[]>(() => {
    return getLocalWhatsAppConversations();
  });

  const [selectedConvId, setSelectedConvId] = useState<string>(() => {
    const local = getLocalWhatsAppConversations();
    if (effectiveTargetClient) {
      const matched = local.find((c) => matchClientToConv(c, effectiveTargetClient));
      if (matched) return matched.id;
    }
    return local[0]?.id || '';
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [filterPill, setFilterPill] = useState<'ALL' | 'REAL_WA' | 'LEADS' | 'ASESORES' | 'RECURRENTES' | 'HOT' | 'AI_ACTIVE' | 'HUMAN' | 'HANDOFF'>('ALL');
  const [sortBy, setSortBy] = useState<'prioridad' | 'fecha' | 'presupuesto'>('fecha');

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isUserScrolledUpRef = useRef<boolean>(false);
  const [showScrollBottomPill, setShowScrollBottomPill] = useState(false);
  const prevMsgCountRef = useRef<number>(0);
  const prevConvIdRef = useRef<string | null>(null);

  // Modals
  const [isCaptureModalOpen, setIsCaptureModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [pasteChatText, setPasteChatText] = useState('');
  const [manualClientName, setManualClientName] = useState('');
  const [manualClientPhone, setManualClientPhone] = useState('');
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [newReplyMessage, setNewReplyMessage] = useState('');
  const [notification, setNotification] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [globalBotMode, setGlobalBotMode] = useState<'SILENT_LISTENER' | 'AUTO_REPLY'>('SILENT_LISTENER');
  const [isUpdatingBotMode, setIsUpdatingBotMode] = useState(false);
  const [baileysLiveStatus, setBaileysLiveStatus] = useState<string>('CHECKING');

  useEffect(() => {
    let active = true;
    const checkStatus = () => {
      fetch('/api/whatsapp/engine/status')
        .then((r) => r.json())
        .then((d) => {
          if (active && d?.status) setBaileysLiveStatus(String(d.status).toUpperCase());
        })
        .catch(() => {
          if (active) setBaileysLiveStatus('DISCONNECTED');
        });
    };
    checkStatus();
    const t = setInterval(checkStatus, 15000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [isQrModalOpen]);

  // Edición manual rápida en ficha lateral (Nombre, Asesor Responsable, Cédula, Presupuesto, Zona, Notas)
  const [isInlineEditingContact, setIsInlineEditingContact] = useState(false);
  const [editContactName, setEditContactName] = useState('');
  const [editContactAdvisor, setEditContactAdvisor] = useState('');
  const [editContactCedula, setEditContactCedula] = useState('');
  const [editContactBudget, setEditContactBudget] = useState('');
  const [editContactZone, setEditContactZone] = useState('');
  const [editContactNotes, setEditContactNotes] = useState('');
  const [isSavingInlineEdit, setIsSavingInlineEdit] = useState(false);

  const inboxAdvisorOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: { name: string; role?: string }[] = [];
    const addOpt = (n?: string, r?: string) => {
      const clean = (n || '').trim();
      if (!clean) return;
      const k = clean.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      opts.push({ name: clean, role: r });
    };
    if (Array.isArray(settings?.agents)) {
      settings.agents.forEach((ag) => addOpt(ag?.name, ag?.role));
    }
    addOpt(activeAdvisor?.name, activeAdvisor?.role);
    addOpt(editContactAdvisor);
    addOpt('Director Inmobiliario', 'Dirección');
    return opts;
  }, [settings?.agents, activeAdvisor?.name, activeAdvisor?.role, editContactAdvisor]);

  // Auto-scroll exclusivo del contenedor de chat (sin alterar el scroll de la ventana ni saltos indeseados)
  const scrollToBottom = (behavior: ScrollBehavior = 'auto') => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior,
      });
    }
  };

  const handleChatContainerScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    // Si el usuario subió más de 80px desde el fondo, respetamos su lectura manual y no forzamos scroll
    const isUp = el.scrollHeight - el.scrollTop - el.clientHeight > 80;
    isUserScrolledUpRef.current = isUp;
    setShowScrollBottomPill((prev) => (prev !== isUp ? isUp : prev));
  }, []);

  // Directorio local de clientes para enriquecimiento de nombres y clasificaciones en tiempo real
  const [directoryClients, setDirectoryClients] = useState<ClientRecord[]>(() => getLocalClients());
  const lastClientSigRef = useRef<string>('');

  useEffect(() => {
    const unsub = subscribeClients((list) => {
      if (Array.isArray(list)) {
        const sig = `${list.length}_${list[0]?.id || ''}_${list[0]?.edicionManualAt || ''}_${list[list.length - 1]?.id || ''}`;
        if (sig !== lastClientSigRef.current) {
          lastClientSigRef.current = sig;
          setDirectoryClients(list);
        }
      }
    });
    return () => unsub();
  }, []);

  // Índices Map ultra rápidos O(1) del Directorio de Clientes para eliminar bucles N x M
  const clientLookups = useMemo(() => {
    const byId = new Map<string, ClientRecord>();
    const byPhone8 = new Map<string, ClientRecord>();
    const byCleanPhone = new Map<string, ClientRecord>();
    const byExactName = new Map<string, ClientRecord>();

    (directoryClients || []).forEach((cli) => {
      if (!cli || !cli.id) return;
      byId.set(String(cli.id).trim(), cli);

      const pk = cleanPhoneKey(cli.telefono);
      if (pk) {
        byCleanPhone.set(pk, cli);
        if (pk.length >= 8) {
          byPhone8.set(pk.slice(-8), cli);
        }
      }

      const n = normalizeSearch(cli.nombre);
      if (
        n &&
        n.length >= 5 &&
        !isGenericClientName(n) &&
        !isAdvisorProfileName(n)
      ) {
        byExactName.set(n, cli);
      }
    });

    return { byId, byPhone8, byCleanPhone, byExactName };
  }, [directoryClients]);

  // Buscador O(1) instantáneo de cliente vinculado a conversación
  const findClientForConvFast = useCallback(
    (conv: WhatsAppCapturedConversation): ClientRecord | undefined => {
      if (!conv) return undefined;

      // 1. Coincidencia por clientId explícito
      if (conv.clientId && clientLookups.byId.has(String(conv.clientId).trim())) {
        return clientLookups.byId.get(String(conv.clientId).trim());
      }

      // 2. Coincidencia estricta por los últimos 8 dígitos del teléfono
      const cPk = cleanPhoneKey(conv.clientTelefono);
      const c8 = cPk.length >= 8 ? cPk.slice(-8) : '';
      if (c8 && clientLookups.byPhone8.has(c8)) {
        return clientLookups.byPhone8.get(c8);
      }

      // 3. Coincidencia si el conv.id contiene los 8 dígitos telefónicos (ej: wa-live-50670184614)
      if (conv.id) {
        const match = conv.id.match(/\d{8,}$/);
        if (match) {
          const id8 = match[0].slice(-8);
          if (clientLookups.byPhone8.has(id8)) {
            return clientLookups.byPhone8.get(id8);
          }
        }
      }

      // 4. Coincidencia por nombre exacto normalizado
      const cNorm = normalizeSearch(conv.clientNombre || (conv as any).nombre || (conv as any).contactName);
      if (cNorm && !c8 && clientLookups.byExactName.has(cNorm)) {
        return clientLookups.byExactName.get(cNorm);
      }

      return undefined;
    },
    [clientLookups]
  );

  // Helper de resolución de contacto, clasificación y exclusión de Familia/Amigos
  const computeContactInfo = useCallback(
    (conv: WhatsAppCapturedConversation, matchedClient?: ClientRecord) => {
      const digits = cleanPhoneKey(conv.clientTelefono);
      const digits8 = digits.length >= 8 ? digits.slice(-8) : digits;

      const isAdvisor = Boolean(
        (matchedClient?.categoria === 'ASESOR_INMOBILIARIO' ||
        matchedClient?.rolContacto === 'ASESOR_COMISION' ||
        matchedClient?.esAsesorExterno ||
        conv.extraccion?.intencion === 'COLEGAJE') &&
        (!conv.clasificacionManual && !matchedClient?.clasificacionManual || conv.extraccion?.intencion === 'COLEGAJE')
      );

      const isFamily = Boolean(
        matchedClient?.categoria === 'FAMILIAR_O_AMIGO' ||
        matchedClient?.rolContacto === 'FAMILIA_AMIGO' ||
        matchedClient?.notas?.toLowerCase().includes('#excluir_whatsapp')
      );

      const isClientSaved = Boolean(matchedClient && !isAdvisor && !isFamily);
      const msgCount = conv.mensajes?.length || 0;
      const isRecurrent = msgCount >= 5 || isClientSaved || isAdvisor;

      let classification: 'ASESOR' | 'LEAD_NUEVO' | 'CLIENTE_GUARDADO' | 'FAMILIA_AMIGO' = 'LEAD_NUEVO';
      if (isFamily) classification = 'FAMILIA_AMIGO';
      else if (isAdvisor) classification = 'ASESOR';
      else if (isClientSaved) classification = 'CLIENTE_GUARDADO';

      const fallbackName = digits8.length >= 8 ? `Prospecto +506 ${digits8}` : `Lead +${digits}`;
      const candidateClientName = matchedClient?.nombre?.trim() || '';
      const candidateConvName = (conv.clientNombre || (conv as any).nombre || (conv as any).contactName || '').trim();

      const clientHasManualName = Boolean(matchedClient?.nombreManual && candidateClientName && !isGenericClientName(candidateClientName));
      const convHasManualName = Boolean(conv.nombreManual && candidateConvName && !isGenericClientName(candidateConvName));
      const convHasRealName = Boolean(candidateConvName && !isGenericClientName(candidateConvName) && !isAdvisorProfileName(candidateConvName));
      const clientHasRealName = Boolean(candidateClientName && !isGenericClientName(candidateClientName) && !isAdvisorProfileName(candidateClientName));

      const clientDigits = cleanPhoneKey(matchedClient?.telefono);
      const phoneStrictlyMatches = Boolean(
        digits8.length === 8 &&
        clientDigits.length >= 8 &&
        clientDigits.slice(-8) === digits8
      );

      let resolvedName = fallbackName;
      if (clientHasManualName && phoneStrictlyMatches) {
        resolvedName = candidateClientName;
      } else if (convHasManualName) {
        resolvedName = candidateConvName;
      } else if (convHasRealName) {
        // Prioridad máxima al nombre real de la conversación para no sobrescribir contactos arbitrariamente
        resolvedName = candidateConvName;
      } else if (clientHasRealName && phoneStrictlyMatches) {
        resolvedName = candidateClientName;
      } else if (candidateConvName && !isGenericClientName(candidateConvName)) {
        resolvedName = candidateConvName;
      }

      const advisorName = matchedClient?.asesorResponsable || conv.agencyAdvisorName || activeAdvisor.name || 'Director Inmobiliario';

      return {
        name: resolvedName,
        advisorName,
        classification,
        isAdvisor,
        isFamily,
        isClientSaved,
        isRecurrent,
        matchedClient,
      };
    },
    [activeAdvisor.name]
  );

  // Abrir ficha o expediente del contacto en el Directorio CRM
  const handleOpenContactDossier = async (conv?: WhatsAppCapturedConversation | null) => {
    const currentConv = conv || selectedConv;
    if (!currentConv) return;

    let linkedClient = directoryClients.find((c) => matchClientToConv(currentConv, c));

    if (!linkedClient) {
      try {
        linkedClient = await syncWhatsAppConversationToClient(currentConv);
      } catch (_) {}
    }

    if (linkedClient && onOpenClientModal) {
      onOpenClientModal(linkedClient);
    } else if (onNavigateTab) {
      onNavigateTab('directorio');
    }
  };

  // Cargar y sincronizar modo global del bot al iniciar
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
            ? '🔇 Copiloto Silencioso: Prohibido enviar respuestas, seguimientos o recordatorios. La IA solo captura conversaciones, actualiza el embudo y agenda citas cuando tú confirmas día y hora.'
            : '🤖 Piloto Automático: El bot responderá automáticamente los mensajes de WhatsApp.'
        );
      }
    } catch (e) {
      showToast('No se pudo cambiar el modo del bot.');
    } finally {
      setIsUpdatingBotMode(false);
    }
  };

  const handleExcludeFamilyFriend = async (conv: WhatsAppCapturedConversation) => {
    const phone = conv.clientTelefono;
    const info = getContactInfo(conv);
    const name = info.name || conv.clientNombre;
    const confirmMsg = `¿Deseas excluir a "${name}" (${phone}) de las capturas de WhatsApp?\n\nAl clasificarlo como Familia o Amigo, sus conversaciones se eliminarán del CRM y se evitará cualquier captura futura para proteger la privacidad personal.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await excludeWhatsAppContact(phone, 'FAMILIA_AMIGO');
      setConversations((prev) => prev.filter((c) => c.id !== conv.id && c.clientTelefono !== phone));
      showToast(`🛡️ Contacto excluido de capturas CRM: ${name}`);
    } catch (_) {
      showToast('Error al procesar exclusión.');
    }
  };

  const handleQuickClassify = async (conv: WhatsAppCapturedConversation, role: 'ASESOR' | 'LEAD' | 'PROPIETARIO' | 'INQUILINO' | 'COMPRADOR') => {
    try {
      const roleLabels: Record<string, string> = {
        ASESOR: 'Asesor Colega',
        PROPIETARIO: 'Propietario Vendedor (Captación)',
        INQUILINO: 'Cliente Buscando Alquiler (Inquilino)',
        COMPRADOR: 'Cliente Comprador',
        LEAD: 'Cliente Comprador',
      };

      // 1. Actualizar inmediatamente la conversación local
      const updatedConv: WhatsAppCapturedConversation = {
        ...conv,
        clasificacionManual: true,
        extraccion: {
          ...conv.extraccion,
          intencion: (role === 'ASESOR' ? 'COLEGAJE' :
                     role === 'PROPIETARIO' ? 'VENTA' :
                     role === 'INQUILINO' ? 'ALQUILER' : 'COMPRA') as any,
          intencionLabel: roleLabels[role] || 'Cliente Comprador',
        },
      };

      // 2. Actualizar inmediatamente el cliente en el directorio local de clientes
      const digits = (conv.clientTelefono || '').replace(/\D/g, '');
      const digits8 = digits.length >= 8 ? digits.slice(-8) : digits;
      const localList = getLocalClients();
      const clientIdx = localList.findIndex((c) => {
        const cPhone = (c.telefono || '').replace(/\D/g, '');
        const c8 = cPhone.length >= 8 ? cPhone.slice(-8) : cPhone;
        return (c8.length >= 8 && c8 === digits8) || (cPhone && cPhone === digits);
      });

      if (clientIdx >= 0) {
        const cl = { ...localList[clientIdx] };
        cl.clasificacionManual = true;
        if (role === 'ASESOR') {
          cl.categoria = 'ASESOR_INMOBILIARIO';
          cl.rolContacto = 'ASESOR_COMISION';
          cl.divisionCrm = 'ASESOR_COLEGA';
          cl.esAsesorExterno = true;
        } else if (role === 'PROPIETARIO') {
          cl.categoria = 'PROPIETARIO_VENDIENDO';
          cl.rolContacto = 'PROPIETARIO';
          cl.divisionCrm = 'CLIENTE_VENDEDOR';
          cl.esAsesorExterno = false;
          if (!cl.captacionFunnelStage) cl.captacionFunnelStage = 'CAPTACION_NUEVA';
        } else if (role === 'INQUILINO') {
          cl.categoria = 'CLIENTE_BUSCANDO_ALQUILER';
          cl.rolContacto = 'INQUILINO';
          cl.divisionCrm = 'CLIENTE_BUSCANDO_ALQUILER';
          cl.esAsesorExterno = false;
        } else {
          cl.categoria = 'CLIENTE_COMPRADOR';
          cl.rolContacto = 'COMPRADOR';
          cl.divisionCrm = 'CLIENTE_COMPRADOR';
          cl.esAsesorExterno = false;
        }
        localList[clientIdx] = cl;
        saveLocalClients(localList);
        setDirectoryClients([...localList]);
      }

      // 3. Persistir conversaciones en local y estado React
      setConversations((prev) => {
        const next = prev.map((c) => (c.id === conv.id ? updatedConv : c));
        saveLocalWhatsAppConversations(next);
        return next;
      });

      // 4. Notificar al backend de Node / Express
      await classifyWhatsAppContact(conv.clientTelefono, role);
      showToast(`✓ Contacto clasificado como ${roleLabels[role] || role}.`);
    } catch (_) {
      showToast('Error al actualizar clasificación.');
    }
  };

  const lastConvSigRef = useRef<string>('');
  useEffect(() => {
    const unsub = subscribeWhatsAppConversations((list) => {
      const safeList = Array.isArray(list) ? list.filter((c) => Boolean(c && c.id && !isConversationDeleted(c.id, c.clientTelefono))) : [];
      const sig = `${safeList.length}_${safeList[0]?.id || ''}_${safeList[0]?.ultimaActualizacion || ''}_${safeList[0]?.mensajes?.length || 0}`;
      if (sig === lastConvSigRef.current) return;
      lastConvSigRef.current = sig;

      setConversations((prev) => {
        return consolidateWhatsAppConversations([...prev, ...safeList]);
      });
      setSelectedConvId((prev) => {
        if (!prev && safeList.length > 0) {
          return safeList[0].id;
        }
        return prev;
      });
    });
    return () => unsub();
  }, []);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  const formattedDateCacheRef = useRef<Map<string, string>>(new Map());
  const formatMessageDateTime = (msgOrTimestamp?: any) => {
    if (!msgOrTimestamp) return '';

    // Si ya viene formateado con fecha y hora legible (ej: "23 nov, 01:21 p. m." o "Hoy, 01:21 p. m.")
    if (typeof msgOrTimestamp === 'object' && typeof msgOrTimestamp.fechaHoraLegible === 'string') {
      const fhl = msgOrTimestamp.fechaHoraLegible.trim();
      const isStaticTag = /^(inicial|expediente|nota|embudo|historial|reciente|s[aá]bado|domingo|lunes|martes|mi[eé]rcoles|jueves|viernes)$/i.test(fhl);
      if (!isStaticTag && (fhl.includes(':') || fhl.includes(','))) {
        return fhl;
      }
    }

    // Obtener la fecha/timestamp ISO o milisegundos
    let iso = typeof msgOrTimestamp === 'string'
      ? msgOrTimestamp
      : (msgOrTimestamp.timestamp || msgOrTimestamp.fechaHora || msgOrTimestamp.fecha || msgOrTimestamp.created_at);

    if (!iso && typeof msgOrTimestamp === 'object') {
      if (msgOrTimestamp.dia && msgOrTimestamp.hora) {
        return `${msgOrTimestamp.dia}, ${msgOrTimestamp.hora}`;
      }
    }
    if (!iso) return '';

    const cached = formattedDateCacheRef.current.get(String(iso));
    if (cached) return cached;

    const d = new Date(iso);
    const time = d.getTime();
    if (isNaN(time)) {
      if (typeof iso === 'string' && iso.includes(':')) return iso;
      return '';
    }

    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();

    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = d.toDateString() === yesterday.toDateString();

    const horaStr = timeFormatterCR.format(d);
    let res = '';
    if (isToday) {
      res = `Hoy, ${horaStr}`;
    } else if (isYesterday) {
      res = `Ayer, ${horaStr}`;
    } else {
      const diaMes = dateFormatterCR.format(d);
      res = `${diaMes}, ${horaStr}`;
    }
    if (formattedDateCacheRef.current.size > 1000) {
      formattedDateCacheRef.current.clear();
    }
    formattedDateCacheRef.current.set(String(iso), res);
    return res;
  };

  // 🌟 Unificación integral ultra-optimizada: Conversaciones reales + Leads del Embudo sin bucles N x M
  const unifiedConversations = useMemo<WhatsAppCapturedConversation[]>(() => {
    const list: WhatsAppCapturedConversation[] = [];
    const seenPhones = new Set<string>();
    const seenIds = new Set<string>();
    const seenClientIds = new Set<string>();

    const isSyntheticMsg = (m: any): boolean => {
      if (!m) return true;
      const id = String(m.id || '').trim();
      if (id.startsWith('cli_msg_') || id.startsWith('syn_') || id.startsWith('msg_syn_')) return true;
      const txt = String(m.texto || m.contenido || '').trim();
      const low = txt.toLowerCase();
      if (!low) return true;
      if (/^tipo:\s*[^|\n]+\|\s*zona:/i.test(txt)) return true;
      return (
        low.includes('enriquecimiento automático de requerimientos') ||
        low.includes('enriquecimiento automatico de requerimientos') ||
        low.includes('contacto sincronizado automáticamente desde hubspot') ||
        low.includes('contacto sincronizado automaticamente desde hubspot') ||
        low.includes('calificado automáticamente por requerimientos') ||
        low.includes('calificado automaticamente por requerimientos') ||
        low.includes('calificado automaticamente al ingresar') ||
        low.includes('calificado automáticamente al ingresar') ||
        low.startsWith('prospecto registrado desde ') ||
        low.startsWith('📋 [perfil y requerimientos detectados]') ||
        low.startsWith('📊 [embudo actualizado]')
      );
    };

    // 1. Agregar conversaciones capturadas reales (servidor / Baileys / local) — purgando mensajes sintéticos
    (conversations || []).forEach((c) => {
      if (!c || !c.id) return;
      if (isConversationDeleted(c.id, c.clientTelefono)) return;

      const matchedClient = findClientForConvFast(c);
      const cleanRealMsgs = (Array.isArray(c.mensajes) ? c.mensajes : []).filter((m) => !isSyntheticMsg(m));

      // Fusionar historial real guardado en el expediente del cliente asociado (para continuidad de seguimiento)
      if (matchedClient && Array.isArray(matchedClient.historialConversaciones) && matchedClient.historialConversaciones.length > 0) {
        const seenKeys = new Set(cleanRealMsgs.map((m) => m.id || `${m.remitente}_${String(m.texto || '').trim().slice(0, 80)}`));
        for (const h of matchedClient.historialConversaciones) {
          if (!h || isSyntheticMsg(h)) continue;
          const rem: 'CLIENTE' | 'ASESOR' = h.direccion === 'SALIENTE' || h.remitente === 'ASESOR' ? 'ASESOR' : 'CLIENTE';
          const txt = String(h.contenido || h.texto || '').trim();
          const k = h.id || `${rem}_${txt.slice(0, 80)}`;
          if (!seenKeys.has(k)) {
            cleanRealMsgs.push({
              id: h.id || `hist_${matchedClient.id}_${cleanRealMsgs.length}`,
              remitente: rem,
              texto: txt,
              timestamp: h.timestamp || new Date().toISOString(),
              estado: rem === 'ASESOR' ? 'ENTREGADO' : 'LEIDO',
            });
            seenKeys.add(k);
          }
        }
        cleanRealMsgs.sort((a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime());
      }

      // Si era una conversación fantasma sin ningún mensaje real de WhatsApp, omitirla aquí
      if (cleanRealMsgs.length === 0) return;

      const lastReal = cleanRealMsgs[cleanRealMsgs.length - 1];
      let enriched: WhatsAppCapturedConversation = {
        ...c,
        mensajes: cleanRealMsgs,
        ...(lastReal?.timestamp ? { ultimaActualizacion: lastReal.timestamp } : {}),
      };
      if (matchedClient) {
        const cPhone8 = cleanPhoneKey(c.clientTelefono).slice(-8);
        const cliPhone8 = cleanPhoneKey(matchedClient.telefono).slice(-8);
        const phoneStrictlyMatches = cPhone8.length === 8 && cliPhone8.length === 8 && cPhone8 === cliPhone8;

        if (phoneStrictlyMatches && !enriched.clientId) enriched.clientId = matchedClient.id;
        if (matchedClient.id) seenClientIds.add(String(matchedClient.id).trim());

        const currentNameIsGeneric = !enriched.clientNombre || isGenericClientName(enriched.clientNombre);
        if (phoneStrictlyMatches && matchedClient.nombre && (currentNameIsGeneric || (matchedClient.nombreManual && !isGenericClientName(matchedClient.nombre)))) {
          enriched.clientNombre = matchedClient.nombre;
          if (matchedClient.nombreManual) enriched.nombreManual = true;
        }
      }

      list.push(enriched);
      seenIds.add(enriched.id);
      if (enriched.clientId) seenClientIds.add(String(enriched.clientId).trim());
      const pk = cleanPhoneKey(enriched.clientTelefono);
      const pk8 = pk.length >= 8 ? pk.slice(-8) : pk;
      if (pk8) seenPhones.add(pk8);
    });

    // 2. Para CADA cliente del directorio/embudo: verificación instantánea O(1) con Sets
    (directoryClients || []).forEach((client) => {
      if (!client || !client.id) return;
      if (isConversationDeleted(client.id, client.telefono)) return;
      if (seenClientIds.has(String(client.id).trim())) return;

      const cPhone = cleanPhoneKey(client.telefono);
      const c8 = cPhone.length >= 8 ? cPhone.slice(-8) : cPhone;
      if (c8 && seenPhones.has(c8)) {
        return; // Ya existe una conversación real capturada para este teléfono!
      }

      const synthetic = buildSyntheticConvForClient(client, activeAdvisor?.name || 'Director Inmobiliario');
      list.push(synthetic);
      seenIds.add(synthetic.id);
      seenClientIds.add(String(client.id).trim());
      if (c8) seenPhones.add(c8);
    });

    return list;
  }, [conversations, directoryClients, activeAdvisor?.name, findClientForConvFast]);

  // Mapa de caché O(1) de información enriquecida para evitar re-computaciones en cada render y scroll
  const contactInfoMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeContactInfo>>();
    (unifiedConversations || []).forEach((c) => {
      if (c && c.id) {
        map.set(c.id, computeContactInfo(c, findClientForConvFast(c)));
      }
    });
    return map;
  }, [unifiedConversations, findClientForConvFast, computeContactInfo]);

  const getContactInfo = useCallback(
    (conv: WhatsAppCapturedConversation) => {
      if (!conv || !conv.id) return computeContactInfo(conv, undefined);
      const cached = contactInfoMap.get(conv.id);
      if (cached) return cached;
      return computeContactInfo(conv, findClientForConvFast(conv));
    },
    [contactInfoMap, computeContactInfo, findClientForConvFast]
  );

  const realWhatsAppCount = useMemo(() => {
    return (unifiedConversations || []).filter((c) => !c.id.startsWith('conv_funnel_') && (c.mensajes?.length || 0) > 0).length;
  }, [unifiedConversations]);

  const lastTargetClientRef = useRef<string | null>(null);

  // Orientar y sincronizar chat de referencia cuando se solicita desde el Embudo de Ventas (targetClient)
  useEffect(() => {
    if (!effectiveTargetClient) return;
    const targetKey = `${effectiveTargetClient.id || ''}_${effectiveTargetClient.telefono || ''}`;
    if (lastTargetClientRef.current === targetKey) return;
    lastTargetClientRef.current = targetKey;

    unmarkDeletedConversation(effectiveTargetClient.id, effectiveTargetClient.telefono);
    setFilterPill('ALL');
    setSearchTerm('');

    const matched = unifiedConversations.find((c) => matchClientToConv(c, effectiveTargetClient));

    if (matched) {
      setSelectedConvId(matched.id);
    } else {
      const synthetic = buildSyntheticConvForClient(effectiveTargetClient, activeAdvisor?.name || 'Director Inmobiliario');
      setSelectedConvId(synthetic.id);
      saveWhatsAppConversation(synthetic).catch(() => {});
      setConversations((prev) => [synthetic, ...prev]);
    }

    setTimeout(() => {
      scrollToBottom('auto');
    }, 150);
  }, [effectiveTargetClient, unifiedConversations, activeAdvisor?.name]);

  const defaultExtFallback = {
    intencion: 'COMPRA' as const,
    intencionLabel: 'Prospecto WhatsApp',
    tipoPropiedad: 'Inmueble',
    ubicacion: 'Costa Rica',
    temperatura: { global: 'TIBIO' as const, paraCompra: 'TIBIO' as const, justificacion: 'Mensaje capturado por WhatsApp' },
    prioridad: { nivel: 'MEDIA' as const, score: 70, recomendacion: 'Dar seguimiento' },
    detallesClave: {},
    resumenEjecutivo: 'Conversación activa en WhatsApp',
  };

  // Filtered and sorted conversations
  const filteredConversations = useMemo(() => {
    const rawQ = searchTerm.trim();
    const cleanQ = normalizeSearch(rawQ);
    const digitsQ = rawQ.replace(/\D/g, '');

    return (unifiedConversations || [])
      .filter((c) => {
        if (!c || !c.id) return false;
        if (!c.extraccion) {
          c.extraccion = defaultExtFallback;
        }

        const info = getContactInfo(c);

        // 🛡️ REGLA: Excluir estrictamente cualquier contacto clasificado como Familia o Amigo
        if (info.isFamily) {
          return false;
        }

        // Búsqueda multi-campo resiliente (nombre, teléfono, mensajes, cédula, propiedad, ubicación)
        if (cleanQ) {
          const matchName = normalizeSearch(info.name).includes(cleanQ) || 
                            normalizeSearch(c.clientNombre).includes(cleanQ) ||
                            normalizeSearch((c as any).nombre).includes(cleanQ) ||
                            normalizeSearch((c as any).contactName).includes(cleanQ) ||
                            normalizeSearch(info.matchedClient?.nombre).includes(cleanQ);

          const cDigits = cleanPhoneKey(c.clientTelefono);
          const clDigits = cleanPhoneKey(info.matchedClient?.telefono);
          const matchPhone = (digitsQ.length >= 3 && (cDigits.includes(digitsQ) || clDigits.includes(digitsQ))) ||
                             (c.clientTelefono || '').toLowerCase().includes(cleanQ);

          const matchLoc = normalizeSearch(c.extraccion?.ubicacion).includes(cleanQ) ||
                           normalizeSearch(info.matchedClient?.zonaDeseada).includes(cleanQ);

          const matchProp = normalizeSearch(c.extraccion?.tipoPropiedad).includes(cleanQ) ||
                            normalizeSearch(info.matchedClient?.inmuebleInteres).includes(cleanQ) ||
                            normalizeSearch(info.matchedClient?.inmuebleTitulo).includes(cleanQ);

          const matchSummary = normalizeSearch(c.extraccion?.resumenEjecutivo).includes(cleanQ) ||
                               normalizeSearch(info.matchedClient?.notas).includes(cleanQ);

          const matchCedula = (c.extraccion?.cedula || '').replace(/\D/g, '').includes(digitsQ) ||
                              (info.matchedClient?.cedula || '').replace(/\D/g, '').includes(digitsQ);

          // También buscar dentro del contenido de los mensajes capturados
          const matchMsgs = (c.mensajes || []).some((m) => normalizeSearch(m.texto || (m as any).text).includes(cleanQ));

          const matchesSearch = matchName || matchPhone || matchLoc || matchProp || matchSummary || matchCedula || matchMsgs;
          if (!matchesSearch) return false;
        }

        // Pill filter: solo restringe cuando no hay un término de búsqueda explícito
        if (!cleanQ) {
          if (filterPill === 'REAL_WA') {
            const isReal = !c.id.startsWith('conv_funnel_') && (c.mensajes?.length || 0) > 0;
            if (!isReal) return false;
          } else if (filterPill === 'LEADS') {
            if (info.isAdvisor) return false;
          } else if (filterPill === 'ASESORES') {
            if (!info.isAdvisor) return false;
          } else if (filterPill === 'RECURRENTES') {
            if (!info.isRecurrent) return false;
          } else if (filterPill === 'HOT') {
            if (c.extraccion?.temperatura?.global !== 'CALIENTE') return false;
          } else if (filterPill === 'AI_ACTIVE') {
            if (c.pausedByHuman) return false;
          } else if (filterPill === 'HUMAN') {
            if (!c.pausedByHuman) return false;
          } else if (filterPill === 'HANDOFF') {
            if (c.estadoCrm !== 'TRANSFERIDO_A_ASESOR' && !c.extraccion?.handoffToAdvisor) return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'prioridad') {
          return (b.extraccion?.prioridad?.score || 0) - (a.extraccion?.prioridad?.score || 0);
        }
        if (sortBy === 'presupuesto') {
          const budgetA = a.extraccion?.presupuestoCompra || a.extraccion?.precioVentaPrevisto || 0;
          const budgetB = b.extraccion?.presupuestoCompra || b.extraccion?.precioVentaPrevisto || 0;
          return budgetB - budgetA;
        }

        // 🌟 Prioridad máxima a conversaciones con chat en vivo real de WhatsApp
        const aIsReal = !a.id.startsWith('conv_funnel_') && (a.mensajes?.length || 0) > 0;
        const bIsReal = !b.id.startsWith('conv_funnel_') && (b.mensajes?.length || 0) > 0;
        if (aIsReal && !bIsReal) return -1;
        if (!aIsReal && bIsReal) return 1;

        const getLatestTs = (conv: WhatsAppCapturedConversation) => {
          if (conv.mensajes && conv.mensajes.length > 0) {
            const lastM = conv.mensajes[conv.mensajes.length - 1];
            if (lastM?.timestamp) return new Date(lastM.timestamp).getTime();
          }
          return new Date(conv.ultimaActualizacion || conv.fechaCaptura || 0).getTime();
        };

        return getLatestTs(b) - getLatestTs(a);
      });
  }, [unifiedConversations, searchTerm, filterPill, sortBy, contactInfoMap]);

  const selectedConv = useMemo(() => {
    // 1. Si hay un cliente objetivo activo desde Embudo, SIEMPRE tiene la máxima prioridad
    if (effectiveTargetClient) {
      const targetMatch = unifiedConversations.find((c) => matchClientToConv(c, effectiveTargetClient));
      if (targetMatch) return targetMatch;
    }
    // 2. Prioridad directa: Buscar por selectedConvId en unifiedConversations
    if (selectedConvId) {
      const byId = unifiedConversations.find((c) => c && c.id === selectedConvId);
      if (byId) return byId;
    }
    // 3. Fallback a la primera conversación disponible
    return filteredConversations[0] || unifiedConversations[0] || null;
  }, [unifiedConversations, selectedConvId, effectiveTargetClient, filteredConversations]);

  const selectedContactInfo = useMemo(() => {
    if (!selectedConv) return null;
    return getContactInfo(selectedConv);
  }, [selectedConv, getContactInfo]);

  // Al cambiar de conversación seleccionada: bajar al final del chat una sola vez sin saltos
  useEffect(() => {
    if (selectedConv?.id && selectedConv.id !== prevConvIdRef.current) {
      prevConvIdRef.current = selectedConv.id;
      isUserScrolledUpRef.current = false;
      setShowScrollBottomPill(false);
      setIsInlineEditingContact(false);
      prevMsgCountRef.current = selectedConv.mensajes?.length || 0;
      setTimeout(() => {
        scrollToBottom('auto');
      }, 50);
    }
  }, [selectedConv?.id]);

  const handleOpenInlineContactEditor = (conv: WhatsAppCapturedConversation, linkedClient?: ClientRecord) => {
    const info = getContactInfo(conv);
    const currentName =
      linkedClient?.nombreManual && linkedClient.nombre && !isGenericClientName(linkedClient.nombre)
        ? linkedClient.nombre.trim()
        : (info.name || conv.clientNombre || '');
    setEditContactName(isGenericClientName(currentName) ? '' : currentName);
    setEditContactAdvisor(linkedClient?.asesorResponsable || conv.agencyAdvisorName || activeAdvisor.name || 'Director Inmobiliario');
    setEditContactCedula(linkedClient?.cedula || conv.extraccion?.cedula || '');
    const budgetVal = linkedClient?.presupuesto || conv.extraccion?.presupuestoCompra || conv.extraccion?.presupuestoAlquiler;
    setEditContactBudget(budgetVal ? String(budgetVal) : '');
    const zoneVal = linkedClient?.zonaDeseada || (conv.extraccion?.ubicacion !== 'Costa Rica' && conv.extraccion?.ubicacion !== 'Gran Área Metropolitana (GAM), Costa Rica' ? conv.extraccion?.ubicacion : '');
    setEditContactZone(zoneVal || '');
    setEditContactNotes(linkedClient?.notas || '');
    setIsInlineEditingContact(true);
  };

  const handleSaveInlineContactEdit = async (conv: WhatsAppCapturedConversation, linkedClient?: ClientRecord) => {
    if (isSavingInlineEdit) return;
    setIsSavingInlineEdit(true);
    try {
      const trimmedName = editContactName.trim();
      const trimmedAdvisor = editContactAdvisor.trim() || activeAdvisor.name || 'Director Inmobiliario';
      const trimmedCedula = editContactCedula.trim();
      const trimmedZone = editContactZone.trim();
      const trimmedNotes = editContactNotes.trim();
      const parsedBudget = editContactBudget.trim()
        ? Number(editContactBudget.replace(/[^0-9.]/g, ''))
        : undefined;
      const validBudget = parsedBudget && !isNaN(parsedBudget) && parsedBudget > 0 ? parsedBudget : undefined;

      const nowIso = new Date().toISOString();
      const targetPhoneKey = normalizePhoneKey(conv.clientTelefono);
      const fallbackDisplayName =
        trimmedName ||
        (linkedClient?.nombre && !isGenericClientName(linkedClient.nombre) ? linkedClient.nombre : '') ||
        (targetPhoneKey.length >= 8 ? `Prospecto +506 ${targetPhoneKey}` : conv.clientNombre || 'Contacto WhatsApp');

      const hasCustomName = Boolean(trimmedName && !isGenericClientName(trimmedName));
      const patchFields: Partial<ClientRecord> = {
        nombre: fallbackDisplayName,
        nombreCompleto: fallbackDisplayName,
        nombreManual: hasCustomName ? true : Boolean(linkedClient?.nombreManual),
        asesorResponsable: trimmedAdvisor,
        edicionManual: true,
        edicionManualAt: nowIso,
        clasificacionManual: true,
        telefono: conv.clientTelefono || linkedClient?.telefono || '',
        ...(trimmedCedula ? { cedula: trimmedCedula } : { cedula: undefined }),
        ...(validBudget !== undefined ? { presupuesto: validBudget } : {}),
        ...(trimmedZone ? { zonaDeseada: trimmedZone } : {}),
        ...(trimmedNotes ? { notas: trimmedNotes } : {}),
      };

      let targetClient = linkedClient;
      if (!targetClient?.id) {
        targetClient = await syncWhatsAppConversationToClient(conv);
      }

      let savedClient = targetClient;
      if (targetClient?.id) {
        const res = await updateClientRecord(targetClient.id, patchFields, { forceManual: true });
        if (res) savedClient = res;
      }

      const finalName = hasCustomName ? trimmedName : (savedClient?.nombre || fallbackDisplayName);
      const finalNombreManual = hasCustomName
        ? true
        : Boolean(savedClient?.nombreManual ?? linkedClient?.nombreManual ?? conv.nombreManual);
      const finalAdvisor = savedClient?.asesorResponsable || trimmedAdvisor;

      const updatedConv: WhatsAppCapturedConversation = {
        ...conv,
        clientId: savedClient?.id || conv.clientId,
        clientNombre: finalName,
        nombreManual: finalNombreManual,
        ...({ nombre: finalName, contactName: finalName } as any),
        agencyAdvisorName: finalAdvisor,
        clasificacionManual: true,
        extraccion: conv.extraccion
          ? {
              ...conv.extraccion,
              ...(trimmedCedula ? { cedula: trimmedCedula } : {}),
              ...(trimmedZone ? { ubicacion: trimmedZone } : {}),
              ...(validBudget !== undefined ? { presupuestoCompra: validBudget } : {}),
            }
          : conv.extraccion,
        ultimaActualizacion: nowIso,
      };

      setConversations((prev) => {
        const next = prev.map((c) => (c.id === conv.id ? updatedConv : c));
        saveLocalWhatsAppConversations(next);
        return next;
      });
      await saveWhatsAppConversation(updatedConv);
      setDirectoryClients(deduplicateClients(getLocalClients()));
      setIsInlineEditingContact(false);
      showToast(`✓ Contacto "${finalName}" y asesor "${finalAdvisor}" actualizados en todo el CRM.`);
    } catch (err: any) {
      showToast('Error al guardar cambios del contacto: ' + (err?.message || 'Revise conexión'));
    } finally {
      setIsSavingInlineEdit(false);
    }
  };

  const handleUnlockAutoRename = async (conv: WhatsAppCapturedConversation, linkedClient?: ClientRecord) => {
    if (isSavingInlineEdit) return;
    setIsSavingInlineEdit(true);
    try {
      const nowIso = new Date().toISOString();
      if (linkedClient?.id) {
        await updateClientRecord(linkedClient.id, { nombreManual: false }, { forceManual: true });
      }
      const updatedConv: WhatsAppCapturedConversation = {
        ...conv,
        nombreManual: false,
        ultimaActualizacion: nowIso,
      };
      setConversations((prev) => {
        const next = prev.map((c) => (c.id === conv.id ? updatedConv : c));
        saveLocalWhatsAppConversations(next);
        return next;
      });
      await saveWhatsAppConversation(updatedConv);
      setDirectoryClients(deduplicateClients(getLocalClients()));
      showToast('🔄 Renombramiento automático reactivado para este contacto.');
    } catch (err: any) {
      showToast('Error al reactivar auto-nombre: ' + (err?.message || 'Revise conexión'));
    } finally {
      setIsSavingInlineEdit(false);
    }
  };

  // Si llegan mensajes nuevos en la misma conversación: SOLO bajar si el usuario NO ha subido manualmente a leer
  useEffect(() => {
    const currentCount = selectedConv?.mensajes?.length || 0;
    if (currentCount > prevMsgCountRef.current) {
      if (!isUserScrolledUpRef.current) {
        scrollToBottom('smooth');
      } else {
        setShowScrollBottomPill(true);
      }
    }
    prevMsgCountRef.current = currentCount;
  }, [selectedConv?.mensajes?.length]);

  // Propiedades afines recomendadas para este cliente
  const matchingProperties = useMemo(() => {
    if (!selectedConv || !selectedConv.extraccion) return [];
    const ext = selectedConv.extraccion;
    const clientBudget = ext.presupuestoCompra || ext.precioVentaPrevisto || 0;
    const clientLoc = (ext.ubicacion || ext.canton || '').toLowerCase();
    const clientType = (ext.tipoPropiedad || '').toLowerCase();

    return propertiesList
      .filter((p) => p.status !== 'inactiva' && p.status !== 'papelera')
      .map((p) => {
        let score = 0;
        if (clientBudget > 0 && p.priceUsd) {
          const ratio = p.priceUsd / clientBudget;
          if (ratio >= 0.7 && ratio <= 1.25) score += 40;
        }
        if (clientLoc && (p.location.toLowerCase().includes(clientLoc) || (p.canton || '').toLowerCase().includes(clientLoc))) {
          score += 35;
        }
        if (clientType && p.category.toLowerCase().includes(clientType)) {
          score += 25;
        }
        return { property: p, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.property);
  }, [selectedConv, propertiesList]);

  // Sync to client directory handler
  const handleSyncToCrm = async (conv: WhatsAppCapturedConversation) => {
    try {
      const savedClient = await syncWhatsAppConversationToClient(conv);
      showToast(`¡Cliente "${savedClient.nombre}" sincronizado exitosamente con el Directorio CRM!`);
      if (onOpenClientModal) {
        onOpenClientModal(savedClient);
      }
    } catch (err: any) {
      alert('Error sincronizando al CRM: ' + (err?.message || err));
    }
  };

  // Actualizar etapa de ventas del embudo para este cliente
  const handleUpdateFunnelStage = async (stage: SalesFunnelStage) => {
    if (!selectedConv) return;
    try {
      // 1. Actualizar en la conversación
      const updatedConv: WhatsAppCapturedConversation = {
        ...selectedConv,
        estadoCrm: stage === 'GANADA' ? 'CERRADO_GANADO' : 'SINCRONIZADO',
        ultimaActualizacion: new Date().toISOString(),
      };
      await saveWhatsAppConversation(updatedConv);

      // 2. Sincronizar en el directorio si existe el cliente
      const localClients = getLocalClients();
      const existingClient = localClients.find(
        (c) => c.telefono.replace(/\D/g, '') === selectedConv.clientTelefono.replace(/\D/g, '') || c.id === selectedConv.clientId
      );
      if (existingClient?.id) {
        const updatePayload: Partial<ClientRecord> = { salesFunnelStage: stage };
        if (existingClient.categoria === 'ASESOR_INMOBILIARIO' || existingClient.rolContacto === 'ASESOR_COMISION') {
          const colMap: Partial<Record<SalesFunnelStage, ColegajeFunnelStage>> = {
            LEAD: 'CONTACTO_ALIANZA',
            CONTACTADO: 'PROPIEDADES_PROPUESTAS',
            VISITA_COORDINADA: 'VISITA_CONJUNTA',
            NEGOCIACION: 'OFERTA_EN_CURSO',
            CIERRE: 'CIERRE_Y_COMISION',
            GANADA: 'GANADA',
            PERDIDA: 'PERDIDA',
          };
          if (colMap[stage]) updatePayload.colegajeFunnelStage = colMap[stage];
        }
        await updateClientRecord(existingClient.id, updatePayload);
      }

      showToast(`✓ Etapa de ventas actualizada a: ${stage}`);
    } catch (e: any) {
      showToast('Etapa guardada localmente.');
    }
  };

  // Actualizar etapa de colegaje para asesores aliados
  const handleUpdateColegajeStage = async (stage: ColegajeFunnelStage) => {
    if (!selectedConv) return;
    try {
      const localClients = getLocalClients();
      const existingClient = localClients.find(
        (c) => c.telefono.replace(/\D/g, '') === selectedConv.clientTelefono.replace(/\D/g, '') || c.id === selectedConv.clientId
      );
      if (existingClient?.id) {
        const salesMap: Record<ColegajeFunnelStage, SalesFunnelStage> = {
          CONTACTO_ALIANZA: 'LEAD',
          PROPIEDADES_PROPUESTAS: 'CONTACTADO',
          VISITA_CONJUNTA: 'VISITA_COORDINADA',
          OFERTA_EN_CURSO: 'NEGOCIACION',
          CIERRE_Y_COMISION: 'CIERRE',
          GANADA: 'GANADA',
          PERDIDA: 'PERDIDA',
        };
        await updateClientRecord(existingClient.id, {
          colegajeFunnelStage: stage,
          salesFunnelStage: salesMap[stage] || 'CONTACTADO',
        });
      }
      showToast(`✓ Etapa de Colegaje actualizada a: ${stage}`);
    } catch (e: any) {
      showToast('Etapa guardada localmente.');
    }
  };

  // Reply via WhatsApp (Envío directo por socket oficial de Baileys)
  const handleSendReply = async () => {
    if (!selectedConv || !newReplyMessage.trim() || isSending) return;

    const textToSend = newReplyMessage.trim();
    setIsSending(true);

    const newMsg = {
      id: `msg-${Date.now()}`,
      remitente: 'ASESOR' as const,
      texto: textToSend,
      timestamp: new Date().toISOString(),
    };

    const updated: WhatsAppCapturedConversation = {
      ...selectedConv,
      mensajes: [...selectedConv.mensajes, newMsg],
      ultimaActualizacion: new Date().toISOString(),
    };

    await saveWhatsAppConversation(updated);
    setNewReplyMessage('');

    // Enviar mediante el socket real de Baileys en el servidor
    try {
      const cleanPhone = selectedConv.clientTelefono.replace(/\D/g, '');
      const resp = await fetch('/api/whatsapp/engine/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advisorId: activeAdvisor.id || 'agent-director',
          toPhone: cleanPhone,
          text: textToSend,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (data && data.success) {
        showToast('✓ Mensaje enviado directamente al WhatsApp del cliente por el socket oficial.');
      } else {
        showToast('✓ Mensaje registrado en CRM. (Línea no conectada en socket).');
      }
    } catch (_) {
      showToast('✓ Mensaje registrado en la bitácora de WhatsApp.');
    } finally {
      setIsSending(false);
      scrollToBottom();
    }
  };

  // Conmutar intervención humana / Asistente IA de seguimiento
  const handleToggleTakeover = async () => {
    if (!selectedConv) return;
    const newPaused = !selectedConv.pausedByHuman;
    try {
      await fetch('/api/whatsapp/conversations/takeover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: selectedConv.clientTelefono,
          action: newPaused ? 'pause' : 'resume',
        }),
      });
      const updated = {
        ...selectedConv,
        pausedByHuman: newPaused,
        ultimaActualizacion: new Date().toISOString(),
      };
      await saveWhatsAppConversation(updated);
      showToast(
        newPaused
          ? '🛑 Asistente IA pausado para este chat (Control manual del asesor).'
          : '🤖 Asistente IA reactivado para dar secuencia y seguimiento automático.'
      );
    } catch (_) {
      showToast('Estado actualizado en CRM.');
    }
  };

  // Botón Handoff inmediato (Relevo a asesor humano)
  const handleTriggerHandoff = async () => {
    if (!selectedConv) return;
    const handoffText = 'Permíteme un momento para poder seguir contestándote.';
    setNewReplyMessage(handoffText);
    try {
      await fetch('/api/whatsapp/conversations/takeover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: selectedConv.clientTelefono,
          action: 'pause',
        }),
      });
      const updated: WhatsAppCapturedConversation = {
        ...selectedConv,
        pausedByHuman: true,
        estadoCrm: 'TRANSFERIDO_A_ASESOR',
        ultimaActualizacion: new Date().toISOString(),
      };
      await saveWhatsAppConversation(updated);
      showToast('⚡ Handoff activado: IA pausada y lead transferido con prioridad.');
    } catch (_) {}
  };

  // Enviar recomendación de propiedad con 1 clic
  const handleSendPropertyRecommendation = (prop: Property) => {
    const resolvedRecipient = selectedContactInfo?.name || selectedConv?.clientNombre || '';
    const text = `Hola ${resolvedRecipient}, te comparto esta excelente opción disponible en nuestro catálogo que se ajusta a lo que buscas:\n\n🏠 *${prop.title}*\n📍 Ubicación: ${prop.location}\n💰 Precio: $${prop.priceUsd.toLocaleString()} USD\n🛏️ ${prop.bedrooms} habitaciones | 🚿 ${prop.bathrooms} baños | 📐 ${prop.lotM2 ? `${prop.lotM2}m²` : prop.specsValue3}\n\n¿Te gustaría que coordinemos una visita presencial para conocerla?`;
    setNewReplyMessage(text);
  };

  // Delete conversation
  const handleDeleteConversation = async (convId: string, clientName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`¿Está seguro de eliminar definitivamente a "${clientName}" del Embudo, Directorio y Bandeja WhatsApp?`)) {
      return;
    }

    try {
      const convToDelete = unifiedConversations.find((c) => c && c.id === convId) || conversations.find((c) => c && c.id === convId);
      const clientPhone = convToDelete?.clientTelefono;
      const targetPhoneDigits = (clientPhone || '').replace(/\D/g, '');
      const t8 = targetPhoneDigits.length >= 8 ? targetPhoneDigits.slice(-8) : targetPhoneDigits;

      // Buscar cliente vinculado en directorio local
      const localClients = getLocalClients();
      const linked = localClients.find((c) => {
        if (!c) return false;
        if (convToDelete?.clientId && String(c.id) === String(convToDelete.clientId)) return true;
        if (convId === `conv_funnel_${c.id}` || convId.includes(String(c.id))) return true;
        if (t8 && t8.length >= 8) {
          const cDigits = (c.telefono || '').replace(/\D/g, '');
          const c8 = cDigits.length >= 8 ? cDigits.slice(-8) : cDigits;
          if (c8 === t8) return true;
        }
        return false;
      });

      if (convToDelete?.id) {
        recordDeletedConversationId(convToDelete.id, clientPhone);
      }

      setConversations((prev) => prev.filter((c) => c && c.id !== convId));
      if (selectedConvId === convId) {
        const remaining = unifiedConversations.filter((c) => c && c.id !== convId);
        setSelectedConvId(remaining.length > 0 ? remaining[0].id : '');
      }

      if (linked?.id && onDeleteClient) {
        await onDeleteClient(linked.id);
      } else {
        await deleteWhatsAppConversation(convId, clientPhone);
      }

      if (onClearTargetClient) onClearTargetClient();
      try {
        sessionStorage.removeItem('crm_target_whatsapp_client');
        localStorage.removeItem('crm_target_whatsapp_client');
      } catch (_) {}

      showToast(`✓ Contacto "${clientName}" y mensajes eliminados de todo el CRM.`);
    } catch (err: any) {
      alert(`Error al eliminar: ${err?.message || err}`);
    }
  };

  const getTemperatureBadge = (temp: LeadTemperature) => {
    switch (temp) {
      case 'CALIENTE':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[9px] font-bold">
            <Flame className="w-2.5 h-2.5 fill-rose-400 text-rose-400" />
            CALIENTE
          </span>
        );
      case 'TIBIO':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-bold">
            <Sun className="w-2.5 h-2.5 text-amber-400" />
            TIBIO
          </span>
        );
      case 'FRIO':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 text-[9px] font-bold">
            <Snowflake className="w-2.5 h-2.5 text-sky-400" />
            FRÍO
          </span>
        );
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-20 right-6 z-50 bg-[#143823] border border-[#00FF88] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-[#00FF88] shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Top Bar: Vocero CRM Header with Fast Navigation */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-[#00FF88]">
            <MessageCircle className="w-5 h-5 fill-emerald-500/20" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-tight">
                Bandeja de WhatsApp en 3 Columnas
              </h2>
              {baileysLiveStatus === 'CONNECTED' ? (
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-[#00FF88] text-[9px] font-mono font-bold border border-emerald-500/30">
                  EN VIVO
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(true)}
                  className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-mono font-bold border border-rose-500/40 animate-pulse cursor-pointer hover:bg-rose-500/30"
                  title="Haz clic para escanear el código QR y reactivar la captura automática de WhatsApp"
                >
                  SIN VINCULAR • ESCANEAR QR
                </button>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {baileysLiveStatus === 'CONNECTED' ? (
                <>
                  Línea conectada: <strong className="text-[var(--text-primary)]">+{agencyWhatsappNumber}</strong> · Sesión Baileys activa
                </>
              ) : (
                <>
                  Línea: <strong className="text-[var(--text-primary)]">+{agencyWhatsappNumber}</strong> ·{' '}
                  <button
                    type="button"
                    onClick={() => setIsQrModalOpen(true)}
                    className="text-amber-400 font-semibold underline cursor-pointer"
                  >
                    WhatsApp desconectado — Escanear Código QR para capturar mensajes en vivo
                  </button>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Shortcuts: Bot Mode Switch, QR, Lab, Kanban */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Suiche Maestro: Copiloto Silencioso (Solo Captura CRM) vs Piloto Automático (Bot Responde) */}
          <button
            type="button"
            disabled={isUpdatingBotMode}
            onClick={handleToggleGlobalBotMode}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer shadow-sm ${
              globalBotMode === 'SILENT_LISTENER'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/25'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/25'
            }`}
            title={
              globalBotMode === 'SILENT_LISTENER'
                ? 'Modo actual: Copiloto Silencioso. El bot guarda silencio y la IA solo captura conversaciones y citas para el CRM. Clic para activar respuestas del bot.'
                : 'Modo actual: Piloto Automático. El bot responde automáticamente por WhatsApp. Clic para pasar a Copiloto Silencioso.'
            }
          >
            {globalBotMode === 'SILENT_LISTENER' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>🔇 Copiloto Silencioso (Solo Captura CRM)</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span>🤖 Piloto Automático (Bot Responde)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsQrModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-raised)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00FF88]" />
            <span>Código QR WhatsApp</span>
          </button>

          {onNavigateTab && (
            <>
              <button
                type="button"
                onClick={() => onNavigateTab('laboratorio_ia')}
                className="px-3 py-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>🧪 Laboratorio IA (Autoeval)</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('embudos')}
                className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Columns3 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>📊 Embudo Kanban</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VOCERO CRM: 3-COLUMN INBOX LAYOUT (CHATS | THREAD | CONTACT SPEC)        */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[680px]">
        {/* ======================================================================= */}
        {/* COLUMNA 1: LISTA DE CHATS & FILTROS RÁPIDOS (3 COLS)                     */}
        {/* ======================================================================= */}
        <div className="lg:col-span-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-3.5 flex flex-col justify-between shadow-xs max-h-[760px] overflow-hidden">
          <div className="space-y-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--text-secondary)]" />
              <input
                type="text"
                placeholder="Buscar por cliente, tel, mensaje..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (onClearTargetClient) onClearTargetClient();
                  try {
                    if (typeof window !== 'undefined') {
                      sessionStorage.removeItem('crm_target_whatsapp_client');
                    }
                  } catch (_) {}
                }}
                className="w-full pl-8 pr-8 py-1.5 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-xs focus:outline-none focus:border-emerald-500"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setFilterPill('ALL')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  filterPill === 'ALL'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                Todos ({filteredConversations.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterPill('REAL_WA')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
                  filterPill === 'REAL_WA'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-emerald-500/10 text-emerald-400 hover:text-emerald-300 border border-emerald-500/30'
                }`}
                title="Mostrar únicamente chats reales en vivo capturados por WhatsApp"
              >
                <MessageSquare className="w-2.5 h-2.5" />
                <span>En Vivo ({realWhatsAppCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterPill('LEADS')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
                  filterPill === 'LEADS'
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                <User className="w-2.5 h-2.5" />
                Leads
              </button>
              <button
                type="button"
                onClick={() => setFilterPill('ASESORES')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
                  filterPill === 'ASESORES'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                <Building className="w-2.5 h-2.5" />
                Asesores
              </button>
              <button
                type="button"
                onClick={() => setFilterPill('RECURRENTES')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
                  filterPill === 'RECURRENTES'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                <RefreshCw className="w-2.5 h-2.5" />
                Recurrentes
              </button>
              <button
                type="button"
                onClick={() => setFilterPill('HOT')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
                  filterPill === 'HOT'
                    ? 'bg-rose-500 text-white font-bold'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                <Flame className="w-2.5 h-2.5 fill-current" />
                Calientes
              </button>
              <button
                type="button"
                onClick={() => setFilterPill('AI_ACTIVE')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  filterPill === 'AI_ACTIVE'
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                🤖 IA
              </button>
              <button
                type="button"
                onClick={() => setFilterPill('HUMAN')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  filterPill === 'HUMAN'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                👤 Humano
              </button>
            </div>

            {/* Conversation Items List */}
            <div className="space-y-1.5 overflow-y-auto max-h-[580px] pr-1 overscroll-contain">
              {filteredConversations.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
                  No hay chats con este filtro.
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isSelected = selectedConv?.id === conv.id;
                  const lastMsg = conv.mensajes[conv.mensajes.length - 1];
                  const lastSender = lastMsg?.remitente === 'ASESOR' ? (conv.pausedByHuman ? 'Tú:' : 'IA:') : '';
                  const cInfo = getContactInfo(conv);

                  return (
                    <div
                      key={conv.id}
                      onClick={() => {
                        setSelectedConvId(conv.id);
                        if (onClearTargetClient) {
                          onClearTargetClient();
                        }
                        try {
                          if (typeof window !== 'undefined') {
                            sessionStorage.removeItem('crm_target_whatsapp_client');
                          }
                        } catch (_) {}
                      }}
                      className={`p-2.5 rounded-xl border transition cursor-pointer text-xs relative ${
                        isSelected
                          ? 'bg-[var(--bg-surface-raised)] border-emerald-500 shadow-sm ring-1 ring-emerald-500/30'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-raised)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${
                            cInfo.isAdvisor
                              ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                              : 'bg-[var(--bg-main)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                          }`}>
                            {cInfo.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="font-bold text-[var(--text-primary)] truncate text-xs">
                                {cInfo.name}
                              </h4>
                              {cInfo.isAdvisor ? (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30">
                                  🏢 Asesor
                                </span>
                              ) : cInfo.isClientSaved ? (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                                  ✓ CRM
                                </span>
                              ) : cInfo.isRecurrent ? (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                                  🔄 Recurrente
                                </span>
                              ) : null}
                              {!conv.id.startsWith('conv_funnel_') && (conv.mensajes?.length || 0) > 0 ? (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30 flex items-center gap-0.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>Live ({conv.mensajes?.length || 0})</span>
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-slate-500/20 text-slate-300 font-bold border border-slate-500/30">
                                  📁 CRM
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-[var(--text-secondary)] font-mono block">
                              {conv.clientTelefono}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 text-right flex flex-col items-end gap-1">
                          <span className="text-[10px] text-[var(--text-secondary)] font-mono block font-semibold">
                            {formatMessageDateTime(lastMsg) ||
                              formatMessageDateTime(conv.ultimaActualizacion) ||
                              formatMessageDateTime(conv.fechaCaptura) ||
                              (conv.dia && conv.hora ? `${conv.dia}, ${conv.hora}` : '')}
                          </span>
                          <div className="flex items-center gap-1">
                            {getTemperatureBadge(conv.extraccion?.temperatura?.global || 'TIBIO')}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenContactDossier(conv);
                              }}
                              className="p-1 rounded-md bg-emerald-500/10 hover:bg-emerald-500/25 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/20 transition cursor-pointer"
                              title="Abrir ficha del cliente en Directorio CRM"
                            >
                              <UserCheck className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Last Message Snippet */}
                      <p className="text-[11px] text-[var(--text-secondary)] truncate mt-1.5">
                        <strong className="text-[var(--text-primary)]">{lastSender} </strong>
                        {lastMsg?.texto || 'Sin mensajes'}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* ======================================================================= */}
        {/* COLUMNA 2: HILO DE CHAT EN TIEMPO REAL (5 COLS)                         */}
        {/* ======================================================================= */}
        <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl flex flex-col justify-between shadow-xs max-h-[760px] overflow-hidden">
          {selectedConv ? (
            <>
              {/* Chat Header */}
              <div className="p-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-9 h-9 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${
                    selectedContactInfo?.isAdvisor
                      ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-[#00FF88]'
                  }`}>
                    {selectedContactInfo?.name.charAt(0) || 'C'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-[var(--text-primary)] text-xs sm:text-sm truncate">
                        {selectedContactInfo?.name}
                      </h3>
                      {selectedContactInfo?.isAdvisor && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30 shrink-0">
                          🏢 Asesor Colega
                        </span>
                      )}
                      {!selectedConv.id.startsWith('conv_funnel_') && (selectedConv.mensajes?.length || 0) > 0 ? (
                        <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30 flex items-center gap-0.5 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span>WhatsApp Live</span>
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded text-[9px] bg-slate-500/20 text-slate-300 font-bold border border-slate-500/30 shrink-0">
                          Expediente CRM
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-[var(--text-secondary)]">
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">{selectedConv.clientTelefono}</span>
                      <span>•</span>
                      <span className="text-emerald-600 dark:text-[#00FF88] flex items-center gap-1 font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                        En línea
                      </span>
                    </div>
                  </div>
                </div>

                {/* Acciones: Ficha CRM, Alternancia Humano/IA y Handoff */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenContactDossier(selectedConv)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-[#00FF88] border border-emerald-500/30 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
                    title="Abrir expediente completo del cliente en el Directorio CRM"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Ficha Directorio</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleTakeover}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                      selectedConv.pausedByHuman
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-[#00FF88] border-emerald-500/40'
                    }`}
                    title="Alternar entre control de la IA y control manual del asesor"
                  >
                    {selectedConv.pausedByHuman ? '👤 Humano' : '🤖 IA Activa'}
                  </button>

                  <button
                    type="button"
                    onClick={handleTriggerHandoff}
                    className="p-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/30 text-purple-700 dark:text-purple-300 border border-purple-500/30 transition cursor-pointer"
                    title="Pausar IA y tomar control inmediato (Handoff)"
                  >
                    <Zap className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  </button>
                </div>
              </div>

              {/* Chat Thread Messages Bubbles */}
              <div
                ref={chatContainerRef}
                onScroll={handleChatContainerScroll}
                className="p-4 overflow-y-auto flex-1 space-y-3 bg-[var(--bg-main)] min-h-[420px] max-h-[520px] relative overscroll-contain"
              >
                {(selectedConv.mensajes || []).length === 0 ? (
                  <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-6 py-10 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)]">
                      <MessageCircle className="w-6 h-6 opacity-70" />
                    </div>
                    <div className="space-y-1 max-w-sm">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        Sin mensajes de WhatsApp registrados aún
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        Este contacto está registrado en tu Directorio CRM, pero aún no tiene conversación real capturada por WhatsApp. Sus notas y requerimientos están en la columna derecha. Escribe abajo para iniciar el seguimiento directo por WhatsApp.
                      </p>
                    </div>
                  </div>
                ) : (selectedConv.mensajes || []).map((m) => {
                  const isAdvisor = m.remitente === 'ASESOR' || m.sender === 'ASESOR' || Boolean(m.fromMe);
                  const advisorLabel =
                    m.senderName && !m.senderName.toLowerCase().includes('bot') && !m.senderName.toLowerCase().includes('ia')
                      ? `👤 ${m.senderName}`
                      : selectedConv.pausedByHuman
                      ? '👤 Asesor'
                      : '🤖 IA de la Agencia';

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isAdvisor ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-[var(--text-secondary)] mb-0.5 px-1 font-semibold">
                        {isAdvisor ? advisorLabel : (selectedContactInfo?.name || selectedConv.clientNombre)}
                      </span>

                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                          isAdvisor
                            ? 'bg-emerald-500/15 text-[var(--text-primary)] border border-emerald-500/30 rounded-tr-none'
                            : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-tl-none'
                        }`}
                      >
                        <p className="whitespace-pre-line break-words">{m.texto}</p>
                        <div className="flex items-center justify-end gap-1.5 mt-1 text-[9px] text-[var(--text-secondary)] font-mono">
                          <span>
                            {formatMessageDateTime(m) || (m.timestamp ? new Date(m.timestamp).toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' }) : '')}
                          </span>
                          {isAdvisor && <CheckCheck className="w-3 h-3 text-emerald-600 dark:text-[#00FF88]" />}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Floating scroll bottom pill if user scrolled up */}
                {showScrollBottomPill && (
                  <button
                    type="button"
                    onClick={() => {
                      isUserScrolledUpRef.current = false;
                      setShowScrollBottomPill(false);
                      scrollToBottom('smooth');
                    }}
                    className="sticky bottom-2 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-lg border border-emerald-400 flex items-center gap-1.5 cursor-pointer transition animate-bounce"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>Bajar a mensajes recientes</span>
                  </button>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Bottom Reply Input */}
              <div className="p-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] space-y-2">
                {/* Quick Property Suggestion Pills */}
                {matchingProperties.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px]">
                    <span className="text-[var(--text-secondary)] shrink-0 font-bold">Match Catálogo:</span>
                    {matchingProperties.map((mp) => (
                      <button
                        key={mp.id}
                        type="button"
                        onClick={() => handleSendPropertyRecommendation(mp)}
                        className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface)] hover:bg-emerald-500/20 text-[var(--text-secondary)] hover:text-emerald-700 dark:hover:text-[#00FF88] border border-[var(--border-subtle)] shrink-0 transition cursor-pointer"
                        title="Hacer clic para preparar ficha en el mensaje"
                      >
                        🏠 {mp.title.slice(0, 20)}... (${mp.priceUsd.toLocaleString()})
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={`Escribir a ${selectedContactInfo?.name || selectedConv.clientNombre} por WhatsApp...`}
                    value={newReplyMessage}
                    onChange={(e) => setNewReplyMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSendReply();
                    }}
                    className="flex-1 px-3.5 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-xs focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    disabled={isSending || !newReplyMessage.trim()}
                    onClick={handleSendReply}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-50"
                  >
                    {isSending ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5 fill-current" />
                    )}
                    <span className="hidden sm:inline">Enviar</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-24 text-center text-[var(--text-secondary)] text-xs">
              Selecciona una conversación para abrir el chat en vivo.
            </div>
          )}
        </div>

        {/* ======================================================================= */}
        {/* COLUMNA 3: FICHA DE CONTACTO & REQUERIMIENTOS INMOBILIARIOS (4 COLS)    */}
        {/* ======================================================================= */}
        <div className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 shadow-xs max-h-[760px] overflow-y-auto space-y-4 overscroll-contain">
          {selectedConv ? (
            <>
              {/* Profile Card & Funnel Stage Dropdown */}
              <div className="space-y-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Ficha del Contacto
                  </span>
                  {selectedContactInfo?.isClientSaved || selectedConv.estadoCrm === 'SINCRONIZADO' ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-[#00FF88] border border-emerald-500/30 text-[9px] font-bold">
                      ✓ En Directorio CRM
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[9px] font-bold">
                      Captura Nueva
                    </span>
                  )}
                </div>

                {/* Banner Acceso Directo a Ficha en Directorio CRM */}
                <div className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent border border-emerald-500/30 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-[#00FF88] flex items-center justify-center shrink-0">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-[var(--text-primary)] block truncate">
                        {selectedContactInfo?.name}
                      </span>
                      <span className="text-[9px] text-[var(--text-secondary)] block truncate">
                        {selectedContactInfo?.isClientSaved ? 'Expediente registrado en CRM' : 'Contacto capturado por WhatsApp'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenContactDossier(selectedConv)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer transition shrink-0 shadow-xs"
                    title="Abrir expediente completo en el Directorio CRM"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Ver Ficha CRM</span>
                  </button>
                </div>

                {/* Profile Card & Funnel Stage Dropdown */}
                {(() => {
                  const linkedClient = directoryClients.find((c) => matchClientToConv(selectedConv, c));
                  const isBrokerContact = linkedClient?.categoria === 'ASESOR_INMOBILIARIO' || linkedClient?.rolContacto === 'ASESOR_COMISION' || Boolean(linkedClient?.esAsesorExterno) || selectedConv.extraccion?.intencion === 'COLEGAJE';
                  const isProprietorContact = linkedClient?.categoria === 'PROPIETARIO_VENDIENDO' || linkedClient?.categoria === 'PROPIETARIO_ALQUILER' || linkedClient?.rolContacto === 'PROPIETARIO' || selectedConv.extraccion?.intencion === 'VENTA';
                  const isInquilinoContact = linkedClient?.categoria === 'CLIENTE_BUSCANDO_ALQUILER' || linkedClient?.rolContacto === 'INQUILINO' || selectedConv.extraccion?.intencion === 'ALQUILER';
                  const isBuyerContact = !isBrokerContact && !isProprietorContact && !isInquilinoContact;

                  const currentSalesStage = linkedClient?.salesFunnelStage || (selectedConv.estadoCrm === 'CERRADO_GANADO' ? 'GANADA' : 'LEAD');

                  return (
                    <div className="space-y-3">
                      {/* Tarjeta de Asesor Asignado y Botón de Edición Manual */}
                      <div className="p-2.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="text-[9px] text-[var(--text-secondary)] uppercase font-bold block">
                              Asesor Responsable Asignado
                            </span>
                            <span className="font-bold text-[var(--text-primary)] truncate block">
                              👤 {linkedClient?.asesorResponsable || selectedConv.agencyAdvisorName || activeAdvisor.name || 'Director Inmobiliario'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                isInlineEditingContact
                                  ? setIsInlineEditingContact(false)
                                  : handleOpenInlineContactEditor(selectedConv, linkedClient)
                              }
                              className="px-2 py-1 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/40 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                              title="Modificar nombre, asesor asignado o datos del contacto manualmente"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{isInlineEditingContact ? 'Cerrar' : 'Editar'}</span>
                            </button>
                            {onOpenClientModal && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const target = linkedClient || (await syncWhatsAppConversationToClient(selectedConv));
                                  if (target) onOpenClientModal(target);
                                }}
                                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--text-primary)] border border-[var(--border-subtle)] text-[10px] font-bold cursor-pointer transition"
                                title="Abrir ficha completa en Directorio CRM"
                              >
                                Ficha
                              </button>
                            )}
                          </div>
                        </div>

                        {Boolean(linkedClient?.nombreManual || selectedConv?.nombreManual) && (
                          <div className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>Edición manual protegida contra sobrescritura automática</span>
                          </div>
                        )}

                        {isInlineEditingContact && (
                          <div className="pt-2 mt-2 border-t border-[var(--border-subtle)] space-y-2 text-xs">
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-0.5">
                                <label className="text-[10px] text-[var(--text-secondary)] font-bold">
                                  Nombre Completo del Contacto
                                </label>
                                {Boolean(linkedClient?.nombreManual || selectedConv?.nombreManual) && (
                                  <button
                                    type="button"
                                    disabled={isSavingInlineEdit}
                                    onClick={() => handleUnlockAutoRename(selectedConv, linkedClient)}
                                    className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    title="Permite que la IA vuelva a renombrar automáticamente este contacto según el contexto de WhatsApp"
                                  >
                                    <RefreshCw className="w-2.5 h-2.5" />
                                    <span>Reactivar auto-nombre</span>
                                  </button>
                                )}
                              </div>
                              <input
                                type="text"
                                value={editContactName}
                                onChange={(e) => setEditContactName(e.target.value)}
                                placeholder="Ej: Mariana Quesada"
                                className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37]"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] text-[var(--text-secondary)] font-bold block mb-0.5">
                                Cambiar / Asignar Asesor Responsable
                              </label>
                              <select
                                value={editContactAdvisor}
                                onChange={(e) => setEditContactAdvisor(e.target.value)}
                                className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37] cursor-pointer"
                              >
                                {inboxAdvisorOptions.map((opt) => (
                                  <option key={opt.name} value={opt.name}>
                                    {opt.name}{opt.role ? ` (${opt.role})` : ''}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[10px] text-[var(--text-secondary)] font-bold block mb-0.5">
                                  Cédula / ID
                                </label>
                                <input
                                  type="text"
                                  value={editContactCedula}
                                  onChange={(e) => setEditContactCedula(e.target.value)}
                                  placeholder="1-1234-5678"
                                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-[var(--text-secondary)] font-bold block mb-0.5">
                                  Presupuesto ($)
                                </label>
                                <input
                                  type="text"
                                  value={editContactBudget}
                                  onChange={(e) => setEditContactBudget(e.target.value)}
                                  placeholder="250000"
                                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] text-[var(--text-secondary)] font-bold block mb-0.5">
                                Zona de Preferencia
                              </label>
                              <input
                                type="text"
                                value={editContactZone}
                                onChange={(e) => setEditContactZone(e.target.value)}
                                placeholder="Ej: Escazú, Santa Ana"
                                className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37]"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] text-[var(--text-secondary)] font-bold block mb-0.5">
                                Notas del Asesor
                              </label>
                              <textarea
                                rows={2}
                                value={editContactNotes}
                                onChange={(e) => setEditContactNotes(e.target.value)}
                                placeholder="Observaciones clave del cliente..."
                                className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37] resize-none"
                              />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setIsInlineEditingContact(false)}
                                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--text-secondary)] text-[11px] font-bold cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={isSavingInlineEdit}
                                onClick={() => handleSaveInlineContactEdit(selectedConv, linkedClient)}
                                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Save className="w-3 h-3" />
                                <span>{isSavingInlineEdit ? 'Guardando...' : 'Guardar Cambios'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Cédula si fue capturada */}
                      {linkedClient?.cedula && (
                        <div className="flex items-center justify-between text-xs py-1 px-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                          <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                            <FileText className="w-3 h-3 text-emerald-400" /> Cédula / ID:
                          </span>
                          <span className="font-mono font-bold text-emerald-300">{linkedClient.cedula}</span>
                        </div>
                      )}

                      {/* Clasificación de Contacto (4 Botones: Comprador, Inquilino, Propietario, Asesor Colega) */}
                      <div>
                        <label className="text-[10px] text-[var(--text-secondary)] uppercase font-bold block mb-1">
                          Clasificación del Contacto:
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleQuickClassify(selectedConv, 'COMPRADOR')}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
                              isBuyerContact
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                            }`}
                          >
                            <ShoppingBag className="w-3 h-3 text-emerald-400" />
                            <span>🛒 Comprador</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickClassify(selectedConv, 'INQUILINO')}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
                              isInquilinoContact
                                ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                            }`}
                          >
                            <Key className="w-3 h-3 text-sky-400" />
                            <span>🔑 Inquilino</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickClassify(selectedConv, 'PROPIETARIO')}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
                              isProprietorContact
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                            }`}
                          >
                            <Home className="w-3 h-3 text-amber-400" />
                            <span>🏡 Propietario</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickClassify(selectedConv, 'ASESOR')}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
                              isBrokerContact
                                ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                            }`}
                          >
                            <Building className="w-3 h-3 text-blue-400" />
                            <span>🤝 Colega</span>
                          </button>
                        </div>
                      </div>

                      {/* Sales & Colegaje Funnel Stage Selectors */}
                      <div className="space-y-2">
                        {isBrokerContact && (
                          <div>
                            <label className="text-[10px] text-blue-400 uppercase font-bold block mb-1">
                              🤝 Etapa en Embudo de Colegaje:
                            </label>
                            <select
                              value={linkedClient?.colegajeFunnelStage || 'CONTACTO_ALIANZA'}
                              onChange={(e) => handleUpdateColegajeStage(e.target.value as ColegajeFunnelStage)}
                              className="w-full bg-[var(--bg-surface-raised)] border border-blue-500/40 rounded-xl px-3 py-2 text-xs text-blue-300 font-bold focus:border-blue-500 outline-none cursor-pointer"
                            >
                              <option value="CONTACTO_ALIANZA">1. Contacto Alianza</option>
                              <option value="PROPIEDADES_PROPUESTAS">2. Propiedades Propuestas</option>
                              <option value="VISITA_CONJUNTA">3. Visita Conjunta</option>
                              <option value="OFERTA_EN_CURSO">4. Oferta en Curso</option>
                              <option value="CIERRE_Y_COMISION">5. En Cierre & Liquidación</option>
                              <option value="GANADA">🏆 6. Alianza Ganada / Cobrada</option>
                              <option value="PERDIDA">❌ 7. No Concretada / Cancelada</option>
                            </select>
                          </div>
                        )}

                        <div>
                          <label className="text-[10px] text-[var(--text-secondary)] uppercase font-bold block mb-1">
                            📊 Etapa en Embudo de Ventas:
                          </label>
                          <select
                            value={currentSalesStage}
                            onChange={(e) => handleUpdateFunnelStage(e.target.value as SalesFunnelStage)}
                            className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] font-bold focus:border-emerald-500 outline-none cursor-pointer"
                          >
                            {FUNNEL_STAGES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {linkedClient?.ultimoMovimientoEmbudo && (
                          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] space-y-0.5">
                            <div className="flex items-center justify-between text-[10px] text-emerald-400 font-bold uppercase">
                              <span>⚡ Último Movimiento Embudo</span>
                              <span>{linkedClient.ultimoMovimientoEmbudo.fecha || ''} {linkedClient.ultimoMovimientoEmbudo.hora || ''}</span>
                            </div>
                            <div className="text-[var(--text-secondary)]">
                              <span className="font-semibold text-[var(--text-primary)]">{linkedClient.ultimoMovimientoEmbudo.etapaNueva || linkedClient.salesFunnelStage}:</span>{' '}
                              {linkedClient.ultimoMovimientoEmbudo.motivo}
                            </div>
                          </div>
                        )}

                        {linkedClient?.proximoSeguimiento && (
                          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-amber-400">
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" /> Seguimiento Programado IA
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                {linkedClient.proximoSeguimiento.fecha} {linkedClient.proximoSeguimiento.hora || '10:00'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              <span className="font-semibold text-amber-200">Motivo:</span>{' '}
                              {linkedClient.proximoSeguimiento.motivo}
                            </div>
                            {linkedClient.proximoSeguimiento.propiedad && (
                              <div className="text-[10px] text-amber-300/80 truncate">
                                🏠 Inmueble: {linkedClient.proximoSeguimiento.propiedad}
                              </div>
                            )}
                            <div className="text-[9px] text-[var(--text-muted)] flex items-center gap-1 pt-0.5 border-t border-amber-500/20">
                              <Clock className="w-2.5 h-2.5 text-amber-400" />
                              <span>Envío automático por WhatsApp activo (8:30am - 6:30pm)</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Requerimientos Extraídos por la IA */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-[#00FF88] block">
                  Requerimientos Detectados por IA
                </span>

                <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">Operación:</span>
                    <span className={`font-bold px-2 py-0.5 rounded text-xs border ${
                      selectedConv.extraccion.intencion === 'VENTA' || selectedConv.extraccion.intencionLabel?.includes('Propietario')
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : selectedConv.extraccion.intencion === 'ALQUILER'
                        ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                        : selectedConv.extraccion.intencionLabel?.includes('Asesor')
                        ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    }`}>
                      {selectedConv.extraccion.intencionLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">Presupuesto:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {selectedConv.extraccion.presupuestoCompra
                        ? `$${selectedConv.extraccion.presupuestoCompra.toLocaleString()} USD`
                        : selectedConv.extraccion.presupuestoAlquiler
                        ? `$${selectedConv.extraccion.presupuestoAlquiler.toLocaleString()} USD/mes`
                        : 'Por definir'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">Tipo Inmueble:</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {selectedConv.extraccion.tipoPropiedad}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">Ubicación:</span>
                    <span className="font-bold text-[var(--text-primary)] truncate max-w-[140px]">
                      {selectedConv.extraccion.ubicacion}
                    </span>
                  </div>
                </div>
              </div>

              {/* Resumen Ejecutivo */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-xs space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-bold block">
                  Perfilamiento Automático:
                </span>
                <p className="text-[var(--text-primary)] leading-relaxed text-[11px]">
                  {selectedConv.extraccion.resumenEjecutivo}
                </p>
              </div>

              {/* Propiedades Recomendadas de Catálogo */}
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] block">
                  Inmuebles Afines para Ofrecer ({matchingProperties.length})
                </span>

                <div className="space-y-2">
                  {matchingProperties.map((prop) => (
                    <div
                      key={prop.id}
                      className="p-2.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <h4 className="font-bold text-[var(--text-primary)] truncate text-xs">{prop.title}</h4>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-[11px]">
                          ${prop.priceUsd.toLocaleString()} USD
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSendPropertyRecommendation(prop)}
                        className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-[#00FF88] border border-emerald-500/30 hover:bg-emerald-500/25 text-[10px] font-bold shrink-0 transition cursor-pointer"
                        title="Colocar ficha en el chat"
                      >
                        📲 Ofrecer
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Botones de Acción Rápida del CRM */}
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                <button
                  type="button"
                  onClick={() => handleSyncToCrm(selectedConv)}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer transition"
                >
                  <UserCheck className="w-3.5 h-3.5 text-white" />
                  <span>Sincronizar a Directorio CRM</span>
                </button>

                {/* 🛡️ REGLA: Botón para Excluir Familiares o Amigos de las capturas de WhatsApp */}
                <button
                  type="button"
                  onClick={() => handleExcludeFamilyFriend(selectedConv)}
                  className="w-full py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-bold text-xs border border-rose-500/40 flex items-center justify-center gap-1.5 cursor-pointer transition"
                  title="Eliminar del CRM y excluir permanentemente para que no se capturen chats personales ni familiares"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
                  <span>Excluir de Capturas (Familia / Amigo)</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const phone = selectedConv.clientTelefono.replace(/\D/g, '');
                      openWhatsAppUrl(buildWhatsAppUrl(phone));
                    }}
                    className="py-2 px-2 rounded-xl bg-[var(--bg-surface-raised)] hover:bg-[var(--bg-main)] text-[var(--text-primary)] font-bold text-xs border border-[var(--border-subtle)] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00FF88]" />
                    <span>WhatsApp Web</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(selectedConv.id, selectedConv.clientNombre)}
                    className="py-2 px-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 font-bold text-xs border border-rose-500/30 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>Eliminar Lead</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-20 text-center text-[var(--text-secondary)] text-xs">
              Sin contacto seleccionado.
            </div>
          )}
        </div>
      </div>

      {/* Modal de Vinculación de WhatsApp por Código QR para cada Asesor */}
      <WhatsAppAdvisorQrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        initialAdvisorId={activeAdvisor?.id}
      />
    </div>
  );
};
