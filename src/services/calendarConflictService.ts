import { CrmCalendarEvent } from '../types';

export interface EventConflict {
  eventId1: string;
  eventId2: string;
  event1Title: string;
  event2Title: string;
  event1Time: string;
  event2Time: string;
  event1Source: 'CRM' | 'GOOGLE_CALENDAR';
  event2Source: 'CRM' | 'GOOGLE_CALENDAR';
  overlapMinutes: number;
  date: string;
}

/**
 * Converts "HH:mm" (24h) to minutes from midnight.
 */
export function timeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map((num) => parseInt(num, 10) || 0);
  return h * 60 + m;
}

/**
 * Converts minutes from midnight back to "HH:mm" (24h format).
 */
export function minutesToTime(minutes: number): string {
  const normalized = Math.max(0, Math.min(23 * 60 + 59, minutes));
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Checks if two events on the same day overlap in time.
 */
export function doEventsOverlap(
  evtA: CrmCalendarEvent,
  evtB: CrmCalendarEvent
): { overlaps: boolean; overlapMinutes: number } {
  // Ignored if cancelled or not on same date or same event
  if (evtA.id === evtB.id) return { overlaps: false, overlapMinutes: 0 };
  if (evtA.fecha !== evtB.fecha) return { overlaps: false, overlapMinutes: 0 };
  if (evtA.estado === 'CANCELADA' || evtB.estado === 'CANCELADA') {
    return { overlaps: false, overlapMinutes: 0 };
  }

  const startA = timeToMinutes(evtA.horaInicio || '09:00');
  const endA = timeToMinutes(evtA.horaFin || '10:00');

  const startB = timeToMinutes(evtB.horaInicio || '09:00');
  const endB = timeToMinutes(evtB.horaFin || '10:00');

  // Overlap condition: startA < endB && endA > startB
  if (startA < endB && endA > startB) {
    const overlapMinutes = Math.min(endA, endB) - Math.max(startA, startB);
    return { overlaps: true, overlapMinutes: Math.max(1, overlapMinutes) };
  }

  return { overlaps: false, overlapMinutes: 0 };
}

/**
 * Detects all conflicts among events for a specific date.
 */
export function detectConflictsForDate(
  events: CrmCalendarEvent[],
  dateStr: string
): EventConflict[] {
  const dayEvents = events.filter(
    (e) => e.fecha === dateStr && e.estado !== 'CANCELADA'
  );

  const conflicts: EventConflict[] = [];

  for (let i = 0; i < dayEvents.length; i++) {
    for (let j = i + 1; j < dayEvents.length; j++) {
      const a = dayEvents[i];
      const b = dayEvents[j];
      const result = doEventsOverlap(a, b);
      if (result.overlaps) {
        conflicts.push({
          eventId1: a.id,
          eventId2: b.id,
          event1Title: a.titulo,
          event2Title: b.titulo,
          event1Time: `${a.horaInicio} - ${a.horaFin}`,
          event2Time: `${b.horaInicio} - ${b.horaFin}`,
          event1Source: a.source || 'CRM',
          event2Source: b.source || 'CRM',
          overlapMinutes: result.overlapMinutes,
          date: dateStr,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Finds which events collide with a specific event.
 */
export function getConflictsForSingleEvent(
  targetEvent: CrmCalendarEvent,
  allEvents: CrmCalendarEvent[]
): { collidingEvent: CrmCalendarEvent; overlapMinutes: number }[] {
  if (targetEvent.estado === 'CANCELADA') return [];

  const results: { collidingEvent: CrmCalendarEvent; overlapMinutes: number }[] = [];

  for (const other of allEvents) {
    if (other.id === targetEvent.id) continue;
    const { overlaps, overlapMinutes } = doEventsOverlap(targetEvent, other);
    if (overlaps) {
      results.push({ collidingEvent: other, overlapMinutes });
    }
  }

  return results;
}

/**
 * Returns a Set of date strings (YYYY-MM-DD) that have at least one schedule conflict.
 */
export function getDatesWithConflicts(events: CrmCalendarEvent[]): Set<string> {
  const dates = new Set<string>();
  const byDate: Record<string, CrmCalendarEvent[]> = {};

  for (const evt of events) {
    if (evt.estado === 'CANCELADA') continue;
    if (!byDate[evt.fecha]) byDate[evt.fecha] = [];
    byDate[evt.fecha].push(evt);
  }

  for (const [date, list] of Object.entries(byDate)) {
    if (list.length < 2) continue;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (doEventsOverlap(list[i], list[j]).overlaps) {
          dates.add(date);
          break;
        }
      }
      if (dates.has(date)) break;
    }
  }

  return dates;
}

/**
 * Shifts an event by a given number of minutes (e.g. +30, +60, -30).
 */
export function shiftEventTimes(
  event: CrmCalendarEvent,
  deltaMinutes: number
): { horaInicio: string; horaFin: string } {
  const startMin = timeToMinutes(event.horaInicio || '09:00');
  const endMin = timeToMinutes(event.horaFin || '10:00');
  const duration = Math.max(15, endMin - startMin);

  const newStartMin = Math.max(7 * 60, Math.min(21 * 60, startMin + deltaMinutes));
  const newEndMin = newStartMin + duration;

  return {
    horaInicio: minutesToTime(newStartMin),
    horaFin: minutesToTime(newEndMin),
  };
}

/**
 * Calculates the next available free time slot on a day to avoid conflicts.
 */
export function findNextFreeSlot(
  eventsOnDay: CrmCalendarEvent[],
  durationMinutes = 60,
  startHour = 8
): { horaInicio: string; horaFin: string } {
  const sorted = [...eventsOnDay]
    .filter((e) => e.estado !== 'CANCELADA')
    .sort((a, b) => timeToMinutes(a.horaInicio) - timeToMinutes(b.horaInicio));

  let candidateStart = startHour * 60; // 08:00 default
  const maxEnd = 20 * 60; // 20:00 max

  for (const evt of sorted) {
    const eStart = timeToMinutes(evt.horaInicio);
    const eEnd = timeToMinutes(evt.horaFin);

    if (candidateStart + durationMinutes <= eStart) {
      // Slot fits right before this event
      return {
        horaInicio: minutesToTime(candidateStart),
        horaFin: minutesToTime(candidateStart + durationMinutes),
      };
    }

    if (candidateStart < eEnd) {
      candidateStart = Math.ceil(eEnd / 15) * 15; // round up to next 15-min mark
    }
  }

  if (candidateStart + durationMinutes <= maxEnd) {
    return {
      horaInicio: minutesToTime(candidateStart),
      horaFin: minutesToTime(candidateStart + durationMinutes),
    };
  }

  return {
    horaInicio: '16:00',
    horaFin: '17:00',
  };
}

export interface CandidateConflictResult {
  hasConflict: boolean;
  conflictingEvent?: CrmCalendarEvent;
  recommendedSlot?: { horaInicio: string; horaFin: string };
  reason?: string;
}

/**
 * Checks in real time whether a candidate date and time slot collides with any
 * existing event (Google Calendar or CRM), and uses AI coincidence rules to
 * recommend the next available free slot.
 */
export function checkCandidateSlotConflict(
  allEvents: CrmCalendarEvent[],
  dateStr: string,
  startTime: string,
  endTime?: string,
  excludeEventId?: string
): CandidateConflictResult {
  if (!dateStr || !startTime) {
    return { hasConflict: false };
  }

  const startMin = timeToMinutes(startTime);
  const durationMinutes = endTime
    ? Math.max(15, timeToMinutes(endTime) - startMin)
    : 60;
  const endMin = endTime ? timeToMinutes(endTime) : startMin + durationMinutes;

  const dayEvents = allEvents.filter(
    (e) => e.fecha === dateStr && e.estado !== 'CANCELADA' && e.id !== excludeEventId
  );

  for (const other of dayEvents) {
    const otherStart = timeToMinutes(other.horaInicio || '09:00');
    const otherEnd = timeToMinutes(other.horaFin || '10:00');

    // Overlap: startMin < otherEnd && endMin > otherStart
    if (startMin < otherEnd && endMin > otherStart) {
      const recommended = findNextFreeSlot(dayEvents, durationMinutes, 8);
      const isGoogle = other.source === 'GOOGLE_CALENDAR' || other.tipoEvento === 'GOOGLE_CALENDAR';
      const sourceLabel = isGoogle ? 'Google Calendar' : 'Agenda CRM';
      const reason = `Choque con "${other.titulo}" (${sourceLabel}, ${other.horaInicio} - ${other.horaFin}). Se sugiere agendar a las ${recommended.horaInicio} - ${recommended.horaFin}.`;

      return {
        hasConflict: true,
        conflictingEvent: other,
        recommendedSlot: recommended,
        reason,
      };
    }
  }

  return { hasConflict: false };
}
