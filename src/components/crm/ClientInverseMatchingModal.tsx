import React, { useState, useMemo } from 'react';
import {
  X,
  Sparkles,
  Send,
  UserCheck,
  CheckCircle2,
  DollarSign,
  MapPin,
  BedDouble,
  Bath,
  Maximize2,
  ExternalLink,
  MessageCircle,
  Search,
  Filter,
  ArrowRight,
  ShieldCheck,
  Check,
  Building,
  SlidersHorizontal,
} from 'lucide-react';
import { Property, ClientRecord, ClientWhatsAppLog } from '../../types';
import { findMatchingPropertiesForClient, InversePropertyMatchResult } from '../../services/smartMatchingService';
import { buildWhatsAppUrl } from '../../utils/phoneUtils';

interface ClientInverseMatchingModalProps {
  isOpen: boolean;
  client: ClientRecord | null;
  propertiesList: Property[];
  onClose: () => void;
  onLinkProperty?: (client: ClientRecord, property: Property) => void;
  onSelectPropertyDetail?: (property: Property) => void;
  onRecordWhatsAppDispatch?: (client: ClientRecord, log: ClientWhatsAppLog) => void;
}

export const ClientInverseMatchingModal: React.FC<ClientInverseMatchingModalProps> = ({
  isOpen,
  client,
  propertiesList,
  onClose,
  onLinkProperty,
  onSelectPropertyDetail,
  onRecordWhatsAppDispatch,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'high' | 'within_budget'>('all');
  const [justDispatchedPropId, setJustDispatchedPropId] = useState<string | null>(null);

  // Calcular matching inverso en tiempo real
  const matches = useMemo(() => {
    if (!client) return [];
    return findMatchingPropertiesForClient(client, propertiesList);
  }, [client, propertiesList]);

  const filteredMatches = useMemo(() => {
    return matches.filter((item) => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const p = item.property;
        const matchText =
          p.title.toLowerCase().includes(term) ||
          p.ref.toLowerCase().includes(term) ||
          p.location.toLowerCase().includes(term) ||
          p.zone.toLowerCase().includes(term) ||
          (p.category && p.category.toLowerCase().includes(term));
        if (!matchText) return false;
      }

      if (filterMode === 'high') return item.isHighMatch;
      if (filterMode === 'within_budget') return item.withinBudget;
      return true;
    });
  }, [matches, searchTerm, filterMode]);

  if (!isOpen || !client) return null;

  const handleSendWhatsApp = (item: InversePropertyMatchResult) => {
    const rawPhone = client.telefono || '';
    const cleanPhone = rawPhone.replace(/\D/g, '');
    const url = buildWhatsAppUrl(cleanPhone, item.whatsappMessage);

    window.open(url, '_blank');

    if (onRecordWhatsAppDispatch) {
      onRecordWhatsAppDispatch(client, {
        id: `dispatch-${Date.now()}`,
        propertyId: item.property.id,
        propertyRef: item.property.ref,
        propertyTitle: item.property.title,
        timestamp: new Date().toISOString(),
        tipoEnvio: 'FICHA_PROPIEDAD',
        destinatarioNombre: client.nombre,
        destinatarioTelefono: client.telefono,
        resumen: `Enviada recomendación inversa (${item.score}% match)`,
      });
    }

    setJustDispatchedPropId(item.property.id);
    setTimeout(() => setJustDispatchedPropId(null), 3000);
  };

  const isBroker = client.categoria === 'ASESOR_INMOBILIARIO' || client.esAsesorExterno || client.rolContacto === 'ASESOR_COMISION';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#0A0A0A] rounded-2xl max-w-4xl w-full h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-white/10 text-[#E0E0E0]">
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-[#050505] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#D4AF37]">
                  Submódulo Inverso de Cruce Inteligente
                </span>
                <span
                  className={`text-[9px] font-bold px-2 py-0.2 rounded-full border ${
                    isBroker
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                      : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                  }`}
                >
                  {isBroker ? '🤝 Corredor / Colega' : '👤 Cliente Final'}
                </span>
              </div>
              <h3 className="font-serif-luxury text-lg sm:text-xl font-light text-white mt-0.5">
                Propiedades Recomendadas para {client.nombre}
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

        {/* Tarjeta Resumen de Requerimientos Guardados del Cliente */}
        <div className="bg-[#070707] px-4 py-3 border-b border-white/5 shrink-0 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 text-white/70">
              <Building className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span className="font-semibold text-white">{client.tipoPropiedad || 'Cualquier Inmueble'}</span>
            </div>

            {client.zonaDeseada && (
              <div className="flex items-center gap-1.5 text-white/70">
                <MapPin className="w-3.5 h-3.5 text-[#00FF88]" />
                <span>Zona: <strong className="text-white">{client.zonaDeseada}</strong></span>
              </div>
            )}

            {client.presupuesto && (
              <div className="flex items-center gap-1.5 text-white/70">
                <DollarSign className="w-3.5 h-3.5 text-[#00FF88]" />
                <span>Presupuesto: <strong className="text-[#00FF88] font-mono">${client.presupuesto.toLocaleString()} USD</strong></span>
              </div>
            )}

            {(client.habitacionesReq || client.banosReq) && (
              <div className="flex items-center gap-1.5 text-white/70">
                <BedDouble className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{client.habitacionesReq || '-'} Hab · {client.banosReq || '-'} Baños</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-white/40 font-mono">
              {matches.filter((m) => m.isHighMatch).length} opciones con alta afinidad
            </span>
          </div>
        </div>

        {/* Filtros Rápidos y Buscador */}
        <div className="p-3 bg-[#050505] border-b border-white/5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap ${
                filterMode === 'all'
                  ? 'bg-[#D4AF37] text-black font-bold'
                  : 'bg-white/5 text-white/60 hover:text-white'
              }`}
            >
              Todas ({matches.length})
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('high')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                filterMode === 'high'
                  ? 'bg-[#00FF88] text-black font-bold'
                  : 'bg-white/5 text-white/60 hover:text-white'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Alta Afinidad ({matches.filter((m) => m.isHighMatch).length})</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('within_budget')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap ${
                filterMode === 'within_budget'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'bg-white/5 text-white/60 hover:text-white'
              }`}
            >
              Dentro de Presupuesto ({matches.filter((m) => m.withinBudget).length})
            </button>
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por título, ref, ubicación..."
              className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-white/30 focus:border-[#D4AF37] outline-none"
            />
          </div>
        </div>

        {/* Lista de Propiedades Recomendadas (Matching Inverso) */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredMatches.length === 0 ? (
            <div className="text-center py-12 space-y-2 text-white/40">
              <Building className="w-10 h-10 mx-auto opacity-30" />
              <p className="text-sm">No se encontraron propiedades que coincidan con estos filtros.</p>
              <p className="text-xs text-white/30">Prueba ajustando el presupuesto o la zona en la ficha del cliente.</p>
            </div>
          ) : (
            filteredMatches.map((item) => {
              const { property, score, reasons, isHighMatch, withinBudget } = item;
              const isLinked = client.propertyId === property.id;
              const isDispatched = justDispatchedPropId === property.id;

              return (
                <div
                  key={`inv-${property.id}`}
                  className={`p-3.5 sm:p-4 rounded-xl border transition-all flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between ${
                    isHighMatch
                      ? 'bg-gradient-to-r from-[#D4AF37]/5 via-white/[0.02] to-transparent border-[#D4AF37]/30 hover:border-[#D4AF37]'
                      : 'bg-[#050505] border-white/10 hover:border-white/20'
                  }`}
                >
                  {/* Imagen y Datos Principales */}
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden bg-black/40 border border-white/10 shrink-0 relative">
                      <img
                        src={property.imageUrl}
                        alt={property.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1 left-1 text-[8px] bg-black/70 text-white font-mono px-1 rounded">
                        {property.ref}
                      </span>
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Score Match Badge */}
                        <span
                          className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded-full flex items-center gap-1 border ${
                            score >= 85
                              ? 'bg-[#00FF88]/20 text-[#00FF88] border-[#00FF88]/40'
                              : score >= 65
                              ? 'bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/40'
                              : 'bg-white/10 text-white/70 border-white/15'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{score}% Match</span>
                        </span>

                        <span className="text-[10px] bg-white/5 border border-white/10 text-white/70 px-2 py-0.5 rounded">
                          {property.category}
                        </span>

                        {isLinked && (
                          <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded font-semibold flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Casa Vinculada</span>
                          </span>
                        )}
                      </div>

                      <h4 className="font-serif-luxury text-sm font-semibold text-white truncate">
                        {property.title}
                      </h4>

                      <div className="flex items-center gap-2 text-[11px] text-white/60">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#D4AF37]" />
                          <span>{property.location} ({property.zone})</span>
                        </span>
                        <span>•</span>
                        <span className="font-serif-luxury text-[#00FF88] font-bold text-xs">
                          ${property.priceUsd ? property.priceUsd.toLocaleString() : 'N/D'} USD
                        </span>
                      </div>

                      {/* Razones de Match */}
                      <div className="flex items-center gap-1 flex-wrap pt-0.5">
                        {reasons.slice(0, 3).map((r, i) => (
                          <span
                            key={i}
                            className="text-[9px] bg-white/[0.04] text-white/70 px-1.5 py-0.5 rounded border border-white/5"
                          >
                            ✓ {r}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Acciones de la Propiedad */}
                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5">
                    {onSelectPropertyDetail && (
                      <button
                        type="button"
                        onClick={() => onSelectPropertyDetail(property)}
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10 transition cursor-pointer"
                        title="Ver Ficha y Expediente Completo"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    )}

                    {onLinkProperty && (
                      <button
                        type="button"
                        onClick={() => onLinkProperty(client, property)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                          isLinked
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : 'bg-white/5 hover:bg-white/10 text-white border-white/10'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>{isLinked ? 'Vinculada' : 'Vincular'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSendWhatsApp(item)}
                      className={`flex-1 sm:flex-none px-4 py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer ${
                        isDispatched
                          ? 'bg-[#00FF88] text-black scale-95'
                          : 'bg-[#25D366] hover:bg-[#1EBE5D] text-black'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4 fill-current" />
                      <span>{isDispatched ? '¡Enviado!' : 'WhatsApp'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
