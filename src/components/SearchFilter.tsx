import React, { useState, useMemo } from 'react';
import { COSTA_RICA_GEO, COSTA_RICA_PROVINCIAS, getCantonesForProvincia, getDistritosForCanton, findProvinciaForCanton } from '../data/costaRicaGeography';
import {
  Search,
  Trees,
  Home,
  Sparkles,
  Building2,
  Warehouse,
  Compass,
  MapPin,
  CheckCircle2,
  Filter,
  Layers,
  DollarSign,
  Coins,
} from 'lucide-react';
import { PropertyCategory } from '../types';
import { useLanguage } from '../context/LanguageContext';

export interface SearchFilterState {
  operation:
    | 'Todos'
    | 'Compra'
    | 'CompraFinanciamiento'
    | 'CompraFondosPropios'
    | 'Alquiler'
    | 'AlquilerOpcionCompra';
  propertyType: string;
  currency: 'USD' | 'CRC';
  provincia: string;
  canton: string;
  distrito: string;
  zone: string;
  maxPrice: string;
}

interface SearchFilterProps {
  filterState: SearchFilterState;
  onChange: (newFilter: Partial<SearchFilterState>) => void;
  filteredCount: number;
  onSearchClick: () => void;
}

// Categorías refinadas con división expresa de Lotes Residenciales y en Condominio
const CATEGORY_CHIPS = [
  { id: 'Todos', labelEs: 'Todos', labelEn: 'All', icon: null },
  { id: 'Lotes', labelEs: 'Lotes (Todos)', labelEn: 'Lots (All)', icon: Trees },
  { id: 'Lote residencial', labelEs: 'Lote Residencial', labelEn: 'Residential Lot', icon: Compass },
  { id: 'Lote en condominio', labelEs: 'Lote en Condominio', labelEn: 'Gated Comm. Lot', icon: Trees },
  { id: 'Casas', labelEs: 'Casas', labelEn: 'Houses', icon: Home },
  { id: 'Casas de lujo', labelEs: 'Casas de Lujo', labelEn: 'Luxury Homes', icon: Sparkles },
  { id: 'Apartamento', labelEs: 'Apartamento', labelEn: 'Condos & Apts', icon: Building2 },
  { id: 'Lote rural', labelEs: 'Lote Rural', labelEn: 'Country Land', icon: Trees },
  { id: 'Lote de playa', labelEs: 'Lote de Playa', labelEn: 'Beach Lot', icon: MapPin },
  { id: 'Edificio comercial', labelEs: 'Edificio Comercial', labelEn: 'Commercial', icon: Building2 },
  { id: 'Bodegas industriales', labelEs: 'Bodegas Industriales', labelEn: 'Industrial', icon: Warehouse },
];

// Datos geográficos de Costa Rica vinculados a las propiedades
const COSTA_RICA_GEO: Record<string, Record<string, string[]>> = {
  'San José': {
    'Escazú': ['Todos', 'San Rafael', 'Jaboncillos', 'Guachipelín', 'Escazú Centro'],
    'Santa Ana': ['Todos', 'Pozos', 'Lindora', 'Piedades', 'Santa Ana Centro'],
    'San José (Cantón)': ['Todos', 'Rohrmoser', 'Paseo Colón', 'Sabana', 'Mata Redonda'],
    'Puriscal': ['Todos', 'Santiago', 'Mercedes Sur', 'Barbacoas'],
  },
  'Guanacaste': {
    'Santa Cruz': ['Todos', 'Tamarindo', 'Flamingo', 'Brasilito', 'Conchal', 'Cabo Velas'],
    'Nicoya': ['Todos', 'Nicoya Centro', 'Nosara', 'Sámara'],
    'Liberia': ['Todos', 'Liberia Centro', 'Nacascolo', 'Curubandé'],
  },
  'Alajuela': {
    'Alajuela': ['Todos', 'La Guácima', 'San Antonio', 'Alajuela Centro'],
    'San Ramón': ['Todos', 'San Ramón Centro', 'Santiago', 'Piedades'],
  },
  'Heredia': {
    'Heredia': ['Todos', 'Heredia Centro', 'Mercedes', 'San Francisco'],
    'Belén': ['Todos', 'San Antonio', 'La Ribera', 'La Asunción'],
  },
  'Cartago': {
    'Cartago': ['Todos', 'Oriental', 'Occidental', 'San Nicolás'],
  },
  'Puntarenas': {
    'Garabito': ['Todos', 'Jacó', 'Herradura'],
  },
  'Limón': {
    'Talamanca': ['Todos', 'Puerto Viejo', 'Cahuita'],
  },
};

export const SearchFilter: React.FC<SearchFilterProps> = ({
  filterState,
  onChange,
  filteredCount,
  onSearchClick,
}) => {
  const { language, t } = useLanguage();
  const isEn = language === 'en';
  const [geoTab, setGeoTab] = useState<'provincia' | 'canton' | 'distrito'>('provincia');
  const isRent = filterState.operation === 'Alquiler';
  const isUSD = filterState.currency === 'USD';

  // Cantones disponibles según provincia seleccionada
  const availableCantons = useMemo(() => {
    if (filterState.provincia !== 'Todas') {
      return ['Todos', ...getCantonesForProvincia(filterState.provincia)];
    }
    return [
      'Todos',
      'Escazú',
      'Santa Ana',
      'San José',
      'Santa Cruz',
      'Liberia',
      'Nicoya',
      'Alajuela',
      'Heredia',
      'Belén',
      'Cartago',
      'Garabito',
      'Quepos',
      'Talamanca',
    ];
  }, [filterState.provincia]);

  // Distritos disponibles según cantón seleccionado
  const availableDistricts = useMemo(() => {
    if (filterState.provincia !== 'Todas' && filterState.canton !== 'Todos') {
      return ['Todos', ...getDistritosForCanton(filterState.provincia, filterState.canton)];
    }
    if (filterState.canton !== 'Todos') {
      const foundProv = findProvinciaForCanton(filterState.canton) || 'San José';
      return ['Todos', ...getDistritosForCanton(foundProv, filterState.canton)];
    }
    return ['Todos', 'San Rafael', 'Pozos', 'Lindora', 'Rohrmoser', 'Sabana', 'Cabo Velas', 'Tamarindo', 'Jacó', 'Manuel Antonio'];
  }, [filterState.provincia, filterState.canton]);

  return (
    <section className="px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 -mt-5 w-full relative z-20" id="filtros">
      <div
        className="rounded-2xl shadow-[var(--card-shadow)] border p-4 sm:p-6 backdrop-blur-md transition-colors duration-250"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        
        {/* Top: Clasificación Comercial (5 filtros) y Moneda (USD / CRC) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 mb-3">
          {/* Operation Division */}
          <div
            className="grid grid-cols-2 sm:flex sm:flex-wrap p-1 gap-1 rounded-xl text-xs font-semibold flex-1 border"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {[
              { key: 'Todos', label: isEn ? 'All' : 'Todo' },
              { key: 'CompraFinanciamiento', label: isEn ? 'Financed Purchase' : 'Compra con Financiamiento' },
              { key: 'CompraFondosPropios', label: isEn ? 'Own Funds (Cash)' : 'Compras Fondos Propios' },
              { key: 'Alquiler', label: isEn ? 'For Rent' : 'Alquileres' },
              { key: 'AlquilerOpcionCompra', label: isEn ? 'Rent & Buy Option' : 'Alquileres y Opción Compra' },
            ].map((tab) => {
              const isActive =
                filterState.operation === tab.key ||
                (filterState.operation === 'Compra' && tab.key === 'CompraFinanciamiento');
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-active={isActive ? 'true' : 'false'}
                  onClick={() => onChange({ operation: tab.key as any })}
                  className={`filter-tab-btn sm:flex-1 min-h-[38px] py-2 px-2.5 rounded-lg transition-colors duration-150 text-[10px] tracking-wider uppercase cursor-pointer text-center ${
                    isActive
                      ? 'filter-tab-active bg-[var(--accent-primary)] !text-white font-bold shadow-xs'
                      : 'filter-tab-inactive bg-transparent font-semibold hover:text-[var(--accent-primary)]'
                  }`}
                  style={{
                    backgroundColor: isActive ? 'var(--accent-primary)' : 'transparent',
                    color: isActive ? '#FFFFFF' : 'var(--text-secondary)',
                    fontWeight: isActive ? 700 : 600,
                  }}
                >
                  <span
                    className={isActive ? '!text-white font-bold' : 'font-semibold'}
                    style={{ color: isActive ? '#FFFFFF' : 'var(--text-secondary)' }}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Moneda de Búsqueda: Colones o Dólares */}
          <div
            className="flex p-1 rounded-xl text-xs border self-end lg:self-auto shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              id="filter-currency-usd-btn"
              data-active={isUSD ? 'true' : 'false'}
              onClick={() => onChange({ currency: 'USD' })}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors duration-150 flex items-center gap-1 cursor-pointer ${
                isUSD
                  ? 'filter-tab-active bg-[var(--accent-primary)] !text-white'
                  : 'filter-tab-inactive bg-transparent'
              }`}
              style={{
                backgroundColor: isUSD ? 'var(--accent-primary)' : 'transparent',
                color: isUSD ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              <span
                className={isUSD ? '!text-white font-bold' : ''}
                style={{ color: isUSD ? '#FFFFFF' : 'var(--text-secondary)' }}
              >
                USD $
              </span>
            </button>
            <button
              type="button"
              id="filter-currency-crc-btn"
              data-active={!isUSD ? 'true' : 'false'}
              onClick={() => onChange({ currency: 'CRC' })}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors duration-150 flex items-center gap-1 cursor-pointer ${
                !isUSD
                  ? 'filter-tab-active bg-[var(--accent-primary)] !text-white'
                  : 'filter-tab-inactive bg-transparent'
              }`}
              style={{
                backgroundColor: !isUSD ? 'var(--accent-primary)' : 'transparent',
                color: !isUSD ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              <span
                className={!isUSD ? '!text-white font-bold' : ''}
                style={{ color: !isUSD ? '#FFFFFF' : 'var(--text-secondary)' }}
              >
                CRC ₡
              </span>
            </button>
          </div>
        </div>

        {/* Horizontal Quick Category Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 scrollbar-none -mx-1 px-1">
          {CATEGORY_CHIPS.map((chip) => {
            const isSelected = filterState.propertyType === chip.id;
            const IconComponent = chip.icon;
            return (
              <button
                key={chip.id}
                type="button"
                data-active={isSelected ? 'true' : 'false'}
                onClick={() => onChange({ propertyType: chip.id })}
                className={`flex-shrink-0 min-h-[38px] flex items-center gap-1.5 text-[11px] px-3 py-2 rounded-xl border transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'filter-tab-active bg-[var(--accent-primary)] !text-white border-[var(--accent-primary)] font-bold shadow-xs'
                    : 'filter-tab-inactive bg-[var(--bg-surface-raised)] border-[var(--border-subtle)] font-medium hover:border-[var(--accent-primary)]'
                }`}
                style={{
                  backgroundColor: isSelected ? 'var(--accent-primary)' : 'var(--bg-surface-raised)',
                  borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: isSelected ? '#FFFFFF' : 'var(--text-primary)',
                  fontWeight: isSelected ? 700 : 500,
                }}
              >
                {IconComponent && (
                  <IconComponent
                    className={`w-3 h-3 ${isSelected ? '!text-white' : 'text-[var(--accent-primary)]'}`}
                    style={{ color: isSelected ? '#FFFFFF' : 'var(--accent-primary)' }}
                  />
                )}
                <span
                  className={isSelected ? '!text-white font-bold' : 'font-medium'}
                  style={{ color: isSelected ? '#FFFFFF' : 'var(--text-primary)' }}
                >
                  {isEn ? chip.labelEn : chip.labelEs}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick Filter Form Fields */}
        <div className="space-y-3 text-xs">
          {/* Clasificación Principal con desglose expreso */}
          <div>
            <label className="block text-[10px] uppercase tracking-[0.2em] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              {isEn ? 'Property Classification' : 'Clasificación de Inmueble'}
            </label>
            <select
              value={filterState.propertyType}
              onChange={(e) => onChange({ propertyType: e.target.value })}
              className="w-full text-xs rounded-xl py-2 px-3 outline-none transition cursor-pointer border"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="Todos">
                {isEn ? 'All Categories' : 'Todas las categorías'}
              </option>
              
              <optgroup label={isEn ? '── LOTS & LAND (EXPANDED SELECTION) ──' : '── LOTES Y TERRENOS (DIVISIÓN EXPRESA) ──'} style={{ color: 'var(--accent-primary)' }}>
                <option value="Lotes">
                  {isEn ? '🌿 All Lots & Land' : '🌿 Todos los Lotes y Terrenos'}
                </option>
                <option value="Lote residencial">
                  {isEn ? '📐 Residential Lot (Open / Standalone)' : '📐 Lote Residencial (Abierto / Independiente)'}
                </option>
                <option value="Lote en condominio">
                  {isEn ? '🏡 Exclusive Gated Community Lot' : '🏡 Lote en Condominio Exclusivo'}
                </option>
                <option value="Lote rural">
                  {isEn ? '🌾 Rural Lot / Country Acreage' : '🌾 Lote Rural / Finca Campestre'}
                </option>
                <option value="Lote de playa">
                  {isEn ? '🏖️ Beach / Coastal Lot' : '🏖️ Lote de Playa / Costa'}
                </option>
              </optgroup>

              <optgroup label={isEn ? '── RESIDENTIAL BUILDINGS ──' : '── RESIDENCIAL CONSTRUIDO ──'} style={{ color: 'var(--accent-primary)' }}>
                <option value="Casas">
                  {isEn ? '🏡 Houses (General)' : '🏡 Casas (General)'}
                </option>
                <option value="Casas de lujo">
                  {isEn ? '✨ Luxury Homes / Architect Designed' : '✨ Casas de Lujo / Residencia de Autor'}
                </option>
                <option value="Apartamento">
                  {isEn ? '🏢 Contemporary Apartment / Condo' : '🏢 Apartamento Contemporáneo'}
                </option>
              </optgroup>

              <optgroup label={isEn ? '── COMMERCIAL & INDUSTRIAL ──' : '── COMERCIAL & INDUSTRIAL ──'} style={{ color: 'var(--accent-primary)' }}>
                <option value="Edificio comercial">
                  {isEn ? '🏛️ Commercial / Corporate Office' : '🏛️ Edificio Comercial / Corporativo'}
                </option>
                <option value="Bodegas industriales">
                  {isEn ? '🏭 Industrial Warehouses / Logistics' : '🏭 Bodegas Industriales / Logísticas'}
                </option>
              </optgroup>
            </select>
          </div>

          {/* AFINAR ZONA / PROVINCIA / CANTÓN / DISTRITO */}
          <div
            className="p-2.5 rounded-xl space-y-2 border"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase tracking-[0.2em] font-medium flex items-center gap-1" style={{ color: 'var(--accent-primary)' }}>
                <MapPin className="w-3 h-3" style={{ color: 'var(--accent-primary)' }} />
                {isEn ? 'Geographic Location in Costa Rica' : 'Ubicación Geográfica en Costa Rica'}
              </label>
              {(filterState.provincia !== 'Todas' || filterState.canton !== 'Todos' || filterState.distrito !== 'Todos') && (
                <button
                  type="button"
                  onClick={() => onChange({ provincia: 'Todas', canton: 'Todos', distrito: 'Todos', zone: 'Todas' })}
                  className="text-[9px] underline cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {isEn ? 'Reset location' : 'Restablecer zona'}
                </button>
              )}
            </div>

            {/* Sub-pestañas para Provincia, Cantón y Distrito */}
            <div
              className="flex p-0.5 rounded-lg border text-[10px]"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                data-active={geoTab === 'provincia' ? 'true' : 'false'}
                onClick={() => setGeoTab('provincia')}
                className={`flex-1 py-1 rounded transition cursor-pointer ${
                  geoTab === 'provincia'
                    ? 'filter-tab-active bg-[var(--accent-primary)] !text-white font-bold shadow-xs'
                    : 'filter-tab-inactive bg-transparent font-semibold hover:text-[var(--accent-primary)]'
                }`}
                style={{
                  backgroundColor: geoTab === 'provincia' ? 'var(--accent-primary)' : 'transparent',
                  color: geoTab === 'provincia' ? '#FFFFFF' : 'var(--text-secondary)',
                  fontWeight: geoTab === 'provincia' ? 700 : 600,
                }}
              >
                <span
                  className={geoTab === 'provincia' ? '!text-white font-bold' : ''}
                  style={{ color: geoTab === 'provincia' ? '#FFFFFF' : 'var(--text-secondary)' }}
                >
                  1. {isEn ? 'Province' : 'Provincia'} {filterState.provincia !== 'Todas' ? `(${filterState.provincia.split(' ')[0]})` : ''}
                </span>
              </button>
              <button
                type="button"
                data-active={geoTab === 'canton' ? 'true' : 'false'}
                onClick={() => setGeoTab('canton')}
                className={`flex-1 py-1 rounded transition cursor-pointer ${
                  geoTab === 'canton'
                    ? 'filter-tab-active bg-[var(--accent-primary)] !text-white font-bold shadow-xs'
                    : 'filter-tab-inactive bg-transparent font-semibold hover:text-[var(--accent-primary)]'
                }`}
                style={{
                  backgroundColor: geoTab === 'canton' ? 'var(--accent-primary)' : 'transparent',
                  color: geoTab === 'canton' ? '#FFFFFF' : 'var(--text-secondary)',
                  fontWeight: geoTab === 'canton' ? 700 : 600,
                }}
              >
                <span
                  className={geoTab === 'canton' ? '!text-white font-bold' : ''}
                  style={{ color: geoTab === 'canton' ? '#FFFFFF' : 'var(--text-secondary)' }}
                >
                  2. {isEn ? 'Canton' : 'Cantón'} {filterState.canton !== 'Todos' ? `(${filterState.canton.split(' ')[0]})` : ''}
                </span>
              </button>
              <button
                type="button"
                data-active={geoTab === 'distrito' ? 'true' : 'false'}
                onClick={() => setGeoTab('distrito')}
                className={`flex-1 py-1 rounded transition cursor-pointer ${
                  geoTab === 'distrito'
                    ? 'filter-tab-active bg-[var(--accent-primary)] !text-white font-bold shadow-xs'
                    : 'filter-tab-inactive bg-transparent font-semibold hover:text-[var(--accent-primary)]'
                }`}
                style={{
                  backgroundColor: geoTab === 'distrito' ? 'var(--accent-primary)' : 'transparent',
                  color: geoTab === 'distrito' ? '#FFFFFF' : 'var(--text-secondary)',
                  fontWeight: geoTab === 'distrito' ? 700 : 600,
                }}
              >
                <span
                  className={geoTab === 'distrito' ? '!text-white font-bold' : ''}
                  style={{ color: geoTab === 'distrito' ? '#FFFFFF' : 'var(--text-secondary)' }}
                >
                  3. {isEn ? 'District' : 'Distrito'} {filterState.distrito !== 'Todos' ? `(${filterState.distrito.split(' ')[0]})` : ''}
                </span>
              </button>
            </div>

            {/* Contenido según la pestaña de afinamiento activa */}
            {geoTab === 'provincia' && (
              <div className="animate-in fade-in duration-150">
                <select
                  value={filterState.provincia}
                  onChange={(e) => {
                    const newProv = e.target.value;
                    onChange({
                      provincia: newProv,
                      canton: 'Todos',
                      distrito: 'Todos',
                    });
                    if (newProv !== 'Todas') setGeoTab('canton');
                  }}
                  className="w-full text-xs rounded-lg py-2 px-2.5 outline-none cursor-pointer border"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="Todas">{isEn ? 'All Costa Rica Provinces' : 'Todas las Provincias de Costa Rica'}</option>
                  <option value="San José">San José (GAM / Escazú / Santa Ana / Rohrmoser)</option>
                  <option value="Guanacaste">{isEn ? 'Guanacaste (North Pacific / Beaches)' : 'Guanacaste (Pacífico Norte / Playas)'}</option>
                  <option value="Alajuela">Alajuela (GAM Norte / Guácima / Central)</option>
                  <option value="Heredia">Heredia (GAM)</option>
                  <option value="Cartago">Cartago (GAM)</option>
                  <option value="Puntarenas">{isEn ? 'Puntarenas (Central Pacific)' : 'Puntarenas (Pacífico Central)'}</option>
                  <option value="Limón">{isEn ? 'Limón (Caribbean Coast)' : 'Limón (Caribe)'}</option>
                </select>
              </div>
            )}

            {geoTab === 'canton' && (
              <div className="animate-in fade-in duration-150">
                <select
                  value={filterState.canton}
                  onChange={(e) => {
                    const newCanton = e.target.value;
                    onChange({
                      canton: newCanton,
                      distrito: 'Todos',
                    });
                    if (newCanton !== 'Todos') setGeoTab('distrito');
                  }}
                  className="w-full text-xs rounded-lg py-2 px-2.5 outline-none cursor-pointer border"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="Todos">
                    {isEn ? `All cantons ${filterState.provincia !== 'Todas' ? `in ${filterState.provincia}` : ''}` : `Todos los cantones ${filterState.provincia !== 'Todas' ? `de ${filterState.provincia}` : ''}`}
                  </option>
                  {availableCantons.filter(c => c !== 'Todos').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}

            {geoTab === 'distrito' && (
              <div className="animate-in fade-in duration-150">
                <select
                  value={filterState.distrito}
                  onChange={(e) => onChange({ distrito: e.target.value })}
                  className="w-full text-xs rounded-lg py-2 px-2.5 outline-none cursor-pointer border"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="Todos">
                    {isEn ? `All districts ${filterState.canton !== 'Todos' ? `in ${filterState.canton}` : ''}` : `Todos los distritos ${filterState.canton !== 'Todos' ? `de ${filterState.canton}` : ''}`}
                  </option>
                  {availableDistricts.filter(d => d !== 'Todos').map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Rango de Precio según la Moneda Seleccionada */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-[10px] uppercase tracking-[0.2em] font-medium" style={{ color: 'var(--text-secondary)' }}>
                {isRent
                  ? (isEn ? 'Max Rent' : 'Renta Máxima')
                  : (isEn ? 'Max Price' : 'Precio Máximo')}{' '}
                ({isUSD ? 'USD $' : 'CRC ₡'})
              </label>
              <span className="text-[10px] font-mono font-medium" style={{ color: 'var(--accent-primary)' }}>
                {isUSD ? (isEn ? 'US Dollars' : 'Dólares') : (isEn ? 'Colones' : 'Colones')}
              </span>
            </div>

            <select
              value={filterState.maxPrice}
              onChange={(e) => onChange({ maxPrice: e.target.value })}
              className="w-full text-xs rounded-xl py-2 px-2.5 outline-none transition cursor-pointer border"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="Cualquiera">
                {isEn ? 'Any Price' : 'Cualquier precio'}
              </option>
              
              {isRent ? (
                isUSD ? (
                  <>
                    <option value="1800">{isEn ? 'Up to $1,800 USD / mo' : 'Hasta $1,800 USD / mes'}</option>
                    <option value="3000">{isEn ? 'Up to $3,000 USD / mo' : 'Hasta $3,000 USD / mes'}</option>
                    <option value="7000">{isEn ? 'Up to $7,000 USD / mo' : 'Hasta $7,000 USD / mes'}</option>
                    <option value="plus7000">{isEn ? 'More than $7,000 USD / mo' : 'Más de $7,000 USD / mes'}</option>
                  </>
                ) : (
                  <>
                    <option value="900000">{isEn ? 'Up to ₡900,000 CRC / mo' : 'Hasta ₡900,000 CRC / mes'}</option>
                    <option value="1500000">{isEn ? 'Up to ₡1,500,000 CRC / mo' : 'Hasta ₡1,500,000 CRC / mes'}</option>
                    <option value="3500000">{isEn ? 'Up to ₡3,500,000 CRC / mo' : 'Hasta ₡3,500,000 CRC / mes'}</option>
                    <option value="plus3500000">{isEn ? 'More than ₡3,500,000 CRC / mo' : 'Más de ₡3,500,000 CRC / mes'}</option>
                  </>
                )
              ) : (
                isUSD ? (
                  <>
                    <option value="180000">{isEn ? 'Up to $180,000 USD' : 'Hasta $180,000 USD'}</option>
                    <option value="350000">{isEn ? 'Up to $350,000 USD' : 'Hasta $350,000 USD'}</option>
                    <option value="700000">{isEn ? 'Up to $700,000 USD' : 'Hasta $700,000 USD'}</option>
                    <option value="plus700000">{isEn ? 'More than $700,000 USD' : 'Más de $700,000 USD'}</option>
                  </>
                ) : (
                  <>
                    <option value="95000000">{isEn ? 'Up to ₡95,000,000 CRC' : 'Hasta ₡95,000,000 CRC'}</option>
                    <option value="180000000">{isEn ? 'Up to ₡180,000,000 CRC' : 'Hasta ₡180,000,000 CRC'}</option>
                    <option value="360000000">{isEn ? 'Up to ₡360,000,000 CRC' : 'Hasta ₡360,000,000 CRC'}</option>
                    <option value="plus360000000">{isEn ? 'More than ₡360,000,000 CRC' : 'Más de ₡360,000,000 CRC'}</option>
                  </>
                )
              )}
            </select>
          </div>

          {/* Search Action Button */}
          <button
            type="button"
            data-active="true"
            onClick={onSearchClick}
            className="w-full text-xs py-3 rounded-xl shadow-lg flex items-center justify-center gap-2 transition active:scale-[0.98] mt-1 cursor-pointer hover:opacity-90 bg-[var(--accent-primary)] !text-white font-bold filter-tab-active"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: '#FFFFFF',
            }}
            id="public-filter-search-btn"
          >
            <Search className="w-4 h-4 stroke-[2.5] !text-white" style={{ color: '#FFFFFF', stroke: '#FFFFFF' }} />
            <span className="tracking-wide font-bold !text-white" style={{ color: '#FFFFFF' }}>
              {isEn ? `View ${filteredCount} Properties Found` : `Ver ${filteredCount} Propiedades Encontradas`}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
