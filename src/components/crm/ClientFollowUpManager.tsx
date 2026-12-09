import React, { useState, useMemo, useEffect } from 'react';
import {
  ClientRecord,
  ClientNote,
  ClientActivity,
  ClientNextStepRecommendation,
  ClientPropertyShareRecord,
  SequencedBrokerLink,
  Property,
  CrmCalendarEvent,
} from '../../types';
import {
  calculateContextualNextSteps,
  evaluateFunnelAutoMove,
  calculateColegajeCommissions,
  recordPropertyShare,
  isPropertyAlreadyShared,
  getMergedClientProperties,
  DEFAULT_EXCHANGE_RATE,
} from '../../services/crmFollowUpService';
import { getLocalClients } from '../../services/clientDirectory';
import { subscribeCalendarEvents } from '../../services/calendarService';
import { checkCandidateSlotConflict } from '../../services/calendarConflictService';
import {
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Pin,
  PinOff,
  Sparkles,
  Phone,
  MessageCircle,
  Building,
  DollarSign,
  AlertCircle,
  AlertTriangle,
  ExternalLink,
  ChevronRight,
  ListTodo,
  FileText,
  Home,
  Handshake,
  ArrowRight,
  CalendarCheck,
  Send,
  Eye,
  Check,
  Zap,
  Tag,
  Share2,
} from 'lucide-react';

interface ClientFollowUpManagerProps {
  client: ClientRecord;
  propertiesList?: Property[];
  onUpdateClient: (clientId: string, updatedFields: Partial<ClientRecord>) => Promise<void>;
  currentAdvisorName?: string;
  onCloseModal?: () => void;
  isModalView?: boolean;
}

export function buildGoogleCalendarUrlForActivity(activity: ClientActivity, client: ClientRecord): string {
  try {
    const today = new Date().toISOString().split('T')[0];
    const dateStr = activity.fechaLimite || today;
    const [year, month, day] = dateStr.split('-').map(Number);
    const [startH, startM] = (activity.horaLimite || '10:00').split(':').map(Number);
    const startDate = new Date(Date.UTC(year, month - 1, day, startH + 6, startM));
    const endDate = new Date(Date.UTC(year, month - 1, day, startH + 7, startM)); // 1 hr default
    const formatISO = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');

    const details = [
      activity.descripcion || '',
      `\nContacto: ${client.nombre} (${client.telefono})`,
      client.email ? `Email: ${client.email}` : '',
      client.propertyRef ? `Propiedad Ref: ${client.propertyRef} - ${client.propertyTitle || ''}` : '',
      `Prioridad: ${activity.prioridad}`,
      `Estado: ${activity.estado}`,
    ].filter(Boolean).join('\n');

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `[BrokerFlow CRM] ${activity.titulo} - ${client.nombre}`,
      dates: `${formatISO(startDate)}/${formatISO(endDate)}`,
      details,
      location: client.propertyLocation || 'San José, Costa Rica',
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  } catch (e) {
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(activity.titulo)}`;
  }
}

export const ClientFollowUpManager: React.FC<ClientFollowUpManagerProps> = ({
  client,
  propertiesList = [],
  onUpdateClient,
  currentAdvisorName = 'Asesor Inmobiliario',
  onCloseModal,
  isModalView = false,
}) => {
  const [subTab, setSubTab] = useState<'actividades' | 'notas' | 'recomendaciones' | 'propiedades'>('actividades');
  const [autoMoveAlert, setAutoMoveAlert] = useState<string | null>(null);

  // --- SUB-ESTADO PARA NUEVA NOTA ---
  const [newNoteText, setNewNoteText] = useState('');
  const [newNoteCategory, setNewNoteCategory] = useState<ClientNote['categoria']>('GENERAL');
  const [newNotePinned, setNewNotePinned] = useState(false);

  // --- SUB-ESTADO PARA NUEVA ACTIVIDAD ---
  const [newActTitle, setNewActTitle] = useState('');
  const [newActType, setNewActType] = useState<ClientActivity['tipo']>('LLAMADA');
  const [newActPriority, setNewActPriority] = useState<ClientActivity['prioridad']>('ALTA');
  const [newActDate, setNewActDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newActTime, setNewActTime] = useState('10:00');
  const [newActReminder, setNewActReminder] = useState<ClientActivity['avisoPrevio']>('1_DIA_ANTES');

  // Citas del calendario (CRM + Google Calendar sincronizado en vivo)
  const [calendarEvents, setCalendarEvents] = useState<CrmCalendarEvent[]>([]);

  useEffect(() => {
    const unsub = subscribeCalendarEvents((evts) => {
      setCalendarEvents(Array.isArray(evts) ? evts : []);
    });
    return () => unsub();
  }, []);

  // Detección automática en vivo de choques con Google Calendar y CRM
  const conflictAlert = useMemo(() => {
    if (!newActDate || !newActTime) return null;
    return checkCandidateSlotConflict(
      calendarEvents,
      newActDate,
      newActTime
    );
  }, [calendarEvents, newActDate, newActTime]);

  // --- SUB-ESTADO PARA COMPARTIR / VINCULAR PROPIEDAD ---
  const [selectedPropIdToShare, setSelectedPropIdToShare] = useState('');
  const [shareRelationType, setShareRelationType] = useState<ClientPropertyShareRecord['tipoRelacion']>('ENVIADA_POR_WHATSAPP');
  const [shareNotes, setShareNotes] = useState('');
  const [shareSeqAdvisorId, setShareSeqAdvisorId] = useState('');
  const [shareSeqClientId, setShareSeqClientId] = useState('');

  // Directorio completo para enlazar asesores o clientes en secuencia
  const directoryContacts = useMemo(() => getLocalClients(), [client]);
  const directoryBrokers = useMemo(
    () =>
      directoryContacts.filter(
        (c) =>
          c.id !== client.id &&
          (c.rolContacto === 'ASESOR_COMISION' || c.categoria === 'ASESOR_INMOBILIARIO' || c.esAsesorExterno)
      ),
    [directoryContacts, client.id]
  );
  const directoryBuyers = useMemo(
    () =>
      directoryContacts.filter(
        (c) =>
          c.id !== client.id &&
          c.rolContacto !== 'ASESOR_COMISION' &&
          c.categoria !== 'ASESOR_INMOBILIARIO'
      ),
    [directoryContacts, client.id]
  );

  // 1. Historial de Notas normalizado (con salvaguarda y migración automática de client.notas)
  const notesList = useMemo<ClientNote[]>(() => {
    let list = Array.isArray(client.notasHistorial) ? [...client.notasHistorial] : [];
    if (list.length === 0 && client.notas && client.notas.trim()) {
      list = [
        {
          id: 'note-initial-legacy',
          fecha: client.fechaRegistro || new Date().toISOString(),
          autor: client.asesorResponsable || currentAdvisorName,
          contenido: client.notas.trim(),
          categoria: 'GENERAL',
          fijada: true,
        },
      ];
    }
    // Ordenar fijadas primero, luego por fecha descendente
    return list.sort((a, b) => {
      if (a.fijada && !b.fijada) return -1;
      if (!a.fijada && b.fijada) return 1;
      return new Date(b.fecha).getTime() - new Date(a.fecha).getTime();
    });
  }, [client.notasHistorial, client.notas, client.fechaRegistro, client.asesorResponsable, currentAdvisorName]);

  // 2. Actividades normalizadas
  const activitiesList = useMemo<ClientActivity[]>(() => {
    const list = Array.isArray(client.actividades) ? [...client.actividades] : [];
    return list.sort((a, b) => {
      if (a.estado === 'PENDIENTE' && b.estado === 'COMPLETADA') return -1;
      if (a.estado === 'COMPLETADA' && b.estado === 'PENDIENTE') return 1;
      const dateA = a.fechaLimite || '9999-99-99';
      const dateB = b.fechaLimite || '9999-99-99';
      return dateA.localeCompare(dateB);
    });
  }, [client.actividades]);

  const pendingActivitiesCount = useMemo(() => {
    return activitiesList.filter((a) => a.estado === 'PENDIENTE').length;
  }, [activitiesList]);

  // 3. Recomendaciones contextuales de la IA
  const smartRecommendations = useMemo(() => {
    return calculateContextualNextSteps(client, propertiesList);
  }, [client, propertiesList]);

  // 4. Propiedades Compartidas / Vinculadas (incluyendo cruce automático de catálogo)
  const sharedPropertiesList = useMemo<ClientPropertyShareRecord[]>(() => {
    return getMergedClientProperties(client, propertiesList);
  }, [client, propertiesList]);

  const isBroker = client.rolContacto === 'ASESOR_COMISION' || client.categoria === 'ASESOR_INMOBILIARIO' || client.esAsesorExterno;

  // --- HANDLERS: CREAR NOTA ---
  const handleAddNote = async (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();
    if (!newNoteText.trim()) return;

    const newNote: ClientNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fecha: new Date().toISOString(),
      autor: currentAdvisorName,
      contenido: newNoteText.trim(),
      categoria: newNoteCategory,
      fijada: newNotePinned,
      propiedadRef: client.propertyRef || undefined,
    };

    const updatedNotes = [newNote, ...notesList];

    // Evaluar avance de embudo automático estilo HubSpot
    const moveResult = evaluateFunnelAutoMove(client, {
      tipo: 'NOTA',
      titulo: newNoteCategory,
      contenido: newNoteText,
    });

    const updatePayload: Partial<ClientRecord> = {
      notasHistorial: updatedNotes,
      notas: newNoteText.trim(), // Reflejo en campo legacy para retrocompatibilidad
      ultimoContacto: new Date().toISOString(),
    };

    if (moveResult.autoMoved) {
      if (moveResult.newSalesStage) updatePayload.salesFunnelStage = moveResult.newSalesStage;
      if (moveResult.newCaptationStage) updatePayload.captationFunnelStage = moveResult.newCaptationStage;
      if (moveResult.newColegajeStage) updatePayload.colegajeFunnelStage = moveResult.newColegajeStage;
      setAutoMoveAlert(moveResult.reason || 'Embudo actualizado automáticamente');
      setTimeout(() => setAutoMoveAlert(null), 6000);
    }

    await onUpdateClient(client.id, updatePayload);
    setNewNoteText('');
    setNewNotePinned(false);
  };

  const handleTogglePinNote = async (noteId: string) => {
    const updated = notesList.map((n) => (n.id === noteId ? { ...n, fijada: !n.fijada } : n));
    await onUpdateClient(client.id, { notasHistorial: updated });
  };

  const handleDeleteNote = async (noteId: string) => {
    const updated = notesList.filter((n) => n.id !== noteId);
    await onUpdateClient(client.id, { notasHistorial: updated });
  };

  // --- HANDLERS: CREAR Y MARCAR ACTIVIDAD ---
  const handleAddActivity = async (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();
    if (!newActTitle.trim()) return;

    const newActivity: ClientActivity = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      titulo: newActTitle.trim(),
      tipo: newActType,
      prioridad: newActPriority,
      estado: 'PENDIENTE',
      fechaLimite: newActDate,
      horaLimite: newActTime,
      creadaEl: new Date().toISOString(),
      creadaPor: currentAdvisorName,
      avisoPrevio: newActReminder,
    };

    newActivity.googleCalendarUrl = buildGoogleCalendarUrlForActivity(newActivity, client);

    const updated = [newActivity, ...activitiesList];

    // Evaluar avance de embudo automático
    const moveResult = evaluateFunnelAutoMove(client, {
      tipo: 'ACTIVIDAD',
      titulo: newActTitle,
    });

    const updatePayload: Partial<ClientRecord> = {
      actividades: updated,
      ultimoContacto: new Date().toISOString(),
    };

    if (moveResult.autoMoved) {
      if (moveResult.newSalesStage) updatePayload.salesFunnelStage = moveResult.newSalesStage;
      if (moveResult.newCaptationStage) updatePayload.captationFunnelStage = moveResult.newCaptationStage;
      if (moveResult.newColegajeStage) updatePayload.colegajeFunnelStage = moveResult.newColegajeStage;
      setAutoMoveAlert(moveResult.reason || 'Embudo actualizado automáticamente');
      setTimeout(() => setAutoMoveAlert(null), 6000);
    }

    await onUpdateClient(client.id, updatePayload);
    setNewActTitle('');
  };

  const handleToggleActivityStatus = async (activityId: string) => {
    const target = activitiesList.find((a) => a.id === activityId);
    if (!target) return;

    const newStatus = target.estado === 'PENDIENTE' ? 'COMPLETADA' : 'PENDIENTE';
    const nowIso = new Date().toISOString();

    const updated = activitiesList.map((a) =>
      a.id === activityId
        ? {
            ...a,
            estado: newStatus,
            fechaCompletada: newStatus === 'COMPLETADA' ? nowIso : undefined,
          }
        : a
    );

    const updatePayload: Partial<ClientRecord> = { actividades: updated };

    if (newStatus === 'COMPLETADA') {
      const moveResult = evaluateFunnelAutoMove(client, {
        tipo: 'ACTIVIDAD',
        titulo: target.titulo,
        contenido: `Actividad completada: ${target.tipo}`,
      });
      if (moveResult.autoMoved) {
        if (moveResult.newSalesStage) updatePayload.salesFunnelStage = moveResult.newSalesStage;
        if (moveResult.newCaptationStage) updatePayload.captationFunnelStage = moveResult.newCaptationStage;
        if (moveResult.newColegajeStage) updatePayload.colegajeFunnelStage = moveResult.newColegajeStage;
        setAutoMoveAlert(moveResult.reason || 'Embudo actualizado automáticamente');
        setTimeout(() => setAutoMoveAlert(null), 6000);
      }
    }

    await onUpdateClient(client.id, updatePayload);
  };

  const handleDeleteActivity = async (activityId: string) => {
    const updated = activitiesList.filter((a) => a.id !== activityId);
    await onUpdateClient(client.id, { actividades: updated });
  };

  // Convertir recomendación en actividad con 1 clic
  const handleAdoptRecommendation = async (rec: ClientNextStepRecommendation) => {
    const targetDate = new Date(Date.now() + rec.diasSugeridosPlazo * 86400000).toISOString().split('T')[0];
    const newActivity: ClientActivity = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      titulo: rec.titulo,
      descripcion: rec.motivoContextual,
      tipo: rec.tipoActividad,
      prioridad: rec.prioridadSugerida,
      estado: 'PENDIENTE',
      fechaLimite: targetDate,
      horaLimite: '10:00',
      creadaEl: new Date().toISOString(),
      creadaPor: currentAdvisorName,
      avisoPrevio: '1_DIA_ANTES',
    };
    newActivity.googleCalendarUrl = buildGoogleCalendarUrlForActivity(newActivity, client);

    const updated = [newActivity, ...activitiesList];
    await onUpdateClient(client.id, { actividades: updated });
    setSubTab('actividades');
  };

  // --- HANDLER: COMPARTIR / VINCULAR PROPIEDAD ---
  const handleShareProperty = async () => {
    if (!selectedPropIdToShare) return;
    const prop = propertiesList.find((p) => p.id === selectedPropIdToShare);
    if (!prop) return;

    const seqAdvisor = directoryBrokers.find((b) => b.id === shareSeqAdvisorId);
    const seqClient = directoryBuyers.find((c) => c.id === shareSeqClientId);

    const extraFields: Partial<ClientPropertyShareRecord> = {};
    if (shareRelationType === 'DESCARTADA' && shareNotes.trim()) {
      extraFields.motivoRechazo = shareNotes.trim();
    }
    if (shareRelationType === 'PROPIEDAD_ADECUADA') {
      extraFields.esPropiedadPrincipal = true;
    }
    if (seqClient) {
      extraFields.clienteEnSecuenciaId = seqClient.id;
      extraFields.clienteEnSecuenciaNombre = seqClient.nombre;
    }
    if (seqAdvisor) {
      extraFields.asesoresEnSecuencia = [
        {
          id: seqAdvisor.id,
          nombre: seqAdvisor.nombre,
          empresa: seqAdvisor.empresaAsesor,
          telefono: seqAdvisor.telefono,
          rolEnNegocio: 'CO_CORREDOR',
          porcentajeComision: seqAdvisor.comisionCompartidaPct || 50,
        },
      ];
    }

    const baseClient: Partial<ClientRecord> = {
      ...client,
      propiedadesCompartidas: sharedPropertiesList,
    };

    const updatedShares = recordPropertyShare(
      baseClient,
      prop,
      shareRelationType,
      currentAdvisorName,
      shareNotes.trim() || undefined,
      undefined,
      extraFields
    );

    const updatePayload: Partial<ClientRecord> = {
      propiedadesCompartidas: updatedShares,
      ultimoContacto: new Date().toISOString(),
      ultimoInmuebleEnviado: prop.title,
    };

    if (shareRelationType === 'PROPIEDAD_ADECUADA' || !client.propertyId) {
      updatePayload.propertyId = prop.id;
      updatePayload.propertyRef = prop.ref;
      updatePayload.propertyTitle = prop.title;
      updatePayload.propertyPrice = prop.priceUsd;
      updatePayload.propertyImage = prop.imageUrl;
      updatePayload.propertyLocation = prop.location;
      if (client.categoria === 'CLIENTE_COMPRADOR') {
        updatePayload.subclasificacionComprador = 'PROPIEDAD_ENCONTRADA';
      }
    }

    await onUpdateClient(client.id, updatePayload);

    setSelectedPropIdToShare('');
    setShareNotes('');
    setShareSeqAdvisorId('');
    setShareSeqClientId('');
  };

  const handleUpdateSharedPropertyItem = async (
    propertyId: string,
    changes: Partial<ClientPropertyShareRecord>
  ) => {
    const updatedList = sharedPropertiesList.map((item) => {
      if (item.propertyId !== propertyId) {
        return changes.esPropiedadPrincipal ? { ...item, esPropiedadPrincipal: false } : item;
      }
      return { ...item, ...changes };
    });

    const updatePayload: Partial<ClientRecord> = {
      propiedadesCompartidas: updatedList,
      ultimoContacto: new Date().toISOString(),
    };

    const targetItem = updatedList.find((i) => i.propertyId === propertyId);
    if (
      targetItem &&
      (changes.tipoRelacion === 'PROPIEDAD_ADECUADA' || changes.esPropiedadPrincipal)
    ) {
      updatePayload.propertyId = targetItem.propertyId;
      updatePayload.propertyRef = targetItem.propertyRef;
      updatePayload.propertyTitle = targetItem.propertyTitle;
      updatePayload.propertyPrice = targetItem.propertyPrice;
      updatePayload.propertyImage = targetItem.propertyImage;
      if (client.categoria === 'CLIENTE_COMPRADOR') {
        updatePayload.subclasificacionComprador = 'PROPIEDAD_ENCONTRADA';
      }
    }

    await onUpdateClient(client.id, updatePayload);
  };

  const handleRemoveSharedPropertyItem = async (propertyId: string) => {
    const updatedList = sharedPropertiesList.filter((item) => item.propertyId !== propertyId);
    const updatePayload: Partial<ClientRecord> = {
      propiedadesCompartidas: updatedList,
    };
    if (client.propertyId === propertyId) {
      const nextActive = updatedList.find((i) => i.tipoRelacion !== 'DESCARTADA') || updatedList[0];
      updatePayload.propertyId = nextActive?.propertyId || '';
      updatePayload.propertyRef = nextActive?.propertyRef || '';
      updatePayload.propertyTitle = nextActive?.propertyTitle || '';
      updatePayload.propertyImage = nextActive?.propertyImage || '';
    }
    await onUpdateClient(client.id, updatePayload);
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] text-white rounded-xl border border-white/10 overflow-hidden">
      {/* Banner de alerta cuando la IA de HubSpot mueve el embudo automáticamente */}
      {autoMoveAlert && (
        <div className="bg-gradient-to-r from-amber-500/20 via-[#D4AF37]/20 to-emerald-500/20 border-b border-[#D4AF37]/40 px-4 py-2.5 flex items-center justify-between animate-fadeIn text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D4AF37] animate-pulse" />
            <span className="font-semibold text-[#D4AF37]">Automatización de Embudo (HubSpot AI):</span>
            <span className="text-white/90">{autoMoveAlert}</span>
          </div>
          <button
            onClick={() => setAutoMoveAlert(null)}
            className="text-white/50 hover:text-white px-2 py-0.5 rounded text-[10px]"
          >
            Entendido
          </button>
        </div>
      )}

      {/* Header del Componente */}
      <div className="p-3.5 sm:p-4 border-b border-white/10 bg-[#0e0e0e] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] font-bold">
            📋
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-white">{client.nombre}</h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/70 font-mono">
                {client.rolContacto || client.categoria}
              </span>
              {isBroker && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 font-bold">
                  🤝 {client.colegajeDirection === 'CORREDOR_LE_SOLICITAMOS' ? 'Le Solicitamos' : 'Nos Solicita'} ({client.colegajeComisionPct || 50}%)
                </span>
              )}
            </div>
            <p className="text-[11px] text-white/50">
              {client.telefono} {client.email ? `• ${client.email}` : ''} • Asesor: {client.asesorResponsable || currentAdvisorName}
            </p>
          </div>
        </div>

        {/* Pestañas de navegación interna */}
        <div className="flex items-center gap-1 bg-[#141414] p-1 rounded-xl border border-white/10 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('actividades')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
              subTab === 'actividades' ? 'bg-[#D4AF37] text-black shadow-md' : 'text-white/60 hover:text-white'
            }`}
          >
            <ListTodo className="w-3.5 h-3.5" />
            <span>Actividades ({pendingActivitiesCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('notas')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
              subTab === 'notas' ? 'bg-[#D4AF37] text-black shadow-md' : 'text-white/60 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Notas ({notesList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('recomendaciones')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
              subTab === 'recomendaciones' ? 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-md' : 'text-white/60 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Próximos Pasos IA ({smartRecommendations.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('propiedades')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
              subTab === 'propiedades' ? 'bg-emerald-500 text-black shadow-md' : 'text-white/60 hover:text-white'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Propiedades ({sharedPropertiesList.length})</span>
          </button>
        </div>
      </div>

      {/* Contenido según la pestaña seleccionada */}
      <div className="p-4 overflow-y-auto flex-1 space-y-4">
        {/* ========================================================================= */}
        {/* TAB 1: ACTIVIDADES & AGENDA GOOGLE CALENDAR                               */}
        {/* ========================================================================= */}
        {subTab === 'actividades' && (
          <div className="space-y-4">
            {/* Formulario rápido para nueva actividad (Div autónomo, cero submit colateral) */}
            <div className="p-3 bg-[#121212] border border-white/10 rounded-xl space-y-2.5">
              <span className="text-[11px] font-bold text-[#D4AF37] flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Agendar Nueva Actividad o Pendiente
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="Título de la tarea (ej: Llamada de seguimiento, Coordinar visita, Pedir estados de cuenta...)"
                  value={newActTitle}
                  onChange={(e) => setNewActTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      handleAddActivity(e);
                    }
                  }}
                  className="sm:col-span-5 bg-[#080808] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-white/30 focus:border-[#D4AF37] outline-none"
                />

                <select
                  value={newActType}
                  onChange={(e) => setNewActType(e.target.value as any)}
                  className="sm:col-span-2 bg-[#080808] border border-white/10 rounded-lg px-2 py-2 text-xs text-white outline-none"
                >
                  <option value="LLAMADA">📞 Llamada</option>
                  <option value="COORDINAR_VISITA">📅 Visita</option>
                  <option value="ENVIAR_OPCIONES">🏠 Enviar Opciones</option>
                  <option value="SOLICITAR_DOCUMENTOS">📑 Pedir Documentos</option>
                  <option value="SEGUIMIENTO_BANCARIO">🏦 Mesa Bancaria</option>
                  <option value="REVISION_CONTRATO">📝 Contrato</option>
                  <option value="COLEGAJE_SEGUIMIENTO">🤝 Colegaje</option>
                  <option value="OTRA">📌 Otra</option>
                </select>

                <input
                  type="date"
                  value={newActDate}
                  onChange={(e) => setNewActDate(e.target.value)}
                  className="sm:col-span-2 bg-[#080808] border border-white/10 rounded-lg px-2 py-2 text-xs text-white outline-none"
                />

                <input
                  type="time"
                  value={newActTime}
                  onChange={(e) => setNewActTime(e.target.value)}
                  className="sm:col-span-1 bg-[#080808] border border-white/10 rounded-lg px-2 py-2 text-xs text-white outline-none"
                />

                <select
                  value={newActPriority}
                  onChange={(e) => setNewActPriority(e.target.value as any)}
                  className="sm:col-span-2 bg-[#080808] border border-white/10 rounded-lg px-2 py-2 text-xs text-white outline-none font-bold"
                >
                  <option value="ALTA">🔴 Alta</option>
                  <option value="MEDIA">🟡 Media</option>
                  <option value="BAJA">🟢 Baja</option>
                </select>
              </div>

              {/* ALERTA DE TRASLAPE / CHOQUE CON GOOGLE CALENDAR O CITAS CRM */}
              {conflictAlert?.hasConflict && (
                <div className="p-3 rounded-xl bg-gradient-to-r from-amber-950/40 via-amber-900/30 to-rose-950/40 border border-amber-500/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 animate-in fade-in duration-200">
                  <div className="flex items-start gap-2 text-xs text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-300">¡Choque de Horario Detectado en tu Calendario!</span>
                      <p className="text-[11px] text-amber-100/80 mt-0.5 leading-snug">{conflictAlert.reason}</p>
                    </div>
                  </div>
                  {conflictAlert.recommendedSlot && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewActTime(conflictAlert.recommendedSlot!.horaInicio);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-[11px] transition cursor-pointer flex items-center gap-1.5 shrink-0 shadow-md"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Agendar a las {conflictAlert.recommendedSlot.horaInicio}</span>
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-1 text-[11px]">
                <div className="flex items-center gap-2 text-white/60">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Aviso automático:</span>
                  <select
                    value={newActReminder}
                    onChange={(e) => setNewActReminder(e.target.value as any)}
                    className="bg-[#080808] border border-white/10 rounded px-1.5 py-0.5 text-[10px] text-white"
                  >
                    <option value="1_DIA_ANTES">⚠️ 1 Día Antes (24h de anticipación)</option>
                    <option value="MISMO_DIA">📅 El Mismo Día</option>
                    <option value="AMBOS">🔔 Ambos (24h y Mismo Día)</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleAddActivity}
                  disabled={!newActTitle.trim()}
                  className="bg-[#D4AF37] hover:bg-[#c29d2b] disabled:opacity-40 text-black px-4 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Guardar Actividad</span>
                </button>
              </div>
            </div>

            {/* Lista de actividades */}
            <div className="space-y-2">
              {activitiesList.length === 0 ? (
                <div className="text-center py-8 border border-dashed border-white/10 rounded-xl text-white/40 text-xs">
                  No hay actividades pendientes para {client.nombre}. Agrega una arriba o selecciona de los <strong>Próximos Pasos IA</strong>.
                </div>
              ) : (
                activitiesList.map((act) => {
                  const isDone = act.estado === 'COMPLETADA';
                  const isToday = act.fechaLimite === new Date().toISOString().split('T')[0];
                  const isTomorrow =
                    act.fechaLimite === new Date(Date.now() + 86400000).toISOString().split('T')[0];
                  const isOverdue =
                    !isDone && act.fechaLimite && act.fechaLimite < new Date().toISOString().split('T')[0];

                  return (
                    <div
                      key={act.id}
                      className={`p-3 rounded-xl border transition flex items-start justify-between gap-3 ${
                        isDone
                          ? 'bg-[#0a0a0a] border-white/5 opacity-60'
                          : isOverdue
                          ? 'bg-rose-500/10 border-rose-500/30'
                          : isToday
                          ? 'bg-amber-500/10 border-amber-500/30'
                          : 'bg-[#121212] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleToggleActivityStatus(act.id)}
                          className="mt-0.5 text-white/50 hover:text-[#00FF88] transition"
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-[#00FF88]" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-xs font-semibold ${
                                isDone ? 'line-through text-white/40' : 'text-white'
                              }`}
                            >
                              {act.titulo}
                            </span>

                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/10 text-white/60 font-mono">
                              {act.tipo}
                            </span>

                            <span
                              className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                                act.prioridad === 'ALTA'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  : act.prioridad === 'MEDIA'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              }`}
                            >
                              {act.prioridad}
                            </span>

                            {isOverdue && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-600 text-white font-bold animate-pulse">
                                🔴 VENCIDA
                              </span>
                            )}
                            {isToday && !isDone && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500 text-black font-bold">
                                📅 HOY
                              </span>
                            )}
                            {isTomorrow && !isDone && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/30 text-indigo-300 border border-indigo-500/40 font-bold">
                                ⚠️ MAÑANA (Aviso 24h)
                              </span>
                            )}
                          </div>

                          {act.descripcion && (
                            <p className="text-[11px] text-white/60 mt-1 line-clamp-2">{act.descripcion}</p>
                          )}

                          <div className="flex items-center gap-3 mt-1.5 text-[10px] text-white/40">
                            {act.fechaLimite && (
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {act.fechaLimite} {act.horaLimite ? `a las ${act.horaLimite}` : ''}
                              </span>
                            )}
                            {act.creadaPor && <span>Por: {act.creadaPor}</span>}
                            {isDone && act.fechaCompletada && (
                              <span className="text-emerald-400">✓ Completada: {act.fechaCompletada.slice(0, 10)}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {act.googleCalendarUrl && !isDone && (
                          <a
                            href={act.googleCalendarUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Agendar directamente en Google Calendar"
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#D4AF37] border border-[#D4AF37]/30 text-[10px] flex items-center gap-1 transition"
                          >
                            <CalendarCheck className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Google Cal</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteActivity(act.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-500/20 text-white/40 hover:text-rose-400 transition"
                          title="Eliminar tarea"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: SISTEMA DE NOTAS HISTÓRICAS                                        */}
        {/* ========================================================================= */}
        {subTab === 'notas' && (
          <div className="space-y-4">
            {/* Formulario para agregar nueva nota (Div autónomo, cero submit colateral) */}
            <div className="p-3 bg-[#121212] border border-white/10 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#D4AF37] flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> Nueva Nota en la Bitácora del Cliente
                </span>

                <div className="flex items-center gap-2">
                  <select
                    value={newNoteCategory}
                    onChange={(e) => setNewNoteCategory(e.target.value as any)}
                    className="bg-[#080808] border border-white/10 rounded px-2 py-1 text-[11px] text-white"
                  >
                    <option value="GENERAL">General</option>
                    <option value="LLAMADA">📞 Llamada Telefónica</option>
                    <option value="WHATSAPP">📱 WhatsApp</option>
                    <option value="VISITA">🏠 Visita a Inmueble</option>
                    <option value="ACUERDO">🤝 Acuerdo / Oferta</option>
                    <option value="DOCUMENTACION">📑 Documentación</option>
                    <option value="URGENTE">🚨 Urgente</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setNewNotePinned(!newNotePinned)}
                    className={`p-1.5 rounded text-xs transition flex items-center gap-1 ${
                      newNotePinned ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'text-white/40 hover:text-white'
                    }`}
                    title={newNotePinned ? 'Nota fijada al inicio' : 'Fijar nota al inicio'}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span className="text-[10px] hidden sm:inline">Fijar</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={2}
                placeholder="Escribe aquí las observaciones, acuerdos de precio, feedback del cliente, bancos consultados... (Ctrl+Enter para guardar)"
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    e.stopPropagation();
                    handleAddNote(e);
                  }
                }}
                className="w-full bg-[#080808] border border-white/10 rounded-lg p-2.5 text-xs text-white placeholder-white/30 focus:border-[#D4AF37] outline-none resize-none"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddNote}
                  disabled={!newNoteText.trim()}
                  className="bg-[#D4AF37] hover:bg-[#c29d2b] disabled:opacity-40 text-black px-4 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir a la Bitácora</span>
                </button>
              </div>
            </div>

            {/* Listado cronológico de notas */}
            <div className="space-y-2.5">
              {notesList.length === 0 ? (
                <div className="text-center py-8 border border-dashed border-white/10 rounded-xl text-white/40 text-xs">
                  No hay notas registradas aún para este cliente. Escribe la primera nota arriba.
                </div>
              ) : (
                notesList.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-xl border transition space-y-1.5 ${
                      n.fijada
                        ? 'bg-amber-500/[0.07] border-amber-500/30'
                        : 'bg-[#121212] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-2">
                        {n.fijada && (
                          <span className="flex items-center gap-0.5 text-amber-400 font-bold">
                            <Pin className="w-3 h-3" /> Fijada
                          </span>
                        )}
                        <span className="px-1.5 py-0.2 rounded bg-white/10 text-white/70 font-mono font-bold">
                          {n.categoria}
                        </span>
                        <span className="text-white/40 font-semibold">{n.autor}</span>
                        {n.propiedadRef && (
                          <span className="text-[#D4AF37] border border-[#D4AF37]/30 px-1 rounded">
                            Ref: {n.propiedadRef}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-white/40">
                        <span>{new Date(n.fecha).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                        <button
                          type="button"
                          onClick={() => handleTogglePinNote(n.id)}
                          className="hover:text-amber-400 transition"
                          title="Fijar / Desfijar"
                        >
                          {n.fijada ? <PinOff className="w-3.5 h-3.5 text-amber-400" /> : <Pin className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(n.id)}
                          className="hover:text-rose-400 transition"
                          title="Eliminar nota"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-white/90 whitespace-pre-wrap leading-relaxed">{n.contenido}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: RECOMENDACIONES DE PRÓXIMOS PASOS (IA / CONTEXTUAL)                 */}
        {/* ========================================================================= */}
        {subTab === 'recomendaciones' && (
          <div className="space-y-3">
            <div className="p-3 bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-[#D4AF37]/10 border border-purple-500/20 rounded-xl text-xs space-y-1">
              <div className="flex items-center gap-2 text-purple-300 font-bold">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Recomendaciones Inteligentes según el Caso</span>
              </div>
              <p className="text-white/70 text-[11px]">
                Basado en el rol del contacto (<strong>{client.rolContacto || client.categoria}</strong>), etapa del embudo y estado de documentos, la IA de BrokerFlow sugiere estos próximos pasos para acelerar el cierre.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {smartRecommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 bg-[#121212] border border-white/10 hover:border-purple-500/40 rounded-xl transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">{rec.titulo}</span>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                          rec.prioridadSugerida === 'ALTA'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {rec.prioridadSugerida}
                      </span>
                      <span className="text-[10px] text-white/40">Plazo sugerido: {rec.diasSugeridosPlazo} día(s)</span>
                    </div>
                    <p className="text-[11px] text-white/60 leading-snug">{rec.motivoContextual}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdoptRecommendation(rec)}
                    className="shrink-0 bg-[#D4AF37] hover:bg-[#c29d2b] text-black font-bold text-xs px-3.5 py-1.5 rounded-lg flex items-center justify-center gap-1.5 shadow transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar a mis pendientes</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: PROPIEDADES VINCULADAS / COLEGAJE & COMISIONES                      */}
        {/* ========================================================================= */}
        {subTab === 'propiedades' && (
          <div className="space-y-4">
            {/* Panel de Comisiones Destacado si es Corredor Colega */}
            {isBroker && (
              <div className="p-3.5 bg-gradient-to-r from-emerald-500/10 via-[#00FF88]/10 to-transparent border border-[#00FF88]/30 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#00FF88] font-bold text-xs">
                    <Handshake className="w-4 h-4" />
                    <span>Expediente de Colegaje & Comisiones Compartidas</span>
                  </div>
                  <span className="text-[10px] bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30 px-2 py-0.5 rounded font-bold font-mono">
                    Acuerdo: {client.colegajeComisionPct || 50}% Colega / {100 - (client.colegajeComisionPct || 50)}% Agencia
                  </span>
                </div>
                <p className="text-[11px] text-white/70">
                  {client.colegajeDirection === 'CORREDOR_LE_SOLICITAMOS'
                    ? 'Nosotros le solicitamos propiedades a este colega para nuestros clientes compradores o inquilinos.'
                    : 'Este colega nos solicita propiedades de nuestro inventario para sus clientes.'}
                </p>
              </div>
            )}

            {/* Formulario para vincular o registrar envío de una propiedad */}
            <div className="p-3 bg-[#121212] border border-white/10 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-[11px] font-bold text-[#D4AF37] flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5" /> Vincular Propiedad al Historial de {isBroker ? 'Colegaje / Secuencia' : 'Evaluación del Cliente'}
                </span>
                <div className="flex items-center gap-1.5 text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-white/10 text-white/80">
                    Total: {sharedPropertiesList.length}
                  </span>
                  {!isBroker ? (
                    <>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        ⭐ Elegidas/Oferta: {sharedPropertiesList.filter((i) => i.tipoRelacion === 'PROPIEDAD_ADECUADA' || i.tipoRelacion === 'EN_OFERTA' || i.tipoRelacion === 'CIERRE_GANADO').length}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">
                        ❌ Rechazadas: {sharedPropertiesList.filter((i) => i.tipoRelacion === 'DESCARTADA').length}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                        📥 Nos Compartió: {sharedPropertiesList.filter((i) => i.tipoRelacion === 'COLEGA_NOS_COMPARTIO').length}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300">
                        🔗 En Secuencia: {sharedPropertiesList.filter((i) => i.tipoRelacion === 'NEGOCIO_EN_SECUENCIA' || (i.asesoresEnSecuencia && i.asesoresEnSecuencia.length > 0)).length}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={selectedPropIdToShare}
                  onChange={(e) => setSelectedPropIdToShare(e.target.value)}
                  className="sm:col-span-5 bg-[#080808] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white outline-none"
                >
                  <option value="">-- Seleccionar propiedad del catálogo --</option>
                  {propertiesList.map((p) => {
                    const already = sharedPropertiesList.some((s) => s.propertyId === p.id);
                    return (
                      <option key={p.id} value={p.id}>
                        {already ? '✓ [Ya vinculada] ' : ''}
                        {p.ref} - {p.title} (${p.priceUsd?.toLocaleString() || 0} USD)
                      </option>
                    );
                  })}
                </select>

                <select
                  value={shareRelationType}
                  onChange={(e) => setShareRelationType(e.target.value as any)}
                  className="sm:col-span-4 bg-[#080808] border border-white/10 rounded-lg px-2 py-2 text-xs text-white outline-none"
                >
                  {isBroker ? (
                    <>
                      <option value="COLEGA_NOS_COMPARTIO">📥 Nos compartió esta propiedad (Captación suya)</option>
                      <option value="COLEGAJE_COMISION_COMPARTIDA">📤 Le compartimos propiedad (Trae cliente)</option>
                      <option value="NEGOCIO_EN_SECUENCIA">🔗 Negocio en Secuencia (Varios asesores)</option>
                      <option value="VISITADA">📅 Visita Conjunta Realizada</option>
                      <option value="EN_OFERTA">💰 Oferta Presentada en Colegaje</option>
                      <option value="CIERRE_GANADO">🏆 Cierre Ganado en Colegaje</option>
                      <option value="DESCARTADA">❌ Descartada / Rechazada</option>
                    </>
                  ) : (
                    <>
                      <option value="ENVIADA_POR_WHATSAPP">📱 Enviada / En Evaluación</option>
                      <option value="VISITADA">📅 Visitada por el Cliente</option>
                      <option value="PROPIEDAD_ADECUADA">⭐ Propiedad Adecuada / Elegida</option>
                      <option value="EN_OFERTA">💰 Oferta Presentada</option>
                      <option value="CIERRE_GANADO">🏆 Cierre Ganado (Comprada/Alquilada)</option>
                      <option value="DESCARTADA">❌ Rechazada / Descartada por el Cliente</option>
                      <option value="PROPIETARIO_INVENTARIO">🏛️ Dueño / Captación</option>
                    </>
                  )}
                </select>

                <input
                  type="text"
                  placeholder={shareRelationType === 'DESCARTADA' ? 'Motivo de rechazo (ej: precio, ubicación)...' : 'Notas u observaciones...'}
                  value={shareNotes}
                  onChange={(e) => setShareNotes(e.target.value)}
                  className="sm:col-span-3 bg-[#080808] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white placeholder-white/30 outline-none"
                />
              </div>

              {/* Opciones de secuencia: Asociar otro Asesor o Cliente al negocio de esta propiedad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="text-[10px] text-white/50 block mb-0.5">
                    🤝 Asociar Asesor / Tercerizado en Secuencia (Opcional):
                  </label>
                  <select
                    value={shareSeqAdvisorId}
                    onChange={(e) => setShareSeqAdvisorId(e.target.value)}
                    className="w-full bg-[#080808] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white outline-none"
                  >
                    <option value="">-- Sin otro asesor adicional en secuencia --</option>
                    {directoryBrokers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nombre} {b.empresaAsesor ? `(${b.empresaAsesor})` : ''} - {b.comisionCompartidaPct || 50}%
                      </option>
                    ))}
                  </select>
                </div>

                {isBroker && (
                  <div>
                    <label className="text-[10px] text-white/50 block mb-0.5">
                      👤 Cliente Interesado en este Negocio en Secuencia (Opcional):
                    </label>
                    <select
                      value={shareSeqClientId}
                      onChange={(e) => setShareSeqClientId(e.target.value)}
                      className="w-full bg-[#080808] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white outline-none"
                    >
                      <option value="">-- Seleccionar cliente del directorio --</option>
                      {directoryBuyers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre} ({c.telefono})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!selectedPropIdToShare}
                  onClick={handleShareProperty}
                  className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black px-4 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Vincular Propiedad al Expediente</span>
                </button>
              </div>
            </div>

            {/* Listado de propiedades compartidas / vinculadas */}
            <div className="space-y-2.5">
              {sharedPropertiesList.length === 0 ? (
                <div className="text-center py-8 border border-dashed border-white/10 rounded-xl text-white/40 text-xs">
                  No hay propiedades registradas o compartidas con este contacto aún. Selecciona una arriba para vincularla.
                </div>
              ) : (
                sharedPropertiesList.map((item) => {
                  const comm =
                    isBroker ||
                    item.tipoRelacion === 'COLEGAJE_COMISION_COMPARTIDA' ||
                    item.tipoRelacion === 'COLEGA_NOS_COMPARTIO' ||
                    item.tipoRelacion === 'NEGOCIO_EN_SECUENCIA'
                      ? calculateColegajeCommissions(
                          item.propertyPrice,
                          item.propertyOperation,
                          client.colegajeComisionTotalPct || 5,
                          item.porcentajeComisionPactado || client.colegajeComisionPct || 50
                        )
                      : null;

                  const isRejected = item.tipoRelacion === 'DESCARTADA';
                  const isChosen =
                    item.tipoRelacion === 'PROPIEDAD_ADECUADA' ||
                    item.tipoRelacion === 'CIERRE_GANADO' ||
                    item.esPropiedadPrincipal;

                  return (
                    <div
                      key={item.propertyId}
                      className={`p-3 rounded-xl border space-y-2.5 transition ${
                        isRejected
                          ? 'bg-rose-950/15 border-rose-500/30'
                          : isChosen
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : 'bg-[#121212] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          {item.propertyImage ? (
                            <img
                              src={item.propertyImage}
                              alt={item.propertyTitle}
                              className={`w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0 ${
                                isRejected ? 'grayscale opacity-60' : ''
                              }`}
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/30 shrink-0">
                              🏠
                            </div>
                          )}

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-xs font-bold ${
                                  isRejected ? 'line-through text-white/50' : 'text-white'
                                }`}
                              >
                                {item.propertyTitle}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#D4AF37]/20 text-[#D4AF37] font-mono font-bold">
                                Ref: {item.propertyRef}
                              </span>
                              {isChosen && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                                  ⭐ Propiedad Elegida / Principal
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] text-white/50">
                              Valor: <strong>${item.propertyPrice?.toLocaleString() || 0} USD</strong> ({item.propertyOperation}) • Registrada: {new Date(item.compartidaEl).toLocaleDateString('es-CR')}
                            </p>
                          </div>
                        </div>

                        {/* Selector interactivo de Estado + Eliminar */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <select
                            value={item.tipoRelacion}
                            onChange={(e) =>
                              handleUpdateSharedPropertyItem(item.propertyId, {
                                tipoRelacion: e.target.value as any,
                                esPropiedadPrincipal: e.target.value === 'PROPIEDAD_ADECUADA' ? true : item.esPropiedadPrincipal,
                              })
                            }
                            className={`text-[10px] px-2.5 py-1 rounded-lg font-bold border outline-none cursor-pointer ${
                              item.tipoRelacion === 'VISITADA'
                                ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                                : item.tipoRelacion === 'PROPIEDAD_ADECUADA' || item.tipoRelacion === 'CIERRE_GANADO'
                                ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50'
                                : item.tipoRelacion === 'EN_OFERTA'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : item.tipoRelacion === 'COLEGA_NOS_COMPARTIO'
                                ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                                : item.tipoRelacion === 'NEGOCIO_EN_SECUENCIA'
                                ? 'bg-indigo-500/25 text-indigo-300 border-indigo-500/40'
                                : item.tipoRelacion === 'COLEGAJE_COMISION_COMPARTIDA'
                                ? 'bg-[#00FF88]/20 text-[#00FF88] border-[#00FF88]/40'
                                : item.tipoRelacion === 'DESCARTADA'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : 'bg-white/10 text-white border-white/20'
                            }`}
                          >
                            <option value="ENVIADA_POR_WHATSAPP" className="bg-[#111] text-white">📱 En Evaluación / Enviada</option>
                            <option value="VISITADA" className="bg-[#111] text-white">📅 Propiedad Visitada</option>
                            <option value="PROPIEDAD_ADECUADA" className="bg-[#111] text-emerald-300">⭐ Propiedad Adecuada / Elegida</option>
                            <option value="EN_OFERTA" className="bg-[#111] text-amber-300">💰 En Oferta / Negociación</option>
                            <option value="CIERRE_GANADO" className="bg-[#111] text-emerald-400">🏆 Cierre Ganado</option>
                            <option value="DESCARTADA" className="bg-[#111] text-rose-300">❌ Rechazada / Descartada</option>
                            <option value="COLEGA_NOS_COMPARTIO" className="bg-[#111] text-blue-300">📥 Nos Compartió (Asesor)</option>
                            <option value="COLEGAJE_COMISION_COMPARTIDA" className="bg-[#111] text-cyan-300">📤 Le Compartimos (Colegaje)</option>
                            <option value="NEGOCIO_EN_SECUENCIA" className="bg-[#111] text-indigo-300">🔗 Negocio en Secuencia</option>
                            <option value="PROPIETARIO_INVENTARIO" className="bg-[#111] text-white">🏛️ Dueño / Captación</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => handleRemoveSharedPropertyItem(item.propertyId)}
                            title="Desvincular propiedad de este expediente"
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/40 hover:text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Campo de Motivo de Rechazo o Notas de Evaluación */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[#080808] p-2 rounded-lg border border-white/5">
                        <span className={`text-[10px] font-bold shrink-0 ${isRejected ? 'text-rose-400' : 'text-white/50'}`}>
                          {isRejected ? '🚫 Motivo de Rechazo:' : '💬 Observación / Estado:'}
                        </span>
                        <input
                          type="text"
                          value={isRejected ? (item.motivoRechazo ?? item.notasEnvio ?? '') : (item.notasEnvio ?? '')}
                          onChange={(e) =>
                            handleUpdateSharedPropertyItem(
                              item.propertyId,
                              isRejected
                                ? { motivoRechazo: e.target.value, notasEnvio: e.target.value }
                                : { notasEnvio: e.target.value }
                            )
                          }
                          placeholder={
                            isRejected
                              ? 'Escribe por qué el cliente rechazó esta propiedad (ej: Muy pequeña, precio alto, ubicación)...'
                              : 'Notas sobre visita, feedback del cliente o acuerdo con el asesor...'
                          }
                          className="flex-1 bg-transparent text-xs text-white placeholder-white/30 outline-none border-b border-transparent focus:border-[#D4AF37]"
                        />
                      </div>

                      {/* Secuencia de Asesores y Cliente vinculado a este inmueble */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-white/40 font-semibold">🔗 Secuencia de Asesores / Clientes:</span>
                          {item.clienteEnSecuenciaNombre && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                              👤 Cliente: {item.clienteEnSecuenciaNombre}
                            </span>
                          )}
                          {(item.asesoresEnSecuencia || []).map((seqBrk) => (
                            <span
                              key={seqBrk.id}
                              className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 border border-blue-500/30 font-semibold flex items-center gap-1"
                            >
                              <span>
                                🤝 {seqBrk.nombre} {seqBrk.empresa ? `(${seqBrk.empresa})` : ''}
                                {seqBrk.porcentajeComision ? ` · ${seqBrk.porcentajeComision}%` : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateSharedPropertyItem(item.propertyId, {
                                    asesoresEnSecuencia: (item.asesoresEnSecuencia || []).filter((b) => b.id !== seqBrk.id),
                                  })
                                }
                                className="text-blue-300/60 hover:text-rose-400 ml-0.5 cursor-pointer"
                                title="Quitar asesor de la secuencia"
                              >
                                ✕
                              </button>
                            </span>
                          ))}
                        </div>

                        {/* Selector rápido para anexar otro asesor en secuencia a esta propiedad */}
                        {directoryBrokers.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              const brk = directoryBrokers.find((b) => b.id === e.target.value);
                              if (!brk) return;
                              const currentSeq = item.asesoresEnSecuencia || [];
                              if (currentSeq.some((s) => s.id === brk.id)) return;
                              handleUpdateSharedPropertyItem(item.propertyId, {
                                asesoresEnSecuencia: [
                                  ...currentSeq,
                                  {
                                    id: brk.id,
                                    nombre: brk.nombre,
                                    empresa: brk.empresaAsesor,
                                    telefono: brk.telefono,
                                    rolEnNegocio: 'CO_CORREDOR',
                                    porcentajeComision: brk.comisionCompartidaPct || 50,
                                  },
                                ],
                              });
                            }}
                            className="bg-[#080808] border border-blue-500/30 text-blue-300 rounded px-2 py-0.5 text-[10px] outline-none cursor-pointer"
                          >
                            <option value="">+ Añadir Asesor en Secuencia...</option>
                            {directoryBrokers.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.nombre} {b.empresaAsesor ? `(${b.empresaAsesor})` : ''}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* Desglose Financiero Destacado de Comisiones para Colegaje */}
                      {comm && (
                        <div className="p-2.5 bg-[#080808] border border-[#00FF88]/20 rounded-lg grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs">
                          <div className="p-1.5 rounded bg-white/[0.03]">
                            <span className="text-[10px] text-white/40 block">Comisión Total ({comm.totalCommissionPct}%)</span>
                            <strong className="text-[#D4AF37] text-xs">
                              ${comm.totalCommissionUsd.toLocaleString()} USD
                            </strong>
                            <span className="text-[9px] text-white/40 block">₡{comm.totalCommissionCrc.toLocaleString()}</span>
                          </div>

                          <div className="p-1.5 rounded bg-emerald-500/[0.07] border border-emerald-500/20">
                            <span className="text-[10px] text-emerald-300 font-semibold block">
                              💼 Nuestra Agencia ({comm.agencySplitPct}%)
                            </span>
                            <strong className="text-[#00FF88] text-xs">
                              ${comm.agencyCommissionUsd.toLocaleString()} USD
                            </strong>
                            <span className="text-[9px] text-emerald-300/60 block">₡{comm.agencyCommissionCrc.toLocaleString()}</span>
                          </div>

                          <div className="p-1.5 rounded bg-blue-500/[0.07] border border-blue-500/20">
                            <span className="text-[10px] text-blue-300 font-semibold block">
                              🤝 Colega ({comm.brokerSplitPct}%)
                            </span>
                            <strong className="text-blue-300 text-xs">
                              ${comm.brokerCommissionUsd.toLocaleString()} USD
                            </strong>
                            <span className="text-[9px] text-blue-300/60 block">₡{comm.brokerCommissionCrc.toLocaleString()}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
