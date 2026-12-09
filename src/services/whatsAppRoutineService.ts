import { CrmCalendarEvent, WhatsAppDailyRoutineConfig, AgencySettings } from '../types';
import { detectConflictsForDate } from './calendarConflictService';

const ROUTINE_STORAGE_KEY = 'crm_whatsapp_daily_routine_v1';

export const DEFAULT_ROUTINE_CONFIG: WhatsAppDailyRoutineConfig = {
  enabled: true,
  targetPhone: '50670255586', // Se sincroniza dinámicamente con settings.generalWhatsapp de Identidad y Marca
  scheduleTimes: ['07:00', '21:00'], // 7:00 AM y 9:00 PM por defecto
  includeConflictsAlert: true,
  includeMeetLinks: true,
  includePropertyDetails: true,
  lastSentDates: {},
  customNotes: '',
};

export function getWhatsAppRoutineConfig(fallbackPhone?: string): WhatsAppDailyRoutineConfig {
  try {
    const raw = localStorage.getItem(ROUTINE_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_ROUTINE_CONFIG,
        targetPhone: fallbackPhone || DEFAULT_ROUTINE_CONFIG.targetPhone,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_ROUTINE_CONFIG,
      ...parsed,
      targetPhone: parsed.targetPhone || fallbackPhone || DEFAULT_ROUTINE_CONFIG.targetPhone,
    };
  } catch (err) {
    return {
      ...DEFAULT_ROUTINE_CONFIG,
      targetPhone: fallbackPhone || DEFAULT_ROUTINE_CONFIG.targetPhone,
    };
  }
}

export function saveWhatsAppRoutineConfig(
  config: Partial<WhatsAppDailyRoutineConfig>
): WhatsAppDailyRoutineConfig {
  const current = getWhatsAppRoutineConfig();
  const updated = { ...current, ...config };
  try {
    localStorage.setItem(ROUTINE_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Error saving WhatsApp routine config:', err);
  }
  return updated;
}

/**
 * Formats a clean date string for Costa Rica timezone (e.g. "Viernes, 18 de Septiembre de 2026")
 */
export function formatFriendlyDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('es-CR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

/**
 * Generates the full, professional WhatsApp daily summary message.
 * Adaptively differentiates between morning (7:00 AM), evening (9:00 PM) or on-demand.
 */
export function generateDailySummaryMessage(
  events: CrmCalendarEvent[],
  settings: AgencySettings,
  timeSlot?: string,
  targetDate?: string
): { message: string; title: string; conflictsCount: number; eventsCount: number } {
  const brandName = settings.shortName || settings.agencyName || 'Terravia Bienes Raíces';
  const todayStr = targetDate || new Date().toISOString().split('T')[0];
  const friendlyDate = formatFriendlyDate(todayStr);

  const dayEvents = events
    .filter((e) => e.fecha === todayStr && e.estado !== 'CANCELADA')
    .sort((a, b) => (a.horaInicio || '').localeCompare(b.horaInicio || ''));

  const conflicts = detectConflictsForDate(events, todayStr);
  const isMorning = !timeSlot || timeSlot.startsWith('07') || timeSlot.startsWith('08') || timeSlot.startsWith('06');
  const isEvening = timeSlot && (timeSlot.startsWith('21') || timeSlot.startsWith('20') || timeSlot.startsWith('22') || timeSlot.startsWith('19'));

  let title = '';
  let msg = '';

  if (isMorning) {
    title = `☀️ RESUMEN MATUTINO (7:00 AM) - ${brandName.toUpperCase()}`;
    msg += `🏛️ *${brandName.toUpperCase()} • AGENDA DEL DÍA*\n`;
    msg += `☀️ *Resumen Matutino Automático*\n`;
    msg += `📅 *${friendlyDate}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    if (conflicts.length > 0) {
      msg += `🚨 *¡ALERTA DE CHOQUE DE HORARIOS!* 🚨\n`;
      msg += `Se detectaron *${conflicts.length} conflicto(s) de horario* en la agenda de hoy:\n`;
      conflicts.forEach((c, idx) => {
        msg += ` ⚠️ ${idx + 1}. "${c.event1Title}" (${c.event1Time}) choca con "${c.event2Title}" (${c.event2Time}) • Traslape: ${c.overlapMinutes} min.\n`;
      });
      msg += `👉 _Recomendación: Modifique los horarios en el CRM antes de iniciar las giras._\n\n`;
    } else {
      msg += `✅ *Horarios Despejados:* No hay choques de actividades detectados en Google Calendar ni CRM.\n\n`;
    }

    msg += `📋 *ITINERARIO DE CITAS (${dayEvents.length} actividad(es)):*\n`;
    if (dayEvents.length === 0) {
      msg += `_No hay citas programadas para hoy. Excelente día para prospección y seguimiento de cartera._\n`;
    } else {
      dayEvents.forEach((evt, idx) => {
        const isGCal = evt.source === 'GOOGLE_CALENDAR';
        const typeIcon =
          evt.tipoEvento === 'VISITA_PROPIEDAD'
            ? '🏡'
            : evt.tipoEvento === 'GOOGLE_MEET'
            ? '💻'
            : evt.tipoEvento === 'REUNION_PRESENCIAL'
            ? '☕'
            : isGCal
            ? '📅 [Google Calendar]'
            : '📞';

        msg += `\n*${idx + 1}. ${typeIcon} ${evt.horaInicio} - ${evt.horaFin}* | *${evt.titulo}*\n`;
        if (evt.clientNombre && !isGCal) {
          msg += `   👤 *Cliente:* ${evt.clientNombre} (${evt.clientTelefono || 'Sin teléfono'})\n`;
        }
        if (evt.propertyTitle || evt.propertyRef) {
          msg += `   📍 *Propiedad:* ${evt.propertyRef ? `[${evt.propertyRef}] ` : ''}${evt.propertyTitle || ''}\n`;
        }
        if (evt.lugar) {
          msg += `   📌 *Lugar:* ${evt.lugar}\n`;
        }
        if (evt.googleMeetUrl && evt.tipoEvento === 'GOOGLE_MEET') {
          msg += `   🔗 *Meet:* ${evt.googleMeetUrl}\n`;
        }
        if (evt.descripcion) {
          msg += `   📝 *Nota:* ${evt.descripcion}\n`;
        }
      });
    }

    msg += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `✨ _¡Mucho éxito en la jornada de hoy! Sistema de Rutinas Automáticas de ${brandName}._`;
  } else if (isEvening) {
    title = `🌙 BALANCE NOCTURNO (9:00 PM) - ${brandName.toUpperCase()}`;
    const completed = dayEvents.filter((e) => e.estado === 'COMPLETADA').length;
    const pending = dayEvents.filter((e) => e.estado === 'PENDIENTE' || e.estado === 'CONFIRMADA').length;

    // Tomorrow preview
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const tomorrowFriendly = formatFriendlyDate(tomorrow);
    const tomorrowEvents = events.filter((e) => e.fecha === tomorrow && e.estado !== 'CANCELADA');
    const tomorrowConflicts = detectConflictsForDate(events, tomorrow);

    msg += `🏛️ *${brandName.toUpperCase()} • CIERRE DE JORNADA*\n`;
    msg += `🌙 *Resumen Nocturno (9:00 PM)*\n`;
    msg += `📅 *${friendlyDate}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    msg += `📊 *BALANCE DEL DÍA:*\n`;
    msg += ` • Citas programadas: ${dayEvents.length}\n`;
    msg += ` • Citas completadas: ✅ ${completed}\n`;
    msg += ` • Pendientes o por cerrar: ⏳ ${pending}\n\n`;

    msg += `🌅 *ANTICIPO PARA MAÑANA (${tomorrowFriendly}):*\n`;
    msg += ` • Actividades agendadas: *${tomorrowEvents.length}*\n`;
    if (tomorrowConflicts.length > 0) {
      msg += ` ⚠️ *Atención:* Hay ${tomorrowConflicts.length} posible(s) choque(s) de horario mañana.\n`;
    }

    if (tomorrowEvents.length > 0) {
      tomorrowEvents.forEach((evt) => {
        msg += `   ⏰ ${evt.horaInicio} - ${evt.titulo}${evt.clientNombre ? ` (${evt.clientNombre})` : ''}\n`;
      });
    } else {
      msg += `   _Agenda despejada para mañana por el momento._\n`;
    }

    msg += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `🌙 _¡Buen descanso! Resumen generado automáticamente para el equipo de ${brandName}._`;
  } else {
    // Custom/Midday Summary
    title = `📋 RESUMEN DE AGENDA (${timeSlot || 'ACTUAL'}) - ${brandName.toUpperCase()}`;
    msg += `🏛️ *${brandName.toUpperCase()} • RESUMEN DE ACTIVIDADES*\n`;
    msg += `⏰ *Horario Programado:* ${timeSlot || 'En Demanda'}\n`;
    msg += `📅 *${friendlyDate}*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    msg += `Total de Actividades: *${dayEvents.length}*\n`;
    if (conflicts.length > 0) {
      msg += `⚠️ Choques de horario detectados: *${conflicts.length}*\n\n`;
    }
    dayEvents.forEach((evt, idx) => {
      msg += `${idx + 1}. ⏰ ${evt.horaInicio} - ${evt.horaFin} | ${evt.titulo}${evt.clientNombre ? ` (${evt.clientNombre})` : ''}\n`;
    });
    msg += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `_Enviado desde el CRM Inmobiliario ${brandName}._`;
  }

  return {
    message: msg,
    title,
    conflictsCount: conflicts.length,
    eventsCount: dayEvents.length,
  };
}

/**
 * Creates a clean wa.me direct dispatch URL to the assigned WhatsApp phone number.
 */
export function createWhatsAppRoutineUrl(targetPhone: string, message: string): string {
  let cleanPhone = (targetPhone || '').replace(/[^\d]/g, '');
  if (!cleanPhone) {
    cleanPhone = '50670255586';
  }
  if (!cleanPhone.startsWith('506') && cleanPhone.length === 8) {
    cleanPhone = `506${cleanPhone}`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Dispatches the WhatsApp routine message (opens WhatsApp Web or Mobile App).
 */
export function dispatchWhatsAppRoutine(
  targetPhone: string,
  message: string,
  slotKey?: string
): boolean {
  try {
    const url = createWhatsAppRoutineUrl(targetPhone, message);
    window.open(url, '_blank', 'noopener,noreferrer');

    // Record last sent date for this slot
    if (slotKey) {
      const today = new Date().toISOString().split('T')[0];
      const config = getWhatsAppRoutineConfig();
      const updatedDates = { ...(config.lastSentDates || {}), [slotKey]: today };
      saveWhatsAppRoutineConfig({ lastSentDates: updatedDates });
    }
    return true;
  } catch (err) {
    console.error('Error dispatching WhatsApp routine:', err);
    return false;
  }
}
