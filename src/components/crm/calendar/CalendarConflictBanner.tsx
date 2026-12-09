import React from 'react';
import { AlertTriangle, Clock, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { CrmCalendarEvent } from '../../../types';
import { EventConflict, shiftEventTimes } from '../../../services/calendarConflictService';

interface CalendarConflictBannerProps {
  conflicts: EventConflict[];
  onShiftEvent: (eventId: string, deltaMinutes: number) => void;
  onEditEvent: (event: CrmCalendarEvent) => void;
  allEvents: CrmCalendarEvent[];
}

export const CalendarConflictBanner: React.FC<CalendarConflictBannerProps> = ({
  conflicts,
  onShiftEvent,
  onEditEvent,
  allEvents,
}) => {
  if (!conflicts || conflicts.length === 0) return null;

  return (
    <div
      id="calendar-conflict-alert"
      className="p-4 rounded-xl bg-gradient-to-r from-amber-950/40 via-amber-900/25 to-rose-950/40 border-2 border-amber-500/50 shadow-lg shadow-amber-950/40 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <AlertTriangle className="w-4 h-4 animate-bounce" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <span>¡Conflicto de Horario Detectado!</span>
              <span className="px-1.5 py-0.2 rounded bg-amber-500/30 text-amber-200 text-[10px] font-mono">
                {conflicts.length} traslape(s)
              </span>
            </h4>
            <p className="text-[11px] text-amber-200/80">
              Hay actividades simultáneas que se empalman en este día. Puedes ajustar sus horarios a preferencia:
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {conflicts.map((conflict, idx) => {
          const event1 = allEvents.find((e) => e.id === conflict.eventId1);
          const event2 = allEvents.find((e) => e.id === conflict.eventId2);

          return (
            <div
              key={`${conflict.eventId1}-${conflict.eventId2}-${idx}`}
              className="p-3 rounded-lg bg-black/50 border border-amber-500/30 space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                <div className="flex items-center gap-1.5 text-white font-medium">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span className="font-semibold text-amber-300">"{conflict.event1Title}"</span>
                  <span className="font-mono text-gray-400">({conflict.event1Time})</span>
                  <span className="text-rose-400 font-bold">choca con</span>
                  <span className="font-semibold text-amber-300">"{conflict.event2Title}"</span>
                  <span className="font-mono text-gray-400">({conflict.event2Time})</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 font-mono text-[10px] font-bold">
                  {conflict.overlapMinutes} min de choque
                </span>
              </div>

              {/* Quick resolution buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-white/5">
                <span className="text-[10px] text-gray-400 mr-auto flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#C5A880]" />
                  Ajuste rápido para despejar la agenda:
                </span>

                {event2 && (
                  <>
                    <button
                      type="button"
                      onClick={() => onShiftEvent(conflict.eventId2, 30)}
                      className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 text-[11px] font-medium border border-amber-500/30 transition cursor-pointer flex items-center gap-1"
                      title={`Desplazar "${conflict.event2Title}" 30 minutos más tarde`}
                    >
                      <span>Mover 2ª cita +30 min</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onShiftEvent(conflict.eventId2, 60)}
                      className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 text-[11px] font-medium border border-amber-500/30 transition cursor-pointer flex items-center gap-1"
                      title={`Desplazar "${conflict.event2Title}" 1 hora más tarde`}
                    >
                      <span>+1 hora</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditEvent(event2)}
                      className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium transition cursor-pointer"
                    >
                      <span>Editar horario</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
