import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  Building,
  Building2,
  MapPin,
  User,
  DollarSign,
  Check,
  X,
  RotateCcw,
  SlidersHorizontal,
  Home,
  Tag,
  Bed,
  Bath,
  Maximize2,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { Property } from '../../types';
import { COSTA_RICA_PROVINCIAS, COSTA_RICA_GEO } from '../../data/costaRicaGeography';
import { useExchangeRate } from '../../services/currency';

export interface PropertySelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  properties: Property[];
  onSelectProperty: (property: Property) => void;
  selectedPropertyId?: string;
  alreadyLinkedIds?: string[];
  clientName?: string;
}

export const PropertySelectorModal: React.FC<PropertySelectorModalProps> = ({
  isOpen,
  onClose,
  properties,
  onSelectProperty,
  selectedPropertyId = '',
  alreadyLinkedIds = [],
  clientName = 'Contacto',
}) => {
  const { rate: exchangeRate } = useExchangeRate();
  const mouseDownTargetRef = useRef<EventTarget | null>(null);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAdvisor, setFilterAdvisor] = useState('ALL');
  const [filterOperation, setFilterOperation] = useState<'ALL' | 'VENTA' | 'ALQUILER'>('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterProvincia, setFilterProvincia] = useState('ALL');
  const [filterCanton, setFilterCanton] = useState('ALL');
  const [filterDistrito, setFilterDistrito] = useState('ALL');
  const [filterLinkStatus, setFilterLinkStatus] = useState<'ALL' | 'UNLINKED' | 'LINKED'>('ALL');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Reset cantón and distrito when provincia changes
  const handleProvinciaChange = (prov: string) => {
    setFilterProvincia(prov);
    setFilterCanton('ALL');
    setFilterDistrito('ALL');
  };

  // Reset distrito when cantón changes
  const handleCantonChange = (canton: string) => {
    setFilterCanton(canton);
    setFilterDistrito('ALL');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterAdvisor('ALL');
    setFilterOperation('ALL');
    setFilterCategory('ALL');
    setFilterProvincia('ALL');
    setFilterCanton('ALL');
    setFilterDistrito('ALL');
    setFilterLinkStatus('ALL');
  };

  // Extract all unique advisors from properties
  const availableAdvisors = useMemo(() => {
    const set = new Set<string>();
    properties.forEach((p) => {
      const adv = (p.advisorName || p.asesorNombre || p.exclusiveBroker || '').trim();
      if (adv) set.add(adv);
      const colega = (p.propietario?.nombreCorredorColega || '').trim();
      if (colega) set.add(colega);
      const tercero = (p.nombreTercero || '').trim();
      if (tercero) set.add(tercero);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [properties]);

  // Extract all unique categories
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    properties.forEach((p) => {
      if (p.category) set.add(p.category.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [properties]);

  // Available cantons based on selected provincia
  const availableCantons = useMemo(() => {
    if (filterProvincia !== 'ALL' && COSTA_RICA_GEO[filterProvincia]) {
      return Object.keys(COSTA_RICA_GEO[filterProvincia]).sort();
    }
    // If ALL provinces, gather all cantons
    const all = new Set<string>();
    Object.values(COSTA_RICA_GEO).forEach((provObj) => {
      Object.keys(provObj).forEach((c) => all.add(c));
    });
    return Array.from(all).sort();
  }, [filterProvincia]);

  // Available districts based on selected provincia & cantón
  const availableDistricts = useMemo(() => {
    if (filterProvincia !== 'ALL' && filterCanton !== 'ALL') {
      return COSTA_RICA_GEO[filterProvincia]?.[filterCanton] || [];
    }
    if (filterCanton !== 'ALL') {
      // Find canton across all provinces
      for (const prov of Object.keys(COSTA_RICA_GEO)) {
        if (COSTA_RICA_GEO[prov][filterCanton]) {
          return COSTA_RICA_GEO[prov][filterCanton];
        }
      }
    }
    return [];
  }, [filterProvincia, filterCanton]);

  // Normalization helper
  const normalize = (str: string) =>
    (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  // Filtered properties
  const filteredProperties = useMemo(() => {
    const q = normalize(searchQuery);

    return properties.filter((p) => {
      if (!p || !p.id) return false;

      // 1. Text Search (Ref, Title, Location, Description, Advisor)
      if (q) {
        const refMatch = normalize(p.ref).includes(q);
        const titleMatch = normalize(p.title).includes(q);
        const locMatch = normalize(p.location).includes(q);
        const descMatch = normalize(p.description || '').includes(q);
        const advMatch = normalize(p.advisorName || p.asesorNombre || '').includes(q);
        const brokerMatch = normalize(p.propietario?.nombreCorredorColega || '').includes(q);
        const provMatch = normalize(p.provincia || '').includes(q);
        const cantMatch = normalize(p.canton || '').includes(q);
        const distMatch = normalize(p.distrito || '').includes(q);

        if (
          !refMatch &&
          !titleMatch &&
          !locMatch &&
          !descMatch &&
          !advMatch &&
          !brokerMatch &&
          !provMatch &&
          !cantMatch &&
          !distMatch
        ) {
          return false;
        }
      }

      // 2. Advisor filter
      if (filterAdvisor !== 'ALL') {
        const pAdv = (p.advisorName || p.asesorNombre || p.exclusiveBroker || '').trim();
        const pColega = (p.propietario?.nombreCorredorColega || '').trim();
        const pTercero = (p.nombreTercero || '').trim();
        if (pAdv !== filterAdvisor && pColega !== filterAdvisor && pTercero !== filterAdvisor) {
          return false;
        }
      }

      // 3. Operation filter
      if (filterOperation !== 'ALL') {
        const op = p.operation || 'VENTA';
        if (filterOperation === 'VENTA' && op !== 'VENTA' && op !== 'VENTA_Y_ALQUILER') return false;
        if (filterOperation === 'ALQUILER' && op !== 'ALQUILER' && op !== 'VENTA_Y_ALQUILER') return false;
      }

      // 4. Category filter
      if (filterCategory !== 'ALL') {
        if ((p.category || '').trim() !== filterCategory) return false;
      }

      // 5. Geography: Provincia
      if (filterProvincia !== 'ALL') {
        const targetProv = normalize(filterProvincia);
        const propProv = normalize(p.provincia || '');
        const propLoc = normalize(p.location || '');
        if (!propProv.includes(targetProv) && !propLoc.includes(targetProv)) {
          return false;
        }
      }

      // 6. Geography: Cantón
      if (filterCanton !== 'ALL') {
        const targetCant = normalize(filterCanton);
        const propCant = normalize(p.canton || '');
        const propLoc = normalize(p.location || '');
        if (!propCant.includes(targetCant) && !propLoc.includes(targetCant)) {
          return false;
        }
      }

      // 7. Geography: Distrito
      if (filterDistrito !== 'ALL') {
        const targetDist = normalize(filterDistrito);
        const propDist = normalize(p.distrito || '');
        const propLoc = normalize(p.location || '');
        if (!propDist.includes(targetDist) && !propLoc.includes(targetDist)) {
          return false;
        }
      }

      // 8. Link Status filter
      if (filterLinkStatus === 'UNLINKED' && alreadyLinkedIds.includes(p.id)) {
        return false;
      }
      if (filterLinkStatus === 'LINKED' && !alreadyLinkedIds.includes(p.id)) {
        return false;
      }

      return true;
    });
  }, [
    properties,
    searchQuery,
    filterAdvisor,
    filterOperation,
    filterCategory,
    filterProvincia,
    filterCanton,
    filterDistrito,
    filterLinkStatus,
    alreadyLinkedIds,
  ]);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    filterAdvisor !== 'ALL' ||
    filterOperation !== 'ALL' ||
    filterCategory !== 'ALL' ||
    filterProvincia !== 'ALL' ||
    filterCanton !== 'ALL' ||
    filterDistrito !== 'ALL' ||
    filterLinkStatus !== 'ALL';

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 modal-floating-overlay"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        mouseDownTargetRef.current = e.target;
      }}
      onClick={(e) => {
        // Prevent accidental closing unless intentionally clicking down and up on backdrop
        if (e.target === e.currentTarget && mouseDownTargetRef.current === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="bg-[#0A0A0A] rounded-2xl max-w-4xl w-[calc(100vw-1rem)] sm:w-full h-[94dvh] sm:h-[90vh] max-h-[960px] flex flex-col overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.95)] border border-white/10 text-[#E0E0E0] modal-floating-card my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#050505] text-white p-3.5 sm:p-4 border-b border-white/10 flex items-center justify-between shrink-0 modal-floating-header">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 mr-2">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#D4AF37] block truncate">
                  Portafolio de Inmuebles
                </span>
                <span className="text-[10px] px-2 py-0.2 rounded-full bg-white/10 text-white/70 font-mono">
                  {filteredProperties.length} de {properties.length}
                </span>
              </div>
              <h3 className="font-serif-luxury text-sm sm:text-base font-semibold text-white truncate">
                Vincular Propiedad a {clientName}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl modal-close-btn flex items-center justify-center bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition cursor-pointer shrink-0"
            aria-label="Cerrar selector"
            title="Cerrar (Esc)"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Filter Controls Bar */}
        <div className="p-3 sm:p-4 bg-[#080808] border-b border-white/10 space-y-2.5 shrink-0">
          {/* Main Search Input */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#D4AF37]/70 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por Código Ref (ej: BBR-769), título, cantón, zona o asesor..."
                className="w-full bg-[#111111] border border-white/15 focus:border-[#D4AF37] text-white text-xs rounded-xl pl-9 pr-8 py-2.5 outline-none transition placeholder:text-white/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-white/40 hover:text-white rounded transition"
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Toggle for Advanced Geography Filters */}
            <button
              type="button"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                showAdvancedFilters || filterProvincia !== 'ALL' || filterCanton !== 'ALL' || filterDistrito !== 'ALL'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37]/40 text-[#D4AF37]'
                  : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
              }`}
              title="Filtros geográficos y avanzados"
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ubicación DTA</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2.5 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold flex items-center gap-1 transition cursor-pointer shrink-0"
                title="Limpiar todos los filtros"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Limpiar</span>
              </button>
            )}
          </div>

          {/* Primary Quick Filters (Advisor, Operation, Category, Status) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {/* Filter by Advisor */}
            <div>
              <label className="block text-[10px] text-white/50 mb-1 font-semibold flex items-center gap-1">
                <User className="w-3 h-3 text-[#D4AF37]" />
                <span>Asesor / Colega:</span>
              </label>
              <select
                value={filterAdvisor}
                onChange={(e) => setFilterAdvisor(e.target.value)}
                className="w-full bg-[#111111] border border-white/15 focus:border-[#D4AF37] text-white text-xs rounded-lg p-2 outline-none"
              >
                <option value="ALL">Todos los Asesores</option>
                {availableAdvisors.map((adv) => (
                  <option key={adv} value={adv}>
                    {adv}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter by Operation */}
            <div>
              <label className="block text-[10px] text-white/50 mb-1 font-semibold flex items-center gap-1">
                <Tag className="w-3 h-3 text-[#D4AF37]" />
                <span>Operación:</span>
              </label>
              <select
                value={filterOperation}
                onChange={(e) => setFilterOperation(e.target.value as any)}
                className="w-full bg-[#111111] border border-white/15 focus:border-[#D4AF37] text-white text-xs rounded-lg p-2 outline-none"
              >
                <option value="ALL">Venta & Alquiler (Todas)</option>
                <option value="VENTA">Solo en Venta</option>
                <option value="ALQUILER">Solo en Alquiler</option>
              </select>
            </div>

            {/* Filter by Category */}
            <div>
              <label className="block text-[10px] text-white/50 mb-1 font-semibold flex items-center gap-1">
                <Home className="w-3 h-3 text-[#D4AF37]" />
                <span>Tipo Inmueble:</span>
              </label>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full bg-[#111111] border border-white/15 focus:border-[#D4AF37] text-white text-xs rounded-lg p-2 outline-none"
              >
                <option value="ALL">Todas las Categorías</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter by Link Status */}
            <div>
              <label className="block text-[10px] text-white/50 mb-1 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-[#D4AF37]" />
                <span>Estado Vinculación:</span>
              </label>
              <select
                value={filterLinkStatus}
                onChange={(e) => setFilterLinkStatus(e.target.value as any)}
                className="w-full bg-[#111111] border border-white/15 focus:border-[#D4AF37] text-white text-xs rounded-lg p-2 outline-none"
              >
                <option value="ALL">Todo el Catálogo</option>
                <option value="UNLINKED">Aún no Vinculadas</option>
                <option value="LINKED">Ya en Portafolio ({alreadyLinkedIds.length})</option>
              </select>
            </div>
          </div>

          {/* Secondary / Geography Filters (Provincia, Cantón, Distrito) */}
          {(showAdvancedFilters || filterProvincia !== 'ALL' || filterCanton !== 'ALL' || filterDistrito !== 'ALL') && (
            <div className="pt-2 border-t border-white/5 grid grid-cols-1 sm:grid-cols-3 gap-2 animate-in fade-in duration-150">
              {/* Provincia */}
              <div>
                <label className="block text-[10px] text-[#D4AF37] mb-1 font-semibold flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  <span>Provincia:</span>
                </label>
                <select
                  value={filterProvincia}
                  onChange={(e) => handleProvinciaChange(e.target.value)}
                  className="w-full bg-[#141414] border border-[#D4AF37]/30 focus:border-[#D4AF37] text-white text-xs rounded-lg p-2 outline-none"
                >
                  <option value="ALL">Todas las Provincias (CR)</option>
                  {COSTA_RICA_PROVINCIAS.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cantón */}
              <div>
                <label className="block text-[10px] text-[#D4AF37] mb-1 font-semibold flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  <span>Cantón:</span>
                </label>
                <select
                  value={filterCanton}
                  onChange={(e) => handleCantonChange(e.target.value)}
                  className="w-full bg-[#141414] border border-[#D4AF37]/30 focus:border-[#D4AF37] text-white text-xs rounded-lg p-2 outline-none"
                >
                  <option value="ALL">Todos los Cantones</option>
                  {availableCantons.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Distrito */}
              <div>
                <label className="block text-[10px] text-[#D4AF37] mb-1 font-semibold flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  <span>Distrito:</span>
                </label>
                <select
                  value={filterDistrito}
                  onChange={(e) => setFilterDistrito(e.target.value)}
                  disabled={availableDistricts.length === 0}
                  className="w-full bg-[#141414] border border-[#D4AF37]/30 focus:border-[#D4AF37] text-white text-xs rounded-lg p-2 outline-none disabled:opacity-40"
                >
                  <option value="ALL">
                    {availableDistricts.length === 0 ? 'Seleccione Cantón' : 'Todos los Distritos'}
                  </option>
                  {availableDistricts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Results List Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 divide-y divide-white/5">
          {filteredProperties.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-white/40">
                <Building className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-white/80">
                No se encontraron propiedades con los filtros especificados
              </p>
              <p className="text-xs text-white/50 max-w-sm mx-auto">
                Pruebe cambiando o borrando el término de búsqueda, o seleccione otra provincia o asesor.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer shadow-md inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer Filtros</span>
              </button>
            </div>
          ) : (
            filteredProperties.map((prop) => {
              const isAlreadyLinked = alreadyLinkedIds.includes(prop.id);
              const isSelected = selectedPropertyId === prop.id;
              const photo = prop.imageUrl || prop.galleryImages?.[0] || '';
              const crcPrice = Math.round(prop.priceUsd * (exchangeRate || 455));
              const advisor = (prop.advisorName || prop.asesorNombre || prop.exclusiveBroker || 'Agencia').trim();
              const isRental = prop.operation === 'ALQUILER';

              return (
                <div
                  key={prop.id}
                  className={`pt-2.5 first:pt-0 transition-all rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group border ${
                    isSelected
                      ? 'bg-[#D4AF37]/10 border-[#D4AF37] shadow-[0_0_15px_rgba(212,175,55,0.2)]'
                      : isAlreadyLinked
                      ? 'bg-emerald-500/[0.04] border-emerald-500/20 hover:border-emerald-500/40'
                      : 'bg-[#121212] border-white/10 hover:border-[#D4AF37]/50 hover:bg-[#161616]'
                  }`}
                >
                  {/* Left: Thumbnail + Basic Info */}
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    {/* Thumbnail */}
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-neutral-900 border border-white/10 shrink-0">
                      {photo ? (
                        <img
                          src={photo}
                          alt={prop.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          loading="lazy"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=300&q=80';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/30">
                          <Building className="w-8 h-8" />
                        </div>
                      )}

                      {/* Operation Pill */}
                      <span
                        className={`absolute top-1 left-1 text-[8px] font-bold px-1.5 py-0.2 rounded shadow ${
                          isRental ? 'bg-cyan-600 text-white' : 'bg-[#D4AF37] text-black'
                        }`}
                      >
                        {isRental ? 'ALQUILER' : 'VENTA'}
                      </span>
                    </div>

                    {/* Details Column */}
                    <div className="min-w-0 flex-1 space-y-1">
                      {/* Code + Status Badges */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white/10 text-[#D4AF37] border border-[#D4AF37]/30">
                          {prop.ref}
                        </span>

                        {prop.category && (
                          <span className="text-[10px] font-medium text-white/60 bg-white/5 px-2 py-0.5 rounded">
                            {prop.category}
                          </span>
                        )}

                        {isAlreadyLinked && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>En Portafolio</span>
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <h4 className="text-xs sm:text-sm font-semibold text-white leading-snug line-clamp-2 group-hover:text-[#D4AF37] transition">
                        {prop.title}
                      </h4>

                      {/* Location: Provincia • Cantón • Distrito */}
                      <div className="flex items-center gap-1 text-[11px] text-white/70 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                        <span className="truncate">
                          {[prop.distrito, prop.canton, prop.provincia].filter(Boolean).join(', ') || prop.location}
                        </span>
                      </div>

                      {/* Specs + Advisor */}
                      <div className="flex items-center gap-3 text-[10px] text-white/50 flex-wrap pt-0.5">
                        {Boolean(prop.bedrooms) && (
                          <span className="flex items-center gap-1">
                            <Bed className="w-3 h-3 text-white/40" />
                            {prop.bedrooms} hab
                          </span>
                        )}
                        {Boolean(prop.bathrooms) && (
                          <span className="flex items-center gap-1">
                            <Bath className="w-3 h-3 text-white/40" />
                            {prop.bathrooms} bñ
                          </span>
                        )}
                        {Boolean(prop.constructionM2 || prop.lotM2) && (
                          <span className="flex items-center gap-1">
                            <Maximize2 className="w-3 h-3 text-white/40" />
                            {prop.constructionM2 || prop.lotM2} m²
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-white/60 font-medium">
                          <User className="w-3 h-3 text-[#D4AF37]/70" />
                          {advisor}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Price & Selection Button */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5 shrink-0">
                    {/* Price display */}
                    <div className="text-left sm:text-right">
                      <div className="text-sm sm:text-base font-bold text-[#D4AF37] leading-tight">
                        ${prop.priceUsd.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-white/50 font-mono">
                        ₡{crcPrice.toLocaleString()}
                      </div>
                    </div>

                    {/* Action Button */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProperty(prop);
                        onClose();
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md ${
                        isSelected
                          ? 'bg-[#D4AF37] text-black shadow-[#D4AF37]/30 scale-105'
                          : 'bg-white/10 hover:bg-[#D4AF37] text-white hover:text-black border border-white/15 hover:border-[#D4AF37]'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                          <span>Seleccionada</span>
                        </>
                      ) : (
                        <>
                          <span>Elegir Inmueble</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-3.5 bg-[#050505] border-t border-white/10 flex items-center justify-between shrink-0 text-xs">
          <div className="text-white/50 text-[11px] truncate mr-2">
            Mostrando <strong className="text-white">{filteredProperties.length}</strong> propiedades disponibles
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition font-medium cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
