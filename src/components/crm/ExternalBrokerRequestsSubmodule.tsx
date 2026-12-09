import React, { useState, useEffect, useMemo } from 'react';
import {
  Handshake,
  Search,
  Plus,
  DollarSign,
  TrendingUp,
  Building,
  UserCheck,
  Calendar,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  Mail,
  Trash2,
  Edit3,
  X,
  MapPin,
  ExternalLink,
  Percent,
  Coins,
  Shield,
  Filter,
} from 'lucide-react';
import {
  ExternalBrokerRequirement,
  ExternalBrokerRequirementStatus,
  fetchExternalBrokerRequirements,
  subscribeExternalBrokerRequirements,
  saveExternalBrokerRequirement,
  updateExternalBrokerRequirementStatus,
  deleteExternalBrokerRequirement,
} from '../../services/externalBrokerRequestsService';
import { buildWhatsAppUrl, formatPhoneDisplay } from '../../utils/phoneUtils';

interface ExternalBrokerRequestsSubmoduleProps {
  agencyBrandName?: string;
  connectedAdvisorName?: string;
}

const EXCHANGE_RATE = 518.5;

export const ExternalBrokerRequestsSubmodule: React.FC<ExternalBrokerRequestsSubmoduleProps> = ({
  agencyBrandName = 'Terravia Bienes Raíces',
  connectedAdvisorName = 'Asesor Inmobiliario',
}) => {
  const [requirements, setRequirements] = useState<ExternalBrokerRequirement[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | ExternalBrokerRequirementStatus>('TODOS');
  const [modalidadFilter, setModalidadFilter] = useState<'TODAS' | 'VENTA' | 'ALQUILER'>('TODAS');

  // Modal create/edit state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ExternalBrokerRequirement | null>(null);

  // Form states
  const [modalidad, setModalidad] = useState<'VENTA' | 'ALQUILER'>('VENTA');
  const [corredorNombre, setCorredorNombre] = useState('');
  const [corredorEmpresa, setCorredorEmpresa] = useState('');
  const [corredorTelefono, setCorredorTelefono] = useState('');
  const [corredorEmail, setCorredorEmail] = useState('');

  const [tipoPropiedad, setTipoPropiedad] = useState('Casa en condominio');
  const [zonaInteres, setZonaInteres] = useState('');
  const [presupuestoMaximo, setPresupuestoMaximo] = useState('');
  const [detallesRequerimiento, setDetallesRequerimiento] = useState('');

  const [terceroNombre, setTerceroNombre] = useState('');
  const [terceroTipo, setTerceroTipo] = useState<'PROPIETARIO_DIRECTO' | 'OTRO_CORREDOR' | 'DESARROLLADOR'>('PROPIETARIO_DIRECTO');
  const [terceroTelefono, setTerceroTelefono] = useState('');
  const [terceroPropiedadRef, setTerceroPropiedadRef] = useState('');
  const [terceroPrecioPretendido, setTerceroPrecioPretendido] = useState('');

  const [comisionTotalPct, setComisionTotalPct] = useState('5');
  const [nuestroPorcentajeComision, setNuestroPorcentajeComision] = useState('50');
  const [notas, setNotas] = useState('');

  // Load and subscribe in real time
  useEffect(() => {
    fetchExternalBrokerRequirements().then((data) => setRequirements(data));
    const unsubscribe = subscribeExternalBrokerRequirements((data) => setRequirements(data));
    return () => unsubscribe();
  }, []);

  const openNewModal = () => {
    setEditingItem(null);
    setModalidad('VENTA');
    setCorredorNombre('');
    setCorredorEmpresa('');
    setCorredorTelefono('');
    setCorredorEmail('');
    setTipoPropiedad('Casa en condominio');
    setZonaInteres('');
    setPresupuestoMaximo('');
    setDetallesRequerimiento('');
    setTerceroNombre('');
    setTerceroTipo('PROPIETARIO_DIRECTO');
    setTerceroTelefono('');
    setTerceroPropiedadRef('');
    setTerceroPrecioPretendido('');
    setComisionTotalPct('5');
    setNuestroPorcentajeComision('50');
    setNotas('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: ExternalBrokerRequirement) => {
    setEditingItem(item);
    setModalidad(item.modalidad || 'VENTA');
    setCorredorNombre(item.corredorNombre);
    setCorredorEmpresa(item.corredorEmpresa || '');
    setCorredorTelefono(item.corredorTelefono);
    setCorredorEmail(item.corredorEmail || '');
    setTipoPropiedad(item.tipoPropiedad);
    setZonaInteres(item.zonaInteres);
    setPresupuestoMaximo(item.presupuestoMaximo ? String(item.presupuestoMaximo) : '');
    setDetallesRequerimiento(item.detallesRequerimiento || '');
    setTerceroNombre(item.terceroNombre);
    setTerceroTipo((item.terceroTipo as any) || 'PROPIETARIO_DIRECTO');
    setTerceroTelefono(item.terceroTelefono);
    setTerceroPropiedadRef(item.terceroPropiedadRef || '');
    setTerceroPrecioPretendido(item.terceroPrecioPretendido ? String(item.terceroPrecioPretendido) : '');
    setComisionTotalPct(item.comisionTotalPactadaPct ? String(item.comisionTotalPactadaPct) : '5');
    setNuestroPorcentajeComision(item.nuestroPorcentajeComision ? String(item.nuestroPorcentajeComision) : '50');
    setNotas(item.notas || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!corredorNombre.trim() || !tipoPropiedad.trim()) return;

    await saveExternalBrokerRequirement({
      id: editingItem ? editingItem.id : undefined,
      ref: editingItem ? editingItem.ref : undefined,
      modalidad,
      corredorNombre: corredorNombre.trim(),
      corredorEmpresa: corredorEmpresa.trim(),
      corredorTelefono: corredorTelefono.trim(),
      corredorEmail: corredorEmail.trim(),
      tipoPropiedad,
      zonaInteres: zonaInteres.trim(),
      presupuestoMaximo: Number(presupuestoMaximo) || 0,
      detallesRequerimiento: detallesRequerimiento.trim(),
      terceroNombre: terceroNombre.trim(),
      terceroTipo,
      terceroTelefono: terceroTelefono.trim(),
      terceroPropiedadRef: terceroPropiedadRef.trim(),
      terceroPrecioPretendido: Number(terceroPrecioPretendido) || Number(presupuestoMaximo) || 0,
      comisionTotalPactadaPct: Number(comisionTotalPct) || 5,
      nuestroPorcentajeComision: Number(nuestroPorcentajeComision) || 50,
      porcentajeColegaSolicitante: 100 - (Number(nuestroPorcentajeComision) || 50),
      notas: notas.trim(),
    });

    setIsModalOpen(false);
  };

  // Filtered requirements
  const filtered = useMemo(() => {
    return requirements.filter((r) => {
      const matchSearch =
        !searchTerm.trim() ||
        r.corredorNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.corredorEmpresa?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.zonaInteres.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.tipoPropiedad.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.terceroNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.ref.toLowerCase().includes(searchTerm.toLowerCase());

      const matchStatus = statusFilter === 'TODOS' || r.status === statusFilter;
      const matchModalidad = modalidadFilter === 'TODAS' || r.modalidad === modalidadFilter;

      return matchSearch && matchStatus && matchModalidad;
    });
  }, [requirements, searchTerm, statusFilter, modalidadFilter]);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalCount = requirements.length;
    const activeCount = requirements.filter(
      (r) => r.status !== 'CERRADA_COBRADA' && r.status !== 'DESCARTADA'
    ).length;
    const totalComisionAgenciaUsd = requirements
      .filter((r) => r.status !== 'DESCARTADA')
      .reduce((acc, r) => acc + (r.nuestraComisionMontoEstimadaUsd || 0), 0);
    const totalComisionAgenciaCrc = Math.round(totalComisionAgenciaUsd * EXCHANGE_RATE);
    const closedCount = requirements.filter((r) => r.status === 'CERRADA_COBRADA').length;

    return { totalCount, activeCount, totalComisionAgenciaUsd, totalComisionAgenciaCrc, closedCount };
  }, [requirements]);

  const getStatusBadge = (status: ExternalBrokerRequirementStatus) => {
    switch (status) {
      case 'BUSCANDO_TERCERO':
        return { label: 'Buscando Tercero', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
      case 'PROPIEDAD_UBICADA':
        return { label: 'Propiedad Ubicada', color: 'bg-blue-500/20 text-blue-300 border-blue-500/40' };
      case 'EN_NEGOCIACION':
        return { label: 'En Negociación', color: 'bg-purple-500/20 text-purple-300 border-purple-500/40' };
      case 'VISITA_AGENDADA':
        return { label: 'Visita Agendada', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
      case 'EN_CIERRE':
        return { label: 'En Cierre Notarial', color: 'bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/40' };
      case 'CERRADA_COBRADA':
        return { label: 'Cerrada & Cobrada', color: 'bg-[#00FF88]/20 text-[#00FF88] border-[#00FF88]/40' };
      case 'DESCARTADA':
        return { label: 'Descartada', color: 'bg-white/10 text-white/40 border-white/20' };
      default:
        return { label: status, color: 'bg-white/10 text-white/60 border-white/20' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner with Submodule Description */}
      <div className="bg-[#0A0A0A] rounded-2xl border border-white/10 p-5 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00FF88]/20 to-[#D4AF37]/20 border border-[#00FF88]/40 flex items-center justify-center text-[#00FF88] shadow-lg shrink-0">
              <Handshake className="w-6 h-6 text-[#00FF88]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#00FF88] font-bold">
                  Búsquedas Cruzadas & Corretaje Externo
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 font-bold">
                  Comisión Asignable
                </span>
              </div>
              <h2 className="font-serif-luxury text-xl sm:text-2xl font-normal text-white">
                Requerimientos de Colegas & Terceros
              </h2>
              <p className="text-xs text-white/60 max-w-2xl mt-0.5">
                Gestione clientes de otros corredores que buscan propiedades que no tenemos en inventario directo, pero que conseguimos a través de un tercero, especificando claramente el porcentaje de comisión que llevamos nosotros en la operación.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNewModal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00FF88] to-[#00CC6A] hover:opacity-95 text-black font-bold text-xs shadow-lg flex items-center gap-2 transition cursor-pointer self-start md:self-auto shrink-0"
          >
            <Plus className="w-4 h-4 text-black stroke-[2.5]" />
            <span>+ Registrar Requerimiento de Colega</span>
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-[#121212] p-3 rounded-xl border border-white/5 space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-white/50 block">
              Comisión Proyectada Agencia
            </span>
            <p className="text-base sm:text-lg font-serif-luxury font-bold text-[#00FF88] leading-tight">
              ${stats.totalComisionAgenciaUsd.toLocaleString()} USD
            </p>
            <span className="text-[10px] font-mono text-white/40 block">
              ≈ ₡{stats.totalComisionAgenciaCrc.toLocaleString()} CRC
            </span>
          </div>

          <div className="bg-[#121212] p-3 rounded-xl border border-white/5 space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-white/50 block">
              Requerimientos Activos
            </span>
            <p className="text-base sm:text-lg font-mono font-bold text-white leading-tight">
              {stats.activeCount} <span className="text-xs font-normal text-white/40">en gestión</span>
            </p>
            <span className="text-[10px] text-[#D4AF37] block">
              Con terceros localizados
            </span>
          </div>

          <div className="bg-[#121212] p-3 rounded-xl border border-white/5 space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-white/50 block">
              Total Expedientes
            </span>
            <p className="text-base sm:text-lg font-mono font-bold text-white leading-tight">
              {stats.totalCount}
            </p>
            <span className="text-[10px] text-white/40 block">Historial registrado</span>
          </div>

          <div className="bg-[#121212] p-3 rounded-xl border border-white/5 space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-white/50 block">
              Operaciones Cerradas
            </span>
            <p className="text-base sm:text-lg font-mono font-bold text-[#D4AF37] leading-tight">
              {stats.closedCount} <span className="text-xs font-normal text-white/40">éxitos</span>
            </p>
            <span className="text-[10px] text-[#00FF88] block">Comisión 100% cobrada</span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por colega, inmobiliaria, zona, tipo o tercero..."
              className="w-full bg-[#121212] border border-white/10 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-white/40 outline-none focus:border-[#00FF88]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Status & Modality Filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={modalidadFilter}
              onChange={(e) => setModalidadFilter(e.target.value as any)}
              className="bg-[#121212] text-xs font-medium text-white/80 border border-white/10 rounded-xl px-3 py-2 outline-none cursor-pointer focus:border-[#00FF88]"
            >
              <option value="TODAS">Modalidad: Todas</option>
              <option value="VENTA">Solo Venta</option>
              <option value="ALQUILER">Solo Alquiler</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-[#121212] text-xs font-medium text-white/80 border border-white/10 rounded-xl px-3 py-2 outline-none cursor-pointer focus:border-[#00FF88]"
            >
              <option value="TODOS">Estado: Todos</option>
              <option value="BUSCANDO_TERCERO">🟡 Buscando Tercero</option>
              <option value="PROPIEDAD_UBICADA">🔵 Propiedad Ubicada</option>
              <option value="EN_NEGOCIACION">🟣 En Negociación</option>
              <option value="VISITA_AGENDADA">🟢 Visita Agendada</option>
              <option value="EN_CIERRE">🟠 En Cierre Notarial</option>
              <option value="CERRADA_COBRADA">🏆 Cerrada & Cobrada</option>
              <option value="DESCARTADA">⚪ Descartada</option>
            </select>
          </div>
        </div>
      </div>

      {/* List of Requirement Cards */}
      {filtered.length === 0 ? (
        <div className="bg-[#0A0A0A] rounded-2xl border border-white/10 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-white/40">
            <Handshake className="w-6 h-6" />
          </div>
          <p className="text-sm text-white/70 font-medium">
            No se encontraron requerimientos de colegas con los filtros seleccionados.
          </p>
          <button
            type="button"
            onClick={openNewModal}
            className="text-xs text-[#00FF88] font-bold underline hover:opacity-80"
          >
            Registrar una nueva búsqueda de colega con tercero
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const badge = getStatusBadge(item.status);
            const isVenta = item.modalidad === 'VENTA';

            // WhatsApp Message for Colleague
            const waColleagueText = `Estimado/a ${item.corredorNombre}, le saluda ${connectedAdvisorName} de ${agencyBrandName}. Le contacto respecto a su búsqueda de ${item.tipoPropiedad} en ${item.zonaInteres}. Le tengo una excelente opción coordinada con un tercero (${item.terceroPropiedadRef || item.tipoPropiedad} en ${item.terceroUbicacion || item.zonaInteres}) con nuestro acuerdo de comisión compartida pactado al ${item.nuestroPorcentajeComision}% / ${item.porcentajeColegaSolicitante}%. ¿Podemos coordinar para agendar una visita con su cliente?`;
            const waColleagueUrl = buildWhatsAppUrl(item.corredorTelefono, waColleagueText);

            // WhatsApp Message for Third Party
            const waThirdPartyText = `Estimado/a ${item.terceroNombre}, le saluda ${connectedAdvisorName} de ${agencyBrandName}. Tengo un colega corredor con cliente calificado con interés formal en su propiedad (${item.terceroPropiedadRef || item.tipoPropiedad} en ${item.terceroUbicacion || item.zonaInteres}). ¿Podemos coordinar una visita guiada para mostrar el inmueble?`;
            const waThirdPartyUrl = buildWhatsAppUrl(item.terceroTelefono, waThirdPartyText);

            return (
              <div
                key={item.id}
                className="bg-[#0A0A0A] rounded-2xl border border-white/10 p-4 sm:p-5 shadow-lg space-y-3.5 hover:border-[#00FF88]/40 transition flex flex-col justify-between"
              >
                {/* Top Row: Ref, Status & Actions */}
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono font-bold bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 px-2 py-0.5 rounded">
                        {item.ref}
                      </span>
                      <span
                        className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${badge.color}`}
                      >
                        {badge.label}
                      </span>
                      <span
                        className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded border ${
                          isVenta
                            ? 'bg-[#D4AF37]/10 text-[#D4AF37] border-[#D4AF37]/20'
                            : 'bg-blue-500/10 text-blue-300 border-blue-500/20'
                        }`}
                      >
                        {item.modalidad}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
                        title="Editar requerimiento"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (confirm(`¿Eliminar requerimiento ${item.ref}?`)) {
                            await deleteExternalBrokerRequirement(item.id);
                          }
                        }}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/40 hover:text-rose-400 transition cursor-pointer"
                        title="Eliminar requerimiento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Highlights: Commission We Carry */}
                  <div className="mt-3 p-3 rounded-xl bg-gradient-to-r from-[#00FF88]/10 via-[#D4AF37]/10 to-transparent border border-[#00FF88]/30 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#00FF88] text-black font-bold flex items-center justify-center shrink-0">
                        <Percent className="w-4 h-4 stroke-[2.5]" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold text-white/60 block">
                          Comisión que Llevamos Nosotros:
                        </span>
                        <span className="text-sm font-bold text-[#00FF88] font-mono leading-tight truncate block">
                          {item.nuestroPorcentajeComision}% de la Operación
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-mono font-bold text-white block">
                        ${item.nuestraComisionMontoEstimadaUsd.toLocaleString()} USD
                      </span>
                      <span className="text-[10px] font-mono text-white/50 block">
                        ≈ ₡{item.nuestraComisionMontoEstimadaCrc.toLocaleString()} CRC
                      </span>
                    </div>
                  </div>

                  {/* Two Columns: 1. Colleague Seeking, 2. Third Party Found */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                    {/* Column 1: Corredor Colega */}
                    <div className="bg-[#121212] p-3 rounded-xl border border-white/5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider text-[#00FF88] font-bold flex items-center gap-1">
                          <UserCheck className="w-3 h-3" />
                          Corredor Solicitante
                        </span>
                        <span className="text-[9px] font-mono text-white/40">
                          Lleva {item.porcentajeColegaSolicitante}%
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white truncate">
                        {item.corredorNombre}
                      </p>
                      <p className="text-[10px] text-white/50 truncate">
                        {item.corredorEmpresa || 'Inmobiliaria / Independiente'}
                      </p>
                      <div className="pt-1 text-[11px] text-white/70 space-y-0.5">
                        <p className="font-semibold text-white truncate">
                          Busca: {item.tipoPropiedad} en {item.zonaInteres}
                        </p>
                        <p className="text-[10px] text-[#D4AF37] font-mono">
                          Presupuesto: ${item.presupuestoMaximo?.toLocaleString()} USD
                        </p>
                      </div>

                      {/* WhatsApp Colleague */}
                      <div className="pt-1.5">
                        <a
                          href={waColleagueUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-1.5 px-2.5 rounded-lg bg-[#00FF88]/15 hover:bg-[#00FF88]/25 text-[#00FF88] border border-[#00FF88]/30 font-semibold text-[10px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3 fill-current" />
                          <span>WhatsApp Colega ({formatPhoneDisplay(item.corredorTelefono)})</span>
                        </a>
                      </div>
                    </div>

                    {/* Column 2: Tercero que tiene la propiedad */}
                    <div className="bg-[#121212] p-3 rounded-xl border border-white/5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-bold flex items-center gap-1">
                          <Building className="w-3 h-3" />
                          Inmueble de Tercero
                        </span>
                        <span className="text-[9px] font-mono text-white/40">
                          Fuente externa
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white truncate">
                        {item.terceroNombre || 'Tercero por definir'}
                      </p>
                      <p className="text-[10px] text-white/50 truncate">
                        {item.terceroTipo === 'PROPIETARIO_DIRECTO'
                          ? 'Propietario particular directo'
                          : item.terceroTipo === 'DESARROLLADOR'
                          ? 'Desarrollador / Constructora'
                          : 'Colega aliado proveedor'}
                      </p>
                      <div className="pt-1 text-[11px] text-white/70 space-y-0.5">
                        <p className="font-semibold text-white truncate">
                          {item.terceroPropiedadRef || item.tipoPropiedad}
                        </p>
                        <p className="text-[10px] text-white/50 truncate">
                          Ubicación: {item.terceroUbicacion || item.zonaInteres}
                        </p>
                      </div>

                      {/* WhatsApp Third Party */}
                      <div className="pt-1.5">
                        <a
                          href={waThirdPartyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 font-semibold text-[10px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Phone className="w-3 h-3 text-[#D4AF37]" />
                          <span>WhatsApp Tercero ({formatPhoneDisplay(item.terceroTelefono)})</span>
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Details & Notes */}
                  {(item.detallesRequerimiento || item.notas) && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] text-white/60 space-y-1">
                      {item.detallesRequerimiento && (
                        <p className="leading-relaxed">
                          <strong className="text-white/80">Requerimiento:</strong> {item.detallesRequerimiento}
                        </p>
                      )}
                      {item.notas && (
                        <p className="leading-relaxed text-[#D4AF37]/90">
                          <strong className="text-[#D4AF37]">Acuerdo:</strong> {item.notas}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Row: Status Quick Changer */}
                <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-white/40">
                    Actualizado: {new Date(item.updatedAt || item.createdAt).toLocaleDateString('es-CR')}
                  </span>

                  <select
                    value={item.status}
                    onChange={async (e) => {
                      const newStatus = e.target.value as ExternalBrokerRequirementStatus;
                      await updateExternalBrokerRequirementStatus(item.id, newStatus);
                    }}
                    className="bg-[#050505] text-[10px] font-bold text-white border border-white/15 rounded-lg px-2.5 py-1.5 outline-none cursor-pointer focus:border-[#00FF88]"
                  >
                    <option value="BUSCANDO_TERCERO">🟡 Buscando Tercero</option>
                    <option value="PROPIEDAD_UBICADA">🔵 Propiedad Ubicada</option>
                    <option value="EN_NEGOCIACION">🟣 En Negociación</option>
                    <option value="VISITA_AGENDADA">🟢 Visita Agendada</option>
                    <option value="EN_CIERRE">🟠 En Cierre Notarial</option>
                    <option value="CERRADA_COBRADA">🏆 Cerrada & Cobrada</option>
                    <option value="DESCARTADA">⚪ Descartada</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Crear o Editar Requerimiento de Colega (Terceros) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#121212] border border-white/10 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#00FF88]/20 border border-[#00FF88]/40 flex items-center justify-center text-[#00FF88]">
                  <Handshake className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingItem ? `Editar Requerimiento ${editingItem.ref}` : 'Nuevo Requerimiento de Colega & Terceros'}
                  </h3>
                  <p className="text-[11px] text-white/50">
                    Corredor colega busca propiedad que conseguimos con un tercero
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/70 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* Modalidad: Venta vs Alquiler */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalidad('VENTA');
                    if (comisionTotalPct === '100') setComisionTotalPct('5');
                  }}
                  className={`py-2 rounded-xl font-bold transition cursor-pointer border ${
                    modalidad === 'VENTA'
                      ? 'bg-[#D4AF37] text-black border-[#D4AF37]'
                      : 'bg-white/5 text-white/60 border-white/10'
                  }`}
                >
                  Venta de Inmueble
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalidad('ALQUILER');
                    setComisionTotalPct('100');
                  }}
                  className={`py-2 rounded-xl font-bold transition cursor-pointer border ${
                    modalidad === 'ALQUILER'
                      ? 'bg-[#00FF88] text-black border-[#00FF88]'
                      : 'bg-white/5 text-white/60 border-white/10'
                  }`}
                >
                  Alquiler / Renta
                </button>
              </div>

              {/* Sección 1: Corredor Colega Solicitante */}
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2.5">
                <span className="text-[11px] uppercase tracking-wider font-bold text-[#00FF88] block">
                  1. Corredor Colega Solicitante
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Nombre del Corredor *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Lic. Esteban Mora"
                      value={corredorNombre}
                      onChange={(e) => setCorredorNombre(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-[#00FF88]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Inmobiliaria / Franquicia</label>
                    <input
                      type="text"
                      placeholder="Ej. Keller Williams, RE/MAX, Independiente"
                      value={corredorEmpresa}
                      onChange={(e) => setCorredorEmpresa(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-[#00FF88]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Teléfono / WhatsApp *</label>
                    <input
                      type="tel"
                      required
                      placeholder="+506 8888-0000"
                      value={corredorTelefono}
                      onChange={(e) => setCorredorTelefono(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white font-mono outline-none focus:border-[#00FF88]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Correo Electrónico</label>
                    <input
                      type="email"
                      placeholder="colega@inmobiliaria.cr"
                      value={corredorEmail}
                      onChange={(e) => setCorredorEmail(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-[#00FF88]"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 2: Propiedad que busca el colega */}
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2.5">
                <span className="text-[11px] uppercase tracking-wider font-bold text-[#D4AF37] block">
                  2. ¿Qué propiedad busca el colega?
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Tipo de Propiedad *</label>
                    <select
                      value={tipoPropiedad}
                      onChange={(e) => setTipoPropiedad(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none cursor-pointer focus:border-[#D4AF37]"
                    >
                      <option value="Casa en condominio">Casa en Condominio</option>
                      <option value="Casa independiente">Casa Independiente</option>
                      <option value="Apartamento en torre">Apartamento en Torre</option>
                      <option value="Lote residencial">Lote Residencial</option>
                      <option value="Lote comercial">Lote Comercial</option>
                      <option value="Bodega industrial">Bodega Industrial</option>
                      <option value="Edificio comercial">Edificio Comercial</option>
                      <option value="Quinta / Finca">Quinta / Finca</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Zona / Ubicación *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Santa Ana, Escazú, Curridabat"
                      value={zonaInteres}
                      onChange={(e) => setZonaInteres(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      {modalidad === 'ALQUILER' ? 'Presupuesto Renta ($ USD) *' : 'Presupuesto Compra ($ USD) *'}
                    </label>
                    <input
                      type="number"
                      required
                      placeholder={modalidad === 'ALQUILER' ? '2500' : '450000'}
                      value={presupuestoMaximo}
                      onChange={(e) => setPresupuestoMaximo(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-[#D4AF37] font-mono font-bold outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-white/50 mb-1">Detalles y Requerimientos Clave</label>
                  <textarea
                    rows={2}
                    placeholder="Habitaciones, jardín, parqueos, amenidades, condición financiera del comprador..."
                    value={detallesRequerimiento}
                    onChange={(e) => setDetallesRequerimiento(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none resize-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Sección 3: Tercero que tiene la propiedad */}
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2.5">
                <span className="text-[11px] uppercase tracking-wider font-bold text-blue-400 block">
                  3. Tercero que tiene o provee la propiedad
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Nombre del Tercero</label>
                    <input
                      type="text"
                      placeholder="Ej. Don Fernando Rojas"
                      value={terceroNombre}
                      onChange={(e) => setTerceroNombre(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-blue-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Tipo de Tercero</label>
                    <select
                      value={terceroTipo}
                      onChange={(e) => setTerceroTipo(e.target.value as any)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none cursor-pointer focus:border-blue-400"
                    >
                      <option value="PROPIETARIO_DIRECTO">Propietario Particular</option>
                      <option value="DESARROLLADOR">Desarrollador / Constructora</option>
                      <option value="OTRO_CORREDOR">Otro Corredor Colega</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Teléfono / WhatsApp Tercero</label>
                    <input
                      type="tel"
                      placeholder="+506 8888-0000"
                      value={terceroTelefono}
                      onChange={(e) => setTerceroTelefono(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white font-mono outline-none focus:border-blue-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Nombre o Ref del Inmueble Tercero</label>
                    <input
                      type="text"
                      placeholder="Ej. Casa Bosque Real #14, Lote 32"
                      value={terceroPropiedadRef}
                      onChange={(e) => setTerceroPropiedadRef(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-blue-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">Precio Pretendido Tercero ($ USD)</label>
                    <input
                      type="number"
                      placeholder={presupuestoMaximo || '440000'}
                      value={terceroPrecioPretendido}
                      onChange={(e) => setTerceroPrecioPretendido(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white font-mono outline-none focus:border-blue-400"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 4: Porcentaje de Comisión que LLEVAMOS NOSOTROS */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-[#00FF88]/15 via-black to-[#D4AF37]/15 border border-[#00FF88]/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider font-bold text-[#00FF88] flex items-center gap-1.5">
                    <Percent className="w-4 h-4" />
                    4. Porcentaje de Comisión que Llevamos en la Operación
                  </span>
                  <span className="text-[10px] font-mono text-white/60">
                    Cálculo automático
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-white/70 mb-1">
                      Comisión Total de la Operación (%)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.5"
                        value={comisionTotalPct}
                        onChange={(e) => setComisionTotalPct(e.target.value)}
                        className="w-24 bg-[#050505] border border-white/15 rounded-lg p-2 text-white font-mono font-bold text-center outline-none focus:border-[#D4AF37]"
                      />
                      <span className="text-xs text-white/60">
                        {modalidad === 'ALQUILER' ? '% (1er mes de renta)' : '% sobre precio de venta'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-[#00FF88] mb-1">
                      % Que Llevamos Nosotros *
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="1"
                        min="1"
                        max="100"
                        required
                        value={nuestroPorcentajeComision}
                        onChange={(e) => setNuestroPorcentajeComision(e.target.value)}
                        className="w-24 bg-[#050505] border border-[#00FF88] rounded-lg p-2 text-[#00FF88] font-mono font-bold text-center text-sm outline-none focus:ring-1 focus:ring-[#00FF88]"
                      />
                      <span className="text-xs font-bold text-[#00FF88]">% comisión agencia</span>
                    </div>
                  </div>
                </div>

                {/* Live Preview Box */}
                {(() => {
                  const p = Number(terceroPrecioPretendido || presupuestoMaximo || 0);
                  const totPct = Number(comisionTotalPct) || 5;
                  const ourPct = Number(nuestroPorcentajeComision) || 50;
                  const totalUsd = p * (totPct / 100);
                  const ourUsd = totalUsd * (ourPct / 100);
                  const ourCrc = Math.round(ourUsd * EXCHANGE_RATE);

                  return (
                    <div className="p-3 rounded-lg bg-black/80 border border-white/10 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-white/50 block">Honorarios Estimados Agencia:</span>
                        <span className="text-base font-serif-luxury font-bold text-[#00FF88]">
                          ${ourUsd.toLocaleString()} USD
                        </span>
                        <span className="text-[10px] font-mono text-white/40 block">
                          ≈ ₡{ourCrc.toLocaleString()} CRC
                        </span>
                      </div>
                      <div className="text-right text-[11px] text-white/60 space-y-0.5">
                        <p>Total comisión operación: ${totalUsd.toLocaleString()} USD</p>
                        <p>Colega solicitante lleva: {100 - ourPct}% (${(totalUsd * ((100 - ourPct) / 100)).toLocaleString()} USD)</p>
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <label className="block text-[10px] text-white/50 mb-1">Notas y Condiciones del Acuerdo</label>
                  <input
                    type="text"
                    placeholder="Acuerdo firmado, condiciones de visita, exclusividad del cliente..."
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-[#00FF88]"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00FF88] to-[#00CC6A] text-black font-bold shadow-md cursor-pointer hover:opacity-90"
                >
                  {editingItem ? 'Guardar Cambios' : 'Registrar Requerimiento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
