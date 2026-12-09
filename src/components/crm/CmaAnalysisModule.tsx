import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Calculator,
  Building,
  Plus,
  Trash2,
  ExternalLink,
  Target,
  Printer,
  Sparkles,
  MapPin,
  Image as ImageIcon,
  CheckCircle2,
  RefreshCw,
  Search,
  Upload,
  FileText,
  Sliders,
  Check,
  Download,
  Eye,
  AlertCircle,
  Home,
  Layers,
  Bed,
  Bath,
  Car,
  X,
  Compass,
  FileCheck,
  Droplet,
  Zap,
  ShieldCheck,
  Share2,
  Navigation,
  Send,
  HelpCircle,
  Warehouse,
  Store,
  Waves,
  Trees,
  Tag,
  Percent,
  ArrowUpDown,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { Property, CmaAnalysis, CmaComparableProperty, CmaDocumentItem, CmaLocationData, LegalDocument } from '../../types';
import { getUsdToCrcRate, formatUSD, formatCRC } from '../../services/currency';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import {
  searchCmaComparablesWithGemini,
  generateCmaRecommendationWithGemini,
  cleanPericialText,
  calculatePropertySimilarity,
  buildVerifiedMarketSearchUrl,
} from '../../services/cmaService';

export type CmaSubPropertyType =
  | 'casa'
  | 'lote'
  | 'apartamento'
  | 'local_comercial'
  | 'bodega_industrial'
  | 'lote_playa'
  | 'lote_rural'
  | 'casa_lujo';

export const CMA_PROPERTY_TYPES_CONFIG: Array<{
  id: CmaSubPropertyType;
  label: string;
  categoryName: string;
  badge: string;
  isLand: boolean;
  iconName: string;
  description: string;
}> = [
  { id: 'casa', label: 'Casa', categoryName: 'Casa Habitacional', badge: 'Residencial', isLand: false, iconName: 'Home', description: 'Residencia unifamiliar o casa en condominio habitacional' },
  { id: 'lote', label: 'Lote', categoryName: 'Lote / Terreno', badge: 'Urbano', isLand: true, iconName: 'Layers', description: 'Lote urbanizado con disponibilidad de servicios para desarrollo' },
  { id: 'apartamento', label: 'Apartamento', categoryName: 'Apartamento en Torre', badge: 'Vertical', isLand: false, iconName: 'Building', description: 'Apartamento en condominio vertical o torre habitacional' },
  { id: 'local_comercial', label: 'Local Comercial', categoryName: 'Local Comercial', badge: 'Comercial', isLand: false, iconName: 'Store', description: 'Local a pie de calle, en plaza comercial o strip mall' },
  { id: 'bodega_industrial', label: 'Bodega Industrial', categoryName: 'Bodega Industrial', badge: 'Industrial', isLand: false, iconName: 'Warehouse', description: 'Bodega logística o industrial con altura libre y andenes' },
  { id: 'lote_playa', label: 'Lote de Playa', categoryName: 'Lote de Playa', badge: 'Costero', isLand: true, iconName: 'Waves', description: 'Terreno en zona turística costera cercana a playas' },
  { id: 'lote_rural', label: 'Lote Rural', categoryName: 'Lote Rural / Finca', badge: 'Rural / Finca', isLand: true, iconName: 'Trees', description: 'Quinta campestre, parcela o finca agrícola con topografía natural' },
  { id: 'casa_lujo', label: 'Casa de Lujo', categoryName: 'Casa de Lujo', badge: 'High-End', isLand: false, iconName: 'Sparkles', description: 'Mansión o residencia de alta gama con acabados de autor' },
];
import {
  downloadCmaReportHtml,
  openCmaReportInNewTab,
  printCmaReportDirectly,
} from '../../utils/cmaHtmlGenerator';
import { compressImageFile } from '../../utils/imageCompressor';
import { LocationPinPicker, LocationCoordinates } from '../common/LocationPinPicker';
import { BRAND_ASSETS } from '../../data/initialData';
import { CMA_PRELOADED_STUDIES } from '../../data/cmaVerifiedDatasets';

interface CmaAnalysisModuleProps {
  properties: Property[];
  onSelectPropertyForCrm?: (property: Property) => void;
}

const STORAGE_KEY_CMA = 'inmo_cma_analyses_v3';

const COSTA_RICA_PROVINCIAS = [
  'San José',
  'Alajuela',
  'Cartago',
  'Heredia',
  'Guanacaste',
  'Puntarenas',
  'Limón',
];

const INITIAL_DOCUMENTS: CmaDocumentItem[] = [
  {
    id: 'doc-plano',
    name: 'Plano Catastrado / Topográfico',
    type: 'plano',
    status: 'PENDIENTE',
    issuer: '',
    documentNumber: '',
    notes: '',
  },
  {
    id: 'doc-agua',
    name: 'Carta de Disponibilidad de Agua Potable',
    type: 'agua',
    status: 'PENDIENTE',
    issuer: '',
    documentNumber: '',
    notes: '',
  },
  {
    id: 'doc-luz',
    name: 'Carta de Disponibilidad Eléctrica',
    type: 'luz',
    status: 'PENDIENTE',
    issuer: '',
    documentNumber: '',
    notes: '',
  },
  {
    id: 'doc-suelo',
    name: 'Certificado de Uso de Suelo Municipal',
    type: 'uso_suelo',
    status: 'PENDIENTE',
    issuer: '',
    documentNumber: '',
    notes: '',
  },
];

const INITIAL_COMPARABLES: CmaComparableProperty[] = [];

export const CmaAnalysisModule: React.FC<CmaAnalysisModuleProps> = ({ properties = [] }) => {
  const { settings } = useAgencySettings();
  const { user } = useAuth();
  const [exchangeRate, setExchangeRate] = useState<number>(455.0);

  // Determinar dinámicamente el agente que tiene activa la cuenta
  const activeAgent = useMemo(() => {
    const userEmail = user?.email?.toLowerCase();
    const agentByEmail = settings?.agents?.find(
      (a) => a.active !== false && a.email && a.email.toLowerCase() === userEmail
    );
    if (agentByEmail) {
      return {
        id: agentByEmail.id,
        name: agentByEmail.name,
        role: agentByEmail.role || 'Director Inmobiliario & Perito Valuador',
        email: agentByEmail.email,
        phoneWhatsapp: agentByEmail.phoneWhatsapp || settings?.generalWhatsapp,
        photoUrl: agentByEmail.photoUrl,
      };
    }

    const masterAgent = settings?.agents?.find((a) => a.active !== false && a.isMaster);
    if (masterAgent) {
      return {
        id: masterAgent.id,
        name: masterAgent.name,
        role: masterAgent.role || 'Director Inmobiliario & Perito Valuador',
        email: masterAgent.email,
        phoneWhatsapp: masterAgent.phoneWhatsapp || settings?.generalWhatsapp,
        photoUrl: masterAgent.photoUrl,
      };
    }

    const primaryAgent = settings?.agents?.find((a) => a.active !== false && a.isPrimary);
    if (primaryAgent) {
      return {
        id: primaryAgent.id,
        name: primaryAgent.name,
        role: primaryAgent.role || 'Director Inmobiliario & Perito Valuador',
        email: primaryAgent.email,
        phoneWhatsapp: primaryAgent.phoneWhatsapp || settings?.generalWhatsapp,
        photoUrl: primaryAgent.photoUrl,
      };
    }

    const firstActive = settings?.agents?.find((a) => a.active !== false);
    if (firstActive) {
      return {
        id: firstActive.id,
        name: firstActive.name,
        role: firstActive.role || 'Asesor Inmobiliario Asociado',
        email: firstActive.email,
        phoneWhatsapp: firstActive.phoneWhatsapp || settings?.generalWhatsapp,
        photoUrl: firstActive.photoUrl,
      };
    }

    return {
      id: user?.uid || 'default-advisor',
      name: user?.displayName || 'Director Inmobiliario',
      role: 'Director Inmobiliario & Perito Valuador',
      email: user?.email || settings?.contactEmail || 'contacto@terraviacr.com',
      phoneWhatsapp: settings?.generalWhatsapp || '+506 7025-5586',
      photoUrl: user?.photoURL || undefined,
    };
  }, [user, settings]);

  // Active module tab
  const [activeTab, setActiveTab] = useState<'subject' | 'documents' | 'location' | 'comparables' | 'valuation'>('subject');

  // Subject Property Form State
  const [selectedPropId, setSelectedPropId] = useState<string>('');
  const [subjectTitle, setSubjectTitle] = useState('');
  const [subjectPropertyType, setSubjectPropertyType] = useState<string>('');
  const [subPropertyType, setSubPropertyType] = useState<CmaSubPropertyType>('casa');
  const [isListedProperty, setIsListedProperty] = useState<boolean>(false);
  const [originalListPriceUsd, setOriginalListPriceUsd] = useState<number>(0);
  const [isLandOnlyMode, setIsLandOnlyMode] = useState<boolean>(false);
  const [subjectLocation, setSubjectLocation] = useState('');
  const [subjectProvincia, setSubjectProvincia] = useState('');
  const [subjectCanton, setSubjectCanton] = useState('');
  const [subjectDistrito, setSubjectDistrito] = useState('');
  const [subjectLotM2, setSubjectLotM2] = useState<number>(0);
  const [subjectConstM2, setSubjectConstM2] = useState<number>(0);
  const [subjectBedrooms, setSubjectBedrooms] = useState<number>(0);
  const [subjectBathrooms, setSubjectBathrooms] = useState<number>(0);
  const [subjectParkingSpaces, setSubjectParkingSpaces] = useState<number>(0);
  const [subjectStreetFrontageM, setSubjectStreetFrontageM] = useState<number>(0);
  const [subjectDepthM, setSubjectDepthM] = useState<number>(0);
  const [subjectTopography, setSubjectTopography] = useState<string>('');
  const [subjectFolioReal, setSubjectFolioReal] = useState<string>('');
  const [subjectPlanoCatastro, setSubjectPlanoCatastro] = useState<string>('');
  const [subjectClientName, setSubjectClientName] = useState<string>('');
  const [subjectClientPhone, setSubjectClientPhone] = useState<string>('');
  const [subjectClientEmail, setSubjectClientEmail] = useState<string>('');
  const [subjectDescription, setSubjectDescription] = useState('');

  // Specialized Physical Attributes
  const [clearHeightM, setClearHeightM] = useState<number>(0);
  const [loadingDocks, setLoadingDocks] = useState<number>(0);
  const [distanceToBeachM, setDistanceToBeachM] = useState<number>(0);
  const [floorLevel, setFloorLevel] = useState<number>(0);
  const [hoaFeeUsd, setHoaFeeUsd] = useState<number>(0);
  const [accessRoadType, setAccessRoadType] = useState<string>('');
  const [luxuryFinishes, setLuxuryFinishes] = useState<string>('');
  const [commercialFrontageM, setCommercialFrontageM] = useState<number>(0);

  // Comparables Filters & Search by Zone
  const [similarityFilter, setSimilarityFilter] = useState<'optimal_80_95' | 'all'>('optimal_80_95');
  const [zoneReferenceFilter, setZoneReferenceFilter] = useState<string>('');
  const [zoneMatchFilter, setZoneMatchFilter] = useState<'all' | 'MISMA_ZONA' | 'ZONA_ALEDANA'>('all');

  // Photos State & Uploads
  const [subjectImageUrl, setSubjectImageUrl] = useState<string>('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [cadastralPlanUrl, setCadastralPlanUrl] = useState<string>('');
  const [isCompressingImages, setIsCompressingImages] = useState(false);
  const mainPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);
  const cadastralFileInputRef = useRef<HTMLInputElement | null>(null);

  // Documents State (Agua, Luz, Uso de Suelo, Planos)
  const [documentsList, setDocumentsList] = useState<CmaDocumentItem[]>(INITIAL_DOCUMENTS);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);

  // Google Maps & Search Radius / Scope State
  const [locationCoords, setLocationCoords] = useState<LocationCoordinates>({
    lat: 9.9326,
    lng: -84.1826,
    zoom: 14,
    address: '',
    googleMapsUrl: '',
    wazeUrl: '',
  });
  const [searchRadiusKm, setSearchRadiusKm] = useState<number>(20);
  const [searchScopeType, setSearchScopeType] = useState<'radius' | 'provincia'>('radius');
  const [searchScopeProvincia, setSearchScopeProvincia] = useState<string>('San José');

  // Legal documents attached to the selected property
  const [propertyLegalDocuments, setPropertyLegalDocuments] = useState<LegalDocument[]>([]);

  // Active Preloaded Real Case Study (colapsado y vacío por defecto)
  const [activeStudyId, setActiveStudyId] = useState<string>('');
  const [showCaseStudiesBar, setShowCaseStudiesBar] = useState<boolean>(false);

  const handleResetToBlank = () => {
    setSelectedPropId('');
    setActiveStudyId('');
    setSubjectTitle('');
    setSubjectPropertyType('');
    setSubPropertyType('casa');
    setIsListedProperty(false);
    setOriginalListPriceUsd(0);
    setIsLandOnlyMode(false);
    setSubjectLocation('');
    setSubjectProvincia('');
    setSubjectCanton('');
    setSubjectDistrito('');
    setSubjectLotM2(0);
    setSubjectConstM2(0);
    setSubjectBedrooms(0);
    setSubjectBathrooms(0);
    setSubjectParkingSpaces(0);
    setSubjectStreetFrontageM(0);
    setSubjectDepthM(0);
    setSubjectTopography('');
    setSubjectFolioReal('');
    setSubjectPlanoCatastro('');
    setSubjectClientName('');
    setSubjectClientPhone('');
    setSubjectClientEmail('');
    setSubjectDescription('');
    setClearHeightM(0);
    setLoadingDocks(0);
    setDistanceToBeachM(0);
    setFloorLevel(0);
    setHoaFeeUsd(0);
    setAccessRoadType('');
    setLuxuryFinishes('');
    setCommercialFrontageM(0);
    setSubjectImageUrl('');
    setGalleryImages([]);
    setCadastralPlanUrl('');
    setDocumentsList(INITIAL_DOCUMENTS);
    setPropertyLegalDocuments([]);
    setComparables([]);
    setRecommendationText('');
    showToast('Formulario restablecido en blanco sin datos precargados.');
  };

  const handleLoadPreloadedStudy = (studyId: string) => {
    const study = CMA_PRELOADED_STUDIES.find((s) => s.id === studyId);
    if (!study) return;
    setActiveStudyId(studyId);
    setSelectedPropId('');
    setSubjectTitle(study.subjectTitle);
    setSubjectDescription(study.subjectDescription);
    setSubjectLocation(study.location);
    setSubjectCanton(study.canton);
    setSubjectDistrito(study.distrito);
    setSubjectProvincia(study.provincia);
    setSubjectLotM2(study.subjectLotM2);
    setSubjectConstM2(study.subjectConstM2);
    setSubjectBedrooms(study.subjectBedrooms);
    setSubjectBathrooms(study.subjectBathrooms);
    setSubjectPropertyType(study.subjectPropertyType);
    setSubPropertyType(study.subjectSubPropertyType);
    setSubjectImageUrl(study.subjectImageUrl);
    setSubjectPriceUsd(study.subjectPriceUsd);
    setOriginalListPriceUsd(study.subjectPriceUsd);
    setIsListedProperty(true);
    setComparables(study.comparables);
    showToast(`Caso cargado: ${study.name} con 5 testigos verificados en portales.`);
  };

  // Active Comparables & Modals
  const [comparables, setComparables] = useState<CmaComparableProperty[]>(INITIAL_COMPARABLES);
  const [showAiSearchModal, setShowAiSearchModal] = useState(false);
  const [isSearchingAi, setIsSearchingAi] = useState(false);
  const [aiSearchResults, setAiSearchResults] = useState<CmaComparableProperty[]>([]);
  const [selectedWitnessForDetail, setSelectedWitnessForDetail] = useState<CmaComparableProperty | null>(null);
  const [showImportCatalogModal, setShowImportCatalogModal] = useState<boolean>(false);
  const [catalogSearchTerm, setCatalogSearchTerm] = useState<string>('');

  const handleImportFromCatalog = (prop: Property) => {
    const priceUsd = prop.priceUsd || 0;
    const lotM2 = prop.lotM2 || prop.constructionM2 || 0;
    const constM2 = prop.constructionM2 || 0;
    const sim = calculatePropertySimilarity(
      {
        propertyType: subjectPropertyType,
        subPropertyType: subPropertyType,
        lotM2: subjectLotM2,
        constructionM2: subjectConstM2,
        location: subjectLocation,
        canton: subjectCanton,
        bedrooms: subjectBedrooms,
        bathrooms: subjectBathrooms,
      },
      {
        id: 'temp',
        source: 'Catálogo Interno',
        title: prop.title,
        priceUsd,
        lotM2,
        constructionM2: constM2,
        location: prop.location,
        canton: prop.canton,
        propertyType: prop.category,
        subPropertyType: subPropertyType,
        bedrooms: Number(prop.bedrooms) || 0,
        bathrooms: Number(prop.bathrooms) || 0,
        distanceKm: 1.5,
      } as any
    );

    const newComp: CmaComparableProperty = {
      id: `comp-cat-${prop.id}-${Date.now()}`,
      source: 'Catálogo Interno',
      title: `[${prop.ref}] ${prop.title}`,
      url: `${window.location.origin}/#crm`,
      location: prop.location,
      canton: prop.canton || subjectCanton,
      distrito: prop.distrito || subjectDistrito,
      priceUsd,
      lotM2,
      constructionM2: constM2,
      pricePerM2LotUsd: lotM2 > 0 ? Math.round((priceUsd / lotM2) * 100) / 100 : 0,
      pricePerM2ConstUsd: constM2 > 0 ? Math.round(((priceUsd * 0.72) / constM2) * 100) / 100 : 0,
      distanceKm: 1.2,
      imageUrl: prop.imageUrl || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
      propertyType: prop.category || subjectPropertyType,
      subPropertyType: subPropertyType,
      bedrooms: Number(prop.bedrooms) || 3,
      bathrooms: Number(prop.bathrooms) || 2.5,
      topography: subjectTopography,
      zoning: 'Residencial',
      negotiationFactor: 0.95,
      adjustedPriceUsd: Math.round(priceUsd * 0.95),
      similarityPct: sim,
      isOptimalSimilarity: sim >= 80 && sim <= 95,
      notes: `Propiedad verificada en cartera activa de ${settings?.agencyName || 'la agencia'}. Coincidencia técnica del ${sim}%.`,
      isWithin10Pct: Math.abs(((priceUsd - (metrics.precioSugeridoUsd || 1)) / (metrics.precioSugeridoUsd || 1)) * 100) <= 10.5,
      zoneMatch: 'MISMA_ZONA',
      differencePct: Math.round((((priceUsd - (metrics.precioSugeridoUsd || 1)) / (metrics.precioSugeridoUsd || 1)) * 100) * 10) / 10,
    };

    setComparables((prev) => [newComp, ...prev]);
    setShowImportCatalogModal(false);
    showToast(`Se importó "${prop.title}" como testigo homologado de cartera propia.`);
  };
  const [selectedAiCompIds, setSelectedAiCompIds] = useState<string[]>([]);
  const [filterPriceOnly10Pct, setFilterPriceOnly10Pct] = useState(false);
  const [searchFeedbackMsg, setSearchFeedbackMsg] = useState<string>('');

  // Comparables Table Filters (80%-95% similarity, zone references, property types)
  const [comparablesSimFilter, setComparablesSimFilter] = useState<'all' | 'optimal80to95' | 'high90'>('optimal80to95');
  const [comparablesZoneFilter, setComparablesZoneFilter] = useState<'all' | 'same_zone' | 'nearby'>('all');
  const [comparablesTypeFilter, setComparablesTypeFilter] = useState<'all' | CmaSubPropertyType>('all');

  // Manual Add Comparable Modal State
  const [showAddComparableModal, setShowAddComparableModal] = useState(false);
  const [newCompSource, setNewCompSource] = useState<'Encuentra24' | 'Facebook Marketplace' | 'MLS Costa Rica' | 'Catálogo Interno' | 'Otro'>('Encuentra24');
  const [newCompTitle, setNewCompTitle] = useState('');
  const [newCompUrl, setNewCompUrl] = useState('');
  const [newCompLocation, setNewCompLocation] = useState('');
  const [newCompPrice, setNewCompPrice] = useState('');
  const [newCompLotM2, setNewCompLotM2] = useState('');
  const [newCompConstM2, setNewCompConstM2] = useState('');
  const [newCompDistance, setNewCompDistance] = useState('');
  const [newCompImageUrl, setNewCompImageUrl] = useState('');
  const [newCompNotes, setNewCompNotes] = useState('');

  // Strategic AI Recommendation
  const [recommendationText, setRecommendationText] = useState<string>('');
  const [isGeneratingRecommendation, setIsGeneratingRecommendation] = useState(false);

  // Toast message
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  // Sync land vs house mode
  useEffect(() => {
    const isLand = subjectPropertyType.toLowerCase().includes('lote') ||
      subjectPropertyType.toLowerCase().includes('terreno') ||
      isLandOnlyMode;
    if (isLand && subjectConstM2 > 0) {
      // Promptly adjust if user selected lot
    }
  }, [subjectPropertyType, isLandOnlyMode]);

  // Load exchange rate
  useEffect(() => {
    getUsdToCrcRate().then((data) => {
      if (data?.rate) setExchangeRate(data.rate);
    });
  }, []);

  // Sync with selected CRM property
  const handlePickCrmProperty = (propId: string) => {
    setSelectedPropId(propId);
    const found = properties.find((p) => p.id === propId);
    if (found) {
      setSubjectTitle(found.title);
      setSubjectLocation(found.location);
      setSubjectProvincia(found.provincia || 'San José');
      setSubjectCanton(found.canton || '');
      setSubjectDistrito(found.distrito || '');
      setSubjectLotM2(Number(found.lotM2) || 0);
      setSubjectConstM2(Number(found.constructionM2) || 0);
      setSubjectBedrooms(parseInt(String(found.bedrooms)) || 3);
      setSubjectBathrooms(parseFloat(String(found.bathrooms)) || 2.5);

      // CRITICAL REQUIREMENT: Mark as listed and store original asking price for post-audit,
      // but the valuation engine will strictly ignore this price in the technical math.
      setIsListedProperty(true);
      const askingPriceUsd = Number(found.priceUsd) || 0;
      setOriginalListPriceUsd(askingPriceUsd);

      // Map to canonical subPropertyType
      const cat = String(found.category || '').toLowerCase();
      let detectedType: CmaSubPropertyType = 'casa';
      if (cat.includes('lujo') || cat.includes('mansion') || cat.includes('luxury')) detectedType = 'casa_lujo';
      else if (cat.includes('playa') || cat.includes('costa') || cat.includes('beach')) detectedType = 'lote_playa';
      else if (cat.includes('rural') || cat.includes('finca') || cat.includes('quinta') || cat.includes('parcela')) detectedType = 'lote_rural';
      else if (cat.includes('bodega') || cat.includes('industrial') || cat.includes('logist')) detectedType = 'bodega_industrial';
      else if (cat.includes('comercial') || cat.includes('local') || cat.includes('retail')) detectedType = 'local_comercial';
      else if (cat.includes('apartamento') || cat.includes('apto') || cat.includes('condo') || cat.includes('torre')) detectedType = 'apartamento';
      else if (cat.includes('lote') || cat.includes('terreno')) detectedType = 'lote';
      else detectedType = 'casa';

      setSubPropertyType(detectedType);
      const cfg = CMA_PROPERTY_TYPES_CONFIG.find((c) => c.id === detectedType);
      setIsLandOnlyMode(cfg ? cfg.isLand : false);
      setSubjectPropertyType(cfg ? cfg.categoryName : 'Casa');

      if (found.description) setSubjectDescription(found.description);
      if (found.imageUrl) setSubjectImageUrl(found.imageUrl);
      if (found.galleryImages && found.galleryImages.length > 0) {
        setGalleryImages(found.galleryImages);
      }
      if (found.cadastralPlanUrl) setCadastralPlanUrl(found.cadastralPlanUrl);
      if (found.folioReal) setSubjectFolioReal(found.folioReal);
      if (found.planoCatastroNumero) setSubjectPlanoCatastro(found.planoCatastroNumero);
      if (found.legalDocuments && found.legalDocuments.length > 0) {
        setPropertyLegalDocuments(found.legalDocuments);
      } else {
        setPropertyLegalDocuments([]);
      }
      showToast(`Datos de "${found.title}" cargados. Precio de lista ($${askingPriceUsd.toLocaleString()} USD) registrado para auditoría sin sesgar el cálculo técnico.`);
    } else {
      setIsListedProperty(false);
      setOriginalListPriceUsd(0);
    }
  };

  // Econometric calculations with strict list-price decoupling and 80%-95% similarity prioritization
  const metrics = useMemo(() => {
    const isPureLand =
      isLandOnlyMode ||
      subPropertyType === 'lote' ||
      subPropertyType === 'lote_playa' ||
      subPropertyType === 'lote_rural' ||
      (subjectConstM2 <= 0 && subjectLotM2 > 0);

    // 1. Prioritize sample strictly within 80% - 95% similarity match
    const comps80to95 = comparables.filter(
      (c) => (c.similarityPct || 0) >= 80 && (c.similarityPct || 0) <= 95
    );
    const activeComps = comps80to95.length >= 2 ? comps80to95 : comparables;

    const validLotComps = activeComps.filter((c) => (c.lotM2 || 0) > 0 && c.priceUsd > 0);
    const validConstComps = activeComps.filter((c) => (c.constructionM2 || 0) > 0 && c.priceUsd > 0);

    // Default benchmarks by property type in Costa Rica
    const defaultUnitRates: Record<CmaSubPropertyType, { lotRate: number; constRate: number }> = {
      casa: { lotRate: 265, constRate: 1150 },
      lote: { lotRate: 280, constRate: 0 },
      apartamento: { lotRate: 0, constRate: 1750 },
      local_comercial: { lotRate: 400, constRate: 1850 },
      bodega_industrial: { lotRate: 180, constRate: 850 },
      lote_playa: { lotRate: 195, constRate: 0 },
      lote_rural: { lotRate: 35, constRate: 0 },
      casa_lujo: { lotRate: 420, constRate: 2100 },
    };
    const fallbackRates = defaultUnitRates[subPropertyType] || defaultUnitRates.casa;

    const avgPriceM2Lot =
      validLotComps.length > 0
        ? validLotComps.reduce(
            (acc, c) => acc + (c.pricePerM2LotUsd || c.priceUsd / (c.lotM2 || 1)),
            0
          ) / validLotComps.length
        : fallbackRates.lotRate;

    const avgPriceM2Const =
      validConstComps.length > 0
        ? validConstComps.reduce(
            (acc, c) =>
              acc +
              (c.pricePerM2ConstUsd ||
                (c.priceUsd * (subPropertyType === 'apartamento' ? 1.0 : 0.72)) / (c.constructionM2 || 1)),
            0
          ) / validConstComps.length
        : fallbackRates.constRate;

    // 2. PURE VALUATION DETERMINATION: Calculated STRICTLY from physical characteristics
    // (lot m², construction m², specialized typology) and homologated 80%-95% market rates.
    // The asking list price is NEVER factored in here.
    let baseValue = 0;
    if (subjectLotM2 <= 0 && subjectConstM2 <= 0) {
      baseValue = 0;
    } else if (isPureLand) {
      baseValue = subjectLotM2 * avgPriceM2Lot;
    } else if (subPropertyType === 'apartamento') {
      baseValue = subjectConstM2 * avgPriceM2Const;
    } else if (subjectLotM2 > 0 && subjectConstM2 > 0) {
      baseValue = subjectLotM2 * avgPriceM2Lot * 0.35 + subjectConstM2 * avgPriceM2Const * 0.90;
    } else if (subjectConstM2 > 0) {
      baseValue = subjectConstM2 * avgPriceM2Const;
    } else {
      baseValue = subjectLotM2 * avgPriceM2Lot;
    }

    const precioPisoUsd = Math.round((baseValue * 0.90) / 1000) * 1000;
    const precioSugeridoUsd = Math.round(baseValue / 1000) * 1000;
    const precioTechoUsd = Math.round((baseValue * 1.10) / 1000) * 1000;

    // 3. Post-evaluation comparison with listed price (Audit ONLY)
    const listPriceDiffPct =
      isListedProperty && originalListPriceUsd > 0 && precioSugeridoUsd > 0
        ? Math.round(((originalListPriceUsd - precioSugeridoUsd) / precioSugeridoUsd) * 1000) / 10
        : 0;

    let listPriceStatus: 'OVERPRICED' | 'UNDERPRICED' | 'ALIGNED' | 'NOT_LISTED' = 'NOT_LISTED';
    if (isListedProperty && originalListPriceUsd > 0) {
      if (originalListPriceUsd > precioTechoUsd) listPriceStatus = 'OVERPRICED';
      else if (originalListPriceUsd < precioPisoUsd) listPriceStatus = 'UNDERPRICED';
      else listPriceStatus = 'ALIGNED';
    }

    return {
      avgPriceM2Lot: Math.round(avgPriceM2Lot * 100) / 100,
      avgPriceM2Const: Math.round(avgPriceM2Const * 100) / 100,
      precioPisoUsd,
      precioSugeridoUsd,
      precioTechoUsd,
      precioPisoCrc: Math.round(precioPisoUsd * exchangeRate),
      precioSugeridoCrc: Math.round(precioSugeridoUsd * exchangeRate),
      precioTechoCrc: Math.round(precioTechoUsd * exchangeRate),
      isPureLand,
      isLot: isPureLand,
      comps80to95Count: comps80to95.length,
      totalCompsCount: comparables.length,
      listPriceDiffPct,
      listPriceStatus,
      isSamplePrioritized: comps80to95.length >= 2,
    };
  }, [
    comparables,
    subjectLotM2,
    subjectConstM2,
    subPropertyType,
    isLandOnlyMode,
    exchangeRate,
    isListedProperty,
    originalListPriceUsd,
  ]);

  // Main Photo Upload
  const handleUploadMainPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressingImages(true);
      const compressed = await compressImageFile(file, {
        maxWidth: 1600,
        maxHeight: 1200,
        quality: 0.85,
      });
      setSubjectImageUrl(compressed.dataUrl);
      setIsCompressingImages(false);
      showToast('Fotografía de portada actualizada con éxito.');
    } catch (err) {
      setIsCompressingImages(false);
      console.error('Error optimizando foto principal:', err);
    }
  };

  // Gallery Photos Upload
  const handleUploadGalleryPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsCompressingImages(true);
    const newUrls: string[] = [];

    for (let i = 0; i < files.length; i++) {
      try {
        const compressed = await compressImageFile(files[i], {
          maxWidth: 1400,
          maxHeight: 1000,
          quality: 0.8,
        });
        newUrls.push(compressed.dataUrl);
      } catch (err) {
        console.warn(`No se pudo procesar imagen ${files[i].name}:`, err);
      }
    }

    setIsCompressingImages(false);
    if (newUrls.length > 0) {
      setGalleryImages((prev) => [...prev, ...newUrls]);
      showToast(`${newUrls.length} foto(s) agregada(s) a la galería.`);
    }
  };

  // Cadastral Plan Upload
  const handleUploadCadastralPlan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressingImages(true);
      const compressed = await compressImageFile(file, {
        maxWidth: 1800,
        maxHeight: 1500,
        quality: 0.85,
      });
      setCadastralPlanUrl(compressed.dataUrl);
      setIsCompressingImages(false);

      // Update in documents list
      setDocumentsList((prev) =>
        prev.map((doc) =>
          doc.type === 'plano'
            ? { ...doc, status: 'VIGENTE', fileUrl: compressed.dataUrl, fileName: file.name }
            : doc
        )
      );

      showToast('Plano topográfico / catastrado cargado exitosamente.');
    } catch (err) {
      setIsCompressingImages(false);
      console.error('Error procesando plano:', err);
    }
  };

  // Document item update
  const handleUpdateDocStatus = (id: string, status: CmaDocumentItem['status']) => {
    setDocumentsList((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status } : d))
    );
    showToast('Estado del documento actualizado.');
  };

  // AI Comparables Search
  const handleStartAiSearch = async () => {
    setIsSearchingAi(true);
    setShowAiSearchModal(true);
    setSearchFeedbackMsg('Consultando bases de datos de mercado con Google Gemini...');

    const waterDoc = documentsList.find((d) => d.type === 'agua');
    const elecDoc = documentsList.find((d) => d.type === 'luz');
    const sueloDoc = documentsList.find((d) => d.type === 'uso_suelo');

    const result = await searchCmaComparablesWithGemini({
      title: subjectTitle,
      propertyType: isLandOnlyMode ? 'Lote' : subjectPropertyType,
      location: subjectLocation,
      canton: subjectCanton,
      distrito: subjectDistrito,
      provincia: subjectProvincia,
      lotM2: subjectLotM2,
      constructionM2: isLandOnlyMode ? 0 : subjectConstM2,
      targetPriceUsd: metrics.precioSugeridoUsd,
      priceFilterPct: 10,
      searchRadiusKm: searchRadiusKm,
      searchScopeType: searchScopeType,
      searchScopeProvincia: searchScopeProvincia,
      bedrooms: isLandOnlyMode ? 0 : subjectBedrooms,
      bathrooms: isLandOnlyMode ? 0 : subjectBathrooms,
      isLandOnly: isLandOnlyMode,
      topography: subjectTopography,
      zoningType: sueloDoc?.notes?.split('.')[0] || 'Residencial',
      waterStatus: waterDoc?.status || 'VIGENTE',
      electricityStatus: elecDoc?.status || 'VIGENTE',
      description: subjectDescription,
    });

    setIsSearchingAi(false);

    if (result.success && result.comparables && result.comparables.length > 0) {
      setAiSearchResults(result.comparables);
      setSelectedAiCompIds(result.comparables.map((c) => c.id));
      setSearchFeedbackMsg(
        `Se recopilaron ${result.comparables.length} propiedades comparables en portales líderes (${result.comparables.filter((c) => c.isWithin10Pct).length} en rango de ±10%).`
      );
    } else {
      setSearchFeedbackMsg('No se recibieron comparables. Verifique los datos de búsqueda.');
    }
  };

  // Toggle selection in AI Search Modal
  const handleToggleAiCompSelection = (id: string) => {
    if (selectedAiCompIds.includes(id)) {
      setSelectedAiCompIds(selectedAiCompIds.filter((item) => item !== id));
    } else {
      setSelectedAiCompIds([...selectedAiCompIds, id]);
    }
  };

  // Annex selected AI Comparables
  const handleAnnexSelectedToReport = () => {
    const toAnnex = aiSearchResults.filter((c) => selectedAiCompIds.includes(c.id));
    if (toAnnex.length === 0) return;

    const existingIds = new Set(comparables.map((c) => c.id));
    const newItems = toAnnex.filter((c) => !existingIds.has(c.id));

    setComparables((prev) => [...prev, ...newItems]);
    setShowAiSearchModal(false);
    showToast(`Se anexaron ${newItems.length} propiedades homologadas al estudio.`);
  };

  // Generate Strategic Recommendation with Gemini
  const handleGenerateGeminiRecommendation = async () => {
    setIsGeneratingRecommendation(true);
    showToast('Generando dictamen técnico oficial con Gemini...');

    const docsSummary = documentsList
      .map((d) => `${d.name}: [${d.status}] (${d.issuer || 'Entidad'})`)
      .join('; ');

    const scopeSummary = searchScopeType === 'provincia'
      ? `Provincia de ${searchScopeProvincia}`
      : `Radio de ${searchRadiusKm} km`;

    const result = await generateCmaRecommendationWithGemini({
      subjectProperty: {
        title: subjectTitle,
        propertyType: isLandOnlyMode ? 'Lote' : subjectPropertyType,
        location: subjectLocation,
        canton: subjectCanton,
        distrito: subjectDistrito,
        provincia: subjectProvincia,
        lotM2: subjectLotM2,
        constructionM2: isLandOnlyMode ? 0 : subjectConstM2,
        bedrooms: isLandOnlyMode ? 0 : subjectBedrooms,
        bathrooms: isLandOnlyMode ? 0 : subjectBathrooms,
        description: subjectDescription,
        targetPriceUsd: metrics.precioSugeridoUsd,
        topography: subjectTopography,
        zoningType: 'Residencial',
        streetFrontageM: subjectStreetFrontageM,
        depthM: subjectDepthM,
        folioReal: subjectFolioReal,
        planoCatastroNumero: subjectPlanoCatastro,
        documentsStatusSummary: docsSummary,
        searchScopeSummary: scopeSummary,
      },
      metrics: {
        precioPisoUsd: metrics.precioPisoUsd,
        precioSugeridoUsd: metrics.precioSugeridoUsd,
        precioTechoUsd: metrics.precioTechoUsd,
        avgPriceM2Lot: metrics.avgPriceM2Lot,
        avgPriceM2Const: metrics.avgPriceM2Const,
      },
      comparables: comparables,
      agencyName: settings?.agencyName || 'Terravia Bienes Raíces',
      advisorName: activeAgent.name,
    });

    setIsGeneratingRecommendation(false);

    if (result.success && result.recommendation) {
      setRecommendationText(cleanPericialText(result.recommendation));
      showToast('Dictamen técnico generado conforme al machote oficial.');
    } else {
      showToast('No se pudo generar con el servicio externo. Puede editar el texto directamente.');
    }
  };

  // Current CMA Analysis Object
  const currentAnalysis: CmaAnalysis = useMemo(() => {
    return {
      id: `cma-${Date.now()}`,
      propertyId: selectedPropId || undefined,
      propertyTitle: subjectTitle,
      propertyType: isLandOnlyMode ? 'Lote / Terreno' : subjectPropertyType,
      location: subjectLocation,
      provincia: subjectProvincia,
      canton: subjectCanton,
      distrito: subjectDistrito,
      lotM2: subjectLotM2,
      constructionM2: isLandOnlyMode ? 0 : subjectConstM2,
      bedrooms: isLandOnlyMode ? 0 : subjectBedrooms,
      bathrooms: isLandOnlyMode ? 0 : subjectBathrooms,
      parkingSpaces: subjectParkingSpaces,
      imageUrl: subjectImageUrl,
      galleryImages: galleryImages,
      cadastralPlanUrl: cadastralPlanUrl,
      propertyDescription: subjectDescription,
      folioReal: subjectFolioReal,
      planoCatastroNumero: subjectPlanoCatastro,
      clientName: subjectClientName,
      clientPhone: subjectClientPhone,
      clientEmail: subjectClientEmail,
      topography: subjectTopography,
      streetFrontageM: subjectStreetFrontageM,
      depthM: subjectDepthM,
      zoningType: 'Residencial',
      zoningCoveragePct: 70,
      documents: documentsList,
      legalDocuments: propertyLegalDocuments.length > 0 ? propertyLegalDocuments : (properties.find(p => p.id === selectedPropId)?.legalDocuments || []),
      locationData: {
        lat: locationCoords.lat,
        lng: locationCoords.lng,
        zoom: locationCoords.zoom,
        address: locationCoords.address,
        googleMapsUrl: locationCoords.googleMapsUrl,
        wazeUrl: locationCoords.wazeUrl,
        searchRadiusKm: searchRadiusKm,
        searchScopeType: searchScopeType,
        searchScopeProvincia: searchScopeProvincia,
      },
      avgPriceM2LotZoneUsd: metrics.avgPriceM2Lot,
      avgPriceM2ConstZoneUsd: metrics.avgPriceM2Const,
      precioPisoLiquidacionUsd: metrics.precioPisoUsd,
      precioSugeridoMercadoUsd: metrics.precioSugeridoUsd,
      precioTechoNegociableUsd: metrics.precioTechoUsd,
      exchangeRate: exchangeRate,
      precioPisoLiquidacionCrc: metrics.precioPisoCrc,
      precioSugeridoMercadoCrc: metrics.precioSugeridoCrc,
      precioTechoNegociableCrc: metrics.precioTechoCrc,
      comparables: comparables,
      notasEstrategicas: recommendationText,
      geminiRecommendation: recommendationText,
      asesorResponsable: activeAgent.name,
      fechaEstudio: new Date().toLocaleDateString('es-CR'),
    };
  }, [
    selectedPropId,
    subjectTitle,
    subjectPropertyType,
    isLandOnlyMode,
    subjectLocation,
    subjectProvincia,
    subjectCanton,
    subjectDistrito,
    subjectLotM2,
    subjectConstM2,
    subjectBedrooms,
    subjectBathrooms,
    subjectParkingSpaces,
    subjectImageUrl,
    galleryImages,
    cadastralPlanUrl,
    subjectDescription,
    subjectFolioReal,
    subjectPlanoCatastro,
    subjectClientName,
    subjectClientPhone,
    subjectClientEmail,
    subjectTopography,
    subjectStreetFrontageM,
    subjectDepthM,
    documentsList,
    propertyLegalDocuments,
    locationCoords,
    searchRadiusKm,
    searchScopeType,
    searchScopeProvincia,
    metrics,
    exchangeRate,
    comparables,
    recommendationText,
    settings,
    activeAgent,
  ]);

  // Limpiar formato manual para evitar asteriscos y numerales
  const handleCleanRecommendationFormat = () => {
    setRecommendationText((prev) => cleanPericialText(prev));
    showToast('Formato limpiado: asteriscos y numerales eliminados.');
  };

  // Export Handlers
  const handlePrint = () => {
    printCmaReportDirectly(currentAnalysis, settings, activeAgent);
    showToast('Abriendo visor oficial para imprimir o guardar en PDF...');
  };

  const handleExportHtml = () => {
    downloadCmaReportHtml(currentAnalysis, settings, activeAgent);
    showToast('Dossier CMA guardado con éxito.');
  };

  const handleOpenPreview = () => {
    openCmaReportInNewTab(currentAnalysis, settings, activeAgent);
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `*ESTUDIO DE MERCADO & OPINIÓN DE VALOR (CMA)*\n` +
      `*${settings?.agencyName || 'Terravia Bienes Raíces'}*\n\n` +
      `📍 *Inmueble:* ${subjectTitle}\n` +
      `📐 *Terreno:* ${subjectLotM2.toLocaleString()} m² ${!isLandOnlyMode && subjectConstM2 > 0 ? `| *Construcción:* ${subjectConstM2.toLocaleString()} m²` : ''}\n` +
      `🌐 *Ubicación:* ${subjectLocation}\n\n` +
      `📊 *RANGO ECONOMÉTRICO DICTAMINADO:*\n` +
      `• *Precio Piso (Liquidación <45d):* $${metrics.precioPisoUsd.toLocaleString()} USD (≈ ₡${metrics.precioPisoCrc.toLocaleString()})\n` +
      `• *Precio Sugerido (Mercado <90d):* $${metrics.precioSugeridoUsd.toLocaleString()} USD (≈ ₡${metrics.precioSugeridoCrc.toLocaleString()})\n` +
      `• *Precio Techo (Listado Negociable):* $${metrics.precioTechoUsd.toLocaleString()} USD (≈ ₡${metrics.precioTechoCrc.toLocaleString()})\n\n` +
      `📑 Se analizó muestra homologada de ${comparables.length} testigos de mercado con verificación de cartas de agua, electricidad, plano catastrado y uso de suelo.\n\n` +
      `_Para consultar el expediente técnico completo o coordinar la publicación, contáctenos al WhatsApp corporativo._`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  // Add Manual Comparable
  const handleAddComparable = (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseFloat(newCompPrice);
    const lotNum = parseFloat(newCompLotM2) || 0;
    const constNum = parseFloat(newCompConstM2) || 0;

    if (!newCompTitle.trim() || isNaN(priceNum) || priceNum <= 0) return;

    const pricePerM2Lot = lotNum > 0 ? priceNum / lotNum : 0;
    const pricePerM2Const = constNum > 0 ? priceNum / constNum : 0;
    const diffPct = metrics.precioSugeridoUsd > 0
      ? Math.round(((priceNum - metrics.precioSugeridoUsd) / metrics.precioSugeridoUsd) * 1000) / 10
      : 0;

    const newComp: CmaComparableProperty = {
      id: `cma-comp-${Date.now()}`,
      source: newCompSource,
      title: newCompTitle.trim(),
      url: newCompUrl.trim() || undefined,
      location: newCompLocation.trim() || subjectLocation,
      priceUsd: priceNum,
      lotM2: lotNum > 0 ? lotNum : undefined,
      constructionM2: constNum > 0 ? constNum : undefined,
      pricePerM2LotUsd: Math.round(pricePerM2Lot * 100) / 100,
      pricePerM2ConstUsd: Math.round(pricePerM2Const * 100) / 100,
      distanceKm: parseFloat(newCompDistance) || undefined,
      imageUrl: newCompImageUrl.trim() || (isLandOnlyMode
        ? 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80'
        : 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80'),
      propertyType: isLandOnlyMode ? 'Lote / Terreno' : 'Casa Habitacional',
      negotiationFactor: 0.95,
      adjustedPriceUsd: Math.round(priceNum * 0.95),
      similarityPct: Math.abs(diffPct) <= 10 ? 92 : 82,
      notes: newCompNotes.trim() || 'Testigo homologado de mercado.',
      isWithin10Pct: Math.abs(diffPct) <= 10.5,
      zoneMatch: (parseFloat(newCompDistance) || 0) <= 3.5 ? 'MISMA_ZONA' : 'ZONA_ALEDANA',
      differencePct: diffPct,
    };

    setComparables([...comparables, newComp]);
    setNewCompTitle('');
    setNewCompUrl('');
    setNewCompPrice('');
    setNewCompLotM2('');
    setNewCompConstM2('');
    setNewCompDistance('');
    setNewCompImageUrl('');
    setNewCompNotes('');
    setShowAddComparableModal(false);
    showToast('Comparable agregado exitosamente.');
  };

  const handleRemoveComparable = (id: string) => {
    setComparables(comparables.filter((c) => c.id !== id));
  };

  const displayedAiResults = useMemo(() => {
    if (!filterPriceOnly10Pct) return aiSearchResults;
    return aiSearchResults.filter((c) => c.isWithin10Pct);
  }, [aiSearchResults, filterPriceOnly10Pct]);

  // Filter comparables by 80%-95% similarity, zone reference, and property type, descartando testigos sintéticos
  const filteredComparables = useMemo(() => {
    return comparables.filter((c) => {
      // 0. Descartar de inmediato testigos con nombres o zonas sintéticas genéricas
      const titleLower = (c.title || '').toLowerCase();
      const locLower = (c.location || '').toLowerCase();
      if (
        titleLower.includes('sub-zona residencial') ||
        locLower.includes('sub-zona residencial') ||
        titleLower.includes('distrito aledaño de alta plusvalía') ||
        locLower.includes('distrito aledaño de alta plusvalía') ||
        titleLower.includes('zona conurbada metropolitana') ||
        locLower.includes('zona conurbada metropolitana')
      ) {
        return false;
      }

      // 1. Similitud / Coincidencia
      const sim = c.similarityPct ?? (c.isWithin10Pct ? 92 : 84);
      if (comparablesSimFilter === 'optimal80to95' && (sim < 80 || sim > 95)) return false;
      if (comparablesSimFilter === 'high90' && sim < 90) return false;

      // 2. Zona y Radio
      const isSameZone = (c.zoneMatch === 'MISMA_ZONA') || ((c.distanceKm ?? 0) <= 3.5);
      if (comparablesZoneFilter === 'same_zone' && !isSameZone) return false;
      if (comparablesZoneFilter === 'nearby' && ((c.distanceKm ?? 0) > 10)) return false;

      // 3. Tipología
      if (comparablesTypeFilter !== 'all' && c.subPropertyType && c.subPropertyType !== comparablesTypeFilter) {
        return false;
      }

      return true;
    });
  }, [comparables, comparablesSimFilter, comparablesZoneFilter, comparablesTypeFilter]);

  return (
    <div className="space-y-6 pb-28 sm:pb-24">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-[9995] bg-[#D4AF37] text-black px-4 py-2.5 rounded-xl font-medium text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Banner / Hero Header */}
      <div className="bg-[#0A0A0A] rounded-2xl p-6 border border-white/10 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#D4AF37] font-mono font-bold flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5" />
              CMA Inmobiliario • Estudio Técnico de Mercado
            </span>
            <span className="text-[9px] bg-[#D4AF37]/15 text-[#D4AF37] px-2 py-0.5 rounded border border-[#D4AF37]/30 font-semibold font-mono">
              BCCR: ₡{exchangeRate.toFixed(2)}
            </span>
            <span className="text-[9px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30 font-semibold flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" /> Gemini AI Activo
            </span>
            <span className="text-[9px] bg-blue-500/15 text-blue-400 px-2 py-0.5 rounded border border-blue-500/30 font-semibold">
              PDF Machote Oficial
            </span>
          </div>
          <h2 className="font-serif-luxury text-2xl lg:text-3xl font-light text-white">
            Avalúo Técnico y Fijación de Precios de Mercado
          </h2>
          <p className="text-xs text-white/60 font-light mt-1 max-w-2xl leading-relaxed">
            Dossier profesional con registro fotográfico, expediente documental (Agua AyA/ASADA, Energía, Uso de Suelo, Planos), georreferenciación en Google Maps por radio o provincia, y búsqueda inteligente de comparables con fotos reales.
          </p>
        </div>

        {/* Action Buttons: Imprimir, PDF & WhatsApp */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={handleStartAiSearch}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] hover:from-[#E5C158] hover:to-[#D4AF37] text-black text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <Sparkles className="w-3.5 h-3.5 text-black" />
            <span>Buscar con IA</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Imprimir o guardar en PDF con el machote de avalúo oficial"
          >
            <Printer className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Imprimir / PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportHtml}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Descargar archivo HTML del informe"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Dossier HTML</span>
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Compartir dictamen ejecutivo por WhatsApp"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleOpenPreview}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white transition cursor-pointer"
            title="Abrir reporte en pestaña independiente"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selector de Casos de Estudio Reales con Testigos Verificados (Colapsado por defecto) */}
      <div className="bg-[#0D1526]/80 border border-[#1E293B] rounded-2xl p-3.5 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37]"></span>
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Plantillas y Casos de Estudio de Ejemplo (GAM Costa Rica)
            </span>
            {activeStudyId && (
              <span className="text-[10px] bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/30 px-2 py-0.5 rounded font-mono">
                Plantilla Activa
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {(activeStudyId || subjectTitle || comparables.length > 0) && (
              <button
                type="button"
                onClick={handleResetToBlank}
                className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-300 hover:text-red-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                title="Limpiar formulario y comenzar estudio en blanco"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Limpiar a Blanco</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCaseStudiesBar((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white text-xs font-semibold flex items-center gap-2 cursor-pointer transition"
            >
              <span>{showCaseStudiesBar ? 'Ocultar Plantillas' : '📚 Cargar Plantilla de Ejemplo'}</span>
              <span className="text-[10px]">{showCaseStudiesBar ? '▲' : '▼'}</span>
            </button>
          </div>
        </div>

        {showCaseStudiesBar && (
          <div className="mt-3 pt-3 border-t border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 animate-in fade-in duration-200">
            <p className="text-[11px] text-white/50">
              Opcional: Carga ejemplos reales con testigos verificados y enlaces activos a portales para pruebas o demostraciones:
            </p>
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              {CMA_PRELOADED_STUDIES.map((study) => (
                <button
                  key={study.id}
                  type="button"
                  onClick={() => handleLoadPreloadedStudy(study.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer border ${
                    activeStudyId === study.id
                      ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow-sm font-bold'
                      : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{study.badge}</span>
                  <span className="opacity-70 text-[10px]">(${study.subjectPriceUsd >= 1000 ? `${Math.round(study.subjectPriceUsd / 1000)}k` : study.subjectPriceUsd})</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('subject')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'subject'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <Building className="w-3.5 h-3.5" />
          <span>1. Inmueble & Fotos</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'documents'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <FileCheck className="w-3.5 h-3.5" />
          <span>2. Expediente & Servicios ({documentsList.filter(d => d.status === 'VIGENTE').length}/4)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('location')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'location'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>3. Google Maps & Radio ({searchScopeType === 'provincia' ? searchScopeProvincia : `${searchRadiusKm} km`})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('comparables')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'comparables'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          <span>4. Testigos Homologados ({comparables.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('valuation')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'valuation'
              ? 'bg-[#D4AF37] text-black shadow-md'
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>5. Dictamen & Reporte PDF</span>
        </button>
      </div>

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: INMUEBLE SUJETO, CARACTERÍSTICAS & FOTOS */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      {activeTab === 'subject' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-4 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="text-sm font-semibold text-white">Identificación del Inmueble Sujeto</h3>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-white/50">Vincular con Inventario CRM:</span>
                <select
                  value={selectedPropId}
                  onChange={(e) => handlePickCrmProperty(e.target.value)}
                  className="bg-[#050505] border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-[#D4AF37] cursor-pointer max-w-xs"
                >
                  <option value="">-- Ingreso Manual Libre / Nuevo Inmueble --</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.ref}] {p.title} - ${p.priceUsd?.toLocaleString()} USD
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Alerta de Propiedad Listada vs Valuación Técnica */}
            {isListedProperty && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                <div className="text-xs">
                  <div className="font-semibold text-amber-300 flex items-center gap-2">
                    <span>Propiedad Listada en Inventario</span>
                    <span className="font-mono bg-amber-400/20 px-2 py-0.5 rounded text-amber-200">
                      Precio de Lista: ${originalListPriceUsd.toLocaleString()} USD
                    </span>
                  </div>
                  <p className="text-white/70 mt-1 leading-relaxed">
                    <strong>Regla Pericial Obligatoria:</strong> El precio de lista anterior se excluye completamente del cálculo del valor sugerido. La opinión de valor se determina exclusivamente analizando las características físicas del inmueble y comparándolas con testigos homologados que tienen entre <strong>80% y 95% de coincidencia</strong>.
                  </p>
                </div>
              </div>
            )}

            {/* Clasificación Precisa de los 8 Tipos de Propiedad */}
            <div className="bg-[#121212] p-4 rounded-xl border border-white/10 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Tipología de Inmueble para Fijación Precisa de Precio
                  </span>
                  <p className="text-[11px] text-white/50 mt-0.5">
                    Selecciona el tipo exacto para calibrar los factores de homologación, metrajes y testigos de mercado:
                  </p>
                </div>

                <span className="text-[10px] bg-[#D4AF37]/15 text-[#D4AF37] px-2.5 py-1 rounded-lg font-bold border border-[#D4AF37]/30">
                  {CMA_PROPERTY_TYPES_CONFIG.find((c) => c.id === subPropertyType)?.categoryName}
                </span>
              </div>

              {/* Grid de 8 Tipologías */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-1">
                {CMA_PROPERTY_TYPES_CONFIG.map((typeCfg) => {
                  const isSelected = subPropertyType === typeCfg.id;
                  return (
                    <button
                      key={typeCfg.id}
                      type="button"
                      onClick={() => {
                        setSubPropertyType(typeCfg.id);
                        setSubjectPropertyType(typeCfg.categoryName);
                        setIsLandOnlyMode(typeCfg.isLand);
                        if (typeCfg.isLand) {
                          setSubjectConstM2(0);
                        } else if (subjectConstM2 <= 0) {
                          setSubjectConstM2(typeCfg.id === 'apartamento' ? 110 : 250);
                        }
                      }}
                      className={`p-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                        isSelected
                          ? 'bg-[#D4AF37] text-black border-[#D4AF37] font-bold shadow-md scale-[1.02]'
                          : 'bg-black/40 text-white/70 border-white/10 hover:border-white/20 hover:text-white'
                      }`}
                      title={typeCfg.description}
                    >
                      <span className="text-xs">{typeCfg.label}</span>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono ${isSelected ? 'bg-black/20 text-black' : 'bg-white/5 text-white/40'}`}>
                        {typeCfg.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Formulario Principal */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
              <div className="md:col-span-2">
                <label className="text-[10px] text-white/50 block mb-1">Nombre / Título del Inmueble *</label>
                <input
                  type="text"
                  value={subjectTitle}
                  onChange={(e) => setSubjectTitle(e.target.value)}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Tipología Específica</label>
                <select
                  value={subjectPropertyType}
                  onChange={(e) => {
                    setSubjectPropertyType(e.target.value);
                    if (e.target.value === 'Lote' || e.target.value === 'Quinta') {
                      setIsLandOnlyMode(true);
                      setSubjectConstM2(0);
                    } else {
                      setIsLandOnlyMode(false);
                    }
                  }}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                >
                  <option value="">— Seleccionar Tipología —</option>
                  <option value="Casa">Casa Habitacional</option>
                  <option value="Lote">Lote Residencial</option>
                  <option value="Apartamento">Apartamento / Condominio</option>
                  <option value="Comercial">Comercial / Ofibodega</option>
                  <option value="Quinta">Quinta / Terreno Campestre</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Ubicación / Sector *</label>
                <input
                  type="text"
                  value={subjectLocation}
                  onChange={(e) => setSubjectLocation(e.target.value)}
                  placeholder="— Ubicación / Sector —"
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Superficie Terreno (m²) *</label>
                <input
                  type="number"
                  value={subjectLotM2 || ''}
                  onChange={(e) => setSubjectLotM2(parseFloat(e.target.value) || 0)}
                  placeholder="—"
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">
                  Área Construcción (m²) {isLandOnlyMode && '(0 para lote)'}
                </label>
                <input
                  type="number"
                  disabled={isLandOnlyMode}
                  value={isLandOnlyMode ? 0 : (subjectConstM2 || '')}
                  onChange={(e) => setSubjectConstM2(parseFloat(e.target.value) || 0)}
                  placeholder={isLandOnlyMode ? '0 (Solo lote)' : '—'}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37] disabled:opacity-50"
                />
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Topografía del Terreno</label>
                <select
                  value={subjectTopography}
                  onChange={(e: any) => setSubjectTopography(e.target.value)}
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                >
                  <option value="">— Seleccionar Topografía —</option>
                  <option value="PLANA">100% Plana</option>
                  <option value="ONDULADA_LEVE">Ondulada Leve</option>
                  <option value="QUEBRADA_TERRAZAS">Quebrada con Terrazas</option>
                  <option value="IRREGULAR">Irregular / Pendiente</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Frente (m)</label>
                  <input
                    type="number"
                    value={subjectStreetFrontageM || ''}
                    onChange={(e) => setSubjectStreetFrontageM(parseFloat(e.target.value) || 0)}
                    placeholder="—"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl px-2.5 py-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Fondo (m)</label>
                  <input
                    type="number"
                    value={subjectDepthM || ''}
                    onChange={(e) => setSubjectDepthM(parseFloat(e.target.value) || 0)}
                    placeholder="—"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl px-2.5 py-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {!isLandOnlyMode && (
                <div className="md:col-span-2 grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1 flex items-center gap-1">
                      <Bed className="w-3 h-3 text-[#D4AF37]" /> Habs
                    </label>
                    <input
                      type="number"
                      value={subjectBedrooms > 0 ? subjectBedrooms : ''}
                      onChange={(e) => setSubjectBedrooms(parseInt(e.target.value) || 0)}
                      className="w-full bg-[#050505] border border-white/10 rounded-xl px-2 py-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1 flex items-center gap-1">
                      <Bath className="w-3 h-3 text-[#D4AF37]" /> Baños
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={subjectBathrooms > 0 ? subjectBathrooms : ''}
                      onChange={(e) => setSubjectBathrooms(parseFloat(e.target.value) || 0)}
                      className="w-full bg-[#050505] border border-white/10 rounded-xl px-2 py-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1 flex items-center gap-1">
                      <Car className="w-3 h-3 text-[#D4AF37]" /> Autos
                    </label>
                    <input
                      type="number"
                      value={subjectParkingSpaces > 0 ? subjectParkingSpaces : ''}
                      onChange={(e) => setSubjectParkingSpaces(parseInt(e.target.value) || 0)}
                      className="w-full bg-[#050505] border border-white/10 rounded-xl px-2 py-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              )}

              {/* Atributos Especializados según Tipología Seleccionada */}
              {subPropertyType === 'bodega_industrial' && (
                <div className="md:col-span-4 bg-[#141414] p-3.5 rounded-xl border border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Altura Libre Cumbrera (m)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={clearHeightM > 0 ? clearHeightM : ''}
                      onChange={(e) => setClearHeightM(parseFloat(e.target.value) || 0)}
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Andenes de Carga Tráiler</label>
                    <input
                      type="number"
                      value={loadingDocks > 0 ? loadingDocks : ''}
                      onChange={(e) => setLoadingDocks(parseInt(e.target.value) || 0)}
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Resistencia de Piso Industrial</label>
                    <input
                      type="text"
                      placeholder="— Resistencia de piso industrial —"
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              )}

              {subPropertyType === 'local_comercial' && (
                <div className="md:col-span-4 bg-[#141414] p-3.5 rounded-xl border border-white/10 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Frente Comercial a Calle (m)</label>
                    <input
                      type="number"
                      value={commercialFrontageM > 0 ? commercialFrontageM : ''}
                      onChange={(e) => setCommercialFrontageM(parseFloat(e.target.value) || 0)}
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Exposición y Parqueo</label>
                    <input
                      type="text"
                      placeholder="— Exposición y parqueo —"
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              )}

              {subPropertyType === 'lote_playa' && (
                <div className="md:col-span-4 bg-[#141414] p-3.5 rounded-xl border border-white/10 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Distancia a la Costa / Playa (m)</label>
                    <input
                      type="number"
                      value={distanceToBeachM > 0 ? distanceToBeachM : ''}
                      onChange={(e) => setDistanceToBeachM(parseInt(e.target.value) || 0)}
                      placeholder="—"
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Estatus Registral Costero</label>
                    <input
                      type="text"
                      placeholder="— Estatus registral costero —"
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              )}

              {subPropertyType === 'lote_rural' && (
                <div className="md:col-span-4 bg-[#141414] p-3.5 rounded-xl border border-white/10 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Tipo de Acceso Vial</label>
                    <input
                      type="text"
                      value={accessRoadType}
                      onChange={(e) => setAccessRoadType(e.target.value)}
                      placeholder="— Tipo de acceso vial —"
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Recursos y Entorno Rural</label>
                    <input
                      type="text"
                      placeholder="— Recursos y entorno rural —"
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              )}

              {subPropertyType === 'apartamento' && (
                <div className="md:col-span-4 bg-[#141414] p-3.5 rounded-xl border border-white/10 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Piso / Nivel de la Torre</label>
                    <input
                      type="number"
                      value={floorLevel > 0 ? floorLevel : ''}
                      onChange={(e) => setFloorLevel(parseInt(e.target.value) || 1)}
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/50 block mb-1">Cuota Condominal Mensual ($ USD)</label>
                    <input
                      type="number"
                      value={hoaFeeUsd > 0 ? hoaFeeUsd : ''}
                      onChange={(e) => setHoaFeeUsd(parseInt(e.target.value) || 0)}
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              )}

              {subPropertyType === 'casa_lujo' && (
                <div className="md:col-span-4 bg-[#141414] p-3.5 rounded-xl border border-white/10 grid grid-cols-1 gap-2 text-xs">
                  <label className="text-[10px] text-white/50 block mb-0.5">Acabados de Lujo y Amenidades Exclusivas</label>
                  <input
                    type="text"
                    value={luxuryFinishes}
                    onChange={(e) => setLuxuryFinishes(e.target.value)}
                    placeholder="— Acabados y amenidades —"
                    className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Cantón</label>
                  <input
                    type="text"
                    value={subjectCanton}
                    onChange={(e) => setSubjectCanton(e.target.value)}
                    placeholder="— Cantón —"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Provincia</label>
                  <select
                    value={subjectProvincia}
                    onChange={(e) => setSubjectProvincia(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  >
                    <option value="">— Seleccionar Provincia —</option>
                    {COSTA_RICA_PROVINCIAS.map((prov) => (
                      <option key={prov} value={prov}>{prov}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Folio Real / Finca Matrícula</label>
                <input
                  type="text"
                  value={subjectFolioReal}
                  onChange={(e) => setSubjectFolioReal(e.target.value)}
                  placeholder="— Folio Real / Matrícula —"
                  className="w-full bg-[#050505] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="md:col-span-4">
                <label className="text-[10px] text-white/50 block mb-1">
                  Descripción Arquitectónica con Referencias Viales y de Entorno *
                </label>
                <textarea
                  rows={3}
                  value={subjectDescription}
                  onChange={(e) => setSubjectDescription(e.target.value)}
                  placeholder="— Ingrese descripción del inmueble, accesos, colindancias y características... —"
                  className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-xs text-white outline-none focus:border-[#D4AF37] resize-none leading-relaxed"
                />
              </div>
            </div>

            {/* SECCIÓN DE FOTOS Y COMPOSICIÓN VISUAL */}
            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Registro Fotográfico del Inmueble ({1 + galleryImages.length} Fotos)
                  </span>
                  <span className="text-[10px] text-white/40 block">
                    Sube fotos de alta definición para conformar la portada y galería del dossier oficial.
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    ref={mainPhotoInputRef}
                    onChange={handleUploadMainPhoto}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => mainPhotoInputRef.current?.click()}
                    disabled={isCompressingImages}
                    className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Cambiar Portada</span>
                  </button>

                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    ref={galleryFileInputRef}
                    onChange={handleUploadGalleryPhotos}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => galleryFileInputRef.current?.click()}
                    disabled={isCompressingImages}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium flex items-center gap-1 cursor-pointer transition border border-white/15"
                  >
                    <Upload className="w-3 h-3 text-[#D4AF37]" />
                    <span>{isCompressingImages ? 'Optimizando...' : 'Subir Galería'}</span>
                  </button>
                </div>
              </div>

              {/* Mosaico de Fotos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                {/* Foto Portada */}
                <div className="relative group col-span-2 row-span-2 rounded-xl overflow-hidden border-2 border-[#D4AF37] shadow-lg bg-black/40 flex items-center justify-center min-h-[11rem]">
                  {subjectImageUrl ? (
                    <>
                      <img
                        src={subjectImageUrl}
                        alt="Portada Oficial"
                        className="w-full h-44 object-cover"
                      />
                      <div className="absolute top-2 left-2 bg-[#D4AF37] text-black text-[9px] font-extrabold px-2 py-0.5 rounded shadow">
                        FOTO PRINCIPAL / PORTADA
                      </div>
                    </>
                  ) : (
                    <div
                      onClick={() => mainPhotoInputRef.current?.click()}
                      className="w-full h-44 flex flex-col items-center justify-center p-4 text-center cursor-pointer hover:bg-white/5 transition border border-dashed border-white/20"
                    >
                      <ImageIcon className="w-8 h-8 text-white/30 mb-2" />
                      <span className="text-xs text-white/70 font-semibold">Sin foto de portada</span>
                      <span className="text-[10px] text-[#D4AF37] mt-1 underline">Subir foto principal</span>
                    </div>
                  )}
                </div>

                {/* Fotos Galería */}
                {galleryImages.map((imgUrl, idx) => (
                  <div key={idx} className="relative group rounded-xl overflow-hidden border border-white/10 bg-black/40 h-20">
                    <img src={imgUrl} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setGalleryImages(galleryImages.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 p-1 bg-black/80 hover:bg-red-500 text-white rounded-full transition cursor-pointer opacity-0 group-hover:opacity-100"
                      title="Eliminar foto"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}

                {/* Botón URL rápida */}
                <div
                  onClick={() => {
                    const url = prompt('Ingrese URL directa de la imagen:');
                    if (url && url.trim()) setGalleryImages((prev) => [...prev, url.trim()]);
                  }}
                  className="h-20 rounded-xl border border-dashed border-white/20 hover:border-[#D4AF37] flex flex-col items-center justify-center text-white/40 hover:text-[#D4AF37] transition cursor-pointer p-2 text-center"
                >
                  <Plus className="w-4 h-4 mb-0.5" />
                  <span className="text-[9px]">Pegar URL</span>
                </div>
              </div>
            </div>

            {/* Barra de Navegación Inferior Tab 1 */}
            <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-white/50">
                Paso 1 de 5 completado • Ficha Técnica del Inmueble Sujeto
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('documents');
                  window.scrollTo({ top: 120, behavior: 'smooth' });
                }}
                className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow hover:brightness-105"
              >
                <span>Continuar a Expediente Legal</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: EXPEDIENTE DOCUMENTAL (AGUA, LUZ, USO DE SUELO, PLANOS) */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      {activeTab === 'documents' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-4 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-[#D4AF37]" />
                  Expediente Documental de Viabilidad Técnica & Legal
                </h3>
                <p className="text-[11px] text-white/50 mt-0.5">
                  Requisito indispensable para emitir la opinión de valor y certificar la factibilidad ante compradores calificados.
                </p>
              </div>

              <span className="text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {documentsList.filter((d) => d.status === 'VIGENTE').length} de {documentsList.length} Aprobados
              </span>
            </div>

            {/* Grid de Documentos */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. Plano Catastrado / Topográfico */}
              <div className="bg-[#121212] p-4 rounded-xl border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-[#D4AF37]" />
                    <span className="text-xs font-semibold text-white">Plano Catastrado / Topográfico</span>
                  </div>
                  <select
                    value={documentsList.find((d) => d.type === 'plano')?.status || 'VIGENTE'}
                    onChange={(e: any) => handleUpdateDocStatus('doc-plano', e.target.value)}
                    className="bg-black border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white outline-none focus:border-[#D4AF37]"
                  >
                    <option value="VIGENTE">Vigente / Visado</option>
                    <option value="EN_TRAMITE">En Trámite Municipal</option>
                    <option value="PENDIENTE">Pendiente / Requiere Plano</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-white/40 block mb-0.5">N° de Plano Registrado</label>
                    <input
                      type="text"
                      value={subjectPlanoCatastro}
                      onChange={(e) => setSubjectPlanoCatastro(e.target.value)}
                      placeholder="SJ-142890-2022"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/40 block mb-0.5">Visado Municipal</label>
                    <input
                      type="text"
                      placeholder="— Estado del visado municipal —"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                {/* Subir archivo de Plano */}
                <div className="flex items-center justify-between pt-1">
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    ref={cadastralFileInputRef}
                    onChange={handleUploadCadastralPlan}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => cadastralFileInputRef.current?.click()}
                    className="text-xs text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{cadastralPlanUrl ? 'Reemplazar Imagen del Plano' : 'Subir Plano Topográfico'}</span>
                  </button>

                  {cadastralPlanUrl && (
                    <a
                      href={cadastralPlanUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-white/70 hover:text-white flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Ver Vista Previa</span>
                    </a>
                  )}
                </div>

                {cadastralPlanUrl && (
                  <div className="h-24 rounded-lg overflow-hidden border border-white/15">
                    <img src={cadastralPlanUrl} alt="Plano Catastro" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              {/* 2. Carta de Disponibilidad de Agua Potable */}
              <div className="bg-[#121212] p-4 rounded-xl border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Droplet className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-semibold text-white">Carta de Disponibilidad de Agua</span>
                  </div>
                  <select
                    value={documentsList.find((d) => d.type === 'agua')?.status || 'VIGENTE'}
                    onChange={(e: any) => handleUpdateDocStatus('doc-agua', e.target.value)}
                    className="bg-black border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white outline-none focus:border-[#D4AF37]"
                  >
                    <option value="VIGENTE">Vigente / Factible</option>
                    <option value="EN_TRAMITE">Solicitud en Trámite</option>
                    <option value="PENDIENTE">Pendiente de Solicitar</option>
                    <option value="NO_APLICA">No Aplica / Pozo</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-white/40 block mb-0.5">Entidad Emisora</label>
                    <input
                      type="text"
                      placeholder="— Entidad emisora de agua —"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/40 block mb-0.5">N° Oficio / Radicado</label>
                    <input
                      type="text"
                      placeholder="— N° Oficio / Radicado —"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-white/50 leading-relaxed">
                  Confirma la disponibilidad de pajas de agua potable y caudal suficiente para el desarrollo habitacional.
                </p>
              </div>

              {/* 3. Carta de Disponibilidad Eléctrica */}
              <div className="bg-[#121212] p-4 rounded-xl border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-semibold text-white">Carta de Disponibilidad Eléctrica</span>
                  </div>
                  <select
                    value={documentsList.find((d) => d.type === 'luz')?.status || 'VIGENTE'}
                    onChange={(e: any) => handleUpdateDocStatus('doc-luz', e.target.value)}
                    className="bg-black border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white outline-none focus:border-[#D4AF37]"
                  >
                    <option value="VIGENTE">Vigente / Red Frente a Lote</option>
                    <option value="EN_TRAMITE">Solicitud en Trámite</option>
                    <option value="PENDIENTE">Pendiente</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-white/40 block mb-0.5">Empresa Proveedora</label>
                    <input
                      type="text"
                      placeholder="— Empresa proveedora —"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/40 block mb-0.5">N° Radicado</label>
                    <input
                      type="text"
                      placeholder="— N° Radicado eléctrico —"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 font-mono text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-white/50 leading-relaxed">
                  Verificación de tendido eléctrico público frente a la propiedad para acometida inmediata.
                </p>
              </div>

              {/* 4. Certificado de Uso de Suelo Municipal */}
              <div className="bg-[#121212] p-4 rounded-xl border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-semibold text-white">Certificado de Uso de Suelo</span>
                  </div>
                  <select
                    value={documentsList.find((d) => d.type === 'uso_suelo')?.status || 'VIGENTE'}
                    onChange={(e: any) => handleUpdateDocStatus('doc-suelo', e.target.value)}
                    className="bg-black border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white outline-none focus:border-[#D4AF37]"
                  >
                    <option value="VIGENTE">Vigente / Conforme</option>
                    <option value="EN_TRAMITE">En Trámite Municipal</option>
                    <option value="PENDIENTE">Pendiente</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-white/40 block mb-0.5">Zonificación</label>
                    <input
                      type="text"
                      placeholder="— Zonificación municipal —"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/40 block mb-0.5">Cobertura Permitida</label>
                    <input
                      type="text"
                      placeholder="— Cobertura permitida —"
                      className="w-full bg-[#050505] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-white/50 leading-relaxed">
                  Permite verificar las actividades constructivas autorizadas por el plan regulador municipal.
                </p>
              </div>
            </div>

            {/* Barra de Navegación Inferior Tab 2 */}
            <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('subject');
                  window.scrollTo({ top: 120, behavior: 'smooth' });
                }}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a Ficha Sujeto</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('location');
                  window.scrollTo({ top: 120, behavior: 'smooth' });
                }}
                className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow hover:brightness-105"
              >
                <span>Continuar a Ubicación & Geo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: UBICACIÓN GOOGLE MAPS & RADIO DE BÚSQUEDA */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      {activeTab === 'location' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-4 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#D4AF37]" />
                  Georreferenciación en Google Maps & Radio de Búsqueda
                </h3>
                <p className="text-[11px] text-white/50 mt-0.5">
                  Establece la ubicación satelital del inmueble evaluado y define el alcance territorial del estudio de mercado.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={locationCoords.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-400 text-xs font-semibold flex items-center gap-1"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Google Maps</span>
                </a>
                <a
                  href={locationCoords.wazeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 text-xs font-semibold flex items-center gap-1"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Waze</span>
                </a>
              </div>
            </div>

            {/* Selector de Alcance de Búsqueda: Radio vs Provincia */}
            <div className="bg-[#121212] p-4 rounded-xl border border-white/10 space-y-3">
              <span className="text-xs font-semibold text-white block">
                Alcance Geográfico del Estudio de Mercado:
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Opción A: Radio a la Redonda */}
                <div
                  onClick={() => setSearchScopeType('radius')}
                  className={`p-3.5 rounded-xl border transition cursor-pointer ${
                    searchScopeType === 'radius'
                      ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                      : 'border-white/10 bg-black/40 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Búsqueda por Radio a la Redonda
                    </span>
                    {searchScopeType === 'radius' && (
                      <span className="text-[10px] bg-[#D4AF37] text-black font-bold px-2 py-0.5 rounded">
                        Activo
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/50 mb-3">
                    Analiza testigos en el entorno inmediato y cantones vecinos concéntricos.
                  </p>

                  <div className="flex items-center gap-2">
                    {[5, 10, 20, 30].map((radius) => (
                      <button
                        key={radius}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchScopeType('radius');
                          setSearchRadiusKm(radius);
                        }}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          searchScopeType === 'radius' && searchRadiusKm === radius
                            ? 'bg-[#D4AF37] text-black shadow'
                            : 'bg-white/10 text-white/70 hover:bg-white/15'
                        }`}
                      >
                        {radius} km
                      </button>
                    ))}
                  </div>
                </div>

                {/* Opción B: Toda la Provincia */}
                <div
                  onClick={() => setSearchScopeType('provincia')}
                  className={`p-3.5 rounded-xl border transition cursor-pointer ${
                    searchScopeType === 'provincia'
                      ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                      : 'border-white/10 bg-black/40 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Búsqueda por Toda la Provincia
                    </span>
                    {searchScopeType === 'provincia' && (
                      <span className="text-[10px] bg-[#D4AF37] text-black font-bold px-2 py-0.5 rounded">
                        Activo
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/50 mb-3">
                    Ideal para propiedades singulares, quintas o terrenos de gran cabida.
                  </p>

                  <select
                    value={searchScopeProvincia}
                    onChange={(e) => {
                      setSearchScopeType('provincia');
                      setSearchScopeProvincia(e.target.value);
                    }}
                    className="w-full bg-[#050505] border border-white/15 rounded-lg p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  >
                    {COSTA_RICA_PROVINCIAS.map((prov) => (
                      <option key={prov} value={prov}>
                        Provincia de {prov}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Componente LocationPinPicker Interactivo */}
            <div className="pt-2">
              <LocationPinPicker
                value={locationCoords}
                onChange={(coords) => {
                  setLocationCoords(coords);
                  if (coords.address) setSubjectLocation(coords.address);
                }}
                defaultLocationName={subjectLocation}
              />
            </div>

            {/* Barra de Navegación Inferior Tab 3 */}
            <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('documents');
                  window.scrollTo({ top: 120, behavior: 'smooth' });
                }}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a Expediente</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('comparables');
                  window.scrollTo({ top: 120, behavior: 'smooth' });
                }}
                className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow hover:brightness-105"
              >
                <span>Continuar a Muestra de Testigos (80%-95%)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* TAB 4: MUESTRA DE TESTIGOS COMPARABLES HOMOLOGADOS */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      {activeTab === 'comparables' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-4 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#D4AF37]" />
                  Muestra Homologada de Comparables ({filteredComparables.length} de {comparables.length})
                </h3>
                <p className="text-[11px] text-white/50 mt-0.5">
                  Filtros calibrados para fijación de precio pericial • Prioriza propiedades con <strong className="text-[#D4AF37]">80% a 95% de coincidencia</strong>.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleStartAiSearch}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] hover:from-[#E5C158] hover:to-[#D4AF37] text-black text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Búsqueda Automática con Gemini</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAddComparableModal(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer border border-white/15"
                >
                  <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Añadir Testigo Manual</span>
                </button>
              </div>
            </div>

            {/* Banner Pericial: Desacople de Precio Listado & Banda 80%-95% */}
            <div className="bg-[#121212] p-3.5 rounded-xl border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <div>
                  <span className="font-semibold text-white">Regla Metodológica de Coincidencia (80% - 95%):</span>
                  <p className="text-[11px] text-white/60 mt-0.5">
                    {metrics.isSamplePrioritized
                      ? `Se detectaron ${metrics.comps80to95Count} comparables en el rango óptimo (80%-95%). El algoritmo basa el avalúo prioritariamente en este subconjunto.`
                      : `Muestra total de ${comparables.length} testigos activa. Valuación calculada a partir de los atributos físicos reales del inmueble sujeto.`}
                  </p>
                </div>
              </div>

              {isListedProperty && (
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold flex items-center gap-1.5">
                  <Tag className="w-3 h-3" />
                  Lista: ${originalListPriceUsd.toLocaleString()} USD (Excluido de cálculo)
                </span>
              )}
            </div>

            {/* Barra de Filtros de Precisión (Similitud, Zona y Tipología) */}
            <div className="bg-[#141414] p-3.5 rounded-xl border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              {/* Filtro 1: Rango de Similitud */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] uppercase font-bold text-white/40 tracking-wider flex items-center gap-1">
                  <Percent className="w-3 h-3 text-[#D4AF37]" /> Similitud:
                </span>
                <button
                  type="button"
                  onClick={() => setComparablesSimFilter('optimal80to95')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                    comparablesSimFilter === 'optimal80to95'
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                      : 'bg-black/40 text-white/60 hover:text-white border border-white/10'
                  }`}
                >
                  <span>80% - 95% Óptimo</span>
                  <span className="text-[10px] bg-emerald-500/30 text-emerald-200 px-1 rounded">
                    {comparables.filter((c) => (c.similarityPct || 85) >= 80 && (c.similarityPct || 85) <= 95).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setComparablesSimFilter('high90')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    comparablesSimFilter === 'high90'
                      ? 'bg-[#D4AF37] text-black font-bold'
                      : 'bg-black/40 text-white/60 hover:text-white border border-white/10'
                  }`}
                >
                  &gt; 90% Alta
                </button>

                <button
                  type="button"
                  onClick={() => setComparablesSimFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    comparablesSimFilter === 'all'
                      ? 'bg-white/20 text-white font-bold'
                      : 'bg-black/40 text-white/60 hover:text-white border border-white/10'
                  }`}
                >
                  Todos ({comparables.length})
                </button>
              </div>

              {/* Filtro 2: Referencias por Zona */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] uppercase font-bold text-white/40 tracking-wider flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#D4AF37]" /> Zona:
                </span>
                <button
                  type="button"
                  onClick={() => setComparablesZoneFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    comparablesZoneFilter === 'all'
                      ? 'bg-white/20 text-white font-bold'
                      : 'bg-black/40 text-white/60 hover:text-white border border-white/10'
                  }`}
                >
                  Todas
                </button>

                <button
                  type="button"
                  onClick={() => setComparablesZoneFilter('same_zone')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                    comparablesZoneFilter === 'same_zone'
                      ? 'bg-blue-500/25 text-blue-300 border border-blue-500/40 font-bold'
                      : 'bg-black/40 text-white/60 hover:text-white border border-white/10'
                  }`}
                >
                  <span>Misma Zona (&lt;3.5 km)</span>
                  <span className="text-[10px] bg-blue-500/30 text-blue-200 px-1 rounded">
                    {comparables.filter((c) => (c.zoneMatch === 'MISMA_ZONA') || ((c.distanceKm ?? 0) <= 3.5)).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setComparablesZoneFilter('nearby')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    comparablesZoneFilter === 'nearby'
                      ? 'bg-purple-500/25 text-purple-300 border border-purple-500/40 font-bold'
                      : 'bg-black/40 text-white/60 hover:text-white border border-white/10'
                  }`}
                >
                  Radio &lt;10 km
                </button>
              </div>

              {/* Filtro 3: Tipología de Propiedad */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase font-bold text-white/40 tracking-wider flex items-center gap-1">
                  <Building className="w-3 h-3 text-[#D4AF37]" /> Tipo:
                </span>
                <select
                  value={comparablesTypeFilter}
                  onChange={(e) => setComparablesTypeFilter(e.target.value as any)}
                  className="bg-black border border-white/15 rounded-lg px-2 py-1 text-xs text-white outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  <option value="all">Todas las 8 Tipologías</option>
                  {CMA_PROPERTY_TYPES_CONFIG.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.categoryName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tabla de Comparables */}
            <div className="overflow-x-auto border border-white/10 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#121212] text-white/60 border-b border-white/10 text-[10px] uppercase font-bold tracking-wider">
                    <th className="p-3">Foto Real</th>
                    <th className="p-3">Fuente / Portal</th>
                    <th className="p-3">Inmueble Testigo</th>
                    <th className="p-3">Zona & Ubicación</th>
                    <th className="p-3 text-right">Precio Lista</th>
                    <th className="p-3 text-right">Ajustado (-5%)</th>
                    <th className="p-3 text-right">$/m² Terreno</th>
                    <th className="p-3 text-right">Coincidencia</th>
                    <th className="p-3 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {comparables.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-12 text-center text-white/60">
                        <div className="max-w-md mx-auto space-y-3">
                          <div className="w-12 h-12 mx-auto rounded-full bg-white/5 border border-dashed border-white/20 flex items-center justify-center text-white/40">
                            <Target className="w-6 h-6" />
                          </div>
                          <div className="text-sm font-semibold text-white">Sin testigos homologados registrados</div>
                          <p className="text-xs text-white/50 leading-relaxed">
                            Agrega testigos comparables buscando en el mercado con IA, importando de tu catálogo CRM, añadiendo manualmente o cargando una plantilla de estudio.
                          </p>
                          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                            <button
                              type="button"
                              onClick={handleStartAiSearch}
                              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-black text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Buscar con IA</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowImportCatalogModal(true)}
                              className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer border border-white/15"
                            >
                              <Building className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>Importar del Catálogo CRM</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowAddComparableModal(true)}
                              className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer border border-white/10"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Añadir Manual</span>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : filteredComparables.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-white/50 text-xs">
                        No hay propiedades que coincidan con los filtros seleccionados ({comparablesSimFilter}, {comparablesZoneFilter}).
                        <button
                          type="button"
                          onClick={() => {
                            setComparablesSimFilter('all');
                            setComparablesZoneFilter('all');
                            setComparablesTypeFilter('all');
                          }}
                          className="ml-2 text-[#D4AF37] underline font-medium hover:text-white"
                        >
                          Restablecer todos los filtros
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredComparables.map((comp) => {
                      const priceM2 = comp.pricePerM2LotUsd || (comp.lotM2 ? comp.priceUsd / comp.lotM2 : 0);
                      const adjPrice = comp.adjustedPriceUsd || Math.round(comp.priceUsd * (comp.negotiationFactor || 0.95));
                      const sim = comp.similarityPct || (comp.isWithin10Pct ? 93 : 84);
                      const isOptimal = sim >= 80 && sim <= 95;
                      const isSameZone = (comp.zoneMatch === 'MISMA_ZONA') || ((comp.distanceKm ?? 0) <= 3.5);

                      return (
                        <tr key={comp.id} className="hover:bg-white/[0.02] transition">
                          <td className="p-3">
                            <img
                              src={comp.imageUrl || 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=100&q=80'}
                              alt={comp.title}
                              className="w-12 h-12 rounded-lg object-cover border border-white/15"
                            />
                          </td>
                          <td className="p-3">
                            <span className="text-[10px] bg-white/10 text-[#D4AF37] px-2 py-0.5 rounded font-bold uppercase">
                              {comp.source}
                            </span>
                          </td>
                          <td className="p-3 max-w-xs">
                            <div onClick={() => setSelectedWitnessForDetail(comp)} className="font-semibold text-white truncate cursor-pointer hover:text-[#D4AF37] transition" title="Clic para inspeccionar ficha técnica">{comp.title}</div>
                            <div className="text-[10px] text-white/40 mt-0.5 flex items-center gap-1.5">
                              {comp.lotM2 ? <span>{comp.lotM2.toLocaleString()} m² lote</span> : null}
                              {comp.constructionM2 ? <span>• {comp.constructionM2.toLocaleString()} m² const.</span> : null}
                              {comp.subPropertyType ? (
                                <span className="bg-white/5 px-1.5 py-0.2 rounded text-[9px] text-[#D4AF37]">
                                  {comp.subPropertyType}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="text-white/80">{comp.location}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                isSameZone ? 'bg-blue-500/20 text-blue-300' : 'bg-white/5 text-white/40'
                              }`}>
                                {isSameZone ? '📍 Misma Zona' : 'Zona Aledaña'}
                              </span>
                              <span className="text-[10px] text-[#D4AF37]">
                                {comp.distanceKm ? `${comp.distanceKm} km` : 'Inmediato'}
                              </span>
                            </div>
                          </td>
                          <td className="p-3 text-right font-mono font-semibold text-white">
                            ${comp.priceUsd.toLocaleString()}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-[#D4AF37]">
                            ${adjPrice.toLocaleString()}
                          </td>
                          <td className="p-3 text-right font-mono text-white/80">
                            {priceM2 > 0 ? `$${priceM2.toFixed(1)}` : '—'}
                          </td>
                          <td className="p-3 text-right">
                            <span className={`inline-flex items-center gap-1 font-mono font-bold text-xs px-2 py-0.5 rounded-full border ${
                              isOptimal
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            }`}>
                              {sim}% {isOptimal ? 'Óptima' : ''}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {comp.url && (
                                <a
                                  href={buildVerifiedMarketSearchUrl(comp)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 bg-white/5 hover:bg-white/15 text-white/70 hover:text-white rounded-lg transition"
                                  title="Abrir enlace de propiedad verificada"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveComparable(comp.id)}
                                className="p-1.5 bg-red-500/10 hover:bg-red-500/25 text-red-400 rounded-lg transition cursor-pointer"
                                title="Remover de la muestra"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Barra de Navegación Inferior Tab 4 */}
            <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('location');
                  window.scrollTo({ top: 120, behavior: 'smooth' });
                }}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs font-medium transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a Ubicación</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('valuation');
                  window.scrollTo({ top: 120, behavior: 'smooth' });
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-black text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:brightness-105"
              >
                <span>Ir al Dictamen de Valor & Ficha Comparativa</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* TAB 5: DICTAMEN DE VALOR & REPORTE EN PDF (MACHOTE OFICIAL) */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      {activeTab === 'valuation' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Matriz Econométrica de 3 Niveles */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Piso */}
            <div className="bg-[#121212] p-5 rounded-2xl border-t-4 border-t-sky-500 border border-white/10 flex flex-col justify-between shadow-lg">
              <div>
                <span className="text-[10px] font-extrabold text-sky-400 uppercase tracking-wider block mb-1">
                  Nivel 1 • Liquidación Rápida (&lt;45 Días)
                </span>
                <h4 className="text-sm font-semibold text-white mb-2">Precio Piso (Oportunidad)</h4>
                <div className="text-2xl font-serif-luxury font-bold text-white">
                  {metrics.precioPisoUsd > 0 ? `$${metrics.precioPisoUsd.toLocaleString()} USD` : '—'}
                </div>
                <div className="text-xs font-mono text-white/50 mt-1">
                  ≈ ₡{metrics.precioPisoCrc.toLocaleString()} CRC
                </div>
              </div>
              <p className="text-[11px] text-white/50 mt-3 pt-3 border-t border-white/5 leading-relaxed">
                Valor para colocación urgente en efectivo o negociación directa con inversionistas patrimoniales.
              </p>
            </div>

            {/* Sugerido */}
            <div className="bg-[#18150D] p-5 rounded-2xl border-2 border-[#D4AF37] border-t-4 border-t-[#D4AF37] flex flex-col justify-between shadow-xl relative">
              <div className="absolute -top-3 right-4 bg-[#D4AF37] text-black text-[9px] font-extrabold px-2.5 py-0.5 rounded-full shadow">
                RECOMENDACIÓN PERICIAL
              </div>
              <div>
                <span className="text-[10px] font-extrabold text-[#D4AF37] uppercase tracking-wider block mb-1">
                  Nivel 2 • Precio Sugerido de Mercado (&lt;90 Días)
                </span>
                <h4 className="text-sm font-bold text-white mb-2">Punto de Equilibrio Óptimo</h4>
                <div className="text-3xl font-serif-luxury font-bold text-[#D4AF37]">
                  {metrics.precioSugeridoUsd > 0 ? `$${metrics.precioSugeridoUsd.toLocaleString()} USD` : '— (Pendiente datos)'}
                </div>
                <div className="text-xs font-mono text-white/60 mt-1">
                  ≈ ₡{metrics.precioSugeridoCrc.toLocaleString()} CRC
                </div>
              </div>
              <p className="text-[11px] text-white/70 mt-3 pt-3 border-t border-[#D4AF37]/20 leading-relaxed font-medium">
                Punto de máxima atracción comercial. Refleja fielmente la reposición depreciada y la elasticidad de oferta observada.
              </p>
            </div>

            {/* Techo */}
            <div className="bg-[#121212] p-5 rounded-2xl border-t-4 border-t-purple-500 border border-white/10 flex flex-col justify-between shadow-lg">
              <div>
                <span className="text-[10px] font-extrabold text-purple-400 uppercase tracking-wider block mb-1">
                  Nivel 3 • Margen de Negociación (&lt;180 Días)
                </span>
                <h4 className="text-sm font-semibold text-white mb-2">Precio Techo (Salida Listado)</h4>
                <div className="text-2xl font-serif-luxury font-bold text-white">
                  {metrics.precioTechoUsd > 0 ? `$${metrics.precioTechoUsd.toLocaleString()} USD` : '—'}
                </div>
                <div className="text-xs font-mono text-white/50 mt-1">
                  ≈ ₡{metrics.precioTechoCrc.toLocaleString()} CRC
                </div>
              </div>
              <p className="text-[11px] text-white/50 mt-3 pt-3 border-t border-white/5 leading-relaxed">
                Precio de salida con holgura de 8% a 10% para absorber contraofertas de compradores en mesa de cierre.
              </p>
            </div>
          </div>

          {/* ═════════════════════════════════════════════════════════════ */}
          {/* RESUMEN COMPARATIVO Y FICHA TÉCNICA HOMOLOGADA */}
          {/* ═════════════════════════════════════════════════════════════ */}
          <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-4 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#D4AF37]" />
                  Resumen Comparativo de Mercado & Características Homologadas
                </h3>
                <p className="text-[11px] text-white/50 mt-0.5">
                  Comparativa técnica del inmueble evaluado frente a la muestra en banda pericial (80% a 95% de coincidencia).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded-lg font-bold border border-emerald-500/30">
                  {metrics.comps80to95Count} Testigos en Banda Óptima (80%-95%)
                </span>
              </div>
            </div>

            {/* Matriz Comparativa Sujeto vs Mercado */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Tarjeta Sujeto */}
              <div className="bg-[#121212] p-4 rounded-xl border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Inmueble Sujeto Evaluado
                  </span>
                  <span className="text-[10px] bg-[#D4AF37]/15 text-[#D4AF37] px-2 py-0.5 rounded font-mono font-bold">
                    {CMA_PROPERTY_TYPES_CONFIG.find((c) => c.id === subPropertyType)?.categoryName}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                  <div className="bg-black/50 p-2 rounded-lg border border-white/5">
                    <div className="text-[10px] text-white/40">Superficie Terreno</div>
                    <div className="font-mono font-bold text-white">{subjectLotM2.toLocaleString()} m²</div>
                  </div>
                  <div className="bg-black/50 p-2 rounded-lg border border-white/5">
                    <div className="text-[10px] text-white/40">Área Construcción</div>
                    <div className="font-mono font-bold text-white">
                      {isLandOnlyMode ? '0 m² (Terreno puro)' : `${subjectConstM2.toLocaleString()} m²`}
                    </div>
                  </div>
                  <div className="bg-black/50 p-2 rounded-lg border border-white/5">
                    <div className="text-[10px] text-white/40">Ubicación y Sector</div>
                    <div className="font-medium text-white truncate">{subjectLocation}</div>
                  </div>
                  <div className="bg-black/50 p-2 rounded-lg border border-white/5">
                    <div className="text-[10px] text-white/40">Topografía / Zonificación</div>
                    <div className="font-medium text-white">{subjectTopography}</div>
                  </div>
                </div>
              </div>

              {/* Tarjeta Métricas de Muestra Homologada */}
              <div className="bg-[#121212] p-4 rounded-xl border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-emerald-400" />
                    Muestra de Mercado (80% - 95% Coincidencia)
                  </span>
                  <span className="text-[10px] bg-white/10 text-white/70 px-2 py-0.5 rounded font-mono">
                    Alcance: {searchScopeType === 'provincia' ? searchScopeProvincia : `${searchRadiusKm} km`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                  <div className="bg-black/50 p-2 rounded-lg border border-white/5">
                    <div className="text-[10px] text-white/40">$/m² Terreno Promedio</div>
                    <div className="font-mono font-bold text-[#D4AF37]">${metrics.avgPriceM2Lot.toFixed(1)} USD/m²</div>
                  </div>
                  <div className="bg-black/50 p-2 rounded-lg border border-white/5">
                    <div className="text-[10px] text-white/40">$/m² Construcción Promedio</div>
                    <div className="font-mono font-bold text-cyan-400">
                      {isLandOnlyMode ? 'N/A (Lote puro)' : `$${metrics.avgPriceM2Const.toFixed(1)} USD/m²`}
                    </div>
                  </div>
                  <div className="bg-black/50 p-2 rounded-lg border border-white/5">
                    <div className="text-[10px] text-white/40">Factor Negociación Homologado</div>
                    <div className="font-mono font-bold text-emerald-400">-5% sobre oferta publicada</div>
                  </div>
                  <div className="bg-black/50 p-2 rounded-lg border border-white/5">
                    <div className="text-[10px] text-white/40">Testigos en Muestra Activa</div>
                    <div className="font-bold text-white">{comparables.length} total ({metrics.comps80to95Count} en 80-95%)</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Ficha de Auditoría de Precio Listado vs Avalúo Pericial (Desacople) */}
            {isListedProperty && originalListPriceUsd > 0 && (
              <div className="bg-[#18140B] p-4 rounded-xl border border-[#D4AF37]/30 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#D4AF37]/20 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#D4AF37]" />
                    <span className="text-xs font-bold text-white">Auditoría Pericial: Precio de Catálogo vs Valor Técnico</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    metrics.listPriceStatus === 'OVERPRICED'
                      ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                      : metrics.listPriceStatus === 'UNDERPRICED'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/30'
                  }`}>
                    {metrics.listPriceStatus === 'OVERPRICED'
                      ? `Sobreprecio de +${metrics.listPriceDiffPct}% vs Banda Técnica`
                      : metrics.listPriceStatus === 'UNDERPRICED'
                      ? `Subvaluada (${metrics.listPriceDiffPct}% vs Sugerido)`
                      : `Alineada a Banda Competitiva (±${Math.abs(metrics.listPriceDiffPct)}%)`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-black/40 p-3 rounded-lg border border-white/5">
                    <span className="text-[10px] text-white/50 block">Precio Listado en Inventario:</span>
                    <span className="text-base font-serif-luxury font-bold text-white">
                      ${originalListPriceUsd.toLocaleString()} USD
                    </span>
                    <span className="text-[10px] text-white/40 block mt-0.5">
                      ≈ ₡{Math.round(originalListPriceUsd * exchangeRate).toLocaleString()} CRC
                    </span>
                  </div>

                  <div className="bg-black/40 p-3 rounded-lg border border-white/5">
                    <span className="text-[10px] text-emerald-400 font-semibold block">Valor Sugerido Técnico Homologado:</span>
                    <span className="text-base font-serif-luxury font-bold text-[#D4AF37]">
                      ${metrics.precioSugeridoUsd.toLocaleString()} USD
                    </span>
                    <span className="text-[10px] text-emerald-400/80 block mt-0.5">
                      Banda de absorción óptima (&lt;90 días)
                    </span>
                  </div>

                  <div className="bg-black/40 p-3 rounded-lg border border-white/5">
                    <span className="text-[10px] text-white/50 block">Desvío Porcentual vs Mercado:</span>
                    <span className={`text-base font-serif-luxury font-bold ${
                      metrics.listPriceDiffPct > 0 ? 'text-red-400' : 'text-emerald-400'
                    }`}>
                      {metrics.listPriceDiffPct > 0 ? `+${metrics.listPriceDiffPct}%` : `${metrics.listPriceDiffPct}%`}
                    </span>
                    <span className="text-[10px] text-white/40 block mt-0.5">
                      {metrics.listPriceDiffPct > 10 ? 'Requiere ajuste de precio para absorción' : 'Dentro de tolerancia de negociación'}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-white/60 leading-relaxed italic bg-black/20 p-2.5 rounded-lg border border-white/5">
                  ⚖️ <strong>Garantía Pericial de Imparcialidad:</strong> Siguiendo el requerimiento metodológico estricto, el precio listado en inventario fue desacoplado y no intervino en el algoritmo. La valuación técnica se obtuvo exclusivamente de las dimensiones físicas y de los comparables homologados con 80% a 95% de similitud.
                </p>
              </div>
            )}
          </div>

          {/* Dictamen Pericial Generado por IA */}
          <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-4 shadow-lg">
            {/* Header de Identidad Institucional & Agente con Cuenta Activa */}
            <div className="bg-[#121212] p-4 rounded-xl border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
                    Identidad & Dictamen Oficial
                  </span>
                  <span className="text-xs text-white/40">•</span>
                  <span className="text-xs font-semibold text-white">
                    {settings?.agencyName || 'Terravia Bienes Raíces'}
                  </span>
                </div>
                <div className="text-xs text-white/70 flex flex-wrap items-center gap-2">
                  <span>Perito Responsable: <strong className="text-white">{activeAgent.name}</strong></span>
                  <span className="text-white/30">|</span>
                  <span className="text-[#D4AF37] font-medium">{activeAgent.role}</span>
                  {activeAgent.email && (
                    <>
                      <span className="text-white/30">|</span>
                      <span className="text-white/50 text-[11px]">Cuenta Activa: {activeAgent.email}</span>
                    </>
                  )}
                </div>
              </div>

              {settings?.logoUrl || settings?.logoFooterUrl || BRAND_ASSETS.logoHeader ? (
                <div className="flex items-center gap-3 self-end md:self-auto bg-white/5 px-3 py-1.5 rounded-lg border border-white/10">
                  <div className="text-right">
                    <div className="text-[10px] text-white/40 uppercase font-semibold">Logo Institucional</div>
                    <div className="text-[11px] text-[#D4AF37] font-medium">Margen Derecho Superior</div>
                  </div>
                  <img
                    src={settings?.logoUrl || settings?.logoFooterUrl || BRAND_ASSETS.logoHeader}
                    alt={settings?.agencyName || 'Logo'}
                    className="h-10 max-w-[130px] object-contain rounded bg-white/10 p-1"
                  />
                </div>
              ) : (
                <div className="text-xs text-white/40 italic bg-white/5 px-3 py-1.5 rounded-lg border border-white/5 self-end md:self-auto">
                  Logo en módulo de Identidad y Marca
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                  Dictamen Pericial & Recomendación Estratégica con Gemini
                </h3>
                <p className="text-[11px] text-white/50 mt-0.5">
                  Estructurado según el machote oficial de avalúo inmobiliario de Costa Rica sin asteriscos ni numerales.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCleanRecommendationFormat}
                  title="Eliminar asteriscos, numerales y símbolos de markdown"
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 hover:text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer border border-white/10 shadow-sm"
                >
                  <FileCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Limpiar Formato</span>
                </button>

                <button
                  type="button"
                  onClick={handleGenerateGeminiRecommendation}
                  disabled={isGeneratingRecommendation}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingRecommendation ? 'animate-spin' : ''}`} />
                  <span>{isGeneratingRecommendation ? 'Generando Dictamen...' : 'Regenerar con IA'}</span>
                </button>
              </div>
            </div>

            <textarea
              rows={12}
              value={recommendationText}
              onChange={(e) => setRecommendationText(e.target.value)}
              className="w-full bg-[#050505] border border-white/10 rounded-xl p-4 text-xs text-white/90 leading-relaxed font-sans outline-none focus:border-[#D4AF37] resize-y"
            />

            {/* Barra de Descarga e Impresión Final Mejorada y Anclada */}
            <div className="pt-4 border-t border-white/10 mt-6 bg-[#0A0A0A] rounded-2xl p-4 sm:p-5 border border-white/10 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-white/60">
                  Firma Oficial: <strong className="text-white">{activeAgent.name}</strong> ({activeAgent.role}) • {settings?.agencyName}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('comparables');
                    window.scrollTo({ top: 120, behavior: 'smooth' });
                  }}
                  className="text-xs text-[#D4AF37] hover:underline flex items-center gap-1.5 cursor-pointer self-start sm:self-auto font-medium"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Modificar Muestra de Testigos Comparables</span>
                </button>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-black text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:brightness-105 transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir / Guardar en PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportHtml}
                  className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer border border-white/15 shadow transition"
                >
                  <Download className="w-4 h-4 text-cyan-400" />
                  <span>Descargar Dossier HTML</span>
                </button>

                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="px-4 py-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow transition"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Compartir Resumen WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* MODAL DE RESULTADOS DE BÚSQUEDA AUTOMÁTICA CON GEMINI */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      {showAiSearchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0F0F0F] border border-white/15 rounded-2xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl max-h-[min(90vh,calc(100dvh-2.5rem))] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <div>
                <h3 className="font-serif-luxury text-lg text-white font-medium flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                  Resultados de Mercado con IA • Encuentra24, Marketplace & MLS
                </h3>
                <p className="text-xs text-white/50 mt-0.5">
                  Búsqueda para {isLandOnlyMode ? 'LOTES / TERRENOS' : 'CASAS HABITACIONALES'} en {searchScopeType === 'provincia' ? `Provincia de ${searchScopeProvincia}` : `Radio de ${searchRadiusKm} km`}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAiSearchModal(false)}
                className="text-white/40 hover:text-white transition cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            {/* Controles de Filtro */}
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs py-2 shrink-0 border-b border-white/5">
              <span className="text-white/70">{searchFeedbackMsg}</span>
              <label className="flex items-center gap-2 text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterPriceOnly10Pct}
                  onChange={(e) => setFilterPriceOnly10Pct(e.target.checked)}
                  className="rounded border-white/20 text-[#D4AF37] focus:ring-[#D4AF37]"
                />
                <span>Mostrar solo dentro de ±10%</span>
              </label>
            </div>

            {/* Lista de Resultados con min-h-0 para scroll perfecto */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-0 py-2">
              {isSearchingAi ? (
                <div className="py-16 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 text-[#D4AF37] animate-spin mx-auto" />
                  <p className="text-xs text-white/70">Consultando portales y homologando testigos con Gemini...</p>
                </div>
              ) : displayedAiResults.length === 0 ? (
                <div className="py-12 text-center text-white/40 text-xs">
                  No se encontraron resultados con los filtros actuales.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {displayedAiResults.map((comp) => {
                    const isSelected = selectedAiCompIds.includes(comp.id);
                    return (
                      <div
                        key={comp.id}
                        onClick={() => handleToggleAiCompSelection(comp.id)}
                        className={`p-3.5 rounded-xl border transition cursor-pointer flex gap-3 ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                            : 'border-white/10 bg-black/40 hover:border-white/20'
                        }`}
                      >
                        <img
                          src={comp.imageUrl || 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=150&q=80'}
                          alt={comp.title}
                          className="w-20 h-20 rounded-lg object-cover border border-white/10 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-[9px] uppercase tracking-wider font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-1.5 py-0.5 rounded">
                              {comp.source}
                            </span>
                            <span className="text-[9px] bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded-full font-semibold">
                              {comp.similarityPct || 92}% Similitud
                            </span>
                          </div>
                          <h4 className="text-xs font-semibold text-white truncate">{comp.title}</h4>
                          <p className="text-[10px] text-white/50 flex items-center gap-1 mt-0.5 truncate">
                            <MapPin className="w-2.5 h-2.5 text-[#D4AF37]" />
                            {comp.location} {comp.distanceKm ? `(${comp.distanceKm} km)` : ''}
                          </p>
                          <div className="flex items-center justify-between mt-2 pt-1 border-t border-white/5 text-xs">
                            <span className="font-mono font-bold text-white">${comp.priceUsd.toLocaleString()}</span>
                            <span className="text-[10px] text-white/50">
                              {comp.lotM2 ? `${comp.lotM2}m²` : ''} {comp.pricePerM2LotUsd ? `($${comp.pricePerM2LotUsd.toFixed(0)}/m²)` : ''}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Modal con anclaje firme y soporte para parte baja de ventana */}
            <div className="flex items-center justify-between border-t border-white/10 pt-3 shrink-0 bg-[#0F0F0F] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
              <div className="text-xs text-white/60">
                Seleccionadas: <strong>{selectedAiCompIds.length}</strong> de {displayedAiResults.length} opciones
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAiSearchModal(false)}
                  className="px-4 py-2 rounded-xl text-white/60 hover:text-white text-xs cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={handleAnnexSelectedToReport}
                  disabled={selectedAiCompIds.length === 0}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold cursor-pointer shadow disabled:opacity-50"
                >
                  Anexar al Estudio ({selectedAiCompIds.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* MODAL PARA AGREGAR COMPARABLE MANUAL */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      {showAddComparableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0F0F0F] border border-white/15 rounded-2xl max-w-lg w-full max-h-[min(90vh,calc(100dvh-2.5rem))] flex flex-col shadow-2xl overflow-hidden">
            {/* Header Modal Anclado */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between shrink-0 bg-[#0A0A0A]">
              <h3 className="font-serif-luxury text-base sm:text-lg text-white font-medium flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#D4AF37]" />
                Agregar Testigo Comparable al Estudio
              </h3>
              <button
                type="button"
                onClick={() => setShowAddComparableModal(false)}
                className="text-white/40 hover:text-white transition cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            {/* Formulario con scroll independiente y min-h-0 */}
            <form id="form-add-manual-comp" onSubmit={handleAddComparable} className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Fuente / Portal</label>
                  <select
                    value={newCompSource}
                    onChange={(e: any) => setNewCompSource(e.target.value)}
                    className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  >
                    <option value="Encuentra24">Encuentra24</option>
                    <option value="Facebook Marketplace">Facebook Marketplace</option>
                    <option value="MLS Costa Rica">MLS Costa Rica</option>
                    <option value="Catálogo Interno">Catálogo Interno</option>
                    <option value="Otro">Otro Portal</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Precio Publicado (USD) *</label>
                  <input
                    type="number"
                    required
                    value={newCompPrice}
                    onChange={(e) => setNewCompPrice(e.target.value)}
                    placeholder="345000"
                    className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Título del Anuncio *</label>
                <input
                  type="text"
                  required
                  value={newCompTitle}
                  onChange={(e) => setNewCompTitle(e.target.value)}
                  placeholder="Ej: Casa contemporánea en Pozos de Santa Ana"
                  className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Enlace Directo (URL)</label>
                <input
                  type="url"
                  value={newCompUrl}
                  onChange={(e) => setNewCompUrl(e.target.value)}
                  placeholder="https://www.encuentra24.com/..."
                  className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Área Terreno (m²)</label>
                  <input
                    type="number"
                    value={newCompLotM2}
                    onChange={(e) => setNewCompLotM2(e.target.value)}
                    placeholder="—"
                    className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Área Construcción (m²)</label>
                  <input
                    type="number"
                    value={newCompConstM2}
                    onChange={(e) => setNewCompConstM2(e.target.value)}
                    placeholder={isLandOnlyMode ? '0' : '280'}
                    className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Ubicación / Sector</label>
                  <input
                    type="text"
                    value={newCompLocation}
                    onChange={(e) => setNewCompLocation(e.target.value)}
                    placeholder="Pozos, Santa Ana"
                    className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-white/50 block mb-1">Distancia estimada (km)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={newCompDistance}
                    onChange={(e) => setNewCompDistance(e.target.value)}
                    placeholder="1.5"
                    className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs font-mono text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">URL Foto Real del Inmueble</label>
                <input
                  type="url"
                  value={newCompImageUrl}
                  onChange={(e) => setNewCompImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Notas Técnicas de Comparación</label>
                <input
                  type="text"
                  value={newCompNotes}
                  onChange={(e) => setNewCompNotes(e.target.value)}
                  placeholder="Topografía, servicios y acabados semejantes..."
                  className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>
            </form>

            {/* Barra de Acciones Anclada en la parte baja de la ventana */}
            <div className="p-3.5 sm:p-4 border-t border-white/10 bg-[#0A0A0A] flex items-center justify-end gap-2 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))]">
              <button
                type="button"
                onClick={() => setShowAddComparableModal(false)}
                className="px-4 py-2 rounded-xl text-white/60 hover:text-white text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="form-add-manual-comp"
                className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold cursor-pointer shadow"
              >
                Guardar Testigo
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL: FICHA TÉCNICA Y EVIDENCIA DEL TESTIGO HOMOLOGADO */}
      {selectedWitnessForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0A0A0A] rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-white/10 shadow-[0_25px_70px_rgba(0,0,0,0.9)] text-[#E0E0E0]">
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#050505] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#D4AF37] tracking-wider block">
                    Evidencia Pericial Homologada
                  </span>
                  <h3 className="font-serif-luxury text-base sm:text-lg font-light text-white leading-tight">
                    Ficha Técnica del Testigo de Mercado
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWitnessForDetail(null)}
                className="w-8 h-8 rounded-full bg-white/5 border border-white/10 text-white/60 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
              {/* Foto Real Uncropped */}
              <div className="relative rounded-xl overflow-hidden border border-white/10 bg-black/60 flex items-center justify-center min-h-[180px] max-h-[280px] p-2">
                <img
                  src={selectedWitnessForDetail.imageUrl || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80'}
                  alt={selectedWitnessForDetail.title}
                  className="max-w-full max-h-[260px] w-auto h-auto object-contain rounded-lg"
                />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-black/80 text-[#D4AF37] border border-[#D4AF37]/30 font-bold text-[10px] backdrop-blur-sm">
                    {selectedWitnessForDetail.source}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30 font-bold text-[10px] backdrop-blur-sm">
                    {selectedWitnessForDetail.similarityPct}% Coincidencia
                  </span>
                </div>
              </div>

              {/* Title & Location */}
              <div>
                <h4 className="font-serif-luxury text-base font-bold text-white">
                  {selectedWitnessForDetail.title}
                </h4>
                <p className="text-white/60 flex items-center gap-1 mt-1 text-xs">
                  <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>{selectedWitnessForDetail.location}</span>
                  <span className="text-[#D4AF37] font-mono ml-1">
                    ({selectedWitnessForDetail.distanceKm ? `${selectedWitnessForDetail.distanceKm} km del sujeto` : 'Inmediato'})
                  </span>
                </p>
              </div>

              {/* Grid de Atributos Físicos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10 text-[11px]">
                <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-white/40 block text-[10px]">Área de Terreno</span>
                  <span className="font-mono font-bold text-white text-xs">
                    {selectedWitnessForDetail.lotM2 ? `${selectedWitnessForDetail.lotM2.toLocaleString()} m²` : 'N/D'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-white/40 block text-[10px]">Construcción</span>
                  <span className="font-mono font-bold text-white text-xs">
                    {selectedWitnessForDetail.constructionM2 ? `${selectedWitnessForDetail.constructionM2.toLocaleString()} m²` : '0 m² (Lote)'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-white/40 block text-[10px]">Dormitorios / Baños</span>
                  <span className="font-mono font-bold text-white text-xs">
                    {selectedWitnessForDetail.bedrooms || '-'} habs • {selectedWitnessForDetail.bathrooms || '-'} baños
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-white/40 block text-[10px]">$/m² Terreno</span>
                  <span className="font-mono font-bold text-[#D4AF37] text-xs">
                    {selectedWitnessForDetail.pricePerM2LotUsd ? `${selectedWitnessForDetail.pricePerM2LotUsd.toFixed(1)}/m²` : 'N/D'}
                  </span>
                </div>
              </div>

              {/* Homologación Econométrica */}
              <div className="p-3.5 rounded-xl bg-[#D4AF37]/5 border border-[#D4AF37]/20 space-y-2">
                <span className="font-bold text-[#D4AF37] block text-xs">
                  Homologación Pericial de Valor:
                </span>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div>
                    <span className="text-white/50 block text-[10px]">Precio de Lista</span>
                    <span className="font-mono font-bold text-white">
                      ${selectedWitnessForDetail.priceUsd.toLocaleString()} USD
                    </span>
                  </div>
                  <div>
                    <span className="text-white/50 block text-[10px]">Factor Negociación</span>
                    <span className="font-mono font-bold text-amber-300">
                      -5% (0.95)
                    </span>
                  </div>
                  <div>
                    <span className="text-white/50 block text-[10px]">Valor Ajustado</span>
                    <span className="font-mono font-bold text-[#00FF88]">
                      ${(selectedWitnessForDetail.adjustedPriceUsd || Math.round(selectedWitnessForDetail.priceUsd * 0.95)).toLocaleString()} USD
                    </span>
                  </div>
                </div>
                {selectedWitnessForDetail.notes && (
                  <p className="text-[11px] text-white/70 pt-2 border-t border-[#D4AF37]/15">
                    <strong>Dictamen de campo:</strong> {selectedWitnessForDetail.notes}
                  </p>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-3.5 sm:p-4 border-t border-white/10 bg-[#050505] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-white/50 hidden sm:inline font-mono">
                Referencia pericial certificada para CMA
              </span>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <a
                  href={buildVerifiedMarketSearchUrl(selectedWitnessForDetail)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs flex items-center justify-center gap-1.5 transition shadow cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Verificar en Vivo en {selectedWitnessForDetail.source}</span>
                </a>

                <button
                  type="button"
                  onClick={() => setSelectedWitnessForDetail(null)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: IMPORTAR INMUEBLES REALES DE LA CARTERA COMO TESTIGOS */}
      {showImportCatalogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0A0A0A] rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-white/10 shadow-[0_25px_70px_rgba(0,0,0,0.9)] text-[#E0E0E0]">
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#050505] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
                    Cartera Inmobiliaria Certificada
                  </span>
                  <h3 className="font-serif-luxury text-base sm:text-lg font-light text-white leading-tight">
                    Importar Inmuebles Reales como Testigos ({properties.length} en Cartera)
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImportCatalogModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 border border-white/10 text-white/60 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Input */}
            <div className="p-3 bg-[#080808] border-b border-white/10">
              <div className="relative">
                <Search className="w-4 h-4 text-white/40 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={catalogSearchTerm}
                  onChange={(e) => setCatalogSearchTerm(e.target.value)}
                  placeholder="Buscar por código (BBR-...), cantón, tipo o título..."
                  className="w-full bg-[#121212] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-white/30 outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* List of Properties */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {properties
                .filter((p) => {
                  if (!catalogSearchTerm.trim()) return true;
                  const term = catalogSearchTerm.toLowerCase();
                  return (
                    p.ref?.toLowerCase().includes(term) ||
                    p.title?.toLowerCase().includes(term) ||
                    p.location?.toLowerCase().includes(term) ||
                    p.canton?.toLowerCase().includes(term) ||
                    p.category?.toLowerCase().includes(term)
                  );
                })
                .slice(0, 30)
                .map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-white/[0.02] border border-white/10 hover:border-emerald-500/40 transition flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={p.imageUrl || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=100&q=80'}
                        alt={p.title}
                        className="w-14 h-14 rounded-lg object-cover shrink-0 border border-white/10"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">
                            {p.ref}
                          </span>
                          <span className="font-semibold text-white text-xs truncate">
                            {p.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/50 truncate mt-0.5">
                          📍 {p.location}
                        </div>
                        <div className="text-[10px] text-white/40 flex items-center gap-2 mt-0.5">
                          <span>${(p.priceUsd || 0).toLocaleString()} USD</span>
                          <span>•</span>
                          <span>{p.constructionM2 || 0} m² const.</span>
                          <span>•</span>
                          <span>{p.lotM2 || p.constructionM2 || 0} m² lote</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleImportFromCatalog(p)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-black font-bold text-xs shrink-0 cursor-pointer transition shadow"
                    >
                      + Usar como Testigo
                    </button>
                  </div>
                ))}
            </div>

            {/* Footer */}
            <div className="p-3 border-t border-white/10 bg-[#050505] flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowImportCatalogModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs cursor-pointer hover:bg-white/15"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
