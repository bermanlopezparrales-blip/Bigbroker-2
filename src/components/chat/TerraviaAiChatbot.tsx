import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Sparkles,
  Send,
  X,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  Building,
  Users,
  Calendar,
  Smartphone,
  Copy,
  Check,
  ExternalLink,
  MessageSquare,
  Share2,
  ChevronDown,
  ChevronUp,
  Brain,
} from 'lucide-react';
import { Property, ClientRecord, CrmCalendarEvent } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';
import {
  ChatMessage,
  getStoredChatHistory,
  saveStoredChatHistory,
  clearStoredChatHistory,
  sendChatMessageToServer,
  openWhatsAppWithMessage,
} from '../../services/aiChatbotService';
import { addClientRecord } from '../../services/clientDirectory';
import { resolvePropertyDualPrices } from '../../services/currency';
import {
  ChatSessionRecord,
  getOrCreateActiveSession,
  getLocalSessions,
  saveLocalSessions,
  appendMessageToSession,
  createNewChatSession,
  buildMemoryPromptContext,
  fetchSessionsFromFirestore,
  subscribeChatSessions,
  deleteSessionFromFirestore,
  purgeExpiredChatMemoryAndStorage,
} from '../../services/chatMemoryService';
import { ConversationMemoryDrawer } from './ConversationMemoryDrawer';

interface TerraviaAiChatbotProps {
  isOpen: boolean;
  onClose: () => void;
  properties: Property[];
  clients: ClientRecord[];
  calendarEvents: CrmCalendarEvent[];
  advisorPhone?: string;
  advisorName?: string;
  onSelectProperty?: (property: Property) => void;
  onSelectClient?: (client: ClientRecord) => void;
}

interface ChatClientDraftCardProps {
  client: {
    name: string;
    email?: string;
    phone?: string;
    budget?: number;
    propertyType?: string;
    zone?: string;
    operation?: string;
  };
  advisorName: string;
  isTerravia?: boolean;
}

const ChatClientDraftCard: React.FC<ChatClientDraftCardProps> = ({ client, advisorName, isTerravia = false }) => {
  const [isSaved, setIsSaved] = useState(false);

  return (
    <div className={`p-2.5 rounded-xl text-[11px] border ${
      isTerravia
        ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
        : 'bg-emerald-950/20 border-emerald-500/30 text-[11px]'
    }`}>
      <div className={`font-semibold mb-1 ${isTerravia ? 'text-emerald-900' : 'text-emerald-200'}`}>{client.name}</div>
      {client.phone && <div className={`${isTerravia ? 'text-emerald-800' : 'text-emerald-400/80'} mb-0.5`}>📞 {client.phone}</div>}
      {client.email && <div className={`${isTerravia ? 'text-emerald-800' : 'text-emerald-400/80'} mb-0.5`}>📧 {client.email}</div>}
      {client.propertyType && (
        <div className={`mt-1 ${isTerravia ? 'text-stone-700' : 'text-gray-300'}`}>
          Busca: {client.propertyType} {client.operation && `en ${client.operation}`}
        </div>
      )}
      {client.zone && <div className={isTerravia ? 'text-stone-600' : 'text-gray-400'}>Zona: {client.zone}</div>}
      {client.budget && (
        <div className={`mt-1 font-medium ${isTerravia ? 'text-emerald-800 font-bold' : 'text-emerald-400'}`}>
          Presupuesto: ${client.budget.toLocaleString()}
        </div>
      )}

      <button
        onClick={async () => {
          try {
            await addClientRecord({
              nombre: client.name,
              telefono: client.phone || '',
              email: client.email || '',
              categoria: client.operation?.toLowerCase().includes('renta')
                ? 'CLIENTE_INQUILINO'
                : 'CLIENTE_COMPRADOR',
              tipoPropiedad: client.propertyType,
              zonaDeseada: client.zone,
              presupuesto: client.budget,
              moneda: 'USD',
              estadoSeguimiento: 'ACTIVO',
              asesorResponsable: advisorName,
            } as any);
            setIsSaved(true);
          } catch (error) {
            console.error('Error saving client', error);
          }
        }}
        disabled={isSaved}
        className={`mt-2 w-full flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg font-medium transition ${
          isSaved
            ? isTerravia
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-not-allowed'
              : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-not-allowed'
            : isTerravia
            ? 'bg-[#2D5A27] hover:bg-[#1E3F1A] text-white shadow-sm'
            : 'bg-emerald-500 text-white hover:bg-emerald-600'
        }`}
      >
        {isSaved ? (
          <>
            <Check className="w-3.5 h-3.5" /> Registrado en CRM
          </>
        ) : (
          <>
            <Check className="w-3.5 h-3.5" /> Añadir al CRM
          </>
        )}
      </button>
    </div>
  );
};

export const TerraviaAiChatbot: React.FC<TerraviaAiChatbotProps> = ({
  isOpen,
  onClose,
  properties,
  clients,
  calendarEvents,
  advisorPhone,
  advisorName,
  onSelectProperty,
  onSelectClient,
}) => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);
  const currentBrandName = settings?.agencyName || 'BrokerFlow';
  const currentBrandLogo = settings?.logoUrl || settings?.logoFooterUrl || '';
  const effectiveAdvisorName = advisorName || activeAdvisor.name || 'Director Inmobiliario';
  const effectiveAdvisorPhone = advisorPhone || activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586';
  const effectiveAdvisorRole = activeAdvisor.role || 'Director Inmobiliario & Perito Valuador';
  const effectiveAdvisorEmail = activeAdvisor.email || settings?.contactEmail || '';

  const isTerravia = React.useMemo(() => {
    if (typeof window === 'undefined') return false;
    const host = (window.location.hostname || '').toLowerCase();
    const port = String(window.location.port || '');
    const is3002 = port === '3002' || host.includes('3002');
    const isTerraviaDomain = host.includes('terravia');
    const agencyName = (settings?.agencyName || '').toLowerCase();
    const isTerraviaAgency = /terra(v|b)ia/i.test(agencyName) || agencyName.includes('geilyn');
    const isTerraviaTheme = (settings?.themeId as string) === 'terravia-organic' || (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'terravia-organic');
    return isTerraviaDomain || is3002 || isTerraviaAgency || isTerraviaTheme;
  }, [settings?.agencyName, settings?.themeId]);

  const [activeSession, setActiveSession] = useState<ChatSessionRecord>(() => getOrCreateActiveSession());
  const [sessions, setSessions] = useState<ChatSessionRecord[]>(() => getLocalSessions());
  const [isMemoryDrawerOpen, setIsMemoryDrawerOpen] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const currentSess = getOrCreateActiveSession();
    if (currentSess.messages && currentSess.messages.length > 0) {
      return currentSess.messages.map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        timestamp: m.timestamp,
        isVoice: m.isVoice,
      }));
    }
    const saved = getStoredChatHistory();
    if (saved.length > 0) return saved;
    const hour = new Date().getHours();
    const saludoTiempo = hour < 12 ? 'buenos días' : hour < 19 ? 'buenas tardes' : 'buenas noches';
    const advisorDisplay = (effectiveAdvisorName && effectiveAdvisorName !== 'Director Inmobiliario' ? effectiveAdvisorName : (settings?.agents?.[0]?.name || 'Asesor')).split(' ')[0];
    return [
      {
        id: 'msg-welcome',
        role: 'assistant',
        text: `¡Hola ${advisorDisplay}, ${saludoTiempo}! ¿Qué haremos el día de hoy? 😊\n\nEstoy conectado en tiempo real al inventario de **${properties.length} propiedades** y **${clients.length} clientes** de **${currentBrandName}**. ¿En qué gestión inmobiliaria o de prospectos te puedo colaborar?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];
  });

  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.1-flash-lite');
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);
  const [quickPromptsOpen, setQuickPromptsOpen] = useState(true);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto scroll to bottom
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Guardián contra bloqueos: si isLoading permanece activo por más de 10 segundos, liberar automáticamente la interfaz
  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => {
      console.warn('[TerraviaAiChatbot] Guardián de seguridad: liberando interfaz bloqueada tras 10s.');
      setIsLoading(false);
    }, 10000);
    return () => clearTimeout(timer);
  }, [isLoading]);

  // Sincronización en tiempo real de sesiones de chat con Firestore
  useEffect(() => {
    fetchSessionsFromFirestore()
      .then((loaded) => {
        if (loaded && loaded.length > 0) {
          setSessions(loaded);
          const active = getOrCreateActiveSession();
          setActiveSession(active);
        }
      })
      .catch((err) => console.warn('Fetch Firestore chat sessions warning:', err));

    const unsubscribe = subscribeChatSessions((updatedSessions) => {
      if (updatedSessions && updatedSessions.length > 0) {
        setSessions(updatedSessions);
      }
    });

    return () => unsubscribe();
  }, []);

  // Escape key minimizes/closes chatbot
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 250);
    }
  }, [isOpen]);

  // Sincronización dinámica de Marca y Asesor en sesión abierta
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id.startsWith('msg-welcome')) {
        const hour = new Date().getHours();
        const saludoTiempo = hour < 12 ? 'buenos días' : hour < 19 ? 'buenas tardes' : 'buenas noches';
        const advisorDisplay = (effectiveAdvisorName && effectiveAdvisorName !== 'Director Inmobiliario' ? effectiveAdvisorName : (settings?.agents?.[0]?.name || 'Asesor')).split(' ')[0];
        return [
          {
            id: 'msg-welcome',
            role: 'assistant',
            text: `¡Hola ${advisorDisplay}, ${saludoTiempo}! ¿Qué haremos el día de hoy? 😊\n\nEstoy conectado en tiempo real al inventario de **${properties.length} propiedades** y **${clients.length} clientes** de **${currentBrandName}**. ¿En qué gestión inmobiliaria o de prospectos te puedo colaborar?`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      }
      return prev;
    });
  }, [currentBrandName, effectiveAdvisorName, effectiveAdvisorRole, effectiveAdvisorPhone, properties.length, clients.length]);

  // Save conversation history
  useEffect(() => {
    saveStoredChatHistory(messages);
  }, [messages]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputPrompt).trim();
    if (!query || isLoading) return;

    setInputPrompt('');

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setIsLoading(true);

    // Save user turn to persistent memory session
    appendMessageToSession(
      activeSession.id,
      {
        id: userMsg.id,
        role: 'user',
        text: userMsg.text,
        timestamp: userMsg.timestamp,
      },
      currentBrandName
    ).then((updated) => {
      setActiveSession(updated);
      setSessions(getLocalSessions());
    });

    try {
      const memoryContext = buildMemoryPromptContext(activeSession);
      const response = await sendChatMessageToServer({
        messages: newHistory.map((m) => ({ role: m.role, text: m.text, isVoice: m.isVoice })),
        modelPreference: selectedModel,
        memoryContext,
        properties,
        clients,
        calendarEvents,
        advisorPhone: effectiveAdvisorPhone,
        advisorName: effectiveAdvisorName,
        advisorRole: effectiveAdvisorRole,
        advisorEmail: effectiveAdvisorEmail,
        agencyName: currentBrandName,
        chatMode: 'copilot',
      });

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actions: response.actions,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Save assistant reply to session memory & Supabase
      appendMessageToSession(
        activeSession.id,
        {
          id: assistantMsg.id,
          role: 'assistant',
          text: assistantMsg.text,
          timestamp: assistantMsg.timestamp,
        },
        currentBrandName
      ).then((updated) => {
        setActiveSession(updated);
        setSessions(getLocalSessions());
      });
    } catch (err: any) {
      console.error('Error sending message:', err);
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        text: `Ocurrió un inconveniente temporal con el servicio de IA. Puedes volver a intentar o continuar hablando con el asistente.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectSession = (sess: ChatSessionRecord) => {
    setActiveSession(sess);
    if (sess.messages && sess.messages.length > 0) {
      setMessages(
        sess.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          timestamp: m.timestamp,
          isVoice: m.isVoice,
        }))
      );
    } else {
      setMessages([]);
    }
    setIsMemoryDrawerOpen(false);
  };

  const handleNewSession = () => {
    setIsLoading(false);
    setInputPrompt('');
    const newSess = createNewChatSession();
    setActiveSession(newSess);
    setSessions(getLocalSessions());
    setMessages([
      {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        text: `¡Nueva conversación iniciada! Cuéntame qué propiedad buscas o qué deseas gestionar. Todos los detalles quedarán registrados en tu memoria conversacional.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setIsMemoryDrawerOpen(false);
  };

  const handleClearMemory = async () => {
    setIsLoading(false);
    setInputPrompt('');
    clearStoredChatHistory();
    // Ejecutar purga de 24 horas y almacenamiento en servidor
    await purgeExpiredChatMemoryAndStorage(true);
    if (activeSession?.id) {
      await deleteSessionFromFirestore(activeSession.id);
    }
    const cleanSession = createNewChatSession('Conversación nueva');
    setActiveSession(cleanSession);
    setSessions([cleanSession]);
    setMessages([
      {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        text: `Memoria reiniciada y almacenamiento depurado exitosamente (ciclo 24h aplicado en servidor y navegador). Se ha creado una nueva sesión limpia para tus consultas.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setIsMemoryDrawerOpen(false);
  };

  const handleResetChat = () => {
    setShowResetConfirm(true);
  };

  const confirmResetChat = () => {
    setIsLoading(false);
    setInputPrompt('');
    clearStoredChatHistory();
    setMessages([
      {
        id: 'msg-welcome-reset',
        role: 'assistant',
        text: `¡Conversación reiniciada! ¿En qué puedo asistirte hoy con las propiedades, clientes o agenda de ${currentBrandName}?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setShowResetConfirm(false);
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleSendWhatsApp = (
    phone: string,
    message: string,
    clientId?: string
  ) => {
    openWhatsAppWithMessage({
      phone,
      message,
      clientId,
      agencyName: currentBrandName,
      advisorName: effectiveAdvisorName,
    });
  };

  // Quick prompt suggestions covering all ecosystem pillars
  const quickActions = [
    {
      label: `📅 Mis citas (${effectiveAdvisorName})`,
      query: `¿Cuáles son mis citas de hoy y qué seguimientos pendientes tengo registrados en mi agenda de ${currentBrandName}?`,
    },
    {
      label: '📱 Redactar WhatsApp para cliente',
      query: `Redáctame una propuesta de mensaje de WhatsApp profesional y cercana para enviar a un prospecto interesado en visitar una propiedad.`,
    },
    {
      label: '🔍 Buscar en Escazú / Santa Ana',
      query: `Busca propiedades destacadas en Escazú o Santa Ana con sus precios y características en el catálogo de ${currentBrandName}.`,
    },
    {
      label: '🧮 Simular Crédito Hipotecario',
      query: '¿Cómo funciona el crédito hipotecario para una propiedad de $300,000 USD y cuáles son los gastos de traspaso legal en Costa Rica?',
    },
    {
      label: '📐 Avalúo y Valoración Pericial',
      query: `¿Qué servicios de avalúos y análisis de mercado CMA ofrecemos en ${currentBrandName} para valorar una propiedad?`,
    },
    {
      label: '⚖️ Saneamiento Legal y Notarial',
      query: `¿Cuáles son los servicios notariales, estudio de gravámenes y saneamiento legal que ofrece ${currentBrandName}?`,
    },
    {
      label: '👥 Clientes en Seguimiento CRM',
      query: 'Muéstrame qué clientes del CRM tienen búsqueda activa y cuándo fue su último contacto.',
    },
    {
      label: '📱 Resumen a mi Celular',
      query: `Genera un resumen ejecutivo de hoy para enviar directamente a mi WhatsApp (${effectiveAdvisorPhone}) con citas y clientes clave.`,
    },
  ];

  if (!isOpen) return null;

  return (
    <div
      id="terravia-ai-chatbot-modal"
      className={`fixed z-[9999] transition-all duration-300 flex flex-col shadow-2xl ${
        isTerravia
          ? 'border border-[#DCD5C8] bg-[#FAF7F2] text-[#163326] shadow-emerald-950/20'
          : 'border border-[#C5A880]/30 bg-[#0c0d12] text-white'
      } ${
        isMinimized
          ? 'bottom-20 left-4 sm:bottom-5 sm:left-5 w-[92vw] sm:w-[380px] h-auto rounded-2xl overflow-hidden'
          : isExpanded
          ? 'inset-2 sm:inset-4 md:inset-8 rounded-2xl overflow-hidden'
          : 'bottom-2 sm:bottom-5 left-2 sm:left-5 right-2 sm:right-auto w-[calc(100vw-1rem)] sm:w-[460px] h-[86dvh] max-h-[740px] rounded-2xl overflow-hidden'
      }`}
    >
      {/* Header */}
      <div className={`flex items-center justify-between px-4 py-2.5 backdrop-blur-md ${
        isTerravia
          ? 'border-b border-[#E2DDD3] bg-white/95 text-[#163326]'
          : 'border-b border-white/10 bg-[#141622]/95 text-white'
      } ${isMinimized ? (isTerravia ? 'rounded-2xl shadow-lg shadow-emerald-950/10' : 'rounded-2xl shadow-lg shadow-black/60') : 'rounded-t-2xl'}`}>
        <div
          className={`flex items-center gap-2.5 min-w-0 flex-1 pr-2 ${isMinimized ? 'cursor-pointer select-none' : ''}`}
          onClick={isMinimized ? () => setIsMinimized(false) : undefined}
          title={isMinimized ? 'Clic para restaurar la ventana del asistente' : undefined}
        >
          {/* Logo de la marca (reemplaza al robotito y se sincroniza con Marca e Identidad) */}
          <div className={`w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center shrink-0 p-1 ${
            isTerravia
              ? 'bg-[#FAF7F2] border border-[#D0C7B8] shadow-sm'
              : 'bg-[#08090E] border border-[#C5A880]/40 shadow-md shadow-[#C5A880]/15'
          }`}>
            {currentBrandLogo ? (
              <img
                src={currentBrandLogo}
                alt={currentBrandName}
                className="max-w-full max-h-full object-contain brightness-110"
                referrerPolicy="no-referrer"
              />
            ) : (
              <Building className={`w-5 h-5 ${isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]'}`} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 overflow-hidden">
              <h2 className={`text-xs sm:text-sm font-semibold tracking-wide truncate ${isTerravia ? 'text-[#163326]' : 'text-white'}`}>{currentBrandName} Copilot CRM</h2>
              {isMinimized ? (
                <span className={`px-1.5 py-0.5 text-[9px] font-medium rounded-full shrink-0 ${
                  isTerravia
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30'
                }`}>
                  Minimizado
                </span>
              ) : (
                <span className={`hidden md:inline-flex px-1.5 py-0.5 text-[10px] font-medium rounded-full items-center gap-1 shrink-0 truncate max-w-[150px] ${
                  isTerravia
                    ? 'bg-[#324F23]/10 text-[#2D5A27] border border-[#324F23]/25'
                    : 'bg-[#C5A880]/20 text-[#E5D5B8] border border-[#C5A880]/30'
                }`}>
                  <Sparkles className="w-2.5 h-2.5 shrink-0" />
                  Asistiendo a: {effectiveAdvisorName}
                </span>
              )}
            </div>
            <p className={`text-[11px] truncate ${isTerravia ? 'text-[#556960]' : 'text-gray-400'}`}>
              {isMinimized ? 'Ventana minimizada • Clic para restaurar' : `Asistente personal para ${effectiveAdvisorName} (${effectiveAdvisorRole})`}
            </p>
          </div>
        </div>

        {/* Action Buttons ONLY in header - High z-index and isolated pointer events */}
        <div className={`flex items-center gap-1.5 shrink-0 relative z-50 pointer-events-auto ${isTerravia ? 'text-[#4A5D52]' : 'text-gray-300'}`}>
          {!isMinimized ? (
            <>
              {/* Botón Memoria Conversacional */}
              <button
                type="button"
                onClick={() => setIsMemoryDrawerOpen(true)}
                className={`px-2 py-1 h-7 sm:h-8 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  isTerravia
                    ? 'bg-[#324F23]/10 text-[#2D5A27] border border-[#324F23]/25 hover:bg-[#324F23]/20'
                    : 'bg-[#C5A880]/15 text-[#E5D5B8] border border-[#C5A880]/30 hover:bg-[#C5A880]/25'
                }`}
                title="Consultar memoria y registro histórico de conversación"
                aria-label="Ver memoria y registros"
              >
                <Brain className={`w-3.5 h-3.5 shrink-0 ${isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]'}`} />
                <span className="hidden xs:inline">Memoria</span>
                <span className={`px-1 py-0.5 rounded text-[9px] font-mono ${
                  isTerravia
                    ? 'bg-[#324F23]/15 text-[#2D5A27]'
                    : 'bg-black/40 text-emerald-400'
                }`}>
                  {activeSession.messages.length}
                </span>
              </button>

              {/* Botón Reiniciar chat */}
              <button
                type="button"
                onClick={handleResetChat}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer border ${
                  isTerravia
                    ? 'bg-black/5 hover:bg-black/10 text-[#4A5D52] hover:text-[#163326] border-[#DCD5C8]'
                    : 'bg-white/5 hover:bg-white/15 hover:text-white border-white/10'
                }`}
                title="Reiniciar conversación"
                aria-label="Reiniciar chat"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              {/* Botón Maximizar / Restaurar */}
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg items-center justify-center transition-colors hidden sm:flex cursor-pointer border ${
                  isTerravia
                    ? 'bg-black/5 hover:bg-black/10 text-[#4A5D52] hover:text-[#163326] border-[#DCD5C8]'
                    : 'bg-white/5 hover:bg-white/15 hover:text-white border-white/10'
                }`}
                title={isExpanded ? 'Restaurar tamaño normal' : 'Maximizar ventana'}
                aria-label="Maximizar o restaurar tamaño"
              >
                {isExpanded ? (
                  <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                )}
              </button>

              {/* Botón Minimizar con etiqueta clara */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setIsMinimized(true);
                }}
                className={`px-2.5 py-1 h-7 sm:h-8 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95 border ${
                  isTerravia
                    ? 'bg-[#324F23]/10 hover:bg-[#2D5A27] hover:text-white text-[#2D5A27] border-[#324F23]/25'
                    : 'bg-white/10 hover:bg-[#C5A880] hover:text-black text-[#E5D5B8] border-white/15'
                }`}
                title="Minimizar ventana al botón flotante (la conversación se mantiene guardada)"
                aria-label="Minimizar ventana"
                id="btn-chatbot-minimize"
              >
                <Minus className="w-3.5 h-3.5" />
                <span className="text-[11px] font-bold">Minimizar</span>
              </button>
            </>
          ) : (
            /* Botón Restaurar cuando está minimizado */
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setIsMinimized(false);
              }}
              className={`px-3 py-1 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md active:scale-95 ${
                isTerravia
                  ? 'bg-[#2D5A27] hover:bg-[#1E3F1A] text-white'
                  : 'bg-[#C5A880] hover:bg-[#E5D5B8] text-slate-950'
              }`}
              title="Restaurar ventana completa"
              aria-label="Restaurar ventana"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Restaurar</span>
            </button>
          )}

          {/* Botón Cerrar */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onClose();
            }}
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer border ${
              isTerravia
                ? 'bg-black/5 hover:bg-rose-100 hover:text-rose-700 border-[#DCD5C8] text-[#556960]'
                : 'bg-white/5 hover:bg-rose-500/30 hover:text-rose-200 border-white/10 text-gray-400'
            }`}
            title="Cerrar asistente"
            aria-label="Cerrar asistente"
            id="btn-chatbot-close"
          >
            <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>

      {/* Memory Drawer Overlay */}
      <ConversationMemoryDrawer
        isOpen={isMemoryDrawerOpen}
        onClose={() => setIsMemoryDrawerOpen(false)}
        activeSession={activeSession}
        sessions={sessions}
        isTerravia={isTerravia}
        onSelectSession={handleSelectSession}
        onNewSession={handleNewSession}
        onClearMemory={handleClearMemory}
        onDeleteSession={async (sessionId) => {
          await deleteSessionFromFirestore(sessionId);
          setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        }}
      />

      {/* Banner de confirmación para reiniciar chat (elimina window.confirm bloqueado) */}
      {showResetConfirm && (
        <div className={`px-4 py-2.5 flex items-center justify-between text-xs animate-in fade-in duration-150 ${
          isTerravia
            ? 'bg-amber-50 border-b border-amber-200 text-amber-900'
            : 'bg-amber-950/70 border-b border-amber-500/40 text-amber-200'
        }`}>
          <span>¿Reiniciar la conversación del asistente?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowResetConfirm(false)}
              className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                isTerravia
                  ? 'bg-black/10 hover:bg-black/15 text-stone-700'
                  : 'bg-white/10 hover:bg-white/20 text-gray-200'
              }`}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmResetChat}
              className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition cursor-pointer shadow"
            >
              Sí, reiniciar
            </button>
          </div>
        </div>
      )}

      {!isMinimized && (
        <>
          {/* Quick Prompts Collapsible Bar */}
      <div className={`px-3 py-2 ${
        isTerravia
          ? 'border-b border-[#E2DDD3] bg-[#F5F0E6]'
          : 'border-b border-white/5 bg-black/20'
      }`}>
        <div className="flex items-center justify-between mb-1.5">
          <span className={`text-[10px] font-medium uppercase tracking-wider flex items-center gap-1 ${
            isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]'
          }`}>
            <Sparkles className="w-3 h-3" /> Acciones Rápidas
          </span>
          <button
            onClick={() => setQuickPromptsOpen(!quickPromptsOpen)}
            className={`text-[10px] flex items-center gap-0.5 ${
              isTerravia ? 'text-[#556960] hover:text-[#163326]' : 'text-gray-400 hover:text-white'
            }`}
          >
            {quickPromptsOpen ? (
              <>Ocultar <ChevronUp className="w-3 h-3" /></>
            ) : (
              <>Mostrar <ChevronDown className="w-3 h-3" /></>
            )}
          </button>
        </div>

        {quickPromptsOpen && (
          <div className={`flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin ${
            isTerravia ? 'scrollbar-thumb-stone-300' : 'scrollbar-thumb-white/10'
          }`}>
            {quickActions.map((qa, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(qa.query)}
                disabled={isLoading}
                className={`text-[11px] whitespace-nowrap px-2.5 py-1 rounded-full transition-all flex items-center gap-1 disabled:opacity-50 border ${
                  isTerravia
                    ? 'bg-white hover:bg-[#324F23]/10 hover:border-[#324F23]/40 border-[#DCD5C8] text-[#2C4035] hover:text-[#163326] shadow-sm'
                    : 'bg-white/5 hover:bg-[#C5A880]/15 hover:border-[#C5A880]/40 border border-white/10 text-gray-300 hover:text-white'
                }`}
              >
                {qa.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Indicador de Asesor en Sesión Activa */}
      <div className={`px-3.5 py-1.5 flex items-center justify-between text-[11px] ${
        isTerravia
          ? 'bg-[#EFE9DD] border-b border-[#E2DDD3]'
          : 'bg-[#C5A880]/10 border-b border-[#C5A880]/20'
      }`}>
        <div className="flex items-center gap-2 truncate">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className={`truncate ${isTerravia ? 'text-[#4A5D52]' : 'text-gray-300'}`}>
            Asistiendo a: <strong className={`font-medium ${isTerravia ? 'text-[#163326]' : 'text-white'}`}>{effectiveAdvisorName}</strong> ({effectiveAdvisorRole})
          </span>
        </div>
        <span className={`text-[10px] font-mono shrink-0 hidden xs:inline ${
          isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]'
        }`}>
          {currentBrandName}
        </span>
      </div>

      {/* Messages Thread */}
      <div className={`flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs scrollbar-thin ${
        isTerravia
          ? 'bg-[#FAF7F2] scrollbar-thumb-stone-300'
          : 'scrollbar-thumb-white/10'
      }`}>
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 mb-1 px-1">
                <span className={`text-[10px] font-medium ${isTerravia ? 'text-[#556960]' : 'text-gray-400'}`}>
                  {isUser ? `Tú (${effectiveAdvisorName})` : `${currentBrandName} Copilot`}
                </span>
                <span className={`text-[10px] ${isTerravia ? 'text-[#7A8C82]' : 'text-gray-500'}`}>{msg.timestamp}</span>

                {msg.isVoice && (
                  <span className={`px-1.5 py-0.5 rounded text-[9px] ${
                    isTerravia
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  }`}>
                    audio
                  </span>
                )}
              </div>

              <div
                data-chat-bubble={isUser ? 'user' : 'bot'}
                style={isUser ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined}
                className={`max-w-[90%] sm:max-w-[85%] rounded-2xl p-3.5 leading-relaxed shadow-sm ${
                  isUser
                    ? isTerravia
                      ? 'chat-user-bubble dark-bubble-surface bg-gradient-to-r from-[#2D5A27] to-[#1E3F1A] !text-white font-medium rounded-tr-none shadow-sm'
                      : 'chat-user-bubble dark-bubble-surface bg-gradient-to-r from-[#C5A880] to-[#b3956d] text-slate-950 font-medium rounded-tr-none'
                    : isTerravia
                    ? 'bg-white border border-[#E0D8CB] text-[#1E3529] rounded-tl-none shadow-sm'
                    : 'bg-[#181a27] border border-white/10 text-gray-200 rounded-tl-none'
                }`}
              >
                {/* Text body with markdown-like styling */}
                <div className="whitespace-pre-wrap space-y-1.5" style={isUser ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined}>
                  {msg.text.split('\n').map((line, lIdx) => {
                    // Bold headers
                    if (line.startsWith('### ') || line.startsWith('## ')) {
                      return (
                        <h4
                          key={lIdx}
                          style={isUser ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined}
                          className={`font-bold text-sm mt-2 mb-1 ${
                            isUser ? '!text-white' : (isTerravia ? 'text-[#2D5A27]' : 'text-[#E5D5B8]')
                          }`}
                        >
                          {line.replace(/^#+\s*/, '')}
                        </h4>
                      );
                    }
                    if (line.startsWith('• ') || line.startsWith('- ')) {
                      return (
                        <div key={lIdx} className="flex items-start gap-1.5 pl-1 my-0.5" style={isUser ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined}>
                          <span
                            style={isUser ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined}
                            className={`font-bold mt-0.5 ${isUser ? '!text-white' : (isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]')}`}
                          >
                            •
                          </span>
                          <span style={isUser ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined} className={isUser ? '!text-white' : undefined}>
                            {line.replace(/^[\s•-]+/, '')}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <p key={lIdx} style={isUser ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined} className={isUser ? '!text-white' : undefined}>
                        {line}
                      </p>
                    );
                  })}
                </div>

                {/* Interactive Action Cards Rendered Inside Message */}
                {msg.actions && (
                  <div className={`mt-3 space-y-2.5 pt-2.5 border-t ${
                    isTerravia ? 'border-[#E0D8CB]' : 'border-white/10'
                  }`}>
                    {/* 1. Matched Properties */}
                    {msg.actions.matchedPropertyIds && msg.actions.matchedPropertyIds.length > 0 && (
                      <div className="space-y-1.5">
                        <div className={`text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1 ${
                          isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]'
                        }`}>
                          <Building className="w-3 h-3" /> Propiedades Recomendadas
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {msg.actions.matchedPropertyIds.map((propId) => {
                            const prop = properties.find((p) => p.id === propId);
                            if (!prop) return null;
                            return (
                              <div
                                key={prop.id}
                                className={`flex items-center justify-between p-2 rounded-xl transition-all gap-2 border ${
                                  isTerravia
                                    ? 'bg-[#F8F5EE] border-[#DDD5C7] hover:border-[#2D5A27]/60'
                                    : 'bg-black/40 border border-white/10 hover:border-[#C5A880]/50'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {prop.imageUrl ? (
                                    <img
                                      src={prop.imageUrl}
                                      alt={prop.title}
                                      className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                                    />
                                  ) : (
                                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                      isTerravia ? 'bg-stone-200 text-stone-500' : 'bg-gray-800 text-gray-500'
                                    }`}>
                                      <Building className="w-5 h-5" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className={`font-semibold truncate text-xs ${isTerravia ? 'text-[#163326]' : 'text-white'}`}>
                                      {prop.title}
                                    </p>
                                    <p className={`text-[11px] font-mono ${isTerravia ? 'text-[#2D5A27] font-semibold' : 'text-[#C5A880]'}`}>
                                      ${resolvePropertyDualPrices(prop).saleUsd.toLocaleString()} USD (≈ ₡{resolvePropertyDualPrices(prop).saleCrc.toLocaleString()}) • {prop.location}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  {onSelectProperty && (
                                    <button
                                      onClick={() => onSelectProperty(prop)}
                                      className={`px-2 py-1 text-[10px] font-medium rounded-lg transition-colors ${
                                        isTerravia
                                          ? 'bg-[#324F23]/10 hover:bg-[#324F23]/20 text-[#2D5A27]'
                                          : 'bg-white/10 hover:bg-white/20 text-white'
                                      }`}
                                    >
                                      Ver Ficha
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      const { saleUsd, saleCrc } = resolvePropertyDualPrices(prop);
                                      const dualPriceText = `$${saleUsd.toLocaleString()} USD (≈ ₡${saleCrc.toLocaleString()} CRC)`;
                                      const text = `Hola, te comparto la ficha de ${prop.title} (${dualPriceText}): ${window.location.origin}/?ficha=${prop.id}`;
                                      handleSendWhatsApp('', text);
                                    }}
                                    className={`p-1 rounded-lg transition-colors ${
                                      isTerravia ? 'text-emerald-700 hover:bg-emerald-500/15' : 'text-emerald-400 hover:bg-emerald-500/20'
                                    }`}
                                    title="Compartir por WhatsApp"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 2. Matched Clients */}
                    {msg.actions.matchedClientIds && msg.actions.matchedClientIds.length > 0 && (
                      <div className="space-y-1.5">
                        <div className={`text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1 ${
                          isTerravia ? 'text-teal-700' : 'text-sky-400'
                        }`}>
                          <Users className="w-3 h-3" /> Clientes Encontrados en CRM
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {msg.actions.matchedClientIds.map((clientId) => {
                            const client = clients.find((c) => c.id === clientId);
                            if (!client) return null;
                            return (
                              <div
                                key={client.id}
                                className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                                  isTerravia
                                    ? 'bg-[#F8F5EE] border-[#DDD5C7] hover:border-teal-600/40'
                                    : 'bg-black/40 border border-white/10 hover:border-sky-500/40'
                                }`}
                              >
                                <div>
                                  <p className={`font-semibold text-xs ${isTerravia ? 'text-[#163326]' : 'text-white'}`}>{client.nombre}</p>
                                  <p className={`text-[10px] ${isTerravia ? 'text-stone-600' : 'text-gray-400'}`}>
                                    {client.telefono} • {client.zonaDeseada || 'GAM'} • {client.estadoSeguimiento}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1">
                                  {onSelectClient && (
                                    <button
                                      onClick={() => onSelectClient(client)}
                                      className={`px-2 py-1 text-[10px] font-medium rounded-lg ${
                                        isTerravia
                                          ? 'bg-stone-200 hover:bg-stone-300 text-stone-800'
                                          : 'bg-white/10 hover:bg-white/20 text-white'
                                      }`}
                                    >
                                      Ver Perfil
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleSendWhatsApp(client.telefono, `Hola ${client.nombre}, le saluda ${effectiveAdvisorName} de ${currentBrandName}.`, client.id)}
                                    className={`px-2 py-1 text-[10px] font-medium rounded-lg flex items-center gap-1 ${
                                      isTerravia
                                        ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300'
                                        : 'bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/30'
                                    }`}
                                  >
                                    <MessageSquare className="w-3 h-3" /> WhatsApp
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 3. WhatsApp Drafts (Client or Advisor Notification) */}
                    {msg.actions.whatsappDrafts && msg.actions.whatsappDrafts.length > 0 && (
                      <div className="space-y-2">
                        {msg.actions.whatsappDrafts.map((draft, dIdx) => {
                          const isAdvisor = draft.recipientType === 'ADVISOR';
                          const cardKey = `draft-${dIdx}-${msg.id}`;
                          return (
                            <div
                              key={dIdx}
                              className={`p-3 rounded-xl border ${
                                isTerravia
                                  ? isAdvisor
                                    ? 'bg-amber-50 border-amber-300'
                                    : 'bg-emerald-50 border-emerald-300'
                                  : isAdvisor
                                  ? 'bg-amber-950/20 border-amber-500/40'
                                  : 'bg-emerald-950/20 border-emerald-500/40'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1.5">
                                <div className="flex items-center gap-1.5">
                                  {isAdvisor ? (
                                    <Smartphone className={`w-3.5 h-3.5 ${isTerravia ? 'text-amber-700' : 'text-amber-400'}`} />
                                  ) : (
                                    <MessageSquare className={`w-3.5 h-3.5 ${isTerravia ? 'text-emerald-700' : 'text-emerald-400'}`} />
                                  )}
                                  <span
                                    className={`text-[10px] font-bold uppercase tracking-wider ${
                                      isTerravia
                                        ? isAdvisor ? 'text-amber-900' : 'text-emerald-900'
                                        : isAdvisor ? 'text-amber-300' : 'text-emerald-300'
                                    }`}
                                  >
                                    {isAdvisor ? '📱 Para tu Celular (Resumen Asesor)' : `📤 Mensaje para Cliente: ${draft.recipientName}`}
                                  </span>
                                </div>
                                <span className={`text-[10px] ${isTerravia ? 'text-stone-600' : 'text-gray-400'}`}>{draft.phone}</span>
                              </div>

                              <div className={`p-2 rounded font-mono text-[11px] whitespace-pre-wrap max-h-32 overflow-y-auto mb-2.5 border ${
                                isTerravia
                                  ? 'bg-white text-stone-800 border-stone-200'
                                  : 'bg-black/50 text-gray-300 border-white/5'
                              }`}>
                                {draft.message}
                              </div>

                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleCopyText(draft.message, cardKey)}
                                  className={`px-2.5 py-1 text-[11px] rounded-lg flex items-center gap-1 transition-colors ${
                                    isTerravia
                                      ? 'bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-300'
                                      : 'text-gray-300 hover:text-white bg-white/10 hover:bg-white/15'
                                  }`}
                                >
                                  {copiedIndex === cardKey ? (
                                    <>
                                      <Check className={`w-3 h-3 ${isTerravia ? 'text-emerald-700' : 'text-emerald-400'}`} /> Copiado
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" /> Copiar
                                    </>
                                  )}
                                </button>
                                <button
                                  onClick={() => handleSendWhatsApp(draft.phone, draft.message)}
                                  className={`px-3 py-1 text-[11px] font-semibold rounded-lg text-white flex items-center gap-1.5 transition-all shadow-md ${
                                    isTerravia
                                      ? isAdvisor
                                        ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-900/20'
                                        : 'bg-[#2D5A27] hover:bg-[#1E3F1A] shadow-emerald-900/20'
                                      : isAdvisor
                                      ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-900/30'
                                      : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/30'
                                  }`}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  {isAdvisor ? '📱 Enviar a mi WhatsApp' : '📲 Despachar por WhatsApp'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* 4. Calendar Reminders */}
                    {msg.actions.calendarReminders && msg.actions.calendarReminders.length > 0 && (
                      <div className="space-y-1.5">
                        <div className={`text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1 ${
                          isTerravia ? 'text-purple-800' : 'text-purple-400'
                        }`}>
                          <Calendar className="w-3 h-3" /> Recordatorios de Citas Programadas
                        </div>
                        {msg.actions.calendarReminders.map((rem, rIdx) => (
                          <div
                            key={rIdx}
                            className={`p-2.5 rounded-xl border text-[11px] ${
                              isTerravia
                                ? 'bg-purple-50 border-purple-200 text-purple-950'
                                : 'bg-purple-950/20 border-purple-500/30 text-purple-200'
                            }`}
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span>{rem.title}</span>
                              <span className={`text-[10px] ${isTerravia ? 'text-purple-700' : 'text-purple-400'}`}>{rem.date}</span>
                            </div>
                            <p className={`mt-1 ${isTerravia ? 'text-stone-700' : 'text-gray-300'}`}>{rem.alertText}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 5. Registrar Nuevo Cliente */}
                    {msg.actions.newClientDrafts && msg.actions.newClientDrafts.length > 0 && (
                      <div className="space-y-1.5 mt-2">
                        <div className={`text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1 ${
                          isTerravia ? 'text-emerald-800' : 'text-emerald-400'
                        }`}>
                          <Users className="w-3 h-3" /> Clientes Listos para Registrar
                        </div>
                        {msg.actions.newClientDrafts.map((client, cIdx) => (
                          <ChatClientDraftCard
                            key={cIdx}
                            client={client}
                            advisorName={effectiveAdvisorName}
                            isTerravia={isTerravia}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl border my-1 animate-in fade-in duration-150 ${
            isTerravia
              ? 'bg-white border-[#E0D8CB] text-[#4A5D52]'
              : 'bg-white/5 border-white/10 text-gray-400'
          }`}>
            <div className="flex items-center gap-2 min-w-0">
              <div className={`w-6 h-6 rounded-lg overflow-hidden flex items-center justify-center p-0.5 animate-pulse shrink-0 ${
                isTerravia
                  ? 'bg-[#FAF7F2] border border-[#D0C7B8]'
                  : 'bg-[#08090E] border border-[#C5A880]/30'
              }`}>
                {currentBrandLogo ? (
                  <img
                    src={currentBrandLogo}
                    alt={currentBrandName}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Sparkles className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]'}`} />
                )}
              </div>
              <span className="animate-pulse text-[11px] truncate">
                {currentBrandName} AI analizando catálogo, CRM y citas...
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsLoading(false);
                inputRef.current?.focus();
              }}
              className="text-[10px] font-medium px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-700 hover:bg-rose-500/30 border border-rose-500/30 transition cursor-pointer shrink-0 ml-2"
              title="Cancelar análisis y desbloquear chat de inmediato"
            >
              Cancelar
            </button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className={`p-3 border-t rounded-b-2xl shrink-0 ${
        isTerravia
          ? 'border-[#DFD7C8] bg-[#F4EFE5]'
          : 'border-white/10 bg-[#12131d]'
      }`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            placeholder={isLoading ? "Analizando consulta... Puedes cancelar o escribir aquí..." : "Pregunta sobre propiedades, clientes, citas o pide 'resumen para mi celular'..."}
            className={`flex-1 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-colors border ${
              isTerravia
                ? 'bg-white border-[#D9D0C1] focus:border-[#2D5A27] text-[#163326] placeholder:text-[#8A9A90]'
                : 'bg-black/40 border-white/10 focus:border-[#C5A880] text-white placeholder:text-gray-500'
            }`}
          />

          <button
            type="submit"
            disabled={!inputPrompt.trim()}
            style={isTerravia ? { color: '#FFFFFF' } : undefined}
            className={`dark-btn-surface p-2.5 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl font-medium transition-all shadow-md flex items-center justify-center cursor-pointer ${
              isTerravia
                ? 'bg-gradient-to-r from-[#2D5A27] to-[#1E3F1A] !text-white shadow-emerald-950/20'
                : 'bg-gradient-to-r from-[#C5A880] to-[#b3956d] text-slate-950'
            }`}
            title="Enviar mensaje"
          >
            <Send className="w-4 h-4" style={isTerravia ? { color: '#FFFFFF', stroke: '#FFFFFF' } : undefined} />
          </button>
        </form>
        <div className={`flex flex-wrap items-center justify-between mt-2.5 pt-2 border-t px-1 text-[11px] gap-2 ${
          isTerravia ? 'border-[#E2DDD3] text-[#556960]' : 'border-white/5 text-gray-400'
        }`}>
          {/* Selector de modelo Gemini */}
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border ${
            isTerravia
              ? 'bg-white border-[#D9D0C1]'
              : 'bg-black/40 border-white/10'
          }`}>
            <Sparkles className={`w-3 h-3 shrink-0 ${isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]'}`} />
            <span className={`text-[10px] font-medium shrink-0 ${isTerravia ? 'text-[#556960]' : 'text-gray-400'}`}>Modelo IA:</span>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className={`text-[11px] font-medium border-0 focus:outline-none cursor-pointer pr-1 bg-transparent ${
                isTerravia ? 'text-[#2D5A27]' : 'text-[#C5A880]'
              }`}
              title="Seleccionar modelo Gemini para el asistente"
              id="chatbot-model-select"
            >
              <option value="gemini-3.1-flash-lite" className={isTerravia ? "bg-white text-[#163326]" : "bg-[#141622] text-white"}>⚡ Gemini 3.1 Flash Lite (Estable y Rápido)</option>
              <option value="gemini-flash-latest" className={isTerravia ? "bg-white text-[#163326]" : "bg-[#141622] text-white"}>🚀 Gemini Flash Latest</option>
              <option value="gemini-3.8-flash" className={isTerravia ? "bg-white text-[#163326]" : "bg-[#141622] text-white"}>✨ Gemini 3.8 Flash</option>
            </select>
          </div>

          {/* Badge de Memoria Activa y Liberación 24h */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsMemoryDrawerOpen(true)}
              className={`text-[10px] flex items-center gap-1 cursor-pointer transition px-2 py-0.5 rounded-md border ${
                isTerravia
                  ? 'bg-[#324F23]/10 hover:bg-[#324F23]/20 text-[#2D5A27] border-[#324F23]/25'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20'
              }`}
              title="Abrir historial y memoria de conversaciones registradas"
            >
              <Brain className="w-3 h-3" />
              <span>
                {activeSession.memory.clientName
                  ? `Recordando a ${activeSession.memory.clientName}`
                  : `${activeSession.messages.length} mensajes en memoria`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleClearMemory}
              className={`text-[10px] flex items-center gap-1 cursor-pointer transition px-2 py-0.5 rounded-md border ${
                isTerravia
                  ? 'bg-amber-100/70 hover:bg-amber-100 text-amber-800 border-amber-300/60'
                  : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/20'
              }`}
              title="Liberar memoria y optimizar almacenamiento del servidor (Ciclo 24h)"
            >
              🧹 Limpiar 24h
            </button>
          </div>
        </div>
      </div>
    </>
  )}
</div>
  );
};
