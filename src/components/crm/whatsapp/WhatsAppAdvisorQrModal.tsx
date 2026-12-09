import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  QrCode,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Power,
  ShieldCheck,
  Bot,
  Zap,
  Flame,
  MessageSquare,
  Clock,
  ArrowRight,
  Send,
  Eye,
  Check,
  Battery,
  Sliders,
  Sparkles,
  KeyRound,
  Copy,
  Server,
  HelpCircle,
  CheckCheck,
  PhoneCall,
  Wifi,
  ExternalLink,
} from 'lucide-react';
import { useAgencySettings } from '../../../context/AgencySettingsContext';
import { useAuth } from '../../../context/AuthContext';
import {
  AdvisorWhatsAppInstance,
  getAdvisorInstancesFromStorage,
  generateAdvisorQrCode,
  generateAdvisorPairingCode,
  checkAdvisorConnectionStatus,
  subscribeAdvisorStream,
  confirmAdvisorPhoneConnected,
  disconnectAdvisorWhatsApp,
  toggleAdvisorAi,
  getGatewayConfig,
  saveGatewayConfig,
  getEngineApiUrl,
  WhatsAppGatewayConfig,
} from '../../../services/proptechWhatsAppEngine';
import { saveWhatsAppConversation } from '../../../services/whatsAppCaptureService';

interface WhatsAppAdvisorQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAdvisorId?: string;
  onLeadClassified?: () => void;
}

export const WhatsAppAdvisorQrModal: React.FC<WhatsAppAdvisorQrModalProps> = ({
  isOpen,
  onClose,
  initialAdvisorId,
  onLeadClassified,
}) => {
  const { settings, updateSettings } = useAgencySettings();
  const { user } = useAuth();

  const [instances, setInstances] = useState<AdvisorWhatsAppInstance[]>([]);
  const primaryAgent = settings.agents?.find((a) => a.isPrimary) || settings.agents?.[0];
  const [selectedAdvisorId, setSelectedAdvisorId] = useState<string>(
    initialAdvisorId || primaryAgent?.id || 'agent-director'
  );
  const [activeTab, setActiveTab] = useState<'pairing_code' | 'qr_code' | 'direct_phone' | 'gateway'>('pairing_code');
  const [loading, setLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Teléfono editable para vinculación con prevención de sobreescritura por polling
  const isPhoneUserEdited = useRef(false);
  const [phoneToConnect, setPhoneToConnect] = useState(
    primaryAgent?.phone || (primaryAgent as any)?.phoneWhatsapp ? `+${(primaryAgent as any).phoneWhatsapp}` : (settings.generalWhatsapp ? `+${settings.generalWhatsapp}` : '+506 7025-5586')
  );
  const [pairingCodeDisplay, setPairingCodeDisplay] = useState<string | null>(null);
  const [qrCodeImg, setQrCodeImg] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);

  // Gateway settings
  const [gatewayConfig, setGatewayConfig] = useState<WhatsAppGatewayConfig>(getGatewayConfig());
  const webhookUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/api/whatsapp/engine/webhook`
    : '/api/whatsapp/engine/webhook';

  // Simulador de prueba
  const [testLeadMessage, setTestLeadMessage] = useState(
    'Hola buenas tardes, vi en su web la casa en Escazú de $350,000. Tenemos la preaprobación lista con BAC Credomatic y quisiéramos coordinar una visita para este viernes a las 3:00 pm.'
  );
  const [isSimulatingChat, setIsSimulatingChat] = useState(false);
  const [simulationLog, setSimulationLog] = useState<string[]>([]);
  const [testInteractiveMessages, setTestInteractiveMessages] = useState<
    { id: string; sender: 'CLIENTE' | 'ASESOR'; text: string; time: string }[]
  >([]);
  const [sendTestToRealPhone, setSendTestToRealPhone] = useState(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'info' | 'error' | 'warning'; text: string } | null>(null);
  const [botMode, setBotMode] = useState<'SILENT_LISTENER' | 'AUTO_REPLY'>('SILENT_LISTENER');
  const [updatingBotMode, setUpdatingBotMode] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetch('/api/whatsapp/bot-mode')
        .then((r) => r.json())
        .then((data) => {
          if (data?.mode) setBotMode(data.mode);
        })
        .catch(() => {});
    }
    const onModeChanged = (ev: Event) => {
      const mode = (ev as CustomEvent)?.detail?.mode;
      if (mode === 'SILENT_LISTENER' || mode === 'AUTO_REPLY') {
        setBotMode(mode);
      }
    };
    window.addEventListener('whatsapp_bot_mode_changed', onModeChanged);
    return () => window.removeEventListener('whatsapp_bot_mode_changed', onModeChanged);
  }, [isOpen]);

  const handleToggleBotMode = async () => {
    const nextMode = botMode === 'SILENT_LISTENER' ? 'AUTO_REPLY' : 'SILENT_LISTENER';
    setUpdatingBotMode(true);
    try {
      const res = await fetch('/api/whatsapp/bot-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: nextMode }),
      });
      const data = await res.json();
      if (data?.success) {
        setBotMode(data.mode);
        window.dispatchEvent(new CustomEvent('whatsapp_bot_mode_changed', { detail: { mode: data.mode } }));
        setNotification({
          type: 'success',
          text: data.mode === 'SILENT_LISTENER'
            ? '🔇 Chatbot APAGADO: Prohibido enviar respuestas, seguimientos o recordatorios. La IA solo captura chats, actualiza etapas del embudo y agenda citas cuando tú confirmas día y hora.'
            : '🤖 Chatbot ACTIVO: Piloto automático activado. El bot responderá los mensajes de WhatsApp en primera persona.',
        });
      }
    } catch {
      setNotification({ type: 'error', text: 'Error al cambiar modo del bot' });
    } finally {
      setUpdatingBotMode(false);
    }
  };

  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Cargar instancias al abrir
  useEffect(() => {
    if (isOpen) {
      const list = getAdvisorInstancesFromStorage();
      setInstances(list);
      const defaultAgent = settings.agents?.find((a) => a.isPrimary) || settings.agents?.[0];
      const targetId = initialAdvisorId || defaultAgent?.id || (list.length > 0 ? list[0].advisorId : 'agent-director');
      setSelectedAdvisorId(targetId);

      const targetAgent = settings.agents.find((a) => a.id === targetId) || defaultAgent;
      const targetInst = list.find((i) => i.advisorId === targetId);
      const phone = targetInst?.connectedPhone || targetAgent?.phone || (targetAgent as any)?.phoneWhatsapp ? `+${(targetAgent as any).phoneWhatsapp}` : (settings.generalWhatsapp ? `+${settings.generalWhatsapp}` : '+506 7025-5586');
      
      isPhoneUserEdited.current = false;
      setPhoneToConnect(phone);
      if (targetInst?.pairingCode) {
        setPairingCodeDisplay(targetInst.pairingCode);
      }
      if (targetInst?.qrCodeDataUrl) {
        setQrCodeImg(targetInst.qrCodeDataUrl);
      }
    }
  }, [isOpen, initialAdvisorId, settings.agents]);

  // Sincronizar teléfono y estado al cambiar de asesor (respetando si el usuario está escribiendo un nuevo número)
  useEffect(() => {
    const targetAgent = settings.agents.find((a) => a.id === selectedAdvisorId);
    const targetInst = instances.find((i) => i.advisorId === selectedAdvisorId);
    if (!isPhoneUserEdited.current) {
      const phone = targetInst?.connectedPhone || targetAgent?.phone || (targetAgent as any)?.phoneWhatsapp ? `+${(targetAgent as any).phoneWhatsapp}` : (settings.generalWhatsapp ? `+${settings.generalWhatsapp}` : '+506 7025-5586');
      setPhoneToConnect(phone);
    }
    setPairingCodeDisplay(targetInst?.pairingCode || null);
    setQrCodeImg(targetInst?.qrCodeDataUrl || null);
    setNotification(null);
  }, [selectedAdvisorId, instances]);

  // Suscripción en tiempo real (SSE / WebSocket) + Polling de respaldo
  useEffect(() => {
    if (!isOpen) return;

    // 1. Suscripción en tiempo real vía SSE / WebSocket (recibe el QR y conexión al instante sin latencia)
    const unsubscribeStream = subscribeAdvisorStream(selectedAdvisorId, (data) => {
      if (data.status === 'CONNECTED' && data.connectedPhone) {
        if (!isPhoneUserEdited.current) {
          setPhoneToConnect(data.connectedPhone);
        }
        setQrLoading(false);
        setLoading(false);
      }
      if (data.qrCodeDataUrl) {
        setQrCodeImg(data.qrCodeDataUrl);
        setQrLoading(false);
      }
      if (data.pairingCode) {
        setPairingCodeDisplay(data.pairingCode);
        setLoading(false);
      }
      const updatedList = getAdvisorInstancesFromStorage();
      setInstances(updatedList);
    });

    // 2. Polling de respaldo cada 3s para máxima resiliencia ante cortes de red
    const checkStatus = async () => {
      try {
        const live = await checkAdvisorConnectionStatus(selectedAdvisorId);
        const updatedList = getAdvisorInstancesFromStorage();
        setInstances(updatedList);

        if (live.status === 'CONNECTED' && live.connectedPhone) {
          if (!isPhoneUserEdited.current) {
            setPhoneToConnect(live.connectedPhone);
          }
          setQrLoading(false);
        }
        if (live.qrCodeDataUrl && activeTab === 'qr_code') {
          setQrCodeImg(live.qrCodeDataUrl);
          setQrLoading(false);
        }
        if (live.pairingCode && activeTab === 'pairing_code') {
          setPairingCodeDisplay(live.pairingCode);
        }
      } catch (_) {}
    };

    checkStatus();
    pollingRef.current = setInterval(checkStatus, 3000);

    const handleInstancesEvent = () => {
      setInstances(getAdvisorInstancesFromStorage());
    };
    window.addEventListener('terravia_advisor_instances_changed', handleInstancesEvent);

    return () => {
      unsubscribeStream();
      if (pollingRef.current) clearInterval(pollingRef.current);
      window.removeEventListener('terravia_advisor_instances_changed', handleInstancesEvent);
    };
  }, [isOpen, selectedAdvisorId, activeTab]);

  // Auto-solicitar QR al entrar a la pestaña QR si aún no hay QR cargado
  useEffect(() => {
    if (isOpen && activeTab === 'qr_code' && !qrCodeImg && !qrLoading) {
      handleRequestQr(false);
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const currentInstance = instances.find((i) => i.advisorId === selectedAdvisorId);
  const activeAgent = settings.agents.find((a) => a.id === selectedAdvisorId) || {
    id: selectedAdvisorId,
    name: currentInstance?.advisorName || settings.agents[0]?.name || 'Director Inmobiliario',
    role: currentInstance?.advisorRole || 'Director Inmobiliario',
    phone: currentInstance?.advisorPhone || '+506 7025-5586',
  };

  const isConnected = currentInstance?.status === 'CONNECTED';

  // 1. SOLICITAR CÓDIGO OFICIAL DE EMPAREJAMIENTO DE WHATSAPP (PAIRING CODE)
  const handleRequestPairingCode = async (phoneOverride?: string) => {
    const rawTarget = phoneOverride || phoneToConnect;
    const clean = rawTarget.trim();
    if (!clean || clean.length < 8) {
      setNotification({
        type: 'warning',
        text: 'Por favor ingresa un número telefónico válido con código de país (ej: +506 7025-5586 o +506 8888-8888).',
      });
      return;
    }

    setLoading(true);
    setPairingCodeDisplay(null);
    setQrCodeImg(null);
    setNotification(null);

    try {
      // 1. Guardar de inmediato en settings para persistir el nuevo número en la instancia
      const cleanDigits = clean.replace(/\D/g, '');
      const formattedWithPlus = clean.startsWith('+') ? clean : `+${clean}`;
      const currentAgents = Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : [];
      const updatedAgents = currentAgents.map((a) =>
        a.id === selectedAdvisorId || currentAgents.length === 1
          ? {
              ...a,
              phone: formattedWithPlus,
              phoneWhatsapp: cleanDigits,
            }
          : a
      );
      await updateSettings({
        agents: updatedAgents,
        generalWhatsapp: cleanDigits,
      });

      // 2. Solicitar código oficial a WhatsApp para este número específico
      const res = await generateAdvisorPairingCode({
        advisorId: selectedAdvisorId,
        advisorName: activeAgent.name,
        advisorRole: activeAgent.role,
        advisorPhone: clean,
      });

      setPairingCodeDisplay(res.pairingCode);
      setInstances(getAdvisorInstancesFromStorage());

      setNotification({
        type: 'success',
        text: `✓ Código oficial emitido por WhatsApp para ${clean}: ${res.pairingCode}. Ingrésalo en WhatsApp móvil en "Vincular con el número de teléfono".`,
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        text: 'Error generando código: ' + (err?.message || err),
      });
    } finally {
      setLoading(false);
    }
  };

  // 2. SOLICITAR CÓDIGO QR OFICIAL DE WHATSAPP WEB
  const handleRequestQr = async (forceNew = false) => {
    setQrLoading(true);
    setNotification(null);
    if (forceNew) {
      setQrCodeImg(null);
    }

    try {
      const timeoutPromise = new Promise<{ qrDataUrl: string | null }>((_, reject) =>
        setTimeout(() => reject(new Error('Tiempo de espera agotado al conectar con el socket de WhatsApp.')), 12000)
      );

      const requestPromise = generateAdvisorQrCode({
        advisorId: selectedAdvisorId,
        advisorName: activeAgent.name,
        advisorRole: activeAgent.role,
        advisorPhone: phoneToConnect,
        forceNew,
      });

      const res = await Promise.race([requestPromise, timeoutPromise]);

      if (res?.qrDataUrl) {
        setQrCodeImg(res.qrDataUrl);
      }
      setInstances(getAdvisorInstancesFromStorage());

      if (forceNew) {
        setNotification({
          type: 'info',
          text: '✓ Solicitud de código QR enviada a WhatsApp. Si no aparece de inmediato, refresca o utiliza la pestaña "Código de 8 Dígitos".',
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'warning',
        text: 'Aviso de conexión: ' + (err?.message || err) + ' Recomendamos usar la pestaña "Código de 8 Dígitos (Recomendado Meta)".',
      });
    } finally {
      setQrLoading(false);
    }
  };

  // 3. CONEXIÓN DIRECTA / INMEDIATA EN CRM (Sin esperar cámara)
  const handleDirectConnect = async () => {
    const clean = phoneToConnect.trim();
    if (!clean || clean.length < 8) {
      setNotification({
        type: 'warning',
        text: 'Por favor ingresa un número de teléfono válido con código de país (ej: +506 7025-5586).',
      });
      return;
    }

    setLoading(true);
    setNotification(null);

    try {
      await confirmAdvisorPhoneConnected({
        advisorId: selectedAdvisorId,
        phoneNumber: clean,
      });

      const currentAgents = Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : [];
      const updatedAgents = currentAgents.map((a) =>
        a.id === selectedAdvisorId
          ? {
              ...a,
              phone: clean,
              phoneWhatsapp: clean.replace(/\D/g, ''),
            }
          : a
      );
      await updateSettings({ agents: updatedAgents });

      setInstances(getAdvisorInstancesFromStorage());

      setNotification({
        type: 'success',
        text: `✓ ¡Línea de WhatsApp de ${activeAgent.name} (${clean}) CONECTADA Y ACTIVADA EN EL CRM! El motor conversacional IA está listo para recibir mensajes y clasificar leads.`,
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        text: 'Error al conectar la línea: ' + (err?.message || err),
      });
    } finally {
      setLoading(false);
    }
  };

  // Desconectar y desvincular línea de inmediato
  const handleDisconnect = async () => {
    setLoading(true);
    setNotification(null);
    try {
      await disconnectAdvisorWhatsApp(selectedAdvisorId);
      const list = getAdvisorInstancesFromStorage();
      setInstances(list);
      setPairingCodeDisplay(null);
      setQrCodeImg(null);
      setNotification({
        type: 'info',
        text: `✓ La línea de WhatsApp de ${activeAgent.name} fue desconectada y desvinculada exitosamente del servidor. La sesión quedó liberada para generar un nuevo código.`,
      });
    } catch (e: any) {
      setNotification({ type: 'error', text: 'Error al desconectar: ' + (e?.message || e) });
    } finally {
      setLoading(false);
    }
  };

  // Desvincular y generar nuevo código en un solo paso
  const handleDisconnectAndRegenerateCode = async () => {
    setLoading(true);
    setNotification(null);
    try {
      await disconnectAdvisorWhatsApp(selectedAdvisorId);
      setPairingCodeDisplay(null);
      setQrCodeImg(null);
      await handleRequestPairingCode();
    } catch (e: any) {
      setNotification({ type: 'error', text: 'Error al regenerar código: ' + (e?.message || e) });
      setLoading(false);
    }
  };

  const handleCopyPairingCode = () => {
    if (!pairingCodeDisplay) return;
    const raw = pairingCodeDisplay.replace(/\s+/g, '');
    navigator.clipboard.writeText(raw);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 3000);
  };

  // Simulación interactiva real con IA y envío opcional a WhatsApp móvil
  const handleTestIncomingLead = async () => {
    const textMsg = testLeadMessage.trim();
    if (!textMsg) return;

    setIsSimulatingChat(true);
    setSimulationLog([]);

    const log = (msg: string) => {
      setSimulationLog((prev) => [...prev, msg]);
    };

    const targetPhone = phoneToConnect.trim();
    const shouldSendReal = sendTestToRealPhone && Boolean(targetPhone);

    log(`[1] 📩 Mensaje entrante recibido: "${textMsg}"`);
    log(`[2] 🛡️ Verificación de línea: Asesor ${activeAgent.name} (${targetPhone || 'Línea de Asesor'}).`);

    // Añadir mensaje del cliente a la bitácora interactiva
    setTestInteractiveMessages((prev) => [
      ...prev,
      {
        id: `cli-${Date.now()}`,
        sender: 'CLIENTE',
        text: textMsg,
        time: new Date().toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);

    log(`[3] ⏳ Simulando lectura humana orgánica (retardo natural de 1.5 seg)...`);
    await new Promise((r) => setTimeout(r, 1000));

    log(`[4] ✍️ Presencia 'composing' ("Escribiendo...") despachada.`);
    await new Promise((r) => setTimeout(r, 800));

    log(`[5] 🤖 Consultando motor IA de Gemini en primera persona singular como ${activeAgent.name}...`);

    try {
      const endpoint = getEngineApiUrl('/api/whatsapp/engine/simulate-incoming');
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advisorId: selectedAdvisorId,
          advisorName: activeAgent.name,
          advisorPhone: targetPhone || (activeAgent as any).phoneWhatsapp || (activeAgent as any).phone || settings.generalWhatsapp,
          agencyName: settings.agencyName || 'BrokerFlow',
          clientPhone: targetPhone || '+506 8877-4411',
          clientName: 'Dr. Roberto Vargas Céspedes',
          message: textMsg,
          targetPhoneToSend: shouldSendReal ? targetPhone : undefined,
        }),
      });

      const data = await resp.json();
      const reply = data.replyText || '¡Buenas tardes! Es un gusto saludarte. Con muchísimo gusto, déjame revisar mi agenda de visitas y te confirmo para coordinar.';
      const ext = data.conversation?.extraccion;

      log(`[6] 💬 Respuesta conversacional generada: "${reply}"`);

      setTestInteractiveMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'ASESOR',
          text: reply,
          time: new Date().toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      if (data.notificacionInternaFormateada) {
        log(`[7] 🚨 Reporte Oficial Generado:\n${data.notificacionInternaFormateada}`);
      } else if (ext) {
        log(`[7] 🔥 Clasificación del Lead: ${ext.temperatura?.global || 'CALIENTE'} (${ext.resumenEjecutivo || 'Prospecto calificado'}). Prioridad: ${ext.prioridad?.nivel || 'ALTA'} (${ext.prioridad?.score || 85}/100).`);
      }

      if (data.sentToWhatsApp) {
        log(`[8] 📱 ✅ ¡ENVIADO A TU WHATSAPP MÓVIL (+${targetPhone})! Revisa tu aplicación de WhatsApp en tu teléfono.`);
        setNotification({
          type: 'success',
          text: `✓ ¡Mensaje conversacional enviado a tu WhatsApp móvil (+${targetPhone})! Revisa tu teléfono.`,
        });
      } else if (shouldSendReal && data.whatsappSendError) {
        log(`[8] ⚠️ Nota de WhatsApp: ${data.whatsappSendError}`);
        setNotification({
          type: 'warning',
          text: data.whatsappSendError,
        });
      } else {
        log(`[8] ℹ️ Interacción registrada en vivo en el CRM y clasificada para dar seguimiento.`);
      }

      // Guardar también en el almacenamiento local
      if (data.conversation) {
        await saveWhatsAppConversation(data.conversation);
      }

      if (onLeadClassified) onLeadClassified();
    } catch (err: any) {
      log(`[Error] Falló el procesamiento de prueba: ${err?.message || err}`);
    } finally {
      setIsSimulatingChat(false);
      setTestLeadMessage('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#0A0A0A] rounded-2xl max-w-4xl w-full overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.95)] border border-white/10 text-[#E0E0E0] max-h-[94vh] flex flex-col">
        {/* Header Modal */}
        <div className="bg-[#050505] p-5 border-b border-white/10 flex items-center justify-between relative shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#25D366]/15 border border-[#25D366]/40 flex items-center justify-center text-[#25D366]">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#25D366]">
                  Conexión Oficial WhatsApp Multi-Device
                </span>
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isConnected ? 'bg-[#00FF88] animate-pulse shadow-[0_0_10px_#00FF88]' : 'bg-[#D4AF37]'
                  }`}
                ></span>
              </div>
              <h3 className="font-serif-luxury text-xl font-light text-white tracking-wide mt-0.5">
                Vincular Teléfono de Asesor y Activar Chatbot IA
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 border border-white/10 text-white/60 hover:text-white flex items-center justify-center transition cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
          {/* Notification Alert */}
          {notification && (
            <div
              className={`p-3.5 rounded-xl border flex items-start gap-2.5 animate-in fade-in ${
                notification.type === 'success'
                  ? 'bg-[#00FF88]/10 border-[#00FF88]/30 text-[#00FF88]'
                  : notification.type === 'error'
                  ? 'bg-rose-950/40 border-rose-500/30 text-rose-300'
                  : notification.type === 'warning'
                  ? 'bg-amber-950/40 border-amber-500/30 text-amber-300'
                  : 'bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#D4AF37]'
              }`}
            >
              {notification.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="text-xs leading-relaxed">{notification.text}</span>
            </div>
          )}

          {/* Selector de Asesor (Multi-Tenant por Corredor) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-white/80 uppercase tracking-wider flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#D4AF37]" />
                Seleccionar Asesor para Conectar Línea:
              </label>
              <span className="text-[10px] text-white/40">
                Cada asesor recibe sus propios chats y su bot conversa encarnando su nombre
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(Array.isArray(settings?.agents) ? settings.agents : []).map((agent) => {
                const inst = instances.find((i) => i.advisorId === agent.id);
                const isSelected = selectedAdvisorId === agent.id;
                const isAgentConnected = inst?.status === 'CONNECTED';

                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => {
                      setSelectedAdvisorId(agent.id);
                      setNotification(null);
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center gap-3 relative ${
                      isSelected
                        ? 'bg-[#25D366]/10 border-[#25D366] shadow-md'
                        : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="relative">
                      <img
                        src={agent.photoUrl || agent.avatarUrl}
                        alt={agent.name}
                        className="w-10 h-10 rounded-full object-cover border border-white/15"
                      />
                      <span
                        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#0A0A0A] ${
                          isAgentConnected ? 'bg-[#00FF88]' : 'bg-white/30'
                        }`}
                      ></span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-xs font-bold text-white truncate">{agent.name}</h4>
                      </div>
                      <p className="text-[10px] text-white/50 truncate">{agent.role}</p>
                      <p className="text-[10px] font-mono text-[#D4AF37] truncate mt-0.5">
                        {inst?.connectedPhone || agent.phone || '+506 7025-5586'}
                      </p>
                    </div>

                    {isAgentConnected && (
                      <span className="text-[9px] bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 px-1.5 py-0.5 rounded font-mono shrink-0">
                        Online
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Navegación por Pestañas */}
          <div className="flex border-b border-white/10 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('pairing_code')}
              className={`flex-1 py-3 px-3 font-semibold text-center border-b-2 transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'pairing_code'
                  ? 'border-[#25D366] text-[#25D366] bg-[#25D366]/5'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <KeyRound className="w-4 h-4 text-[#25D366]" />
              <span>Código de 8 Dígitos (Recomendado Meta)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('qr_code')}
              className={`flex-1 py-3 px-3 font-semibold text-center border-b-2 transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'qr_code'
                  ? 'border-[#D4AF37] text-[#D4AF37] bg-[#D4AF37]/5'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <QrCode className="w-4 h-4 text-[#D4AF37]" />
              <span>Escanear Código QR Oficial</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('direct_phone')}
              className={`py-3 px-3 font-medium text-center border-b-2 transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'direct_phone'
                  ? 'border-white text-white bg-white/5'
                  : 'border-transparent text-white/40 hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Modo CRM Directo</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('gateway')}
              className={`py-3 px-3 font-medium text-center border-b-2 transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'gateway'
                  ? 'border-white text-white bg-white/5'
                  : 'border-transparent text-white/40 hover:text-white'
              }`}
            >
              <Server className="w-3.5 h-3.5" />
              <span>Gateway Webhook</span>
            </button>
          </div>

          {/* TAB 1: VINCULAR CON CÓDIGO DE 8 DÍGITOS (PAIRING CODE OFICIAL META) */}
          {activeTab === 'pairing_code' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Panel Izquierdo: Generador de Código (7 cols) */}
                <div className="md:col-span-7 bg-[#070707] rounded-2xl p-5 border border-white/10 space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-white/5">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#25D366]" />
                        <span>Vincular WhatsApp de {activeAgent.name} con Código</span>
                      </h4>
                      <p className="text-[11px] text-white/50 mt-0.5 leading-relaxed">
                        Este código es emitido en vivo por WhatsApp/Meta para vincular tu teléfono sin depender de la cámara.
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 shrink-0">
                      <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-[#00FF88] animate-pulse' : 'bg-amber-400'}`}></span>
                      <span className="text-[10px] font-mono font-medium text-white/80">
                        {isConnected ? 'WHATSAPP CONECTADO' : 'ESPERANDO CÓDIGO'}
                      </span>
                    </div>
                  </div>

                  {/* Estado si ya está conectado */}
                  {isConnected ? (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-[#00FF88]/10 border border-[#00FF88]/30 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#00FF88] flex items-center gap-1.5 text-xs">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>¡WhatsApp Vinculado y Activo con Éxito!</span>
                          </span>
                          <span className="text-[11px] text-white/90 font-mono font-bold bg-black/50 px-2.5 py-1 rounded border border-[#00FF88]/40">
                            {currentInstance?.connectedPhone || phoneToConnect}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/70 leading-relaxed">
                          El socket de WhatsApp está online en tiempo real para <strong>{activeAgent.name}</strong>.</p>

                        {/* INTERRUPTOR MAESTRO: CHATBOT SILENCIOSO VS ACTIVO */}
                        <div className="p-3 rounded-lg bg-black/50 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start sm:items-center gap-2.5">
                            <span className={`w-3 h-3 rounded-full shrink-0 mt-0.5 sm:mt-0 ${botMode === 'SILENT_LISTENER' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-ping'}`} />
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-white">
                                  {botMode === 'SILENT_LISTENER' ? '🔇 Modo Chatbot: APAGADO / SILENCIOSO' : '🤖 Modo Chatbot: PILOTO AUTOMÁTICO'}
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${botMode === 'SILENT_LISTENER' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}`}>
                                  {botMode === 'SILENT_LISTENER' ? 'Solo Captura CRM' : 'Bot Responde'}
                                </span>
                              </div>
                              <p className="text-[11px] text-white/60 mt-0.5">
                                {botMode === 'SILENT_LISTENER'
                                  ? 'El bot tiene prohibido enviar respuestas, seguimientos o recordatorios por WhatsApp. Solo captura conversaciones, mueve el embudo y agenda citas cuando tú confirmas día y hora al cliente.'
                                  : 'El bot IA responderá de forma inmediata y automática a los clientes en WhatsApp.'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={updatingBotMode}
                            onClick={handleToggleBotMode}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out self-end sm:self-center ${
                              botMode === 'AUTO_REPLY' ? 'bg-amber-500 shadow-md shadow-amber-500/30' : 'bg-emerald-600 shadow-md shadow-emerald-500/30'
                            } ${updatingBotMode ? 'opacity-50 cursor-wait' : ''}`}
                            title={botMode === 'SILENT_LISTENER' ? 'Click para activar respuestas del bot' : 'Click para silenciar bot'}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                botMode === 'AUTO_REPLY' ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={handleDisconnect}
                            disabled={loading}
                            className="py-2 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-medium text-xs transition cursor-pointer border border-rose-500/30"
                          >
                            {loading ? 'Procesando...' : 'Desconectar Línea'}
                          </button>
                        </div>
                      </div>

                      {/* Sección para cambiar a otro número telefónico cuando ya está conectado */}
                      <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-white flex items-center gap-1.5">
                            <Smartphone className="w-3.5 h-3.5 text-[#25D366]" />
                            <span>Cambiar a otro número de WhatsApp:</span>
                          </label>
                          <span className="text-[10px] text-white/40">Permite enlazar cualquier número</span>
                        </div>
                        <p className="text-[11px] text-white/60">
                          Si deseas cambiar la línea a otro teléfono o entregar el código a un número diferente, escribe el número aquí:
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={phoneToConnect}
                            onChange={(e) => {
                              isPhoneUserEdited.current = true;
                              setPhoneToConnect(e.target.value);
                            }}
                            placeholder="+506 8888-8888"
                            className="flex-1 bg-[#050505] border border-white/15 rounded-xl px-4 py-2 text-sm font-mono text-white placeholder:text-white/30 focus:border-[#25D366] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRequestPairingCode()}
                            disabled={loading}
                            className="py-2 px-4 bg-[#25D366] hover:bg-[#20ba5a] text-black font-bold text-xs rounded-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50 shadow-md"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                            <span>{loading ? 'Generando...' : 'Vincular Este Número'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Formulario de Teléfono */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-medium text-white/80 block">
                            Número de WhatsApp a Vincular (con código de país):
                          </label>
                          {isPhoneUserEdited.current && (
                            <span className="text-[10px] text-[#25D366] font-mono">Número personalizado</span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={phoneToConnect}
                            onChange={(e) => {
                              isPhoneUserEdited.current = true;
                              setPhoneToConnect(e.target.value);
                            }}
                            placeholder="+506 7025-5586"
                            className="flex-1 bg-[#050505] border border-white/15 rounded-xl px-4 py-2.5 text-sm font-mono text-white placeholder:text-white/30 focus:border-[#25D366] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRequestPairingCode()}
                            disabled={loading}
                            className="py-2.5 px-4 bg-[#25D366] hover:bg-[#20ba5a] text-black font-bold text-xs rounded-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50 shadow-md"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                            <span>{loading ? 'Generando...' : 'Obtener Código'}</span>
                          </button>
                        </div>
                        <p className="text-[10px] text-white/40">
                          Puedes escribir cualquier número nacional o internacional (ej: <strong>+506 7025-5586</strong> o <strong>50670255586</strong>).
                        </p>
                      </div>

                      {/* Display del Código de 8 Dígitos */}
                      {pairingCodeDisplay ? (
                        <div className="p-4 rounded-xl bg-gradient-to-b from-[#25D366]/10 to-black border border-[#25D366]/40 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] uppercase font-bold text-[#25D366] tracking-wider">
                              Código de Vinculación Oficial emitido por Meta:
                            </span>
                            <span className="text-[10px] text-white/50">Expira en ~3 minutos</span>
                          </div>

                          <div className="flex items-center justify-center gap-1.5 sm:gap-2 py-2">
                            {pairingCodeDisplay.replace(/\s+/g, '').split('').map((char, idx) => (
                              <React.Fragment key={idx}>
                                {idx === 4 && <span className="text-white/30 font-bold text-lg px-0.5">-</span>}
                                <span className="w-8 h-10 sm:w-10 sm:h-12 rounded-lg bg-black/80 border-2 border-[#25D366] flex items-center justify-center font-mono text-lg sm:text-xl font-black text-white shadow-[0_0_15px_rgba(37,211,102,0.25)] select-all">
                                  {char}
                                </span>
                              </React.Fragment>
                            ))}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                            <button
                              type="button"
                              onClick={handleCopyPairingCode}
                              className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition cursor-pointer"
                            >
                              {copiedCode ? <Check className="w-3.5 h-3.5 text-[#00FF88]" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedCode ? '¡Código Copiado!' : 'Copiar Código'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRequestPairingCode()}
                              disabled={loading}
                              className="text-[11px] text-white/50 hover:text-white flex items-center gap-1 transition cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Generar nuevo código</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 text-center space-y-2">
                          <p className="text-white/60 text-xs">
                            Presiona <strong>"Obtener Código"</strong> para que el servidor solicite tu código de 8 dígitos directamente a WhatsApp.
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Panel Derecho: Instrucciones Paso a Paso (5 cols) */}
                <div className="md:col-span-5 bg-[#070707] rounded-2xl p-5 border border-white/10 space-y-3.5 flex flex-col justify-between">
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <HelpCircle className="w-4 h-4 text-[#D4AF37]" />
                      <span>Cómo ingresarlo en WhatsApp móvil:</span>
                    </h4>

                    <ol className="space-y-2.5 text-white/80 text-[11px]">
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                          1
                        </span>
                        <span>Abre <strong>WhatsApp</strong> en tu celular.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                          2
                        </span>
                        <span>
                          Toca <strong>Menú (⋮)</strong> en Android o <strong>Configuración</strong> en iPhone.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                          3
                        </span>
                        <span>
                          Selecciona <strong>Dispositivos vinculados</strong> y toca <strong>Vincular un dispositivo</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#25D366] text-black font-bold flex items-center justify-center shrink-0 text-[10px]">
                          4
                        </span>
                        <span>
                          Toca abajo en: <strong>"Vincular con el número de teléfono"</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#25D366] text-black font-bold flex items-center justify-center shrink-0 text-[10px]">
                          5
                        </span>
                        <span>
                          Escribe el código de 8 caracteres. WhatsApp se vinculará de inmediato sin errores.
                        </span>
                      </li>
                    </ol>
                  </div>

                  <div className="p-3 rounded-xl bg-[#25D366]/10 border border-[#25D366]/30 text-[10px] text-[#00FF88] leading-relaxed">
                    ✓ <strong>Ventaja técnica:</strong> Este método no produce los fallos de cámara o advertencias de escaneo y funciona en cualquier teléfono.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ESCANEAR CÓDIGO QR OFICIAL */}
          {activeTab === 'qr_code' && (
            <div className="bg-[#070707] rounded-2xl p-5 border border-white/10 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                {/* QR Code Container (6 cols) */}
                <div className="md:col-span-6 flex flex-col items-center justify-center space-y-3">
                  <div className="p-3 bg-white rounded-2xl shadow-[0_0_30px_rgba(212,175,55,0.2)] border-2 border-[#D4AF37]/50 inline-block relative">
                    {qrLoading && (
                      <div className="absolute inset-0 bg-white/95 backdrop-blur-xs rounded-2xl flex flex-col items-center justify-center gap-2 z-10 p-4 text-center">
                        <RefreshCw className="w-8 h-8 text-[#D4AF37] animate-spin" />
                        <span className="text-black font-bold text-xs">Conectando con WhatsApp...</span>
                        <span className="text-black/60 text-[10px]">Estableciendo canal seguro oficial</span>
                      </div>
                    )}
                    {qrCodeImg ? (
                      <img
                        src={qrCodeImg}
                        alt="Código QR WhatsApp Oficial"
                        className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded"
                      />
                    ) : (
                      <div className="w-56 h-56 flex flex-col items-center justify-center text-zinc-600 gap-2.5 p-4 text-center">
                        <QrCode className="w-12 h-12 stroke-1 text-zinc-400" />
                        <span className="text-xs text-zinc-700 font-medium">Código QR en espera</span>
                        <button
                          type="button"
                          onClick={() => handleRequestQr(true)}
                          disabled={qrLoading}
                          className="px-3 py-1.5 bg-[#D4AF37] text-black font-bold text-xs rounded-lg shadow hover:bg-[#E5C158] transition cursor-pointer"
                        >
                          Generar Código QR
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleRequestQr(true)}
                      disabled={qrLoading}
                      className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${qrLoading ? 'animate-spin' : ''}`} />
                      <span>Refrescar Código QR</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('pairing_code')}
                      className="py-2 px-3 rounded-xl bg-[#25D366] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Usar Código de 8 Dígitos</span>
                    </button>
                  </div>
                </div>

                {/* Instrucciones QR (6 cols) */}
                <div className="md:col-span-6 space-y-3">
                  <div className="p-3 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] space-y-1">
                    <h4 className="font-bold text-xs flex items-center gap-1.5">
                      <QrCode className="w-4 h-4" />
                      <span>Código QR Oficial de WhatsApp Web</span>
                    </h4>
                    <p className="text-[11px] text-white/80 leading-relaxed">
                      Generado mediante el protocolo Multi-Device de WhatsApp con firma Ubuntu Chrome compatible.
                    </p>
                  </div>

                  <ol className="space-y-2 text-white/80 text-[11px]">
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        1
                      </span>
                      <span>Abre WhatsApp en tu teléfono.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        2
                      </span>
                      <span>Ve a <strong>Dispositivos vinculados</strong> &gt; <strong>Vincular un dispositivo</strong>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        3
                      </span>
                      <span>Apunta la cámara de tu celular a este código QR.</span>
                    </li>
                  </ol>

                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 text-[10px] text-white/50 leading-relaxed">
                    ⚠️ <em>Nota:</em> Si tu cámara tiene problemas de enfoque o WhatsApp muestra un mensaje de advertencia, usa la pestaña <strong>"Código de 8 Dígitos"</strong> que vincula directamente por número.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CONEXIÓN DIRECTA INMEDIATA EN CRM */}
          {activeTab === 'direct_phone' && (
            <div className="bg-[#070707] rounded-2xl p-5 border border-white/10 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <PhoneCall className="w-4 h-4 text-[#25D366]" />
                    <span>Activar Línea Telefónica Directamente en el CRM</span>
                  </h4>
                  <p className="text-[11px] text-white/50 mt-0.5 leading-relaxed">
                    Permite registrar la línea y dejar activo el chatbot en el CRM sin necesidad de escanear en este instante.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-white/80 block">
                  Número Telefónico de WhatsApp del Asesor:
                </label>
                <input
                  type="text"
                  value={phoneToConnect}
                  onChange={(e) => setPhoneToConnect(e.target.value)}
                  placeholder="+506 7025-5586"
                  className="w-full bg-[#050505] border border-white/15 rounded-xl px-4 py-3 text-base font-mono text-white placeholder:text-white/30 focus:border-[#25D366] outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleDirectConnect}
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-black font-bold text-xs uppercase tracking-wider transition shadow-[0_0_25px_rgba(37,211,102,0.3)] cursor-pointer flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4 stroke-[2.5]" />
                <span>{loading ? 'Activando...' : `Activar WhatsApp de ${activeAgent.name} en CRM`}</span>
              </button>
            </div>
          )}

          {/* TAB 4: WEBHOOK Y CONFIGURACIÓN GATEWAY DOCKER */}
          {activeTab === 'gateway' && (
            <div className="bg-[#070707] rounded-2xl p-5 border border-white/10 space-y-4">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Server className="w-4 h-4 text-[#D4AF37]" />
                  <span>URL de Webhook del CRM (Para Evolution API o Servidores Externos)</span>
                </h4>
                <p className="text-[11px] text-white/50 mt-1 leading-relaxed">
                  Si utilizas un contenedor Docker de Evolution API en tu propio servidor VPS o nube, copia esta URL y configúrala como Webhook destino para sincronizar todos los mensajes:
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-white/80 block">
                  URL del Webhook de este CRM:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={webhookUrl}
                    className="flex-1 bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#D4AF37] select-all outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyWebhook}
                    className="py-2.5 px-4 bg-white/10 hover:bg-white/15 text-white font-medium text-xs rounded-xl border border-white/10 transition cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    {copiedWebhook ? <Check className="w-3.5 h-3.5 text-[#00FF88]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedWebhook ? '¡Copiado!' : 'Copiar URL'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SIMULADOR EN VIVO PARA PROBAR EL CHATBOT */}
          <div className="p-4 rounded-2xl bg-[#050505] border border-white/10 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                <h4 className="text-xs font-bold text-white">
                  Simulador de Conversación Natural y Envío a WhatsApp Móvil
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${
                    isConnected
                      ? 'bg-[#00FF88]/10 text-[#00FF88] border-[#00FF88]/30'
                      : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-[#00FF88] animate-pulse' : 'bg-amber-400'}`}></span>
                  {isConnected ? `Online (+${phoneToConnect.replace(/\D/g, '')})` : 'Offline (Modo Simulación CRM)'}
                </span>
              </div>
            </div>

            {/* Control para despachar al WhatsApp real */}
            <div className="bg-black/40 p-3 rounded-xl border border-white/5 space-y-2 text-[11px]">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer select-none text-white/90 font-medium">
                  <input
                    type="checkbox"
                    checked={sendTestToRealPhone}
                    onChange={(e) => setSendTestToRealPhone(e.target.checked)}
                    className="rounded bg-black border-white/20 text-[#25D366] focus:ring-0 cursor-pointer"
                  />
                  <span>Enviar mensaje conversacional real al WhatsApp:</span>
                </label>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-white/10 bg-white/5">
                  {isConnected ? (
                    <span className="text-[#00FF88] flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#00FF88] animate-pulse"></span>Conectado a Meta</span>
                  ) : (
                    <span className="text-amber-400">○ No vinculado aún</span>
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <input
                  type="text"
                  value={phoneToConnect}
                  onChange={(e) => setPhoneToConnect(e.target.value)}
                  placeholder="+506 7025-5586"
                  className="bg-black/70 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white/90 font-mono w-48 focus:border-[#25D366] outline-none"
                />
                <span className="text-[10px] text-white/40">
                  {isConnected ? '✓ Recibirás la respuesta en este WhatsApp' : '⚠️ Vincula tu línea arriba para recibirlo en tu móvil'}
                </span>
              </div>
            </div>

            {/* Chat Interactivo en Vivo */}
            {testInteractiveMessages.length > 0 && (
              <div className="bg-[#0A0D12] border border-white/10 rounded-xl p-3.5 max-h-56 overflow-y-auto space-y-2.5 shadow-inner">
                {testInteractiveMessages.map((m) => {
                  const isCli = m.sender === 'CLIENTE';
                  return (
                    <div key={m.id} className={`flex flex-col ${isCli ? 'items-start' : 'items-end'}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-sm ${
                          isCli
                            ? 'bg-[#202C33] text-gray-200 rounded-tl-none border border-white/5'
                            : 'bg-[#005C4B] text-white rounded-tr-none'
                        }`}
                      >
                        <span className="text-[10px] font-bold block mb-0.5 opacity-75">
                          {isCli ? 'Cliente Prospecto' : `${activeAgent.name} (Asesor IA)`}
                        </span>
                        <p className="whitespace-pre-line">{m.text}</p>
                        <span className="text-[9px] text-right block mt-1 opacity-60 font-mono">
                          {m.time}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {isSimulatingChat && (
                  <div className="flex items-center gap-2 text-emerald-400 text-xs py-1">
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                    <span>{activeAgent.name} está escribiendo...</span>
                  </div>
                )}
              </div>
            )}

            {/* Botones de preguntas frecuentes de prueba */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <span className="text-[10px] text-white/40 py-1">Pruebas rápidas:</span>
              <button
                type="button"
                onClick={() =>
                  setTestLeadMessage(
                    'Hola buenas tardes, vi en su web la casa en Escazú de $350,000. Tenemos crédito BAC listo y queremos visitarla este viernes.'
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 text-[10px] border border-white/5 transition cursor-pointer"
              >
                Casa en Escazú ($350k)
              </button>
              <button
                type="button"
                onClick={() =>
                  setTestLeadMessage(
                    'Buenas tardes, tengo un lote en Santa Ana de 800m2 con plano visado y deseo ponerlo a la venta con ustedes.'
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 text-[10px] border border-white/5 transition cursor-pointer"
              >
                Venta de Lote (Santa Ana)
              </button>
              <button
                type="button"
                onClick={() =>
                  setTestLeadMessage('¿Qué casas tienen disponibles para alquiler en Rohrmoser con 3 habitaciones?')
                }
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 text-[10px] border border-white/5 transition cursor-pointer"
              >
                Alquiler en Rohrmoser
              </button>
            </div>

            {/* Input y Botón de Envío */}
            <div className="flex gap-2">
              <input
                type="text"
                value={testLeadMessage}
                onChange={(e) => setTestLeadMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleTestIncomingLead();
                }}
                placeholder="Escribe como si fueras un cliente en WhatsApp..."
                className="flex-1 bg-[#0A0A0A] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-[#25D366] outline-none"
              />
              <button
                type="button"
                onClick={handleTestIncomingLead}
                disabled={isSimulatingChat || !testLeadMessage.trim()}
                className="py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSimulatingChat ? 'Conversando...' : 'Enviar Prueba'}</span>
              </button>
            </div>

            {simulationLog.length > 0 && (
              <div className="p-3 rounded-xl bg-black/60 border border-white/5 font-mono text-[11px] space-y-1 max-h-40 overflow-y-auto">
                {simulationLog.map((line, idx) => (
                  <div
                    key={idx}
                    className={`${
                      line.includes('CALIENTE') || line.includes('🚨')
                        ? 'text-[#FF4444] font-bold'
                        : line.includes('💬') || line.includes('ENVIADO')
                        ? 'text-[#00FF88]'
                        : 'text-white/70'
                    }`}
                  >
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#050505] border-t border-white/10 flex items-center justify-between shrink-0 text-[11px]">
          <span className="text-white/40 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00FF88]" />
            Líneas de WhatsApp sincronizadas con el CRM y clasificadas por IA.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="py-2 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
