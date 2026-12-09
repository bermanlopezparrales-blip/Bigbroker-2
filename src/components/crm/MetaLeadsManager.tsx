import React, { useState, useEffect } from 'react';
import {
  Download,
  AlertTriangle,
  MessageSquare,
  Phone,
  User,
  Home,
  DollarSign,
  Filter,
  RefreshCcw,
  Plus,
  Radio,
  Trash2,
  Check,
  X,
  Sparkles,
  Activity,
} from 'lucide-react';
import {
  MetaLead,
  CrmAlert,
  subscribeMetaLeads,
  addMetaLead,
  deleteMetaLead,
  exportAndResetMetaLeads,
  MAX_META_LEADS_CAPACITY,
} from '../../services/metaLeadsService';

interface MetaLeadsManagerProps {
  onViewActivityLog?: (leadId: string) => void;
}

export function MetaLeadsManager({ onViewActivityLog }: MetaLeadsManagerProps = {}) {
  const [leads, setLeads] = useState<MetaLead[]>([]);
  const [alerts, setAlerts] = useState<CrmAlert[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filterType, setFilterType] = useState('ALL');
  const [isLiveConnected, setIsLiveConnected] = useState(true);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New lead form state
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadCanal, setNewLeadCanal] = useState<'whatsapp' | 'messenger'>('whatsapp');
  const [newLeadClasificacion, setNewLeadClasificacion] = useState<'frio' | 'tibio' | 'caliente' | 'comprador' | 'inversionista'>('caliente');
  const [newLeadPropiedad, setNewLeadPropiedad] = useState('');
  const [newLeadZona, setNewLeadZona] = useState('');
  const [newLeadPresupuesto, setNewLeadPresupuesto] = useState('');
  const [newLeadNotas, setNewLeadNotas] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeMetaLeads((liveLeads) => {
      setLeads(liveLeads);
      setIsLoading(false);
      setIsLiveConnected(true);

      // Check capacity alert
      if (liveLeads.length >= 4950) {
        setAlerts([
          {
            id: 1,
            tipo_alerta: 'LIMITE_5000',
            mensaje: 'Límite de capacidad próximo a 5,000 leads en la tabla activa.',
            activa: true,
          },
        ]);
      } else {
        setAlerts([]);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadName.trim() || !newLeadPhone.trim()) {
      showToast('Por favor ingrese nombre y teléfono del lead.');
      return;
    }

    setIsSubmitting(true);
    try {
      await addMetaLead({
        nombre: newLeadName.trim(),
        telefono_o_id_messenger: newLeadPhone.trim(),
        canal_origen: newLeadCanal,
        clasificacion: newLeadClasificacion,
        tipo_propiedad_buscada: newLeadPropiedad.trim() || null,
        zona_interes: newLeadZona.trim() || null,
        presupuesto_maximo: newLeadPresupuesto.trim() || null,
        moneda_presupuesto: 'USD',
        notas: newLeadNotas.trim() || undefined,
      });

      // Reset form
      setNewLeadName('');
      setNewLeadPhone('');
      setNewLeadPropiedad('');
      setNewLeadZona('');
      setNewLeadPresupuesto('');
      setNewLeadNotas('');
      setShowNewLeadModal(false);
      showToast('Lead registrado y sincronizado en Firestore en tiempo real para todos los usuarios.');
    } catch (err) {
      console.error('Error creando lead:', err);
      showToast('Error guardando lead en Firestore.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmExport = async () => {
    try {
      const csvContent = await exportAndResetMetaLeads(leads);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `terravia_meta_leads_backup_${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setShowExportModal(false);
      showToast('Contactos exportados a CSV y tabla reiniciada en Firestore.');
    } catch (err) {
      console.error('Error exportando leads:', err);
      showToast('Error exportando leads.');
    }
  };

  const handleDeleteLead = async (id: string, name: string) => {
    try {
      await deleteMetaLead(id);
      showToast(`Lead "${name}" eliminado de Firestore.`);
    } catch (err) {
      console.error('Error eliminando lead:', err);
      showToast('Error eliminando lead.');
    }
  };

  const filteredLeads = leads.filter(
    (l) => filterType === 'ALL' || l.clasificacion === filterType.toLowerCase()
  );
  const hasCapacityAlert = alerts.some((a) => a.tipo_alerta === 'LIMITE_5000');

  return (
    <div className="space-y-6" id="meta-leads-manager-view">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#C5A880] text-slate-950 px-4 py-2.5 rounded-xl shadow-2xl font-semibold text-xs flex items-center gap-2 border border-[#E5D5B8] animate-in fade-in slide-in-from-top-2">
          <Sparkles className="w-4 h-4 text-slate-900" />
          {toastMessage}
        </div>
      )}

      {/* Header y Sincronización Firestore */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-[#141414] border border-white/10 rounded-2xl p-5 shadow-lg">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-6 h-6 text-[#C5A880]" />
              Leads Meta Ads & WhatsApp
            </h2>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-medium">
              <Radio className="w-3 h-3 animate-pulse text-emerald-400" />
              <span>Firestore Real-Time Sync</span>
            </div>
          </div>
          <p className="text-slate-400 text-sm mt-1.5">
            Base de datos compartida multicanal. Capacidad: <span className="text-white font-semibold">{leads.length}</span> / {MAX_META_LEADS_CAPACITY.toLocaleString()} contactos activos guardados en la nube.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowNewLeadModal(true)}
            className="bg-gradient-to-r from-[#C5A880] to-[#E5D5B8] text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 hover:brightness-110 shadow-lg shadow-[#C5A880]/15 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ingresar Lead Manual
          </button>

          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className={`px-4 py-2.5 rounded-xl font-medium text-xs flex items-center gap-2 transition cursor-pointer border ${
              hasCapacityAlert
                ? 'bg-red-500/20 text-red-400 border-red-500/50 hover:bg-red-500/30 animate-pulse'
                : 'bg-slate-800 text-slate-300 border-white/10 hover:bg-slate-700'
            }`}
          >
            {hasCapacityAlert ? <AlertTriangle className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            {hasCapacityAlert ? 'Límite: Exportar & Reiniciar' : 'Exportar CSV'}
          </button>
        </div>
      </div>

      {/* Alerta Visual de Capacidad */}
      {hasCapacityAlert && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex gap-4 items-start">
          <AlertTriangle className="w-6 h-6 text-red-500 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-red-400 font-bold text-sm">¡Límite de la tabla activa próximo a 5,000 contactos!</h4>
            <p className="text-red-400/80 text-xs mt-1 leading-relaxed">
              La base de datos compartida ha alcanzado {leads.length} registros. Haz clic en "Exportar CSV" para descargar un respaldo completo e iniciar un nuevo ciclo limpio.
            </p>
          </div>
        </div>
      )}

      {/* Filtros por Clasificación */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
        {['ALL', 'CALIENTE', 'COMPRADOR', 'TIBIO', 'INVERSIONISTA', 'FRIO'].map((type) => (
          <button
            key={type}
            onClick={() => setFilterType(type)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              filterType === type
                ? 'bg-[#C5A880] text-slate-950 shadow-sm'
                : 'bg-slate-900 text-slate-400 hover:bg-slate-800 border border-white/10'
            }`}
          >
            {type === 'ALL' ? `Todos (${leads.length})` : type}
          </button>
        ))}
      </div>

      {/* Tabla de Leads */}
      <div className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950 text-slate-400 border-b border-white/10 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4 font-semibold">Contacto & Canal</th>
                <th className="px-6 py-4 font-semibold">Clasificación</th>
                <th className="px-6 py-4 font-semibold">Propiedad / Zona</th>
                <th className="px-6 py-4 font-semibold">Presupuesto</th>
                <th className="px-6 py-4 font-semibold">Notas del Lead</th>
                <th className="px-6 py-4 font-semibold text-right">Actualización</th>
                <th className="px-4 py-4 font-semibold text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredLeads.map((lead) => (
                <tr key={lead.id} className="hover:bg-white/5 transition group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-[#C5A880]" />
                      </div>
                      <div>
                        <div className="font-semibold text-white text-sm">{lead.nombre || 'Contacto Sin Nombre'}</div>
                        <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-[#C5A880]" />
                          <span>{lead.telefono_o_id_messenger}</span>
                          <span className="ml-1 bg-white/10 text-slate-300 px-1.5 py-0.2 rounded text-[10px] uppercase font-mono">
                            {lead.canal_origen}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        lead.clasificacion === 'caliente' || lead.clasificacion === 'comprador'
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : lead.clasificacion === 'tibio' || lead.clasificacion === 'inversionista'
                          ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                          : 'bg-slate-800 text-slate-400 border-white/10'
                      }`}
                    >
                      {lead.clasificacion}
                    </span>
                  </td>

                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-0.5">
                      {lead.tipo_propiedad_buscada ? (
                        <div className="flex items-center gap-1.5 text-xs text-slate-200 font-medium">
                          <Home className="w-3.5 h-3.5 text-[#C5A880] shrink-0" />
                          <span>{lead.tipo_propiedad_buscada}</span>
                        </div>
                      ) : (
                        <span className="text-slate-600 text-xs">- No detectado -</span>
                      )}
                      {lead.zona_interes && (
                        <div className="text-xs text-slate-400 ml-5">{lead.zona_interes}</div>
                      )}
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    {lead.presupuesto_maximo ? (
                      <div className="flex items-center gap-1 text-emerald-400 font-medium text-xs">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                        <span>${Number(lead.presupuesto_maximo).toLocaleString()} USD</span>
                      </div>
                    ) : (
                      <span className="text-slate-600 text-xs">Sin especificar</span>
                    )}
                  </td>

                  <td className="px-6 py-4 max-w-xs">
                    <p className="text-xs text-slate-400 line-clamp-2" title={lead.notas || ''}>
                      {lead.notas || <span className="text-slate-600 italic">Sin notas adicionales</span>}
                    </p>
                  </td>

                  <td className="px-6 py-4 text-right text-slate-500 text-xs whitespace-nowrap">
                    <div>{new Date(lead.fecha_actualizacion).toLocaleDateString()}</div>
                    <div className="text-[11px] text-slate-600">
                      {new Date(lead.fecha_actualizacion).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </td>

                  <td className="px-4 py-4 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {onViewActivityLog && (
                        <button
                          type="button"
                          onClick={() => onViewActivityLog(lead.id)}
                          title="Ver Bitácora de Actividad (mensajes_conversacion)"
                          className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition"
                        >
                          <Activity className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteLead(lead.id, lead.nombre)}
                        title="Eliminar de Firestore"
                        className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredLeads.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-2">
                      <Filter className="w-8 h-8 text-slate-700" />
                      <p className="text-sm">No se encontraron leads con esta clasificación en Firestore.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Ingresar Nuevo Lead */}
      {showNewLeadModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181818] border border-white/10 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#C5A880]" />
                Registrar Lead en Firestore
              </h3>
              <button
                type="button"
                onClick={() => setShowNewLeadModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Nombre Completo *</label>
                  <input
                    type="text"
                    required
                    value={newLeadName}
                    onChange={(e) => setNewLeadName(e.target.value)}
                    placeholder="Ej. Mauricio Castro"
                    className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-white text-xs focus:border-[#C5A880] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Teléfono o WhatsApp *</label>
                  <input
                    type="text"
                    required
                    value={newLeadPhone}
                    onChange={(e) => setNewLeadPhone(e.target.value)}
                    placeholder="+506 8888-0000"
                    className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-white text-xs focus:border-[#C5A880] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Canal de Origen</label>
                  <select
                    value={newLeadCanal}
                    onChange={(e) => setNewLeadCanal(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-white text-xs focus:border-[#C5A880] outline-none"
                  >
                    <option value="whatsapp">WhatsApp Inmobiliario</option>
                    <option value="messenger">Facebook Messenger / Marketplace</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Clasificación Comercial</label>
                  <select
                    value={newLeadClasificacion}
                    onChange={(e) => setNewLeadClasificacion(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-white text-xs focus:border-[#C5A880] outline-none"
                  >
                    <option value="caliente">Caliente (Cita / Listo para comprar)</option>
                    <option value="comprador">Comprador Precalificado</option>
                    <option value="inversionista">Inversionista</option>
                    <option value="tibio">Tibio (En perfilamiento)</option>
                    <option value="frio">Frío (Consulta inicial)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Tipo Propiedad Buscada</label>
                  <input
                    type="text"
                    value={newLeadPropiedad}
                    onChange={(e) => setNewLeadPropiedad(e.target.value)}
                    placeholder="Ej. Casa en condominio, Lote"
                    className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-white text-xs focus:border-[#C5A880] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Presupuesto Estimado ($ USD)</label>
                  <input
                    type="number"
                    value={newLeadPresupuesto}
                    onChange={(e) => setNewLeadPresupuesto(e.target.value)}
                    placeholder="350000"
                    className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-white text-xs focus:border-[#C5A880] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Zona de Interés</label>
                <input
                  type="text"
                  value={newLeadZona}
                  onChange={(e) => setNewLeadZona(e.target.value)}
                  placeholder="Ej. Santa Ana, Guachipelín, Escazú"
                  className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-white text-xs focus:border-[#C5A880] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Notas y Requerimientos del Lead</label>
                <textarea
                  rows={3}
                  value={newLeadNotas}
                  onChange={(e) => setNewLeadNotas(e.target.value)}
                  placeholder="Detalles sobre crédito bancario, plazo de mudanza, amenidades requeridas..."
                  className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-xl text-white text-xs focus:border-[#C5A880] outline-none resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowNewLeadModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs hover:bg-slate-700 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-gradient-to-r from-[#C5A880] to-[#E5D5B8] text-slate-950 font-bold rounded-xl text-xs hover:brightness-110 transition flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  {isSubmitting ? 'Guardando...' : 'Guardar y Sincronizar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmación de Exportación & Reinicio */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181818] border border-white/10 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Download className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Exportar y Respaldar Leads</h3>
                <p className="text-xs text-slate-400">Descarga de archivo CSV para Excel y auditoría</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Esta acción descargará un archivo CSV con todos los <strong>{leads.length}</strong> contactos actuales en Firestore. Al confirmar, se liberará espacio en la base de datos para nuevos leads.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs hover:bg-slate-700 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmExport}
                className="px-4 py-2 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs hover:bg-amber-400 transition flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Descargar CSV y Continuar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
