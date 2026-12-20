import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Building,
  Users,
  Calendar,
  Smartphone,
  MessageSquare,
  Share2,
  ExternalLink,
  Copy,
  Check,
  Send,
  RotateCcw,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import { Property, ClientRecord, CrmCalendarEvent } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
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
import {
  getOrCreateActiveSession,
  appendMessageToSession,
  fetchSessionsFromFirestore,
} from '../../services/chatMemoryService';
import { CrmConversationAnalyzerView } from './CrmConversationAnalyzerView';
import { GeminiConnectorSettingsCard } from './GeminiConnectorSettingsCard';

interface CrmAiCopilotViewProps {
  properties: Property[];
  clients: ClientRecord[];
  calendarEvents: CrmCalendarEvent[];
  advisorPhone?: string;
  advisorName?: string;
  onSelectProperty?: (property: Property) => void;
  onSelectClient?: (client: ClientRecord) => void;
}

interface CrmClientDraftCardProps {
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
}

const CrmClientDraftCard: React.FC<CrmClientDraftCardProps> = ({ client, advisorName }) => {
  const [isSaved, setIsSaved] = useState(false);

  return (
    <div className="p-2.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 text-[11px]">
      <div className="font-semibold text-emerald-200 mb-1">{client.name}</div>
      {client.phone && <div className="text-emerald-400/80 mb-0.5">📞 {client.phone}</div>}
      {client.email && <div className="text-emerald-400/80 mb-0.5">📧 {client.email}</div>}
      {client.propertyType && (
        <div className="text-gray-300 mt-1">
          Busca: {client.propertyType} {client.operation && `en ${client.operation}`}
        </div>
      )}
      {client.zone && <div className="text-gray-400">Zona: {client.zone}</div>}
      {client.budget && (
        <div className="text-emerald-400 mt-1 font-medium">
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
            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-not-allowed'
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

export const CrmAiCopilotView: React.FC<CrmAiCopilotViewProps> = ({
  properties,
  clients,
  calendarEvents,
  advisorPhone = '+506 7025-5586',
  advisorName,
  onSelectProperty,
  onSelectClient,
}) => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);
  const currentBrandName = settings?.agencyName || 'Terravia Bienes Raíces';
  const currentBrandLogo = settings?.logoUrl || settings?.logoFooterUrl || '';
  const effectiveAdvisorName = advisorName || activeAdvisor.name || 'Director Inmobiliario';
  const effectiveAdvisorPhone = advisorPhone || activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586';
  const effectiveAdvisorRole = activeAdvisor.role || 'Director Inmobiliario & Perito Valuador';
  const effectiveAdvisorEmail = activeAdvisor.email || settings?.contactEmail || '';

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = getStoredChatHistory();
    if (saved.length > 0) return saved;
    return [
      {
        id: 'crm-ai-welcome',
        role: 'assistant',
        text: `¡Bienvenido al **Copiloto Inmobiliario ${currentBrandName} AI**!\n\nEstoy conectado en tiempo real con tu catálogo de **${properties.length} propiedades**, **${clients.length} clientes** en CRM y **${calendarEvents.length} eventos** en tu agenda.\n\n¿Qué deseas gestionar en este momento?\n• 🔍 **Buscar propiedades** por presupuesto, zona o características.\n• 👥 **Buscar y cruzar clientes** según lo que buscan.\n• 📤 **Enviar fichas e información** automáticamente a clientes por WhatsApp.\n• ⏰ **Recordatorios de citas** del calendario para clientes.\n• 📱 **Avisarme a mi Celular:** Generar resumen ejecutivo de seguimiento para tu WhatsApp.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];
  });

  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.8-flash');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [activeMode, setActiveMode] = useState<'copilot' | 'analyzer' | 'connector'>('copilot');

  // Sincronización dinámica de Marca y Asesor en sesión abierta
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && (prev[0].id === 'crm-ai-welcome' || prev[0].id === 'welcome-reset')) {
        return [
          {
            id: 'crm-ai-welcome',
            role: 'assistant',
            text: `¡Bienvenido al **Copiloto Inmobiliario ${currentBrandName} AI**!\n\nAsesor en sesión activa: **${effectiveAdvisorName}** (${effectiveAdvisorRole}).\n\nEstoy conectado en tiempo real con tu catálogo de **${properties.length} propiedades**, **${clients.length} clientes** en CRM y **${calendarEvents.length} eventos** en tu agenda para asistirte directamente en tus cierres y gestiones:\n• 🔍 **Buscar propiedades:** Filtrar opciones exactas para tus prospectos.\n• 👥 **Matching de clientes:** Cruzar requerimientos con el inventario disponible.\n• 📤 **Redacción para WhatsApp:** Mensajes profesionales listos para enviar a tus prospectos en tu nombre.\n• ⏰ **Recordatorios de citas:** Seguimiento oportuno de visitas y reuniones de hoy.\n• 📱 **Avisarme a mi Celular:** Resumen ejecutivo diario directo a tu WhatsApp (${effectiveAdvisorPhone}).`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      }
      return prev;
    });
  }, [currentBrandName, effectiveAdvisorName, effectiveAdvisorRole, effectiveAdvisorPhone, properties.length, clients.length, calendarEvents.length]);

  // Sync with local storage and fetch Firestore sessions
  useEffect(() => {
    saveStoredChatHistory(messages);
  }, [messages]);

  useEffect(() => {
    fetchSessionsFromFirestore().catch(() => {});
  }, []);

  // Telemetry metrics for the advisor
  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const eventsToday = calendarEvents.filter((e) => e.fecha === todayStr);

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const clientsPendingContact = clients.filter((c) => {
      if (!c.ultimoContacto) return true;
      const t = new Date(c.ultimoContacto).getTime();
      return isNaN(t) || t < sevenDaysAgo;
    });

    const activeNegotiations = clients.filter(
      (c) => c.estadoSeguimiento === 'ACTIVO' || c.estadoSeguimiento === 'EN_NEGOCIACION'
    );

    return {
      eventsTodayCount: eventsToday.length,
      clientsPendingCount: clientsPendingContact.length,
      activeNegotiationsCount: activeNegotiations.length,
    };
  }, [clients, calendarEvents]);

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

    const activeSess = getOrCreateActiveSession();
    appendMessageToSession(
      activeSess.id,
      {
        id: userMsg.id,
        role: 'user',
        text: userMsg.text,
        timestamp: userMsg.timestamp,
      },
      currentBrandName
    ).catch(() => {});

    try {
      const response = await sendChatMessageToServer({
        messages: newHistory.map((m) => ({ role: m.role, text: m.text })),
        modelPreference: selectedModel,
        properties,
        clients,
        calendarEvents,
        advisorPhone: effectiveAdvisorPhone,
        advisorName: effectiveAdvisorName,
        advisorRole: effectiveAdvisorRole,
        advisorEmail: effectiveAdvisorEmail,
        agencyName: currentBrandName,
      });

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actions: response.actions,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      appendMessageToSession(
        activeSess.id,
        {
          id: assistantMsg.id,
          role: 'assistant',
          text: assistantMsg.text,
          timestamp: assistantMsg.timestamp,
        },
        currentBrandName
      ).catch(() => {});
    } catch (err: any) {
      console.error('Error in CRM AI Chat:', err);
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        text: 'Hubo una dificultad al contactar a Gemini. Puedes reintentar en unos momentos.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSendWhatsApp = (phone: string, text: string, clientId?: string) => {
    openWhatsAppWithMessage({
      phone,
      message: text,
      clientId,
    });
  };

  return (
    <div className="space-y-5">
      {/* Top CRM AI Header Banner */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3.5">
            {/* Logo de la marca dinámico sincronizado con el CRM de Marca e Identidad */}
            <div className="w-12 h-12 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] overflow-hidden flex items-center justify-center p-1.5 shadow-sm shrink-0">
              {currentBrandLogo ? (
                <img
                  src={currentBrandLogo}
                  alt={currentBrandName}
                  className="max-w-full max-h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Building className="w-6 h-6 text-[var(--accent-primary)]" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-wide">{currentBrandName} AI Copilot CRM</h2>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-[var(--badge-tag-bg)] text-[var(--accent-primary)] border border-[var(--border-subtle)] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Gemini
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Asistente autónomo para búsqueda de inmuebles, matching de clientes, automatización de WhatsApp y avisos a tu celular.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {showResetConfirm ? (
              <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg">
                <span className="text-[11px] text-amber-600 dark:text-amber-200">¿Reiniciar?</span>
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(false)}
                  className="px-2 py-0.5 rounded bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] text-[10px] hover:text-[var(--text-primary)] cursor-pointer border border-[var(--border-subtle)]"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearStoredChatHistory();
                    setMessages([
                      {
                        id: 'welcome-reset',
                        role: 'assistant',
                        text: '¡Conversación reiniciada! ¿En qué te ayudo ahora?',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      },
                    ]);
                    setShowResetConfirm(false);
                  }}
                  className="px-2 py-0.5 rounded bg-amber-500 text-black font-bold text-[10px] hover:bg-amber-400 cursor-pointer"
                >
                  Sí, reiniciar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface-raised)] hover:opacity-90 rounded-lg border border-[var(--border-subtle)] transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Reiniciar chat"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reiniciar</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-[var(--border-subtle)]">
          <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Propiedades Activas</span>
              <Building className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)] mt-1">{properties.length}</p>
          </div>

          <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Clientes en CRM</span>
              <Users className="w-3.5 h-3.5 text-sky-500" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)] mt-1">{clients.length}</p>
          </div>

          <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Citas de Hoy</span>
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)] mt-1">{stats.eventsTodayCount}</p>
          </div>

          <div className="bg-[var(--bg-surface-raised)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Sin Contacto &gt; 7 días</span>
              <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)] mt-1">{stats.clientsPendingCount}</p>
          </div>
        </div>
      </div>

      {/* Mode Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveMode('copilot')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeMode === 'copilot'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Copiloto Asesor AI (Chat)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode('connector')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeMode === 'connector'
                ? 'bg-gradient-to-r from-[#D4AF37] to-amber-500 text-black font-bold shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Conector Google Gemini (MCP) & Control Total</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode('analyzer')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeMode === 'analyzer'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Analizador Multicanal (Structured Outputs)</span>
          </button>
        </div>

        <div className="text-[11px] text-[var(--text-secondary)] hidden sm:block pr-3 font-mono">
          {activeMode === 'connector'
            ? 'Conexión Permanente MCP + OAuth 2.0 (App Google Gemini)'
            : activeMode === 'copilot'
            ? 'Modo Interactivo Asesor'
            : 'Esquema JSON Estricto para WhatsApp / Messenger'}
        </div>
      </div>

      {activeMode === 'connector' ? (
        <GeminiConnectorSettingsCard />
      ) : activeMode === 'analyzer' ? (
        <CrmConversationAnalyzerView />
      ) : (
        <>
          {/* Action shortcuts / Capability cards */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            <button
              onClick={() => handleSendMessage('Busca en el inventario las mejores propiedades en Escazú o Santa Ana con sus precios y características')}
              className="p-3 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] text-left transition-all group shadow-sm"
            >
              <div className="w-7 h-7 rounded-lg bg-[var(--badge-tag-bg)] flex items-center justify-center text-[var(--accent-primary)] mb-2 group-hover:scale-105 transition-transform">
                <Building className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">Buscar Propiedades</p>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Filtros por zona, precio y recámaras</p>
            </button>

            <button
              onClick={() => handleSendMessage('¿Qué clientes están buscando comprar o tienen más de 7 días sin seguimiento?')}
              className="p-3 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] hover:border-sky-500/40 text-left transition-all group shadow-sm"
            >
              <div className="w-7 h-7 rounded-lg bg-sky-500/15 flex items-center justify-center text-sky-500 mb-2 group-hover:scale-105 transition-transform">
                <Users className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">Buscar Clientes</p>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Cruzar requerimientos y seguimiento</p>
            </button>

            <button
              onClick={() => handleSendMessage('Redacta un mensaje profesional con ficha técnica para enviar a un cliente interesado en comprar')}
              className="p-3 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] hover:border-emerald-500/40 text-left transition-all group shadow-sm"
            >
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-2 group-hover:scale-105 transition-transform">
                <MessageSquare className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">Enviar Info a Cliente</p>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Propuestas listas para WhatsApp</p>
            </button>

            <button
              onClick={() => handleSendMessage('Revisa los eventos del calendario y crea los recordatorios de citas para enviar a WhatsApp')}
              className="p-3 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] hover:border-purple-500/40 text-left transition-all group shadow-sm"
            >
              <div className="w-7 h-7 rounded-lg bg-purple-500/15 flex items-center justify-center text-purple-600 dark:text-purple-400 mb-2 group-hover:scale-105 transition-transform">
                <Calendar className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">Recordatorios de Citas</p>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Visitas de hoy y seguimiento</p>
            </button>

            <button
              onClick={() => handleSendMessage('Genera un resumen ejecutivo de seguimiento para enviar a mi celular con todas las citas y clientes clave de hoy')}
              className="p-3 rounded-xl bg-gradient-to-br from-amber-500/10 via-[var(--bg-surface)] to-[var(--bg-surface-raised)] hover:opacity-90 border border-amber-500/30 hover:border-amber-500 text-left transition-all group shadow-sm"
            >
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-2 group-hover:scale-105 transition-transform">
                <Smartphone className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">Avisarme a mi Celular</p>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Resumen diario directo a tu WhatsApp</p>
            </button>
          </div>

          {/* Main Conversation Stream */}
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm flex flex-col h-[580px]">
            {/* Thread Header */}
            <div className="px-4 py-2.5 bg-[var(--bg-surface-raised)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-[var(--text-primary)] font-medium">{currentBrandName} Copilot CRM</span>
                <span className="text-[11px] text-[var(--accent-primary)] px-2 py-0.5 rounded-full bg-[var(--badge-tag-bg)] border border-[var(--border-subtle)] font-medium">
                  Asistiendo a: {effectiveAdvisorName}
                </span>
              </div>
              <span className="text-[11px] text-[var(--text-secondary)] font-mono hidden sm:inline">
                Sesión activa • {effectiveAdvisorRole}
              </span>
            </div>

            {/* Scrollable messages container */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs scrollbar-thin scrollbar-thumb-[var(--border-subtle)]">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 mb-1 px-1">
                      <span className="text-[10px] text-[var(--text-secondary)] font-medium">
                        {isUser ? `Tú (${effectiveAdvisorName})` : `${currentBrandName} Copilot`}
                      </span>
                      <span className="text-[10px] text-[var(--text-secondary)] opacity-70">{msg.timestamp}</span>
                    </div>

                    <div
                      className={`max-w-[88%] rounded-2xl p-4 leading-relaxed shadow-sm ${
                        isUser
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium rounded-tr-none'
                          : 'bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-tl-none'
                      }`}
                    >
                  <div className="whitespace-pre-wrap space-y-1.5">
                    {msg.text.split('\n').map((line, lIdx) => {
                      if (line.startsWith('### ') || line.startsWith('## ')) {
                        return (
                          <h4 key={lIdx} className="font-bold text-[#E5D5B8] text-sm mt-2 mb-1">
                            {line.replace(/^#+\s*/, '')}
                          </h4>
                        );
                      }
                      if (line.startsWith('• ') || line.startsWith('- ')) {
                        return (
                          <div key={lIdx} className="flex items-start gap-1.5 pl-1 my-0.5">
                            <span className="text-[#C5A880] font-bold mt-0.5">•</span>
                            <span>{line.replace(/^[\s•-]+/, '')}</span>
                          </div>
                        );
                      }
                      return <p key={lIdx}>{line}</p>;
                    })}
                  </div>

                  {/* Actions cards */}
                  {msg.actions && (
                    <div className="mt-3.5 space-y-3 pt-3 border-t border-white/10">
                      {/* Properties */}
                      {msg.actions.matchedPropertyIds && msg.actions.matchedPropertyIds.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[10px] font-bold text-[#C5A880] uppercase tracking-wide flex items-center gap-1">
                            <Building className="w-3.5 h-3.5" /> Propiedades Coincidentes ({msg.actions.matchedPropertyIds.length})
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {msg.actions.matchedPropertyIds.map((pId) => {
                              const prop = properties.find((p) => p.id === pId);
                              if (!prop) return null;
                              return (
                                <div
                                  key={prop.id}
                                  className="p-2.5 rounded-xl bg-black/40 border border-white/10 hover:border-[#C5A880]/50 transition-all flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {prop.imageUrl ? (
                                      <img
                                        src={prop.imageUrl}
                                        alt={prop.title}
                                        className="w-11 h-11 rounded-lg object-cover flex-shrink-0"
                                      />
                                    ) : (
                                      <div className="w-11 h-11 rounded-lg bg-gray-800 flex items-center justify-center text-gray-500 flex-shrink-0">
                                        <Building className="w-5 h-5" />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <p className="font-semibold text-white truncate text-xs">{prop.title}</p>
                                      <p className="text-[11px] text-[#C5A880]">
                                        {prop.currencyPrimary || 'USD'} {(prop.priceUsd || 0).toLocaleString()} • {prop.location}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    {onSelectProperty && (
                                      <button
                                        onClick={() => onSelectProperty(prop)}
                                        className="px-2 py-1 text-[10px] font-medium bg-white/10 hover:bg-white/20 text-white rounded-lg"
                                      >
                                        Ver Ficha
                                      </button>
                                    )}
                                    <button
                                      onClick={() => {
                                        const text = `Hola, te comparto la ficha técnica de ${prop.title} (${prop.currencyPrimary || 'USD'} ${(prop.priceUsd || 0).toLocaleString()}): ${window.location.origin}/?ficha=${prop.id}`;
                                        handleSendWhatsApp('', text);
                                      }}
                                      className="p-1.5 text-emerald-400 hover:bg-emerald-500/20 rounded-lg"
                                      title="Compartir WhatsApp"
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

                      {/* Clients */}
                      {msg.actions.matchedClientIds && msg.actions.matchedClientIds.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[10px] font-bold text-sky-400 uppercase tracking-wide flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" /> Clientes Encontrados ({msg.actions.matchedClientIds.length})
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {msg.actions.matchedClientIds.map((cId) => {
                              const c = clients.find((item) => item.id === cId);
                              if (!c) return null;
                              return (
                                <div
                                  key={c.id}
                                  className="p-2.5 rounded-xl bg-black/40 border border-white/10 hover:border-sky-500/40 transition-all flex items-center justify-between"
                                >
                                  <div>
                                    <p className="font-semibold text-white text-xs">{c.nombre}</p>
                                    <p className="text-[10px] text-gray-400">
                                      {c.telefono} • {c.zonaDeseada || 'GAM'} • {c.estadoSeguimiento}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    {onSelectClient && (
                                      <button
                                        onClick={() => onSelectClient(c)}
                                        className="px-2 py-1 text-[10px] font-medium bg-white/10 hover:bg-white/20 text-white rounded-lg"
                                      >
                                        Detalle
                                      </button>
                                    )}
                                    <button
                                      onClick={() => handleSendWhatsApp(c.telefono, `Hola ${c.nombre}, le saluda ${effectiveAdvisorName} de ${currentBrandName}.`, c.id)}
                                      className="px-2 py-1 text-[10px] font-medium bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/30 rounded-lg flex items-center gap-1"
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

                      {/* WhatsApp Drafts */}
                      {msg.actions.whatsappDrafts && msg.actions.whatsappDrafts.length > 0 && (
                        <div className="space-y-2">
                          {msg.actions.whatsappDrafts.map((draft, dIdx) => {
                            const isAdvisor = draft.recipientType === 'ADVISOR';
                            const cardId = `crm-draft-${dIdx}-${msg.id}`;
                            return (
                              <div
                                key={dIdx}
                                className={`p-3.5 rounded-xl border ${
                                  isAdvisor
                                    ? 'bg-amber-950/20 border-amber-500/40'
                                    : 'bg-emerald-950/20 border-emerald-500/40'
                                }`}
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-1.5">
                                    {isAdvisor ? (
                                      <Smartphone className="w-4 h-4 text-amber-400" />
                                    ) : (
                                      <MessageSquare className="w-4 h-4 text-emerald-400" />
                                    )}
                                    <span
                                      className={`text-xs font-bold uppercase tracking-wider ${
                                        isAdvisor ? 'text-amber-300' : 'text-emerald-300'
                                      }`}
                                    >
                                      {isAdvisor ? '📱 Para tu Celular (Resumen Ejecutivo Asesor)' : `📤 Mensaje para Cliente: ${draft.recipientName}`}
                                    </span>
                                  </div>
                                  <span className="text-[11px] text-gray-400 font-mono">{draft.phone}</span>
                                </div>

                                <div className="p-3 rounded-lg bg-black/60 text-gray-200 font-mono text-[11px] whitespace-pre-wrap max-h-36 overflow-y-auto mb-3 border border-white/5">
                                  {draft.message}
                                </div>

                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => handleCopy(draft.message, cardId)}
                                    className="px-3 py-1.5 text-xs text-gray-300 hover:text-white bg-white/10 hover:bg-white/15 rounded-lg flex items-center gap-1.5 transition-colors"
                                  >
                                    {copiedId === cardId ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Copiado
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" /> Copiar Texto
                                      </>
                                    )}
                                  </button>
                                  <button
                                    onClick={() => handleSendWhatsApp(draft.phone, draft.message)}
                                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg text-white flex items-center gap-2 transition-all shadow-md ${
                                      isAdvisor
                                        ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-900/40'
                                        : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/40'
                                    }`}
                                  >
                                    <ExternalLink className="w-4 h-4" />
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
                        <div className="space-y-1.5 mt-2">
                          <div className="text-[10px] font-semibold text-purple-400 uppercase tracking-wide flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> Recordatorios de Citas Programadas
                          </div>
                          {msg.actions.calendarReminders.map((rem, rIdx) => (
                            <div
                              key={rIdx}
                              className="p-2.5 rounded-xl bg-purple-950/20 border border-purple-500/30 text-[11px]"
                            >
                              <div className="flex items-center justify-between font-semibold text-purple-200">
                                <span>{rem.title}</span>
                                <span className="text-[10px] text-purple-400">{rem.date}</span>
                              </div>
                              <p className="text-gray-300 mt-1">{rem.alertText}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 5. Registrar Nuevo Cliente */}
                      {msg.actions.newClientDrafts && msg.actions.newClientDrafts.length > 0 && (
                        <div className="space-y-1.5 mt-2">
                          <div className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wide flex items-center gap-1">
                            <Users className="w-3 h-3" /> Clientes Listos para Registrar
                          </div>
                          {msg.actions.newClientDrafts.map((client, cIdx) => (
                            <CrmClientDraftCard
                              key={cIdx}
                              client={client}
                              advisorName={effectiveAdvisorName}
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
            <div className="flex items-center gap-2 text-gray-400 text-xs px-2 py-1">
              <div className="w-6 h-6 rounded-lg bg-[#08090E] border border-[#C5A880]/30 overflow-hidden flex items-center justify-center p-0.5 animate-pulse">
                {currentBrandLogo ? (
                  <img
                    src={currentBrandLogo}
                    alt={currentBrandName}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#C5A880]" />
                )}
              </div>
              <span className="animate-pulse">
                {currentBrandName} AI analizando base de datos inmobiliaria y calendario...
              </span>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-raised)]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2.5"
          >
            <input
              type="text"
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              placeholder="Escribe tu consulta sobre propiedades, clientes, citas de agenda o 'enviar resumen a mi celular'..."
              disabled={isLoading}
              className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] rounded-xl px-4 py-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={isLoading || !inputPrompt.trim()}
              className="px-4 py-3 bg-[var(--accent-primary)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-[var(--accent-contrast)] rounded-xl font-bold text-xs transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Preguntar</span>
            </button>
          </form>

          {/* Model selector relocated to bottom toolbar */}
          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
            <div className="flex items-center gap-2">
              <span className="text-[var(--text-secondary)] text-[10px] font-medium">Motor IA:</span>
              <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-2 py-1">
                <Sparkles className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="text-xs bg-transparent text-[var(--text-primary)] focus:outline-none cursor-pointer"
                  title="Seleccionar motor IA Gemini"
                >
                  <option value="gemini-3.8-flash" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">🚀 Gemini 3.8 Flash (Recomendado)</option>
                  <option value="gemini-flash-latest" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">✨ Gemini Flash Latest</option>
                  <option value="gemini-3.1-flash-lite" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">⚡ Gemini Flash Lite</option>
                </select>
              </div>
            </div>
            <span className="text-[10px] text-[var(--text-secondary)]">Conectado con inventario en tiempo real</span>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
