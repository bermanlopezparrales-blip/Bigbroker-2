import React, { useState, useMemo, useEffect } from 'react';
import { HeaderPublic } from './components/HeaderPublic';
import { HeroPublic } from './components/HeroPublic';
import { SearchFilter, SearchFilterState } from './components/SearchFilter';
import { PropertyCard } from './components/PropertyCard';
import { PublicCatalogSection } from './components/property/PublicCatalogSection';
import { MortgageCalculator } from './components/MortgageCalculator';
import { TeamSection } from './components/TeamSection';
import { PartnersSection } from './components/PartnersSection';
import { TestimonialsSection } from './components/TestimonialsSection';
import { BermanBlogSection } from './components/BermanBlogSection';
import { BlogArticleView } from './components/BlogArticleView';
import { SellerAdvisorySection } from './components/SellerAdvisorySection';
import { SellerAdvisoryModal } from './components/SellerAdvisoryModal';
import { BuyerCaptureModal } from './components/BuyerCaptureModal';
import { FooterPublic } from './components/FooterPublic';
import { BottomNav } from './components/BottomNav';
import { PropertyDetailModal } from './components/PropertyDetailModal';
import { CrmScreen } from './components/crm/CrmScreen';
import { AuthModal } from './components/auth/AuthModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AgencySettingsProvider, useAgencySettings } from './context/AgencySettingsContext';
import { PwaInstallBanner } from './components/common/PwaInstallBanner';
import { Property, BlogPost } from './types';
import { resolvePropertyCommercialModality, doesPropertyAcceptFinancing } from './utils/costaRicaClosingCosts';
import { PROPERTIES_DATA, CRM_FEATURED_PROPERTY } from './data/initialData';
import {
  getStoredProperties,
  saveStoredProperties,
  addStoredProperty,
  updateStoredProperty,
  deleteStoredProperty,
  sanitizePropertiesWithAgencyAgents,
  subscribeProperties,
  MAX_PROPERTIES_CAPACITY,
} from './services/propertiesService';
import {
  initAnalyticsTracking,
  trackAreaClick,
  trackPropertyDetailOpen,
  trackCaptationVisitor,
} from './services/analytics';
import { Lock, ArrowLeft, KeyRound, Search, Tag, Building, LayoutGrid, ShieldCheck } from 'lucide-react';
import { PropertyHtmlDossier } from './components/property/PropertyHtmlDossier';
import { FicheBrandingMode } from './utils/propertyHtmlGenerator';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { TerraviaAiChatbot } from './components/chat/TerraviaAiChatbot';
import { AiChatFloatingButton } from './components/chat/AiChatFloatingButton';
import { useExchangeRate } from './services/currency';
import { ClientRecord, CrmCalendarEvent } from './types';
import { subscribeClients, getLocalClients, deduplicateClients } from './services/clientDirectory';
import { fetchCalendarEvents, subscribeCalendarEvents } from './services/calendarService';
import { initTheme } from './services/themeService';
import { getActiveAdvisor, DEFAULT_AGENTS } from './services/agencySettingsService';
import { AgentDigitalCard } from './components/agent/AgentDigitalCard';
import { AgentDigitalCardModal } from './components/agent/AgentDigitalCardModal';
import { SaasLandingPage } from './components/saas/SaasLandingPage';
import { SaasAnalyticsDashboard } from './components/saas/SaasAnalyticsDashboard';
import { SaasLegalPages, LegalPageType } from './components/saas/SaasLegalPages';
import { findAgentByQuery } from './utils/vcardGenerator';
import { isPropertyPubliclyVisible } from './utils/propertyCommercialScheme';
import { AgentProfile } from './types';

function AppContent() {
  const { user, isAuthenticated, isAuthModalOpen, openAuthModal, closeAuthModal, loginAsAdmin, loginWithCustomUser } = useAuth();
  const { t, language } = useLanguage();
  const { settings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);
  const [currentView, setCurrentView] = useState<'saas' | 'public' | 'crm' | 'stats' | 'terms' | 'privacy' | 'refunds'>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      if (p === '/terms' || p === '/terminos') return 'terms';
      if (p === '/privacy' || p === '/privacidad') return 'privacy';
      if (p === '/refunds' || p === '/refund' || p === '/reembolsos') return 'refunds';
      if (p === '/blog' || p.startsWith('/blog/')) return 'public';
      const params = new URLSearchParams(window.location.search);
      // Si la URL contiene un parametro de ficha o propiedad, SIEMPRE abrir en vista publica
      if (params.get('ficha') || params.get('propiedad')) return 'public';
      if (params.get('view') === 'stats') return 'stats';
      if (params.get('view') === 'crm') return 'crm';
      if (params.get('view') === 'demo' || params.get('view') === 'public') return 'public';
      const saved = sessionStorage.getItem('bbr_current_view');
      if (saved === 'crm') return 'crm';
    }
    return 'saas';
  });
  const [clientPortalMode, setClientPortalMode] = useState<'buyer' | 'seller'>('buyer');
  const [properties, setProperties] = useState<Property[]>(() => getStoredProperties());
  // Extrae de forma exhaustiva el identificador de ficha desde search, pathname o hash
  const extractFichaFromUrl = (): { id: string; mode: FicheBrandingMode } | null => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    let id = params.get('ficha') || params.get('propiedad');
    const rawMode = params.get('mode') as FicheBrandingMode | null;
    const mode: FicheBrandingMode =
      rawMode === 'colegaje' || rawMode === 'whitelabel' || rawMode === 'agency_only'
        ? rawMode
        : 'branded';

    // 1. Extraer desde pathname: /propiedad/BBR-497, /propiedades/BBR-497, /ficha/BBR-497
    if (!id) {
      const match = window.location.pathname.match(/\/(?:propiedad|propiedades|ficha)\/([^\/?#]+)/i);
      if (match && match[1]) {
        id = decodeURIComponent(match[1]).replace(/\.html$/i, '').replace(/\/+$/, '').trim();
      }
    }

    // 2. Extraer desde hash: #/propiedad/BBR-497 o #propiedad-BBR-497
    if (!id && window.location.hash) {
      const hashMatch = window.location.hash.match(/#\/?(?:propiedad|ficha)[/-]([^\/?#]+)/i);
      if (hashMatch && hashMatch[1]) {
        id = decodeURIComponent(hashMatch[1]).replace(/\.html$/i, '').replace(/\/+$/, '').trim();
      }
    }

    if (id) {
      return { id: id.replace(/\.html$/i, '').replace(/\/+$/, '').trim(), mode };
    }
    return null;
  };

  const [fichaParam, setFichaParam] = useState<{ id: string; mode: FicheBrandingMode } | null>(() => extractFichaFromUrl());
  const [isLoadingFicha, setIsLoadingFicha] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && (window as any).__INITIAL_SELECTED_PROPERTY__) return false;
    return Boolean(extractFichaFromUrl());
  });
  const [advisorParam, setAdvisorParam] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const asesorQuery = params.get('asesor') || params.get('vcard') || params.get('agente') || params.get('card');
      if (asesorQuery) return asesorQuery;
      if (window.location.hash.startsWith('#asesor-') || window.location.hash.startsWith('#/asesor/')) {
        return window.location.hash.replace('#asesor-', '').replace('#/asesor/', '');
      }
    }
    return null;
  });
  const [activeCardAgent, setActiveCardAgent] = useState<AgentProfile | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(() => {
    if (typeof window !== 'undefined' && (window as any).__INITIAL_SELECTED_PROPERTY__) {
      return (window as any).__INITIAL_SELECTED_PROPERTY__;
    }
    const initialFicha = extractFichaFromUrl();
    if (initialFicha && initialFicha.mode !== 'whitelabel') {
      const stored = getStoredProperties().filter((p): p is Property => Boolean(p && p.id));
      const targetId = initialFicha.id.toLowerCase();
      const found = stored.find(
        (p) =>
          p &&
          p.id &&
          (p.id.toLowerCase() === targetId ||
            p.ref?.toLowerCase() === targetId ||
            p.id.toLowerCase().includes(targetId))
      );
      if (found) return found;
    }
    return null;
  });
  const [activeSection, setActiveSection] = useState<string>('inicio');
  const [isSellerModalOpen, setIsSellerModalOpen] = useState<boolean>(false);
  const [isBuyerModalOpen, setIsBuyerModalOpen] = useState<boolean>(false);
  const [isAiChatOpen, setIsAiChatOpen] = useState<boolean>(false);
  const [clientsList, setClientsList] = useState<ClientRecord[]>(() => getLocalClients());
  const [calendarEvents, setCalendarEvents] = useState<CrmCalendarEvent[]>([]);
  const [publishedBlogPosts, setPublishedBlogPosts] = useState<BlogPost[]>([]);
  const [selectedBlogPost, setSelectedBlogPost] = useState<BlogPost | null>(() => {
    if (typeof window !== 'undefined' && (window as any).__INITIAL_BLOG_POST__) {
      return (window as any).__INITIAL_BLOG_POST__;
    }
    return null;
  });

  useEffect(() => {
    fetch('/api/blog/posts')
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.posts)) {
          setPublishedBlogPosts(data.posts);
          if (typeof window !== 'undefined' && window.location.pathname.startsWith('/blog/') && !selectedBlogPost) {
            const urlSlug = decodeURIComponent(window.location.pathname.replace(/^\/blog\//i, '').replace(/\/+$/, '')).toLowerCase();
            const found = data.posts.find((p: BlogPost) => String(p.slug || '').toLowerCase() === urlSlug);
            if (found) setSelectedBlogPost(found);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleOpenBlogPost = (post: BlogPost) => {
    setSelectedBlogPost(post);
    if (typeof window !== 'undefined') {
      const nextUrl = `/blog/${encodeURIComponent(post.slug)}`;
      window.history.pushState({}, '', nextUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    fetch(`/api/blog/posts/${encodeURIComponent(post.slug)}`).catch(() => {});
  };

  const handleCloseBlogPost = () => {
    setSelectedBlogPost(null);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/?view=public');
    }
  };

  // Initialize theme tokens & public property sync immediately
  useEffect(() => {
    initTheme();
    const cleanup = initAnalyticsTracking();
    const unsubProperties = subscribeProperties((list) => {
      if (Array.isArray(list)) {
        setProperties(list);
      }
    });
    return () => {
      if (cleanup) cleanup();
      if (unsubProperties) unsubProperties();
    };
  }, []);

  // Defer CRM-only subscriptions (clients & calendar) until CRM view or authenticated session
  useEffect(() => {
    if (currentView !== 'crm' && !isAuthenticated) return;
    const unsubClients = subscribeClients((list) => {
      setClientsList(Array.isArray(list) ? deduplicateClients(list) : []);
    });
    const unsubCalendar = subscribeCalendarEvents((events) => {
      if (Array.isArray(events)) {
        setCalendarEvents(events);
      }
    });
    return () => {
      if (unsubClients) unsubClients();
      if (unsubCalendar) unsubCalendar();
    };
  }, [currentView, isAuthenticated]);

  useEffect(() => {
    if (settings) {
      const sanitized = sanitizePropertiesWithAgencyAgents(settings);
      if (sanitized && sanitized.length > 0) {
        setProperties(sanitized);
      }
    }
  }, [settings]);

  useEffect(() => {
    const handlePropertiesUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<Property[]>;
      if (customEvent.detail && Array.isArray(customEvent.detail)) {
        setProperties(customEvent.detail);
      }
    };
    window.addEventListener('properties_updated', handlePropertiesUpdated);
    return () => window.removeEventListener('properties_updated', handlePropertiesUpdated);
  }, []);

  useEffect(() => {
    const handleOpenAgentCard = (e: Event) => {
      const customEvent = e as CustomEvent<AgentProfile>;
      if (customEvent.detail) {
        setActiveCardAgent(customEvent.detail);
      }
    };
    window.addEventListener('open_agent_card', handleOpenAgentCard as EventListener);
    return () => window.removeEventListener('open_agent_card', handleOpenAgentCard as EventListener);
  }, []);

  useEffect(() => {
    if (!fichaParam) {
      setIsLoadingFicha(false);
      return;
    }

    // Si hay ficha solicitada, forzar vista publica para desplegar el modal
    if (currentView === 'crm') {
      setCurrentView('public');
    }

    // Safety timeout: si la ficha no se encuentra en 4 segundos, descartar el loader
    const safetyTimer = setTimeout(() => {
      setIsLoadingFicha(false);
    }, 4000);

    const cleanTargetId = fichaParam.id.trim().toLowerCase();
    const targetNorm = cleanTargetId.replace(/[\s\-_]/g, '');

    const findMatch = (list: Property[]): Property | undefined => {
      return (Array.isArray(list) ? list : []).find((p) => {
        if (!p) return false;
        const pId = (p.id || '').trim().toLowerCase();
        const pRef = (p.ref || '').trim().toLowerCase();
        const pIdNorm = pId.replace(/[\s\-_]/g, '');
        const pRefNorm = pRef.replace(/[\s\-_]/g, '');

        return (
          pId === cleanTargetId ||
          pRef === cleanTargetId ||
          (targetNorm.length > 2 && pRefNorm === targetNorm) ||
          (targetNorm.length > 2 && pIdNorm === targetNorm) ||
          pId.includes(cleanTargetId) ||
          cleanTargetId.includes(pId) ||
          (pRef && cleanTargetId.includes(pRef))
        );
      });
    };

    // 0. Si ya tenemos selectedProperty y coincide con fichaParam, mantenerlo
    if (selectedProperty) {
      const spId = (selectedProperty.id || '').trim().toLowerCase();
      const spRef = (selectedProperty.ref || '').trim().toLowerCase();
      const spIdNorm = spId.replace(/[\s\-_]/g, '');
      const spRefNorm = spRef.replace(/[\s\-_]/g, '');
      if (
        spId === cleanTargetId ||
        spRef === cleanTargetId ||
        (targetNorm.length > 2 && (spRefNorm === targetNorm || spIdNorm === targetNorm)) ||
        spId.includes(cleanTargetId) ||
        cleanTargetId.includes(spId)
      ) {
        setIsLoadingFicha(false);
        clearTimeout(safetyTimer);
        return;
      }
    }

    // 1. Buscar en propiedades cargadas actualmente en memoria
    const foundInLocal = findMatch(properties);
    if (foundInLocal) {
      setSelectedProperty(foundInLocal);
      setIsLoadingFicha(false);
      clearTimeout(safetyTimer);
      return;
    }

    // 2. Si no se encuentra en memoria aún, consultar directamente al endpoint del servidor
    let isCancelled = false;
    fetch('/api/properties')
      .then((r) => r.json())
      .then((data) => {
        if (isCancelled) return;
        const serverList: Property[] = Array.isArray(data?.properties) ? data.properties : [];
        const match = findMatch(serverList);
        if (match) {
          setSelectedProperty(match);
          setIsLoadingFicha(false);
          clearTimeout(safetyTimer);
        } else {
          // 3. Fallback: buscar en propiedades archivadas o inactivas
          fetch('/api/properties/inactive')
            .then((r) => r.json())
            .then((inactData) => {
              if (isCancelled) return;
              const inactList: Property[] = Array.isArray(inactData?.inactive)
                ? inactData.inactive
                : (Array.isArray(inactData?.properties) ? inactData.properties : []);
              const inactMatch = findMatch(inactList);
              if (inactMatch) {
                setSelectedProperty(inactMatch);
              }
              setIsLoadingFicha(false);
              clearTimeout(safetyTimer);
            })
            .catch(() => {
              if (!isCancelled) setIsLoadingFicha(false);
            });
        }
      })
      .catch(() => {
        if (!isCancelled) setIsLoadingFicha(false);
      });

    return () => {
      isCancelled = true;
      clearTimeout(safetyTimer);
    };
  }, [fichaParam, properties, currentView]);

  // Sincronizar scroll y sessionStorage al cambiar de vista
  useEffect(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('bbr_current_view', currentView);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
    if (currentView === 'crm' && !isAuthenticated) {
      openAuthModal();
    }
  }, [currentView, isAuthenticated, openAuthModal]);


  const { rate: liveBacRate } = useExchangeRate();
  const currentExchangeRate = liveBacRate || 455;

  const [filterState, setFilterState] = useState<SearchFilterState>({
    operation: 'Todos',
    propertyType: 'Todos',
    currency: 'USD',
    provincia: 'Todas',
    canton: 'Todos',
    distrito: 'Todos',
    zone: 'Todas',
    maxPrice: 'Cualquiera',
  });

  const handleFilterChange = (newFilter: Partial<SearchFilterState>) => {
    setFilterState((prev) => ({ ...prev, ...newFilter }));
  };

  const filteredProperties = useMemo(() => {
    return properties.filter((item) => {
      // Ocultar estrictamente captaciones inactivas, en papelera o de Inventario Privado de Terceros (Solo CRM)
      if (!isPropertyPubliclyVisible(item)) return false;

      // Commercial modality & operation filter (4 modalidades + compatibilidad 'Compra')
      const mod = resolvePropertyCommercialModality(item);
      const itemAcceptsFin = doesPropertyAcceptFinancing(item);
      if (filterState.operation === 'CompraFinanciamiento') {
        if (mod !== 'COMPRA_FINANCIAMIENTO' && !(mod === 'ALQUILER_OPCION_COMPRA' && itemAcceptsFin)) return false;
      } else if (filterState.operation === 'CompraFondosPropios') {
        if (mod !== 'COMPRA_FONDOS_PROPIOS' && !(mod === 'ALQUILER_OPCION_COMPRA' && !itemAcceptsFin)) return false;
      } else if (filterState.operation === 'Alquiler') {
        if (mod !== 'ALQUILER' && mod !== 'ALQUILER_OPCION_COMPRA') return false;
      } else if (filterState.operation === 'AlquilerOpcionCompra') {
        if (mod !== 'ALQUILER_OPCION_COMPRA') return false;
      } else if (filterState.operation === 'Compra') {
        if (mod === 'ALQUILER') return false;
      }

      // Property type
      if (filterState.propertyType !== 'Todos') {
        if (filterState.propertyType === 'Lotes') {
          if (!item.category.toLowerCase().includes('lote')) return false;
        } else if (filterState.propertyType === 'Casas') {
          if (item.category !== 'Casa' && item.category !== 'Casas de lujo') return false;
        } else if (filterState.propertyType === 'Bodegas industriales') {
          const isBodega =
            item.category === 'Bodegas industriales' ||
            (item.category || '').toLowerCase().includes('bodega') ||
            (item.title || '').toLowerCase().includes('bodega');
          if (!isBodega) return false;
        } else {
          if (item.category !== filterState.propertyType) return false;
        }
      }

      // Province filter
      if (filterState.provincia && filterState.provincia !== 'Todas') {
        const itemProv = (item.provincia || '').toLowerCase();
        const itemLoc = item.location.toLowerCase();
        const targetProv = filterState.provincia.toLowerCase();
        if (!itemProv.includes(targetProv) && !itemLoc.includes(targetProv)) {
          return false;
        }
      }

      // Canton filter
      if (filterState.canton && filterState.canton !== 'Todos') {
        const itemCanton = (item.canton || '').toLowerCase();
        const itemLoc = item.location.toLowerCase();
        const targetCanton = filterState.canton.toLowerCase().replace(' (cantón)', '');
        if (!itemCanton.includes(targetCanton) && !itemLoc.includes(targetCanton)) {
          return false;
        }
      }

      // District filter
      if (filterState.distrito && filterState.distrito !== 'Todos') {
        const itemDist = (item.distrito || '').toLowerCase();
        const itemLoc = item.location.toLowerCase();
        const targetDist = filterState.distrito.toLowerCase();
        if (!itemDist.includes(targetDist) && !itemLoc.includes(targetDist)) {
          return false;
        }
      }

      // Macro-Zone filter (legacy/shortcut)
      if (filterState.zone !== 'Todas') {
        if (item.zone !== filterState.zone) return false;
      }

      // Price filter with currency sensitivity
      if (filterState.maxPrice !== 'Cualquiera') {
        const isRent = filterState.operation === 'Alquiler';
        const isUSD = filterState.currency === 'USD';
        const rawRent = item.rentPriceUsd || item.rentUsd || item.priceUsd || 0;
        const priceToEvaluate = isRent
          ? (isUSD ? rawRent : rawRent * currentExchangeRate)
          : (isUSD ? item.priceUsd : item.priceUsd * currentExchangeRate);

        if (filterState.maxPrice.startsWith('plus')) {
          const threshold = Number(filterState.maxPrice.replace('plus', ''));
          if (priceToEvaluate <= threshold) return false;
        } else {
          const max = Number(filterState.maxPrice);
          if (priceToEvaluate > max) return false;
        }
      }

      return true;
    });
  }, [properties, filterState]);

  const handleNavigateSection = (sectionId: string) => {
    setActiveSection(sectionId);
    trackAreaClick(
      sectionId === 'catalogo'
        ? 'catalogo'
        : sectionId === 'vender-propiedad'
        ? 'vender_inmueble'
        : sectionId === 'calculadora'
        ? 'calculadora'
        : 'hero_principal',
      'navegacion_seccion',
      `Navegó a sección ${sectionId}`
    );
    if (currentView !== 'public') {
      setCurrentView('public');
    }

    setTimeout(() => {
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  const handleOpenCrm = () => {
    trackAreaClick('crm_ingreso', 'acceso_crm', 'Intento o apertura de CRM');
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (!isAuthenticated) {
      openAuthModal();
    } else {
      setCurrentView('crm');
    }
  };

  const handleAddProperty = (newProp: Property) => {
    const activeCount = properties.filter((p) => p.status !== 'inactiva' && p.status !== 'papelera').length;
    if (activeCount >= MAX_PROPERTIES_CAPACITY) {
      alert(`Se ha alcanzado la capacidad máxima de ${MAX_PROPERTIES_CAPACITY} captaciones activas en el CRM. Para registrar una nueva propiedad, debe mover alguna captación a Inactivas o eliminar propiedades para liberar espacio.`);
      return;
    }
    const nextList = addStoredProperty(newProp);
    setProperties(nextList);
  };

  const handleUpdateProperty = (updatedProp: Property) => {
    const nextList = updateStoredProperty(updatedProp);
    setProperties(nextList);
  };

  const handleDeleteProperty = (propertyId: string) => {
    const nextList = deleteStoredProperty(propertyId);
    setProperties(nextList);
    if (selectedProperty?.id === propertyId) {
      setSelectedProperty(null);
    }
  };

  const handlePropertyRemovedFromActive = (propertyId: string) => {
    setProperties((prev) => prev.filter((p) => p.id !== propertyId));
    if (selectedProperty?.id === propertyId) {
      setSelectedProperty(null);
    }
  };

  const handleOpenPropertyModal = (prop: Property) => {
    setIsLoadingFicha(false);
    setSelectedProperty(prop);
    setFichaParam({ id: prop.ref || prop.id, mode: 'branded' });
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('ficha', prop.ref || prop.id);
      window.history.pushState({}, '', url.toString());
    }
  };

  const handleClosePropertyModal = () => {
    setSelectedProperty(null);
    setIsLoadingFicha(false);
    setFichaParam(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('ficha');
      url.searchParams.delete('propiedad');
      url.searchParams.delete('mode');
      url.searchParams.delete('agt');
      const cleanPath = window.location.pathname.replace(/\/(?:propiedad|propiedades|ficha)\/[^\/?#]+/i, '/');
      window.history.replaceState({}, '', `${cleanPath}${url.search}`);
    }
  };

  const heroFeaturedProperty = useMemo(() => {
    const publicActive = properties.filter((p) => {
      const st = (p.status || '').toLowerCase().trim();
      return isPropertyPubliclyVisible(p) && Boolean(p.imageUrl) && (st === 'active' || st === 'activa' || !st);
    });
    if (publicActive.length === 0) return null;
    const isResidential = (p: Property) => {
      const cat = `${p.category || ''} ${p.title || ''}`.toLowerCase();
      return (cat.includes('casa') || cat.includes('villa') || cat.includes('residencia') || cat.includes('penthouse') || cat.includes('apartamento')) && !cat.includes('bodega');
    };
    const pool = publicActive.filter(isResidential);
    const candidates = pool.length > 0 ? pool : publicActive;
    const sorted = [...candidates].sort((a, b) => {
      if (a.featured && !b.featured) return -1;
      if (!a.featured && b.featured) return 1;
      return (b.priceUsd || 0) - (a.priceUsd || 0);
    });
    return sorted[0];
  }, [properties]);

  // Únicamente las fichas compartidas en modo Colegaje / Marca Blanca abren el Dossier limpio de Colegaje;
  // las fichas oficiales del sitio y enlaces oficiales abren siempre el modal oficial de la página con sus colores y calculadora bancaria.
  if (fichaParam && (fichaParam.mode === 'whitelabel' || fichaParam.mode === 'colegaje')) {
    const cleanId = fichaParam.id.trim().toLowerCase();
    const cleanNorm = cleanId.replace(/[\s\-_]/g, '');
    const matchedProp =
      properties.find((p) => {
        if (!p) return false;
        const pId = (p.id || '').trim().toLowerCase();
        const pRef = (p.ref || '').trim().toLowerCase();
        return (
          pId === cleanId ||
          pRef === cleanId ||
          (cleanNorm.length > 2 && pRef.replace(/[\s\-_]/g, '') === cleanNorm) ||
          (cleanNorm.length > 2 && pId.replace(/[\s\-_]/g, '') === cleanNorm) ||
          pId.includes(cleanId) ||
          cleanId.includes(pId) ||
          (pRef && cleanId.includes(pRef))
        );
      }) || selectedProperty;

    if (matchedProp) {
      return (
        <ErrorBoundary
          fallbackTitle="Ficha de Propiedad Temporalmente No Disponible"
          onReset={() => {
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', '/');
            }
            setSelectedProperty(null);
            setFichaParam(null);
          }}
        >
          <PropertyHtmlDossier
            property={matchedProp}
            initialMode={fichaParam.mode}
            onBack={() => {
              if (typeof window !== 'undefined') {
                window.history.replaceState({}, '', '/');
              }
              setSelectedProperty(null);
              setFichaParam(null);
            }}
          />
        </ErrorBoundary>
      );
    }
  }

  // Renderizar la tarjeta digital del asesor si se accede por URL directa (?asesor=silvia-mora)
  if (advisorParam) {
    const safeAgents = Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : DEFAULT_AGENTS;
    const targetAgent = findAgentByQuery(safeAgents, advisorParam);
    if (targetAgent) {
      return (
        <AgentDigitalCard
          agent={targetAgent}
          properties={properties.filter(isPropertyPubliclyVisible)}
          onBack={() => {
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', window.location.pathname);
            }
            setAdvisorParam(null);
          }}
          onSelectProperty={(prop) => {
            setAdvisorParam(null);
            handleOpenPropertyModal(prop);
          }}
        />
      );
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col w-full transition-colors duration-200">
      {/* Main Container - Ancho completo fluido en PC y pantallas de cualquier resolución */}
      <div className="w-full min-h-screen bg-[var(--bg-main)] flex flex-col relative">
        {currentView === 'terms' || currentView === 'privacy' || currentView === 'refunds' ? (
          <SaasLegalPages
            page={currentView as LegalPageType}
            onNavigate={(targetPath) => {
              if (typeof window !== 'undefined') {
                window.history.pushState({}, '', targetPath);
              }
              if (targetPath === '/terms') setCurrentView('terms');
              else if (targetPath === '/privacy') setCurrentView('privacy');
              else if (targetPath === '/refunds') setCurrentView('refunds');
              else {
                setCurrentView('saas');
                if (targetPath === '/pricing') {
                  setTimeout(() => {
                    document.getElementById('planes')?.scrollIntoView({ behavior: 'smooth' });
                  }, 120);
                }
              }
            }}
          />
        ) : currentView === 'stats' ? (
          <SaasAnalyticsDashboard
            onBack={() => {
              if (typeof window !== 'undefined') {
                window.history.replaceState({}, '', '/');
              }
              setCurrentView('saas');
            }}
          />
        ) : currentView === 'saas' ? (
          <SaasLandingPage
            onOpenDemoCatalog={() => {
              window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
              setCurrentView('public');
            }}
            onOpenCrmLogin={() => {
              if (isAuthenticated) {
                setCurrentView('crm');
              } else {
                openAuthModal();
              }
            }}
          />
        ) : currentView === 'crm' ? (
          isAuthenticated ? (
            <ErrorBoundary fallbackTitle="Ocurrió un error en el módulo de CRM">
              <CrmScreen
                onBackToPublic={() => {
                  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                  setCurrentView('public');
                }}
                propertiesList={properties}
                onAddProperty={handleAddProperty}
                onUpdateProperty={handleUpdateProperty}
                onDeleteProperty={handleDeleteProperty}
                onInactivateProperty={handlePropertyRemovedFromActive}
              />
            </ErrorBoundary>
          ) : (
            /* Restricted Access Fallback Screen */
            <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] p-6 flex flex-col justify-center items-center text-center">
              <div className="w-full max-w-sm p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-[#00FF88]/10 border border-[#00FF88]/30 flex items-center justify-center text-[#00FF88] mb-4 shadow-sm">
                  <Lock className="w-8 h-8 text-[#00FF88]" />
                </div>
                <span className="text-[10px] uppercase tracking-[0.25em] text-[#00FF88] font-bold block mb-1">
                  Seguridad Perimetral CRM
                </span>
                <h2 className="font-serif-luxury text-2xl font-bold text-[var(--text-primary)] mb-2">
                  Acceso Restringido al CRM
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-normal mb-6 max-w-xs">
                  Este módulo contiene expedientes notariales, clientes calificados y captaciones exclusivas. Ingrese con su cuenta autorizada.
                </p>

                <div className="w-full space-y-2.5">
                  <button
                    type="button"
                    onClick={openAuthModal}
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-bold text-xs transition shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-98 border border-emerald-500/40"
                  >
                    <Lock className="w-4 h-4 text-white" />
                    <span className="text-white">Autenticar Acceso al CRM</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      loginAsAdmin();
                      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                      setCurrentView('crm');
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-[var(--bg-surface-raised)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#00FF88]" />
                    <span>Acceso Directo Titular: {settings?.agents?.[0]?.name || activeAdvisor?.name || 'Director Inmobiliario'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                      setCurrentView('public');
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg-main)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold text-xs border border-[var(--border-subtle)] transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Volver al Portal Público</span>
                  </button>
                </div>
              </div>
            </div>
          )
        ) : selectedBlogPost ? (
          <BlogArticleView
            post={selectedBlogPost}
            allPosts={publishedBlogPosts}
            properties={properties}
            onClose={handleCloseBlogPost}
            onSelectPost={handleOpenBlogPost}
            onSelectProperty={(prop) => {
              handleCloseBlogPost();
              handleOpenPropertyModal(prop);
            }}
          />
        ) : (
          <div className="flex flex-col min-h-screen pb-20 md:pb-8 select-none sm:select-auto bg-[var(--bg-main)] text-[var(--text-primary)]">
            {/* Top Bar & Sticky Header */}
            <HeaderPublic
              onNavigateSection={handleNavigateSection}
              onOpenSellerModal={() => setIsSellerModalOpen(true)}
              onOpenBuyerModal={() => setIsBuyerModalOpen(true)}
              hasPublishedBlogPosts={publishedBlogPosts.length > 0}
            />

            {/* PWA Mobile Install Banner (diferido tras scroll para no empujar el Hero) */}
            <PwaInstallBanner />

            {/* Hero Section with Editorial Typography, Provenance Strip & Featured Property */}
            <HeroPublic
              featuredProperty={heroFeaturedProperty}
              onSelectProperty={handleOpenPropertyModal}
              onExploreCatalog={() => handleNavigateSection('catalogo')}
              onOpenSellerModal={() => {
                setClientPortalMode('seller');
                trackCaptationVisitor('boton_quiero_vender_switcher', 'Propietario activó modo Quiero Vender');
                setIsSellerModalOpen(true);
              }}
              onOpenBuyerModal={() => {
                setClientPortalMode('buyer');
                setIsBuyerModalOpen(true);
              }}
            />

            {/* Filter & Search Bar */}
            <SearchFilter
              filterState={filterState}
              onChange={handleFilterChange}
              filteredCount={filteredProperties.length}
              onSearchClick={() => handleNavigateSection('catalogo')}
            />

            {/* Modern Hybrid Property Catalog Section */}
            <PublicCatalogSection
              properties={properties}
              filteredProperties={filteredProperties}
              currency={filterState.currency}
              onSelectProperty={handleOpenPropertyModal}
              onResetFilters={() =>
                setFilterState({
                  operation: 'Todos',
                  propertyType: 'Todos',
                  zone: 'Todas',
                  currency: 'USD',
                  provincia: 'Todas',
                  canton: 'Todos',
                  distrito: 'Todos',
                  maxPrice: 'Cualquiera',
                })
              }
            />

            {/* Submódulo para Propietarios: Vender o Asesoría Técnica */}
            <SellerAdvisorySection />

            {/* Mortgage Simulator */}
            <MortgageCalculator />

            {/* Testimonials & Verified Client Reviews (Escazu, Guanacaste & Central Valley) */}
            <TestimonialsSection />

            {/* Blog & Guías Inmobiliarias (Automático cuando hay artículos publicados) */}
            <BermanBlogSection
              posts={publishedBlogPosts}
              onSelectPost={handleOpenBlogPost}
            />

            {/* Team & Expertise Section */}
            <TeamSection />

            {/* Strategic Partners & Allies Section */}
            <PartnersSection />

            {/* Public Footer with Sole Discreet CRM Access Link */}
            <FooterPublic onOpenCrm={handleOpenCrm} />

            {/* Floating Bottom Navigation Bar */}
            <BottomNav
              currentView={currentView}
              activeSection={activeSection}
              onNavigateSection={handleNavigateSection}
              onToggleCrm={handleOpenCrm}
              onOpenSellerModal={() => setIsSellerModalOpen(true)}
              onOpenBuyerModal={() => setIsBuyerModalOpen(true)}
            />
          </div>
        )}

        {/* Submódulo Modal para Vender o Asesoría */}
        <SellerAdvisoryModal
          isOpen={isSellerModalOpen}
          onClose={() => setIsSellerModalOpen(false)}
        />

        {/* Submódulo Modal para Comprar (Captura Obligatoria de Nombre & Teléfono con Alerta CRM y WhatsApp) */}
        <BuyerCaptureModal
          isOpen={isBuyerModalOpen}
          onClose={() => setIsBuyerModalOpen(false)}
        />

        {/* Modal for detailed property specs */}
        {selectedProperty && (
          <ErrorBoundary
            key={selectedProperty.id || selectedProperty.ref || 'property-modal'}
            fallbackTitle="Inconveniente al Cargar Detalles de la Propiedad"
            onReset={handleClosePropertyModal}
          >
            <PropertyDetailModal
              property={selectedProperty}
              onClose={handleClosePropertyModal}
            />
          </ErrorBoundary>
        )}

        {/* Indicador de carga de ficha para enlaces directos desde redes sociales */}
        {isLoadingFicha && !selectedProperty && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <div className="rounded-2xl p-6 border max-w-sm w-full text-center space-y-4 shadow-2xl bg-[#0E0E0E] border-[#D4AF37]/30 text-white">
              <div className="w-12 h-12 border-4 border-[#D4AF37]/20 border-t-[#D4AF37] rounded-full animate-spin mx-auto" />
              <div>
                <h4 className="text-sm font-bold text-white">Cargando Propiedad</h4>
                <p className="text-xs text-white/60 mt-1">
                  Obteniendo ficha técnica y galería en alta resolución...
                </p>
              </div>
              <button
                type="button"
                onClick={handleClosePropertyModal}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                Ver Catálogo General
              </button>
            </div>
          </div>
        )}

        {/* Auth Modal for Restricted CRM Access */}
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={closeAuthModal}
          onSuccess={() => {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
            setCurrentView('crm');
          }}
        />

        {/* Floating AI Copilot Chatbot: EXCLUSIVAMENTE para el módulo CRM privado del asesor (sin acceso para clientes públicos) */}
        {currentView === 'crm' && user && (
          <>
            <AiChatFloatingButton
              isOpen={isAiChatOpen}
              onClick={() => setIsAiChatOpen(true)}
            />

            <TerraviaAiChatbot
              isOpen={isAiChatOpen}
              onClose={() => setIsAiChatOpen(false)}
              properties={properties}
              clients={clientsList}
              calendarEvents={calendarEvents}
              advisorPhone={activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586'}
              advisorName={activeAdvisor.name || settings?.agencyName || 'Asesor Inmobiliario'}
              onSelectProperty={(prop) => {
                setSelectedProperty(prop);
                setIsAiChatOpen(false);
              }}
              onSelectClient={() => {
                setIsAiChatOpen(false);
              }}
            />
          </>
        )}

        {/* Modal Interactivo de Tarjeta Digital del Asesor (vCard) */}
        <AgentDigitalCardModal
          isOpen={Boolean(activeCardAgent)}
          onClose={() => setActiveCardAgent(null)}
          agent={activeCardAgent}
          properties={properties.filter(isPropertyPubliclyVisible)}
          onSelectProperty={(prop) => {
            setSelectedProperty(prop);
            setActiveCardAgent(null);
          }}
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AgencySettingsProvider>
        <LanguageProvider>
          <AppContent />
        </LanguageProvider>
      </AgencySettingsProvider>
    </AuthProvider>
  );
}

