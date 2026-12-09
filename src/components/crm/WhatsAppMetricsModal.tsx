import React, { useState, useMemo } from 'react';
import {
  X,
  MessageCircle,
  TrendingUp,
  Send,
  Calendar,
  User,
  Phone,
  FileText,
  Search,
  CheckCircle2,
  Building,
  ShieldCheck,
  Filter,
  BarChart3,
  ExternalLink,
} from 'lucide-react';
import { ClientRecord, ClientWhatsAppLog } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';

interface WhatsAppMetricsModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: ClientRecord[];
}

interface AggregatedLog extends ClientWhatsAppLog {
  clientId: string;
  clientNombre: string;
  clientCategoria?: string;
}

export const WhatsAppMetricsModal: React.FC<WhatsAppMetricsModalProps> = ({
  isOpen,
  onClose,
  clients,
}) => {
  const { settings } = useAgencySettings();
  const agencyName = settings?.agencyName || 'Agencia Inmobiliaria';
  const defaultAdvisor = settings?.agents?.[0]?.name || 'Asesor Principal';

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'TODOS' | 'FICHA_PROPIEDAD' | 'REQUERIMIENTO_TECNICO' | 'EXPEDIENTE_BANCARIO'>('TODOS');
  const [filterAsesor, setFilterAsesor] = useState<string>('TODOS');

  // Recopilar todos los envíos de todos los clientes
  const allLogs: AggregatedLog[] = useMemo(() => {
    const list: AggregatedLog[] = [];
    clients.forEach((c) => {
      if (c.historialEnviosPropiedades && c.historialEnviosPropiedades.length > 0) {
        c.historialEnviosPropiedades.forEach((log) => {
          list.push({
            ...log,
            clientId: c.id,
            clientNombre: c.nombre,
            clientCategoria: c.categoria,
          });
        });
      }
    });

    // Ordenar de más reciente a más antiguo
    list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return list;
  }, [clients]);

  // Contadores & Métricas
  const totalEnvios = allLogs.length;
  const fichasCount = allLogs.filter((l) => l.tipoEnvio === 'FICHA_PROPIEDAD' || !l.tipoEnvio).length;
  const requerimientosCount = allLogs.filter((l) => l.tipoEnvio === 'REQUERIMIENTO_TECNICO').length;
  const expedientesBancariosCount = allLogs.filter((l) => l.tipoEnvio === 'EXPEDIENTE_BANCARIO').length;

  const advisorStats = useMemo(() => {
    const counts: Record<string, number> = {};
    allLogs.forEach((l) => {
      const name = l.asesor || defaultAdvisor;
      counts[name] = (counts[name] || 0) + 1;
    });
    (settings?.agents || []).forEach((ag) => {
      if (!(ag.name in counts)) {
        counts[ag.name] = 0;
      }
    });
    return Object.entries(counts);
  }, [allLogs, settings?.agents, defaultAdvisor]);

  // Filtrado
  const filteredLogs = useMemo(() => {
    return allLogs.filter((log) => {
      // Filtro tipo
      if (filterType !== 'TODOS') {
        const type = log.tipoEnvio || 'FICHA_PROPIEDAD';
        if (type !== filterType) return false;
      }
      // Filtro asesor
      if (filterAsesor !== 'TODOS') {
        const logAsesor = log.asesor || defaultAdvisor;
        if (!logAsesor.toLowerCase().includes(filterAsesor.toLowerCase())) {
          return false;
        }
      }
      // Búsqueda de texto
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const textToMatch = `${log.clientNombre} ${log.destinatarioNombre || ''} ${log.destinatarioTelefono || ''} ${log.propertyTitle || ''} ${log.resumen || ''}`.toLowerCase();
        if (!textToMatch.includes(term)) return false;
      }
      return true;
    });
  }, [allLogs, filterType, filterAsesor, searchTerm, defaultAdvisor]);

  const getTipoBadge = (tipo?: string) => {
    switch (tipo) {
      case 'REQUERIMIENTO_TECNICO':
        return {
          label: 'Requerimiento a Colega',
          cls: 'bg-blue-500/15 text-blue-300 border border-blue-500/30',
        };
      case 'EXPEDIENTE_BANCARIO':
        return {
          label: 'Expediente Mesa Bancaria',
          cls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
        };
      case 'FICHA_PROPIEDAD':
      default:
        return {
          label: 'Ficha de Propiedad',
          cls: 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30',
        };
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#0A0A0A] rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-[0_20px_60px_rgba(0,0,0,0.95)] border border-white/10 text-[#E0E0E0] relative flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0A0A0A]/95 backdrop-blur-md px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#00FF88]/15 border border-[#00FF88]/30 flex items-center justify-center text-[#00FF88]">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#D4AF37] block">
                Auditoría & CRM Analytics
              </span>
              <h3 className="font-serif-luxury text-lg font-light text-white flex items-center gap-2">
                <span>Historial & Métricas de Envíos por WhatsApp</span>
                <span className="text-xs bg-white/10 text-white/70 px-2 py-0.5 rounded-full font-mono font-normal">
                  {totalEnvios} envíos
                </span>
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 text-xs">
          {/* Top KPI Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#050505] p-3 rounded-xl border border-white/10">
              <span className="text-[10px] uppercase tracking-wider text-white/50 block mb-1">
                Total Envíos WhatsApp
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-serif-luxury text-2xl font-bold text-white font-mono">
                  {totalEnvios}
                </span>
                <span className="text-[10px] text-[#00FF88]">100% activos</span>
              </div>
              <span className="text-[9px] text-white/40 block mt-1">Registrados en el CRM</span>
            </div>

            <div className="bg-[#050505] p-3 rounded-xl border border-[#D4AF37]/25">
              <span className="text-[10px] uppercase tracking-wider text-[#D4AF37] block mb-1">
                Fichas de Propiedades
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-serif-luxury text-2xl font-bold text-[#D4AF37] font-mono">
                  {fichasCount}
                </span>
                <span className="text-[10px] text-white/40">a clientes</span>
              </div>
              <span className="text-[9px] text-white/40 block mt-1">Opciones compartidas</span>
            </div>

            <div className="bg-[#050505] p-3 rounded-xl border border-blue-500/25">
              <span className="text-[10px] uppercase tracking-wider text-blue-400 block mb-1">
                Requerimientos a Colegas
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-serif-luxury text-2xl font-bold text-blue-300 font-mono">
                  {requerimientosCount}
                </span>
                <span className="text-[10px] text-white/40">MLS / Co-broker</span>
              </div>
              <span className="text-[9px] text-white/40 block mt-1">Búsquedas en red</span>
            </div>

            <div className="bg-[#050505] p-3 rounded-xl border border-emerald-500/25">
              <span className="text-[10px] uppercase tracking-wider text-emerald-400 block mb-1">
                Expedientes Bancarios
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-serif-luxury text-2xl font-bold text-emerald-300 font-mono">
                  {expedientesBancariosCount}
                </span>
                <span className="text-[10px] text-white/40">Mesa Bancaria</span>
              </div>
              <span className="text-[9px] text-white/40 block mt-1">BAC, BNCR, BCR</span>
            </div>
          </div>

          {/* Desglose por Asesor */}
          <div className="bg-[#050505] p-3.5 rounded-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#D4AF37]" />
              <span className="text-[11px] font-semibold text-white">Desglose de Despachos por Asesor:</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {advisorStats.map(([advName, count], idx) => (
                <div key={advName} className="flex items-center gap-1.5 bg-[#0A0A0A] px-2.5 py-1 rounded-lg border border-white/10">
                  <span className="text-white/60 text-[11px]">{advName}:</span>
                  <span className={`font-bold font-mono text-xs ${idx === 0 ? 'text-[#D4AF37]' : 'text-emerald-400'}`}>
                    {count} envíos
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por cliente, destinatario, teléfono o resumen..."
                className="w-full pl-9 pr-3 py-2 bg-[#050505] border border-white/10 rounded-lg text-white text-xs outline-none focus:border-[#D4AF37]"
              />
            </div>

            {/* Filter buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'TODOS', label: 'Todos' },
                  { id: 'FICHA_PROPIEDAD', label: 'Fichas' },
                  { id: 'REQUERIMIENTO_TECNICO', label: 'Requerimientos' },
                  { id: 'EXPEDIENTE_BANCARIO', label: 'Mesa Bancaria' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterType(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                    filterType === f.id
                      ? 'bg-[#D4AF37] text-black font-bold'
                      : 'bg-[#050505] text-white/60 hover:text-white border border-white/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* History Activity List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-white/50 text-[11px] px-1">
              <span>Registro de Actividad ({filteredLogs.length} resultados)</span>
              <span>Cronológico (Más reciente primero)</span>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="text-center py-10 bg-[#050505] rounded-xl border border-white/10 text-white/40 space-y-2">
                <MessageCircle className="w-8 h-8 mx-auto text-white/20" />
                <p>No se encontraron registros de envíos con los filtros actuales.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {filteredLogs.map((log, index) => {
                  const badge = getTipoBadge(log.tipoEnvio);
                  const dateStr = new Date(log.timestamp).toLocaleDateString('es-CR', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={log.id || `log-${index}`}
                      className="p-3 bg-[#050505] rounded-xl border border-white/10 hover:border-white/20 transition space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${badge.cls}`}>
                            {badge.label}
                          </span>
                          <span className="font-semibold text-white text-xs">
                            {log.propertyTitle || 'Gestión CRM'}
                          </span>
                        </div>

                        <span className="text-[10px] text-white/40 font-mono flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-white/30" />
                          {dateStr}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-white/70 bg-[#0A0A0A] p-2 rounded-lg border border-white/5">
                        <div>
                          <span className="text-[10px] text-white/40 block">Cliente Asociado:</span>
                          <span className="font-medium text-white">{log.clientNombre}</span>
                        </div>

                        <div>
                          <span className="text-[10px] text-white/40 block">Destinatario WhatsApp:</span>
                          <span className="text-[#00FF88] font-mono">
                            {log.destinatarioNombre || log.clientNombre} ({log.destinatarioTelefono || 'Tel precargado'})
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-white/40 block">Asesor Emisor:</span>
                          <span className="text-[#D4AF37]">{log.asesor || defaultAdvisor}</span>
                        </div>
                      </div>

                      {log.resumen && (
                        <p className="text-[11px] text-white/60 italic bg-black/20 p-1.5 rounded">
                          "{log.resumen}"
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 z-10 bg-[#0A0A0A]/95 backdrop-blur-md px-5 py-3 border-t border-white/10 flex items-center justify-between">
          <span className="text-[10px] text-white/50">
            Registro automatizado de comunicaciones oficiales de {agencyName}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
          >
            Cerrar Reporte
          </button>
        </div>
      </div>
    </div>
  );
};
