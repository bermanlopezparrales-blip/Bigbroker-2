import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Building,
  CheckCircle2,
  DollarSign,
  Image as ImageIcon,
  Plus,
  Trash2,
  Sparkles,
  Users,
  Handshake,
  UserCheck,
  Building2,
  RefreshCw,
  Calculator,
  Check,
  Bell,
  Video,
  Youtube,
  Play,
  Smartphone,
  FolderOpen,
  Loader2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Lock,
  Globe,
  Link2,
  ExternalLink,
  FileText,
  File,
  Upload,
} from 'lucide-react';
import { Property, PropertyCategory, PropertyOperation, PropertyCommercialModality, PropertyFinancingConditions, LegalDocument } from '../../types';
import { calculateCostaRicaCashFormalization } from '../../utils/costaRicaClosingCosts';
import { CrmBankFinancingConfigSection } from './CrmBankFinancingConfigSection';
import {
  findBankRateByCode,
  normalizeFinancingConditions,
} from '../../utils/bankFinancingUtils';
import { uploadPropertyDocumentFile } from '../../services/propertyDocumentsService';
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
import { processAutomatedAlertsForNewProperty } from '../../services/clientAlertsService';
import { getLocalClients } from '../../services/clientDirectory';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import { isTitularUser, resolveUserAgentId } from '../../utils/crmPermissions';
import { DEFAULT_AGENTS } from '../../services/agencySettingsService';
import { LocationPinPicker, LocationCoordinates } from '../common/LocationPinPicker';
import { CostaRicaGeoSelector } from '../common/CostaRicaGeoSelector';
import { sanitizePropertyGeography } from '../../data/costaRicaGeography';
import {
  translatePropertyTitleToEnglish,
  translatePropertyDescriptionToEnglish,
} from '../../utils/propertyLocalization';
import { DirectoryContactPickerModal } from './DirectoryContactPickerModal';
import { syncPropertyWithDirectoryBrokers } from '../../services/crmFollowUpService';
import { ClientRecord } from '../../types';

interface NewCaptationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProperty: (newProp: Property) => void;
  initialPrivateMode?: boolean;
  clients?: ClientRecord[];
}

const MAX_PROPERTY_IMAGES = 20;

const DEFAULT_PRESET_IMAGES = [
  'https://lh3.googleusercontent.com/aida-public/AB6AXuCVuPpR4VCsKolZQ0hrbwXfH-P8aHv1YpADxbzKhLD46sF-Ahu3Xs_vltU8bIuEdEDzm0R5B0rZnR25h_n2RQQinZ6KupXYaw7LX0WmVhNlU-fyhLyuow-rTpthv4MkR0GRLWKoReqzdhMHSopO0k-eARZ9dUIgh4bOeAgb3q9AiTb7i5VyyeZyLQ2wFyuvCAeGkBD9lFEl9nnlexJwHQ3FPIjL5DwKrktbN5kNHoHNfge7HEfzWO93',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuBylfqjAMGK-uVggjfyLZPUPOm2zA_lsfWzXNs7PPuWMU0mm_6TlA89Xboepvy_RWxHvDoACvQWsHx5-xjAFETGpB3QUcz7nttZeK6LRQNYP9kZIqGokTQQSiFC5elanUvImn-HLJPIvD4KMGJ-i3QiIATVAz-7SPLxhbRUNuZj9XKPNq7stxi-76usopsy81qrPHvKLeqD8JAkgIM1LsMzRDJB8eBq8GZloOUM3rF7EwkFElGXpsA0',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuBcukEQ462-JNUersN8Xc2JMKrFS8sAmrfHba4HXY4auy2lTQJaCHKSrzk1YNeZhP3YMwlRtlZ86JyadIlsIIHjDLp_rRIqlYs83W1B9NHNM0TEwJ7SCvfNq99ZO8NdItbPHvb-avDj28AwSLg6fgnTo23rIFQgF6iwv1npPakb2a5FpRlYFjheIJt3apRXA8iiX4l83MFvT3uXhV7mPoZMZvhB5ZXf_5avznRtEjQBQ8Ot77L_cHcv',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuCJUpJF73rpGF1itFsF5Zd2Ne6ThQgH2qM8bdvb9rOOLH5W__zWFVDdfngDIPxfbANVcvJAUIqGozDzxqkxrplow04hfxr0t2O17mZLLocmxw84ZjAcPky39cSk43S_lwt9suIFZVvXVi-3tYimmAwBeM92CCGbNF0k9aduz4MElvyah2sX7Rtgm_bk9lPpcDrm3KjTENjw2wT-buXOzrUEA4nzgvNIvK9A3e-fgD-0BEAuinJryydx',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuCF5ymOZG9t8L_pRdwpQ2p67RmzOAJbmaosNIpOGZxAUJ7tniNEmjeTU284GAZwe82vw5ReGJMntBiP5GpzSYC6_FQClw-5OrHQyYWyAcsLrdpQkhqlreyHMiOoykDi7ZuL_sFCt-IrUHnG9h5q34HMUbW9LGCmrXG7dm1_C10uBQRYyZXFq12FdWv6AcFL876Bn6kgNUsKkmeqCglT16bcqPbr8ANulQVkzsfDgYzgJgk3PRHqfvhA',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDFoJq9r-T31J2P4K39W49u71w0d7v1p9A1DxbzKhLD46sF-Ahu3Xs_vltU8bIuEdEDzm0R5B0rZnR25h_n2RQQinZ6KupXYaw7LX0WmVhNlU-fyhLyuow-rTpthv4MkR0GRLWKoReqzdhMHSopO0k-eARZ9dUIgh4bOeAgb3q9AiTb7i5VyyeZyLQ2wFyuvCAeGkBD9lFEl9nnlexJwHQ3FPIjL5DwKrktbN5kNHoHNfge7HEfzWO93',
];

export const NewCaptationModal: React.FC<NewCaptationModalProps> = ({
  isOpen,
  onClose,
  onAddProperty,
  initialPrivateMode = false,
  clients,
}) => {
  const { settings } = useAgencySettings();
  const { user } = useAuth();
  const isTitular = isTitularUser(user, settings);
  const currentUserAgentId = resolveUserAgentId(user, settings);
  const agencyBrandName = settings?.agencyName || 'Terravia Bienes Raíces';
  const availableAgents =
    settings?.agents && settings.agents.length > 0
      ? settings.agents.filter((a) => a.active !== false)
      : DEFAULT_AGENTS;

  const [selectedAdvisorId, setSelectedAdvisorId] = useState<string>(() => {
    if (!isTitular && currentUserAgentId) return currentUserAgentId;
    const primary = availableAgents.find((a) => a.isPrimary) || availableAgents[0];
    return primary?.id || availableAgents[0]?.id || 'agent-director';
  });

  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('Santa Ana, San José');
  const [zone, setZone] = useState('Santa Ana / Pozos');
  const [category, setCategory] = useState<PropertyCategory>('Casa');
  const [operation, setOperation] = useState<'VENTA' | 'ALQUILER' | 'VENTA / ALQUILER'>('VENTA');
  const [modalidadComercial, setModalidadComercial] = useState<PropertyCommercialModality>('COMPRA_FINANCIAMIENTO');
  const [aceptaFinanciamiento, setAceptaFinanciamiento] = useState<boolean>(true);

  // Coordenadas geográficas y PIN de Google Maps / GPS
  const [locationCoords, setLocationCoords] = useState<LocationCoordinates>({
    lat: 9.9326,
    lng: -84.1826,
    zoom: 15,
    address: 'Santa Ana, San José',
    googleMapsUrl: 'https://www.google.com/maps?q=9.9326,-84.1826',
    wazeUrl: 'https://waze.com/ul?ll=9.9326,-84.1826&navigate=yes',
  });

  // Currency & Prices - String states to allow deleting without sticky zero!
  const [currency, setCurrency] = useState<'USD' | 'CRC'>('USD');
  const [priceInput, setPriceInput] = useState<string>('385000');
  const [rentPriceInput, setRentPriceInput] = useState<string>('');
  const [exchangeRate, setExchangeRate] = useState<number>(515);
  const [publicarAmbasMonedas, setPublicarAmbasMonedas] = useState<boolean>(true);

  // Specifications - String states so user can backspace completely
  const [bedrooms, setBedrooms] = useState<string>('3');
  const [bathrooms, setBathrooms] = useState<string>('3.5');
  const [propertyTypeStyle, setPropertyTypeStyle] = useState<'CONDOMINIO' | 'FUERA_DE_CONDOMINIO' | 'TORRE' | 'LOTE_PURO' | 'LOTE_CON_ESTRUCTURAS'>('CONDOMINIO');
  const [parking, setParking] = useState<string>('2');
  const [cuotaCondominalUsd, setCuotaCondominalUsd] = useState<string>('');
  const [constructionM2, setConstructionM2] = useState<string>('');
  const [lotM2, setLotM2] = useState<string>('');

  const [provincia, setProvincia] = useState('San José');
  const [canton, setCanton] = useState('Santa Ana');
  const [distrito, setDistrito] = useState('Pozos');
  const [bancoFinanciamiento, setBancoFinanciamiento] = useState('TODOS');
  const [condicionesFinanciamiento, setCondicionesFinanciamiento] = useState<PropertyFinancingConditions>(() =>
    normalizeFinancingConditions(undefined, 'TODOS')
  );
  const [hasCfia, setHasCfia] = useState(true);
  const [hasRegistry, setHasRegistry] = useState(true);
  const [hasWater, setHasWater] = useState(true);
  const [autoAlertClients, setAutoAlertClients] = useState(true);
  const [description, setDescription] = useState<string>('');

  // Legal Documents state
  const [legalDocuments, setLegalDocuments] = useState<LegalDocument[]>([]);
  const [isUploadingLegalDoc, setIsUploadingLegalDoc] = useState<boolean>(false);
  const [legalDocType, setLegalDocType] = useState<string>('PLANO_CATASTRADO');
  const [legalDocName, setLegalDocName] = useState<string>('Plano Catastrado visado oficial');
  const [legalDocFile, setLegalDocFile] = useState<File | null>(null);
  const [legalDocStatus, setLegalDocStatus] = useState<'VERIFICADO' | 'EN_REVISION' | 'PENDIENTE'>('VERIFICADO');
  const [legalDocError, setLegalDocError] = useState<string | null>(null);

  const handleUploadLegalDocument = async () => {
    if (!legalDocFile) {
      setLegalDocError('Seleccione un archivo (PDF, Word o Imagen)');
      return;
    }
    setLegalDocError(null);
    setIsUploadingLegalDoc(true);
    try {
      const res = await uploadPropertyDocumentFile(
        legalDocFile,
        legalDocType,
        'NUEVA_CAPTACION'
      );
      const newDoc: LegalDocument = {
        id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: legalDocName.trim() || legalDocFile.name,
        code: `EXP-${Date.now().toString().slice(-4)}`,
        authority: 'Documento Cargado en CRM',
        date: new Date().toLocaleDateString('es-CR'),
        status: legalDocStatus,
        description: 'Documento legal adjunto al expediente de captación',
        tipoDocumento: legalDocType as any,
        fileUrl: res.url,
        pdfUrl: res.url?.endsWith('.pdf') ? res.url : undefined,
        sizeKb: res.sizeKb,
        uploadedAt: new Date().toISOString(),
      };
      setLegalDocuments((prev) => [...prev, newDoc]);
      setLegalDocFile(null);
      if (legalDocType === 'PLANO_CATASTRADO') setHasCfia(true);
      if (legalDocType === 'ESTUDIO_REGISTRO') setHasRegistry(true);
      if (legalDocType === 'DISPONIBILIDAD_AGUA') setHasWater(true);
    } catch (err: any) {
      console.error('Error subiendo documento legal:', err);
      setLegalDocError(err?.message || 'Error al subir el documento');
    } finally {
      setIsUploadingLegalDoc(false);
    }
  };

  const handleDeleteLegalDoc = (id: string) => {
    setLegalDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  // Images state (up to 20 images)
  const [imageUrl, setImageUrl] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [newImgUrl, setNewImgUrl] = useState('');

  // Video state
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [videoType, setVideoType] = useState<'youtube' | 'local_upload' | 'file'>('youtube');
  const [videoTitle, setVideoTitle] = useState<string>('Video Tour Oficial');
  const [youtubeInput, setYoutubeInput] = useState<string>('');
  const [isVideoUploading, setIsVideoUploading] = useState<boolean>(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number>(0);
  const [videoSourceTab, setVideoSourceTab] = useState<'pc' | 'library' | 'youtube'>('pc');

  const handleVideoFileSelected = async (file: File) => {
    try {
      setIsVideoUploading(true);
      setVideoUploadProgress(0);
      const res = await uploadVideoFile(file, (pct) => {
        setVideoUploadProgress(pct);
      });
      setVideoUrl(res.url);
      setVideoType('local_upload');
    } catch (err: any) {
      alert(err?.message || 'Error al subir video');
    } finally {
      setIsVideoUploading(false);
    }
  };

  // Commercial model & Owner / Broker shared information (3 Esquemas)
  const [tipoCaptacion, setTipoCaptacion] = useState<'DIRECTA' | 'COMPARTIDA_CORREDOR' | 'INTERMEDIACION_TERCEROS' | 'DESARROLLADOR'>('DIRECTA');
  const [comisionTotalPorcentaje, setComisionTotalPorcentaje] = useState<string>('5');
  const [porcentajeCompartido, setPorcentajeCompartido] = useState<string>('50'); // 50/50 default
  
  // Direct Owner data
  const [ownerNombre, setOwnerNombre] = useState('');
  const [ownerTelefono, setOwnerTelefono] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerCedula, setOwnerCedula] = useState('');
  const [ownerNotas, setOwnerNotas] = useState('');

  // Shared Broker data (Colegaje Directo / Segundo Asociado)
  const [corredorAsociadoId, setCorredorAsociadoId] = useState('');
  const [nombreCorredorColega, setNombreCorredorColega] = useState('');
  const [empresaCorredorColega, setEmpresaCorredorColega] = useState('');
  const [telefonoCorredorColega, setTelefonoCorredorColega] = useState('');
  const [emailCorredorColega, setEmailCorredorColega] = useState('');

  // Tercero Involucrado (Esquema Tripartito)
  const [terceroAsociadoId, setTerceroAsociadoId] = useState('');
  const [nombreTercero, setNombreTercero] = useState('');
  const [empresaTercero, setEmpresaTercero] = useState('');
  const [telefonoTercero, setTelefonoTercero] = useState('');
  const [emailTercero, setEmailTercero] = useState('');
  const [porcentajeTercero, setPorcentajeTercero] = useState<string>('33.34');
  const [porcentajeNuestraAgencia, setPorcentajeNuestraAgencia] = useState<string>('33.33');

  // Contact Picker Modals (Autocarga desde Directorio)
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'COLEGA' | 'TERCERO' | 'PROPIETARIO'>('COLEGA');

  const [isSaving, setIsSaving] = useState(false);

  // Control de Visibilidad (Público Web vs Inventario Privado de Terceros - Solo CRM)
  const [publicarEnWebPublica, setPublicarEnWebPublica] = useState<boolean>(!initialPrivateMode);
  const [restriccionPublicacionNotas, setRestriccionPublicacionNotas] = useState<string>('');

  // Extractor Automático por Enlace (Encuentra24, Facebook, Web de Corredor)
  const [importUrl, setImportUrl] = useState<string>('');
  const [importRawText, setImportRawText] = useState<string>('');
  const [showRawTextHelper, setShowRawTextHelper] = useState<boolean>(false);
  const [isExtractingUrl, setIsExtractingUrl] = useState<boolean>(false);
  const [extractSuccessMsg, setExtractSuccessMsg] = useState<string>('');
  const [extractErrorMsg, setExtractErrorMsg] = useState<string>('');
  const [fuenteImportacion, setFuenteImportacion] = useState<string>('MANUAL');

  const handleExtractFromUrl = async () => {
    if (!importUrl.trim() && !importRawText.trim()) {
      setExtractErrorMsg('Pegue primero el enlace (Encuentra24, Facebook o Web del Corredor) o el texto de la publicación.');
      return;
    }
    setIsExtractingUrl(true);
    setExtractErrorMsg('');
    setExtractSuccessMsg('');

    try {
      const response = await fetch('/api/properties/extract-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: importUrl.trim(),
          rawText: importRawText.trim(),
          downloadImages: true,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'No se pudo extraer la información del enlace.');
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
      if (ext.price) {
        if (ext.operation === 'ALQUILER') {
          setRentPriceInput(String(ext.price));
          setPriceInput(String(ext.price));
        } else {
          setPriceInput(String(ext.price));
        }
      }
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
        setGalleryImages((prev) => {
          const merged = [...ext.images, ...prev].filter(Boolean);
          return Array.from(new Set(merged)).slice(0, MAX_PROPERTY_IMAGES);
        });
        setImageUrl(ext.images[0]);
      }

      const platform = data.sourcePlatform || 'WEB_CORREDOR';
      setFuenteImportacion(platform);

      // Si proviene de un corredor externo / Encuentra24 / Facebook, activar por defecto modo Solo CRM y esquema de Colegaje
      setPublicarEnWebPublica(false);
      if (tipoCaptacion === 'DIRECTA') {
        setTipoCaptacion('COMPARTIDA_CORREDOR');
      }
      if (ext.brokerName && !nombreCorredorColega) {
        setNombreCorredorColega(ext.brokerName);
      }
      if (ext.brokerPhone && !telefonoCorredorColega) {
        setTelefonoCorredorColega(ext.brokerPhone);
      }
      if (ext.brokerAgency && !empresaCorredorColega) {
        setEmpresaCorredorColega(ext.brokerAgency);
      }

      if (data.warning) {
        setShowRawTextHelper(true);
        setExtractErrorMsg(data.warning);
      } else {
        const imgCount = Array.isArray(ext.images) ? ext.images.length : 0;
        setExtractSuccessMsg(
          `✅ Datos extraídos de ${platform}: Título, descripción, precio y ${imgCount} fotografía(s) cargadas. Se activó el modo "🔒 Solo CRM (Terceros)" por seguridad.`
        );
      }
    } catch (err: any) {
      setExtractErrorMsg(err?.message || 'Error al conectar con el enlace. Puede pegar el texto de la publicación manualmente.');
      setShowRawTextHelper(true);
    } finally {
      setIsExtractingUrl(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setLocation('Santa Ana, San José');
    setZone('Santa Ana / Pozos');
    setCategory('Casa');
    setOperation('VENTA');
    setModalidadComercial('COMPRA_FINANCIAMIENTO');
    setAceptaFinanciamiento(true);
    setLocationCoords({
      lat: 9.9326,
      lng: -84.1826,
      zoom: 15,
      address: 'Santa Ana, San José',
      googleMapsUrl: 'https://www.google.com/maps?q=9.9326,-84.1826',
      wazeUrl: 'https://waze.com/ul?ll=9.9326,-84.1826&navigate=yes',
    });
    setCurrency('USD');
    setPriceInput('385000');
    setRentPriceInput('');
    setBedrooms('3');
    setBathrooms('3.5');
    setPropertyTypeStyle('CONDOMINIO');
    setParking('2');
    setCuotaCondominalUsd('');
    setConstructionM2('');
    setLotM2('');
    setProvincia('San José');
    setCanton('Santa Ana');
    setDistrito('Pozos');
    setBancoFinanciamiento('TODOS');
    setCondicionesFinanciamiento(normalizeFinancingConditions(undefined, 'TODOS'));
    setHasCfia(true);
    setHasRegistry(true);
    setHasWater(true);
    setImageUrl('');
    setGalleryImages([]);
    setNewImgUrl('');
    setVideoUrl('');
    setVideoType('youtube');
    setVideoTitle('Video Tour Oficial');
    setYoutubeInput('');
    setTipoCaptacion('DIRECTA');
    setComisionTotalPorcentaje('5');
    setPorcentajeCompartido('50');
    setOwnerNombre('');
    setOwnerTelefono('');
    setOwnerEmail('');
    setOwnerCedula('');
    setOwnerNotas('');
    setCorredorAsociadoId('');
    setNombreCorredorColega('');
    setEmpresaCorredorColega('');
    setTelefonoCorredorColega('');
    setEmailCorredorColega('');
    setTerceroAsociadoId('');
    setNombreTercero('');
    setEmpresaTercero('');
    setTelefonoTercero('');
    setEmailTercero('');
    setPorcentajeTercero('33.34');
    setPorcentajeNuestraAgencia('33.33');
    setDescription('');
    setPublicarEnWebPublica(!initialPrivateMode);
    setRestriccionPublicacionNotas('');
    setImportUrl('');
    setImportRawText('');
    setShowRawTextHelper(false);
    setIsExtractingUrl(false);
    setExtractSuccessMsg('');
    setExtractErrorMsg('');
    setFuenteImportacion('MANUAL');
    if (initialPrivateMode) {
      setTipoCaptacion('COMPARTIDA_CORREDOR');
    }
    setIsSaving(false);
  };

  const wasOpenRef = useRef(false);
  const [isDirty, setIsDirty] = useState(false);

  // Limpiar memoria volátil ÚNICAMENTE cuando el modal se abre por primera vez
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      resetForm();
      setIsDirty(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  const handleModalClose = () => {
    if (isDirty) {
      const confirmClose = window.confirm(
        '¿Desea salir del registro de nueva captación? Se perderán los datos ingresados.'
      );
      if (!confirmClose) return;
    }
    setIsDirty(false);
    resetForm();
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleModalClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDirty]);

  if (!isOpen) return null;

  // Numerical calculations for prices based on active currency
  const rawPrice = priceInput === '' ? 0 : Number(priceInput) || 0;
  const priceUsd = currency === 'USD' ? rawPrice : Math.round(rawPrice / (exchangeRate || 518.5));
  const priceCrc = currency === 'CRC' ? rawPrice : Math.round(rawPrice * (exchangeRate || 518.5));

  // Commission calculations (100% de 1 mes en Alquiler vs % sobre precio en Venta)
  const isRentalCaptation = operation === 'ALQUILER';
  const numericRentUsd = Number(rentPriceInput) || 0;
  const baseCommissionUsd = isRentalCaptation
    ? (numericRentUsd > 0 ? numericRentUsd : priceUsd)
    : priceUsd;

  const comisionTotalPct = isRentalCaptation
    ? 100
    : (comisionTotalPorcentaje === '' ? 5 : Number(comisionTotalPorcentaje) || 5);
  const sharedPct = porcentajeCompartido === '' ? 50 : Number(porcentajeCompartido) || 50;

  const totalComisionMontoUsd = isRentalCaptation
    ? baseCommissionUsd
    : Math.round(priceUsd * (comisionTotalPct / 100));
  const totalComisionMontoCrc = Math.round(totalComisionMontoUsd * (exchangeRate || 518.5));

  // Tripartite percentages calculation
  const numTerceroPct = porcentajeTercero === '' ? 33.34 : Number(porcentajeTercero) || 33.34;
  const numAgencyTriPct = porcentajeNuestraAgencia === '' ? 33.33 : Number(porcentajeNuestraAgencia) || 33.33;
  const numColegaTriPct = Math.max(0, Number((100 - numAgencyTriPct - numTerceroPct).toFixed(2)));

  const agencyShareUsd = tipoCaptacion === 'COMPARTIDA_CORREDOR'
    ? Math.round(totalComisionMontoUsd * ((100 - sharedPct) / 100))
    : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
    ? Math.round(totalComisionMontoUsd * (numAgencyTriPct / 100))
    : totalComisionMontoUsd;

  const colegaShareUsd = tipoCaptacion === 'COMPARTIDA_CORREDOR'
    ? Math.round(totalComisionMontoUsd * (sharedPct / 100))
    : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
    ? Math.round(totalComisionMontoUsd * (numColegaTriPct / 100))
    : 0;

  const terceroShareUsd = tipoCaptacion === 'INTERMEDIACION_TERCEROS'
    ? Math.round(totalComisionMontoUsd * (numTerceroPct / 100))
    : 0;

  const agencyShareCrc = Math.round(agencyShareUsd * (exchangeRate || 518.5));
  const colegaShareCrc = Math.round(colegaShareUsd * (exchangeRate || 518.5));
  const terceroShareCrc = Math.round(terceroShareUsd * (exchangeRate || 518.5));

  // Toggle currency and convert the current input cleanly
  const handleToggleCurrency = (newCurrency: 'USD' | 'CRC') => {
    if (newCurrency === currency) return;
    if (priceInput !== '') {
      const currentNum = Number(priceInput) || 0;
      if (newCurrency === 'CRC') {
        // Convert from USD to CRC
        setPriceInput(String(Math.round(currentNum * exchangeRate)));
      } else {
        // Convert from CRC to USD
        setPriceInput(String(Math.round(currentNum / exchangeRate)));
      }
    }
    setCurrency(newCurrency);
  };

  const handleAddImage = (urlToAdd?: string) => {
    let url = (urlToAdd || newImgUrl).trim();
    if (!url) return;

    // Detectar automáticamente si se pegó un enlace de YouTube en la caja de fotos
    if (isYouTubeUrl(url)) {
      setVideoUrl(url);
      setVideoType('youtube');
      setYoutubeInput(url);
      const ytId = extractYouTubeId(url);
      if (ytId) {
        const thumb = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
        if (!imageUrl) setImageUrl(thumb);
        if (!galleryImages.includes(thumb)) {
          setGalleryImages([...galleryImages, thumb]);
        }
      }
      setNewImgUrl('');
      return;
    }

    if (galleryImages.length >= MAX_PROPERTY_IMAGES) {
      alert('Se ha alcanzado el límite de 20 imágenes por ficha.');
      return;
    }

    const driveMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (driveMatch && driveMatch[1]) {
      url = `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
    }

    if (!galleryImages.includes(url)) {
      setGalleryImages([...galleryImages, url]);
      if (!imageUrl) setImageUrl(url);
    }
    setNewImgUrl('');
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

  const handleRemoveImage = (index: number) => {
    setGalleryImages((prev) => {
      const removed = prev[index];
      const updated = prev.filter((_, i) => i !== index);
      if (imageUrl === removed) {
        setImageUrl(updated[0] || '');
      }
      return updated;
    });
  };

  const handleClearAllImages = () => {
    if (galleryImages.length === 0) return;
    if (window.confirm('¿Desea eliminar todas las fotos de la propiedad?')) {
      setGalleryImages([]);
      setImageUrl('');
    }
  };

  const handleMoveImage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= galleryImages.length) return;
    setGalleryImages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, item);
      return copy;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      alert('Por favor ingrese al menos el título de la propiedad.');
      return;
    }

    if (isSaving) return;
    setIsSaving(true);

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

      const finalMainImage =
        cleanImageUrl ||
        cleanGallery[0] ||
        (finalVideoUrl && isYouTubeUrl(finalVideoUrl)
          ? `https://img.youtube.com/vi/${extractYouTubeId(finalVideoUrl)}/hqdefault.jpg`
          : '');
      const finalGallery = cleanGallery.length > 0 ? cleanGallery : (finalMainImage ? [finalMainImage] : []);

      const numericConstM2 = constructionM2 === '' ? 0 : Number(constructionM2) || 0;
      const numericLotM2 = lotM2 === '' ? 0 : Number(lotM2) || 0;
      const rawRent = rentPriceInput === '' ? 0 : Number(rentPriceInput) || 0;
      const numericRentUsd = rawRent > 0 ? rawRent : (operation.includes('ALQUILER') ? priceUsd : 0);

      // Auto-clasificación inteligente de categoría si el título menciona bodegas, lotes, apartamentos o edificios
      let finalCategory: PropertyCategory = category;
      const lowerTitle = title.toLowerCase();
      if ((finalCategory === 'Casa' || !finalCategory) && (lowerTitle.includes('bodega') || lowerTitle.includes('nave industrial') || lowerTitle.includes('parque industrial') || lowerTitle.includes('galpon'))) {
        finalCategory = 'Bodegas industriales';
      } else if ((finalCategory === 'Casa' || !finalCategory) && (lowerTitle.includes('apartamento') || lowerTitle.includes('apto') || lowerTitle.includes('en torre'))) {
        finalCategory = 'Apartamento';
      } else if ((finalCategory === 'Casa' || !finalCategory) && (lowerTitle.includes('lote') || lowerTitle.includes('terreno'))) {
        finalCategory = 'Lote residencial';
      } else if ((finalCategory === 'Casa' || !finalCategory) && (lowerTitle.includes('edificio') || lowerTitle.includes('local comercial') || lowerTitle.includes('oficentro'))) {
        finalCategory = 'Edificio comercial';
      }

      // Asesor Asignado a la Propiedad
      const assignedAdvisor =
        availableAgents.find((a) => a.id === selectedAdvisorId) ||
        availableAgents[0] ||
        DEFAULT_AGENTS[0];

      const newProperty: Property = {
        id: `bbr-custom-${Date.now()}`,
        ref: `BBR-${Math.floor(100 + Math.random() * 900)}`,
        title: title.trim(),
        titleEn: translatePropertyTitleToEnglish(title.trim()),
        operation: operation as PropertyOperation,
        modalidadComercial,
        aceptaFinanciamiento: modalidadComercial === 'ALQUILER' || modalidadComercial === 'COMPRA_FONDOS_PROPIOS' ? false : aceptaFinanciamiento,
        condicionesFondosPropios:
          modalidadComercial === 'COMPRA_FONDOS_PROPIOS' || (modalidadComercial === 'ALQUILER_OPCION_COMPRA' && !aceptaFinanciamiento)
            ? { traspasoPagadoPor: 'COMPRADOR_100' }
            : undefined,
        category: finalCategory,
        location: location.trim(),
        zone,
        provincia,
        canton,
        distrito,
        bancoFinanciamiento:
          modalidadComercial === 'COMPRA_FONDOS_PROPIOS' || (modalidadComercial === 'ALQUILER_OPCION_COMPRA' && !aceptaFinanciamiento)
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
        // PIN de Ubicación Geográfica y Mapas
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
        // Asesor asignado (será el único mostrado en la página pública)
        asesorId: !isTitular && currentUserAgentId ? currentUserAgentId : assignedAdvisor.id,
        createdByAdvisorId: currentUserAgentId || assignedAdvisor.id,
        createdByEmail: user?.email || assignedAdvisor.email || '',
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
        rentPriceUsd: operation.includes('ALQUILER') ? numericRentUsd : undefined,
        specialBadge:
          operation === 'ALQUILER'
            ? 'Disponible en Alquiler'
            : undefined,
        esquemaComercial:
          tipoCaptacion === 'COMPARTIDA_CORREDOR'
            ? 'COLEGAJE_DIRECTO'
            : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
            ? 'INTERMEDIACION_TERCEROS'
            : tipoCaptacion === 'DESARROLLADOR'
            ? 'DESARROLLADOR'
            : 'CAPTACION_DIRECTA',
        publicarEnWebPublica: publicarEnWebPublica,
        visibilidadCatalogo: publicarEnWebPublica ? 'PUBLICO' : 'PRIVADO_CRM',
        enlaceFuenteOriginal: importUrl.trim() || undefined,
        fuenteImportacion: fuenteImportacion || 'MANUAL',
        restriccionPublicacionNotas: restriccionPublicacionNotas.trim() || undefined,
        corredoresCompartidos:
          tipoCaptacion === 'INTERMEDIACION_TERCEROS'
            ? [
                {
                  id: `brk-agencia-${Date.now()}`,
                  nombre: `${agencyBrandName} (Nuestra Agencia)`,
                  empresa: agencyBrandName,
                  telefono: '50670255586',
                  porcentajeComision: numAgencyTriPct,
                  rol: 'CAPTADOR',
                  montoCalculadoUsd: agencyShareUsd,
                  montoCalculadoCrc: agencyShareCrc,
                },
                {
                  id: corredorAsociadoId || `brk-colega-${Date.now()}`,
                  nombre: nombreCorredorColega || 'Corredor Colega Asociado',
                  empresa: empresaCorredorColega || 'Inmobiliaria Colega',
                  telefono: telefonoCorredorColega || '50688880000',
                  email: emailCorredorColega || undefined,
                  porcentajeComision: numColegaTriPct,
                  rol: 'CO-CORREDOR',
                  montoCalculadoUsd: colegaShareUsd,
                  montoCalculadoCrc: colegaShareCrc,
                },
                {
                  id: terceroAsociadoId || `brk-tercero-${Date.now()}`,
                  nombre: nombreTercero || 'Tercero Involucrado',
                  empresa: empresaTercero || 'Dueño directo / Inmobiliaria',
                  telefono: telefonoTercero || '50688881111',
                  email: emailTercero || undefined,
                  porcentajeComision: numTerceroPct,
                  rol: 'VENDEDOR',
                  montoCalculadoUsd: terceroShareUsd,
                  montoCalculadoCrc: terceroShareCrc,
                },
              ]
            : tipoCaptacion === 'COMPARTIDA_CORREDOR'
            ? [
                {
                  id: `brk-agencia-${Date.now()}`,
                  nombre: `${agencyBrandName} (Nuestra Agencia)`,
                  empresa: agencyBrandName,
                  telefono: '50670255586',
                  porcentajeComision: 100 - sharedPct,
                  rol: 'CAPTADOR',
                  montoCalculadoUsd: agencyShareUsd,
                  montoCalculadoCrc: agencyShareCrc,
                },
                {
                  id: corredorAsociadoId || `brk-colega-${Date.now()}`,
                  nombre: nombreCorredorColega || 'Corredor Colega Asociado',
                  empresa: empresaCorredorColega || 'Inmobiliaria Colega',
                  telefono: telefonoCorredorColega || '50688880000',
                  email: emailCorredorColega || undefined,
                  porcentajeComision: sharedPct,
                  rol: 'VENDEDOR',
                  montoCalculadoUsd: colegaShareUsd,
                  montoCalculadoCrc: colegaShareCrc,
                },
              ]
            : undefined,
        description: description.trim() || `Propiedad captada en ${location}. Con verificación técnica preliminar y estudio registral al día.`,
        descriptionEn: translatePropertyDescriptionToEnglish(
          description.trim() || `Propiedad captada en ${location}. Con verificación técnica preliminar y estudio registral al día.`
        ),
        bedrooms: String(bedrooms),
        bathrooms: String(bathrooms),
        constructionM2: numericConstM2,
        lotM2: numericLotM2,
        specsLabel3: category.includes('Lote') ? 'Terreno' : 'Construcción',
        specsValue3: `${category.includes('Lote') ? numericLotM2 : numericConstM2} m²`,
        imageUrl: finalMainImage,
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
                  : finalMainImage || undefined,
              },
            ]
          : [],
        techCertified: hasCfia,
        featured: true,
        status: 'ACTIVE',
        propietario: {
          nombre: ownerNombre.trim() || (tipoCaptacion === 'COMPARTIDA_CORREDOR' ? `Corredor: ${nombreCorredorColega || 'Colega'}` : tipoCaptacion === 'INTERMEDIACION_TERCEROS' ? `Tercero: ${nombreTercero || 'Tercero'}` : 'Propietario Registrado'),
          telefono: ownerTelefono.trim() || telefonoCorredorColega.trim() || telefonoTercero.trim() || '+506 8888-0000',
          email: ownerEmail.trim() || emailCorredorColega.trim() || emailTercero.trim() || undefined,
          cedula: ownerCedula.trim() || undefined,
          comisionPorcentaje: comisionTotalPct,
          tipoContrato: tipoCaptacion === 'COMPARTIDA_CORREDOR' || tipoCaptacion === 'INTERMEDIACION_TERCEROS' ? 'MLS_COMPARTIDA' : 'EXCLUSIVA',
          notasConfidenciales: ownerNotas.trim() || undefined,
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
          porcentajeCompartido: tipoCaptacion === 'COMPARTIDA_CORREDOR' ? sharedPct : undefined,
          corredorAsociadoId: corredorAsociadoId || undefined,
          nombreCorredorColega: nombreCorredorColega.trim() || undefined,
          empresaCorredorColega: empresaCorredorColega.trim() || undefined,
          telefonoCorredorColega: telefonoCorredorColega.trim() || undefined,
          emailCorredorColega: emailCorredorColega.trim() || undefined,
          porcentajeColega:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? sharedPct
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? numColegaTriPct
              : undefined,
          terceroAsociadoId: terceroAsociadoId || undefined,
          nombreTercero: nombreTercero.trim() || undefined,
          empresaTercero: empresaTercero.trim() || undefined,
          telefonoTercero: telefonoTercero.trim() || undefined,
          emailTercero: emailTercero.trim() || undefined,
          porcentajeTercero:
            tipoCaptacion === 'INTERMEDIACION_TERCEROS' ? numTerceroPct : undefined,
          porcentajeNuestraAgencia:
            tipoCaptacion === 'COMPARTIDA_CORREDOR'
              ? 100 - sharedPct
              : tipoCaptacion === 'INTERMEDIACION_TERCEROS'
              ? numAgencyTriPct
              : 100,
        },
        legalDocuments: legalDocuments,
        historialEnvios: [],
        createdAt: new Date().toISOString(),
      };

      // Garantizar que no viajen imágenes pesadas en base64 que rompan Firestore o localStorage
      const cleanProperty = await convertAnyBase64InProperty(newProperty);
      await onAddProperty(cleanProperty);

      // Sincronizar automáticamente la propiedad con el directorio de contactos del colega/tercero
      syncPropertyWithDirectoryBrokers(cleanProperty, assignedAdvisor.name).catch((err) => {
        console.warn('Error sincronizando corredores con directorio:', err);
      });

      // Automated Alerts for matched clients
      if (autoAlertClients) {
        try {
          const clients = getLocalClients();
          processAutomatedAlertsForNewProperty(cleanProperty, clients).catch((err) => {
            console.warn('Error procesando alertas automatizadas:', err);
          });
        } catch (err) {
          console.warn('Error leyendo clientes para alertas:', err);
        }
      }

      resetForm();
      onClose();
    } catch (createErr: any) {
      console.error('Error al guardar la nueva captación:', createErr);
      alert('Ocurrió un error al crear la captación: ' + (createErr?.message || 'Error desconocido'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 modal-floating-overlay"
      onClick={(e) => {
        // Prevent accidental closes on touch or drag release outside the modal card
        // Users must click the (X) button or Cancelar button to exit
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      <div className="bg-[#0A0A0A] rounded-2xl max-w-xl w-[calc(100vw-1rem)] sm:w-full h-[92dvh] sm:h-[88vh] max-h-[900px] flex flex-col overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.95)] border border-white/10 text-[#E0E0E0] modal-floating-card">
        {/* Header */}
        <div className="bg-[#050505] text-white p-3 sm:p-4 flex items-center justify-between z-20 border-b border-white/10 shrink-0 modal-floating-header">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 mr-2 overflow-hidden" style={{ maxWidth: 'calc(100% - 125px)' }}>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Building className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <span className="text-[9px] uppercase font-medium text-[#D4AF37] tracking-[0.2em] block truncate">
                Módulo de Captaciones {agencyBrandName}
              </span>
              <h3 className="font-serif-luxury text-xs sm:text-base font-light text-white truncate">
                Registrar Nueva Propiedad
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="submit"
              form="form-new-captation"
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Guardar</span>
            </button>
            <button
              type="button"
              onClick={handleModalClose}
              className="modal-close-btn w-8 h-8 rounded-full bg-white/5 border border-white/10 text-white/60 hover:text-white flex items-center justify-center transition cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form
          id="form-new-captation"
          onSubmit={handleSubmit}
          onChange={() => {
            if (!isDirty) setIsDirty(true);
          }}
          className="flex flex-col flex-1 min-h-0 overflow-hidden text-xs"
        >
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 min-h-0">
          {/* ========================================================= */}
          {/* BLOQUE 0: VISIBILIDAD (PÚBLICA WEB vs SOLO CRM TERCEROS) + EXTRACTOR DE ENLACES */}
          {/* ========================================================= */}
          <div className="p-3.5 rounded-2xl border bg-gradient-to-br from-[#0A0A0A] to-[#111520] border-blue-500/35 space-y-3 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-blue-300 flex items-center gap-1.5">
                  {publicarEnWebPublica ? (
                    <>
                      <Globe className="w-3.5 h-3.5 text-[#00FF88]" />
                      Visibilidad del Inmueble: Catálogo Público Web Activo
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                      Inventario Privado de Terceros (Solo CRM — Oculto en Web Pública)
                    </>
                  )}
                </span>
                <p className="text-[10px] text-white/60 mt-0.5 leading-snug">
                  {publicarEnWebPublica
                    ? 'Visible en la página principal para todos los visitantes y en el CRM.'
                    : 'No se publica en la página web ni redes por exclusividad de terceros, pero SÍ permite compartir ficha por WhatsApp/Correo a clientes propios y activar el switch a público en 1 clic.'}
                </p>
              </div>

              {/* Switch interactivo Público vs Solo CRM */}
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
                  onClick={() => {
                    setPublicarEnWebPublica(false);
                    if (tipoCaptacion === 'DIRECTA') {
                      setTipoCaptacion('COMPARTIDA_CORREDOR');
                    }
                  }}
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

            {/* Importador Automático por Enlace (Encuentra24, Facebook, Página de Corredor) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Auto-Extraer desde Enlace (Encuentra24, Facebook, Web de Corredor)
                </label>
                <button
                  type="button"
                  onClick={() => setShowRawTextHelper(!showRawTextHelper)}
                  className="text-[10px] text-blue-300 hover:text-blue-200 underline cursor-pointer"
                >
                  {showRawTextHelper ? 'Ocultar pegado de texto' : '+ Pegar texto de post privado (Facebook/WhatsApp)'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={importUrl}
                    onChange={(e) => setImportUrl(e.target.value)}
                    placeholder="Pegue el link de Encuentra24, publicación de Facebook o web del asesor..."
                    className="w-full bg-[#050505] border border-white/15 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#D4AF37] outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExtractFromUrl}
                  disabled={isExtractingUrl}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-amber-500 hover:from-[#E5C158] hover:to-amber-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isExtractingUrl ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Extrayendo datos y fotos...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>⚡ Extraer Información y Fotos</span>
                    </>
                  )}
                </button>
              </div>

              {showRawTextHelper && (
                <div className="pt-1 space-y-1">
                  <label className="block text-[10px] text-white/60">
                    Si la publicación es de un grupo privado de Facebook o mensaje de WhatsApp, pegue aquí el texto del anuncio para extraer todos los detalles:
                  </label>
                  <textarea
                    rows={3}
                    value={importRawText}
                    onChange={(e) => setImportRawText(e.target.value)}
                    placeholder="Pegue aquí el texto completo de la publicación de Facebook o mensaje del corredor (precio, m2, habitaciones, ubicación)..."
                    className="w-full bg-[#050505] border border-white/15 rounded-xl p-2 text-xs text-white placeholder:text-white/30 focus:border-[#D4AF37] outline-none resize-none"
                  />
                </div>
              )}

              {!publicarEnWebPublica && (
                <div className="pt-1">
                  <input
                    type="text"
                    value={restriccionPublicacionNotas}
                    onChange={(e) => setRestriccionPublicacionNotas(e.target.value)}
                    placeholder="Nota de control interno (Ej: Sin permiso de redes por exclusividad de colega — solo envío directo por WhatsApp/Correo)"
                    className="w-full bg-[#050505] border border-amber-500/30 rounded-lg px-2.5 py-1.5 text-[11px] text-amber-200 placeholder:text-white/35 focus:border-amber-400 outline-none"
                  />
                </div>
              )}

              {extractSuccessMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{extractSuccessMsg}</span>
                </div>
              )}

              {extractErrorMsg && (
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 text-[11px] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{extractErrorMsg}</span>
                </div>
              )}
            </div>
          </div>

          {/* Título de la propiedad */}
          <div>
            <label className="block text-[11px] font-medium text-white/70 mb-1">
              Título Comercial de la Propiedad *
            </label>
            <input
              type="text"
              required
              placeholder="Ej: Residencia Moderna con Piscina & Acabados de Lujo"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder:text-white/30 focus:border-[#D4AF37] outline-none transition"
            />
          </div>

          {/* Clasificación Comercial (4 Modalidades) y Categoría */}
          <div className="space-y-2.5 bg-[#050505] border border-white/10 rounded-xl p-3">
            <div>
              <label className="block text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37] mb-1.5">
                Clasificación Comercial de la Propiedad *
              </label>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {(
                  [
                    { id: 'COMPRA_FINANCIAMIENTO', label: '🏦 Compra con Financiamiento' },
                    { id: 'COMPRA_FONDOS_PROPIOS', label: '💵 Compras Fondos Propios (Contado)' },
                    { id: 'ALQUILER', label: '🔑 Alquileres' },
                    { id: 'ALQUILER_OPCION_COMPRA', label: '🤝 Alquileres y Opción de Compra' },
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
                          setOperation('VENTA');
                          setAceptaFinanciamiento(true);
                          if (bancoFinanciamiento === 'SOLO_CONTADO') setBancoFinanciamiento('TODOS');
                        } else if (item.id === 'COMPRA_FONDOS_PROPIOS') {
                          setOperation('VENTA');
                          setAceptaFinanciamiento(false);
                          setBancoFinanciamiento('SOLO_CONTADO');
                        } else if (item.id === 'ALQUILER') {
                          setOperation('ALQUILER');
                          setAceptaFinanciamiento(false);
                        } else {
                          setOperation('VENTA / ALQUILER');
                        }
                      }}
                      className={`px-2.5 py-2 rounded-lg border text-left font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3E5AB]'
                          : 'bg-[#0A0A0A] border-white/10 text-white/60 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {modalidadComercial === 'ALQUILER_OPCION_COMPRA' && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <label className="block text-[10px] text-white/70 font-medium">
                  ¿Cómo aplica la opción de compra? (Alquiler + Venta separados)
                </label>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setAceptaFinanciamiento(true);
                      if (bancoFinanciamiento === 'SOLO_CONTADO') setBancoFinanciamiento('TODOS');
                      setIsDirty(true);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition ${
                      aceptaFinanciamiento
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0A0A0A] border-white/10 text-white/50'
                    }`}
                  >
                    🏦 Acepta Financiamiento Bancario
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAceptaFinanciamiento(false);
                      setBancoFinanciamiento('SOLO_CONTADO');
                      setIsDirty(true);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition ${
                      !aceptaFinanciamiento
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#0A0A0A] border-white/10 text-white/50'
                    }`}
                  >
                    💵 Solo Fondos Propios / Contado
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <div>
                <label className="block text-[10px] text-white/50 mb-1">Categoría</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PropertyCategory)}
                  className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl p-2.5 text-xs text-white focus:border-[#D4AF37] outline-none"
                >
                  <option value="Casa">Casa</option>
                  <option value="Casas de lujo">Casas de lujo</option>
                  <option value="Apartamento">Apartamento</option>
                  <option value="Lote residencial">Lote residencial</option>
                  <option value="Lote en condominio">Lote en condominio</option>
                  <option value="Lote rural">Lote rural</option>
                  <option value="Lote de playa">Lote de playa</option>
                  <option value="Edificio comercial">Edificio comercial</option>
                  <option value="Bodegas industriales">Bodegas industriales</option>
                  <option value="Villa">Villa</option>
                </select>
              </div>

              {modalidadComercial !== 'ALQUILER' && aceptaFinanciamiento ? (
                <CrmBankFinancingConfigSection
                  bancoFinanciamiento={bancoFinanciamiento}
                  onChangeBanco={setBancoFinanciamiento}
                  condicionesFinanciamiento={condicionesFinanciamiento}
                  onChangeCondiciones={setCondicionesFinanciamiento}
                  label="Entidad Bancaria"
                />
              ) : modalidadComercial !== 'ALQUILER' ? (
                <div className="flex items-center px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 font-semibold">
                  💵 Modalidad Exclusiva Contado · Transferencia Bancaria (Sin crédito hipotecario)
                </div>
              ) : null}
            </div>
          </div>

          {/* Memoria Descriptiva & Características */}
          <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-[#D4AF37] uppercase tracking-wider block">
                Memoria Descriptiva & Características
              </label>
              <span className="text-[10px] text-white/40">
                Párrafos y viñetas
              </span>
            </div>
            <p className="text-[10px] text-white/50">
              Redacte la descripción del inmueble. El sistema respetará con total fidelidad cada salto de línea, párrafo y viñeta.
            </p>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ejemplo:&#10;Residencia moderna en condominio cerrado.&#10;• 3 habitaciones con clóset&#10;• 2.5 baños con finos acabados&#10;• Cochera techada para 2 vehículos&#10;&#10;Ubicación privilegiada con alta plusvalía..."
              className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-3 text-xs text-white focus:border-[#D4AF37] outline-none leading-relaxed resize-y font-sans placeholder:text-white/20"
            />
          </div>

          {/* ========================================================= */}
          {/* ASESOR INMOBILIARIO ASIGNADO (DE LOS AGENTES DEL CRM)     */}
          {/* ========================================================= */}
          <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37]">
                  <UserCheck className="w-3.5 h-3.5" />
                </div>
                <label className="text-xs font-semibold text-white">
                  Asesor Asignado a la Propiedad *
                </label>
              </div>
              <span className="text-[10px] text-[#00FF88] font-medium bg-[#00FF88]/10 px-2 py-0.5 rounded-full border border-[#00FF88]/20">
                Único asesor mostrado en la web pública
              </span>
            </div>

            <p className="text-[11px] text-white/50 font-light">
              Seleccione el asesor responsable de esta propiedad (casas, lotes o alquileres). En la ficha y página pública, se mostrará únicamente este asesor para consultas y citas.
            </p>

            <select
              value={!isTitular && currentUserAgentId ? currentUserAgentId : selectedAdvisorId}
              disabled={!isTitular}
              onChange={(e) => {
                if (!isTitular) return;
                setSelectedAdvisorId(e.target.value);
              }}
              className={`w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2.5 text-xs text-white focus:border-[#D4AF37] outline-none font-medium transition ${!isTitular ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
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

          {/* ========================================================= */}
          {/* SECCIÓN 1: PRECIO Y MONEDA (COLONES ₡ O DÓLARES $) */}
          {/* ========================================================= */}
          <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37]">
                  <DollarSign className="w-3.5 h-3.5" />
                </div>
                <span className="font-semibold text-white text-xs">
                  Moneda & Precio de Publicación
                </span>
              </div>

              {/* Currency Selector Pills */}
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

            {/* Input de Precio Principal */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-white/70 font-medium">
                  {operation === 'ALQUILER' ? 'Canon de Alquiler Mensual' : 'Precio de Venta'} en {currency === 'CRC' ? 'Colones (₡ CRC)' : 'Dólares ($ USD)'} *
                </label>
                <span className="text-[10px] text-white/40">
                  Tipo de cambio ref: ₡{exchangeRate}
                </span>
              </div>

              <div className="relative">
                <span className="absolute left-3 top-2.5 text-base font-bold text-[#D4AF37]">
                  {currency === 'CRC' ? '₡' : '$'}
                </span>
                <input
                  type="number"
                  required
                  placeholder={currency === 'CRC' ? 'Ej: 195000000' : 'Ej: 385000'}
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl py-2.5 pl-8 pr-3 text-sm font-mono font-bold text-white focus:border-[#D4AF37] outline-none transition"
                />
              </div>

              {/* Conversión de Referencia Automática */}
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5 text-[11px]">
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
                  className="text-[10px] text-[#D4AF37] hover:underline cursor-pointer flex items-center gap-1"
                >
                  Cambiar a {currency === 'USD' ? 'Colones (₡)' : 'Dólares ($)'}
                </button>
              </div>
            </div>

            {/* Alquiler adicional si es modalidad mixta VENTA / ALQUILER */}
            {operation === 'VENTA / ALQUILER' && (
              <div className="pt-2 border-t border-white/5">
                <label className="block text-[10px] text-white/60 mb-1">
                  Canon de Alquiler Mensual Adicional (USD)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-bold text-[#00FF88]">$</span>
                  <input
                    type="number"
                    placeholder="Ej: 1400"
                    value={rentPriceInput}
                    onChange={(e) => setRentPriceInput(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl py-2 pl-7 pr-3 text-xs font-mono font-bold text-[#00FF88] focus:border-[#00FF88] outline-none"
                  />
                </div>
              </div>
            )}

            {/* Vista previa automática de Formalización de Contado (Fondos Propios) */}
            {(modalidadComercial === 'COMPRA_FONDOS_PROPIOS' || (modalidadComercial === 'ALQUILER_OPCION_COMPRA' && !aceptaFinanciamiento)) && priceUsd > 0 && (() => {
              const cash = calculateCostaRicaCashFormalization(priceUsd, exchangeRate, 'COMPRADOR_100');
              return (
                <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between font-bold text-emerald-300">
                    <span>📑 Estimación Formalización de Contado (100% Comprador)</span>
                    <span className="font-mono text-[10px]">~{cash.effectivePercent}%</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-white/75 text-[10px] font-mono">
                    <span>Traspaso (1.50%): ${cash.transferTaxUsd.toLocaleString()}</span>
                    <span>Timbres (0.85%): ${cash.registryStampsUsd.toLocaleString()}</span>
                    <span>Notariado + IVA: ${cash.legalTotalUsd.toLocaleString()}</span>
                    <span className="text-emerald-300 font-bold">Formalización: +${cash.totalFormalizationUsd.toLocaleString()}</span>
                  </div>
                  <div className="pt-1 border-t border-emerald-500/20 flex items-center justify-between font-bold text-emerald-200">
                    <span>TOTAL A DESEMBOLSAR (Casa + Legal):</span>
                    <span className="font-mono">${cash.totalCashOutlayUsd.toLocaleString()} USD (≈ ₡{cash.totalCashOutlayCrc.toLocaleString()})</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* ========================================================= */}
          {/* SECCIÓN 2: ÁREAS Y ESPECIFICACIONES DINÁMICAS */}
          {/* ========================================================= */}
          <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white text-xs block">
                Tipología & Dimensiones Técnicas
              </span>
              <span className="text-[10px] text-[#D4AF37] font-semibold">
                Control de datos públicos
              </span>
            </div>

            {/* Selector de Tipología / Estilo */}
            <div>
              <label className="block text-[10px] text-white/70 mb-1 font-medium">
                Tipología / Estilo de Propiedad *
              </label>
              <select
                value={propertyTypeStyle}
                onChange={(e) => setPropertyTypeStyle(e.target.value as any)}
                className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2.5 text-xs text-white focus:border-[#D4AF37] outline-none font-medium cursor-pointer"
              >
                <option value="CONDOMINIO">🏡 En Condominio (Horizontal)</option>
                <option value="TORRE">🏢 En Torre (Condominio Vertical / Apartamento)</option>
                <option value="FUERA_DE_CONDOMINIO">🏠 Fuera de Condominio (Casa Independiente)</option>
                <option value="LOTE_PURO">🌳 Lote Puro (Solo terreno sin construcciones)</option>
                <option value="LOTE_CON_ESTRUCTURAS">🏕️ Lote con Estructuras (Rancho, cabaña, casa en lote)</option>
              </select>
            </div>

            {/* Campos condicionales según Lote Puro vs Inmueble con Construcción */}
            {propertyTypeStyle === 'LOTE_PURO' ? (
              <div className="space-y-2.5">
                <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-[11px] text-amber-200">
                  ℹ️ <strong>Modo Lote Puro:</strong> Se omiten automáticamente los campos de habitaciones, baños y parqueos en la ficha pública y WhatsApp para evitar confundir a los clientes.
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-white/60 mb-1">
                      Área de Lote / Terreno (m²) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Ej: 650"
                      value={lotM2}
                      onChange={(e) => setLotM2(e.target.value.replace(/[^0-9.]/g, ''))}
                      className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2.5 text-xs font-mono font-bold text-white focus:border-[#D4AF37] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/60 mb-1">
                      Topografía / Estado de Plano
                    </label>
                    <input
                      type="text"
                      disabled
                      value="Plano visado al día / Uso de suelo aprobado"
                      className="w-full bg-[#0A0A0A]/50 border border-white/10 rounded-xl p-2.5 text-xs text-white/50"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">
                    Construcción (m²) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Ej: 280"
                    value={constructionM2}
                    onChange={(e) => setConstructionM2(e.target.value.replace(/[^0-9.]/g, ''))}
                    className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2.5 text-xs text-center font-mono font-bold text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-white/60 mb-1">
                    Lote / Terreno (m²)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Ej: 350"
                    value={lotM2}
                    onChange={(e) => setLotM2(e.target.value.replace(/[^0-9.]/g, ''))}
                    className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2.5 text-xs text-center font-mono font-bold text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-white/60 mb-1">Habitaciones</label>
                  <input
                    type="text"
                    placeholder="Ej: 3"
                    value={bedrooms}
                    onChange={(e) => setBedrooms(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2.5 text-xs text-center text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-white/60 mb-1">Baños</label>
                  <input
                    type="text"
                    placeholder="Ej: 2.5"
                    value={bathrooms}
                    onChange={(e) => setBathrooms(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2.5 text-xs text-center text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] text-amber-300 font-semibold mb-1">
                    Estacionamientos 🚗
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: 2"
                    value={parking}
                    onChange={(e) => setParking(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full bg-[#0A0A0A] border border-amber-500/30 rounded-xl p-2.5 text-xs text-center font-bold text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>
              </div>
            )}

            {/* Cuota Condominal (Solo si es condominio o torre) */}
            {(propertyTypeStyle === 'CONDOMINIO' || propertyTypeStyle === 'TORRE') && (
              <div className="p-3 bg-white/[0.02] border border-[#D4AF37]/30 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-[#D4AF37] flex items-center gap-1.5">
                    🏢 Cuota Condominal / HOA ($ USD / mes)
                  </label>
                  <span className="text-[10px] text-white/50">
                    {operation === 'ALQUILER' ? 'En alquiler se omite cobro adicional' : 'Solo visible en venta'}
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej: 160"
                  value={cuotaCondominalUsd}
                  onChange={(e) => setCuotaCondominalUsd(e.target.value.replace(/[^0-9.]/g, ''))}
                  className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2.5 text-xs font-mono font-bold text-white focus:border-[#D4AF37] outline-none placeholder:text-white/20"
                />
              </div>
            )}
          </div>

          {/* ========================================================= */}
          {/* SECCIÓN 3: ESQUEMA COMERCIAL & CORRETAJE COMPARTIDO */}
          {/* ========================================================= */}
          <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37]">
                  <Users className="w-3.5 h-3.5" />
                </div>
                <span className="font-semibold text-white text-xs">
                  Esquema Comercial & Reparto de Comisión
                </span>
              </div>
              <span className="text-[9px] bg-red-500/20 text-red-300 border border-red-500/30 px-1.5 py-0.5 rounded font-mono">
                Expediente Confidencial
              </span>
            </div>

            {/* Selector de los 3 Esquemas Principales + Desarrollador */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {/* Esquema 1: Captación Propia (100%) */}
              <button
                type="button"
                onClick={() => setTipoCaptacion('DIRECTA')}
                className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                  tipoCaptacion === 'DIRECTA'
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white shadow-sm'
                    : 'border-white/10 bg-white/[0.02] text-white/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span className="font-bold text-xs">1. Captación Propia</span>
                </div>
                <span className="text-[10px] text-[#D4AF37] font-semibold">100% {agencyBrandName}</span>
                <span className="text-[9px] text-white/40">Sin corredores externos</span>
              </button>

              {/* Esquema 2: Colegaje con Corredores Asociados */}
              <button
                type="button"
                onClick={() => setTipoCaptacion('COMPARTIDA_CORREDOR')}
                className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                  tipoCaptacion === 'COMPARTIDA_CORREDOR'
                    ? 'border-[#00FF88] bg-[#00FF88]/15 text-white shadow-sm'
                    : 'border-white/10 bg-white/[0.02] text-white/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Handshake className="w-3.5 h-3.5 text-[#00FF88]" />
                  <span className="font-bold text-xs">2. Corredores Asociados</span>
                </div>
                <span className="text-[10px] text-[#00FF88] font-semibold">Colegaje ({100 - sharedPct}/{sharedPct})</span>
                <span className="text-[9px] text-white/40">Compañero broker nos pasó propiedad</span>
              </button>

              {/* Esquema 3: Intermediación con Terceros (Involucra a los segundos asociados) */}
              <button
                type="button"
                onClick={() => setTipoCaptacion('INTERMEDIACION_TERCEROS')}
                className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                  tipoCaptacion === 'INTERMEDIACION_TERCEROS'
                    ? 'border-purple-400 bg-purple-500/15 text-white shadow-sm'
                    : 'border-white/10 bg-white/[0.02] text-white/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-purple-400" />
                  <span className="font-bold text-xs">3. Con Terceros</span>
                </div>
                <span className="text-[10px] text-purple-300 font-semibold">Tripartita (Colega + Tercero)</span>
                <span className="text-[9px] text-white/40">Involucra al segundo asociado + tercero</span>
              </button>
            </div>

            {/* Configuración de Comisión Total y Repartos */}
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">
                    Comisión Total de Éxito de la Operación (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      placeholder="5"
                      value={comisionTotalPorcentaje}
                      onChange={(e) => setComisionTotalPorcentaje(e.target.value)}
                      className="w-full bg-[#0A0A0A] border border-white/15 rounded-xl p-2 text-xs font-mono font-bold text-[#D4AF37] focus:border-[#D4AF37] outline-none"
                    />
                    <span className="absolute right-3 top-2 text-xs text-white/40">%</span>
                  </div>
                </div>

                {tipoCaptacion === 'COMPARTIDA_CORREDOR' && (
                  <div>
                    <label className="block text-[10px] text-white/60 mb-1">
                      Porcentaje para Corredor Colega (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="1"
                        placeholder="50"
                        value={porcentajeCompartido}
                        onChange={(e) => setPorcentajeCompartido(e.target.value)}
                        className="w-full bg-[#0A0A0A] border border-[#00FF88]/40 rounded-xl p-2 text-xs font-mono font-bold text-[#00FF88] focus:border-[#00FF88] outline-none"
                      />
                      <span className="absolute right-3 top-2 text-xs text-white/40">%</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Botones Rápidos de Porcentaje de Colegaje */}
              {tipoCaptacion === 'COMPARTIDA_CORREDOR' && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] text-white/50 block">
                    Selección rápida de reparto con colega:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '50 / 50 (Estándar)', val: '50' },
                      { label: '60 / 40 (40% Colega)', val: '40' },
                      { label: '70 / 30 (30% Colega)', val: '30' },
                      { label: '75 / 25 (25% Colega)', val: '25' },
                      { label: '80 / 20 (20% Colega)', val: '20' },
                    ].map((preset) => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() => setPorcentajeCompartido(preset.val)}
                        className={`text-[10px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                          porcentajeCompartido === preset.val
                            ? 'bg-[#00FF88]/20 border-[#00FF88] text-[#00FF88] font-bold'
                            : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Reparto Tripartito de Porcentajes (Esquema 3) */}
              {tipoCaptacion === 'INTERMEDIACION_TERCEROS' && (
                <div className="space-y-2 p-2.5 bg-purple-500/10 border border-purple-500/20 rounded-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-purple-300 uppercase tracking-wider">
                      Reparto Tripartito de Comisión (%)
                    </span>
                    <div className="flex items-center gap-1">
                      {[
                        { label: '33.3% Iguales', a: '33.33', t: '33.34' },
                        { label: '50% / 25% / 25%', a: '50', t: '25' },
                        { label: '40% / 40% / 20%', a: '40', t: '20' },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setPorcentajeNuestraAgencia(p.a);
                            setPorcentajeTercero(p.t);
                          }}
                          className="px-2 py-0.5 rounded text-[9px] font-mono bg-purple-900/40 hover:bg-purple-800/60 text-purple-200 border border-purple-400/30 transition cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="block text-[9px] text-[#D4AF37] font-semibold mb-0.5">% Nuestra Agencia</label>
                      <input
                        type="number"
                        step="0.5"
                        value={porcentajeNuestraAgencia}
                        onChange={(e) => setPorcentajeNuestraAgencia(e.target.value)}
                        className="w-full bg-[#0A0A0A] border border-[#D4AF37]/40 rounded-lg p-1.5 text-xs font-mono font-bold text-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-[#00FF88] font-semibold mb-0.5">% Segundo Colega</label>
                      <input
                        type="number"
                        disabled
                        value={numColegaTriPct}
                        className="w-full bg-[#0A0A0A] border border-[#00FF88]/40 rounded-lg p-1.5 text-xs font-mono font-bold text-[#00FF88] opacity-80"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-purple-300 font-semibold mb-0.5">% Tercero Involucrado</label>
                      <input
                        type="number"
                        step="0.5"
                        value={porcentajeTercero}
                        onChange={(e) => setPorcentajeTercero(e.target.value)}
                        className="w-full bg-[#0A0A0A] border border-purple-400/40 rounded-lg p-1.5 text-xs font-mono font-bold text-purple-300"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Cálculo en vivo de los Honorarios */}
              <div className="p-2.5 rounded-lg bg-black border border-white/10 text-[11px] space-y-1">
                <div className="flex justify-between text-white/60">
                  <span>Comisión Total ({comisionTotalPct}%):</span>
                  <span className="font-mono font-bold text-white">
                    ${totalComisionMontoUsd.toLocaleString()} USD (≈ ₡{totalComisionMontoCrc.toLocaleString()})
                  </span>
                </div>

                {tipoCaptacion === 'COMPARTIDA_CORREDOR' ? (
                  <>
                    <div className="flex justify-between text-[#D4AF37]">
                      <span>Honorarios {agencyBrandName} ({100 - sharedPct}%):</span>
                      <span className="font-mono font-bold">
                        ${agencyShareUsd.toLocaleString()} USD (≈ ₡{agencyShareCrc.toLocaleString()})
                      </span>
                    </div>
                    <div className="flex justify-between text-[#00FF88]">
                      <span>Honorarios Corredor Colega ({sharedPct}%):</span>
                      <span className="font-mono font-bold">
                        ${colegaShareUsd.toLocaleString()} USD (≈ ₡{colegaShareCrc.toLocaleString()})
                      </span>
                    </div>
                  </>
                ) : tipoCaptacion === 'INTERMEDIACION_TERCEROS' ? (
                  <>
                    <div className="flex justify-between text-[#D4AF37]">
                      <span>Honorarios {agencyBrandName} ({numAgencyTriPct}%):</span>
                      <span className="font-mono font-bold">
                        ${agencyShareUsd.toLocaleString()} USD (≈ ₡{agencyShareCrc.toLocaleString()})
                      </span>
                    </div>
                    <div className="flex justify-between text-[#00FF88]">
                      <span>Honorarios Segundo Colega ({numColegaTriPct}%):</span>
                      <span className="font-mono font-bold">
                        ${colegaShareUsd.toLocaleString()} USD (≈ ₡{colegaShareCrc.toLocaleString()})
                      </span>
                    </div>
                    <div className="flex justify-between text-purple-300">
                      <span>Honorarios Tercero Involucrado ({numTerceroPct}%):</span>
                      <span className="font-mono font-bold">
                        ${terceroShareUsd.toLocaleString()} USD (≈ ₡{terceroShareCrc.toLocaleString()})
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-[#D4AF37]">
                    <span>Honorarios Netos {agencyBrandName} (100%):</span>
                    <span className="font-mono font-bold">
                      ${totalComisionMontoUsd.toLocaleString()} USD (≈ ₡{totalComisionMontoCrc.toLocaleString()})
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* CAMPOS ESPECÍFICOS DEL CORREDOR COLEGA (SI ES COMPARTIDA O TRIPARTITA) */}
            {(tipoCaptacion === 'COMPARTIDA_CORREDOR' || tipoCaptacion === 'INTERMEDIACION_TERCEROS') && (
              <div className="p-3 rounded-xl bg-[#00FF88]/5 border border-[#00FF88]/20 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#00FF88] flex items-center gap-1.5">
                    <Handshake className="w-3.5 h-3.5" />
                    {tipoCaptacion === 'INTERMEDIACION_TERCEROS' ? 'Datos del Segundo Corredor Asociado:' : 'Datos del Corredor / Inmobiliaria Colega (Alianza):'}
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
                    <label className="block text-[10px] text-white/50 mb-0.5">
                      Nombre del Corredor Colega *
                    </label>
                    <input
                      type="text"
                      required={tipoCaptacion === 'COMPARTIDA_CORREDOR' || tipoCaptacion === 'INTERMEDIACION_TERCEROS'}
                      placeholder="Ej: Lic. Rodrigo Jiménez"
                      value={nombreCorredorColega}
                      onChange={(e) => setNombreCorredorColega(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-[#00FF88] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-0.5">
                      Inmobiliaria / Franquicia
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Century21, RE/MAX o Independiente"
                      value={empresaCorredorColega}
                      onChange={(e) => setEmpresaCorredorColega(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-[#00FF88] outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-0.5">
                      Teléfono / WhatsApp Colega *
                    </label>
                    <input
                      type="tel"
                      required={tipoCaptacion === 'COMPARTIDA_CORREDOR' || tipoCaptacion === 'INTERMEDIACION_TERCEROS'}
                      placeholder="+506 8888-7777"
                      value={telefonoCorredorColega}
                      onChange={(e) => setTelefonoCorredorColega(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-mono text-white focus:border-[#00FF88] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-0.5">
                      Correo Electrónico Colega
                    </label>
                    <input
                      type="email"
                      placeholder="colega@inmobiliaria.cr"
                      value={emailCorredorColega}
                      onChange={(e) => setEmailCorredorColega(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-[#00FF88] outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* CAMPOS ESPECÍFICOS DEL TERCERO INVOLUCRADO (ESQUEMA 3) */}
            {tipoCaptacion === 'INTERMEDIACION_TERCEROS' && (
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-purple-300 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    Datos del Tercero Involucrado (Quien Dispone del Inmueble):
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
                    <label className="block text-[10px] text-white/50 mb-0.5">
                      Nombre del Tercero *
                    </label>
                    <input
                      type="text"
                      required={tipoCaptacion === 'INTERMEDIACION_TERCEROS'}
                      placeholder="Ej: Don Carlos Arguedas"
                      value={nombreTercero}
                      onChange={(e) => setNombreTercero(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-purple-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-0.5">
                      Empresa / Origen del Tercero
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Dueño directo, Inmobiliaria aliada"
                      value={empresaTercero}
                      onChange={(e) => setEmpresaTercero(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-purple-400 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-white/50 mb-0.5">
                      Teléfono / WhatsApp Tercero *
                    </label>
                    <input
                      type="tel"
                      required={tipoCaptacion === 'INTERMEDIACION_TERCEROS'}
                      placeholder="+506 8888-0000"
                      value={telefonoTercero}
                      onChange={(e) => setTelefonoTercero(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-mono text-white focus:border-purple-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/50 mb-0.5">
                      Correo Electrónico Tercero
                    </label>
                    <input
                      type="email"
                      placeholder="tercero@inmuebles.cr"
                      value={emailTercero}
                      onChange={(e) => setEmailTercero(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-purple-400 outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* DATOS DEL PROPIETARIO */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-white/80 block">
                  {tipoCaptacion === 'COMPARTIDA_CORREDOR' || tipoCaptacion === 'INTERMEDIACION_TERCEROS'
                    ? 'Datos del Propietario Registrado (Opcional si es a través de colega/tercero):'
                    : 'Datos del Propietario Registrado:'}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Nombre Propietario</label>
                  <input
                    type="text"
                    placeholder="Ej: Carlos Alvarado M."
                    value={ownerNombre}
                    onChange={(e) => setOwnerNombre(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Teléfono Propietario</label>
                  <input
                    type="tel"
                    placeholder="+506 8888-9999"
                    value={ownerTelefono}
                    onChange={(e) => setOwnerTelefono(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-mono text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Cédula / Céd. Jurídica</label>
                  <input
                    type="text"
                    placeholder="1-0892-0451"
                    value={ownerCedula}
                    onChange={(e) => setOwnerCedula(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs font-mono text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Correo Propietario</label>
                  <input
                    type="email"
                    placeholder="propietario@correo.cr"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-white/50 mb-0.5">Notas Confidenciales del Acuerdo</label>
                <textarea
                  rows={2}
                  placeholder="Detalles sobre llaves, comisiones, acuerdos verbales o condiciones especiales..."
                  value={ownerNotas}
                  onChange={(e) => setOwnerNotas(e.target.value)}
                  className="w-full bg-[#050505] border border-white/10 rounded-lg p-2 text-xs text-white focus:border-[#D4AF37] outline-none resize-none"
                />
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* SECCIÓN 4: UBICACIÓN GEOGRÁFICA */}
          {/* ========================================================= */}
          <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-2.5">
            <span className="font-semibold text-white text-xs block">
              Ubicación Geográfica en Costa Rica
            </span>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-white/50 mb-1">Ubicación Descriptiva</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Santa Ana, San José"
                  className="w-full bg-[#0A0A0A] border border-white/15 rounded-lg p-2 text-xs text-white focus:border-[#D4AF37] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-white/50 mb-1">Zona</label>
                <input
                  type="text"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  placeholder="Pozos / Lindora"
                  className="w-full bg-[#0A0A0A] border border-white/15 rounded-lg p-2 text-xs text-white focus:border-[#D4AF37] outline-none"
                />
              </div>
            </div>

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

          {/* ========================================================= */}
          {/* SECCIÓN 4.5: VIDEO TOUR / RECORRIDO VIRTUAL */}
          {/* ========================================================= */}
          <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-3.5 space-y-3">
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
                        alert('Enlace de YouTube no válido.');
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
                  Vista Previa del Video en el Carrusel:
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

          {/* ========================================================= */}
          {/* SECCIÓN 5: FOTOGRAFÍAS DE PUBLICACIÓN (HASTA 20 IMÁGENES) */}
          {/* ========================================================= */}
          <div className="bg-[#050505] border border-white/10 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="font-semibold text-white text-xs">
                  Fotografías de Publicación
                </span>
              </div>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                galleryImages.length >= MAX_PROPERTY_IMAGES
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  : 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30'
              }`}>
                {galleryImages.length} / {MAX_PROPERTY_IMAGES} fotos
              </span>
            </div>

            <MultiSourceFileUploader
              onFilesSelected={handleMultiFilesSelected}
              maxFiles={MAX_PROPERTY_IMAGES - galleryImages.length}
              accept="image/*"
              allowCamera={true}
              allowDrive={true}
              label="Cargar fotos desde Rollo, Archivos, Cámara o Google Drive"
            />

            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={newImgUrl}
                onChange={(e) => setNewImgUrl(e.target.value)}
                placeholder="O pegar URL web de foto..."
                disabled={galleryImages.length >= MAX_PROPERTY_IMAGES}
                className="flex-1 bg-[#121212] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-white/30 font-mono outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                onClick={() => handleAddImage()}
                disabled={galleryImages.length >= MAX_PROPERTY_IMAGES}
                className="px-3 py-1.5 bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-black font-bold text-xs rounded-lg cursor-pointer transition shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Gestión táctil y responsiva de fotos cargadas */}
            {galleryImages.length > 0 ? (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs px-0.5">
                  <span className="font-semibold text-white/90 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Fotos cargadas ({galleryImages.length} de {MAX_PROPERTY_IMAGES}):</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleClearAllImages}
                    className="text-[11px] text-red-400 hover:text-red-300 active:text-red-200 transition cursor-pointer flex items-center gap-1 py-1 px-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Borrar todas</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 max-h-72 overflow-y-auto pr-1 p-1">
                  {galleryImages.map((img, idx) => {
                    const isCover = img === imageUrl;
                    return (
                      <div
                        key={`new-img-${idx}`}
                        className={`group relative rounded-xl overflow-hidden border bg-zinc-950 flex flex-col transition-all shadow-md ${
                          isCover ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/80' : 'border-white/10 hover:border-white/25'
                        }`}
                      >
                        {/* Contenedor de Imagen */}
                        <div className="relative aspect-video w-full overflow-hidden bg-black/60 flex items-center justify-center">
                          <img
                            src={img}
                            alt={`Foto ${idx + 1}`}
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

                          {/* BOTÓN DE BORRAR TÁCTIL (Tamaño optimizado 32x32 para toque con dedo en Android/iOS) */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleRemoveImage(idx);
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
                  No hay fotos seleccionadas aún. Puedes subir imágenes desde tu dispositivo o pegar URLs arriba.
                </p>
              </div>
            )}

            {/* Mobile-friendly Quick Save after uploading photos */}
            <div className="bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-xl p-3 flex flex-col sm:flex-row items-center justify-between gap-2.5 mt-2">
              <div className="text-[11px] text-white/90 text-center sm:text-left">
                <span className="font-semibold text-[#D4AF37] block">¿Cargó las imágenes de la propiedad?</span>
                Puede guardar la captación inmediatamente desde aquí.
              </div>
              <button
                type="submit"
                className="w-full sm:w-auto px-4 py-2 bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs rounded-xl shadow-md cursor-pointer transition flex items-center justify-center gap-1.5 shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Guardar Propiedad</span>
              </button>
            </div>
          </div>

          {/* Checklist Legal */}
          <div className="space-y-1.5 pt-1">
            <span className="font-semibold text-white/80 block text-[11px]">
              Expediente Jurídico Inicial:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="flex items-center gap-2 cursor-pointer bg-white/[0.02] p-2 rounded-lg border border-white/5">
                <input
                  type="checkbox"
                  checked={hasCfia}
                  onChange={(e) => setHasCfia(e.target.checked)}
                  className="rounded bg-[#050505] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37] cursor-pointer"
                />
                <span className="text-[10px] text-white/70">Plano Catastrado Oficial</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer bg-white/[0.02] p-2 rounded-lg border border-white/5">
                <input
                  type="checkbox"
                  checked={hasRegistry}
                  onChange={(e) => setHasRegistry(e.target.checked)}
                  className="rounded bg-[#050505] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37] cursor-pointer"
                />
                <span className="text-[10px] text-white/70">Estudio Registral al día</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer bg-white/[0.02] p-2 rounded-lg border border-white/5">
                <input
                  type="checkbox"
                  checked={hasWater}
                  onChange={(e) => setHasWater(e.target.checked)}
                  className="rounded bg-[#050505] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37] cursor-pointer"
                />
                <span className="text-[10px] text-white/70">Disponibilidad AyA / Luz</span>
              </label>
            </div>
          </div>

          {/* Subida y Gestión de Documentos Legales de la Propiedad */}
          <div className="p-3 sm:p-4 rounded-xl bg-[#080808] border border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>Documentos Legales & Expediente</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold">
                      {legalDocuments.length} adjuntos
                    </span>
                  </h4>
                  <p className="text-[10px] text-white/50">
                    Plano catastrado, estudio de registro, uso de suelo, carta de agua, opción o contrato.
                  </p>
                </div>
              </div>
            </div>

            {/* Selector de subida */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white/[0.02] p-2.5 rounded-xl border border-white/5">
              <div className="sm:col-span-4 space-y-1">
                <label className="text-[10px] text-white/60 font-medium">Tipo de Documento:</label>
                <select
                  value={legalDocType}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLegalDocType(val);
                    if (val === 'PLANO_CATASTRADO') setLegalDocName('Plano Catastrado visado oficial');
                    else if (val === 'ESTUDIO_REGISTRO') setLegalDocName('Estudio de Registro Nacional al día');
                    else if (val === 'CONTRATO_CORRETAJE') setLegalDocName('Contrato de Corretaje Inmobiliario');
                    else if (val === 'USO_DE_SUELO') setLegalDocName('Certificado de Uso de Suelo Municipal');
                    else if (val === 'DISPONIBILIDAD_AGUA') setLegalDocName('Carta de Disponibilidad de Agua');
                    else if (val === 'OPCION_COMPRAVENTA') setLegalDocName('Opción de Compraventa');
                    else setLegalDocName('Documento Legal Adicional');
                  }}
                  className="w-full bg-[#121212] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="PLANO_CATASTRADO">Plano Catastrado</option>
                  <option value="ESTUDIO_REGISTRO">Estudio de Registro</option>
                  <option value="CONTRATO_CORRETAJE">Contrato de Corretaje</option>
                  <option value="USO_DE_SUELO">Uso de Suelo</option>
                  <option value="DISPONIBILIDAD_AGUA">Carta de Agua / Luz</option>
                  <option value="OPCION_COMPRAVENTA">Opción de Compraventa</option>
                  <option value="OTRO">Otro Documento</option>
                </select>
              </div>

              <div className="sm:col-span-5 space-y-1">
                <label className="text-[10px] text-white/60 font-medium">Nombre / Descripción:</label>
                <input
                  type="text"
                  value={legalDocName}
                  onChange={(e) => setLegalDocName(e.target.value)}
                  placeholder="Ej. Plano Catastrado visado"
                  className="w-full bg-[#121212] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="sm:col-span-3 space-y-1">
                <label className="text-[10px] text-white/60 font-medium">Estado:</label>
                <select
                  value={legalDocStatus}
                  onChange={(e) => setLegalDocStatus(e.target.value as any)}
                  className="w-full bg-[#121212] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="VERIFICADO">Verificado</option>
                  <option value="EN_REVISION">En Revisión</option>
                  <option value="PENDIENTE">Pendiente</option>
                </select>
              </div>

              <div className="sm:col-span-12 flex flex-col sm:flex-row items-center gap-2 pt-1">
                <input
                  type="file"
                  id="new-captation-doc-file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setLegalDocFile(file);
                    if (file && (!legalDocName || legalDocName.startsWith('Documento'))) {
                      setLegalDocName(file.name.replace(/\.[^/.]+$/, ''));
                    }
                  }}
                  className="hidden"
                />
                <label
                  htmlFor="new-captation-doc-file"
                  className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-white/20 bg-white/5 hover:bg-white/10 text-white/80 text-xs cursor-pointer transition truncate"
                >
                  <File className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">
                    {legalDocFile ? legalDocFile.name : 'Seleccionar Archivo (PDF, Word, Imagen)...'}
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!legalDocFile || isUploadingLegalDoc}
                  onClick={handleUploadLegalDocument}
                  className="w-full sm:w-auto px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 shadow-sm"
                >
                  {isUploadingLegalDoc ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Subiendo...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Adjuntar Documento</span>
                    </>
                  )}
                </button>
              </div>

              {legalDocError && (
                <div className="sm:col-span-12 p-2 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-[11px] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{legalDocError}</span>
                </div>
              )}
            </div>

            {/* Listado de documentos adjuntos */}
            {legalDocuments.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] uppercase tracking-wider text-white/50 font-bold block">
                  Documentos cargados ({legalDocuments.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {legalDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                          <FileText className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate text-xs">{doc.nombre}</p>
                          <div className="flex items-center gap-2 text-[10px] text-white/50">
                            <span className="uppercase text-emerald-400 font-medium">
                              {doc.tipo.replace('_', ' ')}
                            </span>
                            {doc.sizeKb && <span>• {doc.sizeKb} KB</span>}
                            <span>• {doc.status || 'VERIFICADO'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {doc.url && (
                          <a
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white"
                            title="Ver documento"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteLegalDoc(doc.id)}
                          className="p-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300"
                          title="Eliminar documento"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Alertas Automáticas a Clientes Afines */}
          <div className="p-3 bg-gradient-to-r from-[#D4AF37]/10 via-[#0F172A] to-blue-500/10 border border-[#D4AF37]/30 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-white block">
                  Alertas Automáticas a Clientes Afines
                </span>
                <span className="text-[10px] text-white/60">
                  Notificar por correo o WhatsApp a clientes del CRM cuyos criterios de búsqueda coincidan con esta nueva propiedad
                </span>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={autoAlertClients}
                onChange={(e) => setAutoAlertClients(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#D4AF37]"></div>
            </label>
          </div>

          </div>

          {/* Action Buttons - Sticky and always accessible on mobile */}
          <div className="flex gap-2.5 p-3.5 sm:p-4 border-t border-white/10 bg-[#0A0A0A] shrink-0 sticky bottom-0 z-30 shadow-[0_-8px_20px_rgba(0,0,0,0.85)]">
            <button
              type="button"
              onClick={handleModalClose}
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
                  Guardar Propiedad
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
