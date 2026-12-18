export type PropertyOperation = 'VENTA' | 'ALQUILER' | 'VENTA / ALQUILER' | 'LOTE / INVERSIÓN' | 'EXCLUSIVA';

export type PropertyCommercialModality =
  | 'COMPRA_FINANCIAMIENTO'
  | 'COMPRA_FONDOS_PROPIOS'
  | 'ALQUILER'
  | 'ALQUILER_OPCION_COMPRA';

export type PropertyCategory =
  | 'Casa'
  | 'Casas de lujo'
  | 'Apartamento'
  | 'Lote'
  | 'Lote residencial'
  | 'Lote en condominio'
  | 'Lote rural'
  | 'Lote de playa'
  | 'Lotes Rurales'
  | 'Lotes Costeros'
  | 'Lotes Comerciales'
  | 'Lotes Industriales'
  | 'Lotes Residenciales'
  | 'Edificio comercial'
  | 'Bodegas industriales'
  | 'Villa';

export interface SharedBrokerPartner {
  id: string;
  nombre: string;
  empresa?: string;
  telefono: string;
  email?: string;
  porcentajeComision: number; // Porcentaje asignado de la comisión compartida (ej. 50%, 25%, 15%, etc.)
  rol?: 'CO-CORREDOR' | 'CAPTADOR' | 'VENDEDOR' | 'REFERIDOR' | 'CO-LISTING';
  montoCalculadoUsd?: number;
  montoCalculadoCrc?: number;
  notas?: string;
}

export type CommercialListingScheme =
  | 'CAPTACION_DIRECTA'
  | 'COLEGAJE_DIRECTO'
  | 'INTERMEDIACION_TERCEROS'
  | 'DESARROLLADOR';

export interface PropertyOwner {
  nombre: string;
  telefono: string;
  email?: string;
  cedula?: string;
  comisionPorcentaje?: number;
  tipoContrato?: 'EXCLUSIVA' | 'MLS_COMPARTIDA' | 'ABIERTA';
  notasConfidenciales?: string;
  // Modalidad de alianza o corretaje comercial (3 esquemas)
  tipoCaptacion?: 'DIRECTA' | 'COMPARTIDA_CORREDOR' | 'DESARROLLADOR' | 'INTERMEDIACION_TERCEROS';
  esquemaComercial?: CommercialListingScheme;
  esCompartida?: boolean;
  porcentajeCompartido?: number; // ej. 50 para 50/50, 40, 30, 25, etc.

  // Corredor Colega Asociado (Segundo Asociado)
  corredorAsociadoId?: string;
  nombreCorredorColega?: string;
  empresaCorredorColega?: string;
  telefonoCorredorColega?: string;
  emailCorredorColega?: string;
  porcentajeColega?: number;

  // Tercero Involucrado (Esquema Tripartito)
  terceroAsociadoId?: string;
  nombreTercero?: string;
  empresaTercero?: string;
  telefonoTercero?: string;
  emailTercero?: string;
  porcentajeTercero?: number;
  rolTercero?: 'PROPIETARIO_TERCERO' | 'BROKER_TERCERO' | 'INMOBILIARIA_TERCERA';

  // Porcentaje asignado a nuestra agencia
  porcentajeNuestraAgencia?: number;

  // Corretaje compartido multi-corredor (entre 2 y 6 corredores con comisiones asignables en % para venta o alquiler)
  corredoresCompartidos?: SharedBrokerPartner[];
}

export interface PropertyDispatchLog {
  id: string;
  propertyId: string;
  propertyRef?: string;
  propertyTitle?: string;
  clientId: string;
  clientNombre: string;
  clientTelefono: string;
  timestamp: string;
  asesor: string;
  resumenMensaje?: string;
  estadoSeguimiento?: string;
  tipoEnvio?: 'FICHA_PROPIEDAD' | 'REQUERIMIENTO_TECNICO' | 'EXPEDIENTE_BANCARIO';
  destinatarioNombre?: string;
  destinatarioTelefono?: string;
}

export type PropertyListingStatus = 'ACTIVE' | 'UNDER_CONTRACT' | 'SOLD' | 'RENTED' | 'RESERVED';

export interface PropertyVideoItem {
  id: string;
  url: string;
  type: 'youtube' | 'local_upload' | 'file';
  title?: string;
  thumbnailUrl?: string;
  addedAt?: string;
}

export interface Property {
  id: string;
  ref: string;
  title: string;
  titleEn?: string;
  status?: PropertyListingStatus | string;
  operation: PropertyOperation;
  category: PropertyCategory;
  categoryEn?: string;
  location: string;
  zone: string;
  provincia?: string;
  canton?: string;
  distrito?: string;
  priceUsd: number;
  priceCrc?: number;
  currencyPrimary?: 'USD' | 'CRC';
  originalCurrency?: 'USD' | 'CRC';
  originalPrice?: number;
  exchangeRate?: number;
  publicarAmbasMonedas?: boolean;
  rentPriceUsd?: number;
  rentPriceCrc?: number;
  rentUsd?: number;
  rentCrc?: number;
  parking?: number | string;
  propertyTypeStyle?: 'CONDOMINIO' | 'FUERA_DE_CONDOMINIO' | 'TORRE' | 'LOTE_PURO' | 'LOTE_CON_ESTRUCTURAS' | string;
  cuotaCondominalUsd?: number;
  cuotaCondominalCrc?: number;
  hasStructureOnLot?: boolean;
  ownerName?: string;
  ownerContact?: string;
  badgeAccent?: string;
  specialBadge?: string;
  description: string;
  descriptionEn?: string;
  bedrooms: number | string;
  bathrooms: number | string;
  constructionM2: number;
  lotM2?: number;
  specsLabel3: string;
  specsValue3: string;
  imageUrl: string;
  galleryImages?: string[];
  features?: string[];
  featuresEn?: string[];
  techCertified: boolean;
  featured: boolean;
  bancoFinanciamiento?:
    | 'TODOS'
    | 'BAC'
    | 'BNCR'
    | 'BCR'
    | 'COOCIQUE'
    | 'PROMERICA'
    | 'DAVIVIENDA'
    | 'DAVIBANK'
    | 'DAVIBANCK'
    | 'BANCO_GENERAL'
    | 'POPULAR'
    | 'MUCAP'
    | 'MUTUAL_ALAJUELA'
    | 'COPENAE'
    | 'SOLO_CONTADO'
    | string;
  bancoFinanciamientoNombre?: string;
  modalidadComercial?: PropertyCommercialModality;
  aceptaFinanciamiento?: boolean;
  condicionesFinanciamiento?: PropertyFinancingConditions;
  condicionesFondosPropios?: {
    traspasoPagadoPor?: 'COMPRADOR_100' | 'MITAD_50_50';
    notasPagoContado?: string;
  };
  propietario?: PropertyOwner;
  esquemaComercial?: CommercialListingScheme;
  corredoresCompartidos?: SharedBrokerPartner[];
  // Control de Visibilidad Pública vs Inventario Privado de Terceros (Solo CRM)
  publicarEnWebPublica?: boolean;
  visibilidadCatalogo?: 'PUBLICO' | 'PRIVADO_CRM';
  enlaceFuenteOriginal?: string;
  fuenteImportacion?: 'ENCUENTRA24' | 'FACEBOOK' | 'WEB_CORREDOR' | 'MANUAL' | string;
  restriccionPublicacionNotas?: string;
  historialEnvios?: PropertyDispatchLog[];
  createdAt?: string;
  isSharedMls?: boolean;
  // Multi-Tenant Isolation
  agency_id?: string;
  user_id?: string;
  exclusiveBroker?: string;
  // Asesor Asignado a la Propiedad (Casa, Lote, Alquiler, etc.)
  asesorId?: string;
  asesorNombre?: string;
  asesorTelefono?: string;
  asesorEmail?: string;
  createdByAdvisorId?: string;
  createdByEmail?: string;
  mostrarEnNovedades?: boolean;
  novedadesPublicadoAt?: string;
  novedadesPublicadoPor?: string;
  asesorRol?: string;
  asesorFotoUrl?: string;
  advisorId?: string;
  advisorName?: string;
  advisorPhone?: string;
  advisorRole?: string;
  advisorPhoto?: string;
  lat?: number;
  lng?: number;
  mapCoordinates?: { lat: number; lng: number; zoom?: number; address?: string };
  videoUrl?: string;
  videoType?: 'youtube' | 'local_upload' | 'file';
  videoTitle?: string;
  videos?: PropertyVideoItem[];
  locationPin?: {
    lat: number;
    lng: number;
    address?: string;
    googleMapsUrl?: string;
    wazeUrl?: string;
    zoom?: number;
    accuracy?: number;
    capturedAt?: string;
  };
  omniMlsContractUrl?: string;
  omniMlsExclusivityContract?: { fileName: string; fileUrl: string; signedAt: string; status: 'VIGENTE' | 'POR_VENCER' };
  technicalChecklist?: {
    folioRealInscrito: boolean;
    cartaAguaAya: boolean;
    cartaElectrica: boolean;
    usoSueloMunicipal: boolean;
    avaluoReciente: boolean;
    hipotecaEstado: 'SIN_GRAVAMEN' | 'SE_CANCELA_EN_FIRMA_DESEMBOLSO' | 'GRAVAMEN_EN_TRAMITE';
    detallesHipoteca?: string;
  };
  legalDocuments?: LegalDocument[];
  // Captaciones Inactivas & Trazabilidad de Clientes y Conversaciones Vinculadas
  inactivatedAt?: string;
  inactiveReason?: string;
  restoredAt?: string;
  clientesVinculados?: Array<{
    id: string;
    nombre: string;
    telefono?: string;
    email?: string;
    fecha?: string;
    notas?: string;
    tipo?: string;
  }>;
  conversacionesResumen?: Array<{
    id: string;
    clienteNombre: string;
    telefono?: string;
    fecha: string;
    ultimoMensaje: string;
  }>;
}

export interface SolicitudVenta {
  id?: string;
  nombre: string;
  telefono: string;
  email: string;
  tipoPropiedad: PropertyCategory | string;
  modalidad: 'VENTA' | 'ALQUILER' | 'ASESORIA';
  ubicacion: string;
  precioEstimado?: number;
  moneda?: 'USD' | 'CRC';
  areaM2?: number;
  construccionM2?: number;
  requiereAvaluo: boolean;
  estadoLegal?: string;
  detalles?: string;
  status: 'NUEVA' | 'CONTACTADO' | 'EN_VALORACION' | 'CAPTADA';
  createdAt: string;
}

export interface PropertyFinancingConditions {
  primaPorDefectoPct?: number;
  opcionesPrimaPublica?: number[];
  primaSugeridaPersonalizadaPct?: number | null;
  permitirCalculoMontoSuperior?: boolean;
}

export interface BankRate {
  name: string;
  rate: number;
  rateUsd?: number;
  rateCrc?: number;
  code: string;
  minFinancingPct?: number;
  maxFinancingPct?: number;
  defaultFinancingPct?: number;
  defaultPrimaPct?: number;
  financingRangeLabel?: string;
  financingRangeLabelEn?: string;
  maxTermYears?: number;
}

export interface LegalDocument {
  id: string;
  name: string;
  code: string;
  description: string;
  status: 'VERIFICADO' | 'EN_REVISION' | 'PENDIENTE';
  authority: string;
  date: string;
  pdfUrl?: string;
  fileUrl?: string;
  driveUrl?: string;
  sizeKb?: number;
  mimeType?: string;
  tipoDocumento?:
    | 'PLANO_CATASTRADO'
    | 'ESTUDIO_REGISTRO'
    | 'DISPONIBILIDAD_AGUA'
    | 'USO_SUELO'
    | 'CONTRATO_CORRETAJE'
    | 'OPCION_COMPRAVENTA'
    | 'CEDULA_IDENTIDAD'
    | 'ESTUDIO_GRAVAMENES'
    | 'CERTIFICACION_INGRESOS'
    | 'OTRO';
  uploadedAt?: string;
  uploadedBy?: string;
  notes?: string;
}

export interface BuyerLead {
  id: string;
  name: string;
  role: string;
  budgetUsd: number;
  downPaymentUsd: number;
  bank: string;
  status: string;
  officerName: string;
  docs: string[];
}

export type ClientCategory =
  | 'CLIENTE_COMPRADOR'
  | 'PROPIETARIO_VENDIENDO'
  | 'CLIENTE_BUSCANDO_ALQUILER'
  | 'PROPIETARIO_ALQUILER'
  | 'ASESOR_INMOBILIARIO'
  | 'FAMILIAR_O_AMIGO';

export type ContactMainRole =
  | 'COMPRADOR'
  | 'INQUILINO'
  | 'PROPIETARIO'
  | 'PROPIETARIO_ALQUILER'
  | 'CAPTACION_SIN_PROPIEDAD'
  | 'ASESOR_COMISION'
  | 'FAMILIA_AMIGO';

export interface LeadConversationMessage {
  id: string;
  canal: 'WHATSAPP' | 'MESSENGER_MARKETPLACE' | 'DIRECTO' | 'WEB' | 'LLAMADA';
  direccion: 'ENTRANTE' | 'SALIENTE';
  remitente: string;
  contenido: string;
  timestamp: string;
  propiedadRef?: string;
  leido?: boolean;
}

export type CalendarEventType =
  | 'REUNION_PRESENCIAL'
  | 'VISITA_PROPIEDAD'
  | 'GOOGLE_MEET'
  | 'LLAMADA_SEGUIMIENTO'
  | 'SEGUIMIENTO_PROSPECTO_WHATSAPP'
  | 'GOOGLE_CALENDAR';

export type CalendarEventStatus = 'PENDIENTE' | 'CONFIRMADA' | 'COMPLETADA' | 'CANCELADA' | 'ENVIADO' | 'COMPLETADO_POR_CONTACTO_PREVIO';

export interface CrmCalendarEvent {
  id: string;
  clientId?: string;
  clientNombre: string;
  clientTelefono: string;
  clientEmail?: string;
  tipoEvento: CalendarEventType;
  tipo?: string;
  titulo: string;
  descripcion?: string;
  fecha: string; // YYYY-MM-DD
  horaInicio: string; // HH:mm
  horaFin: string; // HH:mm
  estado: CalendarEventStatus;
  lugar?: string;
  propertyId?: string;
  propertyRef?: string;
  propertyTitle?: string;
  googleMeetUrl?: string;
  googleCalendarUrl?: string;
  creadoEl: string;
  recordatorioEnviado?: boolean;
  recordatorio2hEnviado?: boolean;
  recordatorio2hFechaEnvio?: string;
  seguimientoEnviado?: boolean;
  seguimientoFechaEnvio?: string | null;
  motivoSeguimiento?: string;
  mensajeSeguimientoPersonalizado?: string;
  source?: 'CRM' | 'GOOGLE_CALENDAR';
  googleEventId?: string;
}

export interface WhatsAppDailyRoutineConfig {
  enabled: boolean;
  targetPhone: string; // Número asignado en Identidad y Marca (settings.generalWhatsapp)
  scheduleTimes: string[]; // Por defecto: ['07:00', '21:00']
  includeConflictsAlert: boolean;
  includeMeetLinks: boolean;
  includePropertyDetails: boolean;
  lastSentDates?: Record<string, string>; // Ej: { '07:00': '2026-09-18', '21:00': '2026-09-17' }
  customNotes?: string;
}

export interface GoogleCalendarSyncConfig {
  enabled: boolean;
  syncMode: 'ICAL_FEED' | 'DIRECT' | 'MANUAL';
  icalUrl?: string;
  calendarName?: string;
  lastSyncTimestamp?: string;
  autoCheckConflicts: boolean;
  syncedEventCount: number;
}

export interface MetaIntegrationConfig {
  webhookVerifyToken: string;
  webhookEndpointUrl: string;
  whatsappPhoneNumberId?: string;
  whatsappBusinessAccountId?: string;
  whatsappAccessToken?: string;
  facebookPageId?: string;
  facebookPageAccessToken?: string;
  facebookAppId?: string;
  marketplaceAutoLead: boolean;
  notificacionesSonoras: boolean;
  notificacionesPush: boolean;
}

export type ClientDivisionType =
  | 'CLIENTE_VENDEDOR'
  | 'COMPRADOR_SIN_PROPIEDAD'
  | 'COMPRADOR_CON_PROPIEDAD_ENVIADA'
  | 'CLIENTE_BUSCANDO_ALQUILER'
  | 'PROPIETARIO_EN_ALQUILER'
  | 'CORREDOR_COMPARTE_PROPIEDAD'
  | 'CORREDOR_BUSCA_PROPIEDAD';

export type BuyerSearchStatus = 'SIN_PROPIEDAD' | 'PROPIEDAD_ENCONTRADA';

export type PropertyFilterType =
  | 'TODAS'
  | 'LOTE'
  | 'CASA'
  | 'APARTAMENTO'
  | 'BODEGA'
  | 'COMERCIAL'
  | 'ASESOR_COLABORADOR';

export interface ClientBankDocument {
  id: string;
  tipo: 'CEDULA' | 'CPA' | 'ORDEN_PATRONAL' | 'CONSTANCIA_SALARIAL' | 'OTRO';
  nombreArchivo: string;
  fechaSubida: string;
  tamanoKb?: number;
  dataUrl?: string;
  fileUrl?: string;
  estado: 'CARGADO' | 'VERIFICADO' | 'PENDIENTE';
}

export interface ClientWhatsAppLog {
  id?: string;
  propertyId?: string;
  propertyRef?: string;
  propertyTitle?: string;
  timestamp: string;
  asesor?: string;
  tipoEnvio?: 'FICHA_PROPIEDAD' | 'REQUERIMIENTO_TECNICO' | 'EXPEDIENTE_BANCARIO';
  destinatarioNombre?: string;
  destinatarioTelefono?: string;
  resumen?: string;
}

export type SalesFunnelStage =
  | 'LEAD'
  | 'CONTACTADO'
  | 'CALIFICADO'
  | 'VISITA_COORDINADA'
  | 'NEGOCIACION'
  | 'CIERRE'
  | 'GANADA'
  | 'RECONTACTAR_POSTERIOR'
  | 'PERDIDA';
export type CaptationFunnelStage = 'PROSPECTO' | 'EVALUACION' | 'VALORACION' | 'CONTRATO' | 'PUBLICADA' | 'RECHAZADA';
export type ColegajeFunnelStage =
  | 'CONTACTO_ALIANZA'
  | 'PROPIEDADES_PROPUESTAS'
  | 'VISITA_CONJUNTA'
  | 'OFERTA_EN_CURSO'
  | 'CIERRE_Y_COMISION'
  | 'GANADA'
  | 'PERDIDA';

export type ColegajeBrokerDirection = 'CORREDOR_NOS_SOLICITA' | 'CORREDOR_LE_SOLICITAMOS';

export interface ClientNote {
  id: string;
  fecha: string; // ISO 8601
  autor: string; // Nombre del asesor inmobiliario
  contenido: string; // Texto enriquecido o multilínea
  categoria: 'LLAMADA' | 'WHATSAPP' | 'VISITA' | 'ACUERDO' | 'DOCUMENTACION' | 'URGENTE' | 'GENERAL';
  fijada?: boolean; // Nota destacada al inicio
  propiedadRef?: string; // Si la nota hace referencia a un inmueble específico
}

export interface ClientActivity {
  id: string;
  titulo: string;
  descripcion?: string;
  tipo:
    | 'LLAMADA'
    | 'ENVIAR_OPCIONES'
    | 'COORDINAR_VISITA'
    | 'SOLICITAR_DOCUMENTOS'
    | 'SEGUIMIENTO_BANCARIO'
    | 'REVISION_CONTRATO'
    | 'COLEGAJE_SEGUIMIENTO'
    | 'OTRA';
  prioridad: 'ALTA' | 'MEDIA' | 'BAJA';
  estado: 'PENDIENTE' | 'COMPLETADA' | 'CANCELADA';
  fechaLimite?: string; // YYYY-MM-DD
  horaLimite?: string; // HH:mm
  fechaCompletada?: string;
  creadaEl: string;
  creadaPor?: string;
  avisoPrevio?: 'MISMO_DIA' | '1_DIA_ANTES' | 'AMBOS';
  googleCalendarUrl?: string;
  calendarEventId?: string;
}

export interface ClientNextStepRecommendation {
  id: string;
  titulo: string;
  motivoContextual: string;
  tipoActividad: ClientActivity['tipo'];
  prioridadSugerida: ClientActivity['prioridad'];
  diasSugeridosPlazo: number;
}

export interface SequencedBrokerLink {
  id: string;
  nombre: string;
  empresa?: string;
  telefono?: string;
  rolEnNegocio: 'CAPTADOR_INMUEBLE' | 'INTERMEDIARIO_SECUNDARIO' | 'ASESOR_COMPRADOR' | 'CO_CORREDOR';
  porcentajeComision?: number;
}

export interface ClientPropertyShareRecord {
  propertyId: string;
  propertyRef: string;
  propertyTitle: string;
  propertyImage?: string;
  propertyPrice: number;
  propertyOperation: 'VENTA' | 'ALQUILER';
  tipoRelacion:
    | 'PROPIETARIO_INVENTARIO'
    | 'ENVIADA_POR_WHATSAPP'
    | 'ENLACE_FICHA_COMPARTIDO'
    | 'VISITADA'
    | 'PROPIEDAD_ADECUADA'
    | 'EN_OFERTA'
    | 'CIERRE_GANADO'
    | 'COLEGAJE_COMISION_COMPARTIDA'
    | 'COLEGA_NOS_COMPARTIO'
    | 'NEGOCIO_EN_SECUENCIA'
    | 'DESCARTADA';
  compartidaEl: string;
  asesor: string;
  porcentajeComisionPactado?: number;
  comisionMontoUsd?: number;
  comisionMontoCrc?: number;
  comisionColegaMontoUsd?: number;
  comisionColegaMontoCrc?: number;
  comisionAgenciaMontoUsd?: number;
  comisionAgenciaMontoCrc?: number;
  notasEnvio?: string;
  motivoRechazo?: string;
  esPropiedadPrincipal?: boolean;
  clienteEnSecuenciaId?: string;
  clienteEnSecuenciaNombre?: string;
  asesoresEnSecuencia?: SequencedBrokerLink[];
  estadoNegocio?: 'ACTIVA' | 'VISITA_PROGRAMADA' | 'EN_NEGOCIACION' | 'RECHAZADA_POR_CLIENTE' | 'CERRADA_GANADA';
  linkedDealId?: string;
}

/**
 * Operación o Negocio individual (Deal) asociado a un cliente.
 * Diseñado con paridad y compatibilidad total para HubSpot CRM y su app móvil.
 */
export interface ClientOperationDeal {
  id: string; // ej. "deal-1731800000-abc"
  clientId: string; // ID del cliente en BrokerFlow
  clientNombre: string;
  clientTelefono?: string;
  // Identificadores de sincronización con HubSpot CRM
  hubspotDealId?: string; // ID devuelto por la API de HubSpot
  hubspotPipelineId?: string;
  hubspotStageId?: string;
  hubspotLastSyncAt?: string;
  // Inmueble enlazado a la operación
  propertyId?: string;
  propertyRef: string; // ej. "BBR-497"
  propertyTitle: string;
  propertyImage?: string;
  propertyLocation?: string;
  operationType: 'VENTA' | 'ALQUILER' | 'CAPTACION_VENTA' | 'CAPTACION_ALQUILER';
  formaPago?: 'CONTADO' | 'FINANCIAMIENTO_BANCARIO' | 'ALQUILER';
  etapaEmbudo: SalesFunnelStage | CaptationFunnelStage | ColegajeFunnelStage | string;
  estado: 'ABIERTO' | 'GANADO' | 'PERDIDO' | 'EN_PAUSA';
  motivoPerdida?: string;
  // Importes financieros
  montoOperacionUsd: number;
  montoOperacionCrc?: number;
  comisionEsperadaUsd?: number;
  comisionEsperadaCrc?: number;
  comisionPorcentaje?: number;
  // Corretaje compartido y colegaje
  esColegajeCompartido?: boolean;
  corredorColegaNombre?: string;
  corredorColegaEmpresa?: string;
  // Asignación y fechas
  asesorResponsable: string;
  fechaCreacion: string;
  fechaUltimaActualizacion: string;
  fechaCierreEstimada?: string;
  notasSeguimiento?: string;
  version?: number;
  updatedAt?: string;
  hubspotSyncStatus?: 'PENDIENTE' | 'SINCRONIZADO' | 'ERROR';
  hubspotSyncError?: string;
}

export interface ClientAlertCriteria {
  propertyTypes: string[]; // e.g. ['Casa', 'Apartamento', 'Lote', 'Villa', 'Bodega', 'Edificio comercial']
  zones: string[]; // e.g. ['Santa Ana', 'Escazú', 'Rohrmoser']
  cantons?: string[]; // Cantones específicos e.g. ['Santa Ana', 'Escazú', 'Curridabat']
  minPrice?: number;
  maxPrice?: number;
  priceTolerancePct?: number; // Tolerancia de precio: 5% o 10%
  areaTolerancePct?: number; // Tolerancia de área: 20%
  targetConstructionAreaM2?: number; // Área de casa buscada
  currency: 'USD' | 'CRC';
  operation: 'VENTA' | 'ALQUILER' | 'AMBAS';
  minBedrooms?: number;
  minBathrooms?: number;
  minLandAreaM2?: number;
  minConstructionAreaM2?: number;
  keywords?: string; // e.g. 'piscina, condominio, vista'
}

export interface ClientAlertConfig {
  enabled: boolean;
  channels: {
    email: boolean;
    whatsapp: boolean;
    inApp: boolean;
  };
  emailRecipient?: string;
  whatsappRecipient?: string;
  frequency: 'IMMEDIATE' | 'DAILY_DIGEST';
  minMatchScore: number; // e.g. 60 or 70 (0 - 100)
  criteria: ClientAlertCriteria;
  createdAt: string;
  updatedAt: string;
  lastAlertSentAt?: string;
  totalAlertsSent: number;
}

export interface ClientAlertHistoryLog {
  id: string;
  clientId: string;
  clientNombre: string;
  clientEmail?: string;
  clientTelefono?: string;
  propertyId: string;
  propertyRef: string;
  propertyTitle: string;
  propertyPrice: number;
  propertyLocation: string;
  propertyImage?: string;
  propertyOperation?: 'VENTA' | 'ALQUILER';
  channel: 'EMAIL' | 'WHATSAPP' | 'IN_APP';
  status: 'ENVIADO' | 'PENDIENTE' | 'SIMULADO';
  matchScore: number;
  matchReasons: string[];
  recipient: string;
  timestamp: string;
  emailSubject?: string;
  emailPreview?: string;
  whatsappMessage?: string;
}

export interface RuleEvaluationResult {
  passed: boolean;
  score: number;
  maxScore: number;
  label: string;
  detail: string;
  percentageDiff?: number;
}

export interface PropertyMatchEvaluation {
  isMatch: boolean;
  score: number;
  reasons: string[];
  rules?: {
    budget: RuleEvaluationResult;
    bedroomsBathrooms: RuleEvaluationResult;
    constructionArea: RuleEvaluationResult;
    zoneCanton: RuleEvaluationResult;
    operation: RuleEvaluationResult;
  };
}

export interface AutomatedAlertDispatchResult {
  propertyId: string;
  propertyTitle: string;
  matchedClientsCount: number;
  dispatchedAlerts: ClientAlertHistoryLog[];
  matchedClients: {
    client: ClientRecord;
    score: number;
    reasons: string[];
    logs: ClientAlertHistoryLog[];
  }[];
}

export interface ClientRecord {
  id: string;
  nombre: string;
  nombreCompleto?: string;
  nombreManual?: boolean;
  edicionManual?: boolean;
  edicionManualAt?: string;
  cedula?: string;
  telefono: string;
  email?: string;
  categoria: ClientCategory;
  rolContacto?: ContactMainRole;
  comisionCompartidaPct?: number;
  detallesComision?: string;
  canalOrigen?: 'DIRECTO' | 'WHATSAPP' | 'MESSENGER_MARKETPLACE' | 'PORTAL_WEB' | 'REFERIDO';
  historialConversaciones?: LeadConversationMessage[];
  divisionCrm?: ClientDivisionType;
  tipoPropiedad: 'Lote' | 'Casa' | 'Apartamento' | 'Bodega' | 'Edificio comercial' | 'General';
  esAsesorExterno?: boolean;
  clasificacionManual?: boolean;
  empresaAsesor?: string;
  // Subclasificación específica para Cliente Comprador
  subclasificacionComprador?: BuyerSearchStatus;
  // Requerimientos técnicos y filtros
  zonaDeseada?: string;
  cantonDeseado?: string;
  habitacionesReq?: number;
  banosReq?: number;
  areaConstruccionReq?: number;
  usoSueloReq?: string;
  areaTerrenoMinM2?: number;
  // Propiedad publicada enlazada
  propertyId?: string;
  propertyRef?: string;
  propertyTitle?: string;
  propertyPrice?: number;
  propertyImage?: string;
  propertyLocation?: string;
  propertyOperation?: 'VENTA' | 'ALQUILER';
  // Datos comerciales
  presupuesto?: number;
  moneda?: 'USD' | 'CRC';
  estadoSeguimiento: 'ACTIVO' | 'EN_NEGOCIACION' | 'VISITA_PROGRAMADA' | 'EN_ANALISIS' | 'CERRADO';
  notas?: string;
  asesorResponsable: string;
  asesorId?: string;
  asesorEmail?: string;
  fechaRegistro: string;
  historialEnviosPropiedades?: ClientWhatsAppLog[];
  whatsappDispatches?: PropertyDispatchLog[];
  totalEnviosWhatsapp?: number;
  ultimoContacto?: string;
  ultimoInmuebleEnviado?: string;
  documentosBancarios?: ClientBankDocument[];
  salesFunnelStage?: SalesFunnelStage;
  captationFunnelStage?: CaptationFunnelStage;
  colegajeFunnelStage?: ColegajeFunnelStage;
  colegajeDirection?: ColegajeBrokerDirection;
  colegajeComisionPct?: number; // Porcentaje del corredor (ej. 50% de la comisión total)
  colegajeComisionTotalPct?: number; // Comisión total del negocio (ej. 5% venta, 100% 1 mes renta)
  motivoPerdida?: string;
  // Bitácora, Actividades & Matriz de Propiedades Compartidas
  notasHistorial?: ClientNote[];
  actividades?: ClientActivity[];
  propiedadesCompartidas?: ClientPropertyShareRecord[];
  // Configuración de alertas automáticas para nuevos ingresos al catálogo
  alertConfig?: ClientAlertConfig;
  alertLogs?: ClientAlertHistoryLog[];
  // Extracción Inteligente y Registro WhatsApp
  whatsappConversationsCount?: number;
  whatsappExtraction?: WhatsAppExtractedCustomerInfo;
  temperaturaCliente?: LeadTemperature;
  temperaturaVenta?: LeadTemperature | null;
  temperaturaCompra?: LeadTemperature | null;
  temperaturaAlquiler?: LeadTemperature | null;
  prioridadNivel?: LeadPriorityLevel;
  prioridadScore?: number;
  prioridadRecomendacion?: string;
  precioVentaPrevisto?: number;
  presupuestoAlquiler?: number;
  detallesPropiedadExtraccion?: string;
  // Campos opcionales de calificación avanzada y embudo
  tiempoPrevisto?: string;
  formaPago?: string;
  nivelAlerta?: 'CALIENTE' | 'TIBIO' | 'FRIO' | 'DUDA TÉCNICA';
  temperatura?: {
    global: LeadTemperature;
    paraVenta?: LeadTemperature | null;
    paraCompra?: LeadTemperature | null;
    paraAlquiler?: LeadTemperature | null;
    justificacion?: string;
  };
  proximoSeguimiento?: {
    fecha: string;
    hora?: string;
    motivo?: string;
    propiedad?: string;
  };
  ultimoMovimientoEmbudo?: FunnelMovementInfo;
  // Sincronización y Operaciones (HubSpot CRM & App Móvil)
  hubspotContactId?: string;
  hubspotLastSyncAt?: string;
  hubspotSyncStatus?: 'PENDIENTE' | 'SINCRONIZADO' | 'ERROR';
  hubspotSyncError?: string;
  operaciones?: ClientOperationDeal[];
  version?: number;
  updatedAt?: string;
}

export interface FunnelMovementInfo {
  etapaAnterior?: string;
  etapaNueva?: string;
  motivo: string;
  fecha: string;
  dia?: string;
  hora?: string;
  origen: 'WHATSAPP' | 'MANUAL' | 'CALENDARIO';
  mensajeContexto?: string;
}

export type PageAreaId =
  | 'catalogo'
  | 'calculadora'
  | 'vender_inmueble'
  | 'hero_principal'
  | 'mesa_tecnica'
  | 'whatsapp_contacto'
  | 'crm_ingreso'
  | 'detalle_propiedad';

export interface PropertyViewMetric {
  propertyId: string;
  propertyRef: string;
  propertyTitle: string;
  propertyCategory?: string;
  priceUsd: number;
  imageUrl?: string;
  viewsCount: number;
  detailOpensCount: number;
  whatsappClicksCount: number;
  lastViewedAt: string;
}

export interface ClickAreaMetric {
  areaId: PageAreaId | string;
  areaLabel: string;
  clicksCount: number;
  percentage: number;
  description?: string;
}

export interface TimeSpentMetric {
  areaId: PageAreaId | string;
  areaLabel: string;
  totalSeconds: number;
  averageSecondsPerSession: number;
  percentage: number;
}

export interface AnalyticsEventLog {
  id: string;
  timestamp: string;
  area: PageAreaId | string;
  action: string;
  label?: string;
  propertyId?: string;
  propertyRef?: string;
  sessionDurationSeconds?: number;
}

export interface AnalyticsSummary {
  // Consolidado Global
  totalVisitors: number;
  totalSessions: number;
  totalPublicationViews: number;
  totalClicks: number;
  averageSessionSeconds: number;

  // Segmentación Independiente: Modo Público (Compradores & Exploradores)
  publicVisitors: number;
  publicSessions: number;
  publicAvgSeconds: number;
  publicClicks: number;

  // Segmentación Independiente: Módulo de Captaciones (Propietarios & Vendedores)
  captationsVisitors: number;
  captationsSessions: number;
  captationsAvgSeconds: number;
  captationsClicks: number;
  captationsInquiries: number;

  topProperties: PropertyViewMetric[];
  clicksByArea: ClickAreaMetric[];
  timeByArea: TimeSpentMetric[];
  recentEvents: AnalyticsEventLog[];
  lastUpdated: string;
}

export interface AgentSocialItem {
  id: string;
  network: 'instagram' | 'facebook' | 'linkedin' | 'tiktok' | 'youtube' | 'twitter' | 'web';
  url: string;
  label?: string;
  visible: boolean;
}

export interface AgentSocialLinks {
  website?: string;
  websiteVisible?: boolean;
  facebook?: string;
  facebookVisible?: boolean;
  instagram?: string;
  instagramVisible?: boolean;
  youtube?: string;
  youtubeVisible?: boolean;
  tiktok?: string;
  tiktokVisible?: boolean;
  linkedin?: string;
  linkedinVisible?: boolean;
  twitter?: string;
  twitterVisible?: boolean;
  customList?: AgentSocialItem[];
}

export interface AgentProfile {
  id: string;
  name: string;
  role: string;
  roleEn?: string;
  description: string;
  descriptionEn?: string;
  phoneWhatsapp: string;
  phone?: string;
  email?: string;
  photoUrl: string;
  avatarUrl?: string;
  techBadge?: string;
  isPrimary?: boolean;
  isMaster?: boolean; // Asesor / Usuario Maestro de la Agencia (Obligatorio, titular de cartera y no eliminable)
  active: boolean;
  displayOrder?: number;
  showInPublicWeb?: boolean; // Controla si este asesor se muestra en el portal público para clientes potenciales
  // Nuevos campos para Tarjeta Digital vCard personalizada:
  slug?: string;
  coverUrl?: string;
  socialLinks?: AgentSocialLinks;
  officeAddress?: string;
  scheduleHours?: string;
  specialties?: string[];
  department?: string;
}

export interface DnsRecordConfig {
  type: 'A' | 'CNAME' | 'TXT';
  host: string;
  value: string;
  ttl: string;
  status: 'configured' | 'pending';
}

export interface AgencyServiceItem {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  descriptionEn?: string;
  enabled: boolean;
}

export interface AgencyPartner {
  id: string;
  name: string;
  logoUrl: string;
  description: string;
  descriptionEn?: string;
  websiteUrl?: string;
  category?: string;
  categoryEn?: string;
  active: boolean;
  displayOrder?: number;
}

export type CrmUserRole = 'TITULAR' | 'ASESOR';

export interface CrmAdvisorAccount {
  id: string;
  email: string;
  name: string;
  crmRole: CrmUserRole;
  agentId?: string;
  phoneWhatsapp?: string;
  photoUrl?: string;
  active: boolean;
  password?: string;
  showInPublicWeb?: boolean;
  isOwnerAccount?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AgencySettings {
  advisorAccounts?: CrmAdvisorAccount[];
  agencyName: string;
  shortName: string;
  subtitle: string;
  logoUrl: string;
  logoFooterUrl?: string;
  mainSloganEs: string;
  mainSloganEn: string;
  taglineEs: string;
  taglineEn: string;
  generalWhatsapp: string;
  contactEmail?: string;
  agents: AgentProfile[];

  // Servicios Anexos / Cotizaciones (configurables desde CRM)
  customServices?: AgencyServiceItem[];

  // Partners & Aliados Estratégicos del Portal Web Público
  partners?: AgencyPartner[];

  // Redes Sociales Oficiales del Portal Web Inmobiliario (Públicas, independientes de las tarjetas de asesores)
  socialLinks?: AgentSocialLinks;

  // Footer customization
  footerDescriptionEs?: string;
  footerDescriptionEn?: string;
  footerCoverageEs?: string;
  footerCoverageEn?: string;
  footerDisclaimerEs?: string;
  footerDisclaimerEn?: string;
  footerCopyright?: string;

  // Custom Domain Connection
  customDomain?: string; // e.g., 'www.suinmobiliaria.com'
  domainStatus?: 'connected' | 'pending_dns' | 'propagating' | 'disconnected';
  forceHttps?: boolean;
  domainConnectedAt?: string;
  domainDnsRecords?: DnsRecordConfig[];

  // Subdominios Multi-Tenant y Protección DNS
  subdomainSlug?: string; // e.g., 'terravia' o 'agencia-elite'
  parentDomain?: string; // e.g., 'tudominio.com'
  isSubdomainLocked?: boolean; // Bloqueo de seguridad para proteger certificados SSL y SEO
  pendingDomainChangeRequest?: {
    requestedSlug: string;
    requestedDomain: string;
    requestedAt: string;
    status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
    reason: string;
    requestedBy?: string;
  };

  // Configuración de Tema Visual Global (sincronizado entre CRM y portal público en dominios propios)
  themeId?: 'corporate-blue' | 'warm-sand' | 'emerald-forest' | 'editorial-slate' | 'obsidian-navy';

  // Plan de Suscripción SaaS (BigBroker)
  subscriptionPlan?: 'senior' | 'master' | 'pro' | 'promaster';
  maxAllowedUsers?: number; // Senior=1, Master=3, Pro=6, ProMaster=10
  subscriptionStatus?: 'active' | 'trial' | 'suspended';

  // Seguridad y Control de Acceso al CRM
  emergencyPin?: string;
  authorizedEmails?: string[];
  advisorPassword?: string;

  // Configuración de Tipo de Cambio (BAC San José diario o ajuste opcional de agencia)
  exchangeRateMode?: 'auto' | 'manual';
  manualExchangeRate?: number;
  exchangeRateMargin?: number;

  lastUpdated?: string;
}

export type SubscriptionTier = 'senior' | 'master' | 'pro' | 'promaster';

export interface SubscriptionPlanConfig {
  id: SubscriptionTier;
  name: string;
  maxUsers: number;
  description: string;
  badge: string;
  priceMonthlyUsd: number;
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionTier, SubscriptionPlanConfig> = {
  senior: {
    id: 'senior',
    name: 'Nivel Senior',
    maxUsers: 1,
    description: '1 Usuario / Asesor Inmobiliario Independiente',
    badge: 'Senior (1 Usuario)',
    priceMonthlyUsd: 29,
  },
  master: {
    id: 'master',
    name: 'Nivel Master',
    maxUsers: 3,
    description: 'Hasta 3 Usuarios / Equipo Pequeño de Corretaje',
    badge: 'Master (3 Usuarios)',
    priceMonthlyUsd: 49,
  },
  pro: {
    id: 'pro',
    name: 'Nivel Pro',
    maxUsers: 6,
    description: 'Hasta 6 Usuarios / Agencia en Expansión',
    badge: 'Pro (6 Usuarios)',
    priceMonthlyUsd: 89,
  },
  promaster: {
    id: 'promaster',
    name: 'Nivel ProMaster',
    maxUsers: 10,
    description: 'Hasta 10 Usuarios / Inmobiliaria Consolidada',
    badge: 'ProMaster (10 Usuarios)',
    priceMonthlyUsd: 149,
  },
};

export interface DomainChangeRequest {
  id: string;
  agencyId: string;
  currentDomain: string;
  currentSlug: string;
  requestedSlug: string;
  requestedDomain: string;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reason: string;
  requestedAt: string;
  resolvedAt?: string;
  adminNotes?: string;
}

export interface CmaDocumentItem {
  id: string;
  name: string;
  type: 'plano' | 'agua' | 'luz' | 'uso_suelo' | 'estudio_registro' | 'otro';
  status: 'VIGENTE' | 'EN_TRAMITE' | 'PENDIENTE' | 'NO_APLICA';
  issuer?: string;
  documentNumber?: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  notes?: string;
  updatedAt?: string;
}

export interface CmaLocationData {
  lat: number;
  lng: number;
  zoom?: number;
  address?: string;
  googleMapsUrl?: string;
  wazeUrl?: string;
  searchRadiusKm?: number; // 5, 10, 20, 30 or 0 (toda la provincia)
  searchScopeType?: 'radius' | 'provincia';
  searchScopeProvincia?: string;
}

export interface CmaComparableProperty {
  id: string;
  source: 'Encuentra24' | 'Facebook Marketplace' | 'MLS Costa Rica' | 'Catálogo Interno' | 'Otro';
  title: string;
  url?: string;
  location: string;
  canton?: string;
  distrito?: string;
  priceUsd: number;
  lotM2?: number;
  constructionM2?: number;
  pricePerM2LotUsd?: number;
  pricePerM2ConstUsd?: number;
  distanceKm?: number;
  imageUrl?: string;
  notes?: string;
  isWithin10Pct?: boolean;
  zoneMatch?: 'MISMA_ZONA' | 'ZONA_ALEDANA';
  differencePct?: number;
  // Características ampliadas para comparación estricta de Lotes y Casas
  propertyType?: string;
  bedrooms?: number;
  bathrooms?: number;
  parkingSpaces?: number;
  topography?: string;
  zoning?: string;
  servicesAvailable?: string;
  negotiationFactor?: number; // default 0.95
  adjustedPriceUsd?: number;
  similarityPct?: number; // 80 - 95%
  isOptimalSimilarity?: boolean; // true if within 80% - 95%
  subPropertyType?: string;
}

export interface CmaAnalysis {
  id: string;
  propertyId?: string;
  propertyTitle: string;
  propertyType?: string;
  subPropertyType?: 'casa' | 'lote' | 'apartamento' | 'local_comercial' | 'bodega_industrial' | 'lote_playa' | 'lote_rural' | 'casa_lujo';
  isListedProperty?: boolean;
  originalListPriceUsd?: number;
  originalListPriceCrc?: number;
  listPriceDifferencePct?: number;
  location: string;
  provincia: string;
  canton: string;
  distrito: string;
  lotM2: number;
  constructionM2: number;
  bedrooms?: number;
  bathrooms?: number;
  parkingSpaces?: number;
  // Specialized physical attributes
  clearHeightM?: number;
  loadingDocks?: number;
  distanceToBeachM?: number;
  floorLevel?: number;
  hoaFeeUsd?: number;
  accessRoadType?: string;
  luxuryFinishes?: string;
  imageUrl?: string;
  galleryImages?: string[];
  cadastralPlanUrl?: string;
  propertyDescription?: string;
  // Ficha técnica registral y jurídica
  folioReal?: string;
  planoCatastroNumero?: string;
  clientName?: string;
  clientPhone?: string;
  clientEmail?: string;
  topography?: 'PLANA' | 'ONDULADA_LEVE' | 'QUEBRADA_TERRAZAS' | 'IRREGULAR';
  streetFrontageM?: number;
  depthM?: number;
  easementsNotes?: string;
  zoningType?: string;
  zoningCoveragePct?: number;
  // Documentación técnica (cartas de agua, luz, uso de suelo, planos, etc.)
  documents?: CmaDocumentItem[];
  // Expediente jurídico real adjunto a la propiedad (escaneos, PDFs, planos visados, certificaciones)
  legalDocuments?: LegalDocument[];
  // Georreferenciación Google Maps
  locationData?: CmaLocationData;
  // Promedios calculados
  avgPriceM2LotZoneUsd: number;
  avgPriceM2ConstZoneUsd: number;
  // Rangos de precios
  precioPisoLiquidacionUsd: number;
  precioSugeridoMercadoUsd: number;
  precioTechoNegociableUsd: number;
  // Valores en moneda local CRC
  exchangeRate: number;
  precioPisoLiquidacionCrc: number;
  precioSugeridoMercadoCrc: number;
  precioTechoNegociableCrc: number;
  // Comparables de Encuentra24, Facebook Marketplace, etc.
  comparables: CmaComparableProperty[];
  notasEstrategicas?: string;
  geminiRecommendation?: string;
  asesorResponsable: string;
  fechaEstudio: string;
}

export type InboundInquiryType =
  | 'QUIERO_VENDER'
  | 'QUIERO_COMPRAR'
  | 'QUIERO_RENTAR'
  | 'ASESORIA_INMOBILIARIA'
  | 'CONSULTA_PROPIEDAD'
  | 'AGENDAR_CITA';

export interface InboundInquiryData {
  id?: string;
  type: InboundInquiryType;
  clientNombre: string;
  clientTelefono: string;
  clientEmail?: string;

  // Property details (if applicable)
  propertyRef?: string;
  propertyTitle?: string;
  propertyLocation?: string;
  propertyPrice?: number;
  propertyCurrency?: string;
  assignedAdvisorName?: string;
  assignedAdvisorPhone?: string;
  assignedAdvisorEmail?: string;

  // Specific form fields
  tipoPropiedad?: string;
  modalidad?: string;
  ubicacion?: string;
  presupuesto?: number;
  moneda?: string;
  habitacionesReq?: number;
  areaM2?: number;
  construccionM2?: number;
  serviciosAnexos?: string[];
  estadoLegal?: string;
  formaPago?: 'CONTADO' | 'FINANCIAMIENTO_BANCARIO' | 'ALQUILER';
  creditoPreaprobado?: 'SI' | 'NO' | 'EN_TRAMITE';
  requiereAsesoriaCredito?: boolean;
  esAlquiler?: boolean;
  fechaEstimadaMudanza?: string;
  condicionAprobacion?: 'CONTADO_DIRECTO' | 'FINANCIAMIENTO_REVISION' | 'ALQUILER_REVISION';

  // Appointment specific fields
  fechaCita?: string;
  horaCita?: string;
  modalidadCita?: 'PRESENCIAL' | 'VIRTUAL_MEET';

  // General notes/message
  mensaje?: string;
  canalOrigen?: string;
  timestamp?: string;
}

export interface InboundNotificationRoutineResult {
  id: string;
  success: boolean;
  emailSent: boolean;
  recipientEmail: string;
  emailSubject: string;
  emailHtml: string;
  emailText: string;
  mailtoUrl: string;
  agencyWhatsappNumber: string;
  agencyWhatsappUrl: string;
  advisorWhatsappNumber?: string;
  advisorWhatsappUrl?: string;
  summaryTitle: string;
  detailsSummary: { label: string; value: string }[];
}

// Structured Outputs for Multichannel CRM Conversation Analysis (WhatsApp / Messenger)
export interface CrmConversationAnalysisResult {
  tipo_canal: 'WHATSAPP' | 'MESSENGER';
  contacto: {
    nombre: string | null;
    identificador: string;
    tipo_propiedad: 'CASA' | 'APARTAMENTO' | 'LOTE_TERRENO' | 'COMERCIAL' | 'INDETERMINADO';
    presupuesto_o_precio: string | null;
    ubicacion_interes: string | null;
  };
  enrutamiento_crm: {
    embudo_principal: 'VENTAS' | 'CAPTACION' | 'INFORMATIVO_GENERAL';
    etapa_embudo: string;
    cliente_desiste: boolean;
    motivo_desistimiento: string | null;
    temperatura: 'FRIO' | 'TIBIO' | 'CALIENTE' | 'INACTIVO';
  };
  registro_conversacion: {
    resumen_ejecutivo: string;
    historial_formateado: string;
  };
  accion_calendario: {
    crear_evento: boolean;
    titulo_evento: string | null;
    fecha_iso: string | null;
    hora_inicio: string | null;
    tipo_reunion: 'VISITA_INMUEBLE' | 'REUNION_CAPTACION' | 'LLAMADA' | null;
    descripcion: string | null;
  };
  tarea_pendiente: {
    crear_tarea: boolean;
    descripcion: string | null;
    fecha_limite: string | null;
    prioridad: 'ALTA' | 'MEDIA' | 'BAJA' | null;
  };
}

// ==============================================================================
// WHATSAPP CAPTURE & AI CUSTOMER INFORMATION EXTRACTION
// ==============================================================================

export type CustomerOperationIntent = 'COMPRA' | 'ALQUILER' | 'VENTA' | 'VENTA_Y_COMPRA' | 'CONSULTA_GENERAL';
export type LeadTemperature = 'CALIENTE' | 'TIBIO' | 'FRIO';
export type LeadPriorityLevel = 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAJA';

export interface WhatsAppExtractedDetails {
  habitaciones?: number;
  banos?: number;
  parqueos?: number;
  areaTerrenoM2?: number;
  areaConstruccionM2?: number;
  usoSuelo?: string;
  amenidades?: string[];
  urgencia?: string;
  formaPagoOFinanciamiento?: string;
  datosParaPublicacionOBusqueda?: string;
}

export interface WhatsAppExtractedCustomerInfo {
  // Datos del contacto si se detectaron
  nombre?: string;
  telefono?: string;

  // 1. Quiere comprar, alquilar o vender
  intencion: CustomerOperationIntent;
  intencionLabel: string;

  // 2. Presupuesto para alquiler o compra
  presupuestoCompra?: number | null;
  presupuestoAlquiler?: number | null;

  // 3. Tipo de propiedad a comprar / buscar
  tipoPropiedad: 'Casa' | 'Apartamento' | 'Lote' | 'Comercial' | 'Bodega' | 'Villa' | 'General';

  // 4. Precio previsto para venta de su propiedad (si es vendedor/propietario)
  precioVentaPrevisto?: number | null;

  // Moneda
  moneda: 'USD' | 'CRC';

  // 5. Ubicación de lote, casa o apartamento
  ubicacion: string;
  canton?: string;
  provincia?: string;
  distrito?: string;

  // 6. Demás detalles de la propiedad mencionados como datos importantes a considerar para buscar o a incluir en publicación
  detallesClave: WhatsAppExtractedDetails;

  // Resumen ejecutivo
  resumenEjecutivo: string;

  // Campos específicos de embudo de ventas y calificación avanzada
  nombreCompleto?: string;
  cedula?: string;
  email?: string;
  tiempoPrevisto?: string;
  perfilLaboral?: string;
  formaPago?: string;
  datosAlquiler?: string;
  visitaPlaca?: string;
  observacionDuda?: string;
  nivelAlerta?: 'CALIENTE' | 'TIBIO' | 'FRIO' | 'DUDA TÉCNICA';
  notificacionInternaFormateada?: string;
  alertaInternaDisparada?: boolean;
  handoffToAdvisor?: boolean;

  // Clasificación de Temperatura automática
  temperatura: {
    global: LeadTemperature;
    paraVenta?: LeadTemperature | null;
    paraCompra?: LeadTemperature | null;
    paraAlquiler?: LeadTemperature | null;
    justificacion: string;
  };

  // Recomendación automática de prioridad
  prioridad: {
    nivel: LeadPriorityLevel;
    score: number; // 0 a 100
    recomendacion: string; // ej. "Contactar antes de 15 minutos..."
    motivos: string[];
    accionSugerida: string;
  };
}

export interface WhatsAppConversationMessage {
  id: string;
  remitente: 'CLIENTE' | 'ASESOR';
  texto: string;
  timestamp: string;
  dia?: string;
  hora?: string;
  fechaHoraLegible?: string;
  canal?: 'WHATSAPP_DIRECTO' | 'WHATSAPP_WEB';
}

export interface WhatsAppCapturedConversation {
  id: string;
  clientId?: string;
  clientNombre: string;
  clientTelefono: string;
  clientEmail?: string;
  agencyWhatsappNumber: string; // Número guardado en Identidad y Marca
  agencyAdvisorName?: string;
  fechaCaptura: string;
  ultimaActualizacion: string;
  horaUltimoMensaje?: string;
  diaUltimoMensaje?: string;
  fechaHoraLegible?: string;
  origen: 'CLICK_DIRECTO_WEB' | 'FICHA_PROPIEDAD' | 'WEBHOOK_META' | 'IMPORTACION_CHAT' | 'SIMULACION_CHAT' | 'INGESTA_MANUAL' | 'WHATSAPP_NATIVO';
  propertyRef?: string;
  propertyTitle?: string;
  pausedByHuman?: boolean;
  clasificacionManual?: boolean;
  nombreManual?: boolean;
  mensajes: WhatsAppConversationMessage[];
  extraccion: WhatsAppExtractedCustomerInfo;
  notificacionInterna?: string;
  alertaInternaDisparada?: boolean;
  estadoCrm: 'CAPTURADO' | 'SINCRONIZADO' | 'EN_SEGUIMIENTO' | 'DESCARTADO' | 'TRANSFERIDO_A_ASESOR' | 'CERRADO_GANADO';
}

// ----- Muro de Comunicación entre Asesores & Red Internacional Multi-VM -----
export type WallScope = 'INTERNO' | 'RED_AGENCIAS';

export type WallChannelId =
  | 'GENERAL'
  | 'RESIDENCIAL'
  | 'INDUSTRIAL'
  | 'COMERCIAL'
  | 'LOTES'
  | 'ALQUILERES';

export type WallPostType =
  | 'SOLICITUD'
  | 'PROPIEDAD'
  | 'COMUNICADO'
  | 'PROCESO_NEGOCIO';

export type WallPostStatus = 'ACTIVA' | 'EN_NEGOCIACION' | 'RESUELTA';

export interface WallPropertyAttachment {
  propertyId: string;
  ref?: string;
  title: string;
  location?: string;
  category?: string;
  operation?: string;
  priceUsd?: number;
  priceCrc?: number;
  rentPriceUsd?: number;
  currencyPrimary?: 'USD' | 'CRC';
  imageUrl?: string;
  advisorName?: string;
  advisorId?: string;
  originInstanceKey?: string;
  originAgencyName?: string;
  originDomain?: string;
  publicShareUrl?: string;
  countryCode?: string;
}

export interface WallComment {
  id: string;
  authorId: string;
  authorEmail: string;
  authorName: string;
  authorPhone?: string;
  authorPhotoUrl?: string;
  authorRole?: CrmUserRole;
  originInstanceKey?: string;
  originAgencyName?: string;
  countryCode?: string;
  content: string;
  attachedProperty?: WallPropertyAttachment;
  externalLink?: string;
  createdAt: string;
}

export interface WallPost {
  id: string;
  scope?: WallScope;
  channel: WallChannelId;
  postType: WallPostType;
  status: WallPostStatus;
  pinned?: boolean;
  countryCode?: string;
  countryName?: string;
  originInstanceKey?: string;
  originAgencyName?: string;
  originDomain?: string;
  originPort?: number;
  title?: string;
  content: string;
  zone?: string;
  propertyType?: string;
  operation?: 'VENTA' | 'ALQUILER' | 'AMBAS';
  budgetText?: string;
  externalLink?: string;
  attachedProperty?: WallPropertyAttachment;
  authorId: string;
  authorEmail: string;
  authorName: string;
  authorPhone?: string;
  authorPhotoUrl?: string;
  authorRole?: CrmUserRole;
  comments: WallComment[];
  createdAt: string;
  updatedAt?: string;
}

export interface AgencyNewsItem {
  id: string;
  kind: 'PROPIEDAD_NUEVA' | 'COMUNICADO';
  title: string;
  summary?: string;
  createdAt: string;
  advisorId?: string;
  advisorEmail?: string;
  advisorName: string;
  advisorPhone?: string;
  channel?: WallChannelId;
  postId?: string;
  property?: WallPropertyAttachment;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  metaDescription: string;
  category: string;
  tags?: string[];
  contentHtml: string;
  featuredImage?: string;
  featuredImageAlt?: string;
  galleryImages?: string[];
  authorName: string;
  readingTimeMin?: number;
  status: 'DRAFT' | 'PUBLISHED';
  featured?: boolean;
  relatedPropertyIds?: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  viewsCount?: number;
  hubspotPostId?: string;
  hubspotUrl?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}


