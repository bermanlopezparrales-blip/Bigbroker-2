import React, { useState } from 'react';
import {
  Sparkles,
  MessageSquare,
  Send,
  Calendar,
  CheckSquare,
  AlertTriangle,
  Flame,
  Check,
  Code2,
  Copy,
  UserPlus,
  RefreshCw,
  Building,
  Phone,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { CrmConversationAnalysisResult } from '../../types';
import { analyzeCrmConversation } from '../../services/crmConversationAnalysisService';
import { addClientRecord } from '../../services/clientDirectory';
import { saveCalendarEvent } from '../../services/calendarService';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';

const SAMPLE_CHATS = [
  {
    title: 'Ventas - Interés & Cita en Escazú',
    canal: 'WHATSAPP' as const,
    text: `Cliente: Hola, buenas tardes. Vi en su web la casa en Escazú de $350,000 USD. Mi nombre es Roberto Vargas (+506 8877-4411).
Asesor: ¡Buenas tardes Roberto! Con gusto. Esa propiedad cuenta con 3 habitaciones y acabados de lujo. ¿Le gustaría coordinar una visita presencial?
Cliente: Sí, excelente. ¿Podríamos visitarla este viernes a las 3:00 pm?
Asesor: Perfecto Roberto, queda agendada la visita para este viernes a las 3:00 pm. Le estaré compartiendo la ubicación exacta por acá antes de la cita.`,
  },
  {
    title: 'Captación - Lote en Santa Ana con Tarea',
    canal: 'WHATSAPP' as const,
    text: `Propietario: Buenas tardes, me llamo Laura Méndez, celular 8322-1100. Tengo un lote de 800 m² en Pozos de Santa Ana y deseo ponerlo en venta con su agencia Terravia.
Asesor: Estimada Laura, un gusto saludarle. En Santa Ana tenemos alta demanda de lotes. ¿Nos podría indicar el precio pretendido?
Propietario: Estamos pidiendo $210,000 negociables. ¿Podrían enviarme su contrato de corretaje y requisitos para evaluarlo?
Asesor: Claro que sí doña Laura, hoy mismo por la tarde le envío la propuesta de corretaje, plano catastrado y requisitos legales a su número.`,
  },
  {
    title: 'Desistimiento - Ya compró / Pérdida',
    canal: 'MESSENGER' as const,
    text: `Lead: Hola, les escribí hace dos semanas por un apartamento en La Sabana.
Asesor: Hola, ¿cómo ha estado? Quería darle seguimiento por si desea coordinar visita a la torre.
Lead: Hola, muchas gracias pero ya cerramos la compra de otro apartamento en Rohrmoser el fin de semana pasado con otro asesor inmobiliario. Por favor cancelar mi suscripción y no me contacten más.
Asesor: Entendido, muchas gracias por avisarnos y felicidades por su nuevo hogar. Queda cancelado el seguimiento.`,
  },
];

export const CrmConversationAnalyzerView: React.FC = () => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);
  const [canal, setCanal] = useState<'WHATSAPP' | 'MESSENGER'>('WHATSAPP');
  const [chatText, setChatText] = useState(SAMPLE_CHATS[0].text);
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<CrmConversationAnalysisResult | null>(null);
  const [showJsonRaw, setShowJsonRaw] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const handleRunAnalysis = async () => {
    if (!chatText.trim()) return;
    setIsLoading(true);
    setNotification(null);

    try {
      const res = await analyzeCrmConversation({
        conversationText: chatText.trim(),
        tipoCanal: canal,
      });
      setAnalysisResult(res);
      setNotification('¡Conversación evaluada exitosamente con Structured Outputs JSON!');
      setTimeout(() => setNotification(null), 4000);
    } catch (err: any) {
      console.error('Error analizando conversación:', err);
      alert('Error en el análisis de conversación: ' + (err?.message || err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterClient = async () => {
    if (!analysisResult) return;
    const { contacto, enrutamiento_crm, tipo_canal, registro_conversacion } = analysisResult;

    const propMap: Record<string, 'Casa' | 'Apartamento' | 'Lote' | 'Edificio comercial' | 'General'> = {
      CASA: 'Casa',
      APARTAMENTO: 'Apartamento',
      LOTE_TERRENO: 'Lote',
      COMERCIAL: 'Edificio comercial',
    };

    const numBudget = contacto.presupuesto_o_precio
      ? parseInt(contacto.presupuesto_o_precio.replace(/[^\d]/g, ''), 10) || undefined
      : undefined;

    const newClient = await addClientRecord({
      nombre: contacto.nombre || `Lead ${tipo_canal} (${contacto.identificador})`,
      telefono: contacto.identificador.startsWith('+') || contacto.identificador.startsWith('506') || /^\d+$/.test(contacto.identificador.replace(/[-\s]/g, ''))
        ? contacto.identificador
        : '+506 8888-0000',
      email: `${(contacto.nombre || 'lead').toLowerCase().replace(/\s+/g, '')}@crmlead.cr`,
      categoria: enrutamiento_crm.embudo_principal === 'CAPTACION' ? 'PROPIETARIO_VENDIENDO' : 'CLIENTE_COMPRADOR',
      estadoSeguimiento: enrutamiento_crm.cliente_desiste ? 'CERRADO' : (analysisResult.accion_calendario.crear_evento ? 'VISITA_PROGRAMADA' : 'ACTIVO'),
      canalOrigen: tipo_canal === 'MESSENGER' ? 'MESSENGER_MARKETPLACE' : 'WHATSAPP',
      tipoPropiedad: contacto.tipo_propiedad !== 'INDETERMINADO' ? (propMap[contacto.tipo_propiedad] || 'General') : undefined,
      zonaDeseada: contacto.ubicacion_interes || undefined,
      presupuesto: numBudget,
      asesorResponsable: activeAdvisor.name || 'Director Inmobiliario',
      notas: `[Análisis AI - ${new Date().toLocaleDateString('es-CR')}]: ${registro_conversacion.resumen_ejecutivo}`,
    });

    setNotification(`Cliente "${newClient.nombre}" registrado en el CRM.`);
    setTimeout(() => setNotification(null), 4000);
  };

  const handleSaveCalendarEvent = async () => {
    if (!analysisResult || !analysisResult.accion_calendario.crear_evento) return;
    const { accion_calendario, contacto } = analysisResult;

    try {
      await saveCalendarEvent({
        titulo: accion_calendario.titulo_evento || 'Cita Multicanal CRM',
        fecha: accion_calendario.fecha_iso || new Date().toISOString().split('T')[0],
        horaInicio: accion_calendario.hora_inicio || '14:00',
        horaFin: '15:00',
        tipoEvento: accion_calendario.tipo_reunion === 'REUNION_CAPTACION' ? 'REUNION_PRESENCIAL' : 'VISITA_PROPIEDAD',
        clientNombre: contacto.nombre || contacto.identificador,
        clientTelefono: contacto.identificador,
        descripcion: accion_calendario.descripcion || 'Cita acordada mediante análisis multicanal',
        estado: 'CONFIRMADA',
        lugar: contacto.ubicacion_interes ? `${contacto.ubicacion_interes}, Costa Rica` : 'Oficinas Terravia Bienes Raíces',
        creadoEl: new Date().toISOString(),
      });

      setNotification('¡Evento agendado exitosamente en el Calendario del CRM!');
      setTimeout(() => setNotification(null), 4000);
    } catch (err: any) {
      alert('Error guardando evento: ' + err?.message);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner */}
      <div className="bg-[#0C0D14] border border-[#C5A880]/30 rounded-2xl p-5 shadow-xl relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider">
                Motor Structured Outputs / JSON Schema
              </span>
              <span className="px-2 py-0.5 rounded bg-white/5 text-gray-400 text-[10px] font-mono">
                API Gemini 3
              </span>
            </div>
            <h2 className="text-xl font-serif-luxury font-medium text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C5A880]" />
              Asistente Experto en Gestión Inmobiliaria y Automatización CRM
            </h2>
            <p className="text-xs text-gray-300 max-w-3xl leading-relaxed">
              Procesa interacciones de chat de WhatsApp entre el asesor inmobiliario y el cliente con Structured Outputs (JSON Schema):
              segmentación comercial, extracción de entidades (ubicación, presupuesto, tipo de inmueble), auditoría con historial formateado, detección estricta de reuniones en calendario y compromisos operativos pendientes.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 text-[10px] text-gray-400">
              <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-black/40 border border-white/5">
                <span className="w-4 h-4 rounded-full bg-[#C5A880]/20 text-[#C5A880] flex items-center justify-center font-bold text-[9px]">1</span>
                <span>Segmentación Inmobiliaria</span>
              </div>
              <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-black/40 border border-white/5">
                <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[9px]">2</span>
                <span>Resumen de Auditoría</span>
              </div>
              <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-black/40 border border-white/5">
                <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-[9px]">3</span>
                <span>Cita en Calendario</span>
              </div>
              <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-black/40 border border-white/5">
                <span className="w-4 h-4 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-[9px]">4</span>
                <span>Compromisos Asesor</span>
              </div>
              <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-black/40 border border-white/5">
                <span className="w-4 h-4 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-[9px]">5</span>
                <span>Extracción de Entidades</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const sample = SAMPLE_CHATS[Math.floor(Math.random() * SAMPLE_CHATS.length)];
                setCanal(sample.canal);
                setChatText(sample.text);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs flex items-center gap-1.5 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Cargar Ejemplo Aleatorio</span>
            </button>
          </div>
        </div>

        {notification && (
          <div className="mt-3 p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-in slide-in-from-top-1">
            <Check className="w-4 h-4" />
            <span>{notification}</span>
          </div>
        )}
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Input and Configuration */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#0A0A0A] border border-white/10 rounded-2xl p-4 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-200 uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#C5A880]" />
                <span>Canal de Origen</span>
              </label>

              <div className="flex items-center p-0.5 rounded-xl bg-black border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setCanal('WHATSAPP')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    canal === 'WHATSAPP'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setCanal('MESSENGER')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    canal === 'MESSENGER'
                      ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Messenger
                </button>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="space-y-1.5">
              <span className="text-[11px] text-gray-400 font-medium">Ejemplos rápidos de prueba:</span>
              <div className="grid grid-cols-1 gap-1.5">
                {SAMPLE_CHATS.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCanal(s.canal);
                      setChatText(s.text);
                    }}
                    className="text-left text-xs p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 hover:border-[#C5A880]/30 transition text-gray-300 flex items-center justify-between"
                  >
                    <span className="truncate">{s.title}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-gray-400 font-mono">
                      {s.canal}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Transcript Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="text-gray-300 font-medium">Historial de Conversación:</label>
                <span className="text-[11px] text-gray-500">{chatText.length} caracteres</span>
              </div>
              <textarea
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Pega aquí la conversación entre el cliente y el asesor o bot..."
                rows={11}
                className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-[#C5A880] font-sans leading-relaxed resize-y"
              />
            </div>

            {/* Submit Button */}
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={isLoading || !chatText.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-[#C5A880] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 hover:opacity-95 transition disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Evaluando conversación con Gemini Structured Outputs...' : 'Evaluar y Clasificar Conversación'}</span>
            </button>
          </div>
        </div>

        {/* Right Column: Structured Results Display */}
        <div className="lg:col-span-7 space-y-4">
          {analysisResult ? (
            <div className="bg-[#0A0A0A] border border-emerald-500/30 rounded-2xl p-5 shadow-2xl space-y-5 animate-in fade-in duration-300">
              {/* Header result row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-mono text-xs font-bold border border-emerald-500/30">
                    {analysisResult.tipo_canal}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      {analysisResult.contacto.nombre || analysisResult.contacto.identificador}
                    </h3>
                    <div className="text-xs text-gray-400 flex items-center gap-1.5">
                      <span>ID: {analysisResult.contacto.identificador}</span>
                      <span>•</span>
                      <span className="text-[#C5A880]">{analysisResult.contacto.tipo_propiedad}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRegisterClient}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-medium text-xs flex items-center gap-1.5 transition shadow"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Guardar Lead en CRM</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowJsonRaw(!showJsonRaw)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-xs flex items-center gap-1 border border-white/10 transition"
                    title="Ver JSON Schema estricto"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>JSON Schema</span>
                  </button>
                </div>
              </div>

              {/* Status & Funnel Badge Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                  <div className="text-[10px] uppercase font-semibold text-gray-400 mb-0.5">Embudo Principal</div>
                  <div className="text-sm font-bold text-[#C5A880]">{analysisResult.enrutamiento_crm.embudo_principal}</div>
                </div>

                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                  <div className="text-[10px] uppercase font-semibold text-gray-400 mb-0.5">Etapa Pipeline</div>
                  <div className="text-xs font-semibold text-emerald-300">{analysisResult.enrutamiento_crm.etapa_embudo}</div>
                </div>

                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                  <div className="text-[10px] uppercase font-semibold text-gray-400 mb-0.5">Temperatura</div>
                  <div className="flex items-center gap-1">
                    <Flame className={`w-3.5 h-3.5 ${
                      analysisResult.enrutamiento_crm.temperatura === 'CALIENTE' ? 'text-rose-400' : 'text-amber-400'
                    }`} />
                    <span className="font-bold text-white">{analysisResult.enrutamiento_crm.temperatura}</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                  <div className="text-[10px] uppercase font-semibold text-gray-400 mb-0.5">Desistimiento</div>
                  <div className={`font-bold ${analysisResult.enrutamiento_crm.cliente_desiste ? 'text-rose-400' : 'text-gray-300'}`}>
                    {analysisResult.enrutamiento_crm.cliente_desiste ? 'SÍ (DESISTIÓ)' : 'NO (ACTIVO)'}
                  </div>
                </div>
              </div>

              {/* Desistimiento Alert if applicable */}
              {analysisResult.enrutamiento_crm.cliente_desiste && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-semibold block">Detección de Desistimiento:</strong>
                    <p className="text-[11px] text-rose-300/90 mt-0.5">
                      {analysisResult.enrutamiento_crm.motivo_desistimiento || 'El cliente indicó expresamente no continuar con la consulta o solicitó no ser contactado.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Resumen Ejecutivo */}
              <div className="p-3.5 rounded-xl bg-[#050505] border border-white/10 space-y-1">
                <div className="text-[10px] uppercase font-semibold text-gray-400 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Resumen Ejecutivo para Auditoría CRM</span>
                </div>
                <p className="text-xs text-gray-200 leading-relaxed">
                  {analysisResult.registro_conversacion.resumen_ejecutivo}
                </p>

                {analysisResult.registro_conversacion.historial_formateado && (
                  <div className="mt-2 pt-2 border-t border-white/5 space-y-1">
                    <span className="text-[10px] uppercase font-semibold text-gray-500 block">
                      Historial Formateado para Auditoría:
                    </span>
                    <pre className="text-[11px] font-sans text-gray-300 whitespace-pre-wrap bg-black/40 p-2.5 rounded-lg border border-white/5 max-h-36 overflow-y-auto leading-relaxed">
                      {analysisResult.registro_conversacion.historial_formateado}
                    </pre>
                  </div>
                )}
              </div>

              {/* Action Cards: Calendar & Tasks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* Calendar Card */}
                <div className={`p-3.5 rounded-xl border ${
                  analysisResult.accion_calendario.crear_evento
                    ? 'bg-amber-950/20 border-amber-500/40'
                    : 'bg-white/5 border-white/5'
                } space-y-2`}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5 text-amber-300">
                      <Calendar className="w-4 h-4 text-amber-400" />
                      <span>Cita en Calendario</span>
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      analysisResult.accion_calendario.crear_evento ? 'bg-amber-500 text-black' : 'bg-white/10 text-gray-400'
                    }`}>
                      {analysisResult.accion_calendario.crear_evento ? 'AGENDAR' : 'SIN CITA'}
                    </span>
                  </div>

                  {analysisResult.accion_calendario.crear_evento ? (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="text-white font-medium">{analysisResult.accion_calendario.titulo_evento}</div>
                      <div className="text-gray-300">
                        📅 Fecha: <strong>{analysisResult.accion_calendario.fecha_iso}</strong> | ⏰ <strong>{analysisResult.accion_calendario.hora_inicio || '14:00'}</strong>
                      </div>
                      <div className="text-amber-400 font-mono text-[10px]">
                        Tipo: {analysisResult.accion_calendario.tipo_reunion}
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveCalendarEvent}
                        className="mt-2 w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Agendar en Calendario CRM</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-gray-500 italic text-[11px]">
                      No se detectó un acuerdo formal de cita en la conversación analizada.
                    </p>
                  )}
                </div>

                {/* Advisor Task Card */}
                <div className={`p-3.5 rounded-xl border ${
                  analysisResult.tarea_pendiente.crear_tarea
                    ? 'bg-blue-950/20 border-blue-500/40'
                    : 'bg-white/5 border-white/5'
                } space-y-2`}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5 text-blue-300">
                      <CheckSquare className="w-4 h-4 text-blue-400" />
                      <span>Compromiso del Asesor</span>
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      analysisResult.tarea_pendiente.crear_tarea ? 'bg-blue-500 text-white' : 'bg-white/10 text-gray-400'
                    }`}>
                      {analysisResult.tarea_pendiente.crear_tarea ? 'TAREA ACTIVA' : 'SIN TAREAS'}
                    </span>
                  </div>

                  {analysisResult.tarea_pendiente.crear_tarea ? (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="text-white font-medium">{analysisResult.tarea_pendiente.descripcion}</div>
                      <div className="text-gray-300">
                        Prioridad: <span className="text-blue-400 font-bold">{analysisResult.tarea_pendiente.prioridad || 'MEDIA'}</span>
                        {analysisResult.tarea_pendiente.fecha_limite && (
                          <span> | Límite: {analysisResult.tarea_pendiente.fecha_limite}</span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-gray-500 italic text-[11px]">
                      No se detectaron compromisos pendientes por cumplir para el asesor.
                    </p>
                  )}
                </div>
              </div>

              {/* Raw JSON Schema Output Box */}
              {showJsonRaw && (
                <div className="p-3.5 rounded-xl bg-black border border-white/15 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-emerald-400 text-[11px]">JSON Schema Validado (Structured Outputs)</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(analysisResult, null, 2));
                        alert('JSON copiado al portapapeles');
                      }}
                      className="text-gray-400 hover:text-white flex items-center gap-1 text-[10px]"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copiar JSON</span>
                    </button>
                  </div>
                  <pre className="text-[10px] font-mono text-gray-300 overflow-x-auto max-h-64 p-2.5 bg-[#030303] rounded-lg border border-white/5">
                    {JSON.stringify(analysisResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full min-h-[360px] bg-[#0A0A0A] border border-white/10 rounded-2xl p-8 flex flex-col items-center justify-center text-center text-gray-400 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-emerald-400">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base font-medium text-white">Listo para Analizar Conversaciones</h4>
                <p className="text-xs text-gray-400 max-w-sm mt-1">
                  Selecciona uno de los ejemplos o pega una conversación en el panel izquierdo y presiona &quot;Evaluar y Clasificar Conversación&quot;.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
