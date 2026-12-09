import React, { useState, useEffect } from 'react';
import { Clock, Send, X, AlertTriangle, Check, Bell } from 'lucide-react';
import { CrmCalendarEvent, AgencySettings } from '../../../types';
import {
  getWhatsAppRoutineConfig,
  generateDailySummaryMessage,
  dispatchWhatsAppRoutine,
  saveWhatsAppRoutineConfig,
} from '../../../services/whatsAppRoutineService';

interface WhatsAppRoutineFloatingAlertProps {
  events: CrmCalendarEvent[];
  agencySettings: AgencySettings;
  onOpenRoutineModal: () => void;
}

export const WhatsAppRoutineFloatingAlert: React.FC<WhatsAppRoutineFloatingAlertProps> = ({
  events,
  agencySettings,
  onOpenRoutineModal,
}) => {
  const [triggeredSlot, setTriggeredSlot] = useState<string | null>(null);
  const [dismissedSlots, setDismissedSlots] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const checkRoutine = () => {
      const config = getWhatsAppRoutineConfig(agencySettings.generalWhatsapp);
      if (!config.enabled || !config.scheduleTimes || config.scheduleTimes.length === 0) {
        return;
      }

      const now = new Date();
      const currentHours = String(now.getHours()).padStart(2, '0');
      const currentMinutes = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${currentHours}:${currentMinutes}`;
      const todayStr = now.toISOString().split('T')[0];

      for (const slot of config.scheduleTimes) {
        // If current time matches slot
        if (currentTime === slot) {
          // Check if already sent or dismissed today
          const alreadySent = config.lastSentDates?.[slot] === todayStr;
          const alreadyDismissed = dismissedSlots[`${slot}-${todayStr}`];

          if (!alreadySent && !alreadyDismissed) {
            setTriggeredSlot(slot);
            break;
          }
        }
      }
    };

    checkRoutine();
    const interval = setInterval(checkRoutine, 20000); // Check every 20 seconds
    return () => clearInterval(interval);
  }, [agencySettings.generalWhatsapp, dismissedSlots]);

  if (!triggeredSlot) return null;

  const targetPhone = agencySettings.generalWhatsapp || '50670255586';
  const summary = generateDailySummaryMessage(events, agencySettings, triggeredSlot);
  const isMorning = triggeredSlot.startsWith('07') || triggeredSlot.startsWith('08') || triggeredSlot.startsWith('06');

  const handleSendNow = () => {
    dispatchWhatsAppRoutine(targetPhone, summary.message, triggeredSlot);
    setTriggeredSlot(null);
  };

  const handleDismiss = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    setDismissedSlots((prev) => ({ ...prev, [`${triggeredSlot}-${todayStr}`]: true }));
    setTriggeredSlot(null);
  };

  return (
    <div
      id="whatsapp-routine-floating-alert"
      className="fixed bottom-5 right-5 z-[9999] max-w-md w-full p-4 bg-[#0d0f17] border-2 border-[#C5A880] rounded-2xl shadow-2xl shadow-black/80 text-white space-y-3 animate-in slide-in-from-bottom-5 duration-300"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
            <Bell className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-[#E5D5B8] uppercase tracking-wide">
                Rutina Automática de WhatsApp ({triggeredSlot})
              </span>
              <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold">
                {isMorning ? '7:00 AM' : '9:00 PM'}
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              Resumen diario listo para enviar al número asignado: <strong>+{targetPhone}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
          title="Cerrar aviso"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2.5 rounded-lg bg-black/50 border border-white/5 text-xs text-gray-300 flex items-center justify-between">
        <span>Citas del día: <strong className="text-white">{summary.eventsCount}</strong></span>
        {summary.conflictsCount > 0 ? (
          <span className="text-amber-400 font-bold flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            {summary.conflictsCount} choque(s) de horario
          </span>
        ) : (
          <span className="text-emerald-400 flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> Sin choques de horario
          </span>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/10">
        <button
          type="button"
          onClick={onOpenRoutineModal}
          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold transition cursor-pointer"
        >
          Ver / Modificar
        </button>

        <button
          type="button"
          onClick={handleSendNow}
          className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold transition shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer active:scale-95"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Enviar a WhatsApp Ahora</span>
        </button>
      </div>
    </div>
  );
};
