import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  MapPin,
  Video,
  Phone,
  Users,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageSquare,
  Trash2,
  Edit2,
  Send,
  X,
  Building,
  Check,
  CalendarCheck2,
  Home,
  Coffee,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  Copy,
  Globe,
  Radio,
  Search,
} from 'lucide-react';
import { DirectoryContactPickerModal } from './DirectoryContactPickerModal';
import { PropertySelectorModal } from './PropertySelectorModal';
import {
  CrmCalendarEvent,
  CalendarEventType,
  CalendarEventStatus,
  ClientRecord,
  Property,
} from '../../types';
import {
  fetchCalendarEvents,
  saveCalendarEvent,
  deleteCalendarEvent,
  subscribeCalendarEvents,
  generateGoogleMeetUrl,
  generateGoogleCalendarUrl,
  generateWhatsAppReminder,
} from '../../services/calendarService';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import {
  detectConflictsForDate,
  getDatesWithConflicts,
  getConflictsForSingleEvent,
  shiftEventTimes,
  checkCandidateSlotConflict,
} from '../../services/calendarConflictService';
import { GoogleCalendarConnectModal } from './calendar/GoogleCalendarConnectModal';
import { WhatsAppRoutineModal } from './calendar/WhatsAppRoutineModal';
import { CalendarConflictBanner } from './calendar/CalendarConflictBanner';
import { WhatsAppRoutineFloatingAlert } from './calendar/WhatsAppRoutineFloatingAlert';
import { getGoogleSyncConfig, syncGoogleCalendar } from '../../services/googleCalendarSyncService';

interface CrmCalendarViewProps {
  clients: ClientRecord[];
  propertiesList: Property[];
  onOpenClientDetails?: (client: ClientRecord) => void;
  onOpenConversations?: (client: ClientRecord) => void;
  onSaveClientRecord?: (client: ClientRecord) => Promise<void>;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const DAYS_OF_WEEK = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const CrmCalendarView: React.FC<CrmCalendarViewProps> = ({
  clients,
  propertiesList,
  onOpenClientDetails,
  onOpenConversations,
  onSaveClientRecord,
}) => {
  const { settings: agencySettings } = useAgencySettings();
  const [events, setEvents] = useState<CrmCalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  // New Modals for Google Calendar & WhatsApp Routine
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [showWhatsAppRoutineModal, setShowWhatsAppRoutineModal] = useState(false);
  const [googleSyncConfig, setGoogleSyncConfig] = useState(() => getGoogleSyncConfig());

  // Calendar navigation
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

  // Filters
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'TODOS' | CalendarEventType>('TODOS');

  // Modal State
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CrmCalendarEvent | null>(null);

  // Form Fields for Event Modal
  const [formClientId, setFormClientId] = useState('');
  const [formClientNombre, setFormClientNombre] = useState('');
  const [formClientTelefono, setFormClientTelefono] = useState('');
  const [formClientEmail, setFormClientEmail] = useState('');
  const [formTipoEvento, setFormTipoEvento] = useState<CalendarEventType>('VISITA_PROPIEDAD');
  const [formTitulo, setFormTitulo] = useState('');
  const [formDescripcion, setFormDescripcion] = useState('');
  const [formFecha, setFormFecha] = useState(selectedDateStr);
  const [formHoraInicio, setFormHoraInicio] = useState('10:00');
  const [formHoraFin, setFormHoraFin] = useState('11:00');
  const [formLugar, setFormLugar] = useState('');
  const [formPropertyId, setFormPropertyId] = useState('');
  const [formGoogleMeetUrl, setFormGoogleMeetUrl] = useState('');
  const [formEstado, setFormEstado] = useState<CalendarEventStatus>('PENDIENTE');
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Floating Search & Modal Pickers for Contact & Property (reemplazo de listas desplegables rígidas)
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [isContactDropdownOpen, setIsContactDropdownOpen] = useState(false);
  const [showContactPickerModal, setShowContactPickerModal] = useState(false);

  const [propertySearchQuery, setPropertySearchQuery] = useState('');
  const [isPropertyDropdownOpen, setIsPropertyDropdownOpen] = useState(false);
  const [showPropertyPickerModal, setShowPropertyPickerModal] = useState(false);

  const contactSearchRef = useRef<HTMLDivElement>(null);
  const propertySearchRef = useRef<HTMLDivElement>(null);

  // Cerrar ventanas flotantes al hacer clic fuera del buscador
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (contactSearchRef.current && !contactSearchRef.current.contains(event.target as Node)) {
        setIsContactDropdownOpen(false);
      }
      if (propertySearchRef.current && !propertySearchRef.current.contains(event.target as Node)) {
        setIsPropertyDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const selectedClient = useMemo(() => {
    if (!formClientId) return null;
    return clients.find((c) => c.id === formClientId) || null;
  }, [clients, formClientId]);

  const selectedProperty = useMemo(() => {
    if (!formPropertyId) return null;
    return propertiesList.find((p) => p.id === formPropertyId) || null;
  }, [propertiesList, formPropertyId]);

  const filteredClients = useMemo(() => {
    if (!contactSearchQuery.trim()) {
      return clients.slice(0, 15);
    }
    const q = contactSearchQuery.toLowerCase().trim();
    const cleanQ = q.replace(/\D/g, '');
    return clients.filter((c) => {
      const matchName = c.nombre?.toLowerCase().includes(q);
      const cleanPhone = c.telefono?.replace(/\D/g, '') || '';
      const matchPhone = (cleanQ && cleanPhone.includes(cleanQ)) || c.telefono?.toLowerCase().includes(q);
      const matchRef = c.propertyRef?.toLowerCase().includes(q);
      const matchEmail = c.email?.toLowerCase().includes(q);
      const matchCat = c.categoria?.toLowerCase().includes(q);
      return matchName || matchPhone || matchRef || matchEmail || matchCat;
    }).slice(0, 20);
  }, [clients, contactSearchQuery]);

  const filteredProperties = useMemo(() => {
    if (!propertySearchQuery.trim()) {
      return propertiesList.slice(0, 15);
    }
    const q = propertySearchQuery.toLowerCase().trim();
    return propertiesList.filter((p) => {
      const matchRef = p.ref?.toLowerCase().includes(q);
      const matchTitle = p.title?.toLowerCase().includes(q);
      const matchLoc = p.location?.toLowerCase().includes(q);
      const matchPrice = p.priceUsd?.toString().includes(q);
      return matchRef || matchTitle || matchLoc || matchPrice;
    }).slice(0, 20);
  }, [propertiesList, propertySearchQuery]);

  // In-app delete confirmation modal states (replaces window.confirm)
  const [eventToDelete, setEventToDelete] = useState<CrmCalendarEvent | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form inline error
  const [formError, setFormError] = useState<string | null>(null);

  // Real-time live online calendar sync states
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const [showLiveFeedModal, setShowLiveFeedModal] = useState(false);
  const [feedCopied, setFeedCopied] = useState(false);

  // Real-time subscription across CRM views, tabs and background auto-sync
  useEffect(() => {
    // 1. Instant real-time listener across all views
    const unsubscribe = subscribeCalendarEvents((data) => {
      setEvents(Array.isArray(data) ? data : []);
      setLoading(false);
    });

    // 2. Background polling: automatically pulls any new updates from Google Calendar
    const runAutoGoogleSync = async () => {
      const config = getGoogleSyncConfig();
      if (config.enabled && config.icalUrl) {
        try {
          const res = await syncGoogleCalendar(config.icalUrl);
          if (res.success) {
            const fresh = await fetchCalendarEvents();
            setEvents(fresh);
          }
        } catch {
          // silent background poll
        }
      }
    };

    // Auto-poll Google Calendar every 45s
    const pollTimer = setInterval(runAutoGoogleSync, 45000);

    // Also sync on window focus (when returning from Google Calendar in another tab or app)
    const handleWindowFocus = () => {
      runAutoGoogleSync();
    };
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      unsubscribe();
      clearInterval(pollTimer);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Days in current month grid
  const calendarGrid = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const prevMonthDays = new Date(year, month, 0).getDate();

    const days: { dateStr: string; dayNumber: number; isCurrentMonth: boolean }[] = [];

    // Previous month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const prevDate = new Date(year, month - 1, prevMonthDays - i);
      days.push({
        dateStr: prevDate.toISOString().split('T')[0],
        dayNumber: prevMonthDays - i,
        isCurrentMonth: false,
      });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(i).padStart(2, '0');
      days.push({
        dateStr: `${year}-${mStr}-${dStr}`,
        dayNumber: i,
        isCurrentMonth: true,
      });
    }

    // Next month padding to fill complete weeks
    const remaining = 35 - days.length;
    for (let i = 1; i <= remaining && remaining < 7; i++) {
      const nextDate = new Date(year, month + 1, i);
      days.push({
        dateStr: nextDate.toISOString().split('T')[0],
        dayNumber: i,
        isCurrentMonth: false,
      });
    }

    return days;
  }, [currentDate]);

  // 1. Convert client reminders & follow-up activities into calendar events
  const clientRemindersAsEvents = useMemo<CrmCalendarEvent[]>(() => {
    const list: CrmCalendarEvent[] = [];
    if (!Array.isArray(clients)) return list;

    for (const client of clients) {
      if (!client.actividades || !Array.isArray(client.actividades)) continue;
      for (const act of client.actividades) {
        if (act.estado === 'CANCELADA') continue;
        const actDate = act.fechaLimite || (client.fechaRegistro ? client.fechaRegistro.slice(0, 10) : new Date().toISOString().split('T')[0]);
        const startH = act.horaLimite || '09:00';
        const [h, m] = startH.split(':').map(Number);
        const endH = `${String(Math.min(23, (h || 9) + 1)).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;

        let tipoEvento: CalendarEventType = 'LLAMADA_SEGUIMIENTO';
        if (act.tipo === 'COORDINAR_VISITA') tipoEvento = 'VISITA_PROPIEDAD';
        else if (act.tipo === 'REVISION_CONTRATO') tipoEvento = 'REUNION_PRESENCIAL';
        else tipoEvento = 'LLAMADA_SEGUIMIENTO';

        const typePrefix =
          act.tipo === 'LLAMADA' ? '📞 Llamada' :
          act.tipo === 'COORDINAR_VISITA' ? '📅 Visita' :
          act.tipo === 'ENVIAR_OPCIONES' ? '🏠 Opciones' :
          act.tipo === 'SOLICITAR_DOCUMENTOS' ? '📑 Documentos' :
          act.tipo === 'SEGUIMIENTO_BANCARIO' ? '🏦 Mesa Bancaria' :
          act.tipo === 'REVISION_CONTRATO' ? '📝 Contrato' :
          act.tipo === 'COLEGAJE_SEGUIMIENTO' ? '🤝 Colegaje' : '📌 Tarea';

        list.push({
          id: `client-act-${client.id}-${act.id}`,
          titulo: `${typePrefix}: ${act.titulo}`,
          descripcion: act.descripcion || `Recordatorio / Tarea de seguimiento con ${client.nombre}`,
          fecha: actDate,
          horaInicio: startH,
          horaFin: endH,
          tipoEvento,
          estado: act.estado === 'COMPLETADA' ? 'COMPLETADA' : 'PENDIENTE',
          clientId: client.id,
          clientNombre: client.nombre,
          clientTelefono: client.telefono || '',
          clientEmail: client.email || '',
          lugar: act.tipo === 'COORDINAR_VISITA' ? (client.propertyLocation || 'Visita a propiedad') : 'Teléfono / WhatsApp',
          propertyTitle: client.propertyTitle,
          propertyRef: client.propertyRef,
          source: 'CRM',
          creadoEl: act.creadaEl || new Date().toISOString(),
        });
      }
    }
    return list;
  }, [clients]);

  // Combined master list of events: Standalone + Google Calendar + Client Reminders
  const allCombinedEvents = useMemo<CrmCalendarEvent[]>(() => {
    const map = new Map<string, CrmCalendarEvent>();
    events.forEach((e) => map.set(e.id, e));
    clientRemindersAsEvents.forEach((e) => {
      if (!map.has(e.id)) {
        map.set(e.id, e);
      }
    });
    return Array.from(map.values());
  }, [events, clientRemindersAsEvents]);

  // Events filtered by type
  const filteredEvents = useMemo(() => {
    if (selectedTypeFilter === 'TODOS') return allCombinedEvents;
    return allCombinedEvents.filter((e) => e.tipoEvento === selectedTypeFilter);
  }, [allCombinedEvents, selectedTypeFilter]);

  // Events on the currently selected date
  const eventsOnSelectedDate = useMemo(() => {
    return filteredEvents
      .filter((e) => e.fecha === selectedDateStr)
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
  }, [filteredEvents, selectedDateStr]);

  // Map of date string to events count for badges in grid
  const eventsCountByDate = useMemo(() => {
    const map: Record<string, { total: number; hasMeet: boolean; hasVisit: boolean; hasGoogle: boolean }> = {};
    allCombinedEvents.forEach((e) => {
      if (!map[e.fecha]) {
        map[e.fecha] = { total: 0, hasMeet: false, hasVisit: false, hasGoogle: false };
      }
      map[e.fecha].total += 1;
      if (e.tipoEvento === 'GOOGLE_MEET') map[e.fecha].hasMeet = true;
      if (e.tipoEvento === 'VISITA_PROPIEDAD') map[e.fecha].hasVisit = true;
      if (e.source === 'GOOGLE_CALENDAR' || e.tipoEvento === 'GOOGLE_CALENDAR') map[e.fecha].hasGoogle = true;
    });
    return map;
  }, [allCombinedEvents]);

  // Set of dates that have schedule conflicts/overlaps
  const datesWithConflicts = useMemo(() => {
    return getDatesWithConflicts(allCombinedEvents);
  }, [allCombinedEvents]);

  // Conflicts on the currently selected date
  const conflictsOnSelectedDate = useMemo(() => {
    return detectConflictsForDate(allCombinedEvents, selectedDateStr);
  }, [allCombinedEvents, selectedDateStr]);

  // Live conflict detection for creating/modifying an event inside the modal
  const modalConflictAlert = useMemo(() => {
    if (!formFecha || !formHoraInicio) return null;
    return checkCandidateSlotConflict(
      allCombinedEvents,
      formFecha,
      formHoraInicio,
      formHoraFin,
      editingEvent?.id
    );
  }, [allCombinedEvents, formFecha, formHoraInicio, formHoraFin, editingEvent]);

  // Toggle client activity completed/pending status directly from the calendar
  const handleToggleActivityForClient = async (evt: CrmCalendarEvent) => {
    if (!evt.clientId) return;
    const client = clients.find((c) => c.id === evt.clientId);
    if (!client || !client.actividades) return;

    const actId = evt.id.replace(`client-act-${client.id}-`, '');
    const updatedActivities = client.actividades.map((act) => {
      if (act.id === actId) {
        const nextState = act.estado === 'COMPLETADA' ? 'PENDIENTE' : 'COMPLETADA';
        return {
          ...act,
          estado: nextState as any,
          fechaCompletada: nextState === 'COMPLETADA' ? new Date().toISOString() : undefined,
        };
      }
      return act;
    });

    const updatedClient: ClientRecord = {
      ...client,
      actividades: updatedActivities,
    };

    if (onSaveClientRecord) {
      await onSaveClientRecord(updatedClient);
    }
    showToast('✓ Estado de la actividad del cliente actualizado.');
  };

  // Quick shift event time to resolve conflicts
  const handleShiftEvent = async (eventId: string, deltaMinutes: number) => {
    const target = events.find((e) => e.id === eventId);
    if (!target) return;
    const newTimes = shiftEventTimes(target, deltaMinutes);
    const updated: CrmCalendarEvent = {
      ...target,
      horaInicio: newTimes.horaInicio,
      horaFin: newTimes.horaFin,
    };
    try {
      await saveCalendarEvent(updated);
      setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
      showToast(`✓ Horario ajustado a ${newTimes.horaInicio} - ${newTimes.horaFin}`);
    } catch (err) {
      console.error('Error shifting event time:', err);
    }
  };

  const handleGoogleEventsUpdated = (updatedList: CrmCalendarEvent[]) => {
    setEvents(updatedList);
    setGoogleSyncConfig(getGoogleSyncConfig());
    showToast(`✓ Google Calendar sincronizado correctamente`);
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDateStr(today.toISOString().split('T')[0]);
  };

  // Open modal to create new event
  const handleOpenCreateEvent = (dateOverride?: string) => {
    setEditingEvent(null);
    setFormClientId('');
    setFormClientNombre('');
    setFormClientTelefono('');
    setFormClientEmail('');
    setFormTipoEvento('VISITA_PROPIEDAD');
    setFormTitulo('Visita a Propiedad');
    setFormDescripcion('');
    setFormFecha(dateOverride || selectedDateStr);
    setFormHoraInicio('10:00');
    setFormHoraFin('11:00');
    setFormLugar('');
    setFormPropertyId('');
    setFormGoogleMeetUrl('https://meet.google.com/new');
    setFormEstado('PENDIENTE');
    setContactSearchQuery('');
    setPropertySearchQuery('');
    setIsContactDropdownOpen(false);
    setIsPropertyDropdownOpen(false);
    setShowContactPickerModal(false);
    setShowPropertyPickerModal(false);
    setShowEventModal(true);
  };

  // Open modal to edit existing event
  const handleOpenEditEvent = (evt: CrmCalendarEvent) => {
    setEditingEvent(evt);
    setFormClientId(evt.clientId || '');
    setFormClientNombre(evt.clientNombre || '');
    setFormClientTelefono(evt.clientTelefono || '');
    setFormClientEmail(evt.clientEmail || '');
    setFormTipoEvento(evt.tipoEvento);
    setFormTitulo(evt.titulo);
    setFormDescripcion(evt.descripcion || '');
    setFormFecha(evt.fecha);
    setFormHoraInicio(evt.horaInicio || '10:00');
    setFormHoraFin(evt.horaFin || '11:00');
    setFormLugar(evt.lugar || '');
    setFormPropertyId(evt.propertyId || '');
    setFormGoogleMeetUrl(evt.googleMeetUrl || 'https://meet.google.com/new');
    setFormEstado(evt.estado || 'PENDIENTE');
    setFormError(null);
    setContactSearchQuery('');
    setPropertySearchQuery('');
    setIsContactDropdownOpen(false);
    setIsPropertyDropdownOpen(false);
    setShowContactPickerModal(false);
    setShowPropertyPickerModal(false);
    setShowEventModal(true);
  };

  // Handle client selection inside event form
  const handleSelectClient = (clientId: string) => {
    setFormClientId(clientId);
    setIsContactDropdownOpen(false);
    setContactSearchQuery('');
    const found = clients.find((c) => c.id === clientId);
    if (found) {
      setFormClientNombre(found.nombre);
      setFormClientTelefono(found.telefono);
      setFormClientEmail(found.email || '');
      if (found.propertyRef && !formPropertyId) {
        setFormTitulo(`Cita con ${found.nombre} - Ref ${found.propertyRef}`);
        const matchedProp = propertiesList.find((p) => p.ref === found.propertyRef);
        if (matchedProp) {
          setFormPropertyId(matchedProp.id);
          setFormLugar(matchedProp.location);
        }
      } else if (!formTitulo || formTitulo === 'Visita a Propiedad' || formTitulo === 'Llamada de Seguimiento' || formTitulo === 'Reunión Presencial') {
        setFormTitulo(`Cita con ${found.nombre}`);
      }
    }
  };

  // Handle property selection inside event form
  const handleSelectProperty = (propId: string) => {
    setFormPropertyId(propId);
    setIsPropertyDropdownOpen(false);
    setPropertySearchQuery('');
    const found = propertiesList.find((p) => p.id === propId);
    if (found) {
      setFormLugar(found.location);
      if (!formTitulo || formTitulo === 'Visita a Propiedad' || formTitulo.startsWith('Visita:')) {
        setFormTitulo(`Visita: ${found.title} (${found.ref})`);
      }
    }
  };

  // Submit Event Form (handles Create and Update seamlessly)
  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formTitulo.trim()) {
      setFormError('Por favor ingrese un título descriptivo para la cita o actividad.');
      return;
    }

    setSaving(true);
    try {
      const selectedProp = propertiesList.find((p) => p.id === formPropertyId);
      const resolvedContactName = formClientNombre.trim() || formTitulo.trim() || 'Actividad de Agenda';

      const saved = await saveCalendarEvent({
        id: editingEvent?.id,
        clientId: formClientId || undefined,
        clientNombre: resolvedContactName,
        clientTelefono: formClientTelefono.trim(),
        clientEmail: formClientEmail.trim() || undefined,
        tipoEvento: formTipoEvento,
        titulo: formTitulo.trim(),
        descripcion: formDescripcion.trim() || undefined,
        fecha: formFecha,
        horaInicio: formHoraInicio,
        horaFin: formHoraFin,
        estado: formEstado,
        lugar: formLugar.trim() || (formTipoEvento === 'GOOGLE_MEET' ? 'Google Meet Virtual' : undefined),
        propertyId: formPropertyId || undefined,
        propertyRef: selectedProp?.ref || editingEvent?.propertyRef || undefined,
        propertyTitle: selectedProp?.title || editingEvent?.propertyTitle || undefined,
        googleMeetUrl: formTipoEvento === 'GOOGLE_MEET' ? (formGoogleMeetUrl || 'https://meet.google.com/new') : undefined,
        creadoEl: editingEvent?.creadoEl || new Date().toISOString(),
      });

      setShowEventModal(false);
      setEditingEvent(null);
      showToast(editingEvent ? '✓ Cita actualizada con éxito' : '✓ Nueva cita agendada con éxito');
    } catch (err: any) {
      console.error('Error saving event:', err);
      setFormError(err?.message || 'Ocurrió un error al guardar la cita.');
    } finally {
      setSaving(false);
    }
  };

  // Delete Event with in-app confirmation modal (eliminates blocked window.confirm)
  const handleDeleteEvent = (evt: CrmCalendarEvent) => {
    setEventToDelete(evt);
  };

  const confirmDeleteEvent = async () => {
    if (!eventToDelete) return;
    setIsDeleting(true);
    try {
      await deleteCalendarEvent(eventToDelete.id);
      setEvents((prev) => prev.filter((e) => e.id !== eventToDelete.id));
      showToast('✓ Cita eliminada correctamente de la agenda.');
      setEventToDelete(null);
      if (editingEvent?.id === eventToDelete.id) {
        setShowEventModal(false);
        setEditingEvent(null);
      }
    } catch (err) {
      console.error('Error deleting event:', err);
      showToast('Error al eliminar la cita de la agenda.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Instant Live Synchronization Trigger
  const handleForceLiveSync = async () => {
    setIsSyncingLive(true);
    try {
      const config = getGoogleSyncConfig();
      if (config.enabled && config.icalUrl) {
        const res = await syncGoogleCalendar(config.icalUrl);
        if (res.success) {
          const fresh = await fetchCalendarEvents();
          setEvents(fresh);
          showToast(`✓ Sincronización en vivo completada (${res.count} actividades enlazadas)`);
        } else {
          showToast(res.error || 'No se pudo actualizar desde Google Calendar.');
        }
      } else {
        const fresh = await fetchCalendarEvents();
        setEvents(fresh);
        showToast('✓ Agenda CRM sincronizada con el servidor en tiempo real.');
      }
    } catch (e: any) {
      console.warn('Sync error:', e);
      showToast(e?.message || 'Error al sincronizar en vivo.');
    } finally {
      setIsSyncingLive(false);
    }
  };

  // Toggle / Advance Event status
  const handleToggleStatus = async (evt: CrmCalendarEvent) => {
    let nextStatus: CalendarEventStatus = 'COMPLETADA';
    if (evt.estado === 'COMPLETADA') {
      nextStatus = 'PENDIENTE';
    } else if (evt.estado === 'PENDIENTE') {
      nextStatus = 'CONFIRMADA';
    } else {
      nextStatus = 'COMPLETADA';
    }
    const updated = { ...evt, estado: nextStatus };
    await saveCalendarEvent(updated);
    setEvents((prev) => prev.map((e) => (e.id === evt.id ? updated : e)));
    showToast(nextStatus === 'COMPLETADA' ? '✓ Cita completada' : nextStatus === 'CONFIRMADA' ? '✓ Cita confirmada' : 'Cita marcada como pendiente');
  };

  const handleApproveEvent = async (evt: CrmCalendarEvent) => {
    const updated = { ...evt, estado: 'CONFIRMADA' as CalendarEventStatus };
    await saveCalendarEvent(updated);
    setEvents((prev) => prev.map((e) => (e.id === evt.id ? updated : e)));
    showToast('✓ Cita aprobada y confirmada en agenda.');
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Toast feedback */}
      {toastMsg && (
        <div className="fixed top-20 right-4 z-50 bg-[#D4AF37] text-black font-bold px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 text-xs border border-white/20 animate-in slide-in-from-top-4">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header bar */}
      <div className="bg-[#0A0A0A] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#D4AF37]">
              Agenda Ejecutiva CRM
            </span>
            <span className="text-[10px] bg-white/10 text-white/70 px-2 py-0.5 rounded-full font-mono">
              {events.length} Citas Registradas
            </span>
          </div>
          <h2 className="font-serif-luxury text-xl sm:text-2xl text-white font-normal mt-0.5">
            Calendario & Control de Visitas
          </h2>
          <p className="text-xs text-white/50 mt-1 max-w-xl">
            Lleve el control por día y hora de sus reuniones presenciales, visitas a propiedades con clientes y
            videollamadas por Google Meet sin fricción ni permisos intrusivos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Botón Sincronizar en Vivo Ahora */}
          <button
            type="button"
            onClick={handleForceLiveSync}
            disabled={isSyncingLive}
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white/80 hover:text-white font-semibold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
            title="Sincronizar citas en vivo con el servidor y Google Calendar ahora"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${isSyncingLive ? 'animate-spin' : ''}`} />
            <span>{isSyncingLive ? 'Sincronizando...' : 'Sincronizar en Vivo'}</span>
          </button>

          {/* Suscripción en Vivo iCal Button */}
          <button
            type="button"
            onClick={() => setShowLiveFeedModal(true)}
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#D4AF37] font-semibold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
            title="Ver dirección de suscripción en vivo para Google Calendar en celular o computadora"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Feed en Vivo</span>
          </button>

          {/* Rutina Automática de WhatsApp Button */}
          <button
            type="button"
            onClick={() => setShowWhatsAppRoutineModal(true)}
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-900/40 text-emerald-300 font-semibold text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
            title={`Rutina de resumen diario por WhatsApp al número asignado: +${agencySettings.generalWhatsapp || '50670255586'} (7:00 AM y 9:00 PM)`}
          >
            <div className="relative">
              <Clock className="w-4 h-4 text-emerald-400" />
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="text-left leading-tight">
              <span className="block font-bold">Rutina WhatsApp</span>
              <span className="text-[10px] text-emerald-400/80 font-mono">7:00 AM / 9:00 PM</span>
            </div>
          </button>

          {/* Enlace Google Calendar Button (Sin permisos complicados) */}
          <button
            type="button"
            onClick={() => setShowGoogleModal(true)}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-xl border transition cursor-pointer flex items-center justify-center gap-2 shadow-sm ${
              googleSyncConfig.enabled && (googleSyncConfig.syncedEventCount > 0 || events.some((e) => e.source === 'GOOGLE_CALENDAR'))
                ? 'border-emerald-500/50 bg-emerald-950/30 hover:bg-emerald-900/40 text-emerald-300'
                : 'border-blue-500/40 bg-blue-950/30 hover:bg-blue-900/40 text-blue-300'
            }`}
            title="Enlazar con Google Calendar para detectar choques de horario sin permisos complicados"
          >
            <div className="relative">
              <CalendarIcon className={`w-4 h-4 ${googleSyncConfig.enabled && (googleSyncConfig.syncedEventCount > 0 || events.some((e) => e.source === 'GOOGLE_CALENDAR')) ? 'text-emerald-400' : 'text-blue-400'}`} />
              {googleSyncConfig.enabled && (googleSyncConfig.syncedEventCount > 0 || events.some((e) => e.source === 'GOOGLE_CALENDAR')) && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </div>
            <div className="text-left leading-tight">
              <span className="block font-bold">Google Calendar</span>
              <span className="text-[10px] opacity-85">
                {googleSyncConfig.enabled && (googleSyncConfig.syncedEventCount > 0 || events.some((e) => e.source === 'GOOGLE_CALENDAR'))
                  ? `Enlazado (${events.filter((e) => e.source === 'GOOGLE_CALENDAR').length || googleSyncConfig.syncedEventCount})`
                  : 'Sin permisos'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateEvent()}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-[0_0_20px_rgba(212,175,55,0.3)] transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Cita</span>
          </button>

          <a
            href="https://meet.google.com/new"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white/80 hover:text-white font-semibold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
            title="Crear videollamada instantánea de Google Meet sin requerir permisos de Google Workspace"
          >
            <Video className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">Google Meet</span>
          </a>
        </div>
      </div>

      {/* Live sync banner */}
      <div className="bg-[#050505] border border-white/10 px-4 py-2 rounded-xl flex items-center justify-between text-xs text-white/70">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span>
            <strong>Sincronización en tiempo real activa:</strong> Toda cita, llamada o visita registrada se actualiza al instante en la aplicación y en el enlace de calendario en línea.
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowLiveFeedModal(true)}
          className="text-[#D4AF37] hover:underline text-[11px] font-medium shrink-0 ml-2"
        >
          Ver suscripción en vivo →
        </button>
      </div>

      {/* Filter Tabs by Event Type */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'TODOS', label: 'Todas las Citas', icon: CalendarIcon },
          { id: 'VISITA_PROPIEDAD', label: 'Visitas a Propiedad', icon: Home },
          { id: 'GOOGLE_MEET', label: 'Google Meet', icon: Video },
          { id: 'REUNION_PRESENCIAL', label: 'Reuniones', icon: Coffee },
          { id: 'LLAMADA_SEGUIMIENTO', label: 'Llamadas', icon: Phone },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = selectedTypeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedTypeFilter(tab.id as any)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 border ${
                isActive
                  ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow-sm'
                  : 'bg-[#0A0A0A] text-white/60 hover:text-white border-white/10 hover:border-white/20'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Grid: Calendar Month Grid (Left/Top) + Day Agenda (Right/Bottom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* MONTH CALENDAR (7 cols on lg) */}
        <div className="lg:col-span-7 bg-[#0A0A0A] border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
          {/* Calendar Month Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-serif-luxury text-lg font-normal text-white">
                {MONTH_NAMES[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h3>
              <button
                type="button"
                onClick={handleToday}
                className="text-[10px] px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white/80 transition cursor-pointer"
              >
                Hoy
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer border border-white/10"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer border border-white/10"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-white/40 pb-1 border-b border-white/10">
            {DAYS_OF_WEEK.map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          {/* Month Day Cells */}
          <div className="grid grid-cols-7 gap-1">
            {calendarGrid.map((cell, idx) => {
              const isSelected = cell.dateStr === selectedDateStr;
              const isToday = cell.dateStr === new Date().toISOString().split('T')[0];
              const dateStats = eventsCountByDate[cell.dateStr];
              const hasConflict = datesWithConflicts.has(cell.dateStr);

              return (
                <button
                  key={`${cell.dateStr}-${idx}`}
                  type="button"
                  onClick={() => setSelectedDateStr(cell.dateStr)}
                  className={`min-h-[58px] sm:min-h-[70px] p-1.5 rounded-xl border flex flex-col items-start justify-between transition text-left cursor-pointer relative ${
                    hasConflict
                      ? 'border-amber-500/70 bg-amber-950/20 text-white shadow-[0_0_12px_rgba(245,158,11,0.15)]'
                      : isSelected
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white shadow-md'
                      : isToday
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-white'
                      : cell.isCurrentMonth
                      ? 'border-white/5 bg-[#050505] text-white/80 hover:bg-white/5'
                      : 'border-transparent bg-transparent text-white/20 hover:text-white/40'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-semibold ${
                        isToday
                          ? 'w-5 h-5 rounded-full bg-emerald-500 text-black flex items-center justify-center font-bold text-[10px]'
                          : isSelected
                          ? 'text-[#D4AF37] font-bold'
                          : ''
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    <div className="flex items-center gap-1">
                      {hasConflict && (
                        <span
                          className="text-[9px] px-1 py-0.2 rounded bg-amber-500 text-black font-bold flex items-center gap-0.5 animate-pulse"
                          title="¡Choque de horario detectado en este día!"
                        >
                          ⚠️
                        </span>
                      )}
                      {dateStats && dateStats.total > 0 && (
                        <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-[#D4AF37] text-black">
                          {dateStats.total}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Micro Badges for visits, meet, or google calendar */}
                  <div className="flex flex-wrap gap-1 mt-auto w-full">
                    {dateStats?.hasVisit && (
                      <span className="w-2 h-2 rounded-full bg-amber-400" title="Visita a propiedad" />
                    )}
                    {dateStats?.hasMeet && (
                      <span className="w-2 h-2 rounded-full bg-blue-400" title="Google Meet" />
                    )}
                    {dateStats?.hasGoogle && (
                      <span className="w-2 h-2 rounded-full bg-cyan-400" title="Enlazado desde Google Calendar" />
                    )}
                    {hasConflict && (
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" title="Choque de horario" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between pt-2 text-[11px] text-white/40 border-t border-white/5 gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Visita
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-400" /> Meet
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-cyan-400" /> Google Calendar
              </span>
              <span className="flex items-center gap-1 text-amber-400 font-medium">
                <span className="w-2 h-2 rounded-full bg-rose-500" /> ⚠️ Choque de horario
              </span>
            </div>
            <span>Haz clic en un día para ver choques o citas</span>
          </div>
        </div>

        {/* DAY AGENDA (5 cols on lg) */}
        <div className="lg:col-span-5 bg-[#0A0A0A] border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col space-y-4">
          <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-3 gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold text-[#D4AF37] tracking-wider block">
                  Agenda del Día
                </span>
                {conflictsOnSelectedDate.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 animate-pulse">
                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                    {conflictsOnSelectedDate.length} conflicto(s)
                  </span>
                )}
              </div>
              <h3 className="font-serif-luxury text-base sm:text-lg text-white font-normal">
                {selectedDateStr}
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowWhatsAppRoutineModal(true)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold border border-emerald-500/30 transition cursor-pointer flex items-center gap-1"
                title="Ver o enviar resumen de WhatsApp para este día"
              >
                <Send className="w-3 h-3 text-emerald-400" />
                <span className="hidden sm:inline">WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenCreateEvent(selectedDateStr)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#D4AF37] hover:text-black text-white text-xs font-semibold transition cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva Cita</span>
              </button>
            </div>
          </div>

          {/* Prominent Conflicts Warning Banner for Selected Date */}
          {conflictsOnSelectedDate.length > 0 && (
            <CalendarConflictBanner
              conflicts={conflictsOnSelectedDate}
              onShiftEvent={handleShiftEvent}
              onEditEvent={handleOpenEditEvent}
              allEvents={allCombinedEvents}
            />
          )}

          {/* Agenda List for Selected Date */}
          <div className="flex-1 space-y-3 overflow-y-auto max-h-[500px] pr-1">
            {eventsOnSelectedDate.length === 0 ? (
              <div className="py-12 text-center text-white/40 space-y-3">
                <CalendarCheck2 className="w-10 h-10 mx-auto text-white/20" />
                <p className="text-xs">No hay citas ni visitas agendadas para este día.</p>
                <button
                  type="button"
                  onClick={() => handleOpenCreateEvent(selectedDateStr)}
                  className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Agendar cita para {selectedDateStr}</span>
                </button>
              </div>
            ) : (
              eventsOnSelectedDate.map((evt) => {
                const isCompleted = evt.estado === 'COMPLETADA';
                const waReminder = generateWhatsAppReminder(evt);
                const gCalUrl = generateGoogleCalendarUrl(evt);
                const isGoogleCalendar = evt.source === 'GOOGLE_CALENDAR' || evt.tipoEvento === 'GOOGLE_CALENDAR';
                const collisions = getConflictsForSingleEvent(evt, eventsOnSelectedDate);
                const hasConflict = collisions.length > 0;

                return (
                  <div
                    key={evt.id}
                    className={`p-3.5 rounded-xl border transition space-y-2.5 ${
                      hasConflict
                        ? 'bg-amber-950/25 border-amber-500/60 shadow-[0_0_15px_rgba(245,158,11,0.15)]'
                        : isCompleted
                        ? 'bg-[#050505]/60 border-white/5 opacity-70'
                        : isGoogleCalendar
                        ? 'bg-blue-950/25 border-blue-500/40'
                        : evt.tipoEvento === 'GOOGLE_MEET'
                        ? 'bg-blue-950/20 border-blue-500/30'
                        : evt.tipoEvento === 'VISITA_PROPIEDAD'
                        ? 'bg-[#D4AF37]/10 border-[#D4AF37]/30'
                        : 'bg-white/[0.03] border-white/10'
                    }`}
                  >
                    {/* Conflict Highlight Alert inside card */}
                    {hasConflict && (
                      <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 space-y-1.5">
                        <div className="flex items-center gap-1.5 font-bold text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>¡Choque de horario detectado!</span>
                        </div>
                        <p className="text-[11px] text-gray-300">
                          Se empalma con <strong>"{collisions[0].collidingEvent.titulo}"</strong> ({collisions[0].collidingEvent.horaInicio} - {collisions[0].collidingEvent.horaFin}) • Traslape: {collisions[0].overlapMinutes} min.
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[10px] text-gray-400">Modificar horario:</span>
                          <button
                            type="button"
                            onClick={() => handleShiftEvent(evt.id, 30)}
                            className="px-2 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500/40 text-amber-300 text-[10px] font-semibold transition cursor-pointer"
                            title="Mover esta cita 30 minutos más tarde"
                          >
                            +30 min
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShiftEvent(evt.id, 60)}
                            className="px-2 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500/40 text-amber-300 text-[10px] font-semibold transition cursor-pointer"
                            title="Mover esta cita 1 hora más tarde"
                          >
                            +1 hora
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditEvent(evt)}
                            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] font-medium transition cursor-pointer ml-auto"
                          >
                            Ajustar hora exacta
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Top row: Time + Type badge + Status */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-mono font-bold text-white bg-white/10 px-2 py-0.5 rounded">
                          {evt.horaInicio} - {evt.horaFin}
                        </span>

                        {isGoogleCalendar ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/40 flex items-center gap-1">
                            <CalendarIcon className="w-3 h-3 text-blue-400" />
                            <span>Google Calendar</span>
                          </span>
                        ) : (
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded flex items-center gap-1 ${
                              evt.tipoEvento === 'GOOGLE_MEET'
                                ? 'bg-blue-500/20 text-blue-300'
                                : evt.tipoEvento === 'VISITA_PROPIEDAD'
                                ? 'bg-amber-500/20 text-amber-300'
                                : evt.tipoEvento === 'REUNION_PRESENCIAL'
                                ? 'bg-purple-500/20 text-purple-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {evt.tipoEvento === 'GOOGLE_MEET' && <Video className="w-3 h-3" />}
                            {evt.tipoEvento === 'VISITA_PROPIEDAD' && <Home className="w-3 h-3" />}
                            {evt.tipoEvento === 'REUNION_PRESENCIAL' && <Coffee className="w-3 h-3" />}
                            {evt.tipoEvento === 'LLAMADA_SEGUIMIENTO' && <Phone className="w-3 h-3" />}
                            <span>
                              {evt.tipoEvento === 'GOOGLE_MEET'
                                ? 'Google Meet'
                                : evt.tipoEvento === 'VISITA_PROPIEDAD'
                                ? 'Visita Inmueble'
                                : evt.tipoEvento === 'REUNION_PRESENCIAL'
                                ? 'Reunión'
                                : 'Llamada'}
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {evt.estado === 'PENDIENTE' ? (
                          <>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-amber-500/15 border-amber-500/30 text-amber-300 font-mono">
                              ⏳ Pendiente Confirmación
                            </span>
                            <button
                              type="button"
                              onClick={() => handleApproveEvent(evt)}
                              className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-emerald-500/20 hover:bg-emerald-500/35 border-emerald-500/50 text-emerald-300 transition cursor-pointer flex items-center gap-1 shadow-sm"
                              title="Aceptar y confirmar agendamiento de cita en agenda"
                            >
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Aprobar Cita</span>
                            </button>
                          </>
                        ) : evt.estado === 'CONFIRMADA' ? (
                          <>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-mono">
                              ✓ Cita Confirmada
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(evt)}
                              className="text-[10px] font-medium px-2 py-0.5 rounded-full border bg-white/5 hover:bg-white/10 border-white/15 text-white/70 hover:text-white transition cursor-pointer"
                              title="Marcar cita como realizada / completada"
                            >
                              Completar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (evt.id.startsWith('client-act-')) {
                                handleToggleActivityForClient(evt);
                              } else {
                                handleToggleStatus(evt);
                              }
                            }}
                            title={isCompleted ? 'Marcar como pendiente' : 'Marcar como completada'}
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition cursor-pointer flex items-center gap-1 ${
                              isCompleted
                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                                : 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{evt.estado}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Title and Client Details */}
                    <div>
                      <h4 className={`text-sm font-semibold text-white ${isCompleted ? 'line-through opacity-70' : ''}`}>
                        {evt.titulo}
                      </h4>
                      {isGoogleCalendar ? (
                        <p className="text-xs text-blue-300/80 mt-1 flex items-center gap-1">
                          <CalendarIcon className="w-3 h-3 text-blue-400" />
                          Actividad enlazada de Google Calendar (personal o laboral)
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-white/70">
                          <span className="font-medium text-white flex items-center gap-1">
                            <Users className="w-3 h-3 text-[#D4AF37]" />
                            {evt.clientNombre}
                          </span>
                          {evt.clientId && (
                            <button
                              type="button"
                              onClick={() => {
                                const targetCli = clients.find((c) => c.id === evt.clientId);
                                if (targetCli && onOpenClientDetails) {
                                  onOpenClientDetails(targetCli);
                                }
                              }}
                              className="text-[10px] text-[#D4AF37] hover:underline cursor-pointer"
                              title="Abrir ficha del cliente"
                            >
                              [Ver Contacto]
                            </button>
                          )}
                          {evt.clientTelefono && (
                            <>
                              <span>•</span>
                              <a
                                href={`tel:${evt.clientTelefono}`}
                                className="text-white/60 hover:text-white transition flex items-center gap-0.5"
                              >
                                <Phone className="w-3 h-3" />
                                {evt.clientTelefono}
                              </a>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Property / Location info */}
                    {(evt.propertyTitle || evt.lugar) && (
                      <div className="bg-[#050505] p-2 rounded-lg border border-white/5 text-[11px] space-y-0.5">
                        {evt.propertyTitle && (
                          <div className="flex items-center gap-1 text-[#D4AF37]">
                            <Building className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {evt.propertyRef ? `[${evt.propertyRef}] ` : ''}
                              {evt.propertyTitle}
                            </span>
                          </div>
                        )}
                        {evt.lugar && (
                          <div className="flex items-center gap-1 text-white/60">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{evt.lugar}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {evt.descripcion && (
                      <p className="text-[11px] text-white/60 italic bg-white/[0.02] p-2 rounded border border-white/5">
                        "{evt.descripcion}"
                      </p>
                    )}

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-white/10">
                      <div className="flex items-center gap-1">
                        {/* Google Meet Direct Launch */}
                        {evt.tipoEvento === 'GOOGLE_MEET' && (
                          <a
                            href={evt.googleMeetUrl || 'https://meet.google.com/new'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 font-bold text-[11px] border border-blue-500/40 transition cursor-pointer flex items-center gap-1"
                          >
                            <Video className="w-3.5 h-3.5 text-blue-400" />
                            <span>Google Meet</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}

                        {/* WhatsApp Reminder Button (for CRM events with client) */}
                        {!isGoogleCalendar && evt.clientTelefono && (
                          <a
                            href={waReminder.waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold text-[11px] border border-emerald-500/40 transition cursor-pointer flex items-center gap-1"
                            title="Enviar recordatorio formal por WhatsApp al cliente"
                          >
                            <Send className="w-3 h-3 text-emerald-400" />
                            <span>Recordatorio</span>
                          </a>
                        )}

                        {/* Add to Google Calendar without permissions */}
                        <a
                          href={gCalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer border border-white/10"
                          title="Abrir o agregar en mi Google Calendar con 1 clic"
                        >
                          <CalendarIcon className="w-3.5 h-3.5" />
                        </a>
                      </div>

                      <div className="flex items-center gap-1">
                        {evt.id.startsWith('client-act-') ? (
                          <span className="text-[10px] text-white/50 italic px-2 py-0.5 bg-white/5 rounded">
                            Recordatorio CRM
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEditEvent(evt)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
                              title="Modificar horario o detalles de cita"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(evt)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                              title="Eliminar cita"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* EVENT CREATE/EDIT MODAL */}
      {showEventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0A0A0A] rounded-2xl max-w-lg w-full h-[94dvh] sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-white/10 text-[#E0E0E0]">
            {/* Modal Header */}
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#050505] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif-luxury text-base font-normal text-white">
                    {editingEvent ? 'Modificar Cita en Agenda' : 'Agendar Nueva Cita / Visita / Meet'}
                  </h3>
                  <p className="text-[10px] text-white/50">
                    Control por día y hora sincronizado con contactos CRM
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  form="form-calendar-event"
                  disabled={saving}
                  className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition cursor-pointer flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{saving ? 'Guardando...' : 'Guardar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <form id="form-calendar-event" onSubmit={handleSubmitEvent} className="flex flex-col flex-1 overflow-hidden text-xs">
              <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 overscroll-contain">
                {/* 1. Tipo de Evento */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37] block mb-1.5">
                    1. Tipo de Actividad *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'VISITA_PROPIEDAD', label: 'Visita a Propiedad', desc: 'En sitio / inmueble', icon: Home },
                      { id: 'GOOGLE_MEET', label: 'Google Meet', desc: 'Videollamada directa', icon: Video },
                      { id: 'REUNION_PRESENCIAL', label: 'Reunión Presencial', desc: 'Oficina / café', icon: Coffee },
                      { id: 'LLAMADA_SEGUIMIENTO', label: 'Llamada de Seguimiento', desc: 'Contacto telefónico', icon: Phone },
                    ].map((t) => {
                      const Icon = t.icon;
                      const isSel = formTipoEvento === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setFormTipoEvento(t.id as any);
                            if (t.id === 'GOOGLE_MEET' && !formGoogleMeetUrl) {
                              setFormGoogleMeetUrl('https://meet.google.com/new');
                            }
                          }}
                          className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                            isSel
                              ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow-sm'
                              : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[11px] text-white flex items-center gap-1">
                              <Icon className="w-3.5 h-3.5 text-[#D4AF37]" />
                              {t.label}
                            </span>
                            {isSel && <Check className="w-3.5 h-3.5 text-[#D4AF37]" />}
                          </div>
                          <span className="text-[9px] text-white/50">{t.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Google Meet Banner if selected */}
                {formTipoEvento === 'GOOGLE_MEET' && (
                  <div className="bg-blue-950/30 border border-blue-500/40 p-3 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-blue-300 font-semibold text-xs">
                      <Video className="w-4 h-4 text-blue-400" />
                      <span>Videollamada Google Meet (Sin restricciones ni permisos de Google)</span>
                    </div>
                    <p className="text-[11px] text-blue-200/80 leading-relaxed">
                      El enlace predeterminado <strong>https://meet.google.com/new</strong> inicia la sala de
                      Google Meet al instante en 1 clic tanto para usted como para el cliente, sin requerir autorizaciones
                      técnicas molestas.
                    </p>
                    <input
                      type="text"
                      value={formGoogleMeetUrl}
                      onChange={(e) => setFormGoogleMeetUrl(e.target.value)}
                      placeholder="https://meet.google.com/new"
                      className="w-full bg-[#050505] border border-blue-500/30 rounded-lg p-2 text-xs text-white font-mono"
                    />
                  </div>
                )}

                {/* 2. Seleccionar Contacto / Lead */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37] block">
                      2. Contacto / Lead del CRM *
                    </label>
                    <span className="text-[10px] text-white/40">
                      Búsqueda en tiempo real o ventana flotante
                    </span>
                  </div>

                  {/* Si ya hay un contacto vinculado del CRM, mostrar tarjeta seleccionada */}
                  {selectedClient ? (
                    <div className="bg-[#121212] border border-[#D4AF37]/40 rounded-xl p-2.5 sm:p-3 flex items-center justify-between gap-3 shadow-md">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[#D4AF37] font-bold text-xs shrink-0 font-mono">
                          {selectedClient.nombre.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-white truncate">{selectedClient.nombre}</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/10 text-white/70 border border-white/10 font-mono">
                              {selectedClient.categoria}
                            </span>
                            {selectedClient.propertyRef && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40 font-mono">
                                Ref: {selectedClient.propertyRef}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-white/50 block truncate font-mono">
                            {selectedClient.telefono} {selectedClient.email ? `• ${selectedClient.email}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowContactPickerModal(true)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-white/5 hover:bg-white/10 text-white border border-white/15 rounded-lg transition cursor-pointer"
                          title="Cambiar contacto mediante ventana emergente"
                        >
                          Cambiar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFormClientId('');
                            setContactSearchQuery('');
                          }}
                          className="p-1.5 text-white/40 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                          title="Desvincular contacto del CRM para escribir manualmente"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Si no hay contacto vinculado, mostrar buscador interactivo con ventana flotante y botón a ventana emergente */
                    <div ref={contactSearchRef} className="relative">
                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-[#D4AF37] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={contactSearchQuery}
                            onChange={(e) => {
                              setContactSearchQuery(e.target.value);
                              setIsContactDropdownOpen(true);
                            }}
                            onFocus={() => setIsContactDropdownOpen(true)}
                            placeholder="Buscar contacto escribiendo nombre, teléfono o ref..."
                            className="w-full bg-[#050505] border border-white/15 rounded-xl pl-9 pr-8 py-2 text-xs text-white outline-none focus:border-[#D4AF37] transition placeholder:text-white/30"
                          />
                          {contactSearchQuery && (
                            <button
                              type="button"
                              onClick={() => {
                                setContactSearchQuery('');
                                setIsContactDropdownOpen(false);
                              }}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowContactPickerModal(true)}
                          className="px-3 py-2 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 border border-[#D4AF37]/30 text-[#D4AF37] rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                          title="Abrir ventana emergente completa de contactos CRM"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Directorio ({clients.length})</span>
                        </button>
                      </div>

                      {/* Ventana flotante desplegable en vivo conforme se va escribiendo el nombre */}
                      {isContactDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-56 overflow-y-auto bg-[#0F0F0F] border border-white/15 rounded-xl shadow-2xl divide-y divide-white/5 animate-in fade-in slide-in-from-top-1 duration-150">
                          {filteredClients.length > 0 ? (
                            filteredClients.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => handleSelectClient(c.id)}
                                className="w-full text-left p-2.5 hover:bg-white/5 transition flex items-center justify-between gap-2 cursor-pointer group"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-semibold text-white group-hover:text-[#D4AF37] transition">
                                      {c.nombre}
                                    </span>
                                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-white/10 text-white/60 font-mono">
                                      {c.categoria}
                                    </span>
                                    {c.propertyRef && (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-mono">
                                        {c.propertyRef}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-white/50 block font-mono truncate">
                                    {c.telefono} {c.email ? `• ${c.email}` : ''}
                                  </span>
                                </div>
                                <span className="text-[10px] text-[#D4AF37] font-semibold opacity-0 group-hover:opacity-100 transition shrink-0">
                                  Seleccionar →
                                </span>
                              </button>
                            ))
                          ) : (
                            <div className="p-3 text-center text-xs text-white/50">
                              No se encontraron contactos con "{contactSearchQuery}".
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Campos editables para nombre y teléfono (por si el asesor llamó a alguien nuevo) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <span className="text-[10px] text-white/50 block mb-0.5">Nombre del Contacto *</span>
                      <input
                        type="text"
                        value={formClientNombre}
                        onChange={(e) => setFormClientNombre(e.target.value)}
                        placeholder="Ej: Lic. Rodrigo Carvajal"
                        required
                        className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-white/50 block mb-0.5">Teléfono Celular / WhatsApp *</span>
                      <input
                        type="text"
                        value={formClientTelefono}
                        onChange={(e) => setFormClientTelefono(e.target.value)}
                        placeholder="+506 8888-0000"
                        required
                        className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Propiedad de Interés (opcional para visitas) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37] block">
                      3. Inmueble enlazado (para Visitas o Negociación)
                    </label>
                    <span className="text-[10px] text-white/40">
                      Búsqueda en tiempo real o catálogo
                    </span>
                  </div>

                  {/* Si ya hay un inmueble seleccionado, mostrar tarjeta con foto y datos */}
                  {selectedProperty ? (
                    <div className="bg-[#121212] border border-[#00FF88]/30 rounded-xl p-2.5 sm:p-3 flex items-center justify-between gap-3 shadow-md">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-12 h-10 rounded-lg overflow-hidden bg-black border border-white/10 shrink-0">
                          {selectedProperty.imageUrl ? (
                            <img
                              src={selectedProperty.imageUrl}
                              alt={selectedProperty.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/30">
                              <Building className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-mono font-bold bg-[#D4AF37]/20 text-[#D4AF37] px-1.5 py-0.2 rounded border border-[#D4AF37]/40">
                              {selectedProperty.ref}
                            </span>
                            <span className="text-xs font-semibold text-white truncate">
                              {selectedProperty.title}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#00FF88] font-bold block truncate">
                            ${selectedProperty.priceUsd?.toLocaleString()} USD •{' '}
                            <span className="text-white/50 font-normal">{selectedProperty.location}</span>
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowPropertyPickerModal(true)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-white/5 hover:bg-white/10 text-white border border-white/15 rounded-lg transition cursor-pointer"
                          title="Cambiar inmueble mediante ventana emergente de catálogo"
                        >
                          Cambiar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFormPropertyId('');
                            setPropertySearchQuery('');
                          }}
                          className="p-1.5 text-white/40 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                          title="Desvincular propiedad (Reunión general)"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Si no hay inmueble seleccionado, buscador en vivo con ventana flotante y botón de catálogo */
                    <div ref={propertySearchRef} className="relative">
                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-[#00FF88] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={propertySearchQuery}
                            onChange={(e) => {
                              setPropertySearchQuery(e.target.value);
                              setIsPropertyDropdownOpen(true);
                            }}
                            onFocus={() => setIsPropertyDropdownOpen(true)}
                            placeholder="Buscar propiedad por ref (ej: BBR-497), zona o título..."
                            className="w-full bg-[#050505] border border-white/15 rounded-xl pl-9 pr-8 py-2 text-xs text-white outline-none focus:border-[#00FF88] transition placeholder:text-white/30"
                          />
                          {propertySearchQuery && (
                            <button
                              type="button"
                              onClick={() => {
                                setPropertySearchQuery('');
                                setIsPropertyDropdownOpen(false);
                              }}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowPropertyPickerModal(true)}
                          className="px-3 py-2 bg-[#00FF88]/10 hover:bg-[#00FF88]/20 border border-[#00FF88]/30 text-[#00FF88] rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                          title="Explorar catálogo interactivo de propiedades en ventana flotante"
                        >
                          <Building className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Catálogo ({propertiesList.length})</span>
                        </button>
                      </div>

                      {/* Ventana flotante desplegable en vivo conforme se va escribiendo la propiedad */}
                      {isPropertyDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-56 overflow-y-auto bg-[#0F0F0F] border border-white/15 rounded-xl shadow-2xl divide-y divide-white/5 animate-in fade-in slide-in-from-top-1 duration-150">
                          {filteredProperties.length > 0 ? (
                            filteredProperties.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => handleSelectProperty(p.id)}
                                className="w-full text-left p-2 hover:bg-white/5 transition flex items-center justify-between gap-2.5 cursor-pointer group"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-9 h-7 rounded overflow-hidden bg-black border border-white/10 shrink-0">
                                    {p.imageUrl ? (
                                      <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-white/30">
                                        <Building className="w-3 h-3" />
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[10px] font-mono font-bold text-[#D4AF37]">
                                        [{p.ref}]
                                      </span>
                                      <span className="text-xs font-semibold text-white group-hover:text-[#00FF88] transition truncate">
                                        {p.title}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-white/50 block truncate">
                                      ${p.priceUsd?.toLocaleString()} USD • {p.location}
                                    </span>
                                  </div>
                                </div>
                                <span className="text-[10px] text-[#00FF88] font-semibold opacity-0 group-hover:opacity-100 transition shrink-0">
                                  Enlazar →
                                </span>
                              </button>
                            ))
                          ) : (
                            <div className="p-3 text-center text-xs text-white/50">
                              No se encontraron propiedades con "{propertySearchQuery}".
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 4. Título & Fecha & Horario */}
                <div className="space-y-2">
                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">Título de la Cita *</span>
                    <input
                      type="text"
                      value={formTitulo}
                      onChange={(e) => setFormTitulo(e.target.value)}
                      placeholder="Ej: Visita con cliente y perito técnico"
                      required
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <span className="text-[10px] text-white/50 block mb-0.5">Fecha *</span>
                      <input
                        type="date"
                        value={formFecha}
                        onChange={(e) => setFormFecha(e.target.value)}
                        required
                        className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-white/50 block mb-0.5">Hora Inicio *</span>
                      <input
                        type="time"
                        value={formHoraInicio}
                        onChange={(e) => setFormHoraInicio(e.target.value)}
                        required
                        className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-white/50 block mb-0.5">Hora Fin *</span>
                      <input
                        type="time"
                        value={formHoraFin}
                        onChange={(e) => setFormHoraFin(e.target.value)}
                        required
                        className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  {/* ALERTA DE TRASLAPE / CHOQUE DENTRO DEL MODAL DE CREACIÓN/EDICIÓN */}
                  {modalConflictAlert?.hasConflict && (
                    <div className="p-3 rounded-xl bg-gradient-to-r from-amber-950/40 via-amber-900/30 to-rose-950/40 border border-amber-500/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 animate-in fade-in duration-200">
                      <div className="flex items-start gap-2 text-xs text-amber-200">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-amber-300">¡Choque de Horario Detectado!</span>
                          <p className="text-[11px] text-amber-100/80 mt-0.5 leading-snug">{modalConflictAlert.reason}</p>
                        </div>
                      </div>
                      {modalConflictAlert.recommendedSlot && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormHoraInicio(modalConflictAlert.recommendedSlot!.horaInicio);
                            setFormHoraFin(modalConflictAlert.recommendedSlot!.horaFin);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-[11px] transition cursor-pointer flex items-center gap-1.5 shrink-0 shadow-md"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Ajustar a {modalConflictAlert.recommendedSlot.horaInicio} - {modalConflictAlert.recommendedSlot.horaFin}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {formTipoEvento !== 'GOOGLE_MEET' && (
                    <div>
                      <span className="text-[10px] text-white/50 block mb-0.5">Lugar o Dirección de Reunión</span>
                      <input
                        type="text"
                        value={formLugar}
                        onChange={(e) => setFormLugar(e.target.value)}
                        placeholder="Ej: Guachipelín, Condominio Cerro Alto, Casa 14"
                        className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  )}

                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">Notas & Agenda de la Conversación</span>
                    <textarea
                      rows={2}
                      value={formDescripcion}
                      onChange={(e) => setFormDescripcion(e.target.value)}
                      placeholder="Detalles sobre lo acordado, documentos a revisar, peritaje o temas de conversación..."
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37] resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Form Inline Error message */}
              {formError && (
                <div className="mx-4 mb-2 p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Sticky footer with Edit, Delete & Save actions */}
              <div className="flex items-center gap-2 p-3.5 sm:p-4 border-t border-white/10 bg-[#0A0A0A] shrink-0 sticky bottom-0 z-30 shadow-[0_-8px_20px_rgba(0,0,0,0.85)]">
                {editingEvent && (
                  <button
                    type="button"
                    onClick={() => setEventToDelete(editingEvent)}
                    className="py-2.5 px-3 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-semibold transition cursor-pointer text-xs flex items-center justify-center gap-1.5 shrink-0"
                    title="Eliminar permanentemente esta cita de la agenda"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white/70 font-medium transition cursor-pointer text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs uppercase tracking-wider transition shadow-[0_0_20px_rgba(212,175,55,0.3)] cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? 'Guardando...' : editingEvent ? 'Actualizar Cita' : 'Agendar Cita'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IN-APP CONFIRM DELETE MODAL (Replaces intrusive window.confirm) */}
      {eventToDelete && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0F1017] border border-rose-500/40 rounded-2xl max-w-md w-full p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Eliminar actividad de la agenda?</h3>
                <p className="text-xs text-rose-300/80">Esta acción removerá la cita del CRM y del feed enlazado.</p>
              </div>
            </div>

            <div className="bg-black/60 p-3.5 rounded-xl border border-white/10 text-xs space-y-2">
              <div className="font-semibold text-white text-sm">{eventToDelete.titulo}</div>
              <div className="text-gray-300 flex items-center gap-3">
                <span>📅 {eventToDelete.fecha}</span>
                <span>⏰ {eventToDelete.horaInicio} - {eventToDelete.horaFin}</span>
              </div>
              {eventToDelete.clientNombre && (
                <div className="text-gray-400">👤 Contacto: {eventToDelete.clientNombre}</div>
              )}
              {eventToDelete.lugar && (
                <div className="text-gray-400">📍 Ubicación: {eventToDelete.lugar}</div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setEventToDelete(null)}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-gray-300 text-xs font-semibold transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteEvent}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition shadow-lg shadow-rose-600/30 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Sí, eliminar cita</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REAL-TIME ONLINE CALENDAR LIVE SUBSCRIPTION MODAL */}
      {showLiveFeedModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0F1017] border border-[#D4AF37]/40 rounded-2xl max-w-lg w-full p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Suscripción en Vivo a Google Calendar</h3>
                  <p className="text-[11px] text-gray-400">Enlace bidireccional en tiempo real</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLiveFeedModal(false)}
                className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              Al suscribirte en tu Google Calendar con este enlace en vivo, cualquier cita, llamada o visita que agregues, modifiques o elimines en el CRM se actualizará en tiempo real en la aplicación de Google Calendar en tu celular, computadora y tablet.
            </p>

            <div className="bg-black/60 p-3 rounded-xl border border-white/10 space-y-2">
              <span className="text-[10px] text-gray-400 uppercase font-semibold block">Dirección de feed en vivo (iCal RFC 5545):</span>
              <div className="flex items-center gap-2 bg-white/5 p-2 rounded-lg border border-white/10 font-mono text-[11px] text-[#D4AF37] break-all">
                <span className="flex-1">{typeof window !== 'undefined' ? `${window.location.origin}/api/calendar/feed.ics` : '/api/calendar/feed.ics'}</span>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/api/calendar/feed.ics`;
                    navigator.clipboard.writeText(url);
                    setFeedCopied(true);
                    setTimeout(() => setFeedCopied(false), 3000);
                  }}
                  className="px-2.5 py-1.5 rounded bg-[#D4AF37] text-black font-bold text-[10px] hover:bg-[#E5C158] transition flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {feedCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{feedCopied ? '¡Copiado!' : 'Copiar Enlace'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>¿Cómo añadir a Google Calendar en 2 pasos?</span>
              </h4>
              <ol className="text-xs text-gray-300 space-y-1.5 list-decimal list-inside bg-white/5 p-3 rounded-xl border border-white/10">
                <li>Haz clic en el botón dorado inferior para abrir Google Calendar directamente.</li>
                <li>Pega la dirección copiada en <strong>"Añadir de la URL"</strong> y presiona <strong>"Añadir calendario"</strong>. ¡Listo! Ambos calendarios quedan enlazados en vivo.</li>
              </ol>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowLiveFeedModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-gray-300 text-xs font-semibold transition cursor-pointer"
              >
                Cerrar
              </button>
              <a
                href={typeof window !== 'undefined' ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(window.location.origin.replace(/^http/, 'webcal') + '/api/calendar/feed.ics')}` : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition shadow-lg shadow-[#D4AF37]/20 flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir Google Calendar para Suscribir</span>
              </a>
            </div>
          </div>
        </div>
      )}
      {/* GOOGLE CALENDAR SYNC MODAL (No complex permissions) */}
      <GoogleCalendarConnectModal
        isOpen={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
        crmEvents={events}
        onEventsUpdated={handleGoogleEventsUpdated}
      />

      {/* WHATSAPP ROUTINE AUTOMATION MODAL (7:00 AM / 9:00 PM & Customizable) */}
      <WhatsAppRoutineModal
        isOpen={showWhatsAppRoutineModal}
        onClose={() => setShowWhatsAppRoutineModal(false)}
        events={events}
        agencySettings={agencySettings}
      />

      {/* WHATSAPP ROUTINE FLOATING ALERT (Auto-check every minute for morning/night triggers) */}
      <WhatsAppRoutineFloatingAlert
        events={events}
        agencySettings={agencySettings}
        onOpenRoutineModal={() => setShowWhatsAppRoutineModal(true)}
      />

      {/* Ventana Emergente Flotante para Selección de Contacto / Lead */}
      {showContactPickerModal && (
        <DirectoryContactPickerModal
          isOpen={showContactPickerModal}
          onClose={() => setShowContactPickerModal(false)}
          clients={clients}
          onSelectContact={(contact) => {
            handleSelectClient(contact.id);
            setShowContactPickerModal(false);
          }}
          title="Buscar y Seleccionar Contacto del CRM"
          subtitle="Filtre por nombre, teléfono, rol o código de propiedad de interés"
        />
      )}

      {/* Ventana Emergente Flotante para Selección de Inmueble del Catálogo */}
      {showPropertyPickerModal && (
        <PropertySelectorModal
          isOpen={showPropertyPickerModal}
          onClose={() => setShowPropertyPickerModal(false)}
          properties={propertiesList}
          selectedPropertyId={formPropertyId}
          clientName={formClientNombre || 'Contacto'}
          onSelectProperty={(prop) => {
            handleSelectProperty(prop.id);
            setShowPropertyPickerModal(false);
          }}
        />
      )}
    </div>
  );
};
