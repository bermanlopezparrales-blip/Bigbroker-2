import { collection, doc, setDoc, getDocs, onSnapshot, deleteDoc } from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import {
  WhatsAppCapturedConversation,
  WhatsAppExtractedCustomerInfo,
  ClientRecord,
  Property,
} from '../types';
import { getLocalAgencySettings, getSettingsDocId } from './agencySettingsService';
import {
  addClientRecord,
  updateClientRecord,
  getLocalClients,
  cleanRemnantObservationText,
  isGenericClientName,
  normalizePhoneKey,
} from './clientDirectory';

export function getLocalStorageWhatsAppKey(): string {
  return `terravia_whatsapp_captured_${getSettingsDocId()}_v3`;
}
export function getDeletedConversationsKey(): string {
  return `brokerflow_deleted_whatsapp_${getSettingsDocId()}_v3`;
}
export function getDeletedConversationTimestampsKey(): string {
  return `brokerflow_deleted_whatsapp_ts_${getSettingsDocId()}_v3`;
}

let deletedConversationIds = new Set<string>();
let deletedConversationTimestamps: Record<string, number> = {};
function loadDeletedIds() {
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem(getDeletedConversationsKey());
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          deletedConversationIds = new Set(arr.map(String));
        }
      }
      const rawTs = localStorage.getItem(getDeletedConversationTimestampsKey());
      if (rawTs) {
        const parsedTs = JSON.parse(rawTs);
        if (parsedTs && typeof parsedTs === 'object') {
          deletedConversationTimestamps = parsedTs;
        }
      }
    }
  } catch (_) {}
}
loadDeletedIds();

function saveDeletedConversationIdsLocally() {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(getDeletedConversationsKey(), JSON.stringify(Array.from(deletedConversationIds)));
      localStorage.setItem(getDeletedConversationTimestampsKey(), JSON.stringify(deletedConversationTimestamps));
    }
  } catch (_) {}
}

export function recordDeletedConversationId(id: string, phone?: string): void {
  if (!id) return;
  const now = Date.now();
  const idStr = String(id).trim();
  deletedConversationIds.add(idStr);
  deletedConversationTimestamps[idStr] = now;

  // Normalizar variaciones de teléfono para blindar contra resurrección
  const rawPhone = phone || idStr;
  const digits = rawPhone.replace(/\D/g, '');
  if (digits && digits.length >= 6) {
    deletedConversationIds.add(digits);
    deletedConversationIds.add(`+${digits}`);
    deletedConversationIds.add(`wa-live-${digits}`);
    deletedConversationTimestamps[digits] = now;
    deletedConversationTimestamps[`+${digits}`] = now;
    deletedConversationTimestamps[`wa-live-${digits}`] = now;
  }
  saveDeletedConversationIdsLocally();
}

export function unmarkDeletedConversation(id?: string, phone?: string): void {
  const digits = String(phone || id || '').replace(/\D/g, '');
  const keys = [
    id ? String(id).trim() : '',
    ...(digits && digits.length >= 6 ? [digits, `+${digits}`, `wa-live-${digits}`] : [])
  ].filter(Boolean);

  let modified = false;
  for (const k of keys) {
    if (deletedConversationIds.delete(k)) modified = true;
    delete deletedConversationTimestamps[k];
  }
  if (modified) {
    saveDeletedConversationIdsLocally();
  }
}

export function unmarkDeletedConversationByBackendActivity(conv: { id?: string; clientTelefono?: string; ultimaActualizacion?: string }): void {
  if (!conv) return;
  const digits = String(conv.clientTelefono || conv.id || '').replace(/\D/g, '');
  const keys = [conv.id ? String(conv.id).trim() : '', ...(digits && digits.length >= 6 ? [digits, `+${digits}`, `wa-live-${digits}`] : [])].filter(Boolean);
  const wasLocallyDeleted = keys.some((k) => deletedConversationIds.has(k));
  if (!wasLocallyDeleted) return;

  let maxDeletedAt = 0;
  for (const k of keys) {
    const ts = Number(deletedConversationTimestamps[k] || 0);
    if (ts > maxDeletedAt) maxDeletedAt = ts;
  }
  const convTs = conv.ultimaActualizacion ? new Date(conv.ultimaActualizacion).getTime() : 0;
  if (!maxDeletedAt || (convTs > 0 && convTs > maxDeletedAt)) {
    for (const k of keys) {
      deletedConversationIds.delete(k);
      delete deletedConversationTimestamps[k];
    }
    saveDeletedConversationIdsLocally();
  }
}

export function isConversationDeleted(id?: string, phone?: string): boolean {
  if (!id && !phone) return false;

  // Si el cliente está actualmente activo en el Directorio local del CRM, su conversación NUNCA debe bloquearse como eliminada
  try {
    let activeClients: any[] = [];
    try {
      if (typeof getLocalClients === 'function') {
        activeClients = getLocalClients() || [];
      }
    } catch (_) {}
    if ((!activeClients || activeClients.length === 0) && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`bbr_clientes_directorio_${getSettingsDocId()}_v3`);
        if (raw) activeClients = JSON.parse(raw);
      } catch (_) {}
    }
    const cleanPhone = (p?: string) => {
      let d = String(p || '').replace(/\D/g, '');
      if (d.length === 12 && d.startsWith('506') && d.endsWith('0')) d = d.slice(0, 11);
      return d;
    };
    const digits = cleanPhone(phone || id);
    const d8 = digits.length >= 8 ? digits.slice(-8) : digits;
    if (d8 && Array.isArray(activeClients) && activeClients.some((c) => {
      if (!c) return false;
      const cDigits = cleanPhone(c.telefono);
      return (c.id && id && String(c.id) === String(id)) || (cDigits && (cDigits === digits || (cDigits.length >= 8 && cDigits.slice(-8) === d8)));
    })) {
      return false;
    }
  } catch (_) {}

  if (id && deletedConversationIds.has(String(id).trim())) return true;
  // Solo bloquear si el ID canónico completo está explícitamente en el conjunto de eliminados
  if (phone) {
    const raw = String(phone).trim();
    if (deletedConversationIds.has(raw)) return true;
  }
  return false;
}

export function getWhatsAppConversationsCollectionName(): string {
  return `whatsapp_conversations_${getSettingsDocId()}`;
}

export const SEED_WHATSAPP_CONVERSATIONS: WhatsAppCapturedConversation[] = [
  {
    id: 'wa-conv-001',
    clientNombre: 'Dr. Roberto Vargas Céspedes',
    clientTelefono: '+506 8877-4411',
    clientEmail: 'roberto.vargas@medicoscr.com',
    agencyWhatsappNumber: '50670255586',
    agencyAdvisorName: 'Director Inmobiliario',
    fechaCaptura: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    ultimaActualizacion: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
    origen: 'CLICK_DIRECTO_WEB',
    propertyRef: 'BER-890',
    propertyTitle: 'Casa Arquitectónica en Escazú',
    estadoCrm: 'CAPTURADO',
    mensajes: [
      {
        id: 'msg-w1-1',
        remitente: 'CLIENTE',
        texto: 'Hola, buenas tardes. Vi en su web oficial de Terravia la casa en Escazú de $350,000 USD. Mi nombre es Dr. Roberto Vargas (+506 8877-4411). Deseo comprar una casa para mi familia.',
        timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
      },
      {
        id: 'msg-w1-2',
        remitente: 'ASESOR',
        texto: '¡Buenas tardes Dr. Vargas! Es un gusto saludarle en Terravia Bienes Raíces. Esa casa en Escazú cuenta con 3 habitaciones, acabados en madera y condominio cerrado con seguridad 24/7. ¿Tiene previsto financiamiento o compra de contado?',
        timestamp: new Date(Date.now() - 23 * 60 * 1000).toISOString(),
      },
      {
        id: 'msg-w1-3',
        remitente: 'CLIENTE',
        texto: 'Tenemos la preaprobación lista con BAC Credomatic por $350,000 y $80,000 de prima en efectivo. Necesitamos mudarnos antes del próximo mes. ¿Podríamos visitarla este viernes a las 3:00 pm?',
        timestamp: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      },
    ],
    extraccion: {
      intencion: 'COMPRA',
      intencionLabel: 'Cliente Comprador Urgente',
      presupuestoCompra: 350000,
      presupuestoAlquiler: null,
      precioVentaPrevisto: null,
      moneda: 'USD',
      tipoPropiedad: 'Casa',
      ubicacion: 'San Rafael, Escazú, San José',
      canton: 'Escazú',
      provincia: 'San José',
      detallesClave: {
        habitaciones: 3,
        banos: 3,
        parqueos: 2,
        areaConstruccionM2: 240,
        amenidades: ['Seguridad 24/7', 'Condominio', 'Jardín privado'],
        urgencia: 'Inmediata (< 30 días)',
        formaPagoOFinanciamiento: 'Crédito BAC Credomatic Preaprobado + $80k Prima',
        datosParaPublicacionOBusqueda: 'Casa en condominio cerrado en Escazú, 3 dormitorios, seguridad 24/7. Presupuesto $350k con crédito bancario listo. Requiere visita presencial viernes 3:00 pm.',
      },
      resumenEjecutivo: 'Dr. Roberto Vargas busca comprar casa de 3 habitaciones en Escazú por $350,000 USD. Preaprobado por BAC, solicita visita este viernes 3:00 pm para mudanza urgente.',
      temperatura: {
        global: 'CALIENTE',
        paraCompra: 'CALIENTE',
        paraVenta: null,
        paraAlquiler: null,
        justificacion: 'Cliente con presupuesto exacto aprobado ($350,000 USD), prima disponible, necesidad de mudanza urgente en 30 días y cita de visita presencial solicitada.',
      },
      prioridad: {
        nivel: 'CRITICA',
        score: 98,
        recomendacion: '🔥 PRIORIDAD CRÍTICA: Contactar en menos de 10 minutos para confirmar visita presencial en Escazú el viernes a las 3:00 pm.',
        motivos: [
          'Preaprobación bancaria formal de $350,000 USD',
          'Fecha límite de mudanza dentro de 30 días',
          'Pide visita presencial inmediata',
          'Coincide 100% con inventario en Escazú',
        ],
        accionSugerida: 'Confirmar agenda de visita en calendario y enviar confirmación por WhatsApp.',
      },
    },
  },
  {
    id: 'wa-conv-002',
    clientNombre: 'Doña Laura Méndez Mora',
    clientTelefono: '+506 8322-1100',
    clientEmail: 'laura.mendez@terrenoscr.com',
    agencyWhatsappNumber: '50670255586',
    agencyAdvisorName: 'Director Inmobiliario',
    fechaCaptura: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    ultimaActualizacion: new Date(Date.now() - 110 * 60 * 1000).toISOString(),
    origen: 'IMPORTACION_CHAT',
    estadoCrm: 'CAPTURADO',
    mensajes: [
      {
        id: 'msg-w2-1',
        remitente: 'CLIENTE',
        texto: 'Buenas tardes. Mi nombre es Laura Méndez (+506 8322-1100). Tengo un lote de 800 m² completamente plano en Pozos de Santa Ana y deseo ponerlo en venta exclusiva con su agencia Terravia.',
        timestamp: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      },
      {
        id: 'msg-w2-2',
        remitente: 'ASESOR',
        texto: 'Estimada doña Laura, un gusto saludarle. En Pozos de Santa Ana tenemos alta demanda de compradores e inversionistas. ¿Qué precio previsto tienen contemplado para la venta?',
        timestamp: new Date(Date.now() - 115 * 60 * 1000).toISOString(),
      },
      {
        id: 'msg-w2-3',
        remitente: 'CLIENTE',
        texto: 'El precio previsto es de $210,000 USD negociables. Contamos con plano visado, disponibilidad de agua de AyA y luz de CNFL al día. Deseo que me envíen la propuesta de captación y el contrato de corretaje hoy.',
        timestamp: new Date(Date.now() - 110 * 60 * 1000).toISOString(),
      },
    ],
    extraccion: {
      intencion: 'VENTA',
      intencionLabel: 'Propietario / Vendedor de Inmueble',
      presupuestoCompra: null,
      presupuestoAlquiler: null,
      precioVentaPrevisto: 210000,
      moneda: 'USD',
      tipoPropiedad: 'Lote',
      ubicacion: 'Pozos, Santa Ana, San José',
      canton: 'Santa Ana',
      provincia: 'San José',
      detallesClave: {
        areaTerrenoM2: 800,
        amenidades: ['Agua AyA al día', 'Luz CNFL', 'Topografía plana', 'Plano visado'],
        urgencia: 'Alta (desea publicar esta misma semana)',
        formaPagoOFinanciamiento: 'Libre de gravámenes, lista para escriturar',
        datosParaPublicacionOBusqueda: 'Lote residencial de 800 m² plano en Pozos de Santa Ana. Precio de salida previsto $210,000 USD. Servicios de agua y luz al día, plano catastrado visado sin gravámenes.',
      },
      resumenEjecutivo: 'Doña Laura Méndez pone a la venta lote de 800 m² plano en Pozos de Santa Ana a $210,000 USD. Documentación técnica completa, solicita contrato de corretaje hoy.',
      temperatura: {
        global: 'CALIENTE',
        paraVenta: 'CALIENTE',
        paraCompra: null,
        paraAlquiler: null,
        justificacion: 'Propietaria con lote con toda la documentación lista (agua, luz, plano visado), precio de venta previsto realista ($210k) y solicitud formal de contrato de corretaje.',
      },
      prioridad: {
        nivel: 'ALTA',
        score: 92,
        recomendacion: '⚡ PRIORIDAD ALTA: Contactar en menos de 20 minutos para despachar contrato de corretaje y estudio comparativo CMA.',
        motivos: [
          'Propiedad en zona de muy alta absorción (Pozos, Santa Ana)',
          'Disponibilidad de agua y luz certificada',
          'Interés en captación exclusiva con la agencia',
        ],
        accionSugerida: 'Remitir acuerdo de corretaje y agendar inspección técnica fotográfica.',
      },
    },
  },
  {
    id: 'wa-conv-003',
    clientNombre: 'Mariana Alvarado Brenes',
    clientTelefono: '+506 8712-3344',
    clientEmail: 'mariana.alvarado@pwc.com',
    agencyWhatsappNumber: '50670255586',
    agencyAdvisorName: 'Director Inmobiliario',
    fechaCaptura: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    ultimaActualizacion: new Date(Date.now() - 3.5 * 3600 * 1000).toISOString(),
    origen: 'CLICK_DIRECTO_WEB',
    estadoCrm: 'CAPTURADO',
    mensajes: [
      {
        id: 'msg-w3-1',
        remitente: 'CLIENTE',
        texto: 'Buenas tardes. Quisiera consultar por alquileres de apartamentos en torre en Rohrmoser o La Sabana. Somos una pareja profesional con un perrito educado.',
        timestamp: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      },
      {
        id: 'msg-w3-2',
        remitente: 'ASESOR',
        texto: 'Hola Mariana, con gusto. En Rohrmoser contamos con opciones excelentes en torres con amenidades completas. ¿Cuál es su presupuesto máximo de alquiler mensual?',
        timestamp: new Date(Date.now() - 3.8 * 3600 * 1000).toISOString(),
      },
      {
        id: 'msg-w3-3',
        remitente: 'CLIENTE',
        texto: 'Nuestro presupuesto para alquiler es de $1,400 a $1,600 USD por mes con cuota condominal incluida. Buscamos 2 habitaciones, 2 parqueos y que sea pet friendly obligatoriamente.',
        timestamp: new Date(Date.now() - 3.5 * 3600 * 1000).toISOString(),
      },
    ],
    extraccion: {
      intencion: 'ALQUILER',
      intencionLabel: 'Cliente Buscando Alquiler',
      presupuestoCompra: null,
      presupuestoAlquiler: 1500,
      precioVentaPrevisto: null,
      moneda: 'USD',
      tipoPropiedad: 'Apartamento',
      ubicacion: 'Rohrmoser / La Sabana, San José',
      canton: 'San José',
      provincia: 'San José',
      detallesClave: {
        habitaciones: 2,
        banos: 2,
        parqueos: 2,
        amenidades: ['Pet Friendly', 'Piscina', 'Gimnasio', 'Seguridad 24/7'],
        urgencia: 'Moderada (en 45 días)',
        formaPagoOFinanciamiento: 'Depósito de garantía + primer mes de alquiler listos',
        datosParaPublicacionOBusqueda: 'Apartamento de 2 habitaciones y 2 parqueos en torre en Rohrmoser o Sabana. Presupuesto $1,500 USD con mantenimiento incluido. Pet friendly indispensable.',
      },
      resumenEjecutivo: 'Mariana Alvarado busca alquilar apartamento en torre en Rohrmoser por $1,400-$1,600 USD/mes. Requiere 2 habitaciones, 2 parqueos y política pet friendly.',
      temperatura: {
        global: 'TIBIO',
        paraAlquiler: 'TIBIO',
        paraCompra: null,
        paraVenta: null,
        justificacion: 'Cliente con presupuesto mensual definido y requisitos claros, pero con ventana de mudanza flexible a 45 días y condición restrictiva de mascota.',
      },
      prioridad: {
        nivel: 'MEDIA',
        score: 74,
        recomendacion: '⛅ PRIORIDAD MEDIA: Enviar opciones de apartamentos pet friendly en Rohrmoser dentro del rango de $1,500 USD hoy mismo.',
        motivos: [
          'Presupuesto de alquiler saludable ($1,500 USD/mes)',
          'Zona de alta rotación (Rohrmoser)',
          'Requiere confirmación de reglamento pet friendly',
        ],
        accionSugerida: 'Filtrar inventario de alquiler en Rohrmoser y enviar collage de fotos vía WhatsApp.',
      },
    },
  },
  {
    id: 'wa-conv-004',
    clientNombre: 'Lic. Fernando Monge Salazar',
    clientTelefono: '+506 8831-9922',
    clientEmail: 'fmonge@bufetemonge.com',
    agencyWhatsappNumber: '50670255586',
    agencyAdvisorName: 'Director Inmobiliario',
    fechaCaptura: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
    ultimaActualizacion: new Date(Date.now() - 5.5 * 3600 * 1000).toISOString(),
    origen: 'IMPORTACION_CHAT',
    estadoCrm: 'CAPTURADO',
    mensajes: [
      {
        id: 'msg-w4-1',
        remitente: 'CLIENTE',
        texto: 'Hola don Berman y equipo Terravia. Deseo vender mi casa actual de 350 m² en Curridabat con precio previsto de $240,000 USD, y con los fondos comprar un apartamento más moderno en Santa Ana o Escazú de hasta $300,000 USD.',
        timestamp: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
      },
      {
        id: 'msg-w4-2',
        remitente: 'ASESOR',
        texto: 'Excelente Fernando. Esa doble operación de venta y compra encadenada es una de nuestras especialidades para proteger los plazos y el flujo financiero. ¿Tienen gravámenes en la casa de Curridabat?',
        timestamp: new Date(Date.now() - 5.7 * 3600 * 1000).toISOString(),
      },
      {
        id: 'msg-w4-3',
        remitente: 'CLIENTE',
        texto: 'No, está completamente libre de hipoteca. Queremos que vengan a hacer el avalúo preliminar para fijar el precio justo de salida y simultáneamente nos muestren apartamentos en Santa Ana.',
        timestamp: new Date(Date.now() - 5.5 * 3600 * 1000).toISOString(),
      },
    ],
    extraccion: {
      intencion: 'VENTA_Y_COMPRA',
      intencionLabel: 'Venta de Casa y Compra de Apartamento (Encadenada)',
      presupuestoCompra: 300000,
      presupuestoAlquiler: null,
      precioVentaPrevisto: 240000,
      moneda: 'USD',
      tipoPropiedad: 'Apartamento',
      ubicacion: 'Santa Ana / Escazú (Compra) y Curridabat (Venta)',
      canton: 'Santa Ana',
      provincia: 'San José',
      detallesClave: {
        habitaciones: 3,
        banos: 2.5,
        parqueos: 2,
        areaConstruccionM2: 350,
        amenidades: ['Sin hipoteca', 'Doble comisión', 'Condominio moderno'],
        urgencia: 'Alta (operación doble)',
        formaPagoOFinanciamiento: 'Fondos propios por venta de casa libre de gravámenes + preaprobación bancaria',
        datosParaPublicacionOBusqueda: 'Venta de casa de 350 m² en Curridabat por $240,000 USD sin gravámenes. Simultáneamente compra de apartamento moderno en Santa Ana o Escazú hasta $300,000 USD.',
      },
      resumenEjecutivo: 'Lic. Fernando Monge requiere vender casa en Curridabat ($240k USD) y comprar apartamento en Santa Ana ($300k USD). Operación encadenada sin gravámenes.',
      temperatura: {
        global: 'CALIENTE',
        paraVenta: 'CALIENTE',
        paraCompra: 'CALIENTE',
        paraAlquiler: null,
        justificacion: 'Cliente con doble potencial comercial (venta de captación + venta de catálogo comprador), patrimonio libre de gravámenes y cita de tasación solicitada.',
      },
      prioridad: {
        nivel: 'CRITICA',
        score: 96,
        recomendacion: '🔥 PRIORIDAD CRÍTICA: Asignar al Director Inmobiliario para coordinar avalúo CMA en Curridabat y presentar opciones de apartamentos en Santa Ana.',
        motivos: [
          'Doble operación simultánea (Captación $240k + Venta $300k)',
          'Propiedad origen sin gravámenes',
          'Cliente con alto perfil profesional y poder adquisitivo',
        ],
        accionSugerida: 'Agendar cita de valoración en Curridabat y preparar dossier de apartamentos en Santa Ana.',
      },
    },
  },
  {
    id: 'wa-conv-005',
    clientNombre: 'Esteban Cordero Solano',
    clientTelefono: '+506 8521-9900',
    agencyWhatsappNumber: '50670255586',
    agencyAdvisorName: 'Director Inmobiliario',
    fechaCaptura: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    ultimaActualizacion: new Date(Date.now() - 22 * 3600 * 1000).toISOString(),
    origen: 'CLICK_DIRECTO_WEB',
    estadoCrm: 'CAPTURADO',
    mensajes: [
      {
        id: 'msg-w5-1',
        remitente: 'CLIENTE',
        texto: 'Hola, vi sus publicaciones de lotes cerca de playas en Guanacaste. Quería saber si tienen opciones baratas para invertir a futuro.',
        timestamp: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
      },
      {
        id: 'msg-w5-2',
        remitente: 'ASESOR',
        texto: 'Hola Esteban. En Guanacaste tenemos opciones residenciales y comerciales. ¿Qué presupuesto aproximado tiene contemplado para evaluar las alternativas?',
        timestamp: new Date(Date.now() - 23 * 3600 * 1000).toISOString(),
      },
      {
        id: 'msg-w5-3',
        remitente: 'CLIENTE',
        texto: 'Por ahora estoy apenas ahorrando y comparando precios, tal vez para el próximo año. No tengo monto fijo todavía.',
        timestamp: new Date(Date.now() - 22 * 3600 * 1000).toISOString(),
      },
    ],
    extraccion: {
      intencion: 'COMPRA',
      intencionLabel: 'Consulta de Inversión a Futuro',
      presupuestoCompra: null,
      presupuestoAlquiler: null,
      precioVentaPrevisto: null,
      moneda: 'USD',
      tipoPropiedad: 'Lote',
      ubicacion: 'Guanacaste (Costas y Playas)',
      canton: 'Santa Cruz',
      provincia: 'Guanacaste',
      detallesClave: {
        amenidades: ['Cerca de playa'],
        urgencia: 'Baja (a más de 12 meses)',
        formaPagoOFinanciamiento: 'Ahorro personal en etapa temprana',
        datosParaPublicacionOBusqueda: 'Interés en lotes de playa económicos en Guanacaste para inversión a largo plazo (2027). Sin presupuesto definido.',
      },
      resumenEjecutivo: 'Esteban Cordero consulta por lotes en Guanacaste para ahorro e inversión a largo plazo. Sin presupuesto definido ni intención de compra inmediata.',
      temperatura: {
        global: 'FRIO',
        paraCompra: 'FRIO',
        paraVenta: null,
        paraAlquiler: null,
        justificacion: 'Prospecto sin presupuesto establecido, en etapa preliminar de ahorro y con horizonte de compra a más de un año.',
      },
      prioridad: {
        nivel: 'BAJA',
        score: 35,
        recomendacion: '❄️ PRIORIDAD BAJA: Enviar boletín mensual general de plusvalía y mantener en base de datos para seguimiento semestral.',
        motivos: [
          'Sin capacidad económica inmediata',
          'Horizonte superior a 12 meses',
          'Consulta exploratoria',
        ],
        accionSugerida: 'Suscribir a boletín informativo de nuevos lotes.',
      },
    },
  },
];

const SYSTEM_ADVISOR_PROFILE_TITLES = new Set([
  'director inmobiliario',
  'asesor titular',
  'asesor inmobiliario',
  'asistente virtual',
  'soporte',
  'soporte tecnico',
  'admin',
  'administrador',
  'brokerflow',
  'bot',
  'whatsapp bot',
  'copiloto ia',
  'crm ia',
]);

function normalizeComparableProfileText(val?: string | null): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function isAdvisorProfileName(name?: string | null): boolean {
  if (!name) return false;
  const n = normalizeComparableProfileText(name);
  if (!n) return false;

  if (
    SYSTEM_ADVISOR_PROFILE_TITLES.has(n) ||
    /\b(director inmobiliario|asesor titular|asesor inmobiliario|asistente virtual|brokerflow)\b/i.test(n)
  ) {
    return true;
  }

  try {
    const settings = getLocalAgencySettings();
    const agencyNorm = normalizeComparableProfileText(settings?.agencyName);
    if (agencyNorm && agencyNorm.length >= 6 && (n === agencyNorm || n.includes(agencyNorm))) {
      return true;
    }

    if (Array.isArray(settings?.agents)) {
      for (const ag of settings.agents) {
        const agName = normalizeComparableProfileText((ag as any)?.nombre || ag?.name || '');
        if (!agName || agName.length < 4) continue;
        if (n === agName || (agName.includes(' ') && n.includes(agName))) {
          return true;
        }
      }
    }
  } catch (_) {}

  return false;
}

export function consolidateWhatsAppConversations(list: WhatsAppCapturedConversation[]): WhatsAppCapturedConversation[] {
  const map = new Map<string, WhatsAppCapturedConversation>();
  const manualClientById = new Map<string, ClientRecord>();
  const manualClientByPhone8 = new Map<string, ClientRecord>();

  try {
    const localClients = getLocalClients();
    for (const c of localClients) {
      if (!c || !c.nombreManual || !c.nombre?.trim() || isGenericClientName(c.nombre)) continue;
      if (c.id) manualClientById.set(String(c.id), c);
      const pKey = normalizePhoneKey(c.telefono);
      if (pKey.length >= 8) manualClientByPhone8.set(pKey, c);
    }
  } catch (_) {}

  for (const conv of list) {
    if (!conv || !conv.id) continue;
    if (isConversationDeleted(conv.id, conv.clientTelefono)) continue;

    let phoneRaw = String(conv.clientTelefono || '').replace(/\D/g, '');
    if (phoneRaw.length === 12 && phoneRaw.startsWith('506') && phoneRaw.endsWith('0')) {
      phoneRaw = phoneRaw.slice(0, 11);
      conv.clientTelefono = `+${phoneRaw}`;
    }
    const key = phoneRaw.length >= 8 ? phoneRaw.slice(-8) : (phoneRaw || conv.id);
    let linkedManualClient = conv.clientId ? manualClientById.get(String(conv.clientId)) : undefined;
    if (linkedManualClient && linkedManualClient.telefono && phoneRaw.length >= 8) {
      const cliPhone8 = String(linkedManualClient.telefono).replace(/\D/g, '').slice(-8);
      if (cliPhone8.length === 8 && cliPhone8 !== phoneRaw.slice(-8)) {
        linkedManualClient = undefined; // Rechazar si los números de teléfono son diferentes
      }
    }
    if (!linkedManualClient && phoneRaw.length >= 8) {
      linkedManualClient = manualClientByPhone8.get(phoneRaw.slice(-8));
    }
    const convHasValidManualName = Boolean(
      conv.nombreManual && conv.clientNombre?.trim() && !isGenericClientName(conv.clientNombre)
    );
    const fallback = phoneRaw.length >= 8 ? `Prospecto +506 ${phoneRaw.slice(-8)}` : `Lead +${phoneRaw}`;

    const existing = map.get(key);
    if (!existing) {
      let cleanName: string;
      if (linkedManualClient) {
        cleanName = linkedManualClient.nombre.trim();
      } else if (convHasValidManualName) {
        cleanName = conv.clientNombre.trim();
      } else if (!conv.clientNombre || isAdvisorProfileName(conv.clientNombre)) {
        cleanName = fallback;
      } else {
        cleanName = conv.clientNombre;
      }

      map.set(key, {
        ...conv,
        clientNombre: cleanName,
        ...(linkedManualClient || convHasValidManualName ? { nombreManual: true } : {}),
        mensajes: [...(conv.mensajes || [])],
      });
    } else {
      // Unificar mensajes sin duplicados
      const msgMap = new Map<string, any>();
      (existing.mensajes || []).forEach((m) => {
        const mKey = m.id || `${m.timestamp}-${m.texto}`;
        msgMap.set(mKey, m);
      });
      (conv.mensajes || []).forEach((m) => {
        const mKey = m.id || `${m.timestamp}-${m.texto}`;
        if (!msgMap.has(mKey)) {
          msgMap.set(mKey, m);
        }
      });
      const mergedMsgs = Array.from(msgMap.values()).sort(
        (a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime()
      );

      const isWeakName = (n?: string) => !n || isAdvisorProfileName(n) || isGenericClientName(n);
      const existingIsManual = Boolean(
        existing.nombreManual && existing.clientNombre?.trim() && !isGenericClientName(existing.clientNombre)
      );
      const incomingIsManual = convHasValidManualName;

      let bestName = existing.clientNombre;
      if (linkedManualClient) {
        bestName = linkedManualClient.nombre.trim();
        existing.nombreManual = true;
      } else if (incomingIsManual && !existingIsManual) {
        bestName = conv.clientNombre.trim();
        existing.nombreManual = true;
      } else if (existingIsManual && !incomingIsManual) {
        bestName = existing.clientNombre;
        existing.nombreManual = true;
      } else if (existingIsManual && incomingIsManual) {
        const existingTs = new Date(existing.ultimaActualizacion || existing.fechaCaptura || 0).getTime();
        const convTs = new Date(conv.ultimaActualizacion || conv.fechaCaptura || 0).getTime();
        bestName = convTs >= existingTs ? conv.clientNombre.trim() : existing.clientNombre;
        existing.nombreManual = true;
      } else {
        if (isWeakName(bestName) && !isWeakName(conv.clientNombre)) {
          bestName = conv.clientNombre;
        } else if (!isWeakName(conv.clientNombre) && isWeakName(bestName)) {
          bestName = conv.clientNombre;
        } else if (!isWeakName(conv.clientNombre) && !isWeakName(bestName)) {
          const existingTs = new Date(existing.ultimaActualizacion || existing.fechaCaptura || 0).getTime();
          const convTs = new Date(conv.ultimaActualizacion || conv.fechaCaptura || 0).getTime();
          if (convTs >= existingTs) {
            bestName = conv.clientNombre;
          }
        }
      }

      existing.clientNombre = bestName;
      (existing as any).nombre = bestName;
      (existing as any).contactName = bestName;
      existing.mensajes = mergedMsgs;
      if (new Date(conv.ultimaActualizacion || 0).getTime() > new Date(existing.ultimaActualizacion || 0).getTime()) {
        existing.ultimaActualizacion = conv.ultimaActualizacion;
      }
      if (conv.extraccion && !existing.extraccion) {
        existing.extraccion = conv.extraccion;
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.ultimaActualizacion || b.fechaCaptura || 0).getTime() - new Date(a.ultimaActualizacion || a.fechaCaptura || 0).getTime()
  );
}

export async function excludeWhatsAppContact(phone: string, reason: string = 'FAMILIA_AMIGO'): Promise<boolean> {
  try {
    recordDeletedConversationId(phone, phone);
    if (typeof window !== 'undefined') {
      const res = await fetch('/api/whatsapp/exclude-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, reason }),
      });
      return res.ok;
    }
    return true;
  } catch (err) {
    console.warn('[WhatsAppCapture] Error excluyendo contacto:', err);
    return false;
  }
}

export async function classifyWhatsAppContact(phone: string, classification: string, name?: string): Promise<boolean> {
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch('/api/whatsapp/classify-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, classification, name }),
      });
      return res.ok;
    }
    return true;
  } catch (err) {
    console.warn('[WhatsAppCapture] Error clasificando contacto:', err);
    return false;
  }
}

/**
 * Get cached or local captured WhatsApp conversations (strictly filtering deleted ones)
 */
export function getLocalWhatsAppConversations(): WhatsAppCapturedConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getLocalStorageWhatsAppKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return consolidateWhatsAppConversations(parsed.filter((c) => c && c.id && !isConversationDeleted(c.id, c.clientTelefono)));
      }
    }
  } catch (err) {
    console.warn('[WhatsAppCapture] Error leyendo de localStorage:', err);
  }
  return [];
}

/**
 * Save conversations to localStorage and trigger sync event (never storing deleted ones)
 */
export function saveLocalWhatsAppConversations(conversations: WhatsAppCapturedConversation[]): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanList = consolidateWhatsAppConversations(
      (Array.isArray(conversations) ? conversations : []).filter(
        (c) => c && c.id && !isConversationDeleted(c.id, c.clientTelefono)
      )
    );
    localStorage.setItem(getLocalStorageWhatsAppKey(), JSON.stringify(cleanList));
    window.dispatchEvent(new CustomEvent('terravia_whatsapp_conversations_changed', { detail: cleanList }));
  } catch (err) {
    console.warn('[WhatsAppCapture] Error guardando en localStorage:', err);
  }
}

/**
 * Subscribe in real time to WhatsApp conversations from Firestore with local fallback
 */
export function subscribeWhatsAppConversations(
  callback: (conversations: WhatsAppCapturedConversation[]) => void
): () => void {
  // Emit current local state immediately
  callback(getLocalWhatsAppConversations());

  const handleLocalChange = (e: any) => {
    if (e.detail && Array.isArray(e.detail)) {
      const filtered = consolidateWhatsAppConversations(
        e.detail.filter((c: any) => c && c.id && !isConversationDeleted(c.id, c.clientTelefono))
      );
      callback(filtered);
    }
  };
  window.addEventListener('terravia_whatsapp_conversations_changed', handleLocalChange);

  // Sincronización continua de alto rendimiento con el backend de Baileys
  let lastServerFingerprint = '';
  const syncWithBackend = async () => {
    try {
      if (typeof window !== 'undefined') {
        const res = await fetch('/api/whatsapp/conversations');
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.conversations) && data.conversations.length > 0) {
            const serverList = data.conversations;
            const serverFp = `${serverList.length}_${serverList[0]?.id || ''}_${serverList[0]?.ultimaActualizacion || ''}_${serverList[0]?.mensajes?.length || 0}_${serverList[serverList.length - 1]?.id || ''}`;
            if (serverFp === lastServerFingerprint) {
              return; // Sin cambios en el backend, evitar re-renders y escrituras redundantes a localStorage
            }
            lastServerFingerprint = serverFp;

            data.conversations.forEach((c: any) => unmarkDeletedConversationByBackendActivity(c));
            const localList = getLocalWhatsAppConversations();
            // Conservar conversaciones locales (como las inicializadas desde el embudo de ventas o CRM)
            const serverKeys = new Set(serverList.map((c: any) => {
              const d = String(c.clientTelefono || '').replace(/\D/g, '');
              return d.length >= 8 ? d.slice(-8) : (d || c.id);
            }));
            const localToKeep = localList.filter((lc: any) => {
              if (!lc || !lc.id) return false;
              const d = String(lc.clientTelefono || '').replace(/\D/g, '');
              const k = d.length >= 8 ? d.slice(-8) : (d || lc.id);
              return !serverKeys.has(k) && !isConversationDeleted(lc.id, lc.clientTelefono);
            });
            const cleanList = consolidateWhatsAppConversations([...serverList, ...localToKeep]);
            saveLocalWhatsAppConversations(cleanList);
            callback(cleanList);
          }
        }
      }
    } catch (_) {}
  };

  syncWithBackend();
  const backendInterval = setInterval(syncWithBackend, 6000);

  return () => {
    clearInterval(backendInterval);
    window.removeEventListener('terravia_whatsapp_conversations_changed', handleLocalChange);
  };
}

/**
 * Saves a WhatsApp captured conversation to Firestore and localStorage
 */
export async function saveWhatsAppConversation(
  conversation: WhatsAppCapturedConversation
): Promise<void> {
  unmarkDeletedConversation(conversation.id, conversation.clientTelefono);
  const current = getLocalWhatsAppConversations();
  const cPhone = (conversation.clientTelefono || '').replace(/\D/g, '');
  const c8 = cPhone.length >= 8 ? cPhone.slice(-8) : cPhone;

  const existingIndex = current.findIndex((c) => {
    if (c.id === conversation.id) return true;
    if (cPhone && cPhone.length >= 6) {
      const p = (c.clientTelefono || '').replace(/\D/g, '');
      const p8 = p.length >= 8 ? p.slice(-8) : p;
      if (p === cPhone || (c8 && p8 === c8)) return true;
    }
    return false;
  });

  let updatedList: WhatsAppCapturedConversation[];

  if (existingIndex >= 0) {
    const existing = current[existingIndex];
    // Fusionar mensajes sin duplicados por ID
    const seenMsgIds = new Set((existing.mensajes || []).map((m: any) => m.id));
    const newMsgs = (conversation.mensajes || []).filter((m: any) => m && m.id && !seenMsgIds.has(m.id));
    const mergedMsgs = [...(existing.mensajes || []), ...newMsgs];

    updatedList = [...current];
    updatedList[existingIndex] = {
      ...existing,
      ...conversation,
      mensajes: mergedMsgs,
      ultimaActualizacion: conversation.ultimaActualizacion || new Date().toISOString(),
    };
  } else {
    updatedList = [conversation, ...current];
  }

  saveLocalWhatsAppConversations(updatedList);

  // 1. Persistir de forma robusta e independiente en el servidor Node.js de esta instancia (disco SSD)
  try {
    if (typeof window !== 'undefined') {
      fetch('/api/whatsapp/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(conversation),
      }).catch((err) => console.warn('[WhatsAppCapture] Advertencia guardando en servidor local:', err));
    }
  } catch (_) {}

  // 2. Sincronización en colección aislada de Firestore
  try {
    const docRef = doc(db, getWhatsAppConversationsCollectionName(), conversation.id);
    setDoc(docRef, cleanFirestoreData(conversation), { merge: true }).catch(console.warn);
  } catch (err) {
    console.warn('[WhatsAppCapture] Error al guardar en Firestore (mantenido localmente):', err);
  }
}

/**
 * Elimina de raíz todas las conversaciones y mensajes de WhatsApp vinculados a un cliente
 * tanto en memoria, localStorage, disco SSD del servidor Node.js y Firestore.
 */
export async function deleteWhatsAppConversationsForClient(
  clientId: string,
  clientInfo?: { nombre?: string; telefono?: string; email?: string }
): Promise<void> {
  if (!clientId && !clientInfo?.telefono) return;
  const clientIdStr = String(clientId || '').trim();
  const phoneDigits = (clientInfo?.telefono || '').replace(/\D/g, '');
  const phone8 = phoneDigits.length >= 8 ? phoneDigits.slice(-8) : phoneDigits;
  const clientName = (clientInfo?.nombre || '').trim().toLowerCase();
  const isGeneric = isGenericClientName(clientName);

  const current = getLocalWhatsAppConversations();
  const matchedConvs: WhatsAppCapturedConversation[] = [];

  for (const c of current) {
    if (!c) continue;
    let match = false;
    // 1. Coincidencia por clientId explícito
    if (clientIdStr && String(c.clientId || '') === clientIdStr) {
      match = true;
    }
    // 2. Coincidencia por ID de conversación derivado
    if (clientIdStr && (c.id === `conv_funnel_${clientIdStr}` || c.id.includes(clientIdStr))) {
      match = true;
    }
    // 3. Coincidencia por teléfono (número completo o últimos 8 dígitos)
    if (!match && phoneDigits && phoneDigits.length >= 6) {
      const cDigits = (c.clientTelefono || '').replace(/\D/g, '');
      const c8 = cDigits.length >= 8 ? cDigits.slice(-8) : cDigits;
      if (
        cDigits === phoneDigits ||
        (phone8 && c8 === phone8) ||
        c.id === `wa-live-${phoneDigits}` ||
        c.id === `wa-manual-${phoneDigits}` ||
        (c8 && c.id.includes(c8))
      ) {
        match = true;
      }
    }
    // 4. Coincidencia por nombre exacto si no es genérico
    if (!match && !isGeneric && clientName && c.clientNombre) {
      const cName = c.clientNombre.trim().toLowerCase();
      if (cName === clientName && !isGenericClientName(cName)) {
        match = true;
      }
    }

    if (match) {
      matchedConvs.push(c);
    }
  }

  // Colección de IDs a eliminar y registrar en lápidas persistentes
  const idsToDelete = new Set<string>();
  if (clientIdStr) {
    idsToDelete.add(`conv_funnel_${clientIdStr}`);
    idsToDelete.add(clientIdStr);
  }
  if (phoneDigits && phoneDigits.length >= 6) {
    idsToDelete.add(phoneDigits);
    idsToDelete.add(`+${phoneDigits}`);
    idsToDelete.add(`wa-live-${phoneDigits}`);
    idsToDelete.add(`wa-manual-${phoneDigits}`);
  }
  for (const mc of matchedConvs) {
    if (mc.id) idsToDelete.add(mc.id);
    if (mc.clientTelefono) {
      const cd = mc.clientTelefono.replace(/\D/g, '');
      if (cd && cd.length >= 6) {
        idsToDelete.add(cd);
        idsToDelete.add(`+${cd}`);
        idsToDelete.add(`wa-live-${cd}`);
        idsToDelete.add(`wa-manual-${cd}`);
      }
    }
  }

  // 1. Registrar en lápidas locales de conversaciones eliminadas
  for (const id of idsToDelete) {
    recordDeletedConversationId(id, clientInfo?.telefono);
  }

  // 2. Filtrar inmediatamente la memoria local y localStorage
  const remaining = current.filter(
    (c) => !idsToDelete.has(c.id) && !isConversationDeleted(c.id, c.clientTelefono)
  );
  saveLocalWhatsAppConversations(remaining);

  // 3. Notificar al servidor Node.js en SSD (no bloqueante)
  try {
    if (typeof window !== 'undefined') {
      for (const id of idsToDelete) {
        fetch(`/api/whatsapp/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
      }
    }
  } catch (_) {}

  // 4. Eliminar en Firestore
  try {
    for (const mc of matchedConvs) {
      if (mc.id) {
        const docRef = doc(db, getWhatsAppConversationsCollectionName(), mc.id);
        deleteDoc(docRef).catch(() => {});
      }
    }
  } catch (_) {}
}

/**
 * Delete a captured conversation permanently from local storage, Node.js server disk and Firestore
 */
export async function deleteWhatsAppConversation(id: string, phone?: string): Promise<void> {
  const current = getLocalWhatsAppConversations();
  const conv = current.find((c) => c.id === id);
  const clientPhone = phone || conv?.clientTelefono;

  // 1. Blindar en memoria local y localStorage
  recordDeletedConversationId(id, clientPhone);

  const filtered = current.filter((c) => c.id !== id && !isConversationDeleted(c.id, c.clientTelefono));
  saveLocalWhatsAppConversations(filtered);

  // 2. Eliminar permanentemente en el servidor Node.js (disco SSD y memoria)
  try {
    if (typeof window !== 'undefined') {
      fetch(`/api/whatsapp/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(console.warn);
      if (clientPhone) {
        const digits = clientPhone.replace(/\D/g, '');
        if (digits) {
          fetch(`/api/whatsapp/conversations/${encodeURIComponent(digits)}`, { method: 'DELETE' }).catch(() => {});
          fetch(`/api/whatsapp/conversations/${encodeURIComponent(`wa-live-${digits}`)}`, { method: 'DELETE' }).catch(() => {});
        }
      }
    }
  } catch (_) {}

  // 3. Eliminar en Firestore de forma no bloqueante (evita colapso por límites de cuota)
  try {
    const docRef = doc(db, getWhatsAppConversationsCollectionName(), id);
    deleteDoc(docRef).catch((err) => console.warn('[WhatsAppCapture] Firestore deleteDoc aviso:', err));
  } catch (err) {
    console.warn('[WhatsAppCapture] Error eliminando de Firestore:', err);
  }
}

/**
 * Vaciar todas las conversaciones de WhatsApp del sistema
 */
export async function clearAllWhatsAppConversations(): Promise<void> {
  const current = getLocalWhatsAppConversations();
  for (const c of current) {
    if (c.id) recordDeletedConversationId(c.id, c.clientTelefono);
  }

  saveLocalWhatsAppConversations([]);

  try {
    if (typeof window !== 'undefined') {
      fetch('/api/whatsapp/conversations', { method: 'DELETE' }).catch(console.warn);
    }
  } catch (_) {}
}

/**
 * Executes AI Extraction on a raw WhatsApp conversation
 */
export async function extractCustomerInfoWithAI(
  conversationText: string,
  agencyWhatsappNumber?: string
): Promise<WhatsAppExtractedCustomerInfo> {
  const settings = getLocalAgencySettings();
  const targetPhone = agencyWhatsappNumber || settings.generalWhatsapp || '50670255586';

  const response = await fetch('/api/gemini/extract-whatsapp-lead', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      conversationText,
      agencyWhatsappNumber: targetPhone,
      currentDateIso: new Date().toISOString(),
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Error en el servicio de extracción: ${response.status} ${errText}`);
  }

  const result = await response.json();
  if (!result.success || !result.data) {
    throw new Error(result.error || 'No se pudo obtener la extracción estructurada del mensaje.');
  }

  return result.data as WhatsAppExtractedCustomerInfo;
}

/**
 * Automatically captures when a customer clicks WhatsApp on the public web or property modal
 */
export async function capturePublicWhatsAppClick(params: {
  property?: Property;
  clientNombre?: string;
  clientTelefono?: string;
  customMessage?: string;
  assignedAdvisorName?: string;
}): Promise<WhatsAppCapturedConversation> {
  const settings = getLocalAgencySettings();
  const agencyPhone = settings.generalWhatsapp || '50670255586';
  const nowIso = new Date().toISOString();

  const property = params.property;
  const propText = property
    ? `Consulta por inmueble: [${property.ref}] ${property.title} en ${property.location}. Precio: $${property.priceUsd?.toLocaleString()} USD (${property.operation}).`
    : 'Consulta general al WhatsApp oficial de la agencia.';

  const chatText = `Cliente: ${params.customMessage || `Hola, me interesa información sobre ${property ? property.title : 'sus propiedades en Costa Rica'}.`}\nAsesor: ¡Buenas tardes! Con gusto le atiende ${params.assignedAdvisorName || settings.agents[0]?.name || 'Director Inmobiliario'} de ${settings.agencyName}. ¿En qué podemos asesorarle hoy?`;

  let extraction: WhatsAppExtractedCustomerInfo;
  try {
    extraction = await extractCustomerInfoWithAI(chatText, agencyPhone);
  } catch {
    // Basic structured fallback
    extraction = {
      intencion: property?.operation === 'ALQUILER' ? 'ALQUILER' : 'COMPRA',
      intencionLabel: property?.operation === 'ALQUILER' ? 'Cliente Buscando Alquiler' : 'Cliente Comprador',
      presupuestoCompra: property?.priceUsd || null,
      presupuestoAlquiler: property?.rentPriceUsd || null,
      precioVentaPrevisto: null,
      moneda: property?.currencyPrimary || 'USD',
      tipoPropiedad: (property?.category as any) || 'Casa',
      ubicacion: property?.location || '',
      canton: property?.canton || '',
      provincia: property?.provincia || 'San José',
      detallesClave: {
        habitaciones: typeof property?.bedrooms === 'number' ? property.bedrooms : undefined,
        banos: typeof property?.bathrooms === 'number' ? property.bathrooms : undefined,
        datosParaPublicacionOBusqueda: '',
      },
      resumenEjecutivo: `Interacción directa vía botón WhatsApp por ${property ? property.title : 'propiedades en catálogo'}.`,
      temperatura: {
        global: 'CALIENTE',
        paraCompra: 'CALIENTE',
        justificacion: 'Cliente hizo clic en el WhatsApp oficial de la agencia desde la ficha de la propiedad.',
      },
      prioridad: {
        nivel: 'ALTA',
        score: 88,
        recomendacion: 'Contactar de inmediato: Cliente activo consultando en el portal.',
        motivos: ['Interés directo en propiedad específica', 'Canal WhatsApp en tiempo real'],
        accionSugerida: 'Abrir chat y responder consulta de disponibilidad.',
      },
    };
  }

  const newConv: WhatsAppCapturedConversation = {
    id: `wa-click-${Date.now()}`,
    clientNombre: params.clientNombre || 'Cliente WhatsApp Web',
    clientTelefono: params.clientTelefono || '+506 7000-0000',
    agencyWhatsappNumber: agencyPhone,
    agencyAdvisorName: params.assignedAdvisorName || settings.agents[0]?.name || 'Director Inmobiliario',
    fechaCaptura: nowIso,
    ultimaActualizacion: nowIso,
    origen: property ? 'FICHA_PROPIEDAD' : 'CLICK_DIRECTO_WEB',
    propertyRef: property?.ref,
    propertyTitle: property?.title,
    estadoCrm: 'CAPTURADO',
    mensajes: [
      {
        id: `msg-${Date.now()}-1`,
        remitente: 'CLIENTE',
        texto: params.customMessage || `Hola, me interesa la propiedad ${property?.title || ''}`,
        timestamp: nowIso,
      },
    ],
    extraccion: extraction,
  };

  await saveWhatsAppConversation(newConv);
  return newConv;
}

/**
 * Links a captured WhatsApp conversation with a client in the CRM,
 * updating or creating the contact with full extracted information.
 */
export async function syncWhatsAppConversationToClient(
  conversation: WhatsAppCapturedConversation
): Promise<ClientRecord> {
  const clients = getLocalClients();
  const ext = conversation.extraccion;

  // Search existing by ID, normalized 8-digit phone, or real non-generic name (rejecting conflicting phones)
  const targetPhoneKey = normalizePhoneKey(conversation.clientTelefono);
  const targetPhone8 = targetPhoneKey.length >= 8 ? targetPhoneKey.slice(-8) : '';
  const existingClient = clients.find((c) => {
    const cPhoneKey = normalizePhoneKey(c.telefono);
    const cPhone8 = cPhoneKey.length >= 8 ? cPhoneKey.slice(-8) : '';

    if (cPhone8 && targetPhone8 && cPhone8 !== targetPhone8) {
      return false; // Conflicto telefónico
    }

    if (conversation.clientId && c.id === conversation.clientId) return true;
    if (targetPhone8.length === 8 && cPhone8 === targetPhone8) return true;
    if (
      c.nombre &&
      conversation.clientNombre &&
      !isGenericClientName(c.nombre) &&
      !isAdvisorProfileName(c.nombre) &&
      c.nombre.toLowerCase().trim() === conversation.clientNombre.toLowerCase().trim()
    ) {
      return true;
    }
    return false;
  });

  const budget = ext.presupuestoCompra || ext.presupuestoAlquiler || (ext.precioVentaPrevisto ? ext.precioVentaPrevisto : undefined);

  let category: ClientRecord['categoria'] = 'CLIENTE_COMPRADOR';
  let role: ClientRecord['rolContacto'] = 'COMPRADOR';

  if (ext.intencion === 'VENTA' || ext.intencion === 'VENTA_Y_COMPRA') {
    category = 'PROPIETARIO_VENDIENDO';
    role = 'PROPIETARIO';
  } else if (ext.intencion === 'ALQUILER') {
    category = 'CLIENTE_BUSCANDO_ALQUILER';
    role = 'COMPRADOR';
  }

  const cleanedZona =
    ext.ubicacion && ext.ubicacion !== 'Gran Área Metropolitana (GAM), Costa Rica' && ext.ubicacion !== 'Costa Rica'
      ? ext.ubicacion
      : existingClient?.zonaDeseada || '';

  const cleanedObs = cleanRemnantObservationText(
    ext.detallesClave?.datosParaPublicacionOBusqueda || existingClient?.notas || ''
  );

  const now = new Date();
  const diaCR = now.toLocaleDateString('es-CR', { timeZone: 'America/Costa_Rica', day: '2-digit', month: '2-digit', year: 'numeric' });
  const horaCR = now.toLocaleTimeString('es-CR', { timeZone: 'America/Costa_Rica', hour: '2-digit', minute: '2-digit', hour12: true });

  const lastMsg = conversation.mensajes && conversation.mensajes.length > 0
    ? conversation.mensajes[conversation.mensajes.length - 1]?.texto
    : '';

  const rawDigits = (conversation.clientTelefono || existingClient?.telefono || '').replace(/\D/g, '');
  const digits8 = rawDigits.length >= 8 ? rawDigits.slice(-8) : rawDigits;
  const fallbackClientName = digits8.length >= 8 ? `Prospecto +506 ${digits8}` : 'Cliente WhatsApp';

  const existingHasManualName = Boolean(
    existingClient?.nombreManual &&
    existingClient?.nombre?.trim() &&
    !isGenericClientName(existingClient.nombre)
  );
  const convHasManualName = Boolean(
    conversation.nombreManual &&
    conversation.clientNombre?.trim() &&
    !isGenericClientName(conversation.clientNombre)
  );
  const existingHasRealName = Boolean(
    existingClient?.nombre &&
    !isGenericClientName(existingClient.nombre) &&
    !isAdvisorProfileName(existingClient.nombre)
  );
  const convHasRealName = Boolean(
    conversation.clientNombre &&
    !isGenericClientName(conversation.clientNombre) &&
    !isAdvisorProfileName(conversation.clientNombre)
  );

  let resolvedClientNombre = fallbackClientName;
  if (existingHasManualName) {
    resolvedClientNombre = existingClient!.nombre.trim();
  } else if (convHasManualName) {
    resolvedClientNombre = conversation.clientNombre.trim();
  } else if (existingHasRealName && !convHasRealName) {
    resolvedClientNombre = existingClient!.nombre;
  } else if (convHasRealName) {
    resolvedClientNombre = conversation.clientNombre;
  } else if (existingHasRealName) {
    resolvedClientNombre = existingClient!.nombre;
  }

  const currentStage = existingClient?.salesFunnelStage || 'LEAD';
  const hasRequirements = Boolean(
    budget ||
    (cleanedZona && cleanedZona !== 'Costa Rica') ||
    (ext?.tipoPropiedad && ext.tipoPropiedad !== 'Casa') ||
    ext?.detallesClave?.habitaciones
  );
  const newSalesFunnelStage = (currentStage === 'LEAD' || currentStage === 'CONTACTADO') && hasRequirements
    ? 'CALIFICADO'
    : currentStage;

  const finalCategory: ClientRecord['categoria'] = existingClient?.clasificacionManual
    ? existingClient.categoria
    : category;
  const finalRole: ClientRecord['rolContacto'] = existingClient?.clasificacionManual && existingClient.rolContacto
    ? existingClient.rolContacto
    : role;
  const finalAdvisor = existingClient?.asesorResponsable || conversation.agencyAdvisorName || 'Director Inmobiliario';
  const preserveManualNameFlag = existingHasManualName || convHasManualName;

  const clientPayload: Partial<ClientRecord> = {
    nombre: resolvedClientNombre,
    ...(preserveManualNameFlag ? { nombreManual: true, nombreCompleto: resolvedClientNombre } : {}),
    telefono: conversation.clientTelefono || (existingClient?.telefono ?? '+506 7000-0000'),
    categoria: finalCategory,
    rolContacto: finalRole,
    asesorResponsable: finalAdvisor,
    tipoPropiedad: ext?.tipoPropiedad as any || 'Casa',
    zonaDeseada: cleanedZona,
    cantonDeseado: ext?.canton || existingClient?.cantonDeseado,
    habitacionesReq: ext?.detallesClave?.habitaciones || existingClient?.habitacionesReq,
    banosReq: ext?.detallesClave?.banos || existingClient?.banosReq,
    areaTerrenoMinM2: ext?.detallesClave?.areaTerrenoM2 || existingClient?.areaTerrenoMinM2,
    areaConstruccionReq: ext?.detallesClave?.areaConstruccionM2 || existingClient?.areaConstruccionReq,
    presupuesto: budget || existingClient?.presupuesto,
    moneda: ext?.moneda || 'USD',
    precioVentaPrevisto: ext?.precioVentaPrevisto || existingClient?.precioVentaPrevisto,
    presupuestoAlquiler: ext?.presupuestoAlquiler || existingClient?.presupuestoAlquiler,
    temperaturaCliente: ext?.temperatura?.global || 'TIBIO',
    temperaturaVenta: ext?.temperatura?.paraVenta,
    temperaturaCompra: ext?.temperatura?.paraCompra,
    temperaturaAlquiler: ext?.temperatura?.paraAlquiler,
    prioridadNivel: ext?.prioridad?.nivel || 'MEDIA',
    prioridadScore: ext?.prioridad?.score || 75,
    prioridadRecomendacion: ext?.prioridad?.recomendacion || 'Lead capturado desde WhatsApp.',
    salesFunnelStage: newSalesFunnelStage,
    whatsappExtraction: ext ? {
      ...ext,
      detallesClave: {
        ...(ext.detallesClave || {}),
        datosParaPublicacionOBusqueda: cleanRemnantObservationText(ext.detallesClave?.datosParaPublicacionOBusqueda),
      },
    } : undefined,
    canalOrigen: 'WHATSAPP',
    estadoSeguimiento: ext?.temperatura?.global === 'CALIENTE' ? 'EN_NEGOCIACION' : 'ACTIVO',
    notas: cleanedObs,
    ultimoContacto: now.toISOString(),
    ultimoMovimientoEmbudo: {
      etapaAnterior: currentStage,
      etapaNueva: newSalesFunnelStage,
      motivo: newSalesFunnelStage !== currentStage
        ? `Calificado automáticamente por WhatsApp (Requerimientos detectados)`
        : `Captura en vivo WhatsApp: "${(lastMsg || '').slice(0, 80)}"`,
      fecha: now.toISOString(),
      dia: diaCR,
      hora: horaCR,
      origen: 'WHATSAPP',
      mensajeContexto: (lastMsg || '').slice(0, 140),
    },
  };

  let savedClient: ClientRecord;
  if (existingClient) {
    const mergedClient = { ...existingClient, ...clientPayload } as ClientRecord;
    const res = await updateClientRecord(existingClient.id, clientPayload, { forceManual: false });
    savedClient = res || mergedClient;
  } else {
    savedClient = await addClientRecord({
      ...clientPayload,
      email: `${(resolvedClientNombre || 'cliente').toLowerCase().replace(/[^a-z0-9]/g, '')}@whatsapp.cr`,
      asesorResponsable: finalAdvisor,
    } as any);
  }

  // Update conversation with client id, real resolved name, advisor and synchronized status
  const updatedConv: WhatsAppCapturedConversation = {
    ...conversation,
    clientId: savedClient.id,
    clientNombre: savedClient.nombre || resolvedClientNombre,
    ...(preserveManualNameFlag || savedClient.nombreManual ? { nombreManual: true } : {}),
    agencyAdvisorName: savedClient.asesorResponsable || conversation.agencyAdvisorName,
    estadoCrm: 'SINCRONIZADO',
    ultimaActualizacion: new Date().toISOString(),
  };
  await saveWhatsAppConversation(updatedConv);

  return savedClient;
}

export const autoRegisterClientFromWhatsApp = syncWhatsAppConversationToClient;
