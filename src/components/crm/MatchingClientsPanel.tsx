import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Send,
  CheckCircle2,
  Clock,
  Sparkles,
  Phone,
  MessageCircle,
  Search,
  Filter,
  ArrowRight,
  ShieldCheck,
  Check,
  ExternalLink,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  UserCheck,
  Building,
  Handshake,
  DollarSign,
  Percent,
  Layers,
  Columns,
} from 'lucide-react';
import { Property, ClientRecord, PropertyDispatchLog } from '../../types';
import {
  ThirdPartyBrokerDemand,
  subscribeThirdPartyBrokerDemands,
} from '../../services/thirdPartyBrokerDemandsService';
import {
  calculatePropertyToClientMatch,
  calculatePropertyToBrokerMatch,
  generateClientPropertyPitch,
  generateBrokerSharedPitch,
  ClientMatchResult,
  BrokerMatchResult,
} from '../../services/smartMatchingService';
import { buildWhatsAppUrl } from '../../utils/phoneUtils';

interface MatchingClientsPanelProps {
  property: Property;
  clients: ClientRecord[];
  onDispatchWhatsApp: (client: ClientRecord, property: Property) => void;
  onLinkPropertyToClient?: (client: ClientRecord, property: Property) => void;
  onOpenNewClient?: () => void;
}

export const MatchingClientsPanel: React.FC<MatchingClientsPanelProps> = ({
  property,
  clients = [],
  onDispatchWhatsApp,
  onLinkPropertyToClient,
  onOpenNewClient,
}) => {
  const safeClients = Array.isArray(clients) ? clients : [];

  // Pestañas / Modos de visualización:
  // 'clients': Solo Clientes Finales
  // 'brokers': Solo Corredores / Colegas
  // 'split': Columnas lado a lado (separadas)
  const [activeChannel, setActiveChannel] = useState<'clients' | 'brokers' | 'split'>('split');
  const [filterMode, setFilterMode] = useState<'all' | 'high' | 'pending' | 'sent'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [justSentId, setJustSentId] = useState<string | null>(null);

  // Estados de Colapso / Despliegue para minimizar scroll vertical
  const [isPanelCollapsed, setIsPanelCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('crm_matching_panel_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isClientsCollapsed, setIsClientsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('crm_matching_clients_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isBrokersCollapsed, setIsBrokersCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('crm_matching_brokers_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  // Demandas de colegas y corredores externos suscritas en tiempo real
  const [thirdPartyDemands, setThirdPartyDemands] = useState<ThirdPartyBrokerDemand[]>([]);

  useEffect(() => {
    const unsub = subscribeThirdPartyBrokerDemands((list) => {
      setThirdPartyDemands(list);
    });
    return () => unsub();
  }, []);

  // 1. SEPARACIÓN ESTRICTA: Filtrar CLIENTES DIRECTOS vs CORREDORES
  const directClientsList = useMemo(() => {
    const seen = new Set<string>();
    return safeClients.filter((c) => {
      if (!c || !c.id || seen.has(c.id)) return false;
      seen.add(c.id);
      // Excluir si es asesor o colega externo
      const isBroker =
        c.categoria === 'ASESOR_INMOBILIARIO' ||
        c.rolContacto === 'ASESOR_COMISION' ||
        c.esAsesorExterno === true ||
        c.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD' ||
        c.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD';
      if (isBroker) return false;

      // Debe ser comprador o inquilino en búsqueda activa
      return (
        c.categoria === 'CLIENTE_COMPRADOR' ||
        c.categoria === 'CLIENTE_BUSCANDO_ALQUILER' ||
        c.subclasificacionComprador === 'SIN_PROPIEDAD' ||
        c.estadoSeguimiento !== 'CERRADO'
      );
    });
  }, [safeClients]);

  // 2. SEPARACIÓN ESTRICTA: Colegas de Clientes + Demandas de Terceros
  const brokerClientsList = useMemo(() => {
    return safeClients.filter((c) => {
      return (
        c.categoria === 'ASESOR_INMOBILIARIO' ||
        c.rolContacto === 'ASESOR_COMISION' ||
        c.esAsesorExterno === true ||
        c.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD' ||
        c.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD'
      );
    });
  }, [safeClients]);

  // 3. CALCULAR MATCHES PARA CLIENTES DIRECTOS (Columna 1)
  const clientMatches: ClientMatchResult[] = useMemo(() => {
    return directClientsList
      .map((client) => {
        const { score, reasons, isHighMatch, matchGrade } = calculatePropertyToClientMatch(property, client);

        const isRent = client.categoria === 'CLIENTE_BUSCANDO_ALQUILER' || property.operation === 'ALQUILER';
        const targetPrice = isRent && property.rentPriceUsd ? property.rentPriceUsd : property.priceUsd;

        const alreadyDispatched = property.historialEnvios?.find(
          (log) => log.clientId === client.id || log.clientTelefono === client.telefono
        );

        const whatsappMessage = generateClientPropertyPitch({
          client,
          property,
          score,
          reasons,
        });

        return {
          client,
          score,
          reasons,
          isHighMatch,
          matchGrade,
          alreadyDispatched,
          targetPriceUsd: targetPrice,
          tipoContacto: 'CLIENTE_FINAL' as const,
          whatsappMessage,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [directClientsList, property]);

  // 4. CALCULAR MATCHES PARA CORREDORES Y AGENCIAS COLEGAS (Columna 2)
  const brokerMatches: BrokerMatchResult[] = useMemo(() => {
    const list: BrokerMatchResult[] = [];

    // A. Demandas de Terceros registradas en el módulo de Corretaje Compartido
    thirdPartyDemands.forEach((demand) => {
      const { score, reasons, isHighMatch, matchGrade } = calculatePropertyToBrokerMatch(property, {
        tipoPropiedad: demand.tipoPropiedad,
        zonaDeseada: demand.zonaDeseada,
        presupuestoMaximoUsd: demand.presupuestoMaximoUsd,
        operacion: demand.operacion,
        detallesTecnicos: demand.detallesTecnicos,
      });

      const whatsappMessage = generateBrokerSharedPitch({
        brokerNombre: demand.corredorSolicitanteNombre,
        brokerEmpresa: demand.corredorSolicitanteEmpresa,
        property,
        score,
        comisionPactadaPct: demand.comisionCorredorSolicitantePct || 50,
      });

      const cleanPhone = (demand.corredorSolicitanteTelefono || '').replace(/\D/g, '');
      const alreadyDispatched = property.historialEnvios?.find(
        (log) => log.clientTelefono && log.clientTelefono.replace(/\D/g, '') === cleanPhone
      );

      list.push({
        demandId: demand.id,
        brokerNombre: demand.corredorSolicitanteNombre,
        brokerEmpresa: demand.corredorSolicitanteEmpresa || 'Corredor Independiente',
        brokerTelefono: demand.corredorSolicitanteTelefono,
        brokerEmail: demand.corredorSolicitanteEmail,
        score,
        reasons,
        isHighMatch,
        matchGrade,
        alreadyDispatched,
        presupuestoMaximoUsd: demand.presupuestoMaximoUsd,
        operacion: demand.operacion,
        comisionPactadaPct: demand.comisionCorredorSolicitantePct || 50,
        nuestraComisionPct: demand.nuestraComisionPct || 50,
        detallesRequerimiento: demand.descripcionRequerimiento || demand.detallesTecnicos || 'Búsqueda activa para cliente calificado',
        tipoContacto: 'CORREDOR_COLEGA',
        whatsappMessage,
      });
    });

    // B. Contactos de clientes catalogados como asesor
    brokerClientsList.forEach((c) => {
      // Evitar duplicar si ya está en thirdPartyDemands por teléfono
      const cleanPhone = (c.telefono || '').replace(/\D/g, '');
      const exists = list.some((b) => b.brokerTelefono.replace(/\D/g, '') === cleanPhone);
      if (exists) return;

      const { score, reasons, isHighMatch, matchGrade } = calculatePropertyToBrokerMatch(property, {
        tipoPropiedad: c.tipoPropiedad,
        zonaDeseada: c.zonaDeseada,
        presupuestoMaximoUsd: c.presupuesto,
        operacion: c.categoria === 'CLIENTE_BUSCANDO_ALQUILER' ? 'ALQUILER' : 'VENTA',
      });

      const comisionColega = c.comisionCompartidaPct || 50;
      const whatsappMessage = generateBrokerSharedPitch({
        brokerNombre: c.nombre,
        brokerEmpresa: c.empresaAsesor,
        property,
        score,
        comisionPactadaPct: comisionColega,
      });

      const alreadyDispatched = property.historialEnvios?.find(
        (log) => log.clientId === c.id || (log.clientTelefono && log.clientTelefono.replace(/\D/g, '') === cleanPhone)
      );

      list.push({
        demandId: `client-broker-${c.id}`,
        brokerNombre: c.nombre,
        brokerEmpresa: c.empresaAsesor || 'Agencia Aliada',
        brokerTelefono: c.telefono,
        brokerEmail: c.email,
        score,
        reasons,
        isHighMatch,
        matchGrade,
        alreadyDispatched,
        presupuestoMaximoUsd: c.presupuesto || 0,
        operacion: c.categoria === 'CLIENTE_BUSCANDO_ALQUILER' ? 'ALQUILER' : 'VENTA',
        comisionPactadaPct: comisionColega,
        nuestraComisionPct: 100 - comisionColega,
        detallesRequerimiento: c.notas || `Busca ${c.tipoPropiedad} en ${c.zonaDeseada || 'Zona de Interés'}`,
        tipoContacto: 'CORREDOR_COLEGA',
        whatsappMessage,
      });
    });

    return list.sort((a, b) => b.score - a.score);
  }, [thirdPartyDemands, brokerClientsList, property]);

  // Filtros de búsqueda y modo
  const filteredClientMatches = useMemo(() => {
    return clientMatches.filter((item) => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const match =
          item.client.nombre.toLowerCase().includes(term) ||
          item.client.telefono.includes(term) ||
          (item.client.zonaDeseada && item.client.zonaDeseada.toLowerCase().includes(term));
        if (!match) return false;
      }
      if (filterMode === 'high') return item.isHighMatch;
      if (filterMode === 'pending') return !item.alreadyDispatched;
      if (filterMode === 'sent') return !!item.alreadyDispatched;
      return true;
    });
  }, [clientMatches, searchTerm, filterMode]);

  const filteredBrokerMatches = useMemo(() => {
    return brokerMatches.filter((item) => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const match =
          item.brokerNombre.toLowerCase().includes(term) ||
          item.brokerEmpresa.toLowerCase().includes(term) ||
          item.brokerTelefono.includes(term) ||
          item.detallesRequerimiento.toLowerCase().includes(term);
        if (!match) return false;
      }
      if (filterMode === 'high') return item.isHighMatch;
      if (filterMode === 'pending') return !item.alreadyDispatched;
      if (filterMode === 'sent') return !!item.alreadyDispatched;
      return true;
    });
  }, [brokerMatches, searchTerm, filterMode]);

  const handleSendClientWhatsApp = (item: ClientMatchResult) => {
    onDispatchWhatsApp(item.client, property);
    setJustSentId(item.client.id);
    setTimeout(() => setJustSentId(null), 3000);
  };

  const handleSendBrokerWhatsApp = (item: BrokerMatchResult) => {
    const cleanPhone = item.brokerTelefono.replace(/\D/g, '');
    const url = buildWhatsAppUrl(cleanPhone, item.whatsappMessage);
    window.open(url, '_blank');

    setJustSentId(item.demandId);
    setTimeout(() => setJustSentId(null), 3000);
  };

  return (
    <section className="bg-[#0A0A0A] rounded-2xl p-4 sm:p-5 border border-white/10 shadow-lg space-y-4" id="matching-clients-panel">
      {/* Header Principal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#D4AF37]">
                Inteligencia Pericial CRM
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#00FF88] animate-pulse"></span>
            </div>
            <h3 className="font-serif-luxury text-base sm:text-lg font-medium text-white flex items-center gap-2 mt-0.5">
              <span>Cruce Inteligente Separado: Clientes vs Corredores</span>
            </h3>
            <p className="text-[11px] text-white/50">
              Evaluación independiente para {property.ref} ({property.category} en {property.zone}): Compradores directos (100% comisión) vs Colegas aliados (Comisión compartida).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {onOpenNewClient && (
            <button
              type="button"
              onClick={onOpenNewClient}
              className="px-3.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white text-xs font-semibold border border-white/15 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>+ Ingresar Cliente</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsPanelCollapsed((prev) => {
                const next = !prev;
                try {
                  localStorage.setItem('crm_matching_panel_collapsed', String(next));
                } catch {}
                return next;
              });
            }}
            className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] text-xs font-bold border border-[#D4AF37]/40 flex items-center gap-1.5 transition cursor-pointer shadow-sm"
            title={isPanelCollapsed ? 'Desplegar panel de Cruce Inteligente' : 'Ocultar panel para reducir scroll'}
          >
            {isPanelCollapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Desplegar Cruce</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Ocultar Cruce</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Si el panel completo está colapsado: barra compacta */}
      {isPanelCollapsed ? (
        <div className="bg-[#050505] rounded-xl p-3 border border-white/10 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 text-xs text-white/70">
            <span className="font-semibold text-white">Módulo Cruce Inteligente Oculto:</span>
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono text-[11px]">
              👤 {filteredClientMatches.length} Clientes Finales
            </span>
            <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono text-[11px]">
              🤝 {filteredBrokerMatches.length} Corredores Colegas
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsPanelCollapsed(false);
              try { localStorage.setItem('crm_matching_panel_collapsed', 'false'); } catch {}
            }}
            className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-black font-bold text-xs flex items-center gap-1.5 shadow-sm hover:opacity-90 transition cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Desplegar Cruce Inteligente</span>
          </button>
        </div>
      ) : (
        <>
      {/* Selector de Canales / Columnas (Requisito Clave: Separación Estricta) */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between bg-[#050505] p-2 rounded-xl border border-white/5">
        {/* Toggle de Visualización */}
        <div className="flex items-center gap-1.5 bg-[#0A0A0A] p-1 rounded-lg border border-white/10 text-xs">
          <button
            type="button"
            onClick={() => setActiveChannel('split')}
            className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              activeChannel === 'split'
                ? 'bg-[#D4AF37] text-black font-bold shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Vista 2 Columnas</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveChannel('clients')}
            className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              activeChannel === 'clients'
                ? 'bg-blue-500 text-white font-bold shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>👤 Clientes Finales ({clientMatches.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveChannel('brokers')}
            className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              activeChannel === 'brokers'
                ? 'bg-purple-500 text-white font-bold shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Handshake className="w-3.5 h-3.5" />
            <span>🤝 Corredores Colegas ({brokerMatches.length})</span>
          </button>
        </div>

        {/* Buscador */}
        <div className="relative min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-white/40" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar por nombre, zona o empresa..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#0A0A0A] border border-white/10 rounded-lg text-xs text-white focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RENDERIZADO SEPARADO: 2 COLUMNAS O PESTAÑAS INDIVIDUALES */}
      {/* ========================================================================= */}

      <div
        className={`grid gap-4 ${
          activeChannel === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {/* ===================================================================== */}
        {/* COLUMNA 1: 👤 CLIENTES POTENCIALES DIRECTOS (100% COMISIÓN) */}
        {/* ===================================================================== */}
        {(activeChannel === 'split' || activeChannel === 'clients') && (
          <div className="bg-[#050505] rounded-xl p-4 border border-blue-500/20 space-y-3.5">
            {/* Header Columna 1 */}
            <div className="flex items-center justify-between pb-2.5 border-b border-white/5 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <span>1. Clientes Finales Potenciales</span>
                    <span className="text-[9px] bg-blue-500/20 text-blue-300 px-1.5 py-0.2 rounded font-mono">
                      100% Comisión
                    </span>
                  </h4>
                  <p className="text-[10px] text-white/40">Compradores e inquilinos directos en el CRM</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono bg-white/5 border border-white/10 text-white/70 px-2 py-0.5 rounded-full">
                  {filteredClientMatches.length} Coincidencias
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsClientsCollapsed((prev) => {
                      const next = !prev;
                      try { localStorage.setItem('crm_matching_clients_collapsed', String(next)); } catch {}
                      return next;
                    });
                  }}
                  className="px-2 py-0.5 rounded bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 text-[10px] font-bold border border-blue-500/30 flex items-center gap-1 transition cursor-pointer"
                  title={isClientsCollapsed ? 'Desplegar clientes finales' : 'Ocultar clientes para reducir scroll'}
                >
                  {isClientsCollapsed ? (
                    <>
                      <ChevronDown className="w-3 h-3" />
                      <span>Desplegar</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3 h-3" />
                      <span>Ocultar</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Lista Clientes Directos */}
            {isClientsCollapsed ? (
              <div className="py-3 px-3.5 rounded-lg border border-dashed border-blue-500/20 bg-blue-950/20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-blue-300">
                  <Users className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>Clientes finales colapsados ({filteredClientMatches.length} coincidencias)</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsClientsCollapsed(false);
                    try { localStorage.setItem('crm_matching_clients_collapsed', 'false'); } catch {}
                  }}
                  className="px-2.5 py-1 rounded bg-blue-500/20 hover:bg-blue-500/30 text-blue-200 text-xs font-semibold transition cursor-pointer"
                >
                  Desplegar Clientes
                </button>
              </div>
            ) : filteredClientMatches.length === 0 ? (
              <div className="py-8 text-center text-white/40 space-y-1">
                <Users className="w-6 h-6 mx-auto opacity-30" />
                <p className="text-xs">No hay clientes finales directos que calzan con esta propiedad.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredClientMatches.map((item) => {
                  const { client, score, reasons, isHighMatch, alreadyDispatched } = item;
                  const isJustSent = justSentId === client.id;

                  return (
                    <div
                      key={`cli-${client.id}`}
                      className={`p-3 rounded-xl border transition-all space-y-2.5 ${
                        isHighMatch
                          ? 'bg-blue-950/10 border-blue-500/30 hover:border-blue-400'
                          : 'bg-[#0A0A0A] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="text-xs font-bold text-white">{client.nombre}</h5>
                            {/* Score Badge */}
                            <span
                              className={`text-[9px] font-bold font-mono px-2 py-0.2 rounded-full border ${
                                score >= 85
                                  ? 'bg-[#00FF88]/20 text-[#00FF88] border-[#00FF88]/30'
                                  : score >= 65
                                  ? 'bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/30'
                                  : 'bg-white/10 text-white/70 border-white/10'
                              }`}
                            >
                              {score}% Match
                            </span>

                            <span className="text-[9px] bg-blue-500/15 text-blue-300 border border-blue-500/30 px-1.5 py-0.2 rounded">
                              {client.categoria === 'CLIENTE_BUSCANDO_ALQUILER' ? 'Alquiler' : 'Compra'}
                            </span>
                          </div>

                          <div className="text-[10px] text-white/60 flex items-center gap-2 mt-0.5">
                            <span>📞 {client.telefono}</span>
                            {client.zonaDeseada && <span>📍 {client.zonaDeseada}</span>}
                          </div>
                        </div>

                        {client.presupuesto && (
                          <div className="text-right shrink-0">
                            <span className="text-[8px] uppercase text-white/40 block">Presupuesto</span>
                            {client.moneda === 'CRC' ? (
                              <>
                                <span className="text-xs font-serif-luxury font-bold text-[#00FF88] block">
                                  ₡{Number(client.presupuesto).toLocaleString()} CRC
                                </span>
                                <span className="text-[9px] text-white/40 font-mono block">
                                  ≈ ${Math.round(Number(client.presupuesto) / 515).toLocaleString()} USD
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="text-xs font-serif-luxury font-bold text-[#00FF88] block">
                                  ${Number(client.presupuesto).toLocaleString()} USD
                                </span>
                                <span className="text-[9px] text-white/40 font-mono block">
                                  ≈ ₡{Math.round(Number(client.presupuesto) * 515).toLocaleString()} CRC
                                </span>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Reasons */}
                      <div className="flex items-center gap-1 flex-wrap text-[9px] text-white/60">
                        {reasons.slice(0, 3).map((r, i) => (
                          <span key={i} className="bg-white/5 border border-white/5 px-1.5 py-0.2 rounded">
                            ✓ {r}
                          </span>
                        ))}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[10px]">
                        <div className="text-white/40">
                          {alreadyDispatched ? (
                            <span className="text-emerald-400">✓ Ya enviado por {alreadyDispatched.asesor}</span>
                          ) : (
                            <span>Listo para contactar</span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {onLinkPropertyToClient && (
                            <button
                              type="button"
                              onClick={() => onLinkPropertyToClient(client, property)}
                              className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 transition cursor-pointer"
                              title="Vincular formalmente al expediente"
                            >
                              Vincular
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleSendClientWhatsApp(item)}
                            className={`px-3 py-1 rounded font-bold transition flex items-center gap-1 cursor-pointer ${
                              isJustSent
                                ? 'bg-[#00FF88] text-black'
                                : 'bg-[#25D366] hover:bg-[#1EBE5D] text-black'
                            }`}
                          >
                            <MessageCircle className="w-3 h-3 fill-current" />
                            <span>{isJustSent ? '¡Enviado!' : 'WhatsApp Directo'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================== */}
        {/* COLUMNA 2: 🤝 CORREDORES COLEGAS & AGENCIAS (CORRETAJE COMPARTIDO) */}
        {/* ===================================================================== */}
        {(activeChannel === 'split' || activeChannel === 'brokers') && (
          <div className="bg-[#050505] rounded-xl p-4 border border-purple-500/20 space-y-3.5">
            {/* Header Columna 2 */}
            <div className="flex items-center justify-between pb-2.5 border-b border-white/5 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
                  <Handshake className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <span>2. Corredores Colegas & Agencias</span>
                    <span className="text-[9px] bg-purple-500/20 text-purple-300 px-1.5 py-0.2 rounded font-mono">
                      Corretaje Compartido (MLS)
                    </span>
                  </h4>
                  <p className="text-[10px] text-white/40">Demandas abiertas de colegas con split pactado</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono bg-white/5 border border-white/10 text-white/70 px-2 py-0.5 rounded-full">
                  {filteredBrokerMatches.length} Demandas Coincidentes
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsBrokersCollapsed((prev) => {
                      const next = !prev;
                      try { localStorage.setItem('crm_matching_brokers_collapsed', String(next)); } catch {}
                      return next;
                    });
                  }}
                  className="px-2 py-0.5 rounded bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 text-[10px] font-bold border border-purple-500/30 flex items-center gap-1 transition cursor-pointer"
                  title={isBrokersCollapsed ? 'Desplegar demandas de colegas' : 'Ocultar demandas para reducir scroll'}
                >
                  {isBrokersCollapsed ? (
                    <>
                      <ChevronDown className="w-3 h-3" />
                      <span>Desplegar</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3 h-3" />
                      <span>Ocultar</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Lista Corredores Colegas */}
            {isBrokersCollapsed ? (
              <div className="py-3 px-3.5 rounded-lg border border-dashed border-purple-500/20 bg-purple-950/20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-purple-300">
                  <Handshake className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>Demandas de colegas colapsadas ({filteredBrokerMatches.length} encontradas)</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsBrokersCollapsed(false);
                    try { localStorage.setItem('crm_matching_brokers_collapsed', 'false'); } catch {}
                  }}
                  className="px-2.5 py-1 rounded bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 text-xs font-semibold transition cursor-pointer"
                >
                  Desplegar Corredores
                </button>
              </div>
            ) : filteredBrokerMatches.length === 0 ? (
              <div className="py-8 text-center text-white/40 space-y-1">
                <Handshake className="w-6 h-6 mx-auto opacity-30" />
                <p className="text-xs">No hay demandas de colegas externos que calzan con esta propiedad.</p>
                <p className="text-[10px] text-white/30">Puedes registrar requerimientos de colegas en el módulo Corretaje Compartido.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredBrokerMatches.map((item) => {
                  const { demandId, brokerNombre, brokerEmpresa, brokerTelefono, score, reasons, isHighMatch, comisionPactadaPct, presupuestoMaximoUsd, detallesRequerimiento, alreadyDispatched } = item;
                  const isJustSent = justSentId === demandId;

                  return (
                    <div
                      key={`brk-${demandId}`}
                      className={`p-3 rounded-xl border transition-all space-y-2.5 ${
                        isHighMatch
                          ? 'bg-purple-950/10 border-purple-500/30 hover:border-purple-400'
                          : 'bg-[#0A0A0A] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="text-xs font-bold text-white">{brokerNombre}</h5>

                            {/* Score Colega Badge */}
                            <span
                              className={`text-[9px] font-bold font-mono px-2 py-0.2 rounded-full border ${
                                score >= 85
                                  ? 'bg-[#00FF88]/20 text-[#00FF88] border-[#00FF88]/30'
                                  : score >= 65
                                  ? 'bg-purple-400/20 text-purple-300 border-purple-400/30'
                                  : 'bg-white/10 text-white/70 border-white/10'
                              }`}
                            >
                              {score}% Match Demanda
                            </span>

                            <span className="text-[9px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.2 rounded font-semibold">
                              🏢 {brokerEmpresa}
                            </span>
                          </div>

                          <div className="text-[10px] text-white/60 flex items-center gap-2 mt-0.5">
                            <span>📞 {brokerTelefono}</span>
                            <span className="text-[#D4AF37] font-semibold">
                              🤝 Split: {comisionPactadaPct}% Colega / {100 - comisionPactadaPct}% Agencia
                            </span>
                          </div>
                        </div>

                        {presupuestoMaximoUsd > 0 && (
                          <div className="text-right shrink-0">
                            <span className="text-[8px] uppercase text-white/40 block">Max. Cliente Colega</span>
                            <span className="text-xs font-serif-luxury font-bold text-purple-300">
                              ${presupuestoMaximoUsd.toLocaleString()}
                            </span>
                            <span className="text-[9px] font-mono text-white/40 block">
                              ≈ ₡{Math.round(presupuestoMaximoUsd * 518.5).toLocaleString()}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Detalles del requerimiento del colega */}
                      <p className="text-[10px] text-white/70 italic bg-white/[0.02] p-1.5 rounded border border-white/5">
                        "{detallesRequerimiento}"
                      </p>

                      {/* Reasons */}
                      <div className="flex items-center gap-1 flex-wrap text-[9px] text-white/60">
                        {reasons.slice(0, 3).map((r, i) => (
                          <span key={i} className="bg-white/5 border border-white/5 px-1.5 py-0.2 rounded">
                            ✓ {r}
                          </span>
                        ))}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[10px]">
                        <div className="text-white/40">
                          {alreadyDispatched ? (
                            <span className="text-emerald-400">✓ Oferta compartida previamente</span>
                          ) : (
                            <span>Apertura de negocio B2B</span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSendBrokerWhatsApp(item)}
                          className={`px-3 py-1 rounded font-bold transition flex items-center gap-1 cursor-pointer ${
                            isJustSent
                              ? 'bg-[#00FF88] text-black'
                              : 'bg-purple-500 hover:bg-purple-400 text-white'
                          }`}
                        >
                          <Handshake className="w-3 h-3" />
                          <span>{isJustSent ? '¡Mensaje Abierto!' : 'Ofrecer a Colega (WhatsApp)'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
        </>
      )}
    </section>
  );
};
