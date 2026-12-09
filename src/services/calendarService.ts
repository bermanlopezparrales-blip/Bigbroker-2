import { collection, doc, getDocs, setDoc, deleteDoc, query, orderBy, onSnapshot, writeBatch } from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { CrmCalendarEvent, CalendarEventType, CalendarEventStatus } from '../types';
import { getSettingsDocId } from './agencySettingsService';

const STORAGE_KEY = 'crm_terravia_calendar_events_v2';

export function getCalendarEventsCollectionName(): string {
  return `crm_calendar_events_${getSettingsDocId()}`;
}

// Initial default demo events so the calendar is immediately populated and useful
const INITIAL_EVENTS: CrmCalendarEvent[] = [
  {
    id: 'evt-demo-1',
    clientNombre: 'Ing. Carlos Brenes',
    clientTelefono: '+506 8834-1122',
    clientEmail: 'cbrenes@gmail.com',
    tipoEvento: 'VISITA_PROPIEDAD',
    titulo: 'Visita Casa Moderna Escazú',
    descripcion: 'Revisión en sitio con el cliente y su arquitecto. Se mostrarán áreas sociales y jardín.',
    fecha: new Date().toISOString().split('T')[0],
    horaInicio: '10:00',
    horaFin: '11:30',
    estado: 'CONFIRMADA',
    lugar: 'Guachipelín, Escazú, Condominio Cerro Alto',
    propertyRef: 'ESC-001',
    propertyTitle: 'Residencia Moderna con Piscina en Escazú',
    creadoEl: new Date().toISOString(),
  },
  {
    id: 'evt-demo-2',
    clientNombre: 'Dra. Marcela Quesada',
    clientTelefono: '+506 8701-4455',
    clientEmail: 'marcela.quesada@clinicamed.cr',
    tipoEvento: 'GOOGLE_MEET',
    titulo: 'Videollamada Google Meet - Análisis de Presupuesto',
    descripcion: 'Revisión virtual de opciones habitacionales y condiciones de financiamiento bancario BAC.',
    fecha: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    horaInicio: '15:00',
    horaFin: '15:45',
    estado: 'PENDIENTE',
    lugar: 'Google Meet Virtual',
    googleMeetUrl: 'https://meet.google.com/new',
    creadoEl: new Date().toISOString(),
  },
  {
    id: 'evt-demo-3',
    clientNombre: 'Arq. Esteban Morales (Colegaje)',
    clientTelefono: '+506 8990-2211',
    clientEmail: 'esteban@moralesrealestate.cr',
    tipoEvento: 'REUNION_PRESENCIAL',
    titulo: 'Reunión de Colegaje & Comisión Compartida 50/50',
    descripcion: 'Acuerdo de comisión compartida 50/50 para captación de lote comercial en Santa Ana.',
    fecha: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
    horaInicio: '11:00',
    horaFin: '12:00',
    estado: 'CONFIRMADA',
    lugar: 'Oficinas Terravia Bienes Raíces, Escazú',
    creadoEl: new Date().toISOString(),
  },
];

function getLocalEvents(): CrmCalendarEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('Error reading local calendar events:', err);
    return [];
  }
}

function setLocalEvents(events: CrmCalendarEvent[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    // Also notify listeners in this window
    window.dispatchEvent(new CustomEvent('calendar_events_updated', { detail: events }));
    // Push in background to server live feed
    pushEventsToServerFeed(events);
  } catch (err) {
    console.warn('Error saving local calendar events:', err);
  }
}

/**
 * Synchronizes events to the server endpoint so the live iCal feed /api/calendar/feed.ics
 * has the exact, up-to-the-minute list of activities for Google Calendar.
 */
export async function pushEventsToServerFeed(events: CrmCalendarEvent[]): Promise<void> {
  try {
    await fetch('/api/calendar/sync-events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events }),
    });
  } catch (e) {
    // Non-blocking background sync
  }
}

export async function fetchCalendarEvents(): Promise<CrmCalendarEvent[]> {
  let events: CrmCalendarEvent[] = [];
  try {
    const colRef = collection(db, getCalendarEventsCollectionName());
    const q = query(colRef);
    const snap = await getDocs(q);
    if (!snap.empty) {
      snap.forEach((docSnap) => {
        events.push({ id: docSnap.id, ...(docSnap.data() as any) });
      });
    }
  } catch (err) {
    console.warn('Firestore fetch failed for calendar, fallback to local storage:', err);
  }

  // Sincronizar también con los eventos en vivo del servidor (citas detectadas automáticamente en WhatsApp)
  try {
    const res = await fetch('/api/calendar/events');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.events)) {
        const mergedMap = new Map<string, CrmCalendarEvent>();
        for (const e of events) { if (e?.id) mergedMap.set(e.id, e); }
        for (const e of getLocalEvents()) { if (e?.id) mergedMap.set(e.id, e); }
        for (const e of data.events) { if (e?.id) mergedMap.set(e.id, e); }
        const merged = Array.from(mergedMap.values());
        setLocalEvents(merged);
        return merged;
      }
    }
  } catch (_) {
    // Modo offline o servidor en reinicio
  }

  if (events.length > 0) {
    setLocalEvents(events);
    return events;
  }
  const local = getLocalEvents();
  pushEventsToServerFeed(local);
  return local;
}

export async function saveCalendarEvent(eventData: Omit<CrmCalendarEvent, 'id'> & { id?: string }): Promise<CrmCalendarEvent> {
  const id = eventData.id || `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const fullEvent: CrmCalendarEvent = {
    ...eventData,
    id,
    creadoEl: eventData.creadoEl || new Date().toISOString(),
  };

  // Update local storage
  const local = getLocalEvents();
  const existingIdx = local.findIndex((e) => e.id === id);
  if (existingIdx >= 0) {
    local[existingIdx] = fullEvent;
  } else {
    local.push(fullEvent);
  }
  setLocalEvents(local);

  // Sync to Firestore non-blocking
  try {
    const docRef = doc(db, getCalendarEventsCollectionName(), id);
    const sanitized = cleanFirestoreData(fullEvent);
    setDoc(docRef, sanitized, { merge: true }).catch((err) => {
      console.warn('Failed to sync event to Firestore:', err);
    });
  } catch (err) {
    console.warn('Failed to prepare event for Firestore:', err);
  }

  return fullEvent;
}

/**
 * Saves multiple calendar events in a high-performance batch:
 * - Upserts all events into localStorage in a single write
 * - Fires window.dispatchEvent and pushEventsToServerFeed once
 * - Persists to Firestore in the background to prevent network bottlenecks
 */
export async function saveBatchCalendarEvents(eventsToSave: CrmCalendarEvent[]): Promise<void> {
  if (!eventsToSave || eventsToSave.length === 0) return;

  const local = getLocalEvents();
  const eventMap = new Map<string, CrmCalendarEvent>();
  local.forEach((e) => eventMap.set(e.id, e));
  eventsToSave.forEach((e) => {
    const id = e.id || `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    eventMap.set(id, {
      ...e,
      id,
      creadoEl: e.creadoEl || new Date().toISOString(),
    });
  });

  const merged = Array.from(eventMap.values());
  setLocalEvents(merged);

  // Background non-blocking sync to Firestore
  try {
    const colName = getCalendarEventsCollectionName();
    eventsToSave.forEach((item) => {
      try {
        const docRef = doc(db, colName, item.id);
        const sanitized = cleanFirestoreData(item);
        setDoc(docRef, sanitized, { merge: true }).catch(() => {});
      } catch (_) {}
    });
  } catch (err) {
    console.warn('Batch Firestore sync had partial failure:', err);
  }
}


export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const local = getLocalEvents().filter((e) => e.id !== eventId);
  setLocalEvents(local);

  try {
    fetch(`/api/calendar/events/${eventId}`, { method: 'DELETE' }).catch(() => {});
  } catch (_) {}

  try {
    const docRef = doc(db, getCalendarEventsCollectionName(), eventId);
    deleteDoc(docRef).catch((err) => {
      console.warn('Failed to delete event from Firestore:', err);
    });
  } catch (err) {
    console.warn('Failed to prepare delete from Firestore:', err);
  }
}

/**
 * Borrado en cascada de eventos y citas de calendario asociadas a un cliente específico
 */
export async function deleteCascadeCalendarEventsForClient(
  clientId: string,
  clientInfo?: { nombre?: string; telefono?: string; email?: string }
): Promise<void> {
  try {
    const local = getLocalEvents();
    const cleanClientPhone = clientInfo?.telefono ? clientInfo.telefono.replace(/[^\d]/g, '') : '';
    const cleanClientName = clientInfo?.nombre ? clientInfo.nombre.trim().toLowerCase() : '';

    const eventsToDelete: CrmCalendarEvent[] = [];
    const remainingEvents: CrmCalendarEvent[] = [];

    for (const evt of local) {
      const matchId = Boolean(evt.clientId && evt.clientId === clientId);
      const matchName = Boolean(cleanClientName && evt.clientNombre && evt.clientNombre.trim().toLowerCase() === cleanClientName);
      const evtPhone = evt.clientTelefono ? evt.clientTelefono.replace(/[^\d]/g, '') : '';
      const matchPhone = Boolean(cleanClientPhone && evtPhone && (evtPhone === cleanClientPhone || evtPhone.endsWith(cleanClientPhone) || cleanClientPhone.endsWith(evtPhone)));
      const matchEmail = Boolean(clientInfo?.email && evt.clientEmail && evt.clientEmail.trim().toLowerCase() === clientInfo.email.trim().toLowerCase());

      if (matchId || matchName || (matchPhone && matchName) || matchEmail) {
        eventsToDelete.push(evt);
      } else {
        remainingEvents.push(evt);
      }
    }

    if (eventsToDelete.length > 0) {
      setLocalEvents(remainingEvents);

      // Clean from Firestore in background
      for (const evt of eventsToDelete) {
        try {
          const docRef = doc(db, getCalendarEventsCollectionName(), evt.id);
          await deleteDoc(docRef);
        } catch (e) {
          // non-blocking
        }
      }
    }
  } catch (err) {
    console.warn('Error in deleteCascadeCalendarEventsForClient:', err);
  }
}

/**
 * Limpieza en cascada de todas las citas y eventos de clientes (al vaciar el directorio completo)
 */
export async function clearAllClientCalendarEvents(): Promise<void> {
  try {
    const local = getLocalEvents();
    // Limpiar todos los eventos de clientes
    setLocalEvents([]);

    try {
      const colRef = collection(db, getCalendarEventsCollectionName());
      const snap = await getDocs(colRef);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit().catch(() => {});
      }
    } catch (e) {
      // non-blocking
    }
  } catch (err) {
    console.warn('Error in clearAllClientCalendarEvents:', err);
  }
}

/**
 * Subscribes to calendar events in real time.
 * Triggers callback whenever an event is created, modified, or deleted across tabs, windows or views.
 */
export function subscribeCalendarEvents(callback: (events: CrmCalendarEvent[]) => void): () => void {
  // 1. Initial push from current local state
  callback(getLocalEvents());

  // 2. Window event listener (inter-component live sync)
  const handleLocalUpdate = (e: any) => {
    const events = e.detail || getLocalEvents();
    callback(events);
  };
  window.addEventListener('calendar_events_updated', handleLocalUpdate);

  // 3. Storage event listener (cross-tab live sync)
  const handleStorageChange = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        callback(parsed);
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', handleStorageChange);

  // 4. Firestore real-time listener
  let unsubFirestore: (() => void) | null = null;
  try {
    const colRef = collection(db, getCalendarEventsCollectionName());
    unsubFirestore = onSnapshot(
      colRef,
      (snap) => {
        if (!snap.empty) {
          const events: CrmCalendarEvent[] = [];
          snap.forEach((docSnap) => {
            events.push({ id: docSnap.id, ...(docSnap.data() as any) });
          });
          callback(events);
        }
      },
      (err) => {
        // non-blocking
      }
    );
  } catch (err) {
    console.warn('Firestore onSnapshot subscription error:', err);
  }

  return () => {
    window.removeEventListener('calendar_events_updated', handleLocalUpdate);
    window.removeEventListener('storage', handleStorageChange);
    if (unsubFirestore) {
      unsubFirestore();
    }
  };
}

/**
 * Generates an instant Google Meet room URL without requiring OAuth token permissions.
 * 'https://meet.google.com/new' starts an immediate Google Meet call instantly.
 * Alternatively, generates a consistent meeting link.
 */
export function generateGoogleMeetUrl(eventId?: string): string {
  // If no room is set, meet.google.com/new creates an instant session with zero Google Cloud credentials needed
  return 'https://meet.google.com/new';
}

/**
 * Creates a frictionless Google Calendar direct web URL.
 * User can click it to add to their personal Google Calendar with 0 API permissions required!
 */
export function generateGoogleCalendarUrl(event: CrmCalendarEvent): string {
  try {
    const [year, month, day] = event.fecha.split('-').map(Number);
    const [startH, startM] = (event.horaInicio || '09:00').split(':').map(Number);
    const [endH, endM] = (event.horaFin || '10:00').split(':').map(Number);

    const startDate = new Date(Date.UTC(year, month - 1, day, startH + 6, startM)); // Costa Rica UTC-6
    const endDate = new Date(Date.UTC(year, month - 1, day, endH + 6, endM));

    const formatISO = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');

    const details = [
      event.descripcion || '',
      event.googleMeetUrl ? `\nEnlace Google Meet: ${event.googleMeetUrl}` : '',
      `\nContacto: ${event.clientNombre} (${event.clientTelefono})`,
      event.propertyRef ? `Propiedad Referencia: ${event.propertyRef}` : '',
    ].filter(Boolean).join('\n');

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `[Cita Inmobiliaria] ${event.titulo}`,
      dates: `${formatISO(startDate)}/${formatISO(endDate)}`,
      details,
      location: event.lugar || event.googleMeetUrl || 'San José, Costa Rica',
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  } catch (e) {
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.titulo)}`;
  }
}

/**
 * Generates a polite, personalized Costa Rican WhatsApp confirmation message for the client.
 */
export function generateWhatsAppReminder(event: CrmCalendarEvent): { text: string; waUrl: string } {
  const tipoLabel =
    event.tipoEvento === 'VISITA_PROPIEDAD'
      ? 'Visita a la propiedad'
      : event.tipoEvento === 'GOOGLE_MEET'
      ? 'Videollamada por Google Meet'
      : event.tipoEvento === 'REUNION_PRESENCIAL'
      ? 'Reunión presencial'
      : 'Llamada de seguimiento';

  const cleanPhone = (event.clientTelefono || '').replace(/[^\d]/g, '');

  let text = `¡Hola ${event.clientNombre}! Le saluda su asesor inmobiliario.\n\n`;
  text += `Le confirmamos nuestra cita programada:\n`;
  text += `📅 *Fecha:* ${event.fecha}\n`;
  text += `⏰ *Hora:* ${event.horaInicio} - ${event.horaFin}\n`;
  text += `📌 *Tipo:* ${tipoLabel}\n`;

  if (event.propertyRef) {
    text += `🏡 *Propiedad:* Ref ${event.propertyRef}${event.propertyTitle ? ` (${event.propertyTitle})` : ''}\n`;
  }

  if (event.tipoEvento === 'GOOGLE_MEET' && event.googleMeetUrl) {
    text += `💻 *Enlace Google Meet:* ${event.googleMeetUrl}\n`;
  } else if (event.lugar) {
    text += `📍 *Lugar:* ${event.lugar}\n`;
  }

  if (event.descripcion) {
    text += `📝 *Detalles:* ${event.descripcion}\n`;
  }

  text += `\nCualquier duda o ajuste de horario estamos a su entera disposición. ¡Que tenga un excelente día!`;

  const waUrl = `https://wa.me/${cleanPhone.startsWith('506') ? cleanPhone : '506' + cleanPhone}?text=${encodeURIComponent(text)}`;

  return { text, waUrl };
}
