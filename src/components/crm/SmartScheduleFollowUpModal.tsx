import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  User,
  Phone,
  Building,
  CheckCircle2,
  CalendarCheck2,
  ExternalLink,
  Flame,
  FileText,
  MessageCircle,
} from 'lucide-react';
import { CrmCalendarEvent, ClientRecord, Property } from '../../types';
import { saveCalendarEvent, generateGoogleCalendarUrl } from '../../services/calendarService';
import { updateTrackingAction } from '../../services/propertyTrackingService';
import { updateClientRecord } from '../../services/clientDirectory';

export interface SmartScheduleFollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareId?: string;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  clientId?: string;
  propertyRef: string;
  propertyTitle: string;
  propertyLocation?: string;
  telemetryContext?: string;
  advisorName?: string;
  onScheduledSuccess?: () => void;
}

export const SmartScheduleFollowUpModal: React.FC<SmartScheduleFollowUpModalProps> = ({
  isOpen,
  onClose,
  shareId,
  clientName,
  clientPhone = '',
  clientEmail = '',
  clientId,
  propertyRef,
  propertyTitle,
  propertyLocation = 'Ubicación coordinada con el cliente',
  telemetryContext = 'Seguimiento por alto interés de lectura en la propiedad',
  advisorName = 'Asesor Asignado',
  onScheduledSuccess,
}) => {
  // Tomorrow as default date
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const [eventType, setEventType] = useState<'VISITA_PROPIEDAD' | 'LLAMADA_SEGUIMIENTO' | 'REUNION_PRESENCIAL' | 'GOOGLE_MEET'>('VISITA_PROPIEDAD');
  const [date, setDate] = useState(tomorrow);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [location, setLocation] = useState(propertyLocation);
  const [notes, setNotes] = useState(
    `Cita coordinada con ${clientName || 'Cliente'}. Inmueble: ${propertyRef} - ${propertyTitle}. Contexto: ${telemetryContext}.`
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savedEvent, setSavedEvent] = useState<CrmCalendarEvent | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const nextTomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    setEventType('VISITA_PROPIEDAD');
    setDate(nextTomorrow);
    setStartTime('10:00');
    setEndTime('11:00');
    setLocation(propertyLocation);
    setNotes(
      `Cita coordinada con ${clientName || 'Cliente'}. Inmueble: ${propertyRef} - ${propertyTitle}. Contexto: ${telemetryContext}.`
    );
    setIsSaving(false);
    setSavedEvent(null);
  }, [isOpen, shareId, clientName, propertyRef, propertyTitle, propertyLocation, telemetryContext]);

  if (!isOpen) return null;

  const handleSaveAppointment = async () => {
    setIsSaving(true);
    try {
      const typeLabel =
        eventType === 'VISITA_PROPIEDAD'
          ? 'Visita Presencial'
          : eventType === 'LLAMADA_SEGUIMIENTO'
          ? 'Llamada de Seguimiento'
          : eventType === 'GOOGLE_MEET'
          ? 'Videollamada Google Meet'
          : 'Reunión Presencial';

      const eventPayload: Partial<CrmCalendarEvent> = {
        id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        titulo: `${typeLabel}: ${propertyRef} con ${clientName || 'Cliente'}`,
        tipoEvento: eventType as any,
        fecha: date,
        horaInicio: startTime,
        horaFin: endTime,
        clientNombre: clientName || 'Cliente Prospecto',
        clientTelefono: clientPhone,
        clientEmail: clientEmail,
        lugar: location,
        propertyRef,
        propertyTitle,
        descripcion: notes,
        estado: 'CONFIRMADA',
        asesor: advisorName,
        creadoEl: new Date().toISOString(),
      };

      const saved = await saveCalendarEvent(eventPayload as CrmCalendarEvent);
      setSavedEvent(saved);

      // Si viene de un share en el Radar, marcar la acción como AGENDADA
      if (shareId) {
        await updateTrackingAction({
          shareId,
          action: 'AGENDADA',
          notes: `Cita agendada para el ${date} a las ${startTime}.`,
          appointmentId: saved.id,
        }).catch(() => {});
      }

      // Si es una visita y tenemos el cliente, avanzar el embudo automáticamente a VISITA_COORDINADA
      if (clientId && eventType === 'VISITA_PROPIEDAD') {
        updateClientRecord(clientId, { salesFunnelStage: 'VISITA_COORDINADA' }).catch(() => {});
      }

      if (onScheduledSuccess) {
        onScheduledSuccess();
      }
    } catch (e) {
      console.error('Error al agendar cita:', e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendWhatsAppConfirmation = () => {
    if (!clientPhone) return;
    const cleanPhone = clientPhone.replace(/\D/g, '');
    const finalPhone = cleanPhone.length === 8 ? `506${cleanPhone}` : cleanPhone;
    const msg = `Hola ${clientName || 'Estimado(a)'}, le saluda ${advisorName}. Con mucho gusto le confirmo nuestra cita agendada:\n\n📅 *Fecha:* ${date}\n⏰ *Hora:* ${startTime} a ${endTime}\n🏡 *Propiedad:* ${propertyRef} - ${propertyTitle}\n📍 *Lugar / Punto de Encuentro:* ${location}\n\nQuedo a su disposición ante cualquier consulta previa. ¡Nos vemos!`;
    window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-[#111111] border border-white/15 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-black/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Agendar Visita / Seguimiento Directo
              </h3>
              <p className="text-xs text-white/50">
                Se guardará en la Agenda CRM y sincronizará con Google Calendar.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {savedEvent ? (
            /* Confirmación de éxito */
            <div className="p-6 text-center space-y-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl animate-in zoom-in-95">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-white">¡Cita Agendada Exitosamente!</h4>
                <p className="text-xs text-white/70 mt-1">
                  Se ha registrado en el calendario de BrokerFlow y en la bitácora del prospecto.
                </p>
              </div>

              <div className="bg-black/40 p-4 rounded-xl text-left text-xs space-y-2 border border-white/10">
                <div className="flex justify-between">
                  <span className="text-white/50">Contacto:</span>
                  <span className="text-white font-bold">{clientName || 'Prospecto'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Propiedad:</span>
                  <span className="text-[#D4AF37] font-mono font-bold">{propertyRef}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Fecha y Hora:</span>
                  <span className="text-white font-semibold">{date} a las {startTime}</span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                {/* Abrir en Google Calendar */}
                <a
                  href={generateGoogleCalendarUrl(savedEvent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Añadir a Google Calendar Oficial</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {/* Enviar Confirmación por WhatsApp */}
                {clientPhone && (
                  <button
                    onClick={handleSendWhatsAppConfirmation}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-black font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-lg cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Enviar Confirmación de Cita por WhatsApp</span>
                  </button>
                )}

                <button
                  onClick={onClose}
                  className="w-full py-2 text-xs font-semibold text-white/60 hover:text-white transition"
                >
                  Cerrar
                </button>
              </div>
            </div>
          ) : (
            /* Formulario de Agendamiento */
            <>
              {/* Tarjeta de Resumen del Lead & Propiedad */}
              <div className="bg-[#181818] p-3.5 rounded-xl border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/50 font-medium">Prospecto:</span>
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-blue-400" />
                    {clientName || 'Prospecto Web'} {clientPhone ? `(${clientPhone})` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/50 font-medium">Inmueble:</span>
                  <span className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5 font-mono">
                    <Building className="w-3.5 h-3.5" />
                    {propertyRef} - {propertyTitle}
                  </span>
                </div>
                {telemetryContext && (
                  <div className="text-[11px] text-amber-300/90 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    <span>{telemetryContext}</span>
                  </div>
                )}
              </div>

              {/* Selector de Tipo de Cita */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-white/70">Tipo de Actividad:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEventType('VISITA_PROPIEDAD')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                      eventType === 'VISITA_PROPIEDAD'
                        ? 'bg-blue-500 text-white border-blue-400 shadow'
                        : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span>🏡 Visita Presencial</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventType('LLAMADA_SEGUIMIENTO')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                      eventType === 'LLAMADA_SEGUIMIENTO'
                        ? 'bg-emerald-500 text-white border-emerald-400 shadow'
                        : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span>📞 Llamada Telefónica</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventType('GOOGLE_MEET')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                      eventType === 'GOOGLE_MEET'
                        ? 'bg-purple-500 text-white border-purple-400 shadow'
                        : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span>📹 Google Meet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventType('REUNION_PRESENCIAL')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                      eventType === 'REUNION_PRESENCIAL'
                        ? 'bg-amber-500 text-black border-amber-400 shadow'
                        : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span>☕ Reunión en Oficina</span>
                  </button>
                </div>
              </div>

              {/* Fecha y Horarios */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-1 space-y-1">
                  <label className="text-xs font-semibold text-white/70">Fecha:</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#181818] border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="col-span-1 space-y-1">
                  <label className="text-xs font-semibold text-white/70">Hora Inicio:</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full bg-[#181818] border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="col-span-1 space-y-1">
                  <label className="text-xs font-semibold text-white/70">Hora Fin:</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full bg-[#181818] border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Lugar o Dirección */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-white/70">Lugar / Dirección Waze:</label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Dirección o enlace de Waze..."
                    className="w-full bg-[#181818] border border-white/15 rounded-xl pl-8 pr-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Notas de Seguimiento */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-white/70">Notas de la Cita:</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[#181818] border border-white/15 rounded-xl p-3 text-xs text-white outline-none focus:border-[#D4AF37] resize-none"
                />
              </div>

              {/* Botón de Confirmación */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleSaveAppointment}
                  disabled={isSaving}
                  className="w-full py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-xl cursor-pointer disabled:opacity-50"
                >
                  <CalendarCheck2 className="w-4 h-4" />
                  <span>{isSaving ? 'Guardando Cita...' : 'Confirmar Cita en Calendario CRM'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
