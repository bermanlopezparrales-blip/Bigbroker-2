import React, { useState, useEffect } from 'react';
import {
  Clock,
  Send,
  Check,
  Copy,
  Plus,
  Trash2,
  Bell,
  Sparkles,
  Phone,
  AlertTriangle,
  X,
  ExternalLink,
  Smartphone,
  Calendar,
} from 'lucide-react';
import { CrmCalendarEvent, AgencySettings, WhatsAppDailyRoutineConfig } from '../../../types';
import {
  getWhatsAppRoutineConfig,
  saveWhatsAppRoutineConfig,
  generateDailySummaryMessage,
  createWhatsAppRoutineUrl,
  dispatchWhatsAppRoutine,
} from '../../../services/whatsAppRoutineService';

interface WhatsAppRoutineModalProps {
  isOpen: boolean;
  onClose: () => void;
  events: CrmCalendarEvent[];
  agencySettings: AgencySettings;
}

export const WhatsAppRoutineModal: React.FC<WhatsAppRoutineModalProps> = ({
  isOpen,
  onClose,
  events,
  agencySettings,
}) => {
  const [config, setConfig] = useState<WhatsAppDailyRoutineConfig>(() =>
    getWhatsAppRoutineConfig(agencySettings.generalWhatsapp)
  );

  const [newTimeInput, setNewTimeInput] = useState('13:00');
  const [copied, setCopied] = useState(false);
  const [selectedSlotForPreview, setSelectedSlotForPreview] = useState<string>('07:00');
  const [activeTab, setActiveTab] = useState<'HORARIOS' | 'VISTA_PREVIA'>('HORARIOS');
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const current = getWhatsAppRoutineConfig(agencySettings.generalWhatsapp);
      setConfig(current);
      if (current.scheduleTimes.length > 0) {
        setSelectedSlotForPreview(current.scheduleTimes[0]);
      }
    }
  }, [isOpen, agencySettings.generalWhatsapp]);

  if (!isOpen) return null;

  const targetPhone = config.targetPhone || agencySettings.generalWhatsapp || '50670255586';

  // Preview message generated for current selected slot
  const previewData = generateDailySummaryMessage(
    events,
    agencySettings,
    selectedSlotForPreview
  );

  const handleToggleEnabled = () => {
    const updated = saveWhatsAppRoutineConfig({ enabled: !config.enabled });
    setConfig(updated);
  };

  const handleAddTime = () => {
    if (!newTimeInput) return;
    if (config.scheduleTimes.includes(newTimeInput)) return;
    const sorted = [...config.scheduleTimes, newTimeInput].sort();
    const updated = saveWhatsAppRoutineConfig({ scheduleTimes: sorted });
    setConfig(updated);
  };

  const handleRemoveTime = (timeToRemove: string) => {
    if (config.scheduleTimes.length <= 1) {
      setInlineNotice('Debe mantener al menos un horario en la rutina automática.');
      setTimeout(() => setInlineNotice(null), 4000);
      return;
    }
    const filtered = config.scheduleTimes.filter((t) => t !== timeToRemove);
    const updated = saveWhatsAppRoutineConfig({ scheduleTimes: filtered });
    setConfig(updated);
    if (selectedSlotForPreview === timeToRemove) {
      setSelectedSlotForPreview(filtered[0] || '07:00');
    }
  };

  const handleUpdateTime = (index: number, newTime: string) => {
    if (!newTime) return;
    const nextTimes = [...config.scheduleTimes];
    nextTimes[index] = newTime;
    const updated = saveWhatsAppRoutineConfig({ scheduleTimes: nextTimes.sort() });
    setConfig(updated);
  };

  const handleCopyPreview = () => {
    navigator.clipboard.writeText(previewData.message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSendNow = () => {
    dispatchWhatsAppRoutine(targetPhone, previewData.message, selectedSlotForPreview);
  };

  return (
    <div
      id="modal-whatsapp-routine"
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-[#0d0f17] border border-[#C5A880]/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#131622]/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-wide">
                  Rutina Automática de WhatsApp
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Resumen Diario
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Envío programado de la agenda matutina y nocturna al número oficial de la inmobiliaria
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

        {/* Status Bar: Target WhatsApp from Identidad y Marca */}
        <div className="px-5 py-3 bg-[#08090f] border-b border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#C5A880]" />
            <span className="text-gray-400">Número de WhatsApp Asignado:</span>
            <span className="font-mono font-bold text-[#E5D5B8] bg-black/50 px-2 py-0.5 rounded border border-[#C5A880]/30">
              +{targetPhone.startsWith('506') ? targetPhone : `506 ${targetPhone}`}
            </span>
            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
              Identidad y Marca
            </span>
          </div>

          {/* Toggle Rutina Activa */}
          <button
            type="button"
            onClick={handleToggleEnabled}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 border ${
              config.enabled
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-white/5 border-white/10 text-gray-400'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${config.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'}`} />
            <span>{config.enabled ? 'Rutina Activada' : 'Rutina Pausada'}</span>
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-white/10 px-5 bg-black/20">
          <button
            type="button"
            onClick={() => setActiveTab('HORARIOS')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'HORARIOS'
                ? 'border-[#C5A880] text-[#E5D5B8]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Configurar Horarios ({config.scheduleTimes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('VISTA_PREVIA')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'VISTA_PREVIA'
                ? 'border-[#C5A880] text-[#E5D5B8]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Vista Previa & Envío Inmediato</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          {inlineNotice && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between animate-in fade-in">
              <span>{inlineNotice}</span>
              <button
                type="button"
                onClick={() => setInlineNotice(null)}
                className="text-amber-300 hover:text-white ml-2 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'HORARIOS' && (
            <div className="space-y-4">
              <div className="bg-white/[0.02] border border-white/10 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-semibold text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#C5A880]" />
                      Horarios Programados de la Rutina
                    </h4>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Por defecto a las <b>07:00 AM</b> (agenda matutina) y <b>09:00 PM</b> (balance nocturno). Puede modificar las horas o añadir más.
                    </p>
                  </div>
                </div>

                {/* List of current schedule times */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {config.scheduleTimes.map((time, idx) => {
                    const isMorning = time.startsWith('07') || time.startsWith('08') || time.startsWith('06');
                    const isNight = time.startsWith('21') || time.startsWith('20') || time.startsWith('22');

                    return (
                      <div
                        key={time}
                        className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/10 hover:border-[#C5A880]/40 transition group"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                            isMorning
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : isNight
                              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}>
                            {isMorning ? '☀️' : isNight ? '🌙' : '⏰'}
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <input
                                type="time"
                                value={time}
                                onChange={(e) => handleUpdateTime(idx, e.target.value)}
                                className="bg-transparent text-white font-mono font-bold text-sm border-b border-white/20 focus:border-[#C5A880] focus:outline-none cursor-pointer"
                              />
                              <span className="text-[10px] text-gray-400 font-medium">
                                {isMorning ? 'Resumen Matutino' : isNight ? 'Balance Nocturno' : 'Recordatorio'}
                              </span>
                            </div>
                            <span className="text-[10px] text-gray-500">
                              {time.startsWith('07') && 'Agenda, citas y alertas de choques'}
                              {time.startsWith('21') && 'Cierre de citas y previo de mañana'}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveTime(time)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                          title="Eliminar este horario"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Add new time slot */}
                <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                  <div className="flex items-center gap-2 bg-black/30 px-3 py-1.5 rounded-lg border border-white/10">
                    <span className="text-xs text-gray-400">Añadir otro horario:</span>
                    <input
                      type="time"
                      value={newTimeInput}
                      onChange={(e) => setNewTimeInput(e.target.value)}
                      className="bg-transparent text-white font-mono font-bold text-xs focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddTime}
                    className="px-3 py-1.5 rounded-lg bg-[#C5A880]/20 hover:bg-[#C5A880] hover:text-black text-[#E5D5B8] text-xs font-semibold transition cursor-pointer flex items-center gap-1 border border-[#C5A880]/30"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>
              </div>

              {/* Options & Features info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span>Detección de Choques Incluida</span>
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    Si dos citas o actividades enlazadas desde Google Calendar se traslapan el mismo día, el mensaje de WhatsApp le advertirá al asesor de forma prioritaria.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#E5D5B8]">
                    <Smartphone className="w-4 h-4 text-[#C5A880]" />
                    <span>Integrado con WhatsApp Web / Móvil</span>
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    El mensaje se formatea con títulos, emojis, negritas y enlaces directos de Google Meet y teléfono para enviar en 1 solo clic.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'VISTA_PREVIA' && (
            <div className="space-y-4">
              {/* Select which slot to preview */}
              <div className="flex items-center justify-between bg-black/40 p-2.5 rounded-xl border border-white/10">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">Ver mensaje del horario:</span>
                  <div className="flex gap-1.5">
                    {config.scheduleTimes.map((time) => (
                      <button
                        key={time}
                        type="button"
                        onClick={() => setSelectedSlotForPreview(time)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                          selectedSlotForPreview === time
                            ? 'bg-[#C5A880] text-black shadow-sm'
                            : 'bg-white/5 text-gray-300 hover:bg-white/10'
                        }`}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyPreview}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs transition cursor-pointer flex items-center gap-1"
                  title="Copiar texto al portapapeles"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
                </button>
              </div>

              {/* Preview Message Box */}
              <div className="relative">
                <div className="p-4 rounded-xl bg-[#090b10] border border-white/10 font-mono text-xs text-emerald-300/90 whitespace-pre-wrap max-h-[340px] overflow-y-auto select-all leading-relaxed shadow-inner">
                  {previewData.message}
                </div>
              </div>

              {/* Summary Stats */}
              <div className="flex items-center justify-between text-xs text-gray-400 px-1">
                <span>Total de actividades computadas: <strong className="text-white">{previewData.eventsCount}</strong></span>
                {previewData.conflictsCount > 0 ? (
                  <span className="text-amber-400 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {previewData.conflictsCount} conflicto(s) de horario detectado(s)
                  </span>
                ) : (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Horarios sin choques
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#131622]/95 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-gray-400">
            Destino: <strong>+{targetPhone}</strong> (Identidad y Marca)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold transition cursor-pointer"
            >
              Cerrar
            </button>

            <button
              type="button"
              onClick={handleSendNow}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold transition shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer active:scale-95"
              title="Abrir WhatsApp con el resumen listo para enviar"
            >
              <Send className="w-4 h-4" />
              <span>Enviar Resumen a WhatsApp Ahora</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
