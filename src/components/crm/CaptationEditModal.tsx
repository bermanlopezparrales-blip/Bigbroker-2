import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Building2,
  Image as ImageIcon,
  UserCheck,
  Plus,
  Trash2,
  DollarSign,
  Shield,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Handshake,
  Users,
  RefreshCw,
  Calculator,
  Check,
  MapPin,
  Video,
  Youtube,
  Play,
  Smartphone,
  FolderOpen,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Lock,
  Globe,
  Link2,
  FileText,
  ExternalLink,
  Download,
  File,
  Upload,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { Property, PropertyCategory, PropertyOperation, PropertyCommercialModality, PropertyFinancingConditions, PropertyListingStatus, SharedBrokerPartner, LegalDocument } from '../../types';
import {
  calculateCostaRicaCashFormalization,
  resolvePropertyCommercialModality,
  doesPropertyAcceptFinancing,
} from '../../utils/costaRicaClosingCosts';
import { CrmBankFinancingConfigSection } from './CrmBankFinancingConfigSection';
import {
  findBankRateByCode,
  normalizeBankCode,
  normalizeFinancingConditions,
} from '../../utils/bankFinancingUtils';
import { uploadPropertyDocumentFile, getPropertyLegalDocuments } from '../../services/propertyDocumentsService';
import { MultiSourceFileUploader } from '../common/MultiSourceFileUploader';
import { compressImageFile } from '../../utils/imageCompressor';
import { convertAnyBase64InProperty } from '../../services/imageUploadService';
import {
  extractYouTubeId,
  getYouTubeEmbedUrl,
  isYouTubeUrl,
  detectVideoType,
  uploadVideoFile,
} from '../../services/propertyMediaService';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { DEFAULT_AGENTS, getActiveAdvisor } from '../../services/agencySettingsService';
import { useAuth } from '../../context/AuthContext';
import { isTitularUser } from '../../utils/crmPermissions';
import { resolvePropertyAdvisor } from '../../utils/propertyAdvisor';
import { LocationPinPicker, LocationCoordinates } from '../common/LocationPinPicker';
import { CostaRicaGeoSelector } from '../common/CostaRicaGeoSelector';
import { sanitizePropertyGeography } from '../../data/costaRicaGeography';
import { SharedBrokerageManager } from './SharedBrokerageManager';
import { DirectoryContactPickerModal } from './DirectoryContactPickerModal';
import { syncPropertyWithDirectoryBrokers } from '../../services/crmFollowUpService';
import { ClientRecord, CommercialListingScheme } from '../../types';
import { getPropertyCommercialScheme } from '../../utils/propertyCommercialScheme';
import { useExchangeRate } from '../../services/currency';
import {
  translatePropertyTitleToEnglish,
  translatePropertyDescriptionToEnglish,
} from '../../utils/propertyLocalization';

interface CaptationEditModalProps {
  property: Property;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedProperty: Property) => void;
  onDelete?: (property: Property) => void;
  initialTab?: 'info' | 'images' | 'location' | 'owner' | 'documents';
  clients?: ClientRecord[];
}

const MAX_PROPERTY_IMAGES = 20;

const SUGGESTED_PHOTOS = [
  {
    label: 'Fachada Moderna Tropical',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCVuPpR4VCsKolZQ0hrbwXfH-P8aHv1YpADxbzKhLD46sF-Ahu3Xs_vltU8bIuEdEDzm0R5B0rZnR25h_n2RQQinZ6KupXYaw7LX0WmVhNlU-fyhLyuow-rTpthv4MkR0GRLWKoReqzdhMHSopO0k-eARZ9dUIgh4bOeAgb3q9AiTb7i5VyyeZyLQ2wFyuvCAeGkBD9lFEl9nnlexJwHQ3FPIjL5DwKrktbN5kNHoHNfge7HEfzWO93',
  },
  {
    label: 'Área Social & Doble Altura',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBylfqjAMGK-uVggjfyLZPUPOm2zA_lsfWzXNs7PPuWMU0mm_6TlA89Xboepvy_RWxHvDoACvQWsHx5-xjAFETGpB3QUcz7nttZeK6LRQNYP9kZIqGokTQQSiFC5elanUvImn-HLJPIvD4KMGJ-i3QiIATVAz-7SPLxhbRUNuZj9XKPNq7stxi-76usopsy81qrPHvKLeqD8JAkgIM1LsMzRDJB8eBq8GZloOUM3rF7EwkFElGXpsA0',
  },
  {
    label: 'Cocina de Diseñador & Cuarzo',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBcukEQ462-JNUersN8Xc2JMKrFS8sAmrfHba4HXY4auy2lTQJaCHKSrzk1YNeZhP3YMwlRtlZ86JyadIlsIIHjDLp_rRIqlYs83W1B9NHNM0TEwJ7SCvfNq99ZO8NdItbPHvb-avDj28AwSLg6fgnTo23rIFQgF6iwv1npPakb2a5FpRlYFjheIJt3apRXA8iiX4l83MFvT3uXhV7mPoZMZvhB5ZXf_5avznRtEjQBQ8Ot77L_cHcv',
  },
  {
    label: 'Terraza & Deck con Jardín',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCJUpJF73rpGF1itFsF5Zd2Ne6ThQgH2qM8bdvb9rOOLH5W__zWFVDdfngDIPxfbANVcvJAUIqGozDzxqkxrplow04hfxr0t2O17mZLLocmxw84ZjAcPky39cSk43S_lwt9suIFZVvXVi-3tYimmAwBeM92CCGbNF0k9aduz4MElvyah2sX7Rtgm_bk9lPpcDrm3KjTENjw2wT-buXOzrUEA4nzgvNIvK9A3e-fgD-0BEAuinJryydx',
  },
  {
    label: 'Master Suite con Balcón',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCF5ymOZG9t8L_pRdwpQ2p67RmzOAJbmaosNIpOGZxAUJ7tniNEmjeTU284GAZwe82vw5ReGJMntBiP5GpzSYC6_FQClw-5OrHQyYWyAcsLrdpQkhqlreyHMiOoykDi7ZuL_sFCt-IrUHnG9h5q34HMUbW9LGCmrXG7dm1_C10uBQRYyZXFq12FdWv6AcFL876Bn6kgNUsKkmeqCglT16bcqPbr8ANulQVkzsfDgYzgJgk3PRHqfvhA',
  },
  {
    label: 'Piscina & Solarium Tropical',
    url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDFoJq9r-T31J2P4K39W49u71w0d7v1p9A1DxbzKhLD46sF-Ahu3Xs_vltU8bIuEdEDzm0R5B0rZnR25h_n2RQQinZ6KupXYaw7LX0WmVhNlU-fyhLyuow-rTpthv4MkR0GRLWKoReqzdhMHSopO0k-eARZ9dUIgh4bOeAgb3q9AiTb7i5VyyeZyLQ2wFyuvCAeGkBD9lFEl9nnlexJwHQ3FPIjL5DwKrktbN5kNHoHNfge7HEfzWO93',
  },
];

export const CaptationEditModal: React.FC<CaptationEditModalProps> = ({
  property,
  isOpen,
  onClose,
  onSave,
  onDelete,
  initialTab = 'info',
  clients,
}) => {
  const { settings } = useAgencySettings();
  const { user } = useAuth();
  const isTitular = isTitularUser(user, settings);
  const agencyBrandName = settings?.agencyName || 'Terravia Bienes Raíces';
  const availableAgents =
    settings?.agents && settings.agents.length > 0
      ? settings.agents.filter((a) => a.active !== false)
      : DEFAULT_AGENTS;

  const initialAdvisor = resolvePropertyAdvisor(property, settings);
  const [selectedAdvisorId, setSelectedAdvisorId] = useState<string>(() => {
    const rawId = property.asesorId || property.advisorId;
    const found = availableAgents.find((a) => a.id === rawId);
    if (found) return found.id;
    return initialAdvisor.id;
  });

  useEffect(() => {
    if (isOpen) {
      const resolved = resolvePropertyAdvisor(property, settings);
      const rawId = property.asesorId || property.advisorId;
      const found = availableAgents.find((a) => a.id === rawId);
      setSelectedAdvisorId(found ? found.id : resolved.id);
    }
  }, [isOpen, property, settings]);

  const [activeTab, setActiveTab] = useState<'info' | 'images' | 'location' | 'owner' | 'documents'>(initialTab || 'info');

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Form states - Legal Documents
  const [legalDocuments, setLegalDocuments] = useState<LegalDocument[]>(
    Array.isArray(property.legalDocuments) && property.legalDocuments.length > 0
      ? property.legalDocuments
      : getPropertyLegalDocuments(property)
  );
  const [isUploadingDoc, setIsUploadingDoc] = useState<boolean>(false);
  const [docUploadError, setDocUploadError] = useState<string | null>(null);
  const [docTypeToUpload, setDocTypeToUpload] = useState<string>('PLANO_CATASTRADO');
  const [docNameToUpload, setDocNameToUpload] = useState<string>('Plano Catastrado visado oficial');
  const [docFileToUpload, setDocFileToUpload] = useState<File | null>(null);
  const [docFilesToUpload, setDocFilesToUpload] = useState<File[]>([]);
  const [docStatusToUpload, setDocStatusToUpload] = useState<'VERIFICADO' | 'EN_REVISION' | 'PENDIENTE'>('VERIFICADO');

  // Form states - Info
  const [title, setTitle] = useState(property.title);
  const [ref, setRef] = useState(property.ref);
  const [operation, setOperation] = useState<PropertyOperation>(property.operation);
  const [modalidadComercial, setModalidadComercial] = useState<PropertyCommercialModality>(() =>
    resolvePropertyCommercialModality(property)
  );
  const [aceptaFinanciamiento, setAceptaFinanciamiento] = useState<boolean>(() =>
    doesPropertyAcceptFinancing(property)
  );
  const [status, setStatus] = useState<PropertyListingStatus>((property.status as PropertyListingStatus) || 'ACTIVE');
  const [category, setCategory] = useState<PropertyCategory>(property.category);
  const [location, setLocation] = useState(property.location);
  const [zone, setZone] = useState(property.zone);
  const initialGeo = sanitizePropertyGeography(property?.provincia, property?.canton, property?.distrito);
  const [provincia, setProvincia] = useState(initialGeo.provincia);
  const [canton, setCanton] = useState(initialGeo.canton);
  const [distrito, setDistrito] = useState(initialGeo.distrito);
  const [bancoFinanciamiento, setBancoFinanciamiento] = useState(() =>
    normalizeBankCode(property.bancoFinanciamiento || 'TODOS')
  );
  const [condicionesFinanciamiento, setCondicionesFinanciamiento] = useState<PropertyFinancingConditions>(() =>
    normalizeFinancingConditions(property.condicionesFinanciamiento, property.bancoFinanciamiento || 'TODOS')
  );

  // Control de Visibilidad Pública Web vs Inventario Privado de Terceros (Solo CRM)
  const [publicarEnWebPublica, setPublicarEnWebPublica] = useState<boolean>(
    property.publicarEnWebPublica !== false && property.visibilidadCatalogo !== 'PRIVADO_CRM'
  );
  const [enlaceFuenteOriginal, setEnlaceFuenteOriginal] = useState<string>(property.enlaceFuenteOriginal || '');
  const [fuenteImportacion, setFuenteImportacion] = useState<string>(property.fuenteImportacion || 'MANUAL');
  const [restriccionPublicacionNotas, setRestriccionPublicacionNotas] = useState<string>(
    property.restriccionPublicacionNotas || ''
  );
  const [isExtractingUrl, setIsExtractingUrl] = useState<boolean>(false);
  const [extractStatusMsg, setExtractStatusMsg] = useState<string>('');

  const handleExtractFromUrlEdit = async () => {
    if (!enlaceFuenteOriginal.trim()) return;
    setIsExtractingUrl(true);
    setExtractStatusMsg('');
    try {
      const response = await fetch('/api/properties/extract-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: enlaceFuenteOriginal.trim(),
          downloadImages: true,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'No se pudo extraer del enlace.');
      }
      const ext = data.extracted || {};
      if (ext.title) setTitle(ext.title);
      if (ext.description) setDescription(ext.description);
      if (ext.operation) {
        setOperation(ext.operation);
        if (ext.operation === 'ALQUILER') {
          setModalidadComercial('ALQUILER');
          setAceptaFinanciamiento(false);
        } else if (ext.operation === 'VENTA / ALQUILER') {
          setModalidadComercial('ALQUILER_OPCION_COMPRA');
        } else {
          setModalidadComercial('COMPRA_FINANCIAMIENTO');
          setAceptaFinanciamiento(true);
        }
      }
      if (ext.category) setCategory(ext.category as PropertyCategory);
      if (ext.currency === 'CRC' || ext.currency === 'USD') setCurrency(ext.currency);
      if (ext.price) setPriceInput(String(ext.price));
      if (ext.bedrooms) setBedrooms(String(ext.bedrooms));
      if (ext.bathrooms) setBathrooms(String(ext.bathrooms));
      if (ext.parking) setParking(String(ext.parking));
      if (ext.constructionM2) setConstructionM2(String(ext.constructionM2));
      if (ext.lotM2) setLotM2(String(ext.lotM2));
      if (ext.cuotaCondominalUsd) setCuotaCondominalUsd(String(ext.cuotaCondominalUsd));
      if (ext.provincia || ext.canton || ext.distrito) {
        const sanitized = sanitizePropertyGeography(ext.provincia, ext.canton, ext.distrito);
        setProvincia(sanitized.provincia);
        setCanton(sanitized.canton);
        setDistrito(sanitized.distrito);
      }
      if (ext.zone) setZone(ext.zone);
      if (ext.location) setLocation(ext.location);
      if (Array.isArray(ext.images) && ext.images.length > 0) {
        setGalleryImages((prev) => Array.from(new Set([...ext.images, ...prev])).slice(0, MAX_PROPERTY_IMAGES));
        setImageUrl(ext.images[0]);
      }
      setFuenteImportacion(data.sourcePlatform || 'WEB_CORREDOR');
      setExtractStatusMsg(`✅ Información y ${ext.images?.length || 0} fotos extraídas correctamente.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error extrayendo datos del enlace.');
    } finally {
      setIsExtractingUrl(false);
    }
  };

  // Coordenadas geográficas y PIN de Google Maps / GPS
  const [locationCoords, setLocationCoords] = useState<LocationCoordinates>({
    lat: property.lat || property.mapCoordinates?.lat || property.locationPin?.lat || 9.9326,
    lng: property.lng || property.mapCoordinates?.lng || property.locationPin?.lng || -84.1826,
    zoom: property.mapCoordinates?.zoom || property.locationPin?.zoom || 15,
    address: property.locationPin?.address || property.location || 'Costa Rica',
    googleMapsUrl: property.locationPin?.googleMapsUrl || `https://www.google.com/maps?q=${property.lat || 9.9326},${property.lng || -84.1826}`,
    wazeUrl: property.locationPin?.wazeUrl || `https://waze.com/ul?ll=${property.lat || 9.9326},${property.lng || -84.1826}&navigate=yes`,
  });

  // Currency & Prices - Sincronizado con tasa diaria BAC San José
  const { rate: liveBacRate } = useExchangeRate();
  const initialCurrency = property.currencyPrimary || (property.originalCurrency || 'USD');
  const [currency, setCurrency] = useState<'USD' | 'CRC'>(initialCurrency);
  const exchangeRate = liveBacRate || 455;

  const getInitialPriceStr = (prop: Property, curr: 'USD' | 'CRC') => {
    if (curr === 'CRC') {
      return String(prop.priceCrc || prop.originalPrice || Math.round((prop.priceUsd || 0) * (liveBacRate || 455)));
    }
    return String(prop.priceUsd || prop.originalPrice || 0);
  };

  const [priceInput, setPriceInput] = useState<string>(getInitialPriceStr(property, initialCurrency));
  const [rentPriceInput, setRentPriceInput] = useState<string>(
    property.rentPriceUsd ? String(property.rentPriceUsd) : ''
  );
  const [publicarAmbasMonedas, setPublicarAmbasMonedas] = useState<boolean>(
    property.publicarAmbasMonedas !== false
  );

  // Specifications - String states so user can backspace and erase completely!
  const [bedrooms, setBedrooms] = useState<string>(String(property.bedrooms ?? '3'));
  const [bathrooms, setBathrooms] = useState<string>(String(property.bathrooms ?? '2'));
  const [propertyTypeStyle, setPropertyTypeStyle] = useState<'CONDOMINIO' | 'FUERA_DE_CONDOMINIO' | 'TORRE' | 'LOTE_PURO' | 'LOTE_CON_ESTRUCTURAS'>(
    (property.propertyTypeStyle as any) ||
    (property.category?.toLowerCase().includes('condominio') ? 'CONDOMINIO' :
     property.category?.toLowerCase().includes('lote') ? (property.hasStructureOnLot ? 'LOTE_CON_ESTRUCTURAS' : 'LOTE_PURO') :
     property.category?.toLowerCase().includes('apartamento') ? 'TORRE' : 'CONDOMINIO')
  );
  const [parking, setParking] = useState<string>(property.parking ? String(property.parking) : '2');
  const [cuotaCondominalUsd, setCuotaCondominalUsd] = useState<string>(
    property.cuotaCondominalUsd ? String(property.cuotaCondominalUsd) : ''
  );
  const [constructionM2, setConstructionM2] = useState<string>(
    property.constructionM2 ? String(property.constructionM2) : ''
  );
  const [lotM2, setLotM2] = useState<string>(
    property.lotM2 ? String(property.lotM2) : ''
  );

  const [description, setDescription] = useState(property.description);
  const [specialBadge, setSpecialBadge] = useState(property.specialBadge || '');
  const [techCertified, setCfiaCertified] = useState(property.techCertified);
  const [featured, setFeatured] = useState(property.featured);

  // Form states - Images
  const [imageUrl, setImageUrl] = useState(property.imageUrl);
  const [galleryImages, setGalleryImages] = useState<string[]>(() => {
    const clean = Array.isArray(property.galleryImages)
      ? property.galleryImages.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      : [];
    return clean.length > 0 ? [...clean] : (property.imageUrl ? [property.imageUrl] : []);
  });
  const [newGalleryUrl, setNewGalleryUrl] = useState('');

  // Form states - Video
  const [videoUrl, setVideoUrl] = useState<string>(property.videoUrl || '');
  const [videoType, setVideoType] = useState<'youtube' | 'local_upload' | 'file'>(
    property.videoType || (property.videoUrl && isYouTubeUrl(property.videoUrl) ? 'youtube' : 'local_upload')
  );
  const [videoTitle, setVideoTitle] = useState<string>(property.videoTitle || 'Video Tour Oficial');
  const [youtubeInput, setYoutubeInput] = useState<string>(
    property.videoUrl && isYouTubeUrl(property.videoUrl) ? property.videoUrl : ''
  );
  const [isVideoUploading, setIsVideoUploading] = useState<boolean>(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number>(0);
  const [videoSourceTab, setVideoSourceTab] = useState<'pc' | 'library' | 'youtube'>(
    property.videoUrl && isYouTubeUrl(property.videoUrl) ? 'youtube' : 'pc'
  );

  // Form states - Owner & Shared Broker (3 Esquemas Comerciales)
  const initialScheme = getPropertyCommercialScheme(property);
  const [tipoCaptacion, setTipoCaptacion] = useState<'DIRECTA' | 'COMPARTIDA_CORREDOR' | 'INTERMEDIACION_TERCEROS' | 'DESARROLLADOR'>(
    initialScheme === 'INTERMEDIACION_TERCEROS'
      ? 'INTERMEDIACION_TERCEROS'
      : initialScheme === 'COLEGAJE_DIRECTO'
      ? 'COMPARTIDA_CORREDOR'
      : initialScheme === 'DESARROLLADOR'
      ? 'DESARROLLADOR'
      : 'DIRECTA'
  );

  const [ownerNombre, setOwnerNombre] = useState(
    property.propietario?.nombre || 'Lic. Propietario Confidencial'
  );
  const [ownerTelefono, setOwnerTelefono] = useState(
    property.propietario?.telefono || '+506 8888-0000'
  );
  const [ownerEmail, setOwnerEmail] = useState(
    property.propietario?.email || 'propietario@inmobiliaria.cr'
  );
  const [ownerCedula, setOwnerCedula] = useState(
    property.propietario?.cedula || '1-0000-0000'
  );
  const [ownerComision, setOwnerComision] = useState<string>(
    String(property.propietario?.comisionPorcentaje ?? 5)
  );
  const [ownerContrato, setOwnerContrato] = useState<'EXCLUSIVA' | 'MLS_COMPARTIDA' | 'ABIERTA'>(
    property.propietario?.tipoContrato || 'EXCLUSIVA'
  );
  const [ownerNotas, setOwnerNotas] = useState(
    property.propietario?.notasConfidenciales || ''
  );

  // Shared Broker Fields (Colegaje Directo / Segundo Asociado)
  const [corredorAsociadoId, setCorredorAsociadoId] = useState<string>(
    property.propietario?.corredorAsociadoId || ''
  );
  const [porcentajeCompartido, setPorcentajeCompartido] = useState<string>(
    String(property.propietario?.porcentajeCompartido ?? property.propietario?.porcentajeColega ?? 50)
  );
  const [nombreCorredorColega, setNombreCorredorColega] = useState<string>(
    property.propietario?.nombreCorredorColega || ''
  );
  const [empresaCorredorColega, setEmpresaCorredorColega] = useState<string>(
    property.propietario?.empresaCorredorColega || ''
  );
  const [telefonoCorredorColega, setTelefonoCorredorColega] = useState<string>(
    property.propietario?.telefonoCorredorColega || ''
  );
  const [emailCorredorColega, setEmailCorredorColega] = useState<string>(
    property.propietario?.emailCorredorColega || ''
  );

  // Tercero Involucrado (Esquema Tripartito)
  const [terceroAsociadoId, setTerceroAsociadoId] = useState<string>(
    property.propietario?.terceroAsociadoId || ''
  );
  const [nombreTercero, setNombreTercero] = useState<string>(
    property.propietario?.nombreTercero || ''
  );
  const [empresaTercero, setEmpresaTercero] = useState<string>(
    property.propietario?.empresaTercero || ''
  );
  const [telefonoTercero, setTelefonoTercero] = useState<string>(
    property.propietario?.telefonoTercero || ''
  );
  const [emailTercero, setEmailTercero] = useState<string>(
    property.propietario?.emailTercero || ''
  );
  const [porcentajeTercero, setPorcentajeTercero] = useState<string>(
    String(property.propietario?.porcentajeTercero ?? 33.34)
  );
  const [porcentajeNuestraAgencia, setPorcentajeNuestraAgencia] = useState<string>(
    String(property.propietario?.porcentajeNuestraAgencia ?? 33.33)
  );

  // Contact Picker Modal (Autocarga desde Directorio de Contactos)
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [pickerTarget, setPickerTarget] = useState<'COLEGA' | 'TERCERO' | 'PROPIETARIO'>('COLEGA');

  const [corredoresCompartidos, setCorredoresCompartidos] = useState<SharedBrokerPartner[]>(
    property.propietario?.corredoresCompartidos || []
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const activeAdvisor = useMemo(() => getActiveAdvisor(user, settings), [user, settings]);
  const lastLoadedPropertyIdRef = useRef<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const handleSafeClose = () => {
    if (isDirty) {
      const confirmClose = window.confirm(
        '¿Desea cerrar la ventana? Hay cambios sin guardar en esta captación que se perderán.'
      );
      if (!confirmClose) return;
    }
    setIsDirty(false);
    onClose();
  };

  // CRITICAL FIX: Ensure state updates whenever a DIFFERENT property is opened for edit
  useEffect(() => {
    if (!property || !property.id) return;
    if (lastLoadedPropertyIdRef.current === property.id && isOpen) {
      return; // Do not overwrite active user edits if property reference updates in background
    }
    lastLoadedPropertyIdRef.current = property.id;
    setIsDirty(false);

    setTitle(property.title || '');
    setRef(property.ref || '');
    setOperation(property.operation || 'VENTA');
    setModalidadComercial(resolvePropertyCommercialModality(property));
    setAceptaFinanciamiento(doesPropertyAcceptFinancing(property));
    setStatus((property.status as PropertyListingStatus) || 'ACTIVE');
    setCategory(property.category || 'Casa');
    setLocation(property.location || '');
    setZone(property.zone || '');
    const sanitizedGeo = sanitizePropertyGeography(property.provincia, property.canton, property.distrito);
    setProvincia(sanitizedGeo.provincia);
    setCanton(sanitizedGeo.canton);
    setDistrito(sanitizedGeo.distrito);
    const nextBank = normalizeBankCode(property.bancoFinanciamiento || 'TODOS');
    setBancoFinanciamiento(nextBank);
    setCondicionesFinanciamiento(
      normalizeFinancingConditions(property.condicionesFinanciamiento, nextBank)
    );

    const curr = property.currencyPrimary || (property.originalCurrency || 'USD');
    setCurrency(curr);
    setPriceInput(getInitialPriceStr(property, curr));
    setRentPriceInput(property.rentPriceUsd ? String(property.rentPriceUsd) : '');
    setPublicarAmbasMonedas(property.publicarAmbasMonedas !== false);

    setBedrooms(String(property.bedrooms ?? '3'));
    setBathrooms(String(property.bathrooms ?? '2'));
    setConstructionM2(property.constructionM2 ? String(property.constructionM2) : '');
    setLotM2(property.lotM2 ? String(property.lotM2) : '');

    setDescription(property.description || '');
    setSpecialBadge(property.specialBadge || '');
    setCfiaCertified(Boolean(property.techCertified));
    setFeatured(Boolean(property.featured));

    setImageUrl(property.imageUrl || '');
    const cleanGal = Array.isArray(property.galleryImages)
      ? property.galleryImages.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      : [];
    setGalleryImages(
      cleanGal.length > 0
        ? [...cleanGal]
        : property.imageUrl ? [property.imageUrl] : []
    );
    setVideoUrl(property.videoUrl || '');
    setVideoType(
      property.videoType || (property.videoUrl && isYouTubeUrl(property.videoUrl) ? 'youtube' : 'local_upload')
    );
    setVideoTitle(property.videoTitle || 'Video Tour Oficial');
    setYoutubeInput(property.videoUrl && isYouTubeUrl(property.videoUrl) ? property.videoUrl : '');
    setIsVideoUploading(false);
    setVideoUploadProgress(0);

    const scheme = getPropertyCommercialScheme(property);
    const initCap = scheme === 'INTERMEDIACION_TERCEROS'
      ? 'INTERMEDIACION_TERCEROS'
      : scheme === 'COLEGAJE_DIRECTO'
      ? 'COMPARTIDA_CORREDOR'
      : scheme === 'DESARROLLADOR'
      ? 'DESARROLLADOR'
      : 'DIRECTA';
    setTipoCaptacion(initCap);
    setOwnerNombre(property.propietario?.nombre || 'Lic. Propietario Confidencial');
    setOwnerTelefono(property.propietario?.telefono || '+506 8888-0000');
    setOwnerEmail(property.propietario?.email || 'propietario@inmobiliaria.cr');
    setOwnerCedula(property.propietario?.cedula || '1-0000-0000');
    setOwnerComision(String(property.propietario?.comisionPorcentaje ?? 5));
    setOwnerContrato(property.propietario?.tipoContrato || 'EXCLUSIVA');
    setOwnerNotas(property.propietario?.notasConfidenciales || '');

    setCorredorAsociadoId(property.propietario?.corredorAsociadoId || '');
    setPorcentajeCompartido(String(property.propietario?.porcentajeCompartido ?? property.propietario?.porcentajeColega ?? 50));
    setNombreCorredorColega(property.propietario?.nombreCorredorColega || '');
    setEmpresaCorredorColega(property.propietario?.empresaCorredorColega || '');
    setTelefonoCorredorColega(property.propietario?.telefonoCorredorColega || '');
    setEmailCorredorColega(property.propietario?.emailCorredorColega || '');

    setTerceroAsociadoId(property.propietario?.terceroAsociadoId || '');
    setNombreTercero(property.propietario?.nombreTercero || '');
    setEmpresaTercero(property.propietario?.empresaTercero || '');
    setTelefonoTercero(property.propietario?.telefonoTercero || '');
    setEmailTercero(property.propietario?.emailTercero || '');
    setPorcentajeTercero(String(property.propietario?.porcentajeTercero ?? 33.34));
    setPorcentajeNuestraAgencia(String(property.propietario?.porcentajeNuestraAgencia ?? 33.33));

    // Corretaje compartido multi-corredor (2 a 6 corredores con % asignable)
    if (Array.isArray(property.propietario?.corredoresCompartidos) && property.propietario.corredoresCompartidos.length >= 2) {
      setCorredoresCompartidos(property.propietario.corredoresCompartidos);
    } else {
      setCorredoresCompartidos([
        {
          id: `broker-1-${property.id || Date.now()}`,
          nombre: `${settings.agencyName || 'Terravia Bienes Raíces'} (Nuestra Agencia)`,
          empresa: settings.agencyName || 'Terravia Bienes Raíces',
          telefono: settings.generalWhatsapp || '50670255586',
          porcentajeComision: 100 - (property.propietario?.porcentajeCompartido ?? 50),
          rol: 'CAPTADOR',
        },
        {
          id: `broker-2-${property.id || Date.now()}`,
          nombre: property.propietario?.nombreCorredorColega || 'Corredor Colega Asociado',
          empresa: property.propietario?.empresaCorredorColega || 'Inmobiliaria Aliada',
          telefono: property.propietario?.telefonoCorredorColega || '+506 8888-0000',
          email: property.propietario?.emailCorredorColega || '',
          porcentajeComision: property.propietario?.porcentajeCompartido ?? 50,
          rol: 'VENDEDOR',
        },
      ]);
    }

    // Reset coordinates
    const propLat = property.lat || property.mapCoordinates?.lat || property.locationPin?.lat || 9.9326;
    const propLng = property.lng || property.mapCoordinates?.lng || property.locationPin?.lng || -84.1826;
    setLocationCoords({
      lat: propLat,
      lng: propLng,
      zoom: property.mapCoordinates?.zoom || property.locationPin?.zoom || 15,
      address: property.locationPin?.address || property.location || 'Costa Rica',
      googleMapsUrl: property.locationPin?.googleMapsUrl || `https://www.google.com/maps?q=${propLat},${propLng}`,
      wazeUrl: property.locationPin?.wazeUrl || `https://waze.com/ul?ll=${propLat},${propLng}&navigate=yes`,
    });
  }, [property?.id, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSafeClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDirty]);

  if (!isOpen) return null;

  // Numerical calculations for prices based on active currency (BAC San José)
  const rawPrice = priceInput === '' ? 0 : Number(priceInput) || 0;
  const priceUsd = currency === 'USD' ? rawPrice : Math.round(rawPrice / (exchangeRate || 455));
  const priceCrc = currency === 'CRC' ? rawPrice : Math.round(rawPrice * (exchangeRate || 455));

  // Commission calculations (100% de 1 mes en Alquiler vs % sobre precio en Venta)
  const isAlquiler = operation === 'ALQUILER';
  const numericRentUsd = Number(rentPriceInput) || 0;
  const baseCommissionUsd = isAlquiler
    ? (numericRentUsd > 0 ? numericRentUsd : priceUsd)
    : priceUsd;

  const comisionTotalPct = isAlquiler
    ? 100
    : (ownerComision === '' ? 5 : Number(ownerComision) || 5);
  const sharedPct = porcentajeCompartido === '' ? 50 : Number(porcentajeCompartido) || 50;

  const totalComisionMontoUsd = isAlquiler
    ? baseCommissionUsd
    : Math.round(priceUsd * (comisionTotalPct / 100));
  const totalComisionMontoCrc = Math.round(totalComisionMontoUsd * (exchangeRate || 455));

  // Tripartite Calculation for INTERMEDIACION_TERCEROS
  const numTerceroPct = Number(porcentajeTercero) || 33.34;
  const numAgencyTriPct = Number(porcentajeNuestraAgencia) || 33.33;
  const numColegaTriPct = Math.max(0, Number((100 - numAgencyTriPct - numTerceroPct).toFixed(2)));

  const triAgencyShareUsd = Math.round(totalComisionMontoUsd * (numAgencyTriPct / 100));
  const triColegaShareUsd = Math.round(totalComisionMontoUsd * (numColegaTriPct / 100));
  const triTerceroShareUsd = Math.round(totalComisionMontoUsd * (numTerceroPct / 100));

  const triAgencyShareCrc = Math.round(triAgencyShareUsd * (exchangeRate || 455));
  const triColegaShareCrc = Math.round(triColegaShareUsd * (exchangeRate || 455));
  const triTerceroShareCrc = Math.round(triTerceroShareUsd * (exchangeRate || 455));

  const agencyShareUsd =
    tipoCaptacion === 'COMPARTIDA_CORREDOR'
      ? Math.round(totalComisionMontoUsd * ((100 - sharedPct) / 100))
      : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
      ? triAgencyShareUsd
      : totalComisionMontoUsd;
  const colegaShareUsd =
    tipoCaptacion === 'COMPARTIDA_CORREDOR'
      ? Math.round(totalComisionMontoUsd * (sharedPct / 100))
      : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
      ? triColegaShareUsd
      : 0;

  const agencyShareCrc =
    tipoCaptacion === 'COMPARTIDA_CORREDOR'
      ? Math.round(totalComisionMontoCrc * ((100 - sharedPct) / 100))
      : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
      ? triAgencyShareCrc
      : totalComisionMontoCrc;
  const colegaShareCrc =
    tipoCaptacion === 'COMPARTIDA_CORREDOR'
      ? Math.round(totalComisionMontoCrc * (sharedPct / 100))
      : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
      ? triColegaShareCrc
      : 0;

  // Toggle currency and convert the current input cleanly
  const handleToggleCurrency = (newCurrency: 'USD' | 'CRC') => {
    if (newCurrency === currency) return;
    if (priceInput !== '') {
      const currentNum = Number(priceInput) || 0;
      if (newCurrency === 'CRC') {
        setPriceInput(String(Math.round(currentNum * exchangeRate)));
      } else {
        setPriceInput(String(Math.round(currentNum / exchangeRate)));
      }
    }
    setCurrency(newCurrency);
  };

  const handleAddGalleryImage = (urlToAdd?: string) => {
    const target = (urlToAdd || newGalleryUrl).trim();
    if (!target) return;

    // Detectar automáticamente si se pegó un enlace de YouTube en la caja de fotos
    if (isYouTubeUrl(target)) {
      setVideoUrl(target);
      setVideoType('youtube');
      setYoutubeInput(target);
      const ytId = extractYouTubeId(target);
      if (ytId) {
        const thumb = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
        if (!imageUrl) setImageUrl(thumb);
        if (!galleryImages.includes(thumb)) {
          setGalleryImages((prev) => [thumb, ...prev]);
        }
      }
      setNewGalleryUrl('');
      return;
    }

    if (galleryImages.length >= MAX_PROPERTY_IMAGES) {
      setErrorMessage('Se ha alcanzado el límite máximo de 20 fotografías por propiedad.');
      return;
    }

    const rawUrls = target
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);

    const urls: string[] = [];
    for (let u of rawUrls) {
      const driveMatch = u.match(/\/d\/([a-zA-Z0-9_-]+)/) || u.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (driveMatch && driveMatch[1]) {
        u = `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
      }
      if (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('data:image/') || u.startsWith('blob:')) {
        urls.push(u);
      }
    }

    if (urls.length === 0 && (target.startsWith('http://') || target.startsWith('https://') || target.startsWith('data:image/') || target.startsWith('blob:'))) {
      urls.push(target);
    }

    let updated = [...galleryImages];
    for (const u of urls) {
      if (updated.length >= MAX_PROPERTY_IMAGES) break;
      if (!updated.includes(u)) {
        updated.push(u);
      }
    }
    setGalleryImages(updated);
    setNewGalleryUrl('');
  };

  const handleMultiFilesSelected = (newFiles: { name: string; dataUrl: string }[]) => {
    if (!newFiles || newFiles.length === 0) return;
    const urls = newFiles.map((f) => f.dataUrl).filter(Boolean);
    setGalleryImages((prev) => {
      const combined = [...prev];
      for (const u of urls) {
        if (combined.length < MAX_PROPERTY_IMAGES && !combined.includes(u)) {
          combined.push(u);
        }
      }
      if (!imageUrl && combined.length > 0) {
        setImageUrl(combined[0]);
      }
      return combined;
    });
  };

  const handleMoveImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= galleryImages.length) return;
    const updated = [...galleryImages];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);
    setGalleryImages(updated);
  };

  const handleRemoveGalleryImage = (indexToRemove: number) => {
    setGalleryImages((prev) => {
      const filtered = prev.filter((_, idx) => idx !== indexToRemove);
      if (imageUrl === prev[indexToRemove]) {
        setImageUrl(filtered[0] || '');
      }
      return filtered;
    });
  };

  const handleClearAllGalleryImages = () => {
    if (galleryImages.length === 0) return;
    if (window.confirm('¿Desea eliminar todas las fotos de la galería?')) {
      setGalleryImages([]);
      setImageUrl('');
    }
  };

  const handleVideoFileSelected = async (file: File) => {
    try {
      setIsVideoUploading(true);
      setVideoUploadProgress(0);
      setErrorMessage(null);
      const res = await uploadVideoFile(file, (pct) => {
        setVideoUploadProgress(pct);
      });
      setVideoUrl(res.url);
      setVideoType('local_upload');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error al subir video');
    } finally {
      setIsVideoUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setErrorMessage(null);

    try {
      let finalVideoUrl = videoUrl.trim();
      if (!finalVideoUrl && isYouTubeUrl(youtubeInput.trim())) {
        finalVideoUrl = youtubeInput.trim();
      }
      if (!finalVideoUrl && isYouTubeUrl(imageUrl.trim())) {
        finalVideoUrl = imageUrl.trim();
      }

      let cleanImageUrl = imageUrl.trim();
      if (isYouTubeUrl(cleanImageUrl)) {
        const ytId = extractYouTubeId(cleanImageUrl);
        cleanImageUrl = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '';
      }

      const cleanGallery = galleryImages
        .map((img) => {
          if (isYouTubeUrl(img)) {
            const ytId = extractYouTubeId(img);
            if (!finalVideoUrl && ytId) {
              finalVideoUrl = `https://www.youtube.com/watch?v=${ytId}`;
            }
            return ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '';
          }
          return img;
        })
        .filter(Boolean);

      const mainImg =
        cleanImageUrl ||
        cleanGallery[0] ||
        (finalVideoUrl && isYouTubeUrl(finalVideoUrl)
          ? `https://img.youtube.com/vi/${extractYouTubeId(finalVideoUrl)}/hqdefault.jpg`
          : 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80');

      const finalGallery = cleanGallery.length > 0 ? cleanGallery : [mainImg];

      const numericConstM2 = constructionM2 === '' ? 0 : Number(constructionM2) || 0;
      const numericLotM2 = lotM2 === '' ? 0 : Number(lotM2) || 0;
      const numericRentUsd = rentPriceInput === '' ? 0 : Number(rentPriceInput) || 0;

      const assignedAdvisor =
        availableAgents.find((a) => a.id === selectedAdvisorId) ||
        resolvePropertyAdvisor({ ...property, asesorId: selectedAdvisorId }, settings);

      const finalTitle = title.trim() || property.title;
      const finalDesc = description.trim() || property.description;

      let finalCategory: PropertyCategory = category;
      const lowerTitle = finalTitle.toLowerCase();
      if ((finalCategory === 'Casa' || !finalCategory) && (lowerTitle.includes('bodega') || lowerTitle.includes('nave industrial') || lowerTitle.includes('parque industrial') || lowerTitle.includes('galpon'))) {
        finalCategory = 'Bodegas industriales';
      }

      const updated: Property = {
        ...property,
        title: finalTitle,
        titleEn: translatePropertyTitleToEnglish(finalTitle),
        ref: ref.trim() || property.ref,
        status,
        operation,
        modalidadComercial,
        aceptaFinanciamiento:
          modalidadComercial === 'ALQUILER' || modalidadComercial === 'COMPRA_FONDOS_PROPIOS'
            ? false
            : aceptaFinanciamiento,
        condicionesFondosPropios:
          modalidadComercial === 'COMPRA_FONDOS_PROPIOS' ||
          (modalidadComercial === 'ALQUILER_OPCION_COMPRA' && !aceptaFinanciamiento)
            ? {
                ...(property.condicionesFondosPropios || {}),
                traspasoPagadoPor: 'COMPRADOR_100',
              }
            : undefined,
        category: finalCategory,
        location: location.trim() || property.location,
        zone,
        provincia,
        canton,
        distrito,
        bancoFinanciamiento:
          modalidadComercial === 'COMPRA_FONDOS_PROPIOS' ||
          (modalidadComercial === 'ALQUILER_OPCION_COMPRA' && !aceptaFinanciamiento)
            ? 'SOLO_CONTADO'
            : bancoFinanciamiento,
        bancoFinanciamientoNombre:
          modalidadComercial === 'ALQUILER' ||
          modalidadComercial === 'COMPRA_FONDOS_PROPIOS' ||
          (modalidadComercial === 'ALQUILER_OPCION_COMPRA' && !aceptaFinanciamiento)
            ? undefined
            : bancoFinanciamiento === 'TODOS'
            ? 'Libre Elección (Todos los Bancos)'
            : findBankRateByCode(bancoFinanciamiento).name,
        condicionesFinanciamiento:
          modalidadComercial === 'ALQUILER' ||
          modalidadComercial === 'COMPRA_FONDOS_PROPIOS' ||
          (modalidadComercial === 'ALQUILER_OPCION_COMPRA' && !aceptaFinanciamiento)
            ? undefined
            : condicionesFinanciamiento,
        // PIN de Ubicación Geográfica & Google Maps / GPS
        lat: locationCoords.lat,
        lng: locationCoords.lng,
        mapCoordinates: {
          lat: locationCoords.lat,
          lng: locationCoords.lng,
          zoom: locationCoords.zoom || 15,
          address: locationCoords.address || location.trim(),
        },
        locationPin: {
          lat: locationCoords.lat,
          lng: locationCoords.lng,
          zoom: locationCoords.zoom || 15,
          address: locationCoords.address || location.trim(),
          googleMapsUrl: locationCoords.googleMapsUrl || `https://www.google.com/maps?q=${locationCoords.lat},${locationCoords.lng}`,
          wazeUrl: locationCoords.wazeUrl || `https://waze.com/ul?ll=${locationCoords.lat},${locationCoords.lng}&navigate=yes`,
        },
        // Asesor Asignado (Único mostrado en la web pública)
        asesorId: assignedAdvisor.id,
        asesorNombre: assignedAdvisor.name,
        asesorTelefono: assignedAdvisor.phone || (assignedAdvisor.phoneWhatsapp ? `+${assignedAdvisor.phoneWhatsapp}` : '+506 7025-5586'),
        asesorEmail: assignedAdvisor.email || '',
        asesorRol: assignedAdvisor.role || 'Asesor Inmobiliario',
        asesorFotoUrl: assignedAdvisor.photoUrl || assignedAdvisor.avatarUrl || '',
        advisorId: assignedAdvisor.id,
        advisorName: assignedAdvisor.name,
        advisorPhone: assignedAdvisor.phone || (assignedAdvisor.phoneWhatsapp ? `+${assignedAdvisor.phoneWhatsapp}` : '+506 7025-5586'),
        advisorRole: assignedAdvisor.role || 'Asesor Inmobiliario',
        advisorPhoto: assignedAdvisor.photoUrl || assignedAdvisor.avatarUrl || '',
        // Dual Currency
        currencyPrimary: currency,
        originalCurrency: currency,
        originalPrice: rawPrice,
        priceUsd: priceUsd,
        priceCrc: priceCrc,
        exchangeRate: exchangeRate,
        publicarAmbasMonedas: publicarAmbasMonedas,
        rentPriceUsd: numericRentUsd > 0 ? numericRentUsd : (operation.includes('ALQUILER') ? priceUsd : undefined),
        bedrooms: bedrooms,
        bathrooms: bathrooms,
        constructionM2: numericConstM2,
        lotM2: numericLotM2 > 0 ? numericLotM2 : undefined,
        description: finalDesc,
        descriptionEn: translatePropertyDescriptionToEnglish(finalDesc),
        specialBadge: ((specialBadge.includes('$2,200') || specialBadge.includes('$2200')) && priceUsd !== 2200) ? undefined : (specialBadge.trim() || undefined),
        techCertified,
        featured,
        imageUrl: mainImg,
        galleryImages: finalGallery,
        videoUrl: finalVideoUrl || undefined,
        videoType: finalVideoUrl ? (videoType || detectVideoType(finalVideoUrl)) : undefined,
        videoTitle: videoTitle.trim() || undefined,
        videos: finalVideoUrl
          ? [
              {
                id: `vid-${Date.now()}`,
                url: finalVideoUrl,
                type: videoType || detectVideoType(finalVideoUrl),
                title: videoTitle.trim() || 'Video Tour Oficial',
                thumbnailUrl: isYouTubeUrl(finalVideoUrl)
                  ? `https://img.youtube.com/vi/${extractYouTubeId(finalVideoUrl)}/hqdefault.jpg`
                  : mainImg || undefined,
              },
            ]
          : [],
        legalDocuments: legalDocuments,
        esquemaComercial:
          tipoCaptacion === 'COMPARTIDA_CORREDOR'
            ? 'COLEGAJE_DIRECTO'
            : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
            ? 'INTERMEDIACION_TERCEROS'
            : tipoCaptacion === 'DESARROLLADOR'
            ? 'DESARROLLADOR'
            : 'CAPTACION_DIRECTA',
        publicarEnWebPublica,
        visibilidadCatalogo: publicarEnWebPublica ? 'PUBLICO' : 'PRIVADO_CRM',
        enlaceFuenteOriginal: enlaceFuenteOriginal.trim() || undefined,
        fuenteImportacion: fuenteImportacion || 'MANUAL',
        restriccionPublicacionNotas: restriccionPublicacionNotas.trim() || undefined,
        corredoresCompartidos:
          tipoCaptacion === 'INTERMEDIACION_TERCEROS'
            ? [
                {
                  id: `brk-agencia-${Date.now()}`,
                  nombre: `${agencyBrandName} (Nuestra Agencia)`,
                  empresa: agencyBrandName,
                  telefono: settings.generalWhatsapp || '50670255586',
                  porcentajeComision: numAgencyTriPct,
                  rol: 'CAPTADOR',
                  montoCalculadoUsd: triAgencyShareUsd,
                  montoCalculadoCrc: triAgencyShareCrc,
                },
                {
                  id: corredorAsociadoId || `brk-colega-${Date.now()}`,
                  nombre: nombreCorredorColega || 'Corredor Colega Asociado',
                  empresa: empresaCorredorColega || 'Inmobiliaria Colega',
                  telefono: telefonoCorredorColega || '50688880000',
                  email: emailCorredorColega || undefined,
                  porcentajeComision: numColegaTriPct,
                  rol: 'CO-CORREDOR',
                  montoCalculadoUsd: triColegaShareUsd,
                  montoCalculadoCrc: triColegaShareCrc,
                },
                {
                  id: terceroAsociadoId || `brk-tercero-${Date.now()}`,
                  nombre: nombreTercero || 'Tercero Involucrado',
                  empresa: empresaTercero || 'Dueño directo / Inmobiliaria',
                  telefono: telefonoTercero || '50688881111',
                  email: emailTercero || undefined,
                  porcentajeComision: numTerceroPct,
                  rol: 'VENDEDOR',
                  montoCalculadoUsd: triTerceroShareUsd,
                  montoCalculadoCrc: triTerceroShareCrc,
                },
              ]
            : tipoCaptacion === 'COMPARTIDA_CORREDOR' && corredoresCompartidos.length >= 2
            ? corredoresCompartidos
            : undefined,
        propietario: {
          nombre: ownerNombre,
          telefono: ownerTelefono,
          email: ownerEmail,
          cedula: ownerCedula,
          comisionPorcentaje: comisionTotalPct,
          tipoContrato: tipoCaptacion === 'COMPARTIDA_CORREDOR' || tipoCaptacion === 'INTERMEDIACION_TERCEROS' ? 'MLS_COMPARTIDA' : ownerContrato,
          notasConfidenciales: ownerNotas,
          // Shared broker data (3 Esquemas)
          tipoCaptacion: tipoCaptacion,
          esquemaComercial:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? 'COLEGAJE_DIRECTO'
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? 'INTERMEDIACION_TERCEROS'
              : tipoCaptacion === 'DESARROLLADOR'
              ? 'DESARROLLADOR'
              : 'CAPTACION_DIRECTA',
          esCompartida: tipoCaptacion === 'COMPARTIDA_CORREDOR' || tipoCaptacion === 'INTERMEDIACION_TERCEROS',
          corredorAsociadoId: corredorAsociadoId || undefined,
          porcentajeCompartido:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? (corredoresCompartidos.length > 1 ? Number(corredoresCompartidos[1].porcentajeComision) : sharedPct)
              : undefined,
          nombreCorredorColega:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? (corredoresCompartidos.length > 1 ? corredoresCompartidos[1].nombre : nombreCorredorColega).trim() || undefined
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? nombreCorredorColega.trim() || undefined
              : undefined,
          empresaCorredorColega:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? (corredoresCompartidos.length > 1 ? corredoresCompartidos[1].empresa || '' : empresaCorredorColega).trim() || undefined
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? empresaCorredorColega.trim() || undefined
              : undefined,
          telefonoCorredorColega:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? (corredoresCompartidos.length > 1 ? corredoresCompartidos[1].telefono : telefonoCorredorColega).trim() || undefined
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? telefonoCorredorColega.trim() || undefined
              : undefined,
          emailCorredorColega:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? (corredoresCompartidos.length > 1 ? corredoresCompartidos[1].email || '' : emailCorredorColega).trim() || undefined
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? emailCorredorColega.trim() || undefined
              : undefined,
          porcentajeColega:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? (corredoresCompartidos.length > 1 ? Number(corredoresCompartidos[1].porcentajeComision) : sharedPct)
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? numColegaTriPct
              : undefined,
          terceroAsociadoId: terceroAsociadoId || undefined,
          nombreTercero: nombreTercero.trim() || undefined,
          empresaTercero: empresaTercero.trim() || undefined,
          telefonoTercero: telefonoTercero.trim() || undefined,
          emailTercero: emailTercero.trim() || undefined,
          porcentajeTercero: tipoCaptacion === 'INTERMEDIACION_TERCEROS' ? numTerceroPct : undefined,
          porcentajeNuestraAgencia:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? (corredoresCompartidos.length > 1 ? Number(corredoresCompartidos[0].porcentajeComision) : 100 - sharedPct)
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? numAgencyTriPct
              : 100,
          corredoresCompartidos:
            tipoCaptacion === 'COMPARTIDA_CORREDOR' && corredoresCompartidos.length >= 2
              ? corredoresCompartidos
              : undefined,
        },
      };

      // Garantizar que no existan fotos pesadas base64 que desborden Firestore o localStorage
      const cleanUpdated = await convertAnyBase64InProperty(updated);
      onSave(cleanUpdated);

      // Sincronizar automáticamente la propiedad con el directorio de contactos del colega/tercero
      syncPropertyWithDirectoryBrokers(cleanUpdated, activeAdvisor.name).catch((err) => {
        console.warn('Error sincronizando corredores con directorio en edición:', err);
      });
      onClose();
    } catch (submitErr: any) {
      console.error('Error al guardar la propiedad editada:', submitErr);
      setErrorMessage('Ocurrió un error al guardar los cambios de la propiedad: ' + (submitErr?.message || 'Error desconocido'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md modal-floating-overlay"
      id="modal-edit-captation"
      onClick={(e) => {
        // Prevent accidental closes on touch or drag release outside the modal card
        // Users must click the (X) button or Cancelar button to exit
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      <div className="bg-[#0A0A0A] rounded-2xl w-[calc(100vw-1rem)] sm:w-full max-w-2xl h-[92dvh] sm:h-[88vh] max-h-[900px] shadow-2xl border border-white/10 text-[#E0E0E0] flex flex-col overflow-hidden animate-in fade-in duration-200 modal-floating-card">
        {/* Header Modal */}
        <div className="p-3 sm:p-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#121212] via-[#0A0A0A] to-[#121212] shrink-0 modal-floating-header">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 mr-2 overflow-hidden" style={{ maxWidth: 'calc(100% - 125px)' }}>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Building2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] font-mono font-bold bg-[#D4AF37] text-black px-1.5 py-0.5 rounded shrink-0">
                  {ref}
                </span>
                <h3 className="font-serif-luxury text-xs sm:text-lg font-normal text-white truncate">
                  Modificar Captación
                </h3>
              </div>
              <p className="text-[10px] sm:text-[11px] text-white/50 truncate max-w-[180px] sm:max-w-md">
                {title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="submit"
              form="form-captation-edit"
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Guardar</span>
            </button>
            <button
              type="button"
              onClick={handleSafeClose}
              className="modal-close-btn text-white/60 hover:text-white p-1.5 rounded-lg transition"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Error message banner */}
        {errorMessage && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between shrink-0 animate-in fade-in">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-rose-300 hover:text-white p-1 ml-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tab Navigation con Botones Estáticos Fijos (Cero Cinta) */}
        <div className="p-2 sm:p-2.5 bg-[#080808] border-b border-white/10 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                activeTab === 'info'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">1. Info</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('images')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                activeTab === 'images'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">2. Fotos ({galleryImages.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('location')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                activeTab === 'location'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">3. Mapa</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('owner')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                activeTab === 'owner'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">4. Propietario</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center col-span-2 sm:col-span-1 ${
                activeTab === 'documents'
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate font-bold">5. Docs ({legalDocuments.length})</span>
            </button>
          </div>
        </div>

        {/* Modal Form Body */}
        <form
          id="form-captation-edit"
          onSubmit={handleSubmit}
          onChange={() => {
            if (!isDirty) setIsDirty(true);
          }}
          className="flex flex-col flex-1 min-h-0 overflow-hidden text-xs"
        >
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 min-h-0">
          {/* TAB 1: INFORMACIÓN TÉCNICA Y MONEDA */}
          {activeTab === 'info' && (
            <div className="space-y-4">
              {/* Switch de Visibilidad: Catálogo Público Web vs Inventario Privado de Terceros (Solo CRM) */}
              <div className="p-3.5 rounded-2xl border bg-gradient-to-br from-[#0A0A0A] to-[#111520] border-blue-500/35 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-blue-300 flex items-center gap-1.5">
                      {publicarEnWebPublica ? (
                        <>
                          <Globe className="w-3.5 h-3.5 text-[#00FF88]" />
                          🌐 Publicada en el Catálogo Público Web
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5 text-amber-400" />
                          🔒 Inventario Privado de Terceros (Solo CRM)
                        </>
                      )}
                    </span>
                    <p className="text-[10px] text-white/60 mt-0.5">
                      {publicarEnWebPublica
                        ? 'Esta propiedad está visible en la página principal para todos los visitantes.'
                        : 'Oculta en la página web principal. Disponible en el CRM para cruzar y enviar por WhatsApp/Correo a clientes propios.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 bg-[#050505] p-1 rounded-xl border border-white/15 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPublicarEnWebPublica(true)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                        publicarEnWebPublica
                          ? 'bg-[#00FF88] text-black shadow-sm'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      <Globe className="w-3 h-3" />
                      <span>🌐 Catálogo Público</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublicarEnWebPublica(false)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                        !publicarEnWebPublica
                          ? 'bg-amber-500 text-black shadow-sm'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      <span>🔒 Solo CRM (Terceros)</span>
                    </button>
                  </div>
                </div>

                {/* Enlace Fuente (Encuentra24 / Facebook / Web Corredor) y Re-extracción */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1.5 border-t border-white/10">
                  <div className="relative flex-1">
                    <Link2 className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={enlaceFuenteOriginal}
                      onChange={(e) => setEnlaceFuenteOriginal(e.target.value)}
                      placeholder="Enlace de referencia (Encuentra24, Facebook, Web del asesor tercero)..."
                      className="w-full bg-[#050505] border border-white/15 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-white/35 focus:border-[#D4AF37] outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExtractFromUrlEdit}
                    disabled={isExtractingUrl || !enlaceFuenteOriginal.trim()}
                    className="px-3 py-1.5 rounded-xl bg-[#D4AF37]/20 hover:bg-[#D4AF37] text-[#D4AF37] hover:text-black border border-[#D4AF37]/40 font-bold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    {isExtractingUrl ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Extrayendo...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>⚡ Extraer del Link</span>
                      </>
                    )}
                  </button>
                </div>

                {!publicarEnWebPublica && (
                  <input
                    type="text"
                    value={restriccionPublicacionNotas}
                    onChange={(e) => setRestriccionPublicacionNotas(e.target.value)}
                    placeholder="Nota de restricción (Ej: Prohibido publicar en redes — solo envío directo a clientes propios)"
                    className="w-full bg-[#050505] border border-amber-500/30 rounded-lg px-2.5 py-1.5 text-[11px] text-amber-200 placeholder:text-white/35 focus:border-amber-400 outline-none"
                  />
                )}

                {extractStatusMsg && (
                  <p className="text-[11px] text-emerald-300 font-medium">{extractStatusMsg}</p>
                )}
              </div>

              {/* Título & Referencia */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                    Título Comercial *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                    Código Ref *
                  </label>
                  <input
                    type="text"
                    required
                    value={ref}
                    onChange={(e) => setRef(e.target.value)}
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-[#D4AF37] font-mono font-bold focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Modalidad, Estatus y Categoría */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                    Estatus de Propiedad
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PropertyListingStatus)}
                    className="w-full bg-[#121212] border border-[#D4AF37]/30 rounded-lg px-2.5 py-2 text-xs text-[#00FF88] font-medium focus:outline-none focus:border-[#00FF88]"
                  >
                    <option value="ACTIVE" className="text-white bg-[#121212]">🟢 Activa / Disponible</option>
                    <option value="UNDER_CONTRACT" className="text-white bg-[#121212]">🟠 Bajo Contrato (En Negociación)</option>
                    <option value="SOLD" className="text-white bg-[#121212]">🟣 Vendida (Cierre)</option>
                    <option value="RENTED" className="text-white bg-[#121212]">🔵 Alquilada</option>
                    <option value="RESERVED" className="text-white bg-[#121212]">🟡 Reservada</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                    Modalidad Base (SEO / Catálogo)
                  </label>
                  <select
                    value={operation}
                    onChange={(e) => {
                      const nextOp = e.target.value as PropertyOperation;
                      setOperation(nextOp);
                      setIsDirty(true);
                      if (nextOp === 'ALQUILER') {
                        setModalidadComercial('ALQUILER');
                        setAceptaFinanciamiento(false);
                      } else if (nextOp === 'VENTA / ALQUILER') {
                        setModalidadComercial('ALQUILER_OPCION_COMPRA');
                      } else if (modalidadComercial === 'ALQUILER' || modalidadComercial === 'ALQUILER_OPCION_COMPRA') {
                        setModalidadComercial(aceptaFinanciamiento ? 'COMPRA_FINANCIAMIENTO' : 'COMPRA_FONDOS_PROPIOS');
                      }
                    }}
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="VENTA">Venta</option>
                    <option value="ALQUILER">Alquiler</option>
                    <option value="VENTA / ALQUILER">Venta / Alquiler</option>
                    <option value="EXCLUSIVA">Contrato Exclusivo</option>
                    <option value="LOTE / INVERSIÓN">Lote / Inversión</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PropertyCategory)}
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="Casa">Casa</option>
                    <option value="Casas de lujo">Casas de lujo</option>
                    <option value="Apartamento">Apartamento</option>
                    <option value="Lote">Lote</option>
                    <option value="Lote residencial">Lote residencial</option>
                    <option value="Lote en condominio">Lote en condominio</option>
                    <option value="Lote rural">Lote rural</option>
                    <option value="Lote de playa">Lote de playa</option>
                    <option value="Lotes Rurales">Lotes Rurales</option>
                    <option value="Lotes Costeros">Lotes Costeros</option>
                    <option value="Lotes Comerciales">Lotes Comerciales</option>
                    <option value="Lotes Industriales">Lotes Industriales</option>
                    <option value="Lotes Residenciales">Lotes Residenciales</option>
                    <option value="Edificio comercial">Edificio comercial</option>
                    <option value="Bodegas industriales">Bodegas industriales</option>
                    <option value="Villa">Villa</option>
                  </select>
                </div>
              </div>

              {/* CLASIFICACIÓN COMERCIAL (4 MODALIDADES) + FINANCIAMIENTO / FONDOS PROPIOS */}
              <div className="bg-[#050505] border border-white/10 rounded-xl p-3 space-y-2.5">
                <label className="block text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37]">
                  Clasificación Comercial y Modalidad de Compra *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                  {(
                    [
                      { id: 'COMPRA_FINANCIAMIENTO', label: '🏦 Compra c/ Financiamiento' },
                      { id: 'COMPRA_FONDOS_PROPIOS', label: '💵 Compras Fondos Propios' },
                      { id: 'ALQUILER', label: '🔑 Alquileres' },
                      { id: 'ALQUILER_OPCION_COMPRA', label: '🤝 Alquiler y Opción Compra' },
                    ] as const
                  ).map((item) => {
                    const active = modalidadComercial === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setModalidadComercial(item.id);
                          setIsDirty(true);
                          if (item.id === 'COMPRA_FINANCIAMIENTO') {
                            if (operation === 'ALQUILER' || operation === 'VENTA / ALQUILER') setOperation('VENTA');
                            setAceptaFinanciamiento(true);
                            if (bancoFinanciamiento === 'SOLO_CONTADO') setBancoFinanciamiento('TODOS');
                          } else if (item.id === 'COMPRA_FONDOS_PROPIOS') {
                            if (operation === 'ALQUILER' || operation === 'VENTA / ALQUILER') setOperation('VENTA');
                            setAceptaFinanciamiento(false);
                            setBancoFinanciamiento('SOLO_CONTADO');
                          } else if (item.id === 'ALQUILER') {
                            setOperation('ALQUILER');
                            setAceptaFinanciamiento(false);
                          } else {
                            setOperation('VENTA / ALQUILER');
                          }
                        }}
                        className={`px-2 py-2 rounded-lg border text-center font-semibold transition cursor-pointer ${
                          active
                            ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3E5AB]'
                            : 'bg-[#121212] border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {modalidadComercial === 'ALQUILER_OPCION_COMPRA' && (
                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-white/60 text-[10px] font-semibold">Opción de compra admite:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAceptaFinanciamiento(true);
                        if (bancoFinanciamiento === 'SOLO_CONTADO') setBancoFinanciamiento('TODOS');
                        setIsDirty(true);
                      }}
                      className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                        aceptaFinanciamiento
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#121212] border-white/10 text-white/50'
                      }`}
                    >
                      🏦 Financiamiento Bancario
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAceptaFinanciamiento(false);
                        setBancoFinanciamiento('SOLO_CONTADO');
                        setIsDirty(true);
                      }}
                      className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                        !aceptaFinanciamiento
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#121212] border-white/10 text-white/50'
                      }`}
                    >
                      💵 Solo Fondos Propios / Contado
                    </button>
                  </div>
                )}

                {modalidadComercial !== 'ALQUILER' && aceptaFinanciamiento && (
                  <CrmBankFinancingConfigSection
                    bancoFinanciamiento={bancoFinanciamiento}
                    onChangeBanco={(nextCode) => {
                      setBancoFinanciamiento(nextCode);
                      setIsDirty(true);
                    }}
                    condicionesFinanciamiento={condicionesFinanciamiento}
                    onChangeCondiciones={(nextCond) => {
                      setCondicionesFinanciamiento(nextCond);
                      setIsDirty(true);
                    }}
                    label="Entidad Bancaria"
                  />
                )}

                {modalidadComercial !== 'ALQUILER' && !aceptaFinanciamiento && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-300 font-medium">
                    💵 Propiedad clasificada como Solo Fondos Propios (Contado vía cuentas bancarias). No se mostrará calculadora hipotecaria en la ficha pública.
                  </div>
                )}
              </div>

              {/* ASESOR INMOBILIARIO ASIGNADO (DEL CRM) */}
              <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37]">
                      <UserCheck className="w-3.5 h-3.5" />
                    </div>
                    <label className="text-xs font-semibold text-white">
                      Asesor Inmobiliario Asignado *
                    </label>
                  </div>
                  <span className="text-[10px] text-[#00FF88] font-medium bg-[#00FF88]/10 px-2 py-0.5 rounded-full border border-[#00FF88]/20">
                    Único asesor mostrado en la web pública
                  </span>
                </div>

                <p className="text-[11px] text-white/50 font-light">
                  Seleccione el asesor asignado para atender esta propiedad (lotes, alquileres o ventas). En la web pública y en las fichas, únicamente se mostrará este asesor como contacto oficial.
                </p>

                <select
                  value={selectedAdvisorId}
                  disabled={!isTitular}
                  onChange={(e) => {
                    if (!isTitular) return;
                    setSelectedAdvisorId(e.target.value);
                  }}
                  className={`w-full bg-[#121212] border border-white/15 rounded-xl p-2.5 text-xs text-white focus:border-[#D4AF37] outline-none font-medium transition ${!isTitular ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  {availableAgents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.name} — {agent.role} (WhatsApp: +{agent.phoneWhatsapp || '50670255586'})
                    </option>
                  ))}
                </select>

                {/* Tarjeta del asesor activo seleccionado */}
                {(() => {
                  const activeAgent =
                    availableAgents.find((a) => a.id === selectedAdvisorId) ||
                    availableAgents[0];
                  if (!activeAgent) return null;
                  return (
                    <div className="flex items-center gap-3 p-2.5 bg-white/[0.02] border border-white/5 rounded-xl mt-2">
                      <div className="w-10 h-10 rounded-full overflow-hidden border border-[#D4AF37] bg-neutral-900 shrink-0 flex items-center justify-center">
                        {activeAgent.photoUrl ? (
                          <img
                            src={activeAgent.photoUrl}
                            alt={activeAgent.name}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <span className="text-xs font-bold text-[#D4AF37]">
                            {activeAgent.name.substring(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {activeAgent.name}
                          </span>
                          <span className="text-[9px] bg-[#D4AF37]/20 text-[#D4AF37] px-1.5 py-0.5 rounded font-mono font-bold shrink-0">
                            {activeAgent.techBadge || 'Asesor Asignado'}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/50 truncate">
                          {activeAgent.role}
                        </div>
                        <div className="text-[10px] text-[#00FF88] font-mono mt-0.5">
                          WhatsApp: +{activeAgent.phoneWhatsapp || '50670255586'}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* SECCIÓN MONEDA DUAL Y PRECIO */}
              <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-[#D4AF37]" />
                    <span className="font-semibold text-white text-xs">
                      Precio de Publicación & Moneda
                    </span>
                  </div>

                  {/* Currency Pills */}
                  <div className="flex items-center p-0.5 bg-white/5 rounded-lg border border-white/10 text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleToggleCurrency('USD')}
                      className={`px-3 py-1 rounded-md font-semibold transition cursor-pointer ${
                        currency === 'USD'
                          ? 'bg-[#D4AF37] text-black shadow'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      $ Dólares (USD)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCurrency('CRC')}
                      className={`px-3 py-1 rounded-md font-semibold transition cursor-pointer ${
                        currency === 'CRC'
                          ? 'bg-[#D4AF37] text-black shadow'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      ₡ Colones (CRC)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] uppercase tracking-wider text-white/60">
                        Precio Venta en {currency === 'CRC' ? 'Colones (₡)' : 'Dólares ($)'} *
                      </label>
                      <span className="text-[10px] text-white/40">TC: ₡{exchangeRate}</span>
                    </div>

                    <div className="relative">
                      <span className="absolute left-3 top-2 text-sm font-bold text-[#D4AF37]">
                        {currency === 'CRC' ? '₡' : '$'}
                      </span>
                      <input
                        type="number"
                        required
                        placeholder={currency === 'CRC' ? 'Ej: 195000000' : 'Ej: 385000'}
                        value={priceInput}
                        onChange={(e) => setPriceInput(e.target.value)}
                        className="w-full bg-[#121212] border border-white/10 rounded-lg pl-8 pr-3 py-2 text-xs text-white font-mono font-bold focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                      Renta Mes (USD - Opcional)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-xs font-bold text-[#00FF88]">$</span>
                      <input
                        type="number"
                        value={rentPriceInput}
                        onChange={(e) => setRentPriceInput(e.target.value)}
                        placeholder="Opcional"
                        className="w-full bg-[#121212] border border-white/10 rounded-lg pl-7 pr-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                </div>

                {/* Conversión de Referencia Automática */}
                <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[11px]">
                  <div className="text-white/60 flex items-center gap-1.5">
                    <RefreshCw className="w-3 h-3 text-[#D4AF37]" />
                    <span>Conversión de referencia:</span>
                    <strong className="text-[#D4AF37] font-mono font-bold">
                      {currency === 'CRC'
                        ? `$${priceUsd.toLocaleString()} USD`
                        : `₡${priceCrc.toLocaleString()} CRC`}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleCurrency(currency === 'USD' ? 'CRC' : 'USD')}
                    className="text-[10px] text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    Cambiar moneda a {currency === 'USD' ? 'Colones (₡)' : 'Dólares ($)'}
                  </button>
                </div>

                {(modalidadComercial === 'COMPRA_FONDOS_PROPIOS' || (modalidadComercial === 'ALQUILER_OPCION_COMPRA' && !aceptaFinanciamiento)) && priceUsd > 0 && (() => {
                  const cash = calculateCostaRicaCashFormalization(priceUsd, exchangeRate, 'COMPRADOR_100');
                  return (
                    <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between font-bold text-emerald-300">
                        <span>📑 Formalización Estimada Contado (100% Comprador)</span>
                        <span className="font-mono text-[10px]">~{cash.effectivePercent}%</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-white/75 text-[10px] font-mono">
                        <span>Traspaso (1.50%): ${cash.transferTaxUsd.toLocaleString()}</span>
                        <span>Timbres (0.85%): ${cash.registryStampsUsd.toLocaleString()}</span>
                        <span>Notariado + IVA: ${cash.legalTotalUsd.toLocaleString()}</span>
                        <span className="text-emerald-300 font-bold">Formalización: +${cash.totalFormalizationUsd.toLocaleString()}</span>
                      </div>
                      <div className="pt-1 border-t border-emerald-500/20 flex items-center justify-between font-bold text-emerald-200">
                        <span>TOTAL A DESEMBOLSAR (Casa + Formalización):</span>
                        <span className="font-mono">${cash.totalCashOutlayUsd.toLocaleString()} USD (≈ ₡{cash.totalCashOutlayCrc.toLocaleString()})</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* SECCIÓN ÁREAS Y ESPECIFICACIONES (SIN CERO PEGADO) */}
              <div className="space-y-3">
                {/* Selector de Tipología */}
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-white/70 mb-1 font-medium">
                    Tipología / Estilo de Propiedad *
                  </label>
                  <select
                    value={propertyTypeStyle}
                    onChange={(e) => setPropertyTypeStyle(e.target.value as any)}
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="CONDOMINIO">🏡 En Condominio (Horizontal)</option>
                    <option value="TORRE">🏢 En Torre (Condominio Vertical / Apartamento)</option>
                    <option value="FUERA_DE_CONDOMINIO">🏠 Fuera de Condominio (Casa Independiente)</option>
                    <option value="LOTE_PURO">🌳 Lote Puro (Solo terreno sin construcciones)</option>
                    <option value="LOTE_CON_ESTRUCTURAS">🏕️ Lote con Estructuras (Rancho, cabaña, casa)</option>
                  </select>
                </div>

                {propertyTypeStyle === 'LOTE_PURO' ? (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-xs text-amber-200">
                    ℹ️ <strong>Lote Puro:</strong> Se ocultan automáticamente habitaciones, baños y autos en la vista pública.
                    <div className="mt-2">
                      <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                        Lote / Terreno (m²) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Ej: 450"
                        value={lotM2}
                        onChange={(e) => setLotM2(e.target.value.replace(/[^0-9.]/g, ''))}
                        className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white text-center font-mono font-bold focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                        Habitaciones
                      </label>
                      <input
                        type="text"
                        value={bedrooms}
                        onChange={(e) => setBedrooms(e.target.value)}
                        placeholder="Ej: 3"
                        className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white text-center focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                        Baños
                      </label>
                      <input
                        type="text"
                        value={bathrooms}
                        onChange={(e) => setBathrooms(e.target.value)}
                        placeholder="Ej: 2.5"
                        className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white text-center focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                        Construcción (m²) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Ej: 310"
                        value={constructionM2}
                        onChange={(e) => setConstructionM2(e.target.value.replace(/[^0-9.]/g, ''))}
                        className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white text-center font-mono font-bold focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                        Lote / Terreno (m²)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Ej: 450"
                        value={lotM2}
                        onChange={(e) => setLotM2(e.target.value.replace(/[^0-9.]/g, ''))}
                        className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white text-center font-mono font-bold focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] uppercase tracking-wider text-amber-300 font-semibold mb-1">
                        Parqueos 🚗
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: 2"
                        value={parking}
                        onChange={(e) => setParking(e.target.value.replace(/[^0-9]/g, ''))}
                        className="w-full bg-[#121212] border border-amber-500/30 rounded-lg px-3 py-2 text-xs text-white text-center font-bold focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                )}

                {(propertyTypeStyle === 'CONDOMINIO' || propertyTypeStyle === 'TORRE') && (
                  <div className="p-3 bg-white/[0.02] border border-[#D4AF37]/30 rounded-lg space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#D4AF37]">
                        🏢 Cuota Condominal / HOA ($ USD / mes)
                      </label>
                      <span className="text-[10px] text-white/50">
                        {property.operation === 'ALQUILER' ? 'En alquiler se omite cobro aparte' : 'Solo en venta'}
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Ej: 150"
                      value={cuotaCondominalUsd}
                      onChange={(e) => setCuotaCondominalUsd(e.target.value.replace(/[^0-9.]/g, ''))}
                      className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                )}
              </div>
              <p className="text-[10px] text-white/40">
                * Ahora el dato del área se puede borrar y modificar libremente sin que quede un cero atrapado.
              </p>

              {/* Ubicación Descriptiva y Zona */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                    Ubicación Descriptiva *
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Ej. Santa Ana, San José • Residencial Privado"
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                    Zona Geográfica *
                  </label>
                  <input
                    type="text"
                    required
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                    placeholder="Ej. Santa Ana / Pozos o Escazú"
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Ubicación Jerárquica */}
              <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl space-y-2">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#D4AF37] tracking-wider mb-1">
                    Ubicación Territorial Oficial (Costa Rica)
                  </label>
                  <CostaRicaGeoSelector
                    provincia={provincia}
                    canton={canton}
                    distrito={distrito}
                    onChange={(geo) => {
                      setProvincia(geo.provincia);
                      setCanton(geo.canton);
                      setDistrito(geo.distrito);
                      if (!location || location === 'Santa Ana, San José' || location.includes('Costa Rica')) {
                        setLocation(`${geo.distrito ? geo.distrito + ', ' : ''}${geo.canton}, ${geo.provincia}`);
                      }
                    }}
                  />
                </div>

                {/* PIN de Ubicación en Google Maps / GPS */}
                <div className="pt-2 border-t border-white/10">
                  <LocationPinPicker
                    value={locationCoords}
                    onChange={(coords) => {
                      setLocationCoords(coords);
                      if (coords.zone) setZone(coords.zone);
                      if (coords.provincia) setProvincia(coords.provincia);
                      if (coords.canton) setCanton(coords.canton);
                      if (coords.distrito) setDistrito(coords.distrito);
                      if (coords.address) setLocation(coords.address);
                    }}
                    defaultLocationName={location}
                  />
                </div>
              </div>

              {/* Distintivo y Descripción */}
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                  Distintivo Especial / Badge
                </label>
                <input
                  type="text"
                  value={specialBadge}
                  onChange={(e) => setSpecialBadge(e.target.value)}
                  placeholder="Ej. Expediente 85%, Asesoría Profesional Incluida, Exclusiva"
                  className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#D4AF37] font-semibold mb-1">
                  Descripción Comercial (Respeta párrafos, viñetas y saltos de línea)
                </label>
                <textarea
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Redacte la memoria descriptiva organizando la información con párrafos separados, viñetas (• o -) y características clave..."
                  className="w-full bg-[#121212] border border-white/10 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-[#D4AF37] resize-y leading-relaxed font-sans"
                />
                <span className="text-[10px] text-white/40 block mt-1">
                  Los saltos de línea y viñetas que escriba aquí se mostrarán con exactitud en la ficha pública y digital.
                </span>
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={techCertified}
                    onChange={(e) => setCfiaCertified(e.target.checked)}
                    className="rounded bg-[#121212] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37]"
                  />
                  <span className="text-xs text-white/80">Verificación Técnica Preliminar</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="rounded bg-[#121212] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37]"
                  />
                  <span className="text-xs text-white/80">Destacada en Portada Pública</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 2: GESTIÓN DE MULTIMEDIA (FOTOS Y VIDEOS) */}
          {activeTab === 'images' && (
            <div className="space-y-4">
              {/* SECCIÓN 1: VIDEO TOUR / RECORRIDO VIRTUAL */}
              <div className="p-3.5 rounded-xl bg-neutral-900/90 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                      <Video className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>Video Tour / Recorrido Virtual</span>
                        {videoUrl && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            {isYouTubeUrl(videoUrl) ? 'YouTube' : 'Video Local'}
                          </span>
                        )}
                      </h4>
                      <p className="text-[10px] text-white/50">
                        Suba un video desde su PC, desde la librería o pegue un enlace de YouTube para el carrusel interactivo.
                      </p>
                    </div>
                  </div>

                  {videoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideoUrl('');
                        setYoutubeInput('');
                      }}
                      className="text-rose-400 hover:text-rose-300 text-[10px] flex items-center gap-1 cursor-pointer hover:underline"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Quitar video</span>
                    </button>
                  )}
                </div>

                {/* Sub-selector de origen del video */}
                <div className="flex gap-1.5 p-1 bg-black/50 rounded-lg border border-white/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setVideoSourceTab('pc')}
                    className={`flex-1 py-1 px-2 rounded-md font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      videoSourceTab === 'pc' ? 'bg-[#D4AF37] text-black shadow' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>1. Computadora</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVideoSourceTab('library')}
                    className={`flex-1 py-1 px-2 rounded-md font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      videoSourceTab === 'library' ? 'bg-[#D4AF37] text-black shadow' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>2. Librería de Fotos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVideoSourceTab('youtube')}
                    className={`flex-1 py-1 px-2 rounded-md font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      videoSourceTab === 'youtube' ? 'bg-rose-600 text-white shadow' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Youtube className="w-3.5 h-3.5" />
                    <span>3. Link de YouTube</span>
                  </button>
                </div>

                {/* Origen 1: Computadora */}
                {videoSourceTab === 'pc' && (
                  <div className="space-y-2">
                    <label className="border-2 border-dashed border-white/15 hover:border-[#D4AF37]/50 rounded-xl p-4 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition bg-white/[0.01] hover:bg-white/[0.03]">
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/m4v,video/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleVideoFileSelected(e.target.files[0]);
                          }
                        }}
                      />
                      <FolderOpen className="w-5 h-5 text-[#D4AF37]" />
                      <span className="text-[11px] font-semibold text-white">Seleccionar video desde la computadora</span>
                      <span className="text-[10px] text-white/40">Formatos MP4, WebM, MOV (Hasta 150MB)</span>
                    </label>
                  </div>
                )}

                {/* Origen 2: Librería de fotos */}
                {videoSourceTab === 'library' && (
                  <div className="space-y-2">
                    <label className="border-2 border-dashed border-white/15 hover:border-cyan-500/50 rounded-xl p-4 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition bg-white/[0.01] hover:bg-white/[0.03]">
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleVideoFileSelected(e.target.files[0]);
                          }
                        }}
                      />
                      <Smartphone className="w-5 h-5 text-cyan-400" />
                      <span className="text-[11px] font-semibold text-white">Abrir rollo o galería multimedia</span>
                      <span className="text-[10px] text-white/40">Ideal para videos grabados con el teléfono o tableta</span>
                    </label>
                  </div>
                )}

                {/* Origen 3: YouTube */}
                {videoSourceTab === 'youtube' && (
                  <div className="space-y-2">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={youtubeInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setYoutubeInput(val);
                          const id = extractYouTubeId(val);
                          if (id) {
                            setVideoUrl(`https://www.youtube.com/watch?v=${id}`);
                            setVideoType('youtube');
                          }
                        }}
                        placeholder="Pegar enlace de YouTube (ej. https://youtu.be/... o https://www.youtube.com/watch?v=...)"
                        className="flex-1 bg-[#121212] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-rose-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const id = extractYouTubeId(youtubeInput);
                          if (id) {
                            setVideoUrl(`https://www.youtube.com/watch?v=${id}`);
                            setVideoType('youtube');
                          } else {
                            setErrorMessage('Enlace de YouTube no válido.');
                          }
                        }}
                        disabled={!extractYouTubeId(youtubeInput)}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-xs rounded-lg transition cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Vincular</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Barra de progreso de subida */}
                {isVideoUploading && (
                  <div className="p-2.5 rounded-lg bg-black/60 border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-white/80 flex items-center gap-1.5">
                        <Loader2 className="w-3 h-3 animate-spin text-[#D4AF37]" />
                        Subiendo video...
                      </span>
                      <span className="font-mono text-[#D4AF37] font-bold">{videoUploadProgress}%</span>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-[#D4AF37] h-full transition-all duration-200" style={{ width: `${videoUploadProgress}%` }} />
                    </div>
                  </div>
                )}

                {/* Previsualizador en Vivo del Video Cargado */}
                {videoUrl && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-white/50 block font-semibold">
                      Vista Previa en el Carrusel:
                    </span>
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/15 max-h-48 sm:max-h-56 mx-auto">
                      {isYouTubeUrl(videoUrl) ? (
                        <iframe
                          src={getYouTubeEmbedUrl(videoUrl, true)}
                          title="Preview YouTube"
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      ) : (
                        <video src={videoUrl} controls autoPlay muted playsInline loop className="w-full h-full object-contain bg-black" />
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* SECCIÓN 2: GALERÍA FOTOGRÁFICA */}
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
                    <span className="text-xs font-semibold text-white">
                      Galería Fotográfica ({galleryImages.length}/{MAX_PROPERTY_IMAGES})
                    </span>
                  </div>
                  <span className="text-[10px] text-white/40">
                    Arrastre para reordenar o use las flechas
                  </span>
                </div>

                <MultiSourceFileUploader
                  onFilesSelected={handleMultiFilesSelected}
                  maxFiles={MAX_PROPERTY_IMAGES - galleryImages.length}
                  accept="image/*"
                  allowCamera={true}
                  allowDrive={true}
                  label="Subir fotos desde Rollo, Archivos, Cámara o Google Drive"
                />

                {/* Alternativa: Pegar URL */}
                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                    placeholder="O pegar URL web o enlace de foto..."
                    disabled={galleryImages.length >= MAX_PROPERTY_IMAGES}
                    className="flex-1 bg-[#121212] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37] disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddGalleryImage()}
                    disabled={galleryImages.length >= MAX_PROPERTY_IMAGES}
                    className="px-3 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer transition shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>

                {/* Muestrario de fotos recomendadas */}
                <div className="bg-[#121212]/60 p-2.5 rounded-lg border border-white/5 space-y-1.5">
                  <span className="text-[10px] text-[#D4AF37] font-semibold flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Fotos sugeridas de inmuebles en Costa Rica:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED_PHOTOS.map((sp) => (
                      <button
                        key={sp.label}
                        type="button"
                        onClick={() => handleAddGalleryImage(sp.url)}
                        disabled={galleryImages.length >= MAX_PROPERTY_IMAGES}
                        className="text-[10px] bg-white/5 hover:bg-[#D4AF37]/20 disabled:opacity-40 text-white/80 hover:text-[#D4AF37] border border-white/10 px-2 py-1 rounded transition cursor-pointer flex items-center gap-1"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gestión táctil y responsiva de galería con controles siempre accesibles */}
                {galleryImages.length > 0 ? (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between text-xs px-0.5">
                      <span className="font-semibold text-white/90 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Fotos en la galería ({galleryImages.length} de {MAX_PROPERTY_IMAGES}):</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleClearAllGalleryImages}
                        className="text-[11px] text-red-400 hover:text-red-300 active:text-red-200 transition cursor-pointer flex items-center gap-1 py-1 px-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Borrar todas</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-80 overflow-y-auto pr-1 p-1">
                      {galleryImages.map((img, idx) => {
                        const isCover = img === imageUrl;
                        return (
                          <div
                            key={`${img}-${idx}`}
                            className={`group relative rounded-xl overflow-hidden border bg-zinc-950 flex flex-col transition-all shadow-md ${
                              isCover ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/80' : 'border-white/10 hover:border-white/25'
                            }`}
                          >
                            {/* Contenedor de Imagen */}
                            <div className="relative aspect-video w-full overflow-hidden bg-black/60 flex items-center justify-center">
                              <img
                                src={img}
                                alt={`Galería ${idx + 1}`}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80';
                                }}
                              />

                              {/* Número de foto */}
                              <span className="absolute top-1.5 left-1.5 text-[10px] font-mono font-bold bg-black/80 text-white/90 px-1.5 py-0.5 rounded-md border border-white/20 shadow">
                                #{idx + 1}
                              </span>

                              {/* BOTÓN DE BORRAR TÁCTIL (Grandes dimensiones para toque en Android/iOS) */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleRemoveGalleryImage(idx);
                                }}
                                className="absolute top-1.5 right-1.5 w-8 h-8 rounded-lg bg-red-600 hover:bg-red-700 active:scale-90 text-white shadow-lg shadow-red-950/60 flex items-center justify-center cursor-pointer transition z-30 touch-manipulation border border-white/20"
                                title={`Eliminar foto #${idx + 1}`}
                                aria-label={`Eliminar foto #${idx + 1}`}
                              >
                                <Trash2 className="w-4 h-4 text-white" />
                              </button>
                            </div>

                            {/* Barra de acción inferior: Portada y reordenamiento */}
                            <div className="p-1.5 bg-[#121212] flex items-center justify-between gap-1 border-t border-white/5">
                              {isCover ? (
                                <div className="flex-1 py-1 px-1.5 bg-[#D4AF37] text-black font-bold text-[10px] rounded-lg text-center flex items-center justify-center gap-1 shadow">
                                  <span>⭐ Portada</span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setImageUrl(img);
                                  }}
                                  className="flex-1 py-1 px-1.5 bg-white/10 hover:bg-[#D4AF37] hover:text-black active:bg-[#D4AF37] active:text-black text-white/80 font-medium text-[10px] rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 touch-manipulation"
                                >
                                  <span>Hacer Portada</span>
                                </button>
                              )}

                              {/* Botones mover izquierda / derecha */}
                              {galleryImages.length > 1 && (
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMoveImage(idx, idx - 1);
                                    }}
                                    disabled={idx === 0}
                                    className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 disabled:opacity-20 text-white flex items-center justify-center transition cursor-pointer"
                                    title="Mover hacia la izquierda"
                                  >
                                    <ArrowLeft className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMoveImage(idx, idx + 1);
                                    }}
                                    disabled={idx === galleryImages.length - 1}
                                    className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 disabled:opacity-20 text-white flex items-center justify-center transition cursor-pointer"
                                    title="Mover hacia la derecha"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-center space-y-1 mt-2">
                    <p className="text-xs text-white/60">
                      No hay fotos en la galería aún. Sube fotos desde tu dispositivo o ingresa una URL.
                    </p>
                  </div>
                )}

                {/* Mobile-Friendly Quick Save Bar inside tab */}
                <div className="bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-xl p-3 flex flex-col sm:flex-row items-center justify-between gap-2.5 mt-3">
                  <div className="text-[11px] text-white/90 text-center sm:text-left">
                    <span className="font-semibold text-[#D4AF37] block">¿Listo con las fotos de la captación?</span>
                    Guarde sus cambios directamente desde aquí sin necesidad de desplazarse.
                  </div>
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-4 py-2 bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs rounded-xl shadow-md cursor-pointer transition flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Guardar Cambios Ahora</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: LOCALIZACIÓN & PIN EN GOOGLE MAPS */}
          {activeTab === 'location' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-neutral-900/80 border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">Geolocalización & PIN de la Propiedad</h4>
                      <p className="text-xs text-white/50">
                        Capture el PIN exacto con el GPS de su teléfono o dispositivo, o busque visualmente en el mapa para publicar en la web.
                      </p>
                    </div>
                  </div>
                </div>

                <LocationPinPicker
                  value={locationCoords}
                  onChange={(coords) => {
                    setLocationCoords(coords);
                    if (coords.zone) setZone(coords.zone);
                    if (coords.provincia) setProvincia(coords.provincia);
                    if (coords.canton) setCanton(coords.canton);
                    if (coords.distrito) setDistrito(coords.distrito);
                    if (coords.address) setLocation(coords.address);
                  }}
                  defaultLocationName={location}
                />
              </div>

              {/* Botón rápido para guardar */}
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  form="form-captation-edit"
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-lg flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Guardar Ubicación & Cambios</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: PROPIETARIO O CORREDOR COMPARTIDO (COLEGAJE 50/50, etc.) */}
          {activeTab === 'owner' && (
            <div className="space-y-4">
              <div className="bg-red-950/20 border border-red-500/30 p-3 rounded-xl flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="text-[11px] text-red-200/90 leading-relaxed">
                  <strong>Expediente Confidencial de Corretaje:</strong> Configure si la captación es
                  directa con el propietario o compartida con un corredor colega en esquema de 50/50 u otro porcentaje pactado.
                </div>
              </div>

              {/* Selector de Esquema Comercial (3 Esquemas Principales + Desarrollador) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setTipoCaptacion('DIRECTA')}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                    tipoCaptacion === 'DIRECTA'
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white ring-1 ring-[#D4AF37]'
                      : 'border-white/10 bg-white/[0.02] text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span className="font-bold text-xs">⭐ Captación Propia</span>
                  </div>
                  <span className="text-[10px] text-white/40">100% Comisión {agencyBrandName}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTipoCaptacion('COMPARTIDA_CORREDOR')}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                    tipoCaptacion === 'COMPARTIDA_CORREDOR'
                      ? 'border-[#00FF88] bg-[#00FF88]/15 text-white ring-1 ring-[#00FF88]'
                      : 'border-white/10 bg-white/[0.02] text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Handshake className="w-3.5 h-3.5 text-[#00FF88]" />
                    <span className="font-bold text-xs">🤝 Colegaje Directo</span>
                  </div>
                  <span className="text-[10px] text-white/40">Con Corredor Asociado</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTipoCaptacion('INTERMEDIACION_TERCEROS')}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                    tipoCaptacion === 'INTERMEDIACION_TERCEROS'
                      ? 'border-purple-400 bg-purple-500/15 text-white ring-1 ring-purple-400'
                      : 'border-white/10 bg-white/[0.02] text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-purple-400" />
                    <span className="font-bold text-xs">🌐 Con Terceros</span>
                  </div>
                  <span className="text-[10px] text-white/40">Colega + Tercero Asociado</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTipoCaptacion('DESARROLLADOR')}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                    tipoCaptacion === 'DESARROLLADOR'
                      ? 'border-blue-400 bg-blue-500/15 text-white ring-1 ring-blue-400'
                      : 'border-white/10 bg-white/[0.02] text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-blue-400" />
                    <span className="font-bold text-xs">🏗️ Desarrollador</span>
                  </div>
                  <span className="text-[10px] text-white/40">Proyecto o Constructora</span>
                </button>
              </div>

              {/* RENDERIZADO SEGÚN ESQUEMA SELECCIONADO */}
              {tipoCaptacion === 'COMPARTIDA_CORREDOR' ? (
                <div className="space-y-3">
                  <SharedBrokerageManager
                    brokers={corredoresCompartidos}
                    onChangeBrokers={(updated) => {
                      setCorredoresCompartidos(updated);
                      if (updated.length > 1) {
                        setNombreCorredorColega(updated[1].nombre || '');
                        setEmpresaCorredorColega(updated[1].empresa || '');
                        setTelefonoCorredorColega(updated[1].telefono || '');
                        setEmailCorredorColega(updated[1].email || '');
                        setPorcentajeCompartido(String(updated[1].porcentajeComision || 50));
                      }
                    }}
                    propertyPriceUsd={priceUsd}
                    propertyRentUsd={Number(rentPriceInput) || 0}
                    propertyOperation={operation}
                    totalCommissionPct={comisionTotalPct}
                    agencyBrandName={settings.agencyName || 'Terravia Bienes Raíces'}
                    connectedAdvisorName={activeAdvisor.name}
                  />
                </div>
              ) : tipoCaptacion === 'INTERMEDIACION_TERCEROS' ? (
                /* ESQUEMA 3: INTERMEDIACIÓN TRIPARTITA CON SEGUNDO ASOCIADO Y TERCERO */
                <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-purple-400" />
                      Intermediación Tripartita: {agencyBrandName} + Corredor Colega + Tercero Involucrado
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono">
                      Reparto 3 Partes
                    </span>
                  </div>

                  {/* Reparto de Porcentajes Tripartito */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-2.5 rounded-lg bg-black/60 border border-purple-500/20 text-xs">
                    <div>
                      <label className="block text-[10px] text-white/60 mb-1">
                        % {agencyBrandName} (Nuestra Agencia)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={porcentajeNuestraAgencia}
                        onChange={(e) => setPorcentajeNuestraAgencia(e.target.value)}
                        className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-bold text-[#D4AF37] font-mono outline-none focus:border-[#D4AF37]"
                      />
                      <span className="text-[10px] text-[#00FF88] font-mono mt-0.5 block">
                        ${triAgencyShareUsd.toLocaleString()} USD (≈ ₡{triAgencyShareCrc.toLocaleString()})
                      </span>
                    </div>

                    <div>
                      <label className="block text-[10px] text-white/60 mb-1">
                        % Corredor Colega Asociado
                      </label>
                      <input
                        type="number"
                        disabled
                        value={numColegaTriPct}
                        className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-bold text-white font-mono opacity-80"
                      />
                      <span className="text-[10px] text-white/60 font-mono mt-0.5 block">
                        ${triColegaShareUsd.toLocaleString()} USD (≈ ₡{triColegaShareCrc.toLocaleString()})
                      </span>
                    </div>

                    <div>
                      <label className="block text-[10px] text-white/60 mb-1">
                        % Tercero Involucrado
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={porcentajeTercero}
                        onChange={(e) => setPorcentajeTercero(e.target.value)}
                        className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-bold text-purple-300 font-mono outline-none focus:border-purple-400"
                      />
                      <span className="text-[10px] text-purple-300 font-mono mt-0.5 block">
                        ${triTerceroShareUsd.toLocaleString()} USD (≈ ₡{triTerceroShareCrc.toLocaleString()})
                      </span>
                    </div>
                  </div>

                  {/* Ficha del Colega Asociado */}
                  <div className="p-2.5 rounded-lg bg-black/40 border border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#00FF88] flex items-center gap-1">
                        <Handshake className="w-3.5 h-3.5" />
                        1. Corredor Colega Asociado (Segundo Asociado)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPickerTarget('COLEGA');
                          setIsPickerOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#00FF88]/20 hover:bg-[#00FF88]/30 text-[#00FF88] text-[10px] font-bold border border-[#00FF88]/40 flex items-center gap-1 transition cursor-pointer"
                      >
                        <Users className="w-3 h-3" />
                        <span>⚡ Cargar del Directorio</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-white/50 mb-0.5">Nombre Colega *</label>
                        <input
                          type="text"
                          required={tipoCaptacion === 'INTERMEDIACION_TERCEROS'}
                          placeholder="Nombre del corredor colega"
                          value={nombreCorredorColega}
                          onChange={(e) => setNombreCorredorColega(e.target.value)}
                          className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-[#00FF88]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-white/50 mb-0.5">Inmobiliaria / Franquicia</label>
                        <input
                          type="text"
                          placeholder="Ej: Keller Williams, RE/MAX, Independiente"
                          value={empresaCorredorColega}
                          onChange={(e) => setEmpresaCorredorColega(e.target.value)}
                          className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-[#00FF88]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-white/50 mb-0.5">Teléfono / WhatsApp *</label>
                        <input
                          type="tel"
                          required={tipoCaptacion === 'INTERMEDIACION_TERCEROS'}
                          placeholder="+506 8888-0000"
                          value={telefonoCorredorColega}
                          onChange={(e) => setTelefonoCorredorColega(e.target.value)}
                          className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-mono text-white outline-none focus:border-[#00FF88]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-white/50 mb-0.5">Correo Electrónico</label>
                        <input
                          type="email"
                          placeholder="colega@inmobiliaria.cr"
                          value={emailCorredorColega}
                          onChange={(e) => setEmailCorredorColega(e.target.value)}
                          className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-[#00FF88]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Ficha del Tercero Involucrado */}
                  <div className="p-2.5 rounded-lg bg-black/40 border border-purple-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-purple-300 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        2. Tercero Involucrado (Dueño directo / Broker con Inventario)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPickerTarget('TERCERO');
                          setIsPickerOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-[10px] font-bold border border-purple-500/40 flex items-center gap-1 transition cursor-pointer"
                      >
                        <Users className="w-3 h-3" />
                        <span>⚡ Cargar del Directorio</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-white/50 mb-0.5">Nombre del Tercero *</label>
                        <input
                          type="text"
                          required={tipoCaptacion === 'INTERMEDIACION_TERCEROS'}
                          placeholder="Ej: Don Carlos Arguedas"
                          value={nombreTercero}
                          onChange={(e) => setNombreTercero(e.target.value)}
                          className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-purple-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-white/50 mb-0.5">Empresa / Origen del Tercero</label>
                        <input
                          type="text"
                          placeholder="Ej: Dueño directo, Inmobiliaria aliada"
                          value={empresaTercero}
                          onChange={(e) => setEmpresaTercero(e.target.value)}
                          className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-purple-400"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-white/50 mb-0.5">Teléfono / WhatsApp Tercero *</label>
                        <input
                          type="tel"
                          required={tipoCaptacion === 'INTERMEDIACION_TERCEROS'}
                          placeholder="+506 8888-0000"
                          value={telefonoTercero}
                          onChange={(e) => setTelefonoTercero(e.target.value)}
                          className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-mono text-white outline-none focus:border-purple-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-white/50 mb-0.5">Correo Electrónico Tercero</label>
                        <input
                          type="email"
                          placeholder="tercero@inmuebles.cr"
                          value={emailTercero}
                          onChange={(e) => setEmailTercero(e.target.value)}
                          className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-purple-400"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Ajuste de Comisión Simple (Directa o Desarrollador) */
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                        Comisión Pactada (%)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.5"
                          value={ownerComision}
                          onChange={(e) => setOwnerComision(e.target.value)}
                          className="w-28 bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-[#D4AF37] font-bold font-mono focus:outline-none focus:border-[#D4AF37]"
                        />
                        <span className="text-xs text-white/60 font-semibold">% honorarios éxito</span>
                      </div>
                    </div>
                  </div>

                  {/* Cálculo en Vivo de Honorarios */}
                  <div className="p-2.5 rounded-lg bg-black border border-white/10 text-[11px] space-y-1">
                    <div className="flex justify-between text-white/60">
                      <span>Comisión Total ({comisionTotalPct}%):</span>
                      <span className="font-mono font-bold text-white">
                        ${totalComisionMontoUsd.toLocaleString()} USD (≈ ₡{totalComisionMontoCrc.toLocaleString()})
                      </span>
                    </div>
                    <div className="flex justify-between text-[#D4AF37]">
                      <span>Honorarios Netos {settings.agencyName || 'Agencia'} (100%):</span>
                      <span className="font-mono font-bold">
                        ${totalComisionMontoUsd.toLocaleString()} USD (≈ ₡{totalComisionMontoCrc.toLocaleString()})
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* DATOS DEL PROPIETARIO REGISTRADO */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-white/70 font-semibold block">
                    {tipoCaptacion === 'COMPARTIDA_CORREDOR' || tipoCaptacion === 'INTERMEDIACION_TERCEROS'
                      ? 'Datos del Propietario (Opcional si es a través de colega/tercero):'
                      : 'Datos del Propietario:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerTarget('PROPIETARIO');
                      setIsPickerOpen(true);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#D4AF37] text-[10px] font-medium border border-white/10 flex items-center gap-1 transition cursor-pointer"
                  >
                    <Users className="w-3 h-3" />
                    <span>⚡ Cargar Propietario</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      Nombre del Propietario *
                    </label>
                    <input
                      type="text"
                      required={tipoCaptacion !== 'COMPARTIDA_CORREDOR'}
                      value={ownerNombre}
                      onChange={(e) => setOwnerNombre(e.target.value)}
                      placeholder="Ej. Ing. Carlos Alvarado Mora"
                      className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      Cédula / Céd. Jurídica
                    </label>
                    <input
                      type="text"
                      value={ownerCedula}
                      onChange={(e) => setOwnerCedula(e.target.value)}
                      placeholder="Ej. 1-0892-0451 o 3-101-998822"
                      className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      Teléfono del Propietario *
                    </label>
                    <input
                      type="tel"
                      required={tipoCaptacion !== 'COMPARTIDA_CORREDOR'}
                      value={ownerTelefono}
                      onChange={(e) => setOwnerTelefono(e.target.value)}
                      placeholder="+506 8888-0000"
                      className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      Correo del Propietario
                    </label>
                    <input
                      type="email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder="propietario@correo.cr"
                      className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-white/50 mb-1">
                    Tipo de Contrato Inmobiliario
                  </label>
                  <select
                    value={ownerContrato}
                    onChange={(e) => setOwnerContrato(e.target.value as any)}
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="EXCLUSIVA">Contrato de Exclusiva {agencyBrandName} (5% - 6%)</option>
                    <option value="MLS_COMPARTIDA">Colegaje MLS Compartido (50/50)</option>
                    <option value="ABIERTA">Corretaje Abierto sin Exclusividad</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-white/50 mb-1">
                    Notas Confidenciales de Negociación
                  </label>
                  <textarea
                    rows={2}
                    value={ownerNotas}
                    onChange={(e) => setOwnerNotas(e.target.value)}
                    placeholder="Instrucciones especiales sobre visitas, llaves o comisiones..."
                    className="w-full bg-[#121212] border border-white/10 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37] resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: DOCUMENTOS LEGALES & EXPEDIENTE DE LA PROPIEDAD */}
          {activeTab === 'documents' && (
            <div className="space-y-4">
              {/* Encabezado y Explicación */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-500/10 via-[#0A0A0A] to-[#0A0A0A] border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>Expediente Legal & Documentos de la Propiedad</span>
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30 font-mono">
                        {legalDocuments.length} adjuntos
                      </span>
                    </h3>
                    <p className="text-[10px] text-white/60">
                      Sube planos catastrados, estudios de registro, contratos de corretaje, carta de agua o uso de suelo en PDF, JPG o PNG.
                    </p>
                  </div>
                </div>
              </div>

              {/* Formulario Rápido de Subida de Documento */}
              <div className="p-4 rounded-xl bg-[#0D0D0D] border border-white/10 space-y-3">
                <h4 className="text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Subir Nuevo Documento Legal al Expediente</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      Tipo de Documento Oficial *
                    </label>
                    <select
                      value={docTypeToUpload}
                      onChange={(e) => {
                        const newType = e.target.value;
                        setDocTypeToUpload(newType);
                        if (!docNameToUpload || docNameToUpload === 'Plano Catastrado visado oficial') {
                          if (newType === 'PLANO_CATASTRADO') setDocNameToUpload('Plano Catastrado visado oficial');
                          else if (newType === 'ESTUDIO_REGISTRO') setDocNameToUpload('Estudio de Registro / Certificación Literal');
                          else if (newType === 'DISPONIBILIDAD_AGUA') setDocNameToUpload('Carta Disponibilidad de Agua (AyA / ASADA)');
                          else if (newType === 'USO_SUELO') setDocNameToUpload('Certificado de Uso de Suelo Municipal');
                          else if (newType === 'CONTRATO_CORRETAJE') setDocNameToUpload('Contrato de Corretaje Inmobiliario');
                          else if (newType === 'OPCION_COMPRAVENTA') setDocNameToUpload('Opción de Compraventa Notarial');
                          else if (newType === 'CEDULA_IDENTIDAD') setDocNameToUpload('Cédula de Identidad del Propietario');
                          else setDocNameToUpload('Documento Pericial / Legal');
                        }
                      }}
                      className="w-full bg-[#141414] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="PLANO_CATASTRADO">📐 Plano Catastrado Oficial</option>
                      <option value="ESTUDIO_REGISTRO">🏛️ Estudio de Registro / Certificación Literal</option>
                      <option value="DISPONIBILIDAD_AGUA">💧 Disponibilidad de Agua / CNFL</option>
                      <option value="USO_SUELO">📜 Uso de Suelo Municipal</option>
                      <option value="CONTRATO_CORRETAJE">🤝 Contrato de Corretaje / Exclusiva</option>
                      <option value="OPCION_COMPRAVENTA">📝 Opción de Compraventa / Oferta</option>
                      <option value="CEDULA_IDENTIDAD">🪪 Cédula de Identidad / Jurídica</option>
                      <option value="OTRO">📁 Otro Documento Legal</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      Nombre o Identificador del Documento *
                    </label>
                    <input
                      type="text"
                      value={docNameToUpload}
                      onChange={(e) => setDocNameToUpload(e.target.value)}
                      placeholder="Ej. Plano Catastrado visado 2025"
                      className="w-full bg-[#141414] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      Estado de Verificación
                    </label>
                    <select
                      value={docStatusToUpload}
                      onChange={(e) => setDocStatusToUpload(e.target.value as any)}
                      className="w-full bg-[#141414] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="VERIFICADO">✅ Verificado (Al día y revisado)</option>
                      <option value="EN_REVISION">⏳ En Revisión (En trámite notarial)</option>
                      <option value="PENDIENTE">⚠️ Pendiente (Por aportar)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-white/50 mb-1">
                      Seleccionar Archivo(s) (PDF, Imagen, Word)
                    </label>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,image/*,.doc,.docx"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          const files = Array.from(e.target.files);
                          setDocFileToUpload(files[0]);
                          setDocFilesToUpload(files);
                          setDocUploadError(null);
                          if (!docNameToUpload.trim() || docNameToUpload === 'Plano Catastrado visado oficial') {
                            setDocNameToUpload(files[0].name.replace(/\.[^/.]+$/, ''));
                          }
                        }
                      }}
                      className="w-full text-xs text-white/80 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#D4AF37]/15 file:text-[#D4AF37] hover:file:bg-[#D4AF37]/25 cursor-pointer"
                    />
                    {docFilesToUpload.length > 1 && (
                      <span className="text-[10px] text-emerald-400 block mt-1">
                        {docFilesToUpload.length} archivos seleccionados para añadir al expediente en lote.
                      </span>
                    )}
                  </div>
                </div>

                {docUploadError && (
                  <p className="text-[11px] text-rose-400 flex items-center gap-1.5 bg-rose-500/10 p-2 rounded-lg border border-rose-500/20">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{docUploadError}</span>
                  </p>
                )}

                <button
                  type="button"
                  disabled={isUploadingDoc || (!docFileToUpload && docFilesToUpload.length === 0)}
                  onClick={async () => {
                    const filesToProcess = docFilesToUpload.length > 0 ? docFilesToUpload : (docFileToUpload ? [docFileToUpload] : []);
                    if (filesToProcess.length === 0) {
                      setDocUploadError('Por favor selecciona un archivo PDF o imagen.');
                      return;
                    }
                    setIsUploadingDoc(true);
                    setDocUploadError(null);
                    try {
                      const newDocsToAdd: LegalDocument[] = [];
                      for (let i = 0; i < filesToProcess.length; i++) {
                        const file = filesToProcess[i];
                        const res = await uploadPropertyDocumentFile(file, docTypeToUpload, property.ref);
                        const suffix = filesToProcess.length > 1 ? ` (${i + 1}/${filesToProcess.length})` : '';
                        const docTitle = docNameToUpload.trim() ? `${docNameToUpload.trim()}${suffix}` : file.name;

                        newDocsToAdd.push({
                          id: `doc-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
                          name: docTitle,
                          code: `EXP-${(property.ref || '101').replace(/\D/g, '')}${suffix ? `-${i + 1}` : ''}`,
                          authority: 'Documento Cargado en CRM',
                          date: new Date().toLocaleDateString('es-CR'),
                          status: docStatusToUpload,
                          description: `Documento legal vinculado a la propiedad ${property.ref}`,
                          tipoDocumento: docTypeToUpload as any,
                          fileUrl: res.url,
                          pdfUrl: res.url?.endsWith('.pdf') ? res.url : undefined,
                          sizeKb: res.sizeKb,
                          uploadedAt: new Date().toISOString(),
                        });
                      }

                      setLegalDocuments((prev) => {
                        let next = [...prev];
                        for (const newDoc of newDocsToAdd) {
                          const mockIdx = next.findIndex(
                            (d) => d.tipoDocumento === newDoc.tipoDocumento && !d.fileUrl && !d.driveUrl
                          );
                          if (mockIdx >= 0) {
                            next[mockIdx] = { ...next[mockIdx], ...newDoc };
                          } else {
                            next.push(newDoc);
                          }
                        }
                        return next;
                      });

                      setDocFileToUpload(null);
                      setDocFilesToUpload([]);
                      setDocNameToUpload('');
                    } catch (uploadErr: any) {
                      console.error('Error subiendo documento:', uploadErr);
                      setDocUploadError(uploadErr?.message || 'Error al subir el archivo');
                    } finally {
                      setIsUploadingDoc(false);
                    }
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-sm active:scale-[0.99]"
                >
                  {isUploadingDoc ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Subiendo y procesando documento...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Subir y Añadir Documento al Expediente</span>
                    </>
                  )}
                </button>
              </div>

              {/* Lista de Documentos del Expediente */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-white/80 flex items-center justify-between">
                  <span>Documentos Registrados ({legalDocuments.length})</span>
                  <span className="text-[10px] text-white/40 font-mono">Al guardar se conservan en disco</span>
                </h4>

                {legalDocuments.length === 0 ? (
                  <div className="text-center py-8 px-4 rounded-xl bg-white/[0.02] border border-dashed border-white/10 text-white/40 text-xs">
                    No hay documentos legales adjuntos aún. Selecciona un archivo arriba para comenzar.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {legalDocuments.map((doc, idx) => (
                      <div
                        key={doc.id || idx}
                        className="p-3 rounded-xl bg-[#121212] border border-white/10 flex items-center justify-between gap-3 hover:border-white/20 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#D4AF37] shrink-0">
                            {doc.fileUrl?.endsWith('.pdf') || doc.pdfUrl ? (
                              <FileText className="w-4 h-4 text-rose-400" />
                            ) : (
                              <File className="w-4 h-4 text-emerald-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-white truncate">
                                {doc.name}
                              </span>
                              <span
                                className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider shrink-0 ${
                                  doc.status === 'VERIFICADO'
                                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                    : doc.status === 'EN_REVISION'
                                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                    : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                }`}
                              >
                                {doc.status || 'VERIFICADO'}
                              </span>
                            </div>
                            <p className="text-[10px] text-white/50 truncate">
                              {doc.code ? `${doc.code} • ` : ''}{doc.date || 'Reciente'} {doc.sizeKb ? `• ${doc.sizeKb} KB` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Botones de Orden */}
                          <div className="flex items-center gap-0.5 border-r border-white/10 pr-1.5 mr-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                setLegalDocuments((prev) => {
                                  const next = [...prev];
                                  const [moved] = next.splice(idx, 1);
                                  next.splice(idx - 1, 0, moved);
                                  return next;
                                });
                              }}
                              className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-20 text-white/60 hover:text-white transition cursor-pointer"
                              title="Subir en el orden"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === legalDocuments.length - 1}
                              onClick={() => {
                                setLegalDocuments((prev) => {
                                  const next = [...prev];
                                  const [moved] = next.splice(idx, 1);
                                  next.splice(idx + 1, 0, moved);
                                  return next;
                                });
                              }}
                              className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-20 text-white/60 hover:text-white transition cursor-pointer"
                              title="Bajar en el orden"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>

                          {(doc.fileUrl || doc.pdfUrl || doc.driveUrl) && (
                            <a
                              href={doc.fileUrl || doc.pdfUrl || doc.driveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white transition flex items-center gap-1 text-[11px]"
                              title="Ver o descargar documento"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Ver</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`¿Deseas remover el documento "${doc.name}" de esta captación?`)) {
                                setLegalDocuments((prev) => prev.filter((_, i) => i !== idx));
                              }
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                            title="Eliminar documento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          </div>

          {/* Footer Save & Delete Buttons - Sticky and always accessible */}
          <div className="flex flex-wrap sm:flex-nowrap gap-2.5 p-3.5 sm:p-4 border-t border-white/10 bg-[#0A0A0A] shrink-0 sticky bottom-0 z-30 shadow-[0_-8px_20px_rgba(0,0,0,0.85)]">
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`¿Está seguro de eliminar permanentemente la propiedad "${property.title}" (${property.ref})?`)) {
                    onDelete(property);
                    onClose();
                  }
                }}
                className="py-3 px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 font-bold transition cursor-pointer text-xs flex items-center justify-center gap-1.5 shrink-0"
                title="Eliminar esta captación"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Eliminar</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSafeClose}
              className="flex-1 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white/70 font-medium transition cursor-pointer text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-50 text-[#050505] font-bold text-xs uppercase tracking-wider transition shadow-[0_0_20px_rgba(212,175,55,0.3)] cursor-pointer flex items-center justify-center gap-1.5"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Guardando Fotos...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Guardar Modificaciones
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <DirectoryContactPickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        clients={clients}
        filterRole={
          pickerTarget === 'COLEGA'
            ? 'CORREDOR'
            : pickerTarget === 'PROPIETARIO'
            ? 'PROPIETARIO'
            : undefined
        }
        title={
          pickerTarget === 'COLEGA'
            ? 'Seleccionar Corredor Colega Asociado'
            : pickerTarget === 'TERCERO'
            ? 'Seleccionar Tercero Involucrado'
            : 'Seleccionar Propietario del Directorio'
        }
        onSelectContact={(contact: ClientRecord) => {
          const company =
            contact.empresa ||
            contact.empresaAsesor ||
            contact.colegajeAgencia ||
            (contact as any).inmobiliaria ||
            contact.notas ||
            '';

          if (pickerTarget === 'COLEGA') {
            setCorredorAsociadoId(contact.id);
            setNombreCorredorColega(contact.nombre);
            setEmpresaCorredorColega(company);
            setTelefonoCorredorColega(contact.telefono);
            setEmailCorredorColega(contact.email || '');
            if (contact.colegajeComisionPct && tipoCaptacion === 'COMPARTIDA_CORREDOR') {
              setPorcentajeCompartido(String(contact.colegajeComisionPct));
            }
          } else if (pickerTarget === 'TERCERO') {
            setTerceroAsociadoId(contact.id);
            setNombreTercero(contact.nombre);
            setEmpresaTercero(company);
            setTelefonoTercero(contact.telefono);
            setEmailTercero(contact.email || '');
          } else if (pickerTarget === 'PROPIETARIO') {
            setOwnerNombre(contact.nombre);
            setOwnerTelefono(contact.telefono);
            setOwnerEmail(contact.email || '');
            setOwnerNotas(contact.notas || '');
          }
        }}
      />
    </div>
  );
};
