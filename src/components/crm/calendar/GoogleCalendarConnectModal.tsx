import React, { useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  RefreshCw,
  Check,
  Upload,
  Download,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  X,
  Sparkles,
  Link2,
  FileText,
  ClipboardPaste,
  Trash2,
  CheckCircle2,
  Globe,
  Copy,
} from 'lucide-react';
import { CrmCalendarEvent, GoogleCalendarSyncConfig } from '../../../types';
import { fetchCalendarEvents } from '../../../services/calendarService';
import {
  getGoogleSyncConfig,
  saveGoogleSyncConfig,
  syncGoogleCalendar,
  downloadCalendarIcsFile,
  sanitizeIcalUrl,
  validateIcalUrl,
} from '../../../services/googleCalendarSyncService';

interface GoogleCalendarConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  crmEvents: CrmCalendarEvent[];
  onEventsUpdated: (updatedEvents: CrmCalendarEvent[]) => void;
}

export const GoogleCalendarConnectModal: React.FC<GoogleCalendarConnectModalProps> = ({
  isOpen,
  onClose,
  crmEvents,
  onEventsUpdated,
}) => {
  const [config, setConfig] = useState<GoogleCalendarSyncConfig>(() => getGoogleSyncConfig());
  const [icalUrlInput, setIcalUrlInput] = useState(config.icalUrl || '');
  const [rawIcsInput, setRawIcsInput] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'LIVE_FEED' | 'ICAL' | 'PASTE_ICS' | 'DEMO' | 'EXPORT'>('LIVE_FEED');
  const [feedCopied, setFeedCopied] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const current = getGoogleSyncConfig();
      setConfig(current);
      if (current.icalUrl) {
        setIcalUrlInput(current.icalUrl);
      }
      setSyncMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Real-time analysis of the input URL
  const sanitizedInput = sanitizeIcalUrl(icalUrlInput);
  const isGoogleCalendarUiUrl =
    sanitizedInput.includes('calendar.google.com') &&
    !sanitizedInput.includes('/ical/') &&
    !sanitizedInput.toLowerCase().endsWith('.ics');
  const isValidIcalUrl =
    sanitizedInput.startsWith('https://') &&
    (sanitizedInput.includes('/ical/') || sanitizedInput.toLowerCase().endsWith('.ics'));

  // Paste from clipboard helper
  const handlePasteFromClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          const cleaned = sanitizeIcalUrl(text);
          setIcalUrlInput(cleaned);
          setSyncMessage(null);
        }
      }
    } catch (err) {
      console.warn('Clipboard read failed:', err);
    }
  };

  const handleSyncWithIcal = async () => {
    const url = sanitizeIcalUrl(icalUrlInput);

    if (!url || url === 'https://') {
      setSyncMessage({
        type: 'warning',
        text: 'Por favor ingresa la Dirección Secreta iCal de Google Calendar antes de sincronizar.',
      });
      return;
    }

    if (url !== icalUrlInput) {
      setIcalUrlInput(url);
    }

    if (isGoogleCalendarUiUrl) {
      setSyncMessage({
        type: 'error',
        text: 'Has pegado el enlace del navegador de Google Calendar. Debes copiar la "Dirección secreta en formato iCal" que termina en /basic.ics siguiendo los pasos indicados abajo.',
      });
      return;
    }

    setSyncing(true);
    setSyncMessage(null);

    try {
      const result = await syncGoogleCalendar(url);
      if (result.success) {
        const updatedConfig = getGoogleSyncConfig();
        setConfig(updatedConfig);

        setSyncMessage({
          type: 'success',
          text: `¡Sincronización exitosa con ${result.calendarName || 'Google Calendar'}! Se enlazaron ${result.count} actividades en tiempo real. Los choques de horario se detectarán automáticamente.`,
        });

        // Retrieve full merged events list from calendar storage
        const freshEvents = await fetchCalendarEvents();
        onEventsUpdated(freshEvents);
      } else {
        setSyncMessage({
          type: 'error',
          text: result.error || 'No se pudo acceder a la dirección iCal. Revisa que sea la dirección secreta.',
        });
      }
    } catch (err: any) {
      setSyncMessage({
        type: 'error',
        text: err?.message || 'Error al conectar con Google Calendar.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSyncWithRawIcs = async () => {
    if (!rawIcsInput.trim()) {
      setSyncMessage({
        type: 'warning',
        text: 'Por favor pega el código o texto .ics del calendario.',
      });
      return;
    }

    setSyncing(true);
    setSyncMessage(null);

    try {
      const result = await syncGoogleCalendar(undefined, rawIcsInput.trim());
      if (result.success) {
        const updatedConfig = getGoogleSyncConfig();
        setConfig(updatedConfig);

        setSyncMessage({
          type: 'success',
          text: `¡Contenido importado con éxito! Se cargaron ${result.count} actividades desde el texto iCalendar.`,
        });

        const freshEvents = await fetchCalendarEvents();
        onEventsUpdated(freshEvents);
      } else {
        setSyncMessage({
          type: 'error',
          text: result.error || 'El texto pegado no contiene actividades iCal válidas.',
        });
      }
    } catch (err: any) {
      setSyncMessage({
        type: 'error',
        text: err?.message || 'Error al procesar el texto iCal.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleLoadDemoGoogleEvents = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const result = await syncGoogleCalendar(undefined);
      if (result.success) {
        setSyncMessage({
          type: 'success',
          text: `¡Actividades de prueba de Google Calendar enlazadas! Ahora puedes verificar la detección de choques de horario.`,
        });
        const freshEvents = await fetchCalendarEvents();
        onEventsUpdated(freshEvents);
        setConfig(getGoogleSyncConfig());
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      if (content) {
        setSyncing(true);
        const result = await syncGoogleCalendar(undefined, content);
        if (result.success) {
          setSyncMessage({
            type: 'success',
            text: `¡Archivo .ics importado con éxito! Se cargaron ${result.count} actividades de Google Calendar.`,
          });
          const freshEvents = await fetchCalendarEvents();
          onEventsUpdated(freshEvents);
          setConfig(getGoogleSyncConfig());
        } else {
          setSyncMessage({
            type: 'error',
            text: result.error || 'No se pudieron extraer eventos del archivo .ics.',
          });
        }
        setSyncing(false);
      }
    };
    reader.readAsText(file);
  };

  const handleClearGoogleEvents = () => {
    setConfirmClearOpen(true);
  };

  const confirmClearGoogleEvents = () => {
    const filtered = crmEvents.filter((e) => e.source !== 'GOOGLE_CALENDAR');
    onEventsUpdated(filtered);
    saveGoogleSyncConfig({
      enabled: false,
      syncedEventCount: 0,
      lastSyncTimestamp: '',
    });
    setConfig(getGoogleSyncConfig());
    setConfirmClearOpen(false);
    setSyncMessage({
      type: 'success',
      text: 'Actividades de Google Calendar desvinculadas correctamente del CRM.',
    });
  };

  const handleDownloadIcs = () => {
    downloadCalendarIcsFile(crmEvents, 'agenda-crm-inmobiliaria.ics');
  };

  return (
    <div
      id="modal-google-calendar-connect"
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-[#0d0f17] border border-[#C5A880]/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#131622]/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-wide">
                  Enlace con Google Calendar
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  Sin permisos complicados
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Sincroniza tus citas personales y profesionales para evitar traslapes de horario en tiempo real
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition cursor-pointer"
            title="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-white/10 px-5 bg-black/20 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('LIVE_FEED')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'LIVE_FEED'
                ? 'border-[#C5A880] text-[#E5D5B8]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Enlace en Vivo (Google Calendar)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ICAL')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'ICAL'
                ? 'border-[#C5A880] text-[#E5D5B8]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Dirección Secreta iCal</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('PASTE_ICS')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'PASTE_ICS'
                ? 'border-[#C5A880] text-[#E5D5B8]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Pegar Código .ics</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('DEMO')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'DEMO'
                ? 'border-[#C5A880] text-[#E5D5B8]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Prueba Rápida & Archivo</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('EXPORT')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'EXPORT'
                ? 'border-[#C5A880] text-[#E5D5B8]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar Agenda CRM</span>
          </button>
        </div>

        {/* In-modal unlinking confirmation box */}
        {confirmClearOpen && (
          <div className="px-5 py-3 bg-rose-950/40 border-b border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>¿Desvincular Google Calendar y remover las actividades externas importadas?</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-gray-300 text-[11px] font-semibold transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmClearGoogleEvents}
                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition cursor-pointer"
              >
                Sí, desvincular
              </button>
            </div>
          </div>
        )}

        {/* Status bar if calendar is already configured */}
        {config.enabled && (
          <div className="px-5 py-2.5 bg-emerald-950/20 border-b border-emerald-500/20 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>
                Conectado a: <strong>{config.calendarName || 'Google Calendar'}</strong> ({config.syncedEventCount || 0} actividades)
              </span>
              {config.lastSyncTimestamp && (
                <span className="text-gray-400 text-[11px]">
                  • Última sincronización: {new Date(config.lastSyncTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleClearGoogleEvents}
              className="text-rose-400 hover:text-rose-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Desvincular</span>
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          {syncMessage && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 animate-in fade-in duration-200 ${
                syncMessage.type === 'success'
                  ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                  : syncMessage.type === 'warning'
                  ? 'bg-amber-950/30 border-amber-500/40 text-amber-300'
                  : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
              }`}
            >
              {syncMessage.type === 'success' ? (
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{syncMessage.text}</span>
            </div>
          )}

          {activeTab === 'LIVE_FEED' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Live Status Hero Banner */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 to-blue-950/40 border border-emerald-500/30 text-xs text-white space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span className="font-bold text-emerald-300 text-sm">Enlace en Vivo Activo en Tiempo Real</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">
                    {crmEvents.length} actividades disponibles
                  </span>
                </div>
                <p className="text-gray-300 leading-relaxed">
                  Cualquier cita, llamada o visita que crees, modifiques o borres en el CRM se transmite instantáneamente al feed en vivo para que aparezca en tu Google Calendar en tu celular, computadora y tablet.
                </p>
              </div>

              {/* Feed URL Card */}
              <div className="bg-black/50 p-4 rounded-xl border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#C5A880]" />
                    <span>Tu Dirección de Suscripción en Vivo (iCalendar / Webcal)</span>
                  </label>
                  <span className="text-[10px] text-gray-400 font-mono">RFC 5545</span>
                </div>

                <div className="flex items-center gap-2 bg-white/5 p-2.5 rounded-xl border border-white/10 font-mono text-xs text-[#E5D5B8] break-all">
                  <span className="flex-1 select-all">
                    {typeof window !== 'undefined' ? `${window.location.origin}/api/calendar/feed.ics` : '/api/calendar/feed.ics'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/api/calendar/feed.ics`;
                      navigator.clipboard.writeText(url);
                      setFeedCopied(true);
                      setTimeout(() => setFeedCopied(false), 3000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#C5A880] hover:bg-[#D4AF37] text-black font-bold text-xs transition flex items-center gap-1.5 shrink-0 cursor-pointer shadow-md"
                  >
                    {feedCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{feedCopied ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={typeof window !== 'undefined' ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(window.location.origin.replace(/^http/, 'webcal') + '/api/calendar/feed.ics')}` : '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Suscribirte en Google Calendar (1 Clic)</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ICAL')}
                    className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[#C5A880]" />
                    <span>Conectar también tus citas de Google →</span>
                  </button>
                </div>
              </div>

              {/* Two-Way Synchronization Guide */}
              <div className="bg-black/30 p-4 rounded-xl border border-white/5 space-y-3 text-xs text-gray-300">
                <h5 className="font-bold text-white text-xs flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C5A880]" />
                  <span>¿Cómo funciona el enlace en vivo en 2 vías?</span>
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-white/5 p-3 rounded-xl border border-white/10 space-y-1.5">
                    <span className="text-emerald-400 font-bold block text-xs">1. Del CRM hacia Google Calendar</span>
                    <p className="text-gray-300 text-[11px] leading-relaxed">
                      Al suscribirte con el enlace superior, tu Google Calendar se sincronizará automáticamente con todas las citas, visitas a propiedades y llamadas de clientes registradas en este portal.
                    </p>
                  </div>
                  <div className="bg-white/5 p-3 rounded-xl border border-white/10 space-y-1.5">
                    <span className="text-blue-400 font-bold block text-xs">2. De Google Calendar hacia el CRM</span>
                    <p className="text-gray-300 text-[11px] leading-relaxed">
                      Si creas citas personales o eventos en la aplicación de Google Calendar, pega tu Dirección Secreta iCal en la pestaña contigua y el CRM las consultará automáticamente para evitar cruces de horario.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ICAL' && (
            <div className="space-y-4">
              {/* How it works banner */}
              <div className="p-3.5 rounded-xl bg-blue-950/25 border border-blue-500/30 text-xs text-blue-200 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Sincronización Segura sin Permisos Complejos
                </div>
                <p className="leading-relaxed text-gray-300">
                  El servidor del CRM descarga directamente el feed oficial de tu calendario sin solicitar acceso total a tu cuenta de Google, ni pantallas de consentimiento que expiren.
                </p>
              </div>

              {/* Step by step guide */}
              <div className="bg-black/30 p-4 rounded-xl border border-white/5 space-y-2.5 text-xs text-gray-300">
                <h5 className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center justify-between">
                  <span>Pasos para obtener tu Dirección Secreta iCal (30 segundos):</span>
                  <a
                    href="https://calendar.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#C5A880] hover:underline flex items-center gap-1 lowercase font-normal"
                  >
                    Abrir Google Calendar <ExternalLink className="w-3 h-3" />
                  </a>
                </h5>
                <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed text-gray-300">
                  <li>
                    Abre <a href="https://calendar.google.com" target="_blank" rel="noopener noreferrer" className="text-[#C5A880] underline">Google Calendar</a> en tu computadora.
                  </li>
                  <li>
                    En la columna izquierda (<strong>"Mis calendarios"</strong>), pasa el mouse sobre tu calendario, haz clic en los <strong>tres puntos verticales (⋮)</strong> y elige <strong>Configuración y compartir</strong>.
                  </li>
                  <li>
                    Baja hasta la sección <strong>"Integrar el calendario"</strong> y haz clic en <strong>"Copiar"</strong> en el campo <strong>"Dirección secreta en formato iCal"</strong> (debe terminar en <code>/basic.ics</code>).
                  </li>
                </ol>
              </div>

              {/* Input for iCal URL */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-white">
                    Dirección Secreta iCal de Google Calendar:
                  </label>
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="text-[11px] text-[#C5A880] hover:text-[#E5D5B8] flex items-center gap-1 cursor-pointer transition"
                  >
                    <ClipboardPaste className="w-3 h-3" />
                    <span>Pegar desde Portapapeles</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                    value={icalUrlInput}
                    onChange={(e) => {
                      setIcalUrlInput(e.target.value);
                      setSyncMessage(null);
                    }}
                    className={`flex-1 px-3 py-2.5 rounded-xl bg-black/50 border text-white text-xs font-mono focus:outline-none transition ${
                      isGoogleCalendarUiUrl
                        ? 'border-amber-500/80 bg-amber-950/20'
                        : isValidIcalUrl
                        ? 'border-emerald-500/80 bg-emerald-950/10'
                        : 'border-white/15 focus:border-[#C5A880]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleSyncWithIcal}
                    disabled={syncing}
                    className="px-5 py-2.5 rounded-xl bg-[#C5A880] hover:bg-[#E5D5B8] text-black text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-md shadow-[#C5A880]/20 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                    <span>{syncing ? 'Sincronizando...' : 'Sincronizar Calendario'}</span>
                  </button>
                </div>

                {/* Validation feedbacks */}
                {isGoogleCalendarUiUrl && (
                  <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-300">
                      <AlertCircle className="w-4 h-4 text-amber-400" />
                      Has copiado la dirección web del navegador, no el enlace iCal
                    </div>
                    <p className="text-[11px] text-amber-200/90 leading-relaxed">
                      El enlace correcto termina en <code>/basic.ics</code> y se encuentra en: <em>Configuración del calendario &gt; Integrar el calendario &gt; Dirección secreta en formato iCal</em>.
                    </p>
                  </div>
                )}

                {isValidIcalUrl && (
                  <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    Dirección iCal detectada correctamente. Lista para sincronizar.
                  </p>
                )}

                <p className="text-[11px] text-gray-500">
                  Formato esperado: <code>https://calendar.google.com/calendar/ical/.../private-.../basic.ics</code> (o <code>webcal://...</code>).
                </p>
              </div>
            </div>
          )}

          {activeTab === 'PASTE_ICS' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 space-y-2">
                <div className="font-bold text-white text-xs flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#C5A880]" />
                  <span>Pegar texto iCalendar (.ics) directamente</span>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Si descargaste o abriste el enlace de tu calendario en una pestaña y ves texto que comienza con <code>BEGIN:VCALENDAR</code>, puedes pegarlo aquí directamente. Se procesará 100% de inmediato:
                </p>
              </div>

              <div className="space-y-2">
                <textarea
                  rows={8}
                  placeholder="BEGIN:VCALENDAR&#10;VERSION:2.0&#10;PRODID:...&#10;BEGIN:VEVENT&#10;SUMMARY:Cita médica...&#10;END:VEVENT&#10;END:VCALENDAR"
                  value={rawIcsInput}
                  onChange={(e) => setRawIcsInput(e.target.value)}
                  className="w-full p-3 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-mono focus:border-[#C5A880] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={handleSyncWithRawIcs}
                  disabled={syncing || !rawIcsInput.trim()}
                  className="w-full py-2.5 rounded-xl bg-[#C5A880] hover:bg-[#E5D5B8] text-black text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Procesando eventos...' : 'Importar Texto .ics al CRM'}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'DEMO' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-black/30 border border-white/5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#E5D5B8]">
                  <Sparkles className="w-4 h-4 text-[#C5A880]" />
                  <span>Probar Detector de Choques al Instante</span>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Carga 3 actividades realistas simuladas desde Google Calendar (trámites notariales en el Registro Nacional, cita hipotecaria con el banco BAC y recibimiento de cliente en el aeropuerto) para ver cómo el CRM resalta los choques de horario de forma automática.
                </p>
                <button
                  type="button"
                  onClick={handleLoadDemoGoogleEvents}
                  disabled={syncing}
                  className="px-4 py-2.5 rounded-xl bg-[#C5A880]/20 hover:bg-[#C5A880] hover:text-black text-[#E5D5B8] text-xs font-bold transition border border-[#C5A880]/40 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Cargar Actividades Demostrativas de Google Calendar</span>
                </button>
              </div>

              {/* Import ICS file directly */}
              <div className="p-4 rounded-xl bg-black/30 border border-white/5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Upload className="w-4 h-4 text-blue-400" />
                  <span>Importar archivo .ics exportado de Google Calendar</span>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Si descargaste tu archivo de calendario desde Google Calendar, súbelo aquí para importar tus eventos directamente sin conexión a internet.
                </p>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-semibold border border-white/10 transition cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Seleccionar archivo .ics</span>
                  <input
                    type="file"
                    accept=".ics,.ical"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'EXPORT' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-black/30 border border-white/5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Exportar todas las citas del CRM a Google Calendar</span>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Descarga un archivo universal <strong>.ics</strong> que puedes importar con 1 clic en Google Calendar, Outlook o Apple Calendar.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 hover:text-white text-emerald-300 text-xs font-bold border border-emerald-500/40 transition flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar Agenda en formato .ics</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-blue-950/20 border border-blue-500/20 text-xs text-gray-300 space-y-1.5">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                  <span>Botones individuales de 1 clic a Google Calendar</span>
                </div>
                <p className="leading-relaxed text-gray-400">
                  Cada cita en la lista del CRM cuenta con un botón directo con el ícono de calendario que la abre directamente en tu Google Calendar personal con título, hora, cliente y enlace a Google Meet prellenados.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#131622]/95 flex items-center justify-between">
          <span className="text-xs text-gray-400">
            Total citas en CRM: <strong>{crmEvents.length}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
          >
            Listo / Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
