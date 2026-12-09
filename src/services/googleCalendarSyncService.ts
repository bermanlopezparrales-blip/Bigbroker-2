import { CrmCalendarEvent, GoogleCalendarSyncConfig } from '../types';
import { saveCalendarEvent, saveBatchCalendarEvents } from './calendarService';

const SYNC_CONFIG_KEY = 'crm_google_calendar_sync_config_v1';

export const DEFAULT_GOOGLE_SYNC_CONFIG: GoogleCalendarSyncConfig = {
  enabled: false,
  syncMode: 'ICAL_FEED',
  icalUrl: '',
  calendarName: 'Google Calendar Personal / Laboral',
  lastSyncTimestamp: '',
  autoCheckConflicts: true,
  syncedEventCount: 0,
};

/**
 * Demo Google Calendar events to illustrate immediate collision detection
 * without requiring the user to immediately paste their private link.
 */
export const SAMPLE_GOOGLE_CALENDAR_EVENTS: CrmCalendarEvent[] = [
  {
    id: 'gcal-demo-1',
    titulo: '🏛️ Trámite Notarial & Firma en Registro Nacional',
    descripcion: 'Gestión registral de segregación y visado municipal. Actividad enlazada desde Google Calendar.',
    fecha: new Date().toISOString().split('T')[0],
    horaInicio: '10:30', // Choca intencionalmente con la visita de las 10:00 - 11:30
    horaFin: '12:00',
    tipoEvento: 'GOOGLE_CALENDAR',
    clientNombre: 'Google Calendar (Personal/Trabajo)',
    clientTelefono: '',
    estado: 'CONFIRMADA',
    lugar: 'Registro Nacional de Costa Rica, Zapote',
    source: 'GOOGLE_CALENDAR',
    googleEventId: 'gcal-sample-zapote-01',
    creadoEl: new Date().toISOString(),
  },
  {
    id: 'gcal-demo-2',
    titulo: '🏦 Cita Financiera con Ejecutivo Hipotecario Banco BAC',
    descripcion: 'Revisión de precalificación crediticia de inversionista extranjero. Enlazado desde Google Calendar.',
    fecha: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    horaInicio: '14:30', // Choca con la cita de las 15:00
    horaFin: '15:30',
    tipoEvento: 'GOOGLE_CALENDAR',
    clientNombre: 'Google Calendar (Finanzas)',
    clientTelefono: '',
    estado: 'CONFIRMADA',
    lugar: 'Oficinas BAC Credomatic, Escazú',
    source: 'GOOGLE_CALENDAR',
    googleEventId: 'gcal-sample-bac-02',
    creadoEl: new Date().toISOString(),
  },
  {
    id: 'gcal-demo-3',
    titulo: '✈️ Recibir a Cliente en Aeropuerto Juan Santamaría',
    descripcion: 'Vuelo comercial arribando a San José. Logística de bienvenida para gira de propiedades en Escazú.',
    fecha: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
    horaInicio: '16:00',
    horaFin: '17:30',
    tipoEvento: 'GOOGLE_CALENDAR',
    clientNombre: 'Google Calendar (Logística)',
    clientTelefono: '',
    estado: 'CONFIRMADA',
    lugar: 'Aeropuerto Internacional Juan Santamaría (SJO)',
    source: 'GOOGLE_CALENDAR',
    googleEventId: 'gcal-sample-sjo-03',
    creadoEl: new Date().toISOString(),
  },
];

export function getGoogleSyncConfig(): GoogleCalendarSyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return DEFAULT_GOOGLE_SYNC_CONFIG;
    return { ...DEFAULT_GOOGLE_SYNC_CONFIG, ...JSON.parse(raw) };
  } catch (err) {
    return DEFAULT_GOOGLE_SYNC_CONFIG;
  }
}

export function saveGoogleSyncConfig(config: Partial<GoogleCalendarSyncConfig>): GoogleCalendarSyncConfig {
  const current = getGoogleSyncConfig();
  const updated = { ...current, ...config };
  try {
    localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Error saving Google Calendar sync config:', err);
  }
  return updated;
}

/**
 * Normalizes and sanitizes user-provided iCal / webcal URL with smart auto-healing.
 */
export function sanitizeIcalUrl(url: string): string {
  if (!url) return '';
  let clean = url.trim();
  clean = clean.replace(/^[<"'\s`]+|[>"'\s`]+$/g, '').trim();
  clean = clean.replace(/^webcals?:\/\//i, 'https://');
  clean = clean.replace(/^http:\/\//i, 'https://');

  if (!clean.startsWith('https://')) {
    clean = 'https://' + clean;
  }

  // Auto-heal Google Calendar embed links:
  if (clean.includes('calendar.google.com/calendar/embed') && clean.includes('src=')) {
    try {
      const u = new URL(clean);
      const src = u.searchParams.get('src');
      if (src) {
        clean = `https://calendar.google.com/calendar/ical/${encodeURIComponent(src)}/public/basic.ics`;
      }
    } catch {
      // ignore
    }
  }

  // Auto-heal Google Calendar cid links:
  if (clean.includes('calendar.google.com') && clean.includes('cid=')) {
    try {
      const u = new URL(clean);
      const cid = u.searchParams.get('cid');
      if (cid) {
        clean = `https://calendar.google.com/calendar/ical/${encodeURIComponent(cid)}/public/basic.ics`;
      }
    } catch {
      // ignore
    }
  }

  // Auto-encode '#' in calendar ID (e.g. holiday calendars or special IDs)
  if (clean.includes('calendar.google.com/calendar/ical/') && clean.includes('#')) {
    const parts = clean.split('/calendar/ical/');
    if (parts[1]) {
      clean = parts[0] + '/calendar/ical/' + parts[1].replace(/#/g, '%23');
    }
  }

  // Auto-append /basic.ics if user copied up to the token
  if (clean.includes('/calendar/ical/') && !clean.toLowerCase().endsWith('.ics')) {
    clean = clean.replace(/\/+$/, '') + '/basic.ics';
  }

  return clean;
}

/**
 * Validates if the URL appears to be an iCal calendar link or warns if it's the UI page.
 */
export function validateIcalUrl(url: string): { valid: boolean; warning?: string; cleanedUrl?: string } {
  const clean = sanitizeIcalUrl(url);
  if (!clean || clean === 'https://') {
    return { valid: false, warning: 'Por favor ingresa la dirección iCal de Google Calendar.' };
  }
  if (!clean.startsWith('https://')) {
    return { valid: false, warning: 'La URL debe comenzar con https:// o webcal://' };
  }
  if (clean.includes('calendar.google.com') && !clean.includes('/ical/') && !clean.toLowerCase().endsWith('.ics')) {
    return {
      valid: false,
      warning: 'Parece que copiaste la dirección web del navegador, no el enlace iCal. Debes copiar la "Dirección secreta en formato iCal" que termina en /basic.ics en Configuración del Calendario.',
      cleanedUrl: clean,
    };
  }
  return { valid: true, cleanedUrl: clean };
}

/**
 * Unfolds multiline entries according to RFC 5545 standard.
 * A line starting with space or tab continues the previous line.
 */
function unfoldIcsLines(rawIcs: string): string[] {
  const normalized = rawIcs.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const unfolded: string[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
      // Remove only the first single space/tab, preserving other whitespace
      unfolded[unfolded.length - 1] += line.slice(1);
    } else {
      unfolded.push(line);
    }
  }

  return unfolded;
}

/**
 * Parses iCalendar date-time string handling:
 * - VALUE=DATE:YYYYMMDD (All-day)
 * - YYYYMMDDTHHMMSSZ (UTC -> converted to local browser time)
 * - TZID=...:YYYYMMDDTHHMMSS (Local floating time)
 */
function parseIcsDateTime(valWithParams: string): { date: string; time: string; isAllDay: boolean } {
  const colonIndex = valWithParams.lastIndexOf(':');
  const rawVal = colonIndex !== -1 ? valWithParams.slice(colonIndex + 1).trim() : valWithParams.trim();
  const params = colonIndex !== -1 ? valWithParams.slice(0, colonIndex).toUpperCase() : '';

  const isAllDay = params.includes('VALUE=DATE') || (!rawVal.includes('T') && rawVal.length === 8);

  if (isAllDay && rawVal.length >= 8) {
    const y = rawVal.slice(0, 4);
    const m = rawVal.slice(4, 6);
    const d = rawVal.slice(6, 8);
    return {
      date: `${y}-${m}-${d}`,
      time: '08:00',
      isAllDay: true,
    };
  }

  if (rawVal.includes('T')) {
    const isUtc = rawVal.endsWith('Z');
    const clean = rawVal.replace(/[^0-9T]/g, '');
    const tIdx = clean.indexOf('T');
    const y = parseInt(clean.slice(0, 4), 10);
    const m = parseInt(clean.slice(4, 6), 10);
    const d = parseInt(clean.slice(6, 8), 10);
    const hh = parseInt(clean.slice(tIdx + 1, tIdx + 3) || '0', 10);
    const mm = parseInt(clean.slice(tIdx + 3, tIdx + 5) || '0', 10);
    const ss = parseInt(clean.slice(tIdx + 5, tIdx + 7) || '0', 10);

    if (isUtc && !isNaN(y) && !isNaN(m) && !isNaN(d)) {
      // Convert UTC timestamp into local client date and time
      const utcDate = new Date(Date.UTC(y, m - 1, d, hh, mm, ss));
      const localY = utcDate.getFullYear();
      const localM = String(utcDate.getMonth() + 1).padStart(2, '0');
      const localD = String(utcDate.getDate()).padStart(2, '0');
      const localH = String(utcDate.getHours()).padStart(2, '0');
      const localMin = String(utcDate.getMinutes()).padStart(2, '0');
      return {
        date: `${localY}-${localM}-${localD}`,
        time: `${localH}:${localMin}`,
        isAllDay: false,
      };
    } else if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      // Local floating or explicit timezone
      const dateStr = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      return {
        date: dateStr,
        time: timeStr,
        isAllDay: false,
      };
    }
  }

  const today = new Date().toISOString().split('T')[0];
  return { date: today, time: '09:00', isAllDay: false };
}

/**
 * Unescapes RFC 5545 text characters (escaped commas, semicolons, backslashes, newlines)
 */
function unescapeIcsText(str: string): string {
  if (!str) return '';
  return str
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

/**
 * Parses raw iCal (.ics) text into structured CrmCalendarEvent objects.
 * Handles calendar name, timezone conversions, all-day events, Google Meet links,
 * and skips cancelled items.
 */
export function parseIcsContent(icsContent: string): { events: CrmCalendarEvent[]; calendarName?: string } {
  const events: CrmCalendarEvent[] = [];
  const lines = unfoldIcsLines(icsContent);

  let calendarName = 'Google Calendar';
  let inEvent = false;
  let currentEvent: Partial<CrmCalendarEvent> & { isAllDay?: boolean; cancelled?: boolean; rrule?: string } = {};

  // Active sync window: 180 days ago to 365 days future
  const now = Date.now();
  const minDate = new Date(now - 180 * 86400000).toISOString().split('T')[0];
  const maxDate = new Date(now + 365 * 86400000).toISOString().split('T')[0];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith('X-WR-CALNAME:')) {
      calendarName = unescapeIcsText(line.slice(13)) || calendarName;
      continue;
    }

    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      currentEvent = {
        source: 'GOOGLE_CALENDAR',
        tipoEvento: 'GOOGLE_CALENDAR',
        estado: 'CONFIRMADA',
        clientNombre: 'Google Calendar',
        clientTelefono: '',
      };
      continue;
    }

    if (line === 'END:VEVENT') {
      if (inEvent && currentEvent.titulo && currentEvent.fecha && !currentEvent.cancelled) {
        const pushSingleOccurrence = (dateStr: string, instanceSuffix = '') => {
          if (dateStr < minDate || dateStr > maxDate) return;
          const horaInicio = currentEvent.horaInicio || '09:00';
          let horaFin = currentEvent.horaFin;

          if (currentEvent.isAllDay) {
            horaFin = '18:00';
          } else if (!horaFin || horaFin <= horaInicio) {
            const [h, m] = horaInicio.split(':').map(Number);
            const nextH = Math.min(23, (h || 9) + 1);
            horaFin = `${String(nextH).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
          }

          // Extract Google Meet link if present in description or location
          const textToScan = `${currentEvent.descripcion || ''} ${currentEvent.lugar || ''}`;
          const meetMatch = textToScan.match(/https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i);
          const meetUrl = meetMatch ? meetMatch[0] : undefined;

          const uid = currentEvent.googleEventId || `gcal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const cleanId = `gcal-${uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)}${instanceSuffix}`;

          events.push({
            id: cleanId,
            titulo: currentEvent.titulo || 'Evento Google Calendar',
            descripcion: currentEvent.descripcion || 'Actividad enlazada desde Google Calendar',
            fecha: dateStr,
            horaInicio,
            horaFin,
            tipoEvento: meetUrl ? 'GOOGLE_MEET' : 'GOOGLE_CALENDAR',
            estado: 'CONFIRMADA',
            clientNombre: 'Google Calendar (Sincronizado)',
            clientTelefono: '',
            lugar: currentEvent.lugar || (meetUrl ? 'Google Meet Virtual' : 'Google Calendar'),
            googleMeetUrl: meetUrl,
            source: 'GOOGLE_CALENDAR',
            googleEventId: uid,
            creadoEl: currentEvent.creadoEl || new Date().toISOString(),
          });
        };

        if (currentEvent.rrule) {
          const freqMatch = currentEvent.rrule.match(/FREQ=([A-Z]+)/);
          const freq = freqMatch ? freqMatch[1] : 'WEEKLY';
          const [baseY, baseM, baseD] = currentEvent.fecha.split('-').map(Number);
          const curDate = new Date(baseY, baseM - 1, baseD);
          const maxD = new Date(maxDate);
          let count = 0;

          while (curDate <= maxD && count < 60) {
            const y = curDate.getFullYear();
            const m = String(curDate.getMonth() + 1).padStart(2, '0');
            const d = String(curDate.getDate()).padStart(2, '0');
            const dStr = `${y}-${m}-${d}`;

            if (dStr >= minDate) {
              pushSingleOccurrence(dStr, `-${dStr}`);
            }

            if (freq === 'DAILY') {
              curDate.setDate(curDate.getDate() + 1);
            } else if (freq === 'WEEKLY') {
              curDate.setDate(curDate.getDate() + 7);
            } else if (freq === 'MONTHLY') {
              curDate.setMonth(curDate.getMonth() + 1);
            } else {
              curDate.setDate(curDate.getDate() + 7);
            }
            count++;
          }
        } else {
          pushSingleOccurrence(currentEvent.fecha);
        }
      }
      inEvent = false;
      currentEvent = {};
      continue;
    }

    if (!inEvent) continue;

    if (line.startsWith('SUMMARY')) {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        currentEvent.titulo = unescapeIcsText(line.slice(idx + 1));
      }
    } else if (line.startsWith('DESCRIPTION')) {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        currentEvent.descripcion = unescapeIcsText(line.slice(idx + 1));
      }
    } else if (line.startsWith('LOCATION')) {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        currentEvent.lugar = unescapeIcsText(line.slice(idx + 1));
      }
    } else if (line.startsWith('UID')) {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        currentEvent.googleEventId = line.slice(idx + 1).trim();
      }
    } else if (line.startsWith('STATUS:CANCELLED')) {
      currentEvent.cancelled = true;
    } else if (line.startsWith('RRULE:')) {
      currentEvent.rrule = line.slice(6).trim();
    } else if (line.startsWith('DTSTART')) {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        const { date, time, isAllDay } = parseIcsDateTime(line);
        currentEvent.fecha = date;
        currentEvent.horaInicio = time;
        if (isAllDay) currentEvent.isAllDay = true;
      }
    } else if (line.startsWith('DTEND')) {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        const { time } = parseIcsDateTime(line);
        currentEvent.horaFin = time;
      }
    }
  }

  return { events, calendarName };
}

/**
 * Fetches raw iCal content from Google Calendar via server proxy first,
 * with resilient CORS proxy fallback.
 */
async function fetchIcalFromUrl(url: string): Promise<string> {
  const cleanUrl = sanitizeIcalUrl(url);
  const validation = validateIcalUrl(cleanUrl);
  if (!validation.valid) {
    throw new Error(validation.warning || 'URL de calendario inválida.');
  }

  // 1. Primary: Server-side proxy route (No browser CORS restrictions!)
  let serverErrorMessage = '';
  try {
    const serverResp = await fetch('/api/calendar/fetch-ical', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: cleanUrl }),
    });

    const data = await serverResp.json();
    if (serverResp.ok && data.success && data.data) {
      return data.data;
    }

    if (data.error) {
      serverErrorMessage = data.error;
    }
  } catch (serverErr: any) {
    serverErrorMessage = serverErr?.message || 'Error de conexión con servidor';
    console.warn('Backend proxy fetch failed, attempting client CORS proxy fallback:', serverErr);
  }

  // 2. Secondary fallback: High-availability CORS proxies
  const proxyEndpoints = [
    `https://corsproxy.io/?${encodeURIComponent(cleanUrl)}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(cleanUrl)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(cleanUrl)}`,
  ];

  for (const proxyUrl of proxyEndpoints) {
    try {
      const resp = await fetch(proxyUrl);
      if (resp.ok) {
        const text = await resp.text();
        if (text && text.includes('BEGIN:VCALENDAR')) {
          return text;
        }
      }
    } catch {
      // Continue to next proxy
    }
  }

  throw new Error(
    serverErrorMessage ||
      'No se pudo descargar el calendario de Google. Comprueba que la dirección secreta iCal termine en /basic.ics y que sea accesible, o usa la pestaña "Pegar código .ics" para importar directamente.'
  );
}

/**
 * Synchronizes Google Calendar activities into the CRM database.
 * Supports:
 * - Direct iCal URL fetching (via backend server proxy or CORS proxy fallback)
 * - Raw ICS string parsing
 * - Demo mode with realistic activities
 */
export async function syncGoogleCalendar(
  customIcalUrl?: string,
  rawIcsContent?: string
): Promise<{
  success: boolean;
  events: CrmCalendarEvent[];
  count: number;
  calendarName?: string;
  error?: string;
}> {
  try {
    let parsedEvents: CrmCalendarEvent[] = [];
    let detectedCalName = 'Google Calendar';

    if (rawIcsContent && rawIcsContent.trim()) {
      const parsed = parseIcsContent(rawIcsContent);
      parsedEvents = parsed.events;
      detectedCalName = parsed.calendarName || detectedCalName;
    } else if (customIcalUrl && customIcalUrl.trim()) {
      const icsText = await fetchIcalFromUrl(customIcalUrl);
      const parsed = parseIcsContent(icsText);
      parsedEvents = parsed.events;
      detectedCalName = parsed.calendarName || detectedCalName;
    } else {
      // If no URL or content provided, load sample Google Calendar events for instant demo
      parsedEvents = SAMPLE_GOOGLE_CALENDAR_EVENTS;
      detectedCalName = 'Google Calendar (Demostración)';
    }

    const hasUserInput = Boolean((rawIcsContent && rawIcsContent.trim()) || (customIcalUrl && customIcalUrl.trim()));
    if (!hasUserInput && parsedEvents.length === 0) {
      parsedEvents = SAMPLE_GOOGLE_CALENDAR_EVENTS;
      detectedCalName = 'Google Calendar (Demostración)';
    }

    // Save all parsed events to CRM storage in a single high-performance batch
    await saveBatchCalendarEvents(parsedEvents);

    saveGoogleSyncConfig({
      enabled: true,
      lastSyncTimestamp: new Date().toISOString(),
      syncedEventCount: parsedEvents.length,
      calendarName: detectedCalName,
      icalUrl: customIcalUrl ? sanitizeIcalUrl(customIcalUrl) : undefined,
    });

    return {
      success: true,
      events: parsedEvents,
      count: parsedEvents.length,
      calendarName: detectedCalName,
    };
  } catch (err: any) {
    console.error('Google Calendar sync failed:', err);
    return {
      success: false,
      events: [],
      count: 0,
      error: err?.message || 'Error al conectar con Google Calendar.',
    };
  }
}

/**
 * Exports all current CRM events into a downloadable .ics format
 * that Google Calendar can import in 1 click.
 */
export function exportEventsToIcs(events: CrmCalendarEvent[]): string {
  const formatIsoDate = (dStr: string, tStr: string) => {
    const cleanDate = dStr.replace(/-/g, '');
    const cleanTime = (tStr || '09:00').replace(':', '') + '00';
    return `${cleanDate}T${cleanTime}`;
  };

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Terravia Real Estate CRM//Google Calendar Sync//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Citas Inmobiliarias CRM',
    'X-WR-TIMEZONE:America/Costa_Rica',
  ];

  for (const evt of events) {
    if (evt.estado === 'CANCELADA') continue;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:crm-${evt.id}@inmobiliaria.cr`);
    lines.push(`DTSTAMP:${formatIsoDate(new Date().toISOString().split('T')[0], '00:00')}Z`);
    lines.push(`DTSTART:${formatIsoDate(evt.fecha, evt.horaInicio)}`);
    lines.push(`DTEND:${formatIsoDate(evt.fecha, evt.horaFin)}`);
    lines.push(`SUMMARY:${(evt.titulo || 'Cita CRM').replace(/,/g, '\\,')}`);
    lines.push(`DESCRIPTION:${(evt.descripcion || '').replace(/\n/g, '\\n')}`);
    if (evt.lugar) {
      lines.push(`LOCATION:${evt.lugar.replace(/,/g, '\\,')}`);
    }
    lines.push('STATUS:CONFIRMED');
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * Triggers a browser file download of the .ics calendar file.
 */
export function downloadCalendarIcsFile(events: CrmCalendarEvent[], filename = 'agenda-inmobiliaria.ics') {
  const icsData = exportEventsToIcs(events);
  const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
