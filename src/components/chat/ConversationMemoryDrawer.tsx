import React, { useState } from 'react';
import {
  Brain,
  Sparkles,
  History,
  Trash2,
  Download,
  Plus,
  ChevronRight,
  Database,
  CheckCircle2,
  Calendar,
  DollarSign,
  MapPin,
  Home,
  User,
  Phone,
  FileText,
  X,
} from 'lucide-react';
import {
  ChatSessionRecord,
  exportSessionTranscript,
} from '../../services/chatMemoryService';

interface ConversationMemoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeSession: ChatSessionRecord;
  sessions: ChatSessionRecord[];
  onSelectSession: (session: ChatSessionRecord) => void;
  onNewSession: () => void;
  onClearMemory: () => void;
  onDeleteSession?: (sessionId: string) => void;
  isTerravia?: boolean;
}

export const ConversationMemoryDrawer: React.FC<ConversationMemoryDrawerProps> = ({
  isOpen,
  onClose,
  activeSession,
  sessions,
  onSelectSession,
  onNewSession,
  onClearMemory,
  onDeleteSession,
  isTerravia = false,
}) => {
  const [activeTab, setActiveTab] = useState<'memory' | 'history'>('memory');
  const [copiedNotification, setCopiedNotification] = useState(false);

  if (!isOpen) return null;

  const memory = activeSession.memory;

  const handleExport = () => {
    const text = exportSessionTranscript(activeSession);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registro-conversacion-${activeSession.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2500);
  };

  const hasMemoryFacts =
    memory.clientName ||
    memory.phone ||
    memory.budget ||
    memory.preferredLocations.length > 0 ||
    memory.propertyTypes.length > 0 ||
    memory.keyNotes.length > 0;

  return (
    <div className={`absolute inset-0 z-50 flex flex-col animate-in fade-in duration-200 ${
      isTerravia
        ? 'bg-[#FAF7F2]/98 backdrop-blur-md text-[#163326]'
        : 'bg-slate-950/95 backdrop-blur-md text-white'
    }`}>
      {/* Header */}
      <div className={`p-3.5 flex items-center justify-between ${
        isTerravia
          ? 'border-b border-[#E2DDD3] bg-white'
          : 'border-b border-slate-800 bg-slate-900/60'
      }`}>
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${
            isTerravia
              ? 'bg-[#324F23]/10 text-[#2D5A27]'
              : 'bg-emerald-500/20 text-emerald-400'
          }`}>
            <Brain className="w-4 h-4" />
          </div>
          <div>
            <h3 className={`text-xs font-bold tracking-wide flex items-center gap-1.5 ${
              isTerravia ? 'text-[#163326]' : 'text-white'
            }`}>
              Memoria y Registro de Conversación
              <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                isTerravia
                  ? 'bg-[#324F23]/10 text-[#2D5A27] border-[#324F23]/25 font-semibold'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
              }`}>
                Auto-Purga 24h Activa
              </span>
            </h3>
            <p className={`text-[10px] ${isTerravia ? 'text-[#556960]' : 'text-gray-400'}`}>
              Liberación automática cada 24h para no recargar almacenamiento ni RAM del servidor
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className={`p-1.5 rounded-lg transition ${
            isTerravia
              ? 'hover:bg-stone-200 text-stone-500 hover:text-stone-900'
              : 'hover:bg-slate-800 text-gray-400 hover:text-white'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className={`flex text-xs ${
        isTerravia
          ? 'border-b border-[#E2DDD3] bg-[#F5F0E6]'
          : 'border-b border-slate-800 bg-slate-900/40'
      }`}>
        <button
          onClick={() => setActiveTab('memory')}
          className={`flex-1 py-2.5 font-medium flex items-center justify-center gap-1.5 border-b-2 transition ${
            activeTab === 'memory'
              ? isTerravia
                ? 'border-[#2D5A27] text-[#2D5A27] bg-[#324F23]/10 font-bold'
                : 'border-emerald-500 text-emerald-400 bg-emerald-500/5'
              : isTerravia
              ? 'border-transparent text-stone-600 hover:text-stone-900'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          <Brain className="w-3.5 h-3.5" />
          Memoria Activa ({hasMemoryFacts ? 'Recordando' : 'Inicial'})
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2.5 font-medium flex items-center justify-center gap-1.5 border-b-2 transition ${
            activeTab === 'history'
              ? isTerravia
                ? 'border-[#2D5A27] text-[#2D5A27] bg-[#324F23]/10 font-bold'
                : 'border-emerald-500 text-emerald-400 bg-emerald-500/5'
              : isTerravia
              ? 'border-transparent text-stone-600 hover:text-stone-900'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Sesiones ({sessions.length})
        </button>
      </div>

      {/* Content */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-4 text-xs ${
        isTerravia ? 'bg-[#FAF7F2]' : ''
      }`}>
        {activeTab === 'memory' ? (
          <div className="space-y-4">
            {/* Quick Summary Card */}
            <div className={`p-3 rounded-xl border ${
              isTerravia
                ? 'bg-white border-[#E0D8CB] shadow-sm'
                : 'bg-gradient-to-r from-emerald-950/40 to-slate-900 border-emerald-500/30'
            }`}>
              <div className={`flex items-center gap-2 mb-1 font-semibold text-xs ${
                isTerravia ? 'text-[#2D5A27]' : 'text-emerald-300'
              }`}>
                <Sparkles className="w-4 h-4" />
                ¿Cómo funciona la memoria conversacional?
              </div>
              <p className={`text-[11px] leading-relaxed ${
                isTerravia ? 'text-[#3E5346]' : 'text-gray-300'
              }`}>
                Cada vez que hablas o escribes al copiloto (por texto o con el modelo <strong>Gemini 3.8 Live</strong>),
                la IA extrae automáticamente tus preferencias, presupuesto y zonas para recordarlas en tus próximas respuestas sin que tengas que repetirlas.
              </p>
            </div>

            {/* Remembered facts list */}
            <div className="space-y-2.5">
              <div className={`text-[11px] font-semibold uppercase tracking-wider ${
                isTerravia ? 'text-[#556960]' : 'text-gray-400'
              }`}>
                Datos Extraídos de la Conversación
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Client Name */}
                <div className={`p-2.5 rounded-xl border ${
                  isTerravia
                    ? 'bg-white border-[#E0D8CB]'
                    : 'bg-slate-900 border-slate-800'
                }`}>
                  <div className={`flex items-center gap-1.5 text-[11px] mb-1 ${
                    isTerravia ? 'text-[#556960]' : 'text-gray-400'
                  }`}>
                    <User className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                    <span>Nombre Recordado</span>
                  </div>
                  <div className={`font-medium ${
                    isTerravia ? 'text-[#163326]' : 'text-gray-200'
                  }`}>
                    {memory.clientName || (
                      <span className={isTerravia ? 'text-stone-400 italic' : 'text-gray-500 italic'}>No especificado aún</span>
                    )}
                  </div>
                </div>

                {/* Phone */}
                <div className={`p-2.5 rounded-xl border ${
                  isTerravia
                    ? 'bg-white border-[#E0D8CB]'
                    : 'bg-slate-900 border-slate-800'
                }`}>
                  <div className={`flex items-center gap-1.5 text-[11px] mb-1 ${
                    isTerravia ? 'text-[#556960]' : 'text-gray-400'
                  }`}>
                    <Phone className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                    <span>WhatsApp / Teléfono</span>
                  </div>
                  <div className={`font-medium ${
                    isTerravia ? 'text-[#163326]' : 'text-gray-200'
                  }`}>
                    {memory.phone || (
                      <span className={isTerravia ? 'text-stone-400 italic' : 'text-gray-500 italic'}>No especificado aún</span>
                    )}
                  </div>
                </div>

                {/* Budget */}
                <div className={`p-2.5 rounded-xl border ${
                  isTerravia
                    ? 'bg-white border-[#E0D8CB]'
                    : 'bg-slate-900 border-slate-800'
                }`}>
                  <div className={`flex items-center gap-1.5 text-[11px] mb-1 ${
                    isTerravia ? 'text-[#556960]' : 'text-gray-400'
                  }`}>
                    <DollarSign className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                    <span>Presupuesto Recordado</span>
                  </div>
                  <div className={`font-medium font-mono ${
                    isTerravia ? 'text-[#2D5A27] font-bold' : 'text-emerald-300'
                  }`}>
                    {memory.budget || (
                      <span className={isTerravia ? 'text-stone-400 italic' : 'text-gray-500 italic'}>Sin presupuesto fijado</span>
                    )}
                  </div>
                </div>

                {/* Operation */}
                <div className={`p-2.5 rounded-xl border ${
                  isTerravia
                    ? 'bg-white border-[#E0D8CB]'
                    : 'bg-slate-900 border-slate-800'
                }`}>
                  <div className={`flex items-center gap-1.5 text-[11px] mb-1 ${
                    isTerravia ? 'text-[#556960]' : 'text-gray-400'
                  }`}>
                    <Home className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                    <span>Operación</span>
                  </div>
                  <div className={`font-medium ${
                    isTerravia ? 'text-[#163326]' : 'text-gray-200'
                  }`}>
                    {memory.operation ? (
                      <span className={`px-2 py-0.5 rounded text-[11px] ${
                        isTerravia ? 'bg-[#324F23]/10 text-[#2D5A27] font-semibold' : 'bg-slate-800 text-teal-300'
                      }`}>
                        {memory.operation}
                      </span>
                    ) : (
                      <span className={isTerravia ? 'text-stone-400 italic' : 'text-gray-500 italic'}>Cualquiera / Por definir</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Preferred Locations */}
              <div className={`p-2.5 rounded-xl border ${
                isTerravia
                  ? 'bg-white border-[#E0D8CB]'
                  : 'bg-slate-900 border-slate-800'
              }`}>
                <div className={`flex items-center gap-1.5 text-[11px] mb-2 ${
                  isTerravia ? 'text-[#556960]' : 'text-gray-400'
                }`}>
                  <MapPin className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                  <span>Zonas de Interés Recordadas</span>
                </div>
                {memory.preferredLocations.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {memory.preferredLocations.map((loc, i) => (
                      <span
                        key={i}
                        className={`px-2 py-1 rounded-lg text-[11px] flex items-center gap-1 border ${
                          isTerravia
                            ? 'bg-[#324F23]/10 border-[#324F23]/25 text-[#2D5A27] font-medium'
                            : 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300'
                        }`}
                      >
                        <MapPin className="w-3 h-3" /> {loc}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className={isTerravia ? 'text-stone-400 italic text-[11px]' : 'text-gray-500 italic text-[11px]'}>
                    No se han mencionado zonas aún (ej: Escazú, Santa Ana)
                  </div>
                )}
              </div>

              {/* Property Types */}
              <div className={`p-2.5 rounded-xl border ${
                isTerravia
                  ? 'bg-white border-[#E0D8CB]'
                  : 'bg-slate-900 border-slate-800'
              }`}>
                <div className={`flex items-center gap-1.5 text-[11px] mb-2 ${
                  isTerravia ? 'text-[#556960]' : 'text-gray-400'
                }`}>
                  <Home className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                  <span>Tipos de Inmueble Recordados</span>
                </div>
                {memory.propertyTypes.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {memory.propertyTypes.map((t, i) => (
                      <span
                        key={i}
                        className={`px-2 py-1 rounded-lg text-[11px] border ${
                          isTerravia
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-teal-950/60 border-teal-500/30 text-teal-300'
                        }`}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className={isTerravia ? 'text-stone-400 italic text-[11px]' : 'text-gray-500 italic text-[11px]'}>
                    No se han detectado tipos de propiedad aún
                  </div>
                )}
              </div>

              {/* Key Notes */}
              <div className={`p-2.5 rounded-xl border ${
                isTerravia
                  ? 'bg-white border-[#E0D8CB]'
                  : 'bg-slate-900 border-slate-800'
              }`}>
                <div className={`flex items-center gap-1.5 text-[11px] mb-2 ${
                  isTerravia ? 'text-[#556960]' : 'text-gray-400'
                }`}>
                  <FileText className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                  <span>Preferencias y Puntos Clave</span>
                </div>
                {memory.keyNotes.length > 0 ? (
                  <ul className={`space-y-1 text-[11px] ${isTerravia ? 'text-[#163326]' : 'text-gray-300'}`}>
                    {memory.keyNotes.map((note, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <CheckCircle2 className={`w-3 h-3 shrink-0 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className={isTerravia ? 'text-stone-400 italic text-[11px]' : 'text-gray-500 italic text-[11px]'}>
                    Sin requerimientos especiales registrados aún
                  </div>
                )}
              </div>
            </div>

            {/* Storage Sync status */}
            <div className={`p-2.5 rounded-xl border flex items-center justify-between text-[11px] ${
              isTerravia
                ? 'bg-white border-[#E0D8CB] text-[#556960]'
                : 'bg-slate-900/60 border-slate-800 text-gray-400'
            }`}>
              <div className="flex items-center gap-1.5">
                <Database className={`w-3.5 h-3.5 ${isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'}`} />
                <span>Almacenamiento Persistente:</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  isTerravia
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                }`}>
                  Firestore Activo
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  isTerravia
                    ? 'bg-teal-50 text-teal-800 border-teal-200'
                    : 'bg-teal-500/10 text-teal-400 border-teal-500/20'
                }`}>
                  Supabase Sincronizado
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* History of Sessions Tab */
          <div className="space-y-3">
            <div className="flex items-center justify-between mb-1">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${
                isTerravia ? 'text-[#556960]' : 'text-gray-400'
              }`}>
                Conversaciones Registradas
              </span>
              <button
                onClick={onNewSession}
                className={`py-1 px-2.5 rounded-lg text-white font-medium text-[11px] flex items-center gap-1 transition shadow-sm ${
                  isTerravia
                    ? 'bg-[#2D5A27] hover:bg-[#1E3F1A]'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <Plus className="w-3 h-3" /> Nueva Conversación
              </button>
            </div>

            <div className="space-y-2">
              {sessions.map((sess) => {
                const isCurrent = sess.id === activeSession.id;
                return (
                  <div
                    key={sess.id}
                    onClick={() => onSelectSession(sess)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      isCurrent
                        ? isTerravia
                          ? 'bg-[#324F23]/10 border-[#324F23]/40 shadow-sm'
                          : 'bg-emerald-950/30 border-emerald-500/50 shadow-sm'
                        : isTerravia
                        ? 'bg-white hover:bg-stone-50 border-[#E0D8CB]'
                        : 'bg-slate-900 hover:bg-slate-850 border-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className={`font-semibold text-xs truncate mb-1 ${
                        isTerravia ? 'text-[#163326]' : 'text-white'
                      }`}>
                        {sess.title}
                      </div>
                      <div className={`flex items-center gap-3 text-[10px] ${
                        isTerravia ? 'text-[#556960]' : 'text-gray-400'
                      }`}>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(sess.updatedAt).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span>• {sess.messages.length} mensajes</span>
                        {sess.memory.budget && (
                          <span className={`font-mono font-medium ${
                            isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'
                          }`}>
                            {sess.memory.budget}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onDeleteSession && !isCurrent && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSession(sess.id);
                          }}
                          className={`p-1 rounded-md transition ${
                            isTerravia
                              ? 'text-stone-400 hover:text-rose-600 hover:bg-rose-50'
                              : 'text-gray-500 hover:text-rose-400 hover:bg-rose-500/10'
                          }`}
                          title="Eliminar sesión de Firestore y memoria local"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <ChevronRight className={`w-4 h-4 ${
                        isCurrent
                          ? isTerravia ? 'text-[#2D5A27]' : 'text-emerald-400'
                          : isTerravia ? 'text-stone-400' : 'text-gray-500'
                      }`} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className={`p-3 border-t flex items-center justify-between gap-2 ${
        isTerravia
          ? 'border-[#E2DDD3] bg-[#F5F0E6]'
          : 'border-slate-800 bg-slate-900/80'
      }`}>
        <button
          onClick={handleExport}
          className={`flex-1 py-2 px-3 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 border transition ${
            isTerravia
              ? 'bg-white hover:bg-stone-100 text-[#163326] border-[#D9D0C1]'
              : 'bg-slate-800 hover:bg-slate-700 text-gray-200 border-slate-700'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          {copiedNotification ? '¡Descargado!' : 'Exportar Registro TXT'}
        </button>

        <button
          onClick={onClearMemory}
          className={`py-2 px-3 rounded-xl font-medium text-xs flex items-center gap-1.5 border transition cursor-pointer ${
            isTerravia
              ? 'bg-rose-100/80 hover:bg-rose-100 text-rose-800 border-rose-300'
              : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30'
          }`}
          title="Liberar memoria del servidor y del navegador (Ciclo 24h)"
        >
          <Trash2 className="w-3.5 h-3.5" /> 🧹 Liberar Memoria (24h)
        </button>
      </div>
    </div>
  );
};
