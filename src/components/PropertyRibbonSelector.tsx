import React, { useRef, useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Building,
  Plus,
  Check,
  Trash2,
  LayoutGrid,
  StretchHorizontal,
  Search,
  X,
  Tag,
  Users,
  DollarSign,
  MapPin,
  RotateCcw,
  Filter,
} from 'lucide-react';
import { Property } from '../types';
import { MAX_PROPERTIES_CAPACITY } from '../services/propertiesService';
import {
  getPropertyCommercialScheme,
  getSchemeDisplayInfo,
  isPropertyPubliclyVisible,
  isPropertyRefOrIdMatch,
  matchPropertyGeneralQuery,
  matchPropertyApproxPrice,
  matchPropertyLocation,
} from '../utils/propertyCommercialScheme';
import {
  COSTA_RICA_PROVINCIAS,
  getCantonesForProvincia,
  getDistritosForCanton,
} from '../data/costaRicaGeography';

interface PropertyRibbonSelectorProps {
  properties: Property[];
  selectedPropertyId: string;
  onSelectProperty: (property: Property) => void;
  onAddNewProperty?: () => void;
  onDeleteProperty?: (property: Property) => void;
  title?: string;
  subtitle?: string;
  showAddButton?: boolean;
  searchId?: string;
  onSearchIdChange?: (query: string) => void;
  searchAdvisor?: string;
  onSearchAdvisorChange?: (query: string) => void;
  searchPrice?: string;
  onSearchPriceChange?: (val: string) => void;
  searchProvincia?: string;
  onSearchProvinciaChange?: (prov: string) => void;
  searchCanton?: string;
  onSearchCantonChange?: (canton: string) => void;
  searchDistrito?: string;
  onSearchDistritoChange?: (dist: string) => void;
  onClearFilters?: () => void;
  exchangeRate?: number;
}

export const PropertyRibbonSelector: React.FC<PropertyRibbonSelectorProps> = ({
  properties = [],
  selectedPropertyId,
  onSelectProperty,
  onAddNewProperty,
  onDeleteProperty,
  title = 'Selector de Propiedades (Botones de Acceso Directo)',
  subtitle = 'Seleccione directamente cualquier captación para visualizar su ficha técnica completa, fotos y datos',
  showAddButton = false,
  searchId,
  onSearchIdChange,
  searchAdvisor,
  onSearchAdvisorChange,
  searchPrice,
  onSearchPriceChange,
  searchProvincia,
  onSearchProvinciaChange,
  searchCanton,
  onSearchCantonChange,
  searchDistrito,
  onSearchDistritoChange,
  onClearFilters,
  exchangeRate = 455,
}) => {
  const safeProperties = Array.isArray(properties)
    ? properties.filter((p): p is Property => Boolean(p && p.id))
    : [];
  const scrollRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'ribbon'>('grid');
  const [localSearchId, setLocalSearchId] = useState('');
  const [localSearchAdvisor, setLocalSearchAdvisor] = useState('');
  const [localSearchPrice, setLocalSearchPrice] = useState('');
  const [localSearchProvincia, setLocalSearchProvincia] = useState('');
  const [localSearchCanton, setLocalSearchCanton] = useState('');
  const [localSearchDistrito, setLocalSearchDistrito] = useState('');

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('crm_ribbon_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('crm_ribbon_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const isControlledId = typeof onSearchIdChange === 'function';
  const effectiveSearchId = isControlledId ? (searchId || '') : localSearchId;

  const isControlledAdvisor = typeof onSearchAdvisorChange === 'function';
  const effectiveSearchAdvisor = isControlledAdvisor ? (searchAdvisor || '') : localSearchAdvisor;

  const isControlledPrice = typeof onSearchPriceChange === 'function';
  const effectiveSearchPrice = isControlledPrice ? (searchPrice || '') : localSearchPrice;

  const isControlledProvincia = typeof onSearchProvinciaChange === 'function';
  const effectiveSearchProvincia = isControlledProvincia ? (searchProvincia || '') : localSearchProvincia;

  const isControlledCanton = typeof onSearchCantonChange === 'function';
  const effectiveSearchCanton = isControlledCanton ? (searchCanton || '') : localSearchCanton;

  const isControlledDistrito = typeof onSearchDistritoChange === 'function';
  const effectiveSearchDistrito = isControlledDistrito ? (searchDistrito || '') : localSearchDistrito;

  const handleSearchIdChange = (val: string) => {
    if (val.trim().length > 0 && isCollapsed) {
      setIsCollapsed(false);
      try { localStorage.setItem('crm_ribbon_collapsed', 'false'); } catch {}
    }
    if (isControlledId && onSearchIdChange) {
      onSearchIdChange(val);
    } else {
      setLocalSearchId(val);
    }
  };

  const handleSearchAdvisorChange = (val: string) => {
    if (val.trim().length > 0 && isCollapsed) {
      setIsCollapsed(false);
      try { localStorage.setItem('crm_ribbon_collapsed', 'false'); } catch {}
    }
    if (isControlledAdvisor && onSearchAdvisorChange) {
      onSearchAdvisorChange(val);
    } else {
      setLocalSearchAdvisor(val);
    }
  };

  const handleSearchPriceChange = (val: string) => {
    if (val.trim().length > 0 && isCollapsed) {
      setIsCollapsed(false);
      try { localStorage.setItem('crm_ribbon_collapsed', 'false'); } catch {}
    }
    if (isControlledPrice && onSearchPriceChange) {
      onSearchPriceChange(val);
    } else {
      setLocalSearchPrice(val);
    }
  };

  const handleSearchProvinciaChange = (val: string) => {
    if (val && isCollapsed) {
      setIsCollapsed(false);
      try { localStorage.setItem('crm_ribbon_collapsed', 'false'); } catch {}
    }
    if (isControlledProvincia && onSearchProvinciaChange) {
      onSearchProvinciaChange(val);
    } else {
      setLocalSearchProvincia(val);
    }
  };

  const handleSearchCantonChange = (val: string) => {
    if (val && isCollapsed) {
      setIsCollapsed(false);
      try { localStorage.setItem('crm_ribbon_collapsed', 'false'); } catch {}
    }
    if (isControlledCanton && onSearchCantonChange) {
      onSearchCantonChange(val);
    } else {
      setLocalSearchCanton(val);
    }
  };

  const handleSearchDistritoChange = (val: string) => {
    if (val && isCollapsed) {
      setIsCollapsed(false);
      try { localStorage.setItem('crm_ribbon_collapsed', 'false'); } catch {}
    }
    if (isControlledDistrito && onSearchDistritoChange) {
      onSearchDistritoChange(val);
    } else {
      setLocalSearchDistrito(val);
    }
  };

  const handleClearAllFilters = () => {
    if (onClearFilters) {
      onClearFilters();
    }
    handleSearchIdChange('');
    handleSearchAdvisorChange('');
    handleSearchPriceChange('');
    handleSearchProvinciaChange('');
    handleSearchCantonChange('');
    handleSearchDistritoChange('');
  };

  const availableCantones = useMemo(() => {
    if (!effectiveSearchProvincia) return [];
    return getCantonesForProvincia(effectiveSearchProvincia) || [];
  }, [effectiveSearchProvincia]);

  const availableDistritos = useMemo(() => {
    if (!effectiveSearchProvincia || !effectiveSearchCanton) return [];
    return getDistritosForCanton(effectiveSearchProvincia, effectiveSearchCanton) || [];
  }, [effectiveSearchProvincia, effectiveSearchCanton]);

  const activeFiltersCount = useMemo(() => {
    return [
      Boolean(effectiveSearchId),
      Boolean(effectiveSearchAdvisor),
      Boolean(effectiveSearchPrice),
      Boolean(effectiveSearchProvincia),
      Boolean(effectiveSearchCanton),
      Boolean(effectiveSearchDistrito),
    ].filter(Boolean).length;
  }, [
    effectiveSearchId,
    effectiveSearchAdvisor,
    effectiveSearchPrice,
    effectiveSearchProvincia,
    effectiveSearchCanton,
    effectiveSearchDistrito,
  ]);

  const displayedProperties = useMemo(() => {
    if (
      isControlledId ||
      isControlledAdvisor ||
      isControlledPrice ||
      isControlledProvincia ||
      isControlledCanton ||
      isControlledDistrito
    ) {
      return safeProperties;
    }

    const normalizeStr = (s: string) =>
      (s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const rawId = (effectiveSearchId || '').trim();
    const rawAdv = (effectiveSearchAdvisor || '').trim();
    const rawPrice = (effectiveSearchPrice || '').trim();
    const rawProv = (effectiveSearchProvincia || '').trim();
    const rawCanton = (effectiveSearchCanton || '').trim();
    const rawDist = (effectiveSearchDistrito || '').trim();

    return safeProperties.filter((p) => {
      // 1. Filtro inteligente multicriterio por ID / Ref / Título / Categoría / Ubicación
      if (rawId) {
        if (!matchPropertyGeneralQuery(p, rawId)) return false;
      }

      // 2. Filtro estricto por Asesor / Tercero
      if (rawAdv) {
        const term = normalizeStr(rawAdv);
        const advisor = normalizeStr(p.advisorName || p.asesorNombre || '');
        const broker = normalizeStr(p.exclusiveBroker || '');
        const tercero = normalizeStr(`${p.nombreTercero || ''} ${p.empresaTercero || ''}`);
        const owner = normalizeStr(`${p.ownerName || ''} ${p.contactName || ''}`);
        const sharedBrokers = (p.corredoresCompartidos || [])
          .map((c) => normalizeStr(`${c.nombre || ''} ${c.empresa || ''}`))
          .join(' ');
        const comisionAsesor = normalizeStr(p.comisionCompartida?.asesor || '');
        const comisionTercero = normalizeStr(`${p.comisionCompartida?.nombreTercero || ''} ${p.comisionCompartida?.empresaTercero || ''}`);

        const pool = `${advisor} ${broker} ${tercero} ${owner} ${sharedBrokers} ${comisionAsesor} ${comisionTercero}`;
        if (!pool.includes(term)) return false;
      }

      // 3. Filtro por Monto Aproximado
      if (rawPrice) {
        if (!matchPropertyApproxPrice(p, rawPrice, exchangeRate)) return false;
      }

      // 4. Filtro por Ubicación Geográfica
      if (rawProv || rawCanton || rawDist) {
        if (!matchPropertyLocation(p, rawProv, rawCanton, rawDist)) return false;
      }

      return true;
    });
  }, [
    safeProperties,
    effectiveSearchId,
    effectiveSearchAdvisor,
    effectiveSearchPrice,
    effectiveSearchProvincia,
    effectiveSearchCanton,
    effectiveSearchDistrito,
    isControlledId,
    isControlledAdvisor,
    isControlledPrice,
    isControlledProvincia,
    isControlledCanton,
    isControlledDistrito,
    exchangeRate,
  ]);

  const selectedProp = useMemo(() => {
    return safeProperties.find((p) => p.id === selectedPropertyId) || displayedProperties[0] || null;
  }, [safeProperties, selectedPropertyId, displayedProperties]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 320;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  return (
    <div
      className="rounded-2xl p-3.5 sm:p-4 border shadow-lg space-y-3 transition-colors duration-200"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Header with Title & Navigation Controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-lg border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--badge-tag-bg)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-primary)',
              }}
            >
              <Building className="w-3.5 h-3.5" />
            </div>
            <h3 className="font-serif-luxury text-sm sm:text-base font-normal truncate" style={{ color: 'var(--text-primary)' }}>
              {title}
            </h3>
            <span
              className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border shrink-0"
              style={{
                backgroundColor: 'var(--badge-tag-bg)',
                color: 'var(--accent-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              title={`Capacidad del CRM: Administre desde 1 hasta ${MAX_PROPERTIES_CAPACITY} propiedades captadas activas`}
            >
              {displayedProperties.length} {displayedProperties.length === safeProperties.length ? `de ${safeProperties.length}` : `filtradas de ${safeProperties.length}`}
            </span>
          </div>
          {subtitle && (
            <p className="text-[11px] mt-0.5 truncate hidden sm:block" style={{ color: 'var(--text-secondary)' }}>
              {subtitle}
            </p>
          )}
        </div>

        {/* View Switcher & Action Controls */}
        <div className="flex items-center gap-2">
          {/* Switch Grid / Ribbon */}
          <div
            className="flex items-center rounded-lg border p-0.5"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className="px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
              style={{
                backgroundColor: viewMode === 'grid' ? 'var(--accent-primary)' : 'transparent',
                color: viewMode === 'grid' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
              title="Vista de Botones Estáticos (Recomendado)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Botones</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('ribbon')}
              className="px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
              style={{
                backgroundColor: viewMode === 'ribbon' ? 'var(--accent-primary)' : 'transparent',
                color: viewMode === 'ribbon' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
              title="Vista Cinta Horizontal"
            >
              <StretchHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cinta</span>
            </button>
          </div>

          {viewMode === 'ribbon' && (
            <>
              <button
                type="button"
                onClick={() => scroll('left')}
                className="w-7 h-7 rounded-lg border flex items-center justify-center transition cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-surface-raised)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title="Desplazar a la izquierda"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scroll('right')}
                className="w-7 h-7 rounded-lg border flex items-center justify-center transition cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-surface-raised)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title="Desplazar a la derecha"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {showAddButton && onAddNewProperty && (
            <button
              type="button"
              onClick={onAddNewProperty}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs shadow-md transition cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
              title="Registrar Nueva Captación en el CRM"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nueva Propiedad</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleCollapse}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs transition cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            title={isCollapsed ? 'Expandir selector de propiedades' : 'Contraer selector para mayor espacio'}
          >
            {isCollapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline text-[11px]">Ver Catálogo</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline text-[11px]">Ocultar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Barra Multicriterio de Búsqueda y Filtros */}
      <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2">
        {/* 1. Búsqueda por ID / Ref */}
        <div className="relative flex-1 min-w-[130px] sm:min-w-[150px]">
          <Tag className="w-3.5 h-3.5 text-[#D4AF37] absolute left-2.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={effectiveSearchId}
            onChange={(e) => handleSearchIdChange(e.target.value)}
            placeholder="ID, Ref, Bodega, Casa, Zona..."
            className="w-full pl-8 pr-7 py-1.5 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-xs font-mono text-[var(--text-primary)] placeholder-[var(--text-secondary)] outline-none focus:border-[#D4AF37] transition shadow-inner"
          />
          {effectiveSearchId && (
            <button
              type="button"
              onClick={() => handleSearchIdChange('')}
              className="absolute right-2 top-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs cursor-pointer p-0.5"
              title="Limpiar ID"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* 2. Búsqueda por Asesor / Colega Tercerizado */}
        <div className="relative flex-1 min-w-[130px] sm:min-w-[160px]">
          <Users className="w-3.5 h-3.5 text-blue-400 absolute left-2.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={effectiveSearchAdvisor}
            onChange={(e) => handleSearchAdvisorChange(e.target.value)}
            placeholder="Asesor / Tercero..."
            className="w-full pl-8 pr-7 py-1.5 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] outline-none focus:border-blue-400 transition shadow-inner"
          />
          {effectiveSearchAdvisor && (
            <button
              type="button"
              onClick={() => handleSearchAdvisorChange('')}
              className="absolute right-2 top-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs cursor-pointer p-0.5"
              title="Limpiar Asesor"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* 3. Buscador por Monto o Rango en Dólares / Colones ($ / ₡) */}
        <div className="relative flex-1 min-w-[130px] sm:min-w-[160px]">
          <DollarSign className="w-3.5 h-3.5 text-emerald-400 absolute left-2.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={effectiveSearchPrice}
            onChange={(e) => handleSearchPriceChange(e.target.value)}
            placeholder="Monto o rango ($ / ₡, ej: 100M - 150M)..."
            title="Ejemplos: entre 100.000.000 y 150.000.000 colones, 150k - 250k usd, 100M a 150M, $1,500"
            className="w-full pl-8 pr-7 py-1.5 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-xs font-mono text-[var(--text-primary)] placeholder-[var(--text-secondary)] outline-none focus:border-emerald-400 transition shadow-inner"
          />
          {effectiveSearchPrice && (
            <button
              type="button"
              onClick={() => handleSearchPriceChange('')}
              className="absolute right-2 top-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs cursor-pointer p-0.5"
              title="Limpiar Precio"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* 4. Selector de Provincia */}
        <div className="relative min-w-[110px] sm:min-w-[130px]">
          <MapPin className="w-3 h-3 text-amber-400 absolute left-2.5 top-2.5 pointer-events-none" />
          <select
            value={effectiveSearchProvincia}
            onChange={(e) => {
              const prov = e.target.value;
              handleSearchProvinciaChange(prov);
              handleSearchCantonChange('');
              handleSearchDistritoChange('');
            }}
            className="w-full pl-7 pr-3 py-1.5 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37] transition cursor-pointer"
            title="Filtrar por Provincia de Costa Rica"
          >
            <option value="">Provincia (Todas)</option>
            {COSTA_RICA_PROVINCIAS.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
        </div>

        {/* 5. Selector de Cantón */}
        <div className="relative min-w-[110px] sm:min-w-[130px]">
          <select
            value={effectiveSearchCanton}
            onChange={(e) => {
              handleSearchCantonChange(e.target.value);
              handleSearchDistritoChange('');
            }}
            disabled={!effectiveSearchProvincia}
            className={`w-full px-2.5 py-1.5 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37] transition cursor-pointer ${
              !effectiveSearchProvincia ? 'opacity-40 cursor-not-allowed' : ''
            }`}
            title="Filtrar por Cantón"
          >
            <option value="">Cantón (Todos)</option>
            {availableCantones.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* 6. Selector de Distrito */}
        <div className="relative min-w-[110px] sm:min-w-[130px]">
          <select
            value={effectiveSearchDistrito}
            onChange={(e) => handleSearchDistritoChange(e.target.value)}
            disabled={!effectiveSearchCanton}
            className={`w-full px-2.5 py-1.5 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] outline-none focus:border-[#D4AF37] transition cursor-pointer ${
              !effectiveSearchCanton ? 'opacity-40 cursor-not-allowed' : ''
            }`}
            title="Filtrar por Distrito"
          >
            <option value="">Distrito (Todos)</option>
            {availableDistritos.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* 7. Botón Limpiar Todos los Filtros */}
        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={handleClearAllFilters}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-rose-400 bg-rose-500/10 border-rose-500/20 hover:bg-rose-500/20 transition cursor-pointer shrink-0"
            title="Limpiar todos los filtros y mostrar catálogo completo"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Limpiar ({activeFiltersCount})</span>
          </button>
        )}
      </div>

      {/* Selector de Propiedades: Cuadrícula de Botones Estáticos, Cinta o Barra Colapsada */}
      {isCollapsed ? (
        <div
          className="rounded-xl border p-2.5 sm:p-3 flex items-center justify-between gap-3 transition-colors shadow-sm"
          style={{
            backgroundColor: 'var(--bg-surface-raised)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            {selectedProp ? (
              <>
                <div
                  className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 border"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <img
                    src={selectedProp.imageUrl}
                    alt={selectedProp.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=300&q=80';
                    }}
                  />
                  <span className="absolute bottom-0 left-0 right-0 bg-black/85 text-[8px] font-mono font-bold text-center text-white py-0.2">
                    {selectedProp.ref}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border"
                      style={{
                        backgroundColor: 'var(--badge-tag-bg)',
                        color: 'var(--accent-primary)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      Captación Activa: {selectedProp.ref}
                    </span>
                    <span className="text-xs font-bold text-emerald-400">
                      ${selectedProp.priceUsd ? selectedProp.priceUsd.toLocaleString() : ((selectedProp as any).price ? (selectedProp as any).price.toLocaleString() : '0')} USD
                    </span>
                    {selectedProp.location && (
                      <span className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                        • {selectedProp.location.split(',')[0]}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-serif-luxury font-medium truncate mt-0.5" style={{ color: 'var(--text-primary)' }}>
                    {selectedProp.title}
                  </p>
                </div>
              </>
            ) : (
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Catálogo colapsado ({displayedProperties.length} captaciones disponibles).
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={toggleCollapse}
            className="px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 shadow-sm"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Desplegar Catálogo ({displayedProperties.length})</span>
          </button>
        </div>
      ) : displayedProperties.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-dashed border-white/10 bg-black/20 space-y-2">
          <Building className="w-8 h-8 mx-auto text-white/30" />
          <p className="text-xs text-[var(--text-secondary)]">
            No se encontraron captaciones para el filtro aplicado.
          </p>
          <button
            type="button"
            onClick={() => {
              handleSearchIdChange('');
              handleSearchAdvisorChange('');
            }}
            className="text-xs text-[#D4AF37] hover:underline font-semibold cursor-pointer"
          >
            Limpiar filtros de búsqueda
          </button>
        </div>
      ) : (
      <div
        ref={scrollRef}
        className={
          viewMode === 'grid'
            ? 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 pt-1'
            : 'flex gap-2.5 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar scroll-smooth snap-x snap-mandatory'
        }
      >
        {displayedProperties.map((prop) => {
          if (!prop || !prop.id) return null;
          const isSelected = prop.id === selectedPropertyId;
          const totalPhotos = 1 + (prop.galleryImages?.length || 0);
          const scheme = getPropertyCommercialScheme(prop);
          const schemeInfo = getSchemeDisplayInfo(scheme);

          return (
            <div
              key={prop.id}
              onClick={() => onSelectProperty(prop)}
              className={`${
                viewMode === 'grid' ? 'w-full' : 'snap-start shrink-0 w-[240px] sm:w-[270px]'
              } rounded-xl border p-2.5 flex gap-3 transition-all duration-200 cursor-pointer text-left select-none relative group`}
              style={{
                backgroundColor: isSelected ? 'var(--bg-surface-raised)' : 'var(--bg-main)',
                borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                boxShadow: isSelected ? '0 0 16px var(--badge-tag-bg)' : undefined,
              }}
            >
              {/* Thumbnail Container */}
              <div
                className="relative w-20 sm:w-24 h-20 sm:h-22 rounded-lg overflow-hidden shrink-0 border"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <img
                  src={prop.imageUrl}
                  alt={prop.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=300&q=80';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>

                {/* Ref & Operation Badge */}
                <span className="absolute top-1 left-1 text-[8px] font-mono font-bold bg-black/80 text-white px-1.5 py-0.2 rounded border border-white/10">
                  {prop.ref}
                </span>

                {/* Commercial Scheme Badge */}
                <span
                  className={`absolute top-1 right-1 text-[7px] font-mono font-bold px-1.5 py-0.2 rounded border shadow-md backdrop-blur-sm ${
                    scheme === 'INTERMEDIACION_TERCEROS'
                      ? 'bg-purple-950/90 text-purple-300 border-purple-400/50'
                      : scheme === 'COLEGAJE_DIRECTO'
                      ? 'bg-emerald-950/90 text-emerald-300 border-emerald-400/50'
                      : scheme === 'DESARROLLADOR'
                      ? 'bg-blue-950/90 text-blue-300 border-blue-400/50'
                      : 'bg-black/85 text-amber-300 border-amber-400/50'
                  }`}
                  title={schemeInfo.label}
                >
                  {scheme === 'INTERMEDIACION_TERCEROS'
                    ? '🌐 Terceros'
                    : scheme === 'COLEGAJE_DIRECTO'
                    ? '🤝 Colegaje'
                    : scheme === 'DESARROLLADOR'
                    ? '🏗️ Proyecto'
                    : '⭐ 100% Directa'}
                </span>

                {/* Visibility Badge (Solo CRM vs Pública) */}
                {!isPropertyPubliclyVisible(prop) && (
                  <span
                    className="absolute bottom-1 left-1 text-[7px] bg-amber-500 text-black font-mono font-bold px-1.5 py-0.5 rounded shadow-md"
                    title="Inventario Privado de Terceros (Solo visible en CRM, oculto en la página web pública)"
                  >
                    🔒 SOLO CRM
                  </span>
                )}

                {/* Total Photos Badge */}
                <span
                  className="absolute bottom-1 right-1 text-[8px] bg-black/85 text-white border border-white/25 px-1.5 py-0.5 rounded font-mono font-bold shadow-md"
                >
                  📷 {totalPhotos}
                </span>
              </div>

              {/* Information Column */}
              <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                <div>
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="text-[9px] uppercase tracking-wider truncate" style={{ color: 'var(--text-secondary)' }}>
                      {prop.location.split(',')[0]}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {onDeleteProperty && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteProperty(prop);
                          }}
                          className="p-1 rounded bg-black/60 hover:bg-rose-500/80 text-white/60 hover:text-white transition cursor-pointer"
                          title={`Eliminar captación ${prop.ref}`}
                        >
                          <Trash2 className="w-2.5 h-2.5 text-rose-400" />
                        </button>
                      )}
                      {isSelected && (
                        <span
                          className="text-[8px] font-bold px-1.5 py-0.2 rounded-full flex items-center gap-0.5 shrink-0 animate-in fade-in"
                          style={{
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--accent-contrast)',
                          }}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                          Activa
                        </span>
                      )}
                    </div>
                  </div>

                  <h4
                    className="text-xs font-serif-luxury font-medium leading-snug line-clamp-2 transition-colors"
                    style={{ color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)' }}
                    title={prop.title}
                  >
                    {prop.title}
                  </h4>
                </div>

                <div className="pt-1 border-t mt-1" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-xs sm:text-sm font-serif-luxury font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                      ${prop.priceUsd.toLocaleString()}{' '}
                      <span className="text-[9px] font-sans font-normal" style={{ color: 'var(--text-secondary)' }}>USD</span>
                    </span>
                  </div>

                  <span className="text-[9px] block truncate font-mono" style={{ color: 'var(--text-secondary)' }}>
                    {prop.constructionM2} m² const. {prop.bedrooms ? `• ${prop.bedrooms} hab` : ''}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
};
