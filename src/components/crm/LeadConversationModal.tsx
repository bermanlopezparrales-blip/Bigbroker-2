import React, { useState } from 'react';
import {
  X,
  Send,
  MessageSquare,
  Phone,
  User,
  Clock,
  CheckCheck,
  Building,
  ExternalLink,
  Sparkles,
  Share2,
  Calendar,
  CheckSquare,
  AlertTriangle,
  Flame,
  Check,
} from 'lucide-react';
import { ClientRecord, LeadConversationMessage, CrmConversationAnalysisResult } from '../../types';
import { analyzeCrmConversation, applyAnalysisToClientRecord } from '../../services/crmConversationAnalysisService';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';

interface LeadConversationModalProps {
  client: ClientRecord;
  onClose: () => void;
  onUpdateClient: (updated: ClientRecord) => void;
}

export const LeadConversationModal: React.FC<LeadConversationModalProps> = ({
  client,
  onClose,
  onUpdateClient,
}) => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);
  const currentBrandName = settings?.agencyName || 'Terravia Bienes Raíces';
  const [newText, setNewText] = useState('');
  const [selectedCanal, setSelectedCanal] = useState<'WHATSAPP' | 'MESSENGER_MARKETPLACE' | 'DIRECTO' | 'LLAMADA'>('WHATSAPP');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<CrmConversationAnalysisResult | null>(null);
  const [appliedNotice, setAppliedNotice] = useState(false);

  const conversations = client.historialConversaciones || [];

  const isBroker =
    client.categoria === 'ASESOR_INMOBILIARIO' ||
    client.esAsesorExterno === true ||
    client.rolContacto === 'ASESOR_COMISION' ||
    client.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD' ||
    client.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD';

  const handleRunAiAnalysis = async () => {
    setIsAnalyzing(true);
    setAppliedNotice(false);
    try {
      let transcript = '';
      if (conversations.length > 0) {
        transcript = conversations
          .map((m) => `${m.remitente} (${m.canal}): ${m.contenido}`)
          .join('\n');
      } else {
        // Use client profile notes if no messages logged yet
        transcript = `Cliente: ${client.nombre} (${client.telefono})\nInterés: ${client.tipoPropiedad || 'Propiedad'} en ${client.zonaDeseada || 'Costa Rica'}\nPresupuesto: ${client.presupuesto || 'No especificado'}\nNotas: ${client.notas || 'Consulta inicial'}`;
      }

      const canal: 'WHATSAPP' | 'MESSENGER' = selectedCanal === 'MESSENGER_MARKETPLACE' ? 'MESSENGER' : 'WHATSAPP';
      const result = await analyzeCrmConversation({
        conversationText: transcript,
        tipoCanal: canal,
      });

      setAnalysisResult(result);
    } catch (err) {
      console.error('Error analizando conversación:', err);
      alert('Error ejecutando análisis con IA: ' + err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplyAnalysis = () => {
    if (!analysisResult) return;
    const updated = applyAnalysisToClientRecord(client, analysisResult);
    onUpdateClient(updated);
    setAppliedNotice(true);
    setTimeout(() => setAppliedNotice(false), 3000);
  };

  const handleAddMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;

    const newMsg: LeadConversationMessage = {
      id: `msg-${Date.now()}`,
      canal: selectedCanal,
      direccion: 'SALIENTE',
      remitente: `${activeAdvisor.name} (${currentBrandName})`,
      contenido: newText.trim(),
      timestamp: new Date().toISOString(),
      propiedadRef: client.propertyRef,
      leido: true,
    };

    const updatedClient: ClientRecord = {
      ...client,
      historialConversaciones: [...conversations, newMsg],
      ultimoContacto: new Date().toISOString(),
    };

    onUpdateClient(updatedClient);
    setNewText('');
  };

  const handleOpenWhatsAppReply = () => {
    const cleanPhone = client.telefono.replace(/[^\d]/g, '');
    const phoneWithCode = cleanPhone.startsWith('506') ? cleanPhone : `506${cleanPhone}`;
    let text = '';
    if (newText.trim()) {
      text = isBroker
        ? `Estimado/a colega ${client.nombre}${client.empresaAsesor ? ` (${client.empresaAsesor})` : ''}: ${newText.trim()}`
        : `Estimado/a ${client.nombre}: ${newText.trim()}`;
    } else {
      text = isBroker
        ? `Estimado/a colega ${client.nombre}: Le saluda ${activeAdvisor.name} de ${currentBrandName}. Le contacto respecto al requerimiento de corretaje compartido${client.propertyRef ? ` (Ref: ${client.propertyRef})` : ''}.`
        : `¡Hola ${client.nombre}! Le saluda ${activeAdvisor.name} de ${currentBrandName}. Le contacto respecto a su consulta sobre la propiedad${client.propertyRef ? ` (Ref: ${client.propertyRef})` : ''}.`;
    }
    window.open(`https://wa.me/${phoneWithCode}?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#0A0A0A] rounded-2xl max-w-xl w-full h-[94dvh] sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-white/10 text-[#E0E0E0]">
        {/* Header */}
        <div className="p-4 border-b border-white/10 bg-[#050505] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                isBroker
                  ? 'bg-purple-500/15 border-purple-500/30 text-purple-400'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`text-[10px] uppercase tracking-wider font-bold ${
                    isBroker ? 'text-purple-400' : 'text-emerald-400'
                  }`}
                >
                  {isBroker ? '🤝 Conversación con Colega / Corredor' : '👤 Historial de Cliente Directo'}
                </span>
                {isBroker && client.empresaAsesor && (
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-semibold border border-purple-500/30">
                    🏢 {client.empresaAsesor} ({client.comisionCompartidaPct || 50}% Comisión)
                  </span>
                )}
                {client.canalOrigen && (
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-white/10 text-white/80 font-mono">
                    Canal: {client.canalOrigen}
                  </span>
                )}
              </div>
              <h3 className="font-serif-luxury text-base font-normal text-white">
                {client.nombre} ({client.telefono})
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunAiAnalysis}
              disabled={isAnalyzing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-emerald-500/20 to-amber-500/20 text-white border border-emerald-500/40 hover:border-emerald-400 hover:bg-emerald-500/30 transition disabled:opacity-50"
            >
              <Sparkles className={`w-3.5 h-3.5 text-amber-400 ${isAnalyzing ? 'animate-spin' : ''}`} />
              <span>{isAnalyzing ? 'Analizando...' : 'Analizar con IA (JSON)'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Structured AI Analysis Results Card */}
        {analysisResult && (
          <div className="bg-[#121212] p-3.5 border-b border-emerald-500/30 text-xs space-y-2.5 animate-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold border border-emerald-500/30">
                  {analysisResult.tipo_canal}
                </span>
                <span className="text-[#D4AF37] font-semibold text-[11px]">
                  Embudo: {analysisResult.enrutamiento_crm.embudo_principal} → {analysisResult.enrutamiento_crm.etapa_embudo}
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  analysisResult.enrutamiento_crm.temperatura === 'CALIENTE'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : analysisResult.enrutamiento_crm.temperatura === 'TIBIO'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                }`}>
                  {analysisResult.enrutamiento_crm.temperatura}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyAnalysis}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500 text-white hover:bg-emerald-600 transition shadow-sm"
                >
                  <Check className="w-3 h-3" />
                  {appliedNotice ? '¡Aplicado al CRM!' : 'Aplicar al CRM'}
                </button>
                <button
                  type="button"
                  onClick={() => setAnalysisResult(null)}
                  className="text-white/40 hover:text-white text-[11px]"
                >
                  Cerrar
                </button>
              </div>
            </div>

            {/* Resumen ejecutivo */}
            <div className="text-white/90 text-[11px] leading-relaxed bg-black/40 p-2 rounded-lg border border-white/5">
              <span className="text-white/40 font-mono text-[10px] block mb-0.5 uppercase">Resumen Ejecutivo:</span>
              {analysisResult.registro_conversacion.resumen_ejecutivo}
            </div>

            {/* Grid of details: Contacto, Calendario, Tareas */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px]">
              {/* Contacto & Interés */}
              <div className="p-2 rounded bg-white/5 space-y-1">
                <div className="text-white/40 uppercase font-semibold">Perfil del Contacto</div>
                <div><span className="text-white/60">Tipo:</span> <span className="text-white font-medium">{analysisResult.contacto.tipo_propiedad}</span></div>
                {analysisResult.contacto.ubicacion_interes && (
                  <div><span className="text-white/60">Zona:</span> <span className="text-white font-medium">{analysisResult.contacto.ubicacion_interes}</span></div>
                )}
                {analysisResult.contacto.presupuesto_o_precio && (
                  <div><span className="text-white/60">Presupuesto:</span> <span className="text-emerald-400 font-medium">{analysisResult.contacto.presupuesto_o_precio}</span></div>
                )}
              </div>

              {/* Evento Calendario */}
              <div className={`p-2 rounded border ${
                analysisResult.accion_calendario.crear_evento
                  ? 'bg-amber-500/10 border-amber-500/30'
                  : 'bg-white/5 border-transparent'
              } space-y-1`}>
                <div className="text-white/40 uppercase font-semibold flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-amber-400" />
                  <span>Evento Calendario</span>
                </div>
                {analysisResult.accion_calendario.crear_evento ? (
                  <>
                    <div className="text-amber-300 font-medium">{analysisResult.accion_calendario.titulo_evento || 'Cita Agendada'}</div>
                    <div className="text-white/70">{analysisResult.accion_calendario.fecha_iso} a las {analysisResult.accion_calendario.hora_inicio || '14:00'}</div>
                    <div className="text-[9px] text-white/50">{analysisResult.accion_calendario.tipo_reunion}</div>
                  </>
                ) : (
                  <div className="text-white/40 italic">No se acordó cita en esta interacción</div>
                )}
              </div>

              {/* Tarea Asesor */}
              <div className={`p-2 rounded border ${
                analysisResult.tarea_pendiente.crear_tarea
                  ? 'bg-blue-500/10 border-blue-500/30'
                  : 'bg-white/5 border-transparent'
              } space-y-1`}>
                <div className="text-white/40 uppercase font-semibold flex items-center gap-1">
                  <CheckSquare className="w-3 h-3 text-blue-400" />
                  <span>Tarea Operativa</span>
                </div>
                {analysisResult.tarea_pendiente.crear_tarea ? (
                  <>
                    <div className="text-blue-300 font-medium">{analysisResult.tarea_pendiente.descripcion}</div>
                    <div className="text-white/70">Prioridad: {analysisResult.tarea_pendiente.prioridad || 'MEDIA'}</div>
                  </>
                ) : (
                  <div className="text-white/40 italic">Sin tareas pendientes detectadas</div>
                )}
              </div>
            </div>

            {analysisResult.enrutamiento_crm.cliente_desiste && (
              <div className="flex items-center gap-2 p-2 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span><strong>Cliente Desiste:</strong> {analysisResult.enrutamiento_crm.motivo_desistimiento || 'No desea continuar con la gestión.'}</span>
              </div>
            )}
          </div>
        )}

        {/* Lead Reference Info Bar */}
        {(client.propertyRef || client.rolContacto) && (
          <div className="bg-[#101010] px-4 py-2 border-b border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/70">
            <div className="flex items-center gap-2">
              <span className="text-white/40">Rol:</span>
              <span className="text-[#D4AF37] font-semibold">{client.rolContacto || client.categoria}</span>
            </div>
            {client.propertyRef && (
              <div className="flex items-center gap-1 text-emerald-400">
                <Building className="w-3 h-3" />
                <span>Propiedad Ref: {client.propertyRef}</span>
              </div>
            )}
          </div>
        )}

        {/* Messages Stream */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#070707] text-xs">
          {conversations.length === 0 ? (
            <div className="py-12 text-center text-white/40 space-y-2">
              <MessageSquare className="w-8 h-8 mx-auto text-white/20" />
              <p className="text-xs">No hay mensajes registrados aún para este contacto.</p>
              <p className="text-[11px] text-white/30">
                Puede registrar un mensaje entrante o responderle directamente por WhatsApp abajo.
              </p>
            </div>
          ) : (
            conversations.map((msg) => {
              const isOutgoing = msg.direccion === 'SALIENTE';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isOutgoing ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-0.5 text-[10px] text-white/40">
                    <span className="font-semibold text-white/70">{msg.remitente}</span>
                    <span>•</span>
                    <span className="uppercase font-mono text-[9px] px-1 py-0.2 rounded bg-white/10">
                      {msg.canal}
                    </span>
                    <span>•</span>
                    <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>

                  <div
                    className={`max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed ${
                      isOutgoing
                        ? 'bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-white rounded-tr-none'
                        : msg.canal === 'WHATSAPP'
                        ? 'bg-emerald-950/40 border border-emerald-500/40 text-emerald-100 rounded-tl-none'
                        : 'bg-blue-950/40 border border-blue-500/40 text-blue-100 rounded-tl-none'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.contenido}</p>

                    {msg.propiedadRef && (
                      <div className="mt-1.5 pt-1.5 border-t border-white/10 text-[10px] text-white/60 flex items-center gap-1">
                        <Building className="w-2.5 h-2.5" />
                        <span>Consulta sobre Ref: {msg.propiedadRef}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Input Bar */}
        <form onSubmit={handleAddMessage} className="p-3 border-t border-white/10 bg-[#0A0A0A] space-y-2 shrink-0">
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1">
              <span className="text-white/50 text-[10px]">Canal:</span>
              <select
                value={selectedCanal}
                onChange={(e) => setSelectedCanal(e.target.value as any)}
                className="bg-[#050505] border border-white/15 rounded-lg px-2 py-0.5 text-[11px] text-white outline-none"
              >
                <option value="WHATSAPP">WhatsApp</option>
                <option value="MESSENGER_MARKETPLACE">Messenger Marketplace</option>
                <option value="DIRECTO">Directo / Nota</option>
                <option value="LLAMADA">Llamada Telefónica</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleOpenWhatsAppReply}
              className="text-emerald-400 hover:text-emerald-300 transition text-[10px] font-semibold flex items-center gap-1"
              title="Abrir conversación oficial de WhatsApp con este cliente"
            >
              <span>Abrir en WhatsApp Web</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <textarea
              rows={2}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Escriba un mensaje, nota de llamada o respuesta..."
              className="flex-1 bg-[#050505] border border-white/15 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37] resize-none"
            />
            <div className="flex flex-col gap-1">
              <button
                type="submit"
                className="p-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold transition cursor-pointer flex items-center justify-center"
                title="Registrar mensaje en el CRM"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
