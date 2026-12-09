import React, { useState, useEffect, useMemo } from 'react';
import { Property } from '../../types';
import { PropertyCard } from '../PropertyCard';
import { useLanguage } from '../../context/LanguageContext';
import {
  Flame,
  Sparkles,
  Landmark,
  Trees,
  Heart,
  MapPin,
  Layers,
  Building2,
  Compass,
  ArrowRight,
  FilterX,
  Home,
  CheckCircle2,
} from 'lucide-react';
import {
  getFavorites,
  subscribeFavorites,
} from '../../services/favoritesService';
import { isPropertyPubliclyVisible } from '../../utils/propertyCommercialScheme';

interface PublicCatalogSectionProps {
  properties: Property[];
  filteredProperties: Property[];
  currency: 'USD' | 'CRC';
  onSelectProperty: (property: Property) => void;
  onResetFilters: () => void;
}

type CollectionType = 'todas' | 'mas_vistas' | 'nuevas' | 'remates' | 'lotes' | 'favoritas';
type LifestyleType = 'todos' | 'familia' | 'depa' | 'lotes' | 'remates';

// Orden canónico estricto de Cantones en Costa Rica (San José y sus cantones clave primero)
const CANTON_PRIORITY: Record<string, number> = {
  'san josé': 1,
  'sanjose': 1,
  'escazú': 2,
  'escazu': 2,
  'santa ana': 3,
  'mora': 4,
  'ciudad colón': 4,
  'ciudad colon': 4,
  'curridabat': 5,
  'tibás': 6,
  'tibas': 6,
  'goicoechea': 7,
  'moravia': 8,
  'montes de oca': 9,
  'heredia': 10,
  'san rafael': 11,
  'santo domingo': 12,
  'san pablo': 13,
  'belén': 14,
  'belen': 14,
  'alajuela': 15,
  'la unión': 16,
  'la union': 16,
  'cartago': 17,
  'el guarco': 18,
  'nicoya': 20,
  'santa cruz': 21,
  'carrillo': 22,
  'nandayure': 23,
  'guanacaste': 24,
  'playas': 25,
};

const CANTON_DESCRIPTIONS: Record<string, { es: string; en: string }> = {
  'san josé': {
    es: 'Cabecera capitalina, comercio dinámico y zonas residenciales consolidadas (Sabana, Rohrmoser).',
    en: 'Capital hub, commercial corridor, and high-demand urban residential areas (Sabana, Rohrmoser).',
  },
  'escazú': {
    es: 'Zona residencial de máxima plusvalía, residencias de autor y condominios familiares exclusivos.',
    en: 'Premier luxury real estate corridor, architectural homes, and exclusive family condominiums.',
  },
  'santa ana': {
    es: 'Arquitectura contemporánea, excelente clima y condominios modernos con amplias amenidades.',
    en: 'Contemporary architecture, warm climate, and gated communities with resort-style amenities.',
  },
  'mora': {
    es: 'Clima privilegiado, quintas recreativas y residencias con amplias zonas verdes y vistas a las montañas.',
    en: 'Country living, private estates, and residences with lush greenery and mountain panoramas.',
  },
  'heredia': {
    es: 'Ubicación céntrica, opciones con uso de suelo mixto y alta conectividad con la Gran Área Metropolitana.',
    en: 'Central location, mixed-use zoning, and fast connectivity to the Central Valley metro area.',
  },
  'alajuela': {
    es: 'Cercanía a centros empresariales, clima cálido y propiedades residenciales y comerciales.',
    en: 'Proximity to business parks, sunny weather, and prime residential and commercial listings.',
  },
  'cartago': {
    es: 'Valle colonial con clima fresco, condominios familiares y lotes con vistas panorámicas.',
    en: 'Colonial valley with crisp mountain climate, family neighborhoods, and panoramic views.',
  },
  'guanacaste': {
    es: 'Destino turístico de clase mundial, inversión costera, lotes de playa y quintas vacacionales.',
    en: 'World-renowned coastal destination, beach lots, vacation estates, and tourism investments.',
  },
};

export const PublicCatalogSection: React.FC<PublicCatalogSectionProps> = ({
  properties,
  filteredProperties,
  currency,
  onSelectProperty,
  onResetFilters,
}) => {
  const { language, t } = useLanguage();
  const isEn = language === 'en';

  const [lifestyleFilter, setLifestyleFilter] = useState<LifestyleType>('todos');
  const [activeCollection, setActiveCollection] = useState<CollectionType>('todas');
  const [selectedCantonChip, setSelectedCantonChip] = useState<string>('todos');
  const [visibleLimit, setVisibleLimit] = useState<number>(16);
  const [favoritesList, setFavoritesList] = useState<string[]>(() => getFavorites());

  useEffect(() => {
    return subscribeFavorites((favs) => {
      setFavoritesList(favs);
    });
  }, []);

  // 1. Detección de propiedades Más Vistas / Trending (Top 4)
  const trendingProperties = useMemo(() => {
    const publicProps = properties.filter((p) => {
      const st = (p.status || '').toLowerCase().trim();
      return isPropertyPubliclyVisible(p) && (st === 'active' || st === 'activa' || !st);
    });
    return [...publicProps]
      .sort((a, b) => {
        if (a.featured && !b.featured) return -1;
        if (!a.featured && b.featured) return 1;
        return (b.viewsCount || 0) - (a.viewsCount || 0);
      })
      .slice(0, 4);
  }, [properties]);

  // 2. Detección de Recién Ingresadas (últimas 8)
  const newProperties = useMemo(() => {
    return [...properties]
      .filter((p) => {
        const st = (p.status || '').toLowerCase().trim();
        return isPropertyPubliclyVisible(p) && (st === 'active' || st === 'activa' || !st);
      })
      .slice(-8)
      .reverse();
  }, [properties]);

  // 3. Detección de Remates Bancarios & Oportunidades
  const rematesProperties = useMemo(() => {
    return properties.filter((p) => {
      if (!isPropertyPubliclyVisible(p)) return false;
      const text = `${p.title} ${p.description} ${p.specialBadge || ''} ${p.category}`.toLowerCase();
      return (
        text.includes('remate') ||
        text.includes('adjudicad') ||
        text.includes('bancari') ||
        text.includes('liquidac') ||
        text.includes('oportunidad')
      );
    });
  }, [properties]);

  // 4. Detección de Lotes & Quintas
  const lotesProperties = useMemo(() => {
    return properties.filter((p) => {
      if (!isPropertyPubliclyVisible(p)) return false;
      const cat = (p.category || '').toLowerCase();
      const title = (p.title || '').toLowerCase();
      return (
        cat.includes('lote') ||
        title.includes('lote') ||
        title.includes('quinta') ||
        title.includes('terreno') ||
        title.includes('finca') ||
        (p.lotM2 && p.lotM2 >= 1000)
      );
    });
  }, [properties]);

  // 5. Propiedades para Familias (3+ Habs / Casas / Condominios)
  const familyProperties = useMemo(() => {
    return properties.filter((p) => {
      const cat = (p.category || '').toLowerCase();
      const title = (p.title || '').toLowerCase();
      const isHouse = cat.includes('casa') || title.includes('casa') || cat.includes('villa');
      const hasBeds = Number(p.bedrooms) >= 3 || (!p.bedrooms && isHouse);
      return isHouse && hasBeds;
    });
  }, [properties]);

  // 6. Apartamentos / Inversión Urbana
  const apartmentProperties = useMemo(() => {
    return properties.filter((p) => {
      const cat = (p.category || '').toLowerCase();
      const title = (p.title || '').toLowerCase();
      return (
        cat.includes('apartamento') ||
        title.includes('apto') ||
        title.includes('apartamento') ||
        title.includes('torre') ||
        title.includes('penthouse') ||
        title.includes('condo')
      );
    });
  }, [properties]);

  // 7. Propiedades en Favoritas del usuario
  const favoriteProperties = useMemo(() => {
    if (favoritesList.length === 0) return [];
    const favSet = new Set(favoritesList.map((f) => f.trim().toLowerCase()));
    return properties.filter((p) => {
      const idMatch = p.id && favSet.has(p.id.trim().toLowerCase());
      const refMatch = p.ref && favSet.has(p.ref.trim().toLowerCase());
      return idMatch || refMatch;
    });
  }, [properties, favoritesList]);

  // Propiedades base para el catálogo combinando Estilo de Vida + Colección + Cantón
  const collectionFilteredProperties = useMemo(() => {
    let baseList = filteredProperties;

    // A. Filtro por Estilo de Vida
    if (lifestyleFilter === 'familia') {
      baseList = baseList.filter((p) => {
        const cat = (p.category || '').toLowerCase();
        const title = (p.title || '').toLowerCase();
        const isHouse = cat.includes('casa') || title.includes('casa') || cat.includes('villa');
        const hasBeds = Number(p.bedrooms) >= 3 || (!p.bedrooms && isHouse);
        return isHouse && hasBeds;
      });
    } else if (lifestyleFilter === 'depa') {
      baseList = baseList.filter((p) => {
        const cat = (p.category || '').toLowerCase();
        const title = (p.title || '').toLowerCase();
        return (
          cat.includes('apartamento') ||
          title.includes('apto') ||
          title.includes('apartamento') ||
          title.includes('torre') ||
          title.includes('penthouse')
        );
      });
    } else if (lifestyleFilter === 'lotes') {
      baseList = baseList.filter((p) => {
        const cat = (p.category || '').toLowerCase();
        const title = (p.title || '').toLowerCase();
        return (
          cat.includes('lote') ||
          title.includes('lote') ||
          title.includes('quinta') ||
          title.includes('terreno') ||
          title.includes('finca') ||
          (p.lotM2 && p.lotM2 >= 1000)
        );
      });
    } else if (lifestyleFilter === 'remates') {
      baseList = baseList.filter((p) => {
        const text = `${p.title} ${p.description} ${p.specialBadge || ''} ${p.category}`.toLowerCase();
        return (
          text.includes('remate') ||
          text.includes('adjudicad') ||
          text.includes('bancari') ||
          text.includes('liquidac') ||
          text.includes('oportunidad')
        );
      });
    }

    // B. Filtro por Colección
    if (activeCollection === 'mas_vistas') {
      baseList = trendingProperties.filter((p) => baseList.some((fp) => fp.id === p.id));
    } else if (activeCollection === 'nuevas') {
      baseList = newProperties.filter((p) => baseList.some((fp) => fp.id === p.id));
    } else if (activeCollection === 'remates') {
      baseList = rematesProperties.filter((p) => baseList.some((fp) => fp.id === p.id));
    } else if (activeCollection === 'lotes') {
      baseList = lotesProperties.filter((p) => baseList.some((fp) => fp.id === p.id));
    } else if (activeCollection === 'favoritas') {
      baseList = favoriteProperties.filter((p) => baseList.some((fp) => fp.id === p.id));
    }

    // C. Filtro por chip de cantón
    if (selectedCantonChip !== 'todos') {
      baseList = baseList.filter((p) => {
        const c = normalizeCanton(p.canton || p.zone || '');
        return c === selectedCantonChip;
      });
    }

    return baseList;
  }, [
    lifestyleFilter,
    activeCollection,
    selectedCantonChip,
    filteredProperties,
    trendingProperties,
    newProperties,
    rematesProperties,
    lotesProperties,
    favoriteProperties,
  ]);

  // Normalizador de cantones
  function normalizeCanton(rawCanton: string): string {
    const c = (rawCanton || '').trim().toLowerCase();
    if (c.includes('escaz')) return 'escazú';
    if (c.includes('santa ana')) return 'santa ana';
    if (c.includes('mora') || c.includes('colón') || c.includes('colon')) return 'mora';
    if (c.includes('san josé') || c.includes('san jose') || c.includes('rohrmoser') || c.includes('sabana') || c.includes('escalante')) return 'san josé';
    if (c.includes('heredia') || c.includes('san rafael') || c.includes('santo domingo') || c.includes('san pablo')) return 'heredia';
    if (c.includes('alajuela') || c.includes('belén') || c.includes('belen')) return 'alajuela';
    if (c.includes('cartago') || c.includes('la unión') || c.includes('la union') || c.includes('guarco')) return 'cartago';
    if (c.includes('nicoya') || c.includes('santa cruz') || c.includes('carrillo') || c.includes('nandayure') || c.includes('liberia') || c.includes('guanacaste')) return 'guanacaste';
    return c || 'otras';
  }

  // Lista de cantones disponibles con propiedades
  const cantonesAvailable = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number; priority: number }>();

    filteredProperties.forEach((p) => {
      const key = normalizeCanton(p.canton || p.zone || '');
      const priority = CANTON_PRIORITY[key] || 99;
      const displayLabel =
        key === 'san josé'
          ? 'San José'
          : key === 'escazú'
          ? 'Escazú'
          : key === 'santa ana'
          ? 'Santa Ana'
          : key === 'mora'
          ? 'Mora / Cdad Colón'
          : key === 'heredia'
          ? 'Heredia'
          : key === 'alajuela'
          ? 'Alajuela'
          : key === 'cartago'
          ? 'Cartago'
          : key === 'guanacaste'
          ? 'Guanacaste & Costas'
          : (p.canton || 'Otras Zonas');

      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { key, label: displayLabel, count: 1, priority });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.priority - b.priority);
  }, [filteredProperties]);

  // Agrupación de propiedades por cantón para la vista estructurada
  const groupedByCanton = useMemo(() => {
    const groups: { key: string; label: string; priority: number; properties: Property[] }[] = [];
    const map = new Map<string, Property[]>();

    collectionFilteredProperties.forEach((p) => {
      const key = normalizeCanton(p.canton || p.zone || '');
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    });

    map.forEach((propsInCanton, key) => {
      const priority = CANTON_PRIORITY[key] || 99;
      const displayLabel =
        key === 'san josé'
          ? 'San José (Central, Rohrmoser, Sabana)'
          : key === 'escazú'
          ? 'Cantón de Escazú (Jaboncillos, Guachipelín, San Rafael)'
          : key === 'santa ana'
          ? 'Cantón de Santa Ana (Pozos, Lindora, Piedades)'
          : key === 'mora'
          ? 'Cantón de Mora & Ciudad Colón'
          : key === 'heredia'
          ? 'Provincia de Heredia (San Rafael, Santo Domingo, Centro)'
          : key === 'alajuela'
          ? 'Provincia de Alajuela & Belén'
          : key === 'cartago'
          ? 'Provincia de Cartago & La Unión'
          : key === 'guanacaste'
          ? 'Guanacaste & Zonas Costeras (Nicoya, Santa Cruz, Carrillo)'
          : 'Otras Zonas Exclusivas';

      groups.push({
        key,
        label: displayLabel,
        priority,
        properties: propsInCanton,
      });
    });

    return groups.sort((a, b) => a.priority - b.priority);
  }, [collectionFilteredProperties]);

  const isUnfilteredBrowse =
    lifestyleFilter === 'todos' && activeCollection === 'todas' && selectedCantonChip === 'todos';

  const paginatedCantonGroups = useMemo(() => {
    if (!isUnfilteredBrowse) return groupedByCanton;
    let remaining = visibleLimit;
    const out: Array<{ key: string; label: string; priority: number; totalInGroup: number; properties: Property[] }> = [];
    for (const g of groupedByCanton) {
      if (remaining <= 0) break;
      const slice = g.properties.slice(0, remaining);
      remaining -= slice.length;
      out.push({
        ...g,
        totalInGroup: g.properties.length,
        properties: slice,
      });
    }
    return out;
  }, [groupedByCanton, isUnfilteredBrowse, visibleLimit]);

  const totalMatchingCount = collectionFilteredProperties.length;
  const currentlyShownCount = paginatedCantonGroups.reduce((acc, g) => acc + g.properties.length, 0);
  const hiddenRemainingCount = Math.max(0, totalMatchingCount - currentlyShownCount);

  return (
    <section className="px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 pt-8 pb-12 w-full" id="catalogo">
      {/* 1. Encabezado de Sección */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h2 className="font-editorial-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
            {isEn ? 'Exclusive Properties & Estates' : 'Propiedades Destacadas & Catálogo'}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-2xl font-normal leading-relaxed">
            {isEn
              ? 'Carefully curated portfolio organized by buyer lifestyle, opportunities, and territorial cantons starting with San José.'
              : 'Cartera curada con criterio técnico arquitectónico, organizada por estilo de vida del comprador, oportunidades y cantones iniciando en San José.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-secondary)] font-mono font-medium px-3 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)]">
            {collectionFilteredProperties.length} {t('catalog.count_label', 'Inmuebles')}
          </span>
        </div>
      </div>

      {/* 2. BUSCADOR GUIADO POR ESTILO DE VIDA (Psicología del Comprador: 4 Tarjetas de 1 Clic) */}
      <div className="mb-8">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-[0.18em] text-[var(--accent-primary)] font-bold">
              {isEn ? '1. What is your lifestyle goal?' : '1. ¿Cuál es su objetivo o estilo de vida hoy?'}
            </span>
            <span className="text-[11px] text-[var(--text-secondary)] hidden md:inline">
              {isEn ? '— Select one to personalize the catalog instantly' : '— Seleccione una tarjeta para adaptar el catálogo a su necesidad'}
            </span>
          </div>
          {lifestyleFilter !== 'todos' && (
            <button
              type="button"
              onClick={() => setLifestyleFilter('todos')}
              className="text-xs text-[var(--accent-primary)] hover:underline font-bold cursor-pointer"
            >
              {isEn ? 'Show All Lifestyles' : 'Ver Todos los Estilos'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Card 1: Vivir en Familia */}
          <div
            onClick={() => setLifestyleFilter(lifestyleFilter === 'familia' ? 'todos' : 'familia')}
            className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer text-left relative overflow-hidden group ${
              lifestyleFilter === 'familia'
                ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/50 bg-gradient-to-br from-amber-500/10 via-[var(--bg-surface-raised)] to-[var(--bg-surface)] shadow-lg'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] hover:border-[var(--accent-primary)]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <Home className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-black/20 text-white/90">
                {familyProperties.length} {isEn ? 'Homes' : 'Casas'}
              </span>
            </div>
            <h4 className="text-sm font-bold text-[var(--text-primary)] mb-1 group-hover:text-[var(--accent-primary)] transition-colors">
              {isEn ? 'Family Living' : 'Vivir en Familia'}
            </h4>
            <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
              {isEn
                ? 'Gated communities, private security, 3+ bedrooms, and yards.'
                : 'Condominios cerrados, seguridad 24/7, patio y 3+ habitaciones.'}
            </p>
          </div>

          {/* Card 2: Mi Primer Depa / Inversión */}
          <div
            onClick={() => setLifestyleFilter(lifestyleFilter === 'depa' ? 'todos' : 'depa')}
            className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer text-left relative overflow-hidden group ${
              lifestyleFilter === 'depa'
                ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/50 bg-gradient-to-br from-blue-500/10 via-[var(--bg-surface-raised)] to-[var(--bg-surface)] shadow-lg'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] hover:border-[var(--accent-primary)]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="p-2 rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/30">
                <Building2 className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-black/20 text-white/90">
                {apartmentProperties.length} {isEn ? 'Condos' : 'Aptos'}
              </span>
            </div>
            <h4 className="text-sm font-bold text-[var(--text-primary)] mb-1 group-hover:text-blue-400 transition-colors">
              {isEn ? 'First Condo / Investment' : 'Mi Primer Depa / Inversión'}
            </h4>
            <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
              {isEn
                ? 'Tower apartments in Sabana, Escazú, and Santa Ana with amenities.'
                : 'Apartamentos en torre en Sabana, Escazú y Santa Ana con amenidades.'}
            </p>
          </div>

          {/* Card 3: Construir a Mi Gusto / Lotes & Quintas */}
          <div
            onClick={() => setLifestyleFilter(lifestyleFilter === 'lotes' ? 'todos' : 'lotes')}
            className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer text-left relative overflow-hidden group ${
              lifestyleFilter === 'lotes'
                ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/50 bg-gradient-to-br from-emerald-500/10 via-[var(--bg-surface-raised)] to-[var(--bg-surface)] shadow-lg'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] hover:border-[var(--accent-primary)]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <Trees className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-black/20 text-white/90">
                {lotesProperties.length} {isEn ? 'Lots' : 'Lotes'}
              </span>
            </div>
            <h4 className="text-sm font-bold text-[var(--text-primary)] mb-1 group-hover:text-emerald-400 transition-colors">
              {isEn ? 'Build My Dream / Land' : 'Construir a Mi Gusto'}
            </h4>
            <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
              {isEn
                ? 'Spacious lots and country estates with water & permits ready.'
                : 'Lotes y quintas campestres con amplias áreas y plano visado.'}
            </p>
          </div>

          {/* Card 4: Cazador de Oportunidades & Remates */}
          <div
            onClick={() => setLifestyleFilter(lifestyleFilter === 'remates' ? 'todos' : 'remates')}
            className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer text-left relative overflow-hidden group ${
              lifestyleFilter === 'remates'
                ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/50 bg-gradient-to-br from-rose-500/10 via-[var(--bg-surface-raised)] to-[var(--bg-surface)] shadow-lg'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] hover:border-[var(--accent-primary)]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
                <Landmark className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-black/20 text-white/90">
                {rematesProperties.length > 0 ? rematesProperties.length : 'Oport.'}
              </span>
            </div>
            <h4 className="text-sm font-bold text-[var(--text-primary)] mb-1 group-hover:text-rose-400 transition-colors">
              {isEn ? 'Foreclosures & Deals' : 'Remates & Oportunidades'}
            </h4>
            <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
              {isEn
                ? 'Bank foreclosures, below-market prices, and 100% financing.'
                : 'Precios de oportunidad bajo avalúo y opciones con banca nacional.'}
            </p>
          </div>
        </div>
      </div>

      {/* 3. SHOWCASE SUPERIOR: Propiedades Más Vistas / Trending (Solo en vista libre) */}
      {lifestyleFilter === 'todos' && activeCollection === 'todas' && selectedCantonChip === 'todos' && trendingProperties.length > 0 && (
        <div className="mb-10 p-5 sm:p-6 rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/5 via-[var(--bg-surface)] to-[var(--bg-surface)] shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-[0.18em] text-amber-400 font-bold block">
                  {isEn ? 'Top Trending Portfolio' : 'Alta Demanda & Tracción'}
                </span>
                <h3 className="font-serif-luxury text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                  {isEn ? 'Most Viewed Properties of the Week' : 'Propiedades Más Vistas de la Semana'}
                </h3>
              </div>
            </div>
            <span className="text-[11px] text-[var(--text-secondary)] hidden sm:block">
              {isEn ? 'Highest visitor retention & verified showings' : 'Mayor retención de lectura y consultas directas'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {trendingProperties.map((prop) => (
              <PropertyCard
                key={`trending-${prop.id}`}
                property={prop}
                onSelectProperty={onSelectProperty}
              />
            ))}
          </div>
        </div>
      )}

      {/* 4. BARRA DE COLECCIONES DE OPORTUNIDAD (Filtros Rápidos Inteligentes de 1 Clic) */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[11px] uppercase tracking-[0.15em] text-[var(--text-secondary)] font-semibold flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            {isEn ? '2. Quick Collections & Opportunities:' : '2. Colecciones Rápidas & Oportunidades:'}
          </span>
          {activeCollection !== 'todas' && (
            <button
              onClick={() => setActiveCollection('todas')}
              className="text-[11px] text-[var(--accent-primary)] hover:underline font-semibold cursor-pointer"
            >
              {isEn ? 'View all collections' : 'Ver todas las colecciones'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {/* Todas */}
          <button
            type="button"
            onClick={() => setActiveCollection('todas')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 cursor-pointer border ${
              activeCollection === 'todas'
                ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow-md scale-102'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isEn ? 'All Listings' : 'Todas'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
              {filteredProperties.length}
            </span>
          </button>

          {/* Más Vistas */}
          <button
            type="button"
            onClick={() => setActiveCollection('mas_vistas')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 cursor-pointer border ${
              activeCollection === 'mas_vistas'
                ? 'bg-amber-500 text-black border-amber-400 shadow-md scale-102'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-amber-400 border-[var(--border-subtle)]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>{isEn ? 'Most Viewed' : 'Más Vistas'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
              {trendingProperties.length}
            </span>
          </button>

          {/* Recién Ingresadas */}
          <button
            type="button"
            onClick={() => setActiveCollection('nuevas')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 cursor-pointer border ${
              activeCollection === 'nuevas'
                ? 'bg-blue-500 text-white border-blue-400 shadow-md scale-102'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-blue-400 border-[var(--border-subtle)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>{isEn ? 'Newly Listed' : 'Recién Ingresadas'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
              {newProperties.length}
            </span>
          </button>

          {/* Remates Bancarios */}
          <button
            type="button"
            onClick={() => setActiveCollection('remates')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 cursor-pointer border ${
              activeCollection === 'remates'
                ? 'bg-emerald-600 text-white border-emerald-400 shadow-md scale-102'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-emerald-400 border-[var(--border-subtle)]'
            }`}
          >
            <Landmark className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isEn ? 'Bank Foreclosures' : 'Remates & Oportunidades'}</span>
            {rematesProperties.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
                {rematesProperties.length}
              </span>
            )}
          </button>

          {/* Lotes & Quintas */}
          <button
            type="button"
            onClick={() => setActiveCollection('lotes')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 cursor-pointer border ${
              activeCollection === 'lotes'
                ? 'bg-amber-600 text-white border-amber-400 shadow-md scale-102'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-amber-400 border-[var(--border-subtle)]'
            }`}
          >
            <Trees className="w-3.5 h-3.5 text-amber-500" />
            <span>{isEn ? 'Lots & Land Estates' : 'Lotes, Terrenos & Quintas'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
              {lotesProperties.length}
            </span>
          </button>

          {/* Mis Favoritas ❤️ */}
          <button
            type="button"
            onClick={() => setActiveCollection('favoritas')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 cursor-pointer border ${
              activeCollection === 'favoritas'
                ? 'bg-rose-600 text-white border-rose-400 shadow-md scale-102'
                : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-rose-400 border-[var(--border-subtle)]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${favoritesList.length > 0 ? 'fill-current text-rose-500' : ''}`} />
            <span>{isEn ? 'Saved Favorites' : 'Mis Favoritas'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
              {favoritesList.length}
            </span>
          </button>
        </div>
      </div>

      {/* 5. BARRA DE CANTONES EN ORDEN CANÓNICO (San José de primero) */}
      {cantonesAvailable.length > 1 && (
        <div className="mb-8 p-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center justify-between gap-2 mb-2 px-1">
            <span className="text-[11px] uppercase tracking-[0.15em] text-[var(--text-secondary)] font-semibold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              {isEn ? '3. Filter or Jump by Canton (San José First):' : '3. Explorar por Cantón (Iniciando en San José):'}
            </span>
            {selectedCantonChip !== 'todos' && (
              <button
                onClick={() => setSelectedCantonChip('todos')}
                className="text-[10px] text-amber-400 hover:underline font-bold cursor-pointer"
              >
                {isEn ? 'Show all cantons' : 'Mostrar todos los cantones'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedCantonChip('todos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 cursor-pointer border ${
                selectedCantonChip === 'todos'
                  ? 'bg-amber-400 text-black border-amber-400 font-bold'
                  : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]'
              }`}
            >
              {isEn ? 'All Cantons' : 'Todos los Cantones'} ({filteredProperties.length})
            </button>

            {cantonesAvailable.map((c) => (
              <button
                key={`canton-chip-${c.key}`}
                type="button"
                onClick={() => setSelectedCantonChip(c.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                  selectedCantonChip === c.key
                    ? 'bg-amber-400 text-black border-amber-400 font-bold shadow-sm'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                <span>{c.label}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/15 font-mono">
                  {c.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 6. CUERPO DEL CATÁLOGO (Agrupado por Cantón en orden estricto) */}
      {collectionFilteredProperties.length === 0 ? (
        <div className="bg-[var(--bg-surface)] rounded-2xl p-10 text-center border border-[var(--border-subtle)] text-[var(--text-secondary)] max-w-xl mx-auto my-6">
          <div className="w-12 h-12 rounded-full bg-[var(--bg-surface-raised)] flex items-center justify-center mx-auto mb-3 text-[var(--text-secondary)]">
            <FilterX className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-[var(--text-primary)] mb-1">
            {activeCollection === 'favoritas'
              ? (isEn ? 'You haven’t saved any favorites yet' : 'Aún no has guardado propiedades favoritas')
              : (isEn ? 'No properties match your current criteria' : 'No se encontraron propiedades')}
          </h4>
          <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed">
            {activeCollection === 'favoritas'
              ? (isEn
                  ? 'Tap the heart icon ❤️ on any property in the catalog to save and compare them here.'
                  : 'Toca el icono del corazón ❤️ en cualquier propiedad del catálogo para guardarla y revisarla aquí.')
              : (isEn
                  ? 'Try changing your lifestyle card, clearing the canton filter, or resetting search options.'
                  : 'Pruebe seleccionando otro estilo de vida, limpiando el filtro de cantón o restableciendo los filtros.')}
          </p>
          <div className="flex items-center justify-center gap-3">
            {(lifestyleFilter !== 'todos' || activeCollection !== 'todas' || selectedCantonChip !== 'todos') && (
              <button
                type="button"
                onClick={() => {
                  setLifestyleFilter('todos');
                  setActiveCollection('todas');
                  setSelectedCantonChip('todos');
                }}
                className="px-4 py-2 rounded-xl bg-[#D4AF37] text-black font-bold text-xs shadow-md transition hover:bg-[#E5C158] cursor-pointer"
              >
                {isEn ? 'Show All Properties' : 'Ver Todas las Propiedades'}
              </button>
            )}
            <button
              type="button"
              onClick={onResetFilters}
              className="px-4 py-2 rounded-xl bg-[var(--bg-surface-raised)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-bold text-xs transition hover:opacity-90 cursor-pointer"
            >
              {isEn ? 'Reset All Filters' : 'Restablecer Filtros'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-12">
          {paginatedCantonGroups.map((group) => {
            const desc = CANTON_DESCRIPTIONS[group.key];
            const totalForBadge = 'totalInGroup' in group ? (group as any).totalInGroup : group.properties.length;
            return (
              <div
                key={`group-${group.key}`}
                id={`canton-${group.key}`}
                className="pt-2"
              >
                {/* Encabezado del Cantón */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-2.5 border-b border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-amber-400/10 text-amber-400 border border-amber-400/20">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-serif-luxury text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                          {group.label}
                        </h3>
                        <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] font-semibold">
                          {totalForBadge} {totalForBadge === 1 ? (isEn ? 'listing' : 'propiedad') : (isEn ? 'listings' : 'propiedades')}
                        </span>
                      </div>
                      {desc && (
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5 font-normal">
                          {isEn ? desc.en : desc.es}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Cuadrícula de Propiedades de este Cantón */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
                  {group.properties.map((prop) => (
                    <PropertyCard
                      key={prop.id}
                      property={prop}
                      onSelectProperty={onSelectProperty}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {hiddenRemainingCount > 0 && (
            <div className="pt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 24)}
                className="min-h-[44px] px-7 py-3 rounded-xl font-bold text-xs sm:text-sm border shadow-md flex items-center gap-2 cursor-pointer transition-[transform,opacity] duration-150 ease-[var(--ease-out-quart)] active:scale-[0.97] hover:opacity-95"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                  borderColor: 'var(--accent-primary)',
                }}
              >
                <span>
                  {isEn
                    ? `Show more properties (+${hiddenRemainingCount} available)`
                    : `Mostrar más propiedades (+${hiddenRemainingCount} disponibles)`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {isEn
                  ? `Showing ${currentlyShownCount} of ${totalMatchingCount} properties`
                  : `Mostrando ${currentlyShownCount} de ${totalMatchingCount} propiedades`}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
