import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Key,
  User,
  UserCheck,
  Phone,
  Mail,
  Building,
  DollarSign,
  FileText,
  CheckCircle2,
  Link2,
  Sparkles,
  Shield,
  ShieldCheck,
  Home,
  Compass,
  BedDouble,
  Bath,
  Maximize2,
  Check,
  Percent,
  Search,
  Users,
  MessageCircle,
  Bell,
  Sliders,
  Smartphone,
  Eye,
  Send,
  Copy,
  Trash2,
  Flame,
  Sun,
  Snowflake,
  Zap,
  TrendingUp,
  Bot,
  RefreshCw,
  ExternalLink,
  MapPin,
  ListTodo,
  ArrowLeftRight,
  Handshake,
  CalendarCheck,
  Briefcase,
  Plus,
} from 'lucide-react';
import {
  ClientRecord,
  ClientCategory,
  ContactMainRole,
  BuyerSearchStatus,
  Property,
  ClientAlertConfig,
  LeadTemperature,
  LeadPriorityLevel,
  WhatsAppExtractedCustomerInfo,
  WhatsAppCapturedConversation,
  ColegajeFunnelStage,
  ColegajeBrokerDirection,
  ClientNote,
  ClientActivity,
  ClientPropertyShareRecord,
} from '../../types';
import { ClientFollowUpManager } from './ClientFollowUpManager';
import { resolvePropertyDualPrices, getCurrentExchangeRateSync } from '../../services/currency';
import { ClientModalWhatsAppTab } from './ClientModalWhatsAppTab';
import { ClientModalAlertsTab } from './ClientModalAlertsTab';
import {
  getDefaultAlertConfig,
  generateAlertEmailContent,
  generateAlertWhatsAppMessage,
} from '../../services/clientAlertsService';
import {
  getLocalWhatsAppConversations,
  saveLocalWhatsAppConversations,
  saveWhatsAppConversation,
  extractCustomerInfoWithAI,
} from '../../services/whatsAppCaptureService';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';
import { findMatchingPropertiesForClient } from '../../services/smartMatchingService';
import { buildWhatsAppUrl } from '../../utils/phoneUtils';
import {
  cleanRemnantObservationText,
  getLocalClients,
  isGenericClientName,
  normalizePhoneKey,
  checkClientDuplicateOnServer,
  type ClientDuplicateCheckResult,
} from '../../services/clientDirectory';
import { isTitularUser, resolveUserAgentId } from '../../utils/crmPermissions';
import { getMergedClientProperties, recordPropertyShare } from '../../services/crmFollowUpService';
import { PropertySelectorModal } from './PropertySelectorModal';

interface ClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (clientData: Partial<ClientRecord>) => Promise<void>;
  onDelete?: (clientId: string) => Promise<void> | void;
  clientToEdit?: ClientRecord | null;
  propertiesList: Property[];
}

export const ClientModal: React.FC<ClientModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  clientToEdit,
  propertiesList,
}) => {
  const parseSafeNum = (val: any): number | undefined => {
    if (val === undefined || val === null || val === '') return undefined;
    if (typeof val === 'number') return isNaN(val) || !isFinite(val) ? undefined : val;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    if (!cleaned) return undefined;
    const n = Number(cleaned);
    return isNaN(n) || !isFinite(n) ? undefined : n;
  };

  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [cedula, setCedula] = useState('');
  
  // Primary role differentiation requested by user:
  // 1. Comprador
  // 2. Propietario
  // 3. Captación a la que aún no se le ha encontrado propiedad
  // 4. Asesor con el que se compartirá comisión
  const [rolContacto, setRolContacto] = useState<ContactMainRole>('COMPRADOR');
  const [categoria, setCategoria] = useState<ClientCategory>('CLIENTE_COMPRADOR');
  const [canalOrigen, setCanalOrigen] = useState<'DIRECTO' | 'WHATSAPP' | 'MESSENGER_MARKETPLACE' | 'PORTAL_WEB' | 'REFERIDO'>('DIRECTO');

  // Asesor / Colega commission sharing
  const [esAsesorExterno, setEsAsesorExterno] = useState(false);
  const [empresaAsesor, setEmpresaAsesor] = useState('');
  const [comisionCompartidaPct, setComisionCompartidaPct] = useState<number>(50);
  const [detallesComision, setDetallesComision] = useState('');
  const [colegajeDirection, setColegajeDirection] = useState<ColegajeBrokerDirection>('CORREDOR_NOS_SOLICITA');
  const [colegajeFunnelStage, setColegajeFunnelStage] = useState<ColegajeFunnelStage>('CONTACTO_ALIANZA');
  const [colegajeComisionTotalPct, setColegajeComisionTotalPct] = useState<number>(5);
  const [notasHistorial, setNotasHistorial] = useState<ClientNote[]>([]);
  const [actividades, setActividades] = useState<ClientActivity[]>([]);
  const [propiedadesCompartidas, setPropiedadesCompartidas] = useState<ClientPropertyShareRecord[]>([]);

  // Subclasificación de comprador
  const [subclasificacionComprador, setSubclasificacionComprador] = useState<BuyerSearchStatus>('SIN_PROPIEDAD');

  // Tipo de propiedad y requerimientos
  const [tipoPropiedad, setTipoPropiedad] = useState<'Lote' | 'Casa' | 'Apartamento' | 'Bodega' | 'Edificio comercial' | 'General'>('Casa');
  const [zonaDeseada, setZonaDeseada] = useState('');
  const [habitacionesReq, setHabitacionesReq] = useState<number | string>('');
  const [banosReq, setBanosReq] = useState<number | string>('');
  const [usoSueloReq, setUsoSueloReq] = useState('');
  const [areaTerrenoMinM2, setAreaTerrenoMinM2] = useState<number | string>('');

  // Propiedad enlazada & Portafolio Multi-Propiedad
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('');
  const [customPropertyTitle, setCustomPropertyTitle] = useState('');
  const [customPropertyRef, setCustomPropertyRef] = useState('');
  const [customPropertyImage, setCustomPropertyImage] = useState('');
  const [customPropertyLocation, setCustomPropertyLocation] = useState('');
  const [newPropToAddId, setNewPropToAddId] = useState<string>('');
  const [isPropertyPickerOpen, setIsPropertyPickerOpen] = useState<boolean>(false);

  // Persona / Corredor Colega que nos compartió la propiedad (Acuerdo 50/50)
  const [sharedColleagueName, setSharedColleagueName] = useState<string>('');
  const [sharedColleaguePhone, setSharedColleaguePhone] = useState<string>('');
  const [sharedColleagueCompany, setSharedColleagueCompany] = useState<string>('');
  const [sharedColleagueSplitPct, setSharedColleagueSplitPct] = useState<number>(50);

  const detectBrokerFromProperty = (prop?: Property | null) => {
    if (!prop) return null;
    const ref = (prop.ref || '').toUpperCase();
    if (prop.propietario?.nombreCorredorColega) {
      return {
        name: prop.propietario.nombreCorredorColega,
        phone: prop.propietario.telefonoCorredorColega || '',
        company: prop.propietario.empresaCorredorColega || 'Inmobiliaria Aliada',
        split: prop.propietario.porcentajeColega || 50,
      };
    }
    if (ref.startsWith('JEN-') || (prop.exclusiveBroker && prop.exclusiveBroker.toLowerCase().includes('jenny'))) {
      return { name: 'Jenny Navarro', phone: '+506 7147-8751', company: 'Jenny Navarro Bienes Raíces', split: 50 };
    }
    if (ref.startsWith('GUS-') || (prop.exclusiveBroker && prop.exclusiveBroker.toLowerCase().includes('gustavo'))) {
      return { name: 'Gustavo Romero', phone: '+506 7258-1008', company: 'Inmobiliaria Aliada', split: 50 };
    }
    if (ref.startsWith('OLG-') || (prop.exclusiveBroker && prop.exclusiveBroker.toLowerCase().includes('olga'))) {
      return { name: 'Olga Martha', phone: '', company: 'Inmobiliaria Independiente', split: 50 };
    }
    if (ref.startsWith('ROB-') || (prop.exclusiveBroker && prop.exclusiveBroker.toLowerCase().includes('roberto'))) {
      return { name: 'Roberto López', phone: '+506 8820-2020', company: 'Inmobiliaria Aliada', split: 50 };
    }
    if (ref.startsWith('GEI-') || (prop.exclusiveBroker && prop.exclusiveBroker.toLowerCase().includes('geilyn'))) {
      return { name: 'Geilyn Valverde', phone: '', company: 'Inmobiliaria Aliada', split: 50 };
    }
    if (prop.corredoresCompartidos && prop.corredoresCompartidos.length > 0) {
      const b = prop.corredoresCompartidos[0];
      return {
        name: b.nombre,
        phone: b.telefono || '',
        company: b.empresa || 'Agencia Aliada',
        split: b.porcentajeComision || 50,
      };
    }
    return null;
  };

  const selectedPropertyToAdd = useMemo(
    () => propertiesList.find((p) => p.id === newPropToAddId) || null,
    [propertiesList, newPropToAddId]
  );
  const [newPropRelType, setNewPropRelType] = useState<ClientPropertyShareRecord['tipoRelacion']>('VISITADA');
  const [newPropNotes, setNewPropNotes] = useState<string>('');
  const [newPropSeqAdvisorId, setNewPropSeqAdvisorId] = useState<string>('');
  const [newPropSeqClientId, setNewPropSeqClientId] = useState<string>('');

  const directoryContacts = useMemo(() => getLocalClients(), [isOpen, clientToEdit]);
  const directoryBrokers = useMemo(
    () =>
      directoryContacts.filter(
        (c) =>
          c.id !== clientToEdit?.id &&
          (c.rolContacto === 'ASESOR_COMISION' || c.categoria === 'ASESOR_INMOBILIARIO' || c.esAsesorExterno)
      ),
    [directoryContacts, clientToEdit]
  );
  const directoryBuyers = useMemo(
    () =>
      directoryContacts.filter(
        (c) =>
          c.id !== clientToEdit?.id &&
          c.rolContacto !== 'ASESOR_COMISION' &&
          c.categoria !== 'ASESOR_INMOBILIARIO'
      ),
    [directoryContacts, clientToEdit]
  );

  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);
  const isTitular = isTitularUser(user, settings);
  const currentBrandName = settings?.agencyName || 'Terravia Bienes Raíces';
  const [duplicateWarning, setDuplicateWarning] = useState<ClientDuplicateCheckResult | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setDuplicateWarning(null);
      return;
    }
    const digits = (telefono || '').replace(/\D/g, '');
    const cleanEm = (email || '').trim();
    if (digits.length < 8 && !cleanEm.includes('@')) {
      setDuplicateWarning(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      checkClientDuplicateOnServer(telefono, email, clientToEdit?.id).then((res) => {
        if (!cancelled) {
          setDuplicateWarning(res.exists && !res.ownedByCaller ? res : null);
        }
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, telefono, email, clientToEdit?.id]);

  // Comercial
  const [presupuesto, setPresupuesto] = useState<number | string>('');
  const [moneda, setMoneda] = useState<'USD' | 'CRC'>('USD');
  const [estadoSeguimiento, setEstadoSeguimiento] = useState<ClientRecord['estadoSeguimiento']>('ACTIVO');
  const [salesFunnelStage, setSalesFunnelStage] = useState<SalesFunnelStage>('LEAD');
  const [asesorResponsable, setAsesorResponsable] = useState(activeAdvisor.name || 'Director Inmobiliario');

  const advisorOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { name: string; role?: string }[] = [];
    const addOption = (name?: string, role?: string) => {
      const clean = (name || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      options.push({ name: clean, role });
    };
    if (Array.isArray(settings?.agents)) {
      settings.agents.forEach((ag) => addOption(ag?.name, ag?.role));
    }
    addOption(activeAdvisor?.name, activeAdvisor?.role);
    addOption(asesorResponsable);
    addOption('Director Inmobiliario', 'Dirección');
    return options;
  }, [settings?.agents, activeAdvisor?.name, activeAdvisor?.role, asesorResponsable]);
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeletingClient, setIsDeletingClient] = useState(false);

  // Configuración de alertas automáticas para nuevos inmuebles
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [alertChannelEmail, setAlertChannelEmail] = useState(true);
  const [alertChannelWhatsApp, setAlertChannelWhatsApp] = useState(true);
  const [alertEmailRecipient, setAlertEmailRecipient] = useState('');
  const [alertWhatsAppRecipient, setAlertWhatsAppRecipient] = useState('');
  const [alertMinScore, setAlertMinScore] = useState<number>(65);
  const [alertFrequency, setAlertFrequency] = useState<'IMMEDIATE' | 'DAILY_DIGEST'>('IMMEDIATE');
  const [alertOperation, setAlertOperation] = useState<'VENTA' | 'ALQUILER' | 'AMBAS'>('VENTA');
  const [alertPropertyTypes, setAlertPropertyTypes] = useState<string[]>(['Casa', 'Apartamento']);
  const [alertZones, setAlertZones] = useState('');
  const [showAlertPreview, setShowAlertPreview] = useState(false);
  const [previewTab, setPreviewTab] = useState<'email' | 'whatsapp'>('email');

  // Modal navigation tab: 'datos' | 'whatsapp' | 'alertas' | 'matching' | 'seguimiento'
  const [activeModalTab, setActiveModalTab] = useState<'datos' | 'whatsapp' | 'alertas' | 'matching' | 'seguimiento'>('datos');
  const [justDispatchedPropId, setJustDispatchedPropId] = useState<string | null>(null);

  // WhatsApp Extraction, Temperature & Priority States
  const [temperaturaCliente, setTemperaturaCliente] = useState<LeadTemperature>('TIBIO');
  const [temperaturaVenta, setTemperaturaVenta] = useState<LeadTemperature | null>(null);
  const [temperaturaCompra, setTemperaturaCompra] = useState<LeadTemperature | null>('TIBIO');
  const [temperaturaAlquiler, setTemperaturaAlquiler] = useState<LeadTemperature | null>(null);
  const [prioridadNivel, setPrioridadNivel] = useState<LeadPriorityLevel>('MEDIA');
  const [prioridadScore, setPrioridadScore] = useState<number | string>('70');
  const [prioridadRecomendacion, setPrioridadRecomendacion] = useState('');
  const [precioVentaPrevisto, setPrecioVentaPrevisto] = useState<number | string>('');
  const [presupuestoAlquiler, setPresupuestoAlquiler] = useState<number | string>('');
  const [whatsappExtraction, setWhatsappExtraction] = useState<WhatsAppExtractedCustomerInfo | undefined>(undefined);
  const [pasteModalChatText, setPasteModalChatText] = useState('');
  const [isExtractingModalAI, setIsExtractingModalAI] = useState(false);
  const [directWhatsAppReplyText, setDirectWhatsAppReplyText] = useState('');

  // Find any captured conversations associated with this client
  const clientWhatsAppConversations = useMemo(() => {
    if (!clientToEdit && !telefono) return [];
    const all = getLocalWhatsAppConversations();
    const targetKey = normalizePhoneKey(telefono || clientToEdit?.telefono);
    const fullDigits = (telefono || clientToEdit?.telefono || '').replace(/\D/g, '');
    const clientNameLower = (clientToEdit?.nombre || '').toLowerCase().trim();
    const allowNameMatch = Boolean(clientNameLower && !isGenericClientName(clientToEdit?.nombre));
    return all.filter((conv) => {
      if (clientToEdit?.id && conv.clientId === clientToEdit.id) return true;
      const convKey = normalizePhoneKey(conv.clientTelefono);
      const convDigits = (conv.clientTelefono || '').replace(/\D/g, '');
      if (targetKey.length >= 8 && convKey.length >= 8 && targetKey === convKey) return true;
      if (fullDigits.length >= 7 && convDigits.length >= 7 && fullDigits === convDigits) return true;
      if (
        allowNameMatch &&
        conv.clientNombre &&
        !isGenericClientName(conv.clientNombre) &&
        conv.clientNombre.toLowerCase().trim() === clientNameLower
      ) {
        return true;
      }
      return false;
    });
  }, [clientToEdit, telefono, isOpen]);

  const handleExtractFromPastedChat = async () => {
    if (!pasteModalChatText.trim()) return;
    setIsExtractingModalAI(true);
    try {
      const extracted = await extractCustomerInfoWithAI(pasteModalChatText, settings?.generalWhatsapp);
      setWhatsappExtraction(extracted);
      if (extracted.nombre && (!nombre || nombre === 'Nuevo Contacto')) setNombre(extracted.nombre);
      if (extracted.telefono && !telefono) setTelefono(extracted.telefono);
      if (extracted.tipoPropiedad) setTipoPropiedad(extracted.tipoPropiedad as any);
      if (extracted.ubicacion && !zonaDeseada && extracted.ubicacion !== 'Gran Área Metropolitana (GAM), Costa Rica' && extracted.ubicacion !== 'Costa Rica') {
        setZonaDeseada(extracted.ubicacion);
      }
      if (extracted.presupuestoCompra) setPresupuesto(extracted.presupuestoCompra.toString());
      if (extracted.precioVentaPrevisto) setPrecioVentaPrevisto(extracted.precioVentaPrevisto.toString());
      if (extracted.presupuestoAlquiler) setPresupuestoAlquiler(extracted.presupuestoAlquiler.toString());
      if (extracted.temperatura?.global) setTemperaturaCliente(extracted.temperatura.global);
      if (extracted.temperatura?.paraVenta !== undefined) setTemperaturaVenta(extracted.temperatura.paraVenta);
      if (extracted.temperatura?.paraCompra !== undefined) setTemperaturaCompra(extracted.temperatura.paraCompra);
      if (extracted.temperatura?.paraAlquiler !== undefined) setTemperaturaAlquiler(extracted.temperatura.paraAlquiler);
      if (extracted.prioridad?.nivel) setPrioridadNivel(extracted.prioridad.nivel);
      if (extracted.prioridad?.score !== undefined) setPrioridadScore(extracted.prioridad.score.toString());
      if (extracted.prioridad?.recomendacion) setPrioridadRecomendacion(extracted.prioridad.recomendacion);
      if (extracted.detallesClave?.habitaciones) setHabitacionesReq(extracted.detallesClave.habitaciones.toString());
      if (extracted.detallesClave?.banos) setBanosReq(extracted.detallesClave.banos.toString());
      if (extracted.detallesClave?.areaTerrenoM2) setAreaTerrenoMinM2(extracted.detallesClave.areaTerrenoM2.toString());
      if (extracted.detallesClave?.usoSuelo) setUsoSueloReq(extracted.detallesClave.usoSuelo);
      const cleanedObs = cleanRemnantObservationText(extracted.detallesClave?.datosParaPublicacionOBusqueda);
      if (cleanedObs && !notas) setNotas(cleanedObs);

      // Auto assign role
      if (extracted.intencion === 'VENTA') {
        handleSelectRole('PROPIETARIO');
      } else if (extracted.intencion === 'COMPRA') {
        handleSelectRole('COMPRADOR');
      }

      // Save as captured conversation record linked to this contact
      const newConv: WhatsAppCapturedConversation = {
        id: `wa-${Date.now()}`,
        clientId: clientToEdit?.id,
        clientNombre: extracted.nombre || nombre || 'Contacto WhatsApp',
        clientTelefono: extracted.telefono || telefono || settings.generalWhatsapp || '',
        agencyWhatsappNumber: settings.generalWhatsapp || '50670255586',
        agencyAdvisorName: activeAdvisor.name || 'Director Inmobiliario',
        fechaCaptura: new Date().toISOString(),
        ultimaActualizacion: new Date().toISOString(),
        origen: 'INGESTA_MANUAL',
        mensajes: [
          {
            id: `msg-${Date.now()}`,
            remitente: 'CLIENTE',
            texto: pasteModalChatText.trim(),
            timestamp: new Date().toISOString(),
          },
        ],
        extraccion: extracted,
        estadoCrm: 'CAPTURADO',
      };
      await saveWhatsAppConversation(newConv);
      setPasteModalChatText('');
    } catch (err: any) {
      console.error('Error extrayendo con IA:', err);
      alert('No se pudo extraer la información con IA: ' + (err.message || err));
    } finally {
      setIsExtractingModalAI(false);
    }
  };

  const loadedClientIdRef = useRef<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const handleSafeClose = () => {
    if (isDirty) {
      const confirmClose = window.confirm(
        '¿Desea cerrar la ficha del contacto? Se perderán los datos ingresados no guardados.'
      );
      if (!confirmClose) return;
    }
    setIsDirty(false);
    onClose();
  };

  // Load client data when editing or opening
  useEffect(() => {
    if (!isOpen) {
      loadedClientIdRef.current = null;
      return;
    }
    const currentId = clientToEdit?.id || 'new';
    if (loadedClientIdRef.current === currentId) {
      return; // Do not overwrite user edits if object reference re-renders while open
    }
    loadedClientIdRef.current = currentId;
    setIsDirty(false);

    setSaving(false);
    setPasteModalChatText('');
    setDirectWhatsAppReplyText('');
    setIsExtractingModalAI(false);

    if (clientToEdit) {
      setNombre(clientToEdit.nombre || '');
      setTelefono(clientToEdit.telefono || '');
      setEmail(clientToEdit.email || '');
      setCedula(clientToEdit.cedula || '');

      // Determine main role
      if (
        clientToEdit.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD' ||
        clientToEdit.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD' ||
        clientToEdit.categoria === 'ASESOR_INMOBILIARIO' ||
        clientToEdit.esAsesorExterno ||
        clientToEdit.rolContacto === 'ASESOR_COMISION'
      ) {
        setRolContacto('ASESOR_COMISION');
      } else if (clientToEdit.rolContacto) {
        setRolContacto(clientToEdit.rolContacto);
      } else if (clientToEdit.categoria === 'CLIENTE_BUSCANDO_ALQUILER' || clientToEdit.divisionCrm === 'CLIENTE_BUSCANDO_ALQUILER') {
        setRolContacto('INQUILINO');
      } else if (clientToEdit.categoria === 'PROPIETARIO_ALQUILER' || clientToEdit.divisionCrm === 'PROPIETARIO_EN_ALQUILER') {
        setRolContacto('PROPIETARIO_ALQUILER');
      } else if (clientToEdit.categoria === 'PROPIETARIO_VENDIENDO' || clientToEdit.divisionCrm === 'CLIENTE_VENDEDOR') {
        setRolContacto('PROPIETARIO');
      } else if (clientToEdit.subclasificacionComprador === 'SIN_PROPIEDAD') {
        setRolContacto('CAPTACION_SIN_PROPIEDAD');
      } else {
        setRolContacto('COMPRADOR');
      }

      const initialBrokerDirection: ColegajeBrokerDirection =
        clientToEdit.colegajeDirection ||
        (clientToEdit.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD' ? 'CORREDOR_LE_SOLICITAMOS' : 'CORREDOR_NOS_SOLICITA');

      setCategoria(clientToEdit.categoria || 'CLIENTE_COMPRADOR');
      setCanalOrigen(clientToEdit.canalOrigen || 'DIRECTO');
      setTipoPropiedad(clientToEdit.tipoPropiedad || 'Casa');
      setEsAsesorExterno(
        !!clientToEdit.esAsesorExterno ||
        clientToEdit.categoria === 'ASESOR_INMOBILIARIO' ||
        clientToEdit.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD' ||
        clientToEdit.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD'
      );
      setEmpresaAsesor(clientToEdit.empresaAsesor || '');
      setComisionCompartidaPct(clientToEdit.comisionCompartidaPct !== undefined ? clientToEdit.comisionCompartidaPct : (clientToEdit.colegajeComisionPct ?? 50));
      setDetallesComision(clientToEdit.detallesComision || '');
      const normalizeColegStage = (st?: string): ColegajeFunnelStage => {
        if (!st) return 'CONTACTO_ALIANZA';
        if (st === 'CONTACTO_INICIAL' || st === 'CONTACTO_ALIANZA') return 'CONTACTO_ALIANZA';
        if (st === 'PROPUESTAS_ENVIADAS' || st === 'PROPIEDADES_PROPUESTAS') return 'PROPIEDADES_PROPUESTAS';
        if (st === 'VISITA_COORDINADA' || st === 'VISITA_CONJUNTA') return 'VISITA_CONJUNTA';
        if (st === 'OFERTA_EN_CURSO') return 'OFERTA_EN_CURSO';
        if (st === 'CIERRE_ACUERDO' || st === 'CIERRE_Y_COMISION') return 'CIERRE_Y_COMISION';
        if (st === 'GANADA_COMISION_COBRADA' || st === 'GANADA') return 'GANADA';
        if (st === 'PERDIDA') return 'PERDIDA';
        return 'CONTACTO_ALIANZA';
      };
      setColegajeDirection(initialBrokerDirection);
      setColegajeFunnelStage(normalizeColegStage(clientToEdit.colegajeFunnelStage));
      setColegajeComisionTotalPct(clientToEdit.colegajeComisionTotalPct ?? 5);
      setNotasHistorial(clientToEdit.notasHistorial || []);
      setActividades(clientToEdit.actividades || []);
      setPropiedadesCompartidas(getMergedClientProperties(clientToEdit, propertiesList));
      setNewPropToAddId('');
      setNewPropNotes('');
      setNewPropSeqAdvisorId('');
      setNewPropSeqClientId('');
      setNewPropRelType(
        clientToEdit.rolContacto === 'ASESOR_COMISION' ||
        clientToEdit.categoria === 'ASESOR_INMOBILIARIO' ||
        clientToEdit.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD' ||
        clientToEdit.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD'
          ? initialBrokerDirection === 'CORREDOR_LE_SOLICITAMOS'
            ? 'COLEGA_NOS_COMPARTIO'
            : 'COLEGAJE_COMISION_COMPARTIDA'
          : 'VISITADA'
      );

      setSubclasificacionComprador(
        clientToEdit.subclasificacionComprador ||
        (clientToEdit.propertyId ? 'PROPIEDAD_ENCONTRADA' : 'SIN_PROPIEDAD')
      );
      const rawZona = clientToEdit.zonaDeseada || clientToEdit.propertyLocation || '';
      setZonaDeseada(
        rawZona === 'Gran Área Metropolitana (GAM), Costa Rica' || rawZona === 'Costa Rica'
          ? ''
          : rawZona
      );
      setHabitacionesReq(clientToEdit.habitacionesReq !== undefined ? clientToEdit.habitacionesReq.toString() : '');
      setBanosReq(clientToEdit.banosReq !== undefined ? clientToEdit.banosReq.toString() : '');
      setUsoSueloReq(clientToEdit.usoSueloReq || '');
      setAreaTerrenoMinM2(clientToEdit.areaTerrenoMinM2 !== undefined ? clientToEdit.areaTerrenoMinM2.toString() : '');

      setSelectedPropertyId(clientToEdit.propertyId || '');
      setCustomPropertyTitle(clientToEdit.propertyTitle || '');
      setCustomPropertyRef(clientToEdit.propertyRef || '');
      setCustomPropertyImage(clientToEdit.propertyImage || '');
      setCustomPropertyLocation(clientToEdit.propertyLocation || '');

      // Cargar colega que compartió la propiedad si existe
      const existingBrokerShare = clientToEdit.propiedadesCompartidas?.find(
        (p) => p.tipoRelacion === 'COLEGA_NOS_COMPARTIO' || (p.asesoresEnSecuencia && p.asesoresEnSecuencia.length > 0) || (p as any).nombreCorredorColega
      );
      const existingSeqAdv = existingBrokerShare?.asesoresEnSecuencia?.[0];
      const existingBrokerName = existingSeqAdv?.nombre || (existingBrokerShare as any)?.nombreCorredorColega || (clientToEdit as any)?.colegajeAsociadoNombre || (clientToEdit as any)?.nombreCorredorColega || '';
      const existingBrokerPhone = existingSeqAdv?.telefono || (existingBrokerShare as any)?.telefonoCorredorColega || (clientToEdit as any)?.colegajeAsociadoTelefono || (clientToEdit as any)?.telefonoCorredorColega || '';
      const existingBrokerCompany = existingSeqAdv?.empresa || (existingBrokerShare as any)?.empresaCorredorColega || (clientToEdit as any)?.colegajeAsociadoEmpresa || (clientToEdit as any)?.empresaCorredorColega || '';
      const existingBrokerSplit = existingSeqAdv?.porcentajeComision || (existingBrokerShare as any)?.porcentajeComisionPactado || (clientToEdit as any)?.colegajeAsociadoComisionPct || 50;

      setSharedColleagueName(existingBrokerName);
      setSharedColleaguePhone(existingBrokerPhone);
      setSharedColleagueCompany(existingBrokerCompany);
      setSharedColleagueSplitPct(existingBrokerSplit);

      setPresupuesto(clientToEdit.presupuesto ? clientToEdit.presupuesto.toString() : '');
      setMoneda(clientToEdit.moneda || 'USD');
      setEstadoSeguimiento(clientToEdit.estadoSeguimiento || 'ACTIVO');
      setSalesFunnelStage(clientToEdit.salesFunnelStage || 'LEAD');
      setAsesorResponsable(clientToEdit.asesorResponsable || activeAdvisor.name || 'Director Inmobiliario');
      setNotas(cleanRemnantObservationText(clientToEdit.notas));

      // Load WhatsApp extraction & classification (sanitizing any remnant template text)
      setTemperaturaCliente(clientToEdit.temperaturaCliente || 'TIBIO');
      setTemperaturaVenta(clientToEdit.temperaturaVenta || null);
      setTemperaturaCompra(clientToEdit.temperaturaCompra || (clientToEdit.categoria === 'CLIENTE_COMPRADOR' ? 'TIBIO' : null));
      setTemperaturaAlquiler(clientToEdit.temperaturaAlquiler || null);
      setPrioridadNivel(clientToEdit.prioridadNivel || 'MEDIA');
      setPrioridadScore(clientToEdit.prioridadScore !== undefined ? clientToEdit.prioridadScore.toString() : '70');
      setPrioridadRecomendacion(clientToEdit.prioridadRecomendacion || '');
      setPrecioVentaPrevisto(clientToEdit.precioVentaPrevisto ? clientToEdit.precioVentaPrevisto.toString() : '');
      setPresupuestoAlquiler(clientToEdit.presupuestoAlquiler ? clientToEdit.presupuestoAlquiler.toString() : '');
      if (clientToEdit.whatsappExtraction) {
        setWhatsappExtraction({
          ...clientToEdit.whatsappExtraction,
          detallesClave: {
            ...(clientToEdit.whatsappExtraction.detallesClave || {}),
            datosParaPublicacionOBusqueda: cleanRemnantObservationText(
              clientToEdit.whatsappExtraction.detallesClave?.datosParaPublicacionOBusqueda
            ),
          },
        });
      } else {
        setWhatsappExtraction(undefined);
      }

      // Inicializar alertas automáticas
      if (clientToEdit.alertConfig) {
        setAlertsEnabled(!!clientToEdit.alertConfig.enabled);
        setAlertChannelEmail(clientToEdit.alertConfig.channels?.email ?? true);
        setAlertChannelWhatsApp(clientToEdit.alertConfig.channels?.whatsapp ?? true);
        setAlertEmailRecipient(clientToEdit.alertConfig.emailRecipient || clientToEdit.email || '');
        setAlertWhatsAppRecipient(clientToEdit.alertConfig.whatsappRecipient || clientToEdit.telefono || '');
        setAlertMinScore(clientToEdit.alertConfig.minMatchScore || 65);
        setAlertFrequency(clientToEdit.alertConfig.frequency || 'IMMEDIATE');
        setAlertOperation(clientToEdit.alertConfig.criteria?.operation || 'VENTA');
        setAlertPropertyTypes(clientToEdit.alertConfig.criteria?.propertyTypes || [clientToEdit.tipoPropiedad || 'Casa']);
        setAlertZones((clientToEdit.alertConfig.criteria?.zones || []).join(', '));
      } else {
        const def = getDefaultAlertConfig(clientToEdit);
        setAlertsEnabled(!!def.enabled);
        setAlertChannelEmail(def.channels?.email ?? true);
        setAlertChannelWhatsApp(def.channels?.whatsapp ?? true);
        setAlertEmailRecipient(def.emailRecipient || clientToEdit.email || '');
        setAlertWhatsAppRecipient(def.whatsappRecipient || clientToEdit.telefono || '');
        setAlertMinScore(def.minMatchScore || 65);
        setAlertFrequency(def.frequency || 'IMMEDIATE');
        setAlertOperation(def.criteria?.operation || 'VENTA');
        setAlertPropertyTypes(def.criteria?.propertyTypes || ['Casa', 'Apartamento']);
        setAlertZones((def.criteria?.zones || []).join(', '));
      }
    } else {
      // Default new client — 100% clean state with no remnant values
      setActiveModalTab('datos');
      setNombre('');
      setTelefono('');
      setEmail('');
      setCedula('');
      setRolContacto('COMPRADOR');
      setCategoria('CLIENTE_COMPRADOR');
      setCanalOrigen('DIRECTO');
      setSubclasificacionComprador('SIN_PROPIEDAD');
      setTipoPropiedad('Casa');
      setZonaDeseada('');
      setHabitacionesReq('');
      setBanosReq('');
      setUsoSueloReq('');
      setAreaTerrenoMinM2('');
      setEsAsesorExterno(false);
      setEmpresaAsesor('');
      setComisionCompartidaPct(50);
      setDetallesComision('');
      setColegajeDirection('CORREDOR_NOS_SOLICITA');
      setColegajeFunnelStage('CONTACTO_ALIANZA');
      setColegajeComisionTotalPct(5);
      setNotasHistorial([]);
      setActividades([]);
      setPropiedadesCompartidas([]);
      setNewPropToAddId('');
      setNewPropNotes('');
      setNewPropSeqAdvisorId('');
      setNewPropSeqClientId('');
      setNewPropRelType('VISITADA');
      setSelectedPropertyId('');
      setCustomPropertyTitle('');
      setCustomPropertyRef('');
      setCustomPropertyImage('');
      setCustomPropertyLocation('');
      setSharedColleagueName('');
      setSharedColleaguePhone('');
      setSharedColleagueCompany('');
      setSharedColleagueSplitPct(50);
      setPresupuesto('');
      setMoneda('USD');
      setEstadoSeguimiento('ACTIVO');
      setSalesFunnelStage('LEAD');
      setAsesorResponsable(activeAdvisor.name || 'Director Inmobiliario');
      setNotas('');

      // Reset WhatsApp / IA / Temperatura / Prioridad states
      setTemperaturaCliente('TIBIO');
      setTemperaturaVenta(null);
      setTemperaturaCompra('TIBIO');
      setTemperaturaAlquiler(null);
      setPrioridadNivel('MEDIA');
      setPrioridadScore('70');
      setPrioridadRecomendacion('');
      setPrecioVentaPrevisto('');
      setPresupuestoAlquiler('');
      setWhatsappExtraction(undefined);

      // Configuración de alertas por defecto para nuevo cliente
      setAlertsEnabled(true);
      setAlertChannelEmail(true);
      setAlertChannelWhatsApp(true);
      setAlertEmailRecipient('');
      setAlertWhatsAppRecipient('');
      setAlertMinScore(65);
      setAlertFrequency('IMMEDIATE');
      setAlertOperation('VENTA');
      setAlertPropertyTypes(['Casa', 'Apartamento']);
      setAlertZones('');
    }
    setErrorMsg('');
    setConfirmDeleteOpen(false);
    setIsDeletingClient(false);
  }, [clientToEdit, isOpen]);

  // When changing the primary contact role
  const handleSelectRole = (role: ContactMainRole, brokerDirection?: ColegajeBrokerDirection) => {
    setRolContacto(role);
    if (role === 'COMPRADOR') {
      setCategoria('CLIENTE_COMPRADOR');
      setEsAsesorExterno(false);
      setNewPropRelType('VISITADA');
    } else if (role === 'INQUILINO') {
      setCategoria('CLIENTE_BUSCANDO_ALQUILER');
      setEsAsesorExterno(false);
      setNewPropRelType('VISITADA');
    } else if (role === 'PROPIETARIO') {
      setCategoria('PROPIETARIO_VENDIENDO');
      setEsAsesorExterno(false);
      setNewPropRelType('PROPIETARIO_INVENTARIO');
    } else if (role === 'PROPIETARIO_ALQUILER') {
      setCategoria('PROPIETARIO_ALQUILER');
      setEsAsesorExterno(false);
      setNewPropRelType('PROPIETARIO_INVENTARIO');
    } else if (role === 'CAPTACION_SIN_PROPIEDAD') {
      setCategoria('CLIENTE_COMPRADOR');
      setSubclasificacionComprador('SIN_PROPIEDAD');
      setSelectedPropertyId('');
      setCustomPropertyRef('');
      setEsAsesorExterno(false);
      setNewPropRelType('VISITADA');
    } else if (role === 'ASESOR_COMISION') {
      setCategoria('ASESOR_INMOBILIARIO');
      setEsAsesorExterno(true);
      if (!empresaAsesor) setEmpresaAsesor('Broker / Agencia Colaboradora');
      const dir = brokerDirection || colegajeDirection || 'CORREDOR_LE_SOLICITAMOS';
      setColegajeDirection(dir);
      setNewPropRelType(dir === 'CORREDOR_LE_SOLICITAMOS' ? 'COLEGA_NOS_COMPARTIO' : 'COLEGAJE_COMISION_COMPARTIDA');
    } else if (role === 'FAMILIA_AMIGO') {
      setCategoria('FAMILIAR_O_AMIGO');
      setEsAsesorExterno(false);
      setNewPropRelType('VISITADA');
    }
  };

  // Quick link property from catalog AND register in multi-property portfolio
  const handlePropertySelection = (
    propertyId: string,
    overrideRelation?: ClientPropertyShareRecord['tipoRelacion'],
    notesText?: string,
    seqAdvisorId?: string,
    seqClientId?: string,
    customBrokerOverride?: { name?: string; phone?: string; company?: string; split?: number } | null
  ) => {
    if (!propertyId) {
      setSelectedPropertyId('');
      setCustomPropertyTitle('');
      setCustomPropertyRef('');
      setCustomPropertyImage('');
      setCustomPropertyLocation('');
      return;
    }

    const prop = propertiesList.find((p) => p.id === propertyId);
    if (!prop) return;

    const isBrokerRole = rolContacto === 'ASESOR_COMISION' || categoria === 'ASESOR_INMOBILIARIO' || esAsesorExterno;
    const defaultRel: ClientPropertyShareRecord['tipoRelacion'] =
      overrideRelation ||
      (isBrokerRole
        ? colegajeDirection === 'CORREDOR_LE_SOLICITAMOS'
          ? 'COLEGA_NOS_COMPARTIO'
          : 'COLEGAJE_COMISION_COMPARTIDA'
        : rolContacto === 'PROPIETARIO' || rolContacto === 'PROPIETARIO_ALQUILER'
        ? 'PROPIETARIO_INVENTARIO'
        : 'VISITADA');

    const seqAdvisor = directoryBrokers.find((b) => b.id === (seqAdvisorId || newPropSeqAdvisorId));
    const seqClient = directoryBuyers.find((c) => c.id === (seqClientId || newPropSeqClientId));

    const extraFields: Partial<ClientPropertyShareRecord> & Record<string, any> = {};
    if (defaultRel === 'DESCARTADA' && notesText) {
      extraFields.motivoRechazo = notesText;
    }
    if (defaultRel === 'PROPIEDAD_ADECUADA' || !selectedPropertyId) {
      extraFields.esPropiedadPrincipal = true;
    }
    if (seqClient) {
      extraFields.clienteEnSecuenciaId = seqClient.id;
      extraFields.clienteEnSecuenciaNombre = seqClient.nombre;
    }

    // Auto-detectar o asociar colega que compartió la propiedad
    const autoDetected = detectBrokerFromProperty(prop);
    const bName = (customBrokerOverride?.name || sharedColleagueName || seqAdvisor?.nombre || autoDetected?.name || '').trim();
    const bPhone = (customBrokerOverride?.phone || sharedColleaguePhone || seqAdvisor?.telefono || autoDetected?.phone || '').trim();
    const bCompany = (customBrokerOverride?.company || sharedColleagueCompany || seqAdvisor?.empresaAsesor || autoDetected?.company || '').trim();
    const bSplit = customBrokerOverride?.split || sharedColleagueSplitPct || seqAdvisor?.comisionCompartidaPct || autoDetected?.split || 50;

    if (bName) {
      extraFields.asesoresEnSecuencia = [
        {
          id: seqAdvisor?.id || `colleague-${Date.now()}`,
          nombre: bName,
          empresa: bCompany || 'Inmobiliaria Aliada',
          telefono: bPhone,
          rolEnNegocio: 'CO_CORREDOR',
          porcentajeComision: bSplit,
        },
      ];
      extraFields.nombreCorredorColega = bName;
      extraFields.telefonoCorredorColega = bPhone;
      extraFields.empresaCorredorColega = bCompany;
      extraFields.porcentajeComisionPactado = bSplit;
      if (!sharedColleagueName) setSharedColleagueName(bName);
      if (!sharedColleaguePhone && bPhone) setSharedColleaguePhone(bPhone);
      if (!sharedColleagueCompany && bCompany) setSharedColleagueCompany(bCompany);
      setSharedColleagueSplitPct(bSplit);
    } else if (seqAdvisor) {
      extraFields.asesoresEnSecuencia = [
        {
          id: seqAdvisor.id,
          nombre: seqAdvisor.nombre,
          empresa: seqAdvisor.empresaAsesor,
          telefono: seqAdvisor.telefono,
          rolEnNegocio: 'CO_CORREDOR',
          porcentajeComision: seqAdvisor.comisionCompartidaPct || 50,
        },
      ];
      extraFields.nombreCorredorColega = seqAdvisor.nombre;
      extraFields.telefonoCorredorColega = seqAdvisor.telefono;
      extraFields.empresaCorredorColega = seqAdvisor.empresaAsesor;
    }

    const updatedPortfolio = recordPropertyShare(
      {
        rolContacto,
        categoria,
        esAsesorExterno,
        comisionCompartidaPct: parseSafeNum(comisionCompartidaPct) || 50,
        colegajeComisionPct: parseSafeNum(comisionCompartidaPct) || 50,
        colegajeComisionTotalPct: parseSafeNum(colegajeComisionTotalPct) || 5,
        asesorResponsable,
        propiedadesCompartidas,
      },
      prop,
      defaultRel,
      asesorResponsable,
      notesText || undefined,
      parseSafeNum(comisionCompartidaPct) || 50,
      extraFields
    );

    setPropiedadesCompartidas(updatedPortfolio);
    setSelectedPropertyId(propertyId);
    setCustomPropertyTitle(prop.title);
    setCustomPropertyRef(prop.ref);
    setCustomPropertyImage(prop.imageUrl);
    setCustomPropertyLocation(prop.location);
    if (prop.priceUsd && !presupuesto) {
      setPresupuesto(prop.priceUsd.toString());
    }
    setSubclasificacionComprador('PROPIEDAD_ENCONTRADA');

    // Auto-avance de etapa según relación de la propiedad
    if (defaultRel === 'VISITADA' && (!salesFunnelStage || salesFunnelStage === 'LEAD' || salesFunnelStage === 'CONTACTADO')) {
      setSalesFunnelStage('VISITA_COORDINADA');
    } else if (defaultRel === 'EN_OFERTA' && salesFunnelStage !== 'NEGOCIACION' && salesFunnelStage !== 'CIERRE' && salesFunnelStage !== 'GANADA') {
      setSalesFunnelStage('NEGOCIACION');
    } else if (defaultRel === 'CIERRE_GANADO') {
      setSalesFunnelStage('GANADA');
    }
  };

  const handleUpdatePortfolioProperty = (
    propertyId: string,
    changes: Partial<ClientPropertyShareRecord>
  ) => {
    setPropiedadesCompartidas((prev) =>
      prev.map((item) => {
        if (item.propertyId !== propertyId) {
          return changes.esPropiedadPrincipal ? { ...item, esPropiedadPrincipal: false } : item;
        }
        return { ...item, ...changes };
      })
    );
    if (changes.tipoRelacion === 'PROPIEDAD_ADECUADA' || changes.esPropiedadPrincipal) {
      const prop = propertiesList.find((p) => p.id === propertyId);
      setSelectedPropertyId(propertyId);
      if (prop) {
        setCustomPropertyTitle(prop.title);
        setCustomPropertyRef(prop.ref);
        setCustomPropertyImage(prop.imageUrl);
        setCustomPropertyLocation(prop.location);
      }
      setSubclasificacionComprador('PROPIEDAD_ENCONTRADA');
    }
  };

  const handleRemovePortfolioProperty = (propertyId: string) => {
    setPropiedadesCompartidas((prev) => {
      const filtered = prev.filter((item) => item.propertyId !== propertyId);
      if (selectedPropertyId === propertyId) {
        const nextActive = filtered.find((i) => i.tipoRelacion !== 'DESCARTADA') || filtered[0];
        if (nextActive) {
          setSelectedPropertyId(nextActive.propertyId);
          setCustomPropertyTitle(nextActive.propertyTitle);
          setCustomPropertyRef(nextActive.propertyRef);
          setCustomPropertyImage(nextActive.propertyImage || '');
        } else {
          setSelectedPropertyId('');
          setCustomPropertyTitle('');
          setCustomPropertyRef('');
          setCustomPropertyImage('');
          setCustomPropertyLocation('');
        }
      }
      return filtered;
    });
  };

  // Submódulo Inverso: Cálculo en tiempo real de propiedades que hacen match con los requerimientos actuales
  const inverseMatches = useMemo(() => {
    const candidateClient: ClientRecord = {
      id: clientToEdit?.id || 'temp-client',
      nombre: nombre || 'Prospecto',
      telefono: telefono || '',
      categoria,
      rolContacto,
      tipoPropiedad,
      zonaDeseada,
      presupuesto: parseSafeNum(presupuesto),
      moneda,
      habitacionesReq: parseSafeNum(habitacionesReq),
      banosReq: parseSafeNum(banosReq),
      areaTerrenoMinM2: parseSafeNum(areaTerrenoMinM2),
      usoSueloReq,
      estadoSeguimiento,
      asesorResponsable,
      fechaRegistro: clientToEdit?.fechaRegistro || new Date().toISOString(),
    };
    return findMatchingPropertiesForClient(candidateClient, propertiesList);
  }, [
    clientToEdit,
    nombre,
    telefono,
    categoria,
    rolContacto,
    tipoPropiedad,
    zonaDeseada,
    presupuesto,
    moneda,
    habitacionesReq,
    banosReq,
    areaTerrenoMinM2,
    usoSueloReq,
    estadoSeguimiento,
    asesorResponsable,
    propertiesList,
  ]);

  const handleSubmit = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e?.preventDefault) e.preventDefault();
    if (!nombre.trim()) {
      setErrorMsg('Por favor ingrese el nombre del contacto o asesor.');
      setActiveModalTab('datos');
      return;
    }
    if (!telefono.trim()) {
      setErrorMsg('Por favor ingrese un número de teléfono de contacto.');
      setActiveModalTab('datos');
      return;
    }
    if (duplicateWarning && !duplicateWarning.ownedByCaller) {
      setErrorMsg(
        `Este cliente ya se encuentra registrado en la base de datos y está asignado al asesor ${duplicateWarning.assignedAdvisorName || 'Titular'}.`
      );
      setActiveModalTab('datos');
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      // Enlace automático de propiedad si fue seleccionada
      const effectivePropId = selectedPropertyId || newPropToAddId;
      const selectedProp = propertiesList.find((p) => p.id === effectivePropId);
      let finalPropiedadesCompartidas = [...propiedadesCompartidas];

      if (effectivePropId && selectedProp && finalPropiedadesCompartidas.length === 0) {
        finalPropiedadesCompartidas = recordPropertyShare(
          {
            rolContacto,
            categoria,
            esAsesorExterno,
            comisionCompartidaPct: parseSafeNum(comisionCompartidaPct) || 50,
            colegajeComisionPct: parseSafeNum(comisionCompartidaPct) || 50,
            colegajeComisionTotalPct: parseSafeNum(colegajeComisionTotalPct) || 5,
            asesorResponsable,
            propiedadesCompartidas: [],
          },
          selectedProp,
          newPropRelType || (rolContacto === 'ASESOR_COMISION' ? 'COLEGA_NOS_COMPARTIO' : 'VISITADA'),
          asesorResponsable,
          newPropNotes.trim() || undefined,
          parseSafeNum(comisionCompartidaPct) || 50,
          sharedColleagueName ? {
            asesoresEnSecuencia: [{
              id: `colleague-${Date.now()}`,
              nombre: sharedColleagueName,
              empresa: sharedColleagueCompany || 'Inmobiliaria Aliada',
              telefono: sharedColleaguePhone,
              rolEnNegocio: 'CO_CORREDOR',
              porcentajeComision: parseSafeNum(sharedColleagueSplitPct) || 50,
            }],
            nombreCorredorColega: sharedColleagueName,
            telefonoCorredorColega: sharedColleaguePhone,
            empresaCorredorColega: sharedColleagueCompany,
            porcentajeComisionPactado: parseSafeNum(sharedColleagueSplitPct) || 50,
          } as any : undefined
        );
      }

      const resolvedDiv: ClientDivisionType =
        rolContacto === 'INQUILINO'
          ? 'CLIENTE_BUSCANDO_ALQUILER'
          : rolContacto === 'PROPIETARIO_ALQUILER'
          ? 'PROPIETARIO_EN_ALQUILER'
          : rolContacto === 'PROPIETARIO'
          ? 'CLIENTE_VENDEDOR'
          : rolContacto === 'ASESOR_COMISION'
          ? (
              colegajeDirection === 'CORREDOR_LE_SOLICITAMOS' ||
              finalPropiedadesCompartidas.some(
                (p) => p.tipoRelacion === 'COLEGA_NOS_COMPARTIO' || p.tipoRelacion === 'NEGOCIO_EN_SECUENCIA'
              )
                ? 'CORREDOR_COMPARTE_PROPIEDAD'
                : 'CORREDOR_BUSCA_PROPIEDAD'
            )
          : rolContacto === 'CAPTACION_SIN_PROPIEDAD'
          ? 'COMPRADOR_SIN_PROPIEDAD'
          : (effectivePropId ? 'COMPRADOR_CON_PROPIEDAD_ENVIADA' : 'COMPRADOR_SIN_PROPIEDAD');

      const isRental = rolContacto === 'INQUILINO' || rolContacto === 'PROPIETARIO_ALQUILER' || selectedProp?.operation === 'ALQUILER';

      const finalCategoria: ClientCategory =
        rolContacto === 'INQUILINO'
          ? 'CLIENTE_BUSCANDO_ALQUILER'
          : rolContacto === 'PROPIETARIO_ALQUILER'
          ? 'PROPIETARIO_ALQUILER'
          : rolContacto === 'PROPIETARIO'
          ? 'PROPIETARIO_VENDIENDO'
          : rolContacto === 'ASESOR_COMISION'
          ? 'ASESOR_INMOBILIARIO'
          : rolContacto === 'FAMILIA_AMIGO'
          ? 'FAMILIAR_O_AMIGO'
          : categoria;

      const safePresupuesto = parseSafeNum(presupuesto);
      const trimmedName = nombre.trim();
      const trimmedPhone = telefono.trim();
      const trimmedEmail = email.trim();
      const trimmedCedula = cedula.trim();
      const chosenAdvisor = asesorResponsable.trim() || activeAdvisor.name || 'Director Inmobiliario';
      const nowIso = new Date().toISOString();
      const hasCustomName = Boolean(trimmedName && !isGenericClientName(trimmedName));

      const clientData: Partial<ClientRecord> & Record<string, any> = {
        nombre: trimmedName,
        nombreCompleto: trimmedName,
        nombreManual: hasCustomName ? true : Boolean(clientToEdit?.nombreManual),
        edicionManual: true,
        edicionManualAt: nowIso,
        clasificacionManual: true,
        telefono: trimmedPhone,
        email: trimmedEmail,
        cedula: trimmedCedula || undefined,
        rolContacto,
        categoria: finalCategoria,
        divisionCrm: resolvedDiv,
        canalOrigen,
        tipoPropiedad,
        esAsesorExterno: rolContacto === 'ASESOR_COMISION' || esAsesorExterno,
        empresaAsesor: rolContacto === 'ASESOR_COMISION' ? empresaAsesor.trim() : (sharedColleagueCompany || undefined),
        comisionCompartidaPct: rolContacto === 'ASESOR_COMISION' ? parseSafeNum(comisionCompartidaPct) : parseSafeNum(sharedColleagueSplitPct),
        detallesComision: rolContacto === 'ASESOR_COMISION' ? detallesComision.trim() : undefined,
        colegajeDirection: (rolContacto === 'ASESOR_COMISION' || categoria === 'ASESOR_INMOBILIARIO' || esAsesorExterno) ? colegajeDirection : undefined,
        colegajeFunnelStage: (rolContacto === 'ASESOR_COMISION' || categoria === 'ASESOR_INMOBILIARIO' || esAsesorExterno) ? colegajeFunnelStage : undefined,
        colegajeComisionPct: (rolContacto === 'ASESOR_COMISION' || categoria === 'ASESOR_INMOBILIARIO' || esAsesorExterno) ? parseSafeNum(comisionCompartidaPct) : parseSafeNum(sharedColleagueSplitPct),
        colegajeComisionTotalPct: parseSafeNum(colegajeComisionTotalPct) || 5,
        notasHistorial,
        actividades,
        propiedadesCompartidas: finalPropiedadesCompartidas,
        subclasificacionComprador:
          rolContacto === 'CAPTACION_SIN_PROPIEDAD'
            ? 'SIN_PROPIEDAD'
            : rolContacto === 'COMPRADOR'
            ? subclasificacionComprador
            : undefined,
        zonaDeseada: zonaDeseada.trim() || undefined,
        habitacionesReq: parseSafeNum(habitacionesReq),
        banosReq: parseSafeNum(banosReq),
        usoSueloReq: usoSueloReq.trim() || undefined,
        areaTerrenoMinM2: parseSafeNum(areaTerrenoMinM2),
        propertyId: effectivePropId || undefined,
        propertyRef: customPropertyRef || selectedProp?.ref || undefined,
        propertyTitle: customPropertyTitle || selectedProp?.title || undefined,
        propertyPrice: selectedProp?.priceUsd || safePresupuesto,
        propertyImage: customPropertyImage || selectedProp?.imageUrl || undefined,
        propertyLocation: customPropertyLocation || selectedProp?.location || undefined,
        propertyOperation: isRental ? 'ALQUILER' : 'VENTA',
        presupuesto: safePresupuesto,
        presupuestoAlquiler: isRental && safePresupuesto ? safePresupuesto : parseSafeNum(presupuestoAlquiler),
        moneda,
        estadoSeguimiento,
        salesFunnelStage,
        notas: notas.trim(),
        asesorResponsable: isTitular ? chosenAdvisor : (activeAdvisor.name || chosenAdvisor),
        asesorId: isTitular
          ? (settings?.agents?.find((a) => a.name.toLowerCase().trim() === chosenAdvisor.toLowerCase().trim())?.id || clientToEdit?.asesorId || resolveUserAgentId(user, settings))
          : resolveUserAgentId(user, settings),
        asesorEmail: isTitular
          ? (settings?.agents?.find((a) => a.name.toLowerCase().trim() === chosenAdvisor.toLowerCase().trim())?.email || clientToEdit?.asesorEmail || user?.email || '')
          : (user?.email || ''),
        temperaturaCliente,
        temperaturaVenta,
        temperaturaCompra,
        temperaturaAlquiler,
        prioridadNivel,
        prioridadScore: parseSafeNum(prioridadScore) || 70,
        prioridadRecomendacion: prioridadRecomendacion.trim() || undefined,
        precioVentaPrevisto: parseSafeNum(precioVentaPrevisto),
        whatsappExtraction,
        // Datos del Colega que nos compartió la propiedad
        nombreCorredorColega: sharedColleagueName.trim() || undefined,
        telefonoCorredorColega: sharedColleaguePhone.trim() || undefined,
        empresaCorredorColega: sharedColleagueCompany.trim() || undefined,
        porcentajeColega: parseSafeNum(sharedColleagueSplitPct) || 50,
        colegajeAsociadoNombre: sharedColleagueName.trim() || undefined,
        colegajeAsociadoTelefono: sharedColleaguePhone.trim() || undefined,
        colegajeAsociadoEmpresa: sharedColleagueCompany.trim() || undefined,
        colegajeAsociadoComisionPct: parseSafeNum(sharedColleagueSplitPct) || 50,
        // Configuración de alertas automáticas
        alertConfig: {
          enabled: alertsEnabled,
          channels: {
            email: alertChannelEmail,
            whatsapp: alertChannelWhatsApp,
            inApp: true,
          },
          emailRecipient: alertEmailRecipient.trim() || email.trim() || undefined,
          whatsappRecipient: alertWhatsAppRecipient.trim() || telefono.trim() || undefined,
          frequency: alertFrequency,
          minMatchScore: parseSafeNum(alertMinScore) || 65,
          criteria: {
            propertyTypes: alertPropertyTypes.length > 0 ? alertPropertyTypes : [tipoPropiedad],
            zones: alertZones.trim()
              ? alertZones.split(/[,;/]/).map((z) => z.trim()).filter(Boolean)
              : (zonaDeseada.trim() ? [zonaDeseada.trim()] : ['Valle Central']),
            minPrice: undefined,
            maxPrice: safePresupuesto,
            currency: moneda,
            operation: alertOperation,
            minBedrooms: parseSafeNum(habitacionesReq),
            minBathrooms: parseSafeNum(banosReq),
            minLandAreaM2: parseSafeNum(areaTerrenoMinM2),
            minConstructionAreaM2: undefined,
          },
          createdAt: clientToEdit?.alertConfig?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastAlertSentAt: clientToEdit?.alertConfig?.lastAlertSentAt,
          totalAlertsSent: clientToEdit?.alertConfig?.totalAlertsSent || 0,
        },
      };

      if (clientToEdit?.alertLogs) {
        clientData.alertLogs = clientToEdit.alertLogs;
      }

      await onSave(clientData);
      // Sincronizar de inmediato conversaciones locales en caché de WhatsApp para reflejar nombre y asesor editados
      try {
        const targetPhoneKey = normalizePhoneKey(trimmedPhone);
        const targetId = clientToEdit?.id;
        const localConvs = getLocalWhatsAppConversations();
        let convUpdated = false;
        const nextConvs = localConvs.map((c) => {
          const cKey = normalizePhoneKey(c.clientTelefono);
          const samePhone = targetPhoneKey.length >= 8 && cKey === targetPhoneKey;
          const sameId = Boolean(targetId && c.clientId === targetId);
          if (!samePhone && !sameId) return c;
          convUpdated = true;
          return {
            ...c,
            clientNombre: trimmedName || c.clientNombre,
            nombreManual: hasCustomName ? true : c.nombreManual,
            ...({
              nombre: trimmedName || c.clientNombre,
              contactName: trimmedName || c.clientNombre,
            } as any),
            agencyAdvisorName: chosenAdvisor || c.agencyAdvisorName,
            clasificacionManual: true,
            clientId: targetId || c.clientId,
          };
        });
        if (convUpdated) {
          saveLocalWhatsAppConversations(nextConvs);
        }
      } catch (_) {}
      setIsDirty(false);
      onClose();
    } catch (err: any) {
      console.error('Error saving client:', err);
      setErrorMsg(
        err?.message || 'Error al guardar los datos del contacto. Verifique que los campos sean válidos.'
      );
    } finally {
      setSaving(false);
    }
  };

  const currentClientRecord: ClientRecord = useMemo(() => ({
    id: clientToEdit?.id || 'temp-client-id',
    nombre: nombre || 'Nuevo Contacto',
    telefono,
    email,
    rolContacto,
    categoria,
    divisionCrm: (rolContacto === 'INQUILINO'
      ? 'CLIENTE_BUSCANDO_ALQUILER'
      : rolContacto === 'PROPIETARIO_ALQUILER'
      ? 'PROPIETARIO_EN_ALQUILER'
      : rolContacto === 'PROPIETARIO'
      ? 'CLIENTE_VENDEDOR'
      : rolContacto === 'ASESOR_COMISION'
      ? (colegajeDirection === 'CORREDOR_LE_SOLICITAMOS' ? 'CORREDOR_COMPARTE_PROPIEDAD' : 'CORREDOR_BUSCA_PROPIEDAD')
      : 'CLIENTE_COMPRADOR') as any,
    tipoPropiedad,
    propertyId: selectedPropertyId || undefined,
    propertyTitle: customPropertyTitle || undefined,
    propertyPrice: parseSafeNum(presupuesto),
    presupuesto: parseSafeNum(presupuesto),
    moneda,
    estadoSeguimiento,
    salesFunnelStage,
    notas,
    notasHistorial,
    actividades,
    propiedadesCompartidas,
    colegajeDirection,
    colegajeFunnelStage,
    colegajeComisionPct: parseSafeNum(comisionCompartidaPct) || 50,
    colegajeComisionTotalPct: parseSafeNum(colegajeComisionTotalPct) || 5,
    comisionCompartidaPct: parseSafeNum(comisionCompartidaPct) || 50,
    esAsesorExterno: rolContacto === 'ASESOR_COMISION' || esAsesorExterno,
    empresaAsesor,
    fechaRegistro: clientToEdit?.fechaRegistro || new Date().toISOString(),
    asesorResponsable,
    funnelStage: clientToEdit?.funnelStage,
    captacionFunnelStage: clientToEdit?.captacionFunnelStage,
  }), [
    clientToEdit,
    nombre,
    telefono,
    email,
    rolContacto,
    categoria,
    tipoPropiedad,
    selectedPropertyId,
    customPropertyTitle,
    presupuesto,
    moneda,
    estadoSeguimiento,
    salesFunnelStage,
    notas,
    notasHistorial,
    actividades,
    propiedadesCompartidas,
    colegajeDirection,
    colegajeFunnelStage,
    comisionCompartidaPct,
    colegajeComisionTotalPct,
    esAsesorExterno,
    empresaAsesor,
    asesorResponsable,
  ]);

  const handleUpdateFollowUpClient = async (clientId: string, updatedFields: Partial<ClientRecord>) => {
    if (updatedFields.notasHistorial) setNotasHistorial(updatedFields.notasHistorial);
    if (updatedFields.actividades) setActividades(updatedFields.actividades);
    if (updatedFields.propiedadesCompartidas) setPropiedadesCompartidas(updatedFields.propiedadesCompartidas);
    if (updatedFields.colegajeFunnelStage) setColegajeFunnelStage(updatedFields.colegajeFunnelStage);
    if (updatedFields.colegajeDirection) setColegajeDirection(updatedFields.colegajeDirection);
    if (updatedFields.colegajeComisionPct !== undefined) setComisionCompartidaPct(updatedFields.colegajeComisionPct);
    if (clientToEdit?.id) {
      await onSave(updatedFields);
    }
  };

  const pendingActivitiesCount = useMemo(() => {
    return (actividades || []).filter((a) => a.estado === 'PENDIENTE').length;
  }, [actividades]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 modal-floating-overlay"
      onClick={(e) => {
        // Prevent accidental closes on touch or drag release outside the modal card
        // Users must click the (X) button or Cancelar button to exit
      }}
    >
      <div
        className="bg-[#0A0A0A] rounded-2xl max-w-2xl sm:max-w-3xl w-[calc(100vw-1rem)] sm:w-full h-[92dvh] sm:h-[88vh] max-h-[900px] flex flex-col overflow-hidden shadow-2xl border border-white/10 text-[#E0E0E0] relative modal-floating-card"
        onChange={() => {
          if (!isDirty) setIsDirty(true);
        }}
      >
        {/* Header with Quick Save on Mobile */}
        <div className="p-3 sm:p-4 border-b border-white/10 bg-[#050505] flex items-center justify-between shrink-0 modal-floating-header">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 mr-2 overflow-hidden" style={{ maxWidth: 'calc(100% - 125px)' }}>
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#D4AF37] block truncate">
                Directorio CRM {currentBrandName}
              </span>
              <h3 className="font-serif-luxury text-xs sm:text-base font-light text-white truncate">
                {clientToEdit ? 'Modificar Registro de Contacto' : 'Ingresar Nuevo Contacto / Lead'}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Header Save for mobile */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition cursor-pointer flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>{saving ? 'Guardando...' : 'Guardar'}</span>
            </button>

            <button
              type="button"
              onClick={handleSafeClose}
              className="modal-close-btn w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center justify-center transition cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Selector de Pestañas con Botones Estáticos Fijos (Cero Cinta Deslizante) */}
        <div className="p-2 sm:p-2.5 bg-[#080808] border-b border-white/10 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 sm:gap-2">
            {/* Botón 1: Ficha General */}
            <button
              type="button"
              onClick={() => setActiveModalTab('datos')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                activeModalTab === 'datos'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
              <span className="truncate">1. Ficha General</span>
            </button>

            {/* Botón 2: WhatsApp & IA */}
            <button
              type="button"
              onClick={() => setActiveModalTab('whatsapp')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                activeModalTab === 'whatsapp'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">2. WhatsApp & IA</span>
              {temperaturaCliente === 'CALIENTE' && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0"></span>
              )}
            </button>

            {/* Botón 3: Alertas Inmuebles */}
            <button
              type="button"
              onClick={() => setActiveModalTab('alertas')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                activeModalTab === 'alertas'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
              <span className="truncate">3. Alertas Inmuebles</span>
            </button>

            {/* Botón 4: Matching Inverso */}
            <button
              type="button"
              onClick={() => setActiveModalTab('matching')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                activeModalTab === 'matching'
                  ? 'bg-[#00FF88]/20 border-[#00FF88] text-[#00FF88] shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#00FF88]" />
              <span className="truncate">4. Matching ({inverseMatches.length})</span>
            </button>

            {/* Botón 5: Seguimiento, Notas & Agenda */}
            <button
              type="button"
              onClick={() => setActiveModalTab('seguimiento')}
              className={`p-2 sm:py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center col-span-2 sm:col-span-1 md:col-span-1 ${
                activeModalTab === 'seguimiento'
                  ? 'bg-indigo-500/25 border-indigo-400 text-indigo-300 shadow-sm font-bold'
                  : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <ListTodo className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
              <span className="truncate">5. Seguimiento</span>
              {pendingActivitiesCount > 0 && (
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shrink-0">
                  {pendingActivitiesCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Form Body - Scrollable with sticky footer */}
        <div
          id="form-client-modal"
          className="flex flex-col flex-1 min-h-0 overflow-hidden text-xs"
        >
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 min-h-0">
            {errorMsg && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl text-rose-300 text-xs">
                {errorMsg}
              </div>
            )}

            {/* Tab 1: Ficha General & Requerimientos */}
            {activeModalTab === 'datos' && (
              <>
                {/* 1. SELECCIÓN PRINCIPAL DEL ROL DEL CONTACTO (USER REQUIREMENT) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37] block">
                  1. Clasificación del Contacto (Diferenciación Principal) *
                </label>
                <span className="text-[9px] text-white/40">Seleccione el tipo de relación</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {/* 1. COMPRADOR */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('COMPRADOR')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    rolContacto === 'COMPRADOR'
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white shadow-md'
                      : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-white flex items-center gap-1.5">
                      <Home className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Cliente Comprador
                    </span>
                    {rolContacto === 'COMPRADOR' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    Interesado en adquirir y comprar inmueble en cartera.
                  </span>
                </button>

                {/* 2. INQUILINO (ALQUILER) */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('INQUILINO')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    rolContacto === 'INQUILINO'
                      ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-md'
                      : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-cyan-300 flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-cyan-400" />
                      Cliente Inquilino (Alquiler)
                    </span>
                    {rolContacto === 'INQUILINO' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    Búsqueda activa de casa, apto o local en alquiler / renta.
                  </span>
                </button>

                {/* 3. PROPIETARIO VENDEDOR */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('PROPIETARIO')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    rolContacto === 'PROPIETARIO'
                      ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-md'
                      : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-emerald-300 flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-emerald-400" />
                      Propietario Vendedor
                    </span>
                    {rolContacto === 'PROPIETARIO' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    Dueño de inmueble que vende su propiedad.
                  </span>
                </button>

                {/* 4. PROPIETARIO EN ALQUILER */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('PROPIETARIO_ALQUILER')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    rolContacto === 'PROPIETARIO_ALQUILER'
                      ? 'bg-teal-500/20 border-teal-400 text-white shadow-md'
                      : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-teal-300 flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-teal-400" />
                      Propietario en Alquiler
                    </span>
                    {rolContacto === 'PROPIETARIO_ALQUILER' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    Dueño que coloca inmueble en arrendamiento / renta.
                  </span>
                </button>

                {/* 5. CAPTACIÓN SIN PROPIEDAD */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('CAPTACION_SIN_PROPIEDAD')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    rolContacto === 'CAPTACION_SIN_PROPIEDAD'
                      ? 'bg-amber-500/20 border-amber-400 text-white shadow-md'
                      : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-amber-300 flex items-center gap-1.5">
                      <Search className="w-3.5 h-3.5 text-amber-400" />
                      Captación Sin Propiedad Aún
                    </span>
                    {rolContacto === 'CAPTACION_SIN_PROPIEDAD' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    Lead en búsqueda preliminar sin propiedad asignada.
                  </span>
                </button>

                {/* 6. SOCIO CORREDOR: COMPARTE PROPIEDAD */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('ASESOR_COMISION', 'CORREDOR_LE_SOLICITAMOS')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    rolContacto === 'ASESOR_COMISION' && colegajeDirection === 'CORREDOR_LE_SOLICITAMOS'
                      ? 'bg-blue-500/20 border-blue-400 text-white shadow-md'
                      : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-blue-300 flex items-center gap-1.5">
                      <Handshake className="w-3.5 h-3.5 text-blue-400" />
                      🤝 Socio Corredor: Comparte Propiedad
                    </span>
                    {rolContacto === 'ASESOR_COMISION' && colegajeDirection === 'CORREDOR_LE_SOLICITAMOS' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    Colega broker que nos comparte u ofrece propiedad(es) en colegaje.
                  </span>
                </button>

                {/* 7. SOCIO CORREDOR: BUSCA PROPIEDAD */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('ASESOR_COMISION', 'CORREDOR_NOS_SOLICITA')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    rolContacto === 'ASESOR_COMISION' && colegajeDirection === 'CORREDOR_NOS_SOLICITA'
                      ? 'bg-indigo-500/20 border-indigo-400 text-white shadow-md'
                      : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-indigo-300 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                      🔎 Socio Corredor: Busca Propiedad
                    </span>
                    {rolContacto === 'ASESOR_COMISION' && colegajeDirection === 'CORREDOR_NOS_SOLICITA' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    Colega broker que trae cliente comprador/inquilino y busca inmueble.
                  </span>
                </button>

                {/* 8. FAMILIAR O AMIGO (EXCLUIDO DE CAPTURAS WHATSAPP) */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('FAMILIA_AMIGO')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                    rolContacto === 'FAMILIA_AMIGO'
                      ? 'bg-rose-500/20 border-rose-400 text-white shadow-md'
                      : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-rose-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
                      🛡️ Familiar o Amigo Personal
                    </span>
                    {rolContacto === 'FAMILIA_AMIGO' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-rose-400" />
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    🛡️ Excluido de capturas de WhatsApp (Protege la privacidad personal).
                  </span>
                </button>
              </div>
            </div>

            {/* SECCIÓN ESPECIAL: ASESOR CON COMISIÓN COMPARTIDA (COLEGAJE) */}
            {rolContacto === 'ASESOR_COMISION' && (
              <div className="p-3.5 bg-blue-950/25 border border-blue-500/40 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-blue-300 tracking-wider flex items-center gap-1.5">
                    <Handshake className="w-3.5 h-3.5 text-blue-400" />
                    Condiciones de Colegaje & Comisión Compartida *
                  </span>
                  <span className="text-[9px] bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded font-mono font-bold">
                    Acuerdo {currentBrandName} / Colega
                  </span>
                </div>

                {/* Dirección del Colegaje (Requisito Clave) */}
                <div>
                  <span className="text-[10px] text-blue-200/80 block mb-1.5 font-semibold">
                    Clasificación de Socio Corredor (Dirección del Colegaje):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setColegajeDirection('CORREDOR_LE_SOLICITAMOS');
                        setNewPropRelType('COLEGA_NOS_COMPARTIO');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                        colegajeDirection === 'CORREDOR_LE_SOLICITAMOS'
                          ? 'bg-blue-600/30 border-blue-400 text-white shadow-sm'
                          : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px] text-blue-300">🤝 Socio Corredor: Comparte Propiedad</span>
                        {colegajeDirection === 'CORREDOR_LE_SOLICITAMOS' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                        )}
                      </div>
                      <span className="text-[9px] text-white/50">
                        El colega nos comparte u ofrece su captación/inmueble (Nosotros le solicitamos o él nos ofrece inventario).
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setColegajeDirection('CORREDOR_NOS_SOLICITA');
                        setNewPropRelType('COLEGAJE_COMISION_COMPARTIDA');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                        colegajeDirection === 'CORREDOR_NOS_SOLICITA'
                          ? 'bg-indigo-600/30 border-indigo-400 text-white shadow-sm'
                          : 'bg-[#050505] border-white/10 text-white/60 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px] text-indigo-300">🔎 Socio Corredor: Busca Propiedad</span>
                        {colegajeDirection === 'CORREDOR_NOS_SOLICITA' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                        )}
                      </div>
                      <span className="text-[9px] text-white/50">
                        El colega trae al cliente comprador o inquilino y nos solicita inmueble de nuestro catálogo.
                      </span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-white/60 block mb-1">Empresa / Inmobiliaria del Colega *</span>
                    <input
                      type="text"
                      value={empresaAsesor}
                      onChange={(e) => setEmpresaAsesor(e.target.value)}
                      placeholder="Ej: RE/MAX, Century 21, Coldwell Banker, Independiente"
                      className="w-full bg-[#050505] border border-blue-500/30 rounded-xl p-2 text-white text-xs outline-none focus:border-blue-400"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-white/60 block mb-1">% División del Colega *</span>
                    <div className="flex items-center gap-1">
                      {[50, 60, 40, 70].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setComisionCompartidaPct(pct)}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition border ${
                            comisionCompartidaPct === pct
                              ? 'bg-blue-500 text-black border-blue-400'
                              : 'bg-[#050505] text-white/70 border-white/10 hover:text-white'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-white/60 block mb-1">Comisión Total Negocio (%)</span>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="100"
                      value={colegajeComisionTotalPct}
                      onChange={(e) => setColegajeComisionTotalPct(Number(e.target.value) || 5)}
                      placeholder="Ej: 5% venta o 100% alquiler"
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-blue-400 font-mono"
                    />
                  </div>
                </div>

                {/* Etapa actual en Embudo de Colegaje */}
                <div>
                  <span className="text-[10px] text-white/60 block mb-1">Etapa Actual en Embudo de Colegaje:</span>
                  <select
                    value={colegajeFunnelStage}
                    onChange={(e) => setColegajeFunnelStage(e.target.value as ColegajeFunnelStage)}
                    className="w-full bg-[#050505] border border-blue-500/30 rounded-xl p-2 text-blue-200 text-xs outline-none focus:border-blue-400 font-semibold"
                  >
                    <option value="CONTACTO_ALIANZA">1. Contacto Alianza</option>
                    <option value="PROPIEDADES_PROPUESTAS">2. Propiedades Propuestas</option>
                    <option value="VISITA_CONJUNTA">3. Visita Conjunta</option>
                    <option value="OFERTA_EN_CURSO">4. Oferta en Curso</option>
                    <option value="CIERRE_Y_COMISION">5. En Cierre & Liquidación</option>
                    <option value="GANADA">🏆 6. Alianza Ganada / Cobrada</option>
                    <option value="PERDIDA">❌ 7. No Concretada / Cancelada</option>
                  </select>
                </div>

                {/* Desglose Financiero de Comisiones */}
                <div className="p-2.5 rounded-xl bg-black/50 border border-blue-500/20 text-[10px] space-y-1 font-mono">
                  <div className="flex items-center justify-between text-blue-300 font-bold">
                    <span>División de Honorarios:</span>
                    <span>Colega {comisionCompartidaPct}% | {currentBrandName} {100 - (comisionCompartidaPct || 50)}%</span>
                  </div>
                  <p className="text-white/60 text-[9px] font-sans">
                    Estimación sobre base de {parseSafeNum(presupuesto) ? `$${parseSafeNum(presupuesto)!.toLocaleString()}` : '$100,000 USD'}: Comisión total estimada ${(((parseSafeNum(presupuesto) || 100000) * (colegajeComisionTotalPct || 5)) / 100).toLocaleString()} USD (≈ ₡{Math.round((((parseSafeNum(presupuesto) || 100000) * (colegajeComisionTotalPct || 5)) / 100) * getCurrentExchangeRateSync()).toLocaleString()} CRC).
                  </p>
                </div>

                <div>
                  <span className="text-[10px] text-white/60 block mb-1">Notas de Colegaje / Acuerdo de Comisión</span>
                  <input
                    type="text"
                    value={detallesComision}
                    onChange={(e) => setDetallesComision(e.target.value)}
                    placeholder={`Ej: Colega aporta al comprador precalificado con BAC. ${currentBrandName} aporta captación exclusiva.`}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs"
                  />
                </div>
              </div>
            )}

            {/* SECCIÓN ESPECIAL: CAPTACIÓN SIN PROPIEDAD ENCONTRADA */}
            {rolContacto === 'CAPTACION_SIN_PROPIEDAD' && (
              <div className="p-3.5 bg-amber-950/25 border border-amber-500/40 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 text-amber-300 font-bold text-xs">
                  <Search className="w-3.5 h-3.5 text-amber-400" />
                  <span>Captación en Búsqueda Activa (Aún sin propiedad asignada)</span>
                </div>
                <p className="text-amber-200/80 text-[11px] leading-relaxed">
                  Este prospecto se registrará con la etiqueta especial <strong>"Sin Propiedad Encontrada"</strong> para
                  que el equipo de {currentBrandName} localice opciones en el mercado o realice captaciones dirigidas según su presupuesto y zona.
                </p>
              </div>
            )}

            {/* 2. DATOS PERSONALES DEL CONTACTO */}
            <div className="space-y-2.5">
              <label className="text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37] block">
                2. Datos de Contacto *
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Nombre Completo *</span>
                  <input
                    type="text"
                    value={nombre}
                    onChange={(e) => {
                      setNombre(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Ej: Lic. Rodrigo Carvajal"
                    required
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Teléfono / WhatsApp *</span>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => {
                      setTelefono(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="+506 8888-0000"
                    required
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Correo Electrónico (Opcional)</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="cliente@correo.com"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Canal de Origen del Lead</span>
                  <select
                    value={canalOrigen}
                    onChange={(e) => {
                      setCanalOrigen(e.target.value as any);
                      setIsDirty(true);
                    }}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  >
                    <option value="DIRECTO">Contacto Directo / Personal</option>
                    <option value="WHATSAPP">WhatsApp Business</option>
                    <option value="MESSENGER_MARKETPLACE">Facebook Messenger / Marketplace</option>
                    <option value="PORTAL_WEB">Portal Web {currentBrandName}</option>
                    <option value="REFERIDO">Referido por Cliente / Colega</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Cédula / ID (Opcional)</span>
                  <input
                    type="text"
                    value={cedula}
                    onChange={(e) => {
                      setCedula(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Ej: 1-1234-5678 / DIMEX"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">
                    Asesor Responsable Asignado {!isTitular ? '(Bloqueado a tu usuario)' : ''}
                  </span>
                  <select
                    value={isTitular ? asesorResponsable : (activeAdvisor.name || asesorResponsable)}
                    disabled={!isTitular}
                    onChange={(e) => {
                      if (!isTitular) return;
                      setAsesorResponsable(e.target.value);
                      setIsDirty(true);
                    }}
                    className={`w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37] ${!isTitular ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {advisorOptions.map((opt) => (
                      <option key={opt.name} value={opt.name}>
                        {opt.name}{opt.role ? ` (${opt.role})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {duplicateWarning && !duplicateWarning.ownedByCaller && (
                <div className="mt-2 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5">
                  <Shield className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-rose-300">
                      ⚠️ Cliente ya registrado en la base de datos
                    </p>
                    <p className="mt-0.5 leading-relaxed">
                      Este teléfono o correo ya pertenece a un cliente asignado al asesor{' '}
                      <strong className="text-white">{duplicateWarning.assignedAdvisorName || 'Titular'}</strong>. No puede registrarlo nuevamente; coordine directamente con dicho asesor o con el Asesor Titular.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* 3. REQUERIMIENTOS TÉCNICOS & ZONA DESEADA */}
            <div className="space-y-2.5">
              <label className="text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37] block">
                3. Requerimientos Inmobiliarios & Zona
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Tipo de Propiedad</span>
                  <select
                    value={tipoPropiedad}
                    onChange={(e) => setTipoPropiedad(e.target.value as any)}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  >
                    <option value="Casa">Casa</option>
                    <option value="Lote">Lote / Terreno</option>
                    <option value="Apartamento">Apartamento</option>
                    <option value="Bodega">Bodega</option>
                    <option value="Edificio comercial">Edificio Comercial</option>
                    <option value="General">General / Mixto</option>
                  </select>
                </div>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Zona / Cantón Deseado</span>
                  <input
                    type="text"
                    value={zonaDeseada}
                    onChange={(e) => setZonaDeseada(e.target.value)}
                    placeholder="Ej: Escazú, Santa Ana, Rohrmoser, Guachipelín"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Habitaciones</span>
                  <input
                    type="number"
                    value={habitacionesReq}
                    onChange={(e) => setHabitacionesReq(e.target.value)}
                    placeholder="3"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Baños</span>
                  <input
                    type="text"
                    value={banosReq}
                    onChange={(e) => setBanosReq(e.target.value)}
                    placeholder="2.5"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Área Mín. (m²)</span>
                  <input
                    type="number"
                    value={areaTerrenoMinM2}
                    onChange={(e) => setAreaTerrenoMinM2(e.target.value)}
                    placeholder="250"
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 4. PORTAFOLIO DE PROPIEDADES VINCULADAS, EVALUADAS, RECHAZADAS Y NEGOCIOS EN SECUENCIA */}
            <div className="p-3.5 bg-[#0A0A0A] border border-white/10 rounded-xl space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <label className="text-[10px] uppercase tracking-wider font-bold text-[#D4AF37] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>
                      {rolContacto === 'ASESOR_COMISION'
                        ? '4. Propiedades Compartidas & Negocios en Secuencia con este Asesor'
                        : '4. Portafolio de Propiedades Vinculadas (Vistas, Rechazadas y Elegida)'}
                    </span>
                  </label>
                  <span className="text-[10px] text-white/50 block mt-0.5">
                    {rolContacto === 'ASESOR_COMISION'
                      ? 'Asocie múltiples propiedades que este asesor nos compartió, que le compartimos o negocios en secuencia con otros asesores.'
                      : 'Puede vincular múltiples propiedades: marque cuáles visitó, cuáles rechazó (y el motivo) hasta elegir la propiedad adecuada.'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-[10px] font-mono flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-white/10 text-white/80 font-bold">
                    Total: {propiedadesCompartidas.length}
                  </span>
                  {rolContacto === 'ASESOR_COMISION' ? (
                    <>
                      <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                        📥 Nos pasó: {propiedadesCompartidas.filter((p) => p.tipoRelacion === 'COLEGA_NOS_COMPARTIO').length}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300">
                        🔗 Secuencia: {propiedadesCompartidas.filter((p) => p.tipoRelacion === 'NEGOCIO_EN_SECUENCIA' || (p.asesoresEnSecuencia && p.asesoresEnSecuencia.length > 0)).length}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        ⭐ Adecuada/Oferta: {propiedadesCompartidas.filter((p) => p.tipoRelacion === 'PROPIEDAD_ADECUADA' || p.tipoRelacion === 'EN_OFERTA' || p.tipoRelacion === 'CIERRE_GANADO').length}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">
                        ❌ Rechazadas: {propiedadesCompartidas.filter((p) => p.tipoRelacion === 'DESCARTADA').length}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Barra para anexar nueva propiedad al portafolio del cliente o asesor */}
              <div className="p-2.5 bg-[#050505] border border-white/10 rounded-xl space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  {!selectedPropertyToAdd ? (
                    <button
                      type="button"
                      onClick={() => setIsPropertyPickerOpen(true)}
                      className="sm:col-span-5 flex items-center justify-between gap-2 px-3 py-2 bg-gradient-to-r from-amber-500/15 via-[#D4AF37]/10 to-[#0D0D0D] hover:from-amber-500/25 hover:to-[#151515] border border-[#D4AF37]/50 hover:border-[#D4AF37] text-white rounded-lg text-xs font-medium transition cursor-pointer group text-left shadow-sm"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Search className="w-4 h-4 text-[#D4AF37] shrink-0 group-hover:scale-110 transition-transform" />
                        <span className="truncate font-semibold text-amber-200">
                          Elegir Propiedad del Catálogo...
                        </span>
                      </span>
                      <span className="text-[10px] bg-[#D4AF37]/20 text-[#D4AF37] px-2 py-0.5 rounded-full border border-[#D4AF37]/40 shrink-0 font-bold whitespace-nowrap">
                        Filtrar Catálogo 🔎
                      </span>
                    </button>
                  ) : (
                    <div className="sm:col-span-5 flex items-center justify-between gap-2 p-1.5 bg-[#0D0D0D] border border-[#D4AF37] rounded-lg shadow-inner">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {selectedPropertyToAdd.photos?.[0] ? (
                          <img
                            src={selectedPropertyToAdd.photos[0]}
                            alt={selectedPropertyToAdd.title}
                            className="w-10 h-10 rounded-md object-cover border border-white/10 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-md bg-white/5 border border-white/10 flex items-center justify-center text-xs shrink-0 text-white/40">
                            🏠
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-mono font-bold text-[#D4AF37] bg-[#D4AF37]/15 px-1 rounded border border-[#D4AF37]/30">
                              [{selectedPropertyToAdd.ref}]
                            </span>
                            <span className="text-[11px] font-bold text-emerald-400">
                              ${selectedPropertyToAdd.priceUsd?.toLocaleString()}
                            </span>
                            {propiedadesCompartidas.some((item) => item.propertyId === selectedPropertyToAdd.id) && (
                              <span className="text-[9px] bg-sky-500/20 text-sky-300 px-1 rounded border border-sky-500/30">
                                ✓ En Portafolio
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-white font-medium truncate leading-tight mt-0.5">
                            {selectedPropertyToAdd.title}
                          </p>
                          <p className="text-[9px] text-white/50 truncate">
                            📍 {selectedPropertyToAdd.location}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setIsPropertyPickerOpen(true)}
                          title="Cambiar propiedad seleccionada"
                          className="px-2 py-1 bg-white/10 hover:bg-[#D4AF37] hover:text-black text-white text-[10px] rounded font-semibold transition cursor-pointer"
                        >
                          Cambiar
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewPropToAddId('')}
                          title="Quitar selección"
                          className="p-1 hover:bg-rose-500/20 text-white/40 hover:text-rose-400 rounded transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <select
                    value={newPropRelType}
                    onChange={(e) => setNewPropRelType(e.target.value as any)}
                    className="sm:col-span-4 bg-[#0D0D0D] border border-white/10 rounded-lg p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  >
                    {rolContacto === 'ASESOR_COMISION' ? (
                      <>
                        <option value="COLEGA_NOS_COMPARTIO">📥 Nos compartió esta propiedad (Captación suya)</option>
                        <option value="COLEGAJE_COMISION_COMPARTIDA">📤 Le compartimos propiedad (Trae cliente)</option>
                        <option value="NEGOCIO_EN_SECUENCIA">🔗 Negocio en Secuencia (Varios asesores)</option>
                        <option value="VISITADA">📅 Visita Conjunta Realizada</option>
                        <option value="EN_OFERTA">💰 Oferta en Curso con Colega</option>
                        <option value="CIERRE_GANADO">🏆 Cierre Ganado en Colegaje</option>
                        <option value="DESCARTADA">❌ Descartada por Cliente</option>
                      </>
                    ) : (
                      <>
                        <option value="VISITADA">📅 Propiedad Visitada por el Cliente</option>
                        <option value="PROPIEDAD_ADECUADA">⭐ Propiedad Adecuada / Elegida</option>
                        <option value="ENVIADA_POR_WHATSAPP">📱 Enviada / En Evaluación</option>
                        <option value="EN_OFERTA">💰 En Oferta / Negociación</option>
                        <option value="DESCARTADA">❌ Rechazada / Descartada por el Cliente</option>
                        <option value="CIERRE_GANADO">🏆 Cierre Ganado (Comprada / Alquilada)</option>
                        <option value="PROPIETARIO_INVENTARIO">🏛️ Propietario / Captación</option>
                      </>
                    )}
                  </select>

                  <button
                    type="button"
                    disabled={!newPropToAddId && !selectedPropertyId}
                    onClick={() => {
                      const targetId = newPropToAddId || selectedPropertyId;
                      if (!targetId) return;
                      handlePropertySelection(
                        targetId,
                        newPropRelType,
                        newPropNotes.trim(),
                        newPropSeqAdvisorId,
                        newPropSeqClientId,
                        sharedColleagueName ? {
                          name: sharedColleagueName,
                          phone: sharedColleaguePhone,
                          company: sharedColleagueCompany,
                          split: sharedColleagueSplitPct,
                        } : null
                      );
                      setNewPropToAddId('');
                      setNewPropNotes('');
                    }}
                    className="sm:col-span-3 bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-black font-bold text-xs rounded-lg px-3 py-2 flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Anexar Inmueble</span>
                  </button>
                </div>

                {/* Bloque dedicado: Persona o Corredor Colega que nos compartió la propiedad */}
                <div className="p-3 bg-blue-950/20 border border-blue-500/30 rounded-xl space-y-2 mt-1">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-[10px] uppercase font-bold text-blue-300 tracking-wider flex items-center gap-1.5">
                      <Handshake className="w-3.5 h-3.5 text-blue-400" />
                      Persona o Corredor Colega que nos compartió esta propiedad
                    </span>
                    <span className="text-[9px] bg-blue-500/15 text-blue-300 px-2 py-0.5 rounded font-mono font-bold">
                      Reparto Colegaje 50/50
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    {/* Selector rápido de colegas conocidos */}
                    <div className="sm:col-span-5">
                      <span className="text-[9px] text-blue-200/70 block mb-0.5">Elegir colega registrado / MLS</span>
                      <select
                        value={sharedColleagueName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSharedColleagueName(val);
                          const matched = directoryBrokers.find((b) => b.nombre === val);
                          if (matched) {
                            setSharedColleaguePhone(matched.telefono || '');
                            setSharedColleagueCompany(matched.empresaAsesor || '');
                            setSharedColleagueSplitPct(matched.comisionCompartidaPct || 50);
                          } else if (val === 'Jenny Navarro') {
                            setSharedColleaguePhone('+506 7147-8751');
                            setSharedColleagueCompany('Jenny Navarro Bienes Raíces');
                            setSharedColleagueSplitPct(50);
                          } else if (val === 'Gustavo Romero') {
                            setSharedColleaguePhone('+506 7258-1008');
                            setSharedColleagueCompany('Inmobiliaria Aliada');
                            setSharedColleagueSplitPct(50);
                          } else if (val === 'Roberto López') {
                            setSharedColleaguePhone('+506 8820-2020');
                            setSharedColleagueCompany('Inmobiliaria Aliada');
                            setSharedColleagueSplitPct(50);
                          } else if (val === 'Olga Martha') {
                            setSharedColleaguePhone('');
                            setSharedColleagueCompany('Inmobiliaria Independiente');
                            setSharedColleagueSplitPct(50);
                          } else if (val === 'Geilyn Valverde') {
                            setSharedColleaguePhone('');
                            setSharedColleagueCompany('Inmobiliaria Aliada');
                            setSharedColleagueSplitPct(50);
                          }
                        }}
                        className="w-full bg-[#0D0D0D] border border-blue-500/30 rounded-lg p-2 text-blue-200 text-xs outline-none font-medium"
                      >
                        <option value="">➕ Ingresar manualmente o elegir...</option>
                        <option value="Jenny Navarro">Jenny Navarro (Jenny Navarro Bienes Raíces · +506 7147-8751)</option>
                        <option value="Gustavo Romero">Gustavo Romero (Inmobiliaria Aliada · +506 7258-1008)</option>
                        <option value="Roberto López">Roberto López (Inmobiliaria Aliada · +506 8820-2020)</option>
                        <option value="Olga Martha">Olga Martha (Inmobiliaria Independiente)</option>
                        <option value="Geilyn Valverde">Geilyn Valverde (Inmobiliaria Aliada)</option>
                        {directoryBrokers.map((b) => (
                          <option key={b.id} value={b.nombre}>
                            {b.nombre} {b.empresaAsesor ? `(${b.empresaAsesor})` : ''} · {b.telefono}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <span className="text-[9px] text-blue-200/70 block mb-0.5">Nombre del Colega / Socio</span>
                      <input
                        type="text"
                        value={sharedColleagueName}
                        onChange={(e) => setSharedColleagueName(e.target.value)}
                        placeholder="Ej: Jenny Navarro, Gustavo Romero, etc."
                        className="w-full bg-[#0D0D0D] border border-blue-500/30 rounded-lg p-2 text-white text-xs outline-none focus:border-blue-400 font-semibold"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <span className="text-[9px] text-blue-200/70 block mb-0.5">Teléfono / WhatsApp</span>
                      <input
                        type="text"
                        value={sharedColleaguePhone}
                        onChange={(e) => setSharedColleaguePhone(e.target.value)}
                        placeholder="+506 8888-0000"
                        className="w-full bg-[#0D0D0D] border border-blue-500/30 rounded-lg p-2 text-white text-xs outline-none focus:border-blue-400 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-0.5">
                    <div className="sm:col-span-8">
                      <span className="text-[9px] text-blue-200/70 block mb-0.5">Agencia / Inmobiliaria del Colega</span>
                      <input
                        type="text"
                        value={sharedColleagueCompany}
                        onChange={(e) => setSharedColleagueCompany(e.target.value)}
                        placeholder="Ej: Jenny Navarro Bienes Raíces, RE/MAX, Inmobiliaria Independiente"
                        className="w-full bg-[#0D0D0D] border border-white/10 rounded-lg p-2 text-white text-xs outline-none focus:border-blue-400"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <span className="text-[9px] text-blue-200/70 block mb-0.5">% Comisión Colega</span>
                      <div className="flex items-center gap-1">
                        {[50, 60, 40].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setSharedColleagueSplitPct(pct)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition border ${
                              sharedColleagueSplitPct === pct
                                ? 'bg-blue-500 text-black border-blue-400'
                                : 'bg-[#050505] text-white/70 border-white/10 hover:text-white'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Fila opcional para observación inicial o vincular cliente comprador en secuencia */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                  <input
                    type="text"
                    value={newPropNotes}
                    onChange={(e) => setNewPropNotes(e.target.value)}
                    placeholder={
                      newPropRelType === 'DESCARTADA'
                        ? 'Motivo por el que rechazó la propiedad (ej: precio, ubicación, tamaño)...'
                        : 'Observación de la visita, acuerdo de comisión o detalle del negocio...'
                    }
                    className="sm:col-span-7 bg-[#0D0D0D] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-white/30 outline-none"
                  />

                  <select
                    value={newPropSeqClientId}
                    onChange={(e) => setNewPropSeqClientId(e.target.value)}
                    className="sm:col-span-5 bg-[#0D0D0D] border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white outline-none"
                  >
                    <option value="">👤 + Vincular Cliente Comprador (Opcional)</option>
                    {directoryBuyers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} ({c.telefono})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Listado de todas las propiedades vinculadas a este cliente o asesor */}
              {propiedadesCompartidas.length === 0 ? (
                <div className="text-center py-4 border border-dashed border-white/10 rounded-xl text-white/40 text-[11px]">
                  Aún no hay propiedades vinculadas. Seleccione una propiedad arriba y pulse <strong>+ Anexar Inmueble</strong>.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {propiedadesCompartidas.map((item) => {
                    const isRejected = item.tipoRelacion === 'DESCARTADA';
                    const isPrimary =
                      selectedPropertyId === item.propertyId ||
                      item.esPropiedadPrincipal ||
                      item.tipoRelacion === 'PROPIEDAD_ADECUADA';

                    return (
                      <div
                        key={item.propertyId}
                        className={`p-2.5 rounded-xl border transition space-y-2 ${
                          isRejected
                            ? 'bg-rose-950/15 border-rose-500/30'
                            : isPrimary
                            ? 'bg-emerald-950/20 border-emerald-500/40'
                            : 'bg-[#050505] border-white/10'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.propertyImage ? (
                              <img
                                src={item.propertyImage}
                                alt={item.propertyTitle}
                                className={`w-10 h-10 rounded-lg object-cover border border-white/10 shrink-0 ${
                                  isRejected ? 'grayscale opacity-60' : ''
                                }`}
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/30 shrink-0">
                                🏠
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#D4AF37]/20 text-[#D4AF37] font-mono font-bold">
                                  {item.propertyRef}
                                </span>
                                <span
                                  className={`text-xs font-semibold truncate ${
                                    isRejected ? 'line-through text-white/50' : 'text-white'
                                  }`}
                                >
                                  {item.propertyTitle}
                                </span>
                                {isPrimary && !isRejected && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                                    ⭐ Principal / Adecuada
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-white/50 flex items-center gap-2 flex-wrap">
                                <span>
                                  ${item.propertyPrice?.toLocaleString() || 0} USD ({item.propertyOperation})
                                </span>
                                {item.porcentajeComisionPactado && (
                                  <span className="text-blue-300 font-mono">
                                    • Comisión Colega: {item.porcentajeComisionPactado}%
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Controles rápidos de estado y eliminación */}
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            {!isPrimary && !isRejected && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdatePortfolioProperty(item.propertyId, {
                                    esPropiedadPrincipal: true,
                                    tipoRelacion:
                                      rolContacto === 'ASESOR_COMISION'
                                        ? item.tipoRelacion
                                        : 'PROPIEDAD_ADECUADA',
                                  })
                                }
                                className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold transition cursor-pointer"
                                title="Marcar como la propiedad adecuada / principal"
                              >
                                ⭐ Elegir Adecuada
                              </button>
                            )}

                            <select
                              value={item.tipoRelacion}
                              onChange={(e) =>
                                handleUpdatePortfolioProperty(item.propertyId, {
                                  tipoRelacion: e.target.value as any,
                                  esPropiedadPrincipal:
                                    e.target.value === 'PROPIEDAD_ADECUADA' ? true : item.esPropiedadPrincipal,
                                })
                              }
                              className={`text-[10px] px-2 py-1 rounded-lg font-bold border outline-none cursor-pointer ${
                                isRejected
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                  : item.tipoRelacion === 'PROPIEDAD_ADECUADA' || item.tipoRelacion === 'CIERRE_GANADO'
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : item.tipoRelacion === 'EN_OFERTA'
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                  : item.tipoRelacion === 'COLEGA_NOS_COMPARTIO'
                                  ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                                  : item.tipoRelacion === 'NEGOCIO_EN_SECUENCIA'
                                  ? 'bg-indigo-500/25 text-indigo-300 border-indigo-500/40'
                                  : 'bg-white/10 text-white border-white/20'
                              }`}
                            >
                              <option value="ENVIADA_POR_WHATSAPP" className="bg-[#111] text-white">📱 En Evaluación / Enviada</option>
                              <option value="VISITADA" className="bg-[#111] text-white">📅 Propiedad Visitada</option>
                              <option value="PROPIEDAD_ADECUADA" className="bg-[#111] text-emerald-300">⭐ Propiedad Adecuada / Elegida</option>
                              <option value="EN_OFERTA" className="bg-[#111] text-amber-300">💰 En Oferta / Negociación</option>
                              <option value="CIERRE_GANADO" className="bg-[#111] text-emerald-400">🏆 Cierre Ganado</option>
                              <option value="DESCARTADA" className="bg-[#111] text-rose-300">❌ Rechazada / Descartada</option>
                              <option value="COLEGA_NOS_COMPARTIO" className="bg-[#111] text-blue-300">📥 Nos Compartió (Asesor)</option>
                              <option value="COLEGAJE_COMISION_COMPARTIDA" className="bg-[#111] text-cyan-300">📤 Le Compartimos (Colegaje)</option>
                              <option value="NEGOCIO_EN_SECUENCIA" className="bg-[#111] text-indigo-300">🔗 Negocio en Secuencia</option>
                              <option value="PROPIETARIO_INVENTARIO" className="bg-[#111] text-white">🏛️ Propietario / Captación</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => handleRemovePortfolioProperty(item.propertyId)}
                              className="p-1 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/40 hover:text-rose-400 transition cursor-pointer"
                              title="Desvincular propiedad"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Motivo de rechazo (con chips rápidos) o nota de seguimiento de la propiedad */}
                        <div className="space-y-1">
                          {isRejected && (
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="text-[9px] text-rose-300/80 font-semibold">Motivos rápidos:</span>
                              {[
                                'Fuera de presupuesto',
                                'Ubicación no convence',
                                'Distribución / espacio pequeño',
                                'Topografía / acceso',
                                'Prefirió otra opción',
                              ].map((reasonChip) => (
                                <button
                                  key={reasonChip}
                                  type="button"
                                  onClick={() =>
                                    handleUpdatePortfolioProperty(item.propertyId, {
                                      motivoRechazo: reasonChip,
                                      notasEnvio: reasonChip,
                                    })
                                  }
                                  className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-200 border border-rose-500/30 transition cursor-pointer"
                                >
                                  {reasonChip}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 bg-[#0D0D0D] px-2 py-1 rounded-lg border border-white/5">
                            <span className={`text-[10px] font-semibold shrink-0 ${isRejected ? 'text-rose-400' : 'text-white/40'}`}>
                              {isRejected ? '🚫 Motivo rechazo:' : '💬 Nota inmueble:'}
                            </span>
                            <input
                              type="text"
                              value={isRejected ? (item.motivoRechazo ?? item.notasEnvio ?? '') : (item.notasEnvio ?? '')}
                              onChange={(e) =>
                                handleUpdatePortfolioProperty(
                                  item.propertyId,
                                  isRejected
                                    ? { motivoRechazo: e.target.value, notasEnvio: e.target.value }
                                    : { notasEnvio: e.target.value }
                                )
                              }
                              placeholder={
                                isRejected
                                  ? 'Indique por qué rechazó esta propiedad...'
                                  : 'Comentarios de visita, oferta o condiciones con el asesor...'
                              }
                              className="flex-1 bg-transparent text-[11px] text-white placeholder-white/30 outline-none"
                            />
                          </div>
                        </div>

                        {/* Secuencia de Asesores y Clientes asociados a este inmueble */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 text-[10px]">
                          <div className="flex flex-wrap items-center gap-1">
                            {item.clienteEnSecuenciaNombre && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold flex items-center gap-1">
                                <span>👤 Cliente: {item.clienteEnSecuenciaNombre}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdatePortfolioProperty(item.propertyId, {
                                      clienteEnSecuenciaId: undefined,
                                      clienteEnSecuenciaNombre: undefined,
                                    })
                                  }
                                  className="text-amber-300/60 hover:text-rose-400 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </span>
                            )}
                            {(item.asesoresEnSecuencia || []).map((seqBrk) => (
                              <span
                                key={seqBrk.id}
                                className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30 font-semibold flex items-center gap-1"
                              >
                                <span>
                                  🤝 Asesor en secuencia: {seqBrk.nombre}{' '}
                                  {seqBrk.empresa ? `(${seqBrk.empresa})` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdatePortfolioProperty(item.propertyId, {
                                      asesoresEnSecuencia: (item.asesoresEnSecuencia || []).filter(
                                        (b) => b.id !== seqBrk.id
                                      ),
                                    })
                                  }
                                  className="text-blue-300/60 hover:text-rose-400 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </span>
                            ))}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {directoryBrokers.length > 0 && (
                              <select
                                value=""
                                onChange={(e) => {
                                  const brk = directoryBrokers.find((b) => b.id === e.target.value);
                                  if (!brk) return;
                                  const currentSeq = item.asesoresEnSecuencia || [];
                                  if (currentSeq.some((s) => s.id === brk.id)) return;
                                  handleUpdatePortfolioProperty(item.propertyId, {
                                    asesoresEnSecuencia: [
                                      ...currentSeq,
                                      {
                                        id: brk.id,
                                        nombre: brk.nombre,
                                        empresa: brk.empresaAsesor,
                                        telefono: brk.telefono,
                                        rolEnNegocio: 'CO_CORREDOR',
                                        porcentajeComision: brk.comisionCompartidaPct || 50,
                                      },
                                    ],
                                  });
                                }}
                                className="bg-[#0D0D0D] border border-blue-500/30 text-blue-300 rounded px-1.5 py-0.5 text-[10px] outline-none cursor-pointer"
                              >
                                <option value="">+ Asesor en secuencia...</option>
                                {directoryBrokers.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.nombre} {b.empresaAsesor ? `(${b.empresaAsesor})` : ''}
                                  </option>
                                ))}
                              </select>
                            )}

                            {rolContacto === 'ASESOR_COMISION' && directoryBuyers.length > 0 && (
                              <select
                                value=""
                                onChange={(e) => {
                                  const cli = directoryBuyers.find((c) => c.id === e.target.value);
                                  if (!cli) return;
                                  handleUpdatePortfolioProperty(item.propertyId, {
                                    clienteEnSecuenciaId: cli.id,
                                    clienteEnSecuenciaNombre: cli.nombre,
                                  });
                                }}
                                className="bg-[#0D0D0D] border border-amber-500/30 text-amber-300 rounded px-1.5 py-0.5 text-[10px] outline-none cursor-pointer"
                              >
                                <option value="">+ Cliente en secuencia...</option>
                                {directoryBuyers.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.nombre}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 5. DATOS COMERCIALES & PRESUPUESTO */}
            <div className="space-y-2.5">
              <label className="text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37] block">
                5. Condiciones Comerciales
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">
                    {rolContacto === 'PROPIETARIO' ? 'Precio Pretendido de Venta' : rolContacto === 'PROPIETARIO_ALQUILER' ? 'Canon Pretendido de Alquiler / Renta' : rolContacto === 'INQUILINO' ? 'Presupuesto de Alquiler / Canon Mensual' : 'Presupuesto Máximo de Compra'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={moneda}
                      onChange={(e) => setMoneda(e.target.value as any)}
                      className="bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="CRC">CRC (₡)</option>
                    </select>
                    <input
                      type="number"
                      value={presupuesto}
                      onChange={(e) => setPresupuesto(e.target.value)}
                      placeholder="Ej: 350000"
                      className="flex-1 bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Estado de Seguimiento CRM</span>
                  <select
                    value={estadoSeguimiento}
                    onChange={(e) => setEstadoSeguimiento(e.target.value as any)}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs"
                  >
                    <option value="ACTIVO">Activo / En Búsqueda</option>
                    <option value="VISITA_PROGRAMADA">Visita Programada</option>
                    <option value="EN_NEGOCIACION">En Negociación / Oferta</option>
                    <option value="EN_ANALISIS">En Análisis Bancario</option>
                    <option value="CERRADO">Cerrado / Concluido</option>
                  </select>
                </div>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Etapa en Embudo de Ventas (Pipeline)</span>
                  <select
                    value={salesFunnelStage}
                    onChange={(e) => setSalesFunnelStage(e.target.value as SalesFunnelStage)}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs outline-none focus:border-[#D4AF37]"
                  >
                    <option value="LEAD">1. Lead Nuevo</option>
                    <option value="CONTACTADO">2. Contactado</option>
                    <option value="VISITA_COORDINADA">3. Visita Coordinada</option>
                    <option value="NEGOCIACION">4. Negociación</option>
                    <option value="CIERRE">5. En Cierre</option>
                    <option value="GANADA">6. Venta Ganada</option>
                    <option value="RECONTACTAR_POSTERIOR">7. Recontactar Posterior / Seguimiento Largo Plazo</option>
                    <option value="PERDIDA">8. Perdida</option>
                  </select>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-white/50 block mb-0.5">Notas y Registro de Conversación Inicial</span>
                <textarea
                  rows={2}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="Detalles sobre lo consultado, banco de preferencia, observaciones especiales..."
                  className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs resize-none"
                />
              </div>
            </div>
            </>
            )}

            {/* Tab 2: Submódulo Registro WhatsApp & Extracción IA */}
            {activeModalTab === 'whatsapp' && (
              <ClientModalWhatsAppTab
                clientToEdit={clientToEdit}
                nombre={nombre}
                setNombre={setNombre}
                telefono={telefono}
                setTelefono={setTelefono}
                tipoPropiedad={tipoPropiedad}
                setTipoPropiedad={setTipoPropiedad}
                zonaDeseada={zonaDeseada}
                setZonaDeseada={setZonaDeseada}
                presupuesto={presupuesto}
                setPresupuesto={setPresupuesto}
                moneda={moneda}
                setMoneda={setMoneda}
                notas={notas}
                setNotas={setNotas}
                habitacionesReq={habitacionesReq}
                setHabitacionesReq={setHabitacionesReq}
                banosReq={banosReq}
                setBanosReq={setBanosReq}
                areaTerrenoMinM2={areaTerrenoMinM2}
                setAreaTerrenoMinM2={setAreaTerrenoMinM2}
                usoSueloReq={usoSueloReq}
                setUsoSueloReq={setUsoSueloReq}
                rolContacto={rolContacto}
                handleSelectRole={handleSelectRole}
                temperaturaCliente={temperaturaCliente}
                setTemperaturaCliente={setTemperaturaCliente}
                temperaturaVenta={temperaturaVenta}
                setTemperaturaVenta={setTemperaturaVenta}
                temperaturaCompra={temperaturaCompra}
                setTemperaturaCompra={setTemperaturaCompra}
                temperaturaAlquiler={temperaturaAlquiler}
                setTemperaturaAlquiler={setTemperaturaAlquiler}
                prioridadNivel={prioridadNivel}
                setPrioridadNivel={setPrioridadNivel}
                prioridadScore={prioridadScore}
                setPrioridadScore={setPrioridadScore}
                prioridadRecomendacion={prioridadRecomendacion}
                setPrioridadRecomendacion={setPrioridadRecomendacion}
                precioVentaPrevisto={precioVentaPrevisto}
                setPrecioVentaPrevisto={setPrecioVentaPrevisto}
                presupuestoAlquiler={presupuestoAlquiler}
                setPresupuestoAlquiler={setPresupuestoAlquiler}
                whatsappExtraction={whatsappExtraction}
                setWhatsappExtraction={setWhatsappExtraction}
                clientWhatsAppConversations={clientWhatsAppConversations}
                generalWhatsapp={settings?.generalWhatsapp || '50670255586'}
                agencyAdvisorName={activeAdvisor.name || 'Director Inmobiliario'}
              />
            )}

            {/* Tab 3: Alertas Automáticas de Inmuebles */}
            {activeModalTab === 'alertas' && (
              <ClientModalAlertsTab
                alertsEnabled={alertsEnabled}
                setAlertsEnabled={setAlertsEnabled}
                alertChannelEmail={alertChannelEmail}
                setAlertChannelEmail={setAlertChannelEmail}
                alertChannelWhatsApp={alertChannelWhatsApp}
                setAlertChannelWhatsApp={setAlertChannelWhatsApp}
                alertEmailRecipient={alertEmailRecipient}
                setAlertEmailRecipient={setAlertEmailRecipient}
                alertWhatsAppRecipient={alertWhatsAppRecipient}
                setAlertWhatsAppRecipient={setAlertWhatsAppRecipient}
                email={email}
                telefono={telefono}
                alertMinScore={alertMinScore}
                setAlertMinScore={setAlertMinScore}
                alertFrequency={alertFrequency}
                setAlertFrequency={setAlertFrequency}
                alertOperation={alertOperation}
                setAlertOperation={setAlertOperation}
                alertPropertyTypes={alertPropertyTypes}
                setAlertPropertyTypes={setAlertPropertyTypes}
                setShowAlertPreview={setShowAlertPreview}
                clientToEdit={clientToEdit}
              />
            )}

            {/* Tab 4: Propiedades Recomendadas (Matching Inverso) */}
            {activeModalTab === 'matching' && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <div>
                    <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#00FF88]" />
                      <span>Propiedades Recomendadas para {nombre || 'este Contacto'}</span>
                    </h4>
                    <p className="text-xs text-white/50 mt-0.5">
                      Cruce automático con el catálogo activo según el tipo ({tipoPropiedad}), zona ({zonaDeseada || 'Abierta'}) y presupuesto (${presupuesto || '0'}).
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30">
                    {inverseMatches.filter((m) => m.isHighMatch).length} de Alta Afinidad
                  </span>
                </div>

                {inverseMatches.length === 0 ? (
                  <div className="text-center py-10 text-white/40 space-y-2">
                    <Building className="w-8 h-8 mx-auto opacity-30" />
                    <p className="text-xs">No hay propiedades en el catálogo que coincidan con estos parámetros.</p>
                    <p className="text-[11px] text-white/30">Prueba cambiando la zona o el presupuesto en la pestaña 1.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {inverseMatches.map((item) => {
                      const { property, score, reasons, isHighMatch } = item;
                      const linkedItem = propiedadesCompartidas.find((p) => p.propertyId === property.id);
                      const isLinked = Boolean(linkedItem) || selectedPropertyId === property.id;
                      const isSent = justDispatchedPropId === property.id;

                      return (
                        <div
                          key={`tab-match-${property.id}`}
                          className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                            isHighMatch
                              ? 'bg-gradient-to-r from-[#D4AF37]/10 via-transparent to-transparent border-[#D4AF37]/30 hover:border-[#D4AF37]'
                              : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-16 h-16 rounded-lg overflow-hidden bg-black border border-white/10 shrink-0 relative">
                              <img src={property.imageUrl} alt={property.title} className="w-full h-full object-cover" />
                              <span className="absolute bottom-0.5 left-0.5 text-[7px] bg-black/80 text-white px-1 rounded font-mono">
                                {property.ref}
                              </span>
                            </div>

                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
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
                                <span className="text-[10px] text-white/60">{property.category} en {property.zone}</span>
                                {isLinked && (
                                  <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-semibold">
                                    ✓ Seleccionada para Vincular
                                  </span>
                                )}
                              </div>

                              <h5 className="text-xs font-semibold text-white truncate max-w-sm">
                                {property.title}
                              </h5>

                              <div className="flex items-center gap-2 text-[11px] flex-wrap">
                                <span className="text-[#00FF88] font-bold font-serif-luxury font-mono">
                                  ${property.priceUsd ? property.priceUsd.toLocaleString() : 'N/D'} USD
                                </span>
                                <span className="text-white/60 font-mono text-[10px]">
                                  (≈ ₡{resolvePropertyDualPrices(property).saleCrc.toLocaleString()} CRC)
                                </span>
                                <span className="text-white/40">•</span>
                                <span className="text-white/50 text-[10px]">
                                  {reasons.slice(0, 2).join(' · ')}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handlePropertySelection(property.id, 'VISITADA')}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center gap-1 ${
                                isLinked && linkedItem?.tipoRelacion !== 'DESCARTADA'
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 font-bold'
                                  : 'bg-white/5 hover:bg-white/10 text-white border-white/10'
                              }`}
                            >
                              <UserCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>{isLinked ? '✓ En Portafolio' : '+ Vincular'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePropertySelection(property.id, 'DESCARTADA', 'Descartada tras evaluación')}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center gap-1 ${
                                linkedItem?.tipoRelacion === 'DESCARTADA'
                                  ? 'bg-rose-500/25 text-rose-300 border-rose-500/40 font-bold'
                                  : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/20'
                              }`}
                              title="Marcar que el cliente vio esta propiedad pero la rechazó"
                            >
                              <span>{linkedItem?.tipoRelacion === 'DESCARTADA' ? '❌ Rechazada' : '❌ Rechazar'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const cleanPhone = (telefono || '').replace(/\D/g, '');
                                const url = buildWhatsAppUrl(cleanPhone, item.whatsappMessage);
                                window.open(url, '_blank');
                                setJustDispatchedPropId(property.id);
                                setTimeout(() => setJustDispatchedPropId(null), 3000);
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                                isSent
                                  ? 'bg-[#00FF88] text-black'
                                  : 'bg-[#25D366] hover:bg-[#1EBE5D] text-black'
                              }`}
                            >
                              <MessageCircle className="w-3.5 h-3.5 fill-current" />
                              <span>{isSent ? '¡Enviado!' : 'WhatsApp'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: Seguimiento, Notas, Agenda & Colegaje */}
            {activeModalTab === 'seguimiento' && (
              <div className="p-2 sm:p-3">
                <ClientFollowUpManager
                  client={currentClientRecord}
                  propertiesList={propertiesList}
                  onUpdateClient={handleUpdateFollowUpClient}
                  currentAdvisorName={activeAdvisor.name || 'Director Inmobiliario'}
                  isModalView={true}
                />
              </div>
            )}
          </div>

          {/* Sticky footer - Never cut off on mobile */}
          <div className="p-3.5 sm:p-4 border-t border-white/10 bg-[#0A0A0A] shrink-0 sticky bottom-0 z-30 shadow-[0_-8px_20px_rgba(0,0,0,0.85)] flex items-center justify-between gap-2">
            {clientToEdit && onDelete ? (
              confirmDeleteOpen ? (
                <div className="flex items-center gap-1.5 bg-rose-950/80 border border-rose-500/50 px-3 py-1.5 rounded-xl shadow-lg shadow-rose-950/40">
                  <span className="text-[11px] text-rose-200 font-medium">¿Liberar a {clientToEdit.nombre}?</span>
                  <button
                    type="button"
                    disabled={isDeletingClient}
                    onClick={async () => {
                      setIsDeletingClient(true);
                      try {
                        await onDelete(clientToEdit.id);
                        onClose();
                      } finally {
                        setIsDeletingClient(false);
                        setConfirmDeleteOpen(false);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    {isDeletingClient ? 'Eliminando...' : 'Sí, Eliminar'}
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingClient}
                    onClick={() => setConfirmDeleteOpen(false)}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white/70 hover:text-white text-[11px] transition cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  title="Liberar y eliminar cliente del directorio (libera cupo)"
                >
                  <Trash2 className="w-4 h-4 text-rose-400" />
                  <span className="hidden sm:inline">Liberar Cliente (Espacio)</span>
                  <span className="sm:hidden">Liberar</span>
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSafeClose}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs font-medium transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#050505] text-xs font-bold transition cursor-pointer shadow-md disabled:opacity-50 flex items-center gap-1.5"
              >
                {saving ? (
                  <span>Guardando...</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{clientToEdit ? 'Actualizar Contacto' : 'Guardar en Directorio'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mini Modal de Vista Previa de Alerta */}
        {showAlertPreview && (
          <div
            className="fixed inset-0 z-60 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 modal-floating-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowAlertPreview(false);
            }}
          >
            <div className="bg-[#0F172A] border border-white/20 rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="p-3.5 border-b border-white/10 flex items-center justify-between bg-black/40">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-[#D4AF37]/20 text-[#D4AF37]">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="font-bold text-white text-xs">Vista Previa de Alerta de Inmuebles</h4>
                    <span className="text-[10px] text-white/50">Simulación con una propiedad del catálogo</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAlertPreview(false)}
                  className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Content with tabs */}
              <div className="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('email')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      previewTab === 'email' ? 'bg-blue-600 text-white' : 'bg-white/5 text-white/60'
                    }`}
                  >
                    Correo Electrónico (HTML)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('whatsapp')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      previewTab === 'whatsapp' ? 'bg-[#25D366] text-black' : 'bg-white/5 text-white/60'
                    }`}
                  >
                    Mensaje WhatsApp
                  </button>
                </div>

                {propertiesList && propertiesList.length > 0 && propertiesList[0] ? (
                  <div>
                    {previewTab === 'email' ? (
                      <div className="space-y-2">
                        <div className="p-2.5 bg-black/40 border border-white/10 rounded-lg text-[11px] text-white/70">
                          <strong>Destinatario:</strong> {alertEmailRecipient || email || 'correo@cliente.com'}
                        </div>
                        <div
                          className="bg-slate-100 rounded-xl p-3 text-slate-900 border border-slate-300 max-h-96 overflow-y-auto"
                          dangerouslySetInnerHTML={{
                            __html: (() => {
                              try {
                                return generateAlertEmailContent(
                                  propertiesList[0],
                                  {
                                    id: clientToEdit?.id || 'temp',
                                    nombre: nombre || 'Cliente Interesado',
                                    email: alertEmailRecipient || email,
                                    telefono: alertWhatsAppRecipient || telefono,
                                    categoria,
                                    tipoPropiedad,
                                    zonaDeseada,
                                    presupuesto: parseSafeNum(presupuesto),
                                    estadoSeguimiento,
                                    asesorResponsable,
                                    fechaRegistro: new Date().toISOString(),
                                  } as ClientRecord
                                ).htmlBody;
                              } catch (err) {
                                console.error('Error generando vista previa email:', err);
                                return '<div style="padding: 16px; color: #64748b;">No se pudo generar la vista previa del correo.</div>';
                              }
                            })(),
                          }}
                        />
                      </div>
                    ) : (
                      <div className="bg-[#0b141a] p-3.5 rounded-xl border border-white/10 space-y-2">
                        <div className="text-[10px] text-slate-500 font-semibold uppercase text-center">
                          Para: {alertWhatsAppRecipient || telefono || 'Número de WhatsApp'}
                        </div>
                        <div className="bg-[#005c4b] text-white p-3 rounded-xl rounded-tr-none text-xs leading-relaxed whitespace-pre-wrap">
                          {(() => {
                            try {
                              return generateAlertWhatsAppMessage(
                                propertiesList[0],
                                {
                                  id: clientToEdit?.id || 'temp',
                                  nombre: nombre || 'Cliente Interesado',
                                  email: alertEmailRecipient || email,
                                  telefono: alertWhatsAppRecipient || telefono,
                                  categoria,
                                  tipoPropiedad,
                                  zonaDeseada,
                                  presupuesto: parseSafeNum(presupuesto),
                                  estadoSeguimiento,
                                  asesorResponsable,
                                  fechaRegistro: new Date().toISOString(),
                                } as ClientRecord
                              );
                            } catch (err) {
                              console.error('Error generando vista previa WhatsApp:', err);
                              return 'No se pudo generar la vista previa del mensaje de WhatsApp.';
                            }
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-white/50 text-center py-6">No hay propiedades en el catálogo para generar la vista previa.</p>
                )}
              </div>

              <div className="p-3 border-t border-white/10 bg-black/40 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAlertPreview(false)}
                  className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
                >
                  Cerrar Vista Previa
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Floating Property Selector Modal */}
        <PropertySelectorModal
          isOpen={isPropertyPickerOpen}
          onClose={() => setIsPropertyPickerOpen(false)}
          properties={propertiesList}
          selectedPropertyId={newPropToAddId}
          alreadyLinkedIds={propiedadesCompartidas.map((p) => p.propertyId)}
          clientName={nombre || 'este contacto'}
          onSelectProperty={(prop) => {
            setNewPropToAddId(prop.id);
            setSelectedPropertyId(prop.id);
            const detected = detectBrokerFromProperty(prop);
            if (detected) {
              setSharedColleagueName(detected.nombre || '');
              if (detected.telefono) setSharedColleaguePhone(detected.telefono);
              if (detected.inmobiliaria) setSharedColleagueCompany(detected.inmobiliaria);
              if (detected.porcentajeComision) setSharedColleagueSplitPct(detected.porcentajeComision);
            }
            handlePropertySelection(
              prop.id,
              newPropRelType,
              undefined,
              undefined,
              undefined,
              detected ? {
                nombre: detected.nombre,
                telefono: detected.telefono,
                inmobiliaria: detected.inmobiliaria,
                porcentajeComision: detected.porcentajeComision,
                rol: 'corredor_externo'
              } : undefined
            );
            setIsPropertyPickerOpen(false);
          }}
        />
      </div>
    </div>
  );
};
