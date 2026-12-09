import { doc, setDoc, collection, addDoc } from 'firebase/firestore';
import { db, cleanFirestoreData } from './firebase';
import { getLocalAgencySettings } from './agencySettingsService';
import { addClientRecord } from './clientDirectory';
import { saveCalendarEvent } from './calendarService';
import { saveWhatsAppConversation } from './whatsAppCaptureService';
import { InboundInquiryData, InboundNotificationRoutineResult, InboundInquiryType, WhatsAppCapturedConversation } from '../types';

const INBOUND_STORAGE_KEY = 'terravia_inbound_notifications_v1';

/**
 * Format currency nicely
 */
function formatCurrency(amount?: number, currency: string = 'USD'): string {
  if (!amount || isNaN(amount) || amount <= 0) return 'A definir / A evaluar';
  return `${currency} ${amount.toLocaleString()}`;
}

/**
 * Returns structured label-value pairs for the inquiry
 */
export function buildInquiryDetailsList(data: InboundInquiryData): { label: string; value: string }[] {
  const list: { label: string; value: string }[] = [];

  // 1. Client identification
  list.push({ label: 'Nombre Completo', value: data.clientNombre || 'No indicado' });
  list.push({ label: 'Teléfono / WhatsApp', value: data.clientTelefono || 'No indicado' });
  if (data.clientEmail) {
    list.push({ label: 'Correo Electrónico', value: data.clientEmail });
  }

  // 2. Section specific details
  if (data.type === 'QUIERO_VENDER' || data.type === 'QUIERO_RENTAR' || data.type === 'ASESORIA_INMOBILIARIA') {
    list.push({
      label: 'Sección del Portal',
      value:
        data.type === 'QUIERO_VENDER'
          ? 'Quiero Vender mi Propiedad'
          : data.type === 'QUIERO_RENTAR'
          ? 'Quiero Poner en Renta / Alquiler'
          : 'Asesoría Inmobiliaria Especializada',
    });
    if (data.tipoPropiedad) list.push({ label: 'Tipo de Propiedad', value: data.tipoPropiedad });
    if (data.modalidad) list.push({ label: 'Modalidad Solicitada', value: data.modalidad });
    if (data.ubicacion) list.push({ label: 'Ubicación / Zona', value: data.ubicacion });
    if (data.presupuesto) {
      list.push({
        label: data.type === 'QUIERO_RENTAR' ? 'Canon Estimado de Renta' : 'Precio Estimado de Venta',
        value: formatCurrency(data.presupuesto, data.moneda || 'USD'),
      });
    }
    if (data.areaM2) list.push({ label: 'Área de Terreno', value: `${data.areaM2.toLocaleString()} m²` });
    if (data.construccionM2) list.push({ label: 'Área de Construcción', value: `${data.construccionM2.toLocaleString()} m²` });
    if (data.serviciosAnexos && data.serviciosAnexos.length > 0) {
      list.push({ label: 'Servicios Anexos Solicitados', value: data.serviciosAnexos.join(', ') });
    }
    if (data.estadoLegal) list.push({ label: 'Estado Legal / Declaraciones', value: data.estadoLegal });
  } else if (data.type === 'QUIERO_COMPRAR') {
    list.push({ label: 'Sección del Portal', value: 'Quiero Comprar' });
    if (data.tipoPropiedad) list.push({ label: 'Tipo de Inmueble Deseado', value: data.tipoPropiedad });
    if (data.ubicacion) list.push({ label: 'Zona / Cantón de Interés', value: data.ubicacion });
    if (data.presupuesto) {
      list.push({ label: 'Presupuesto Estimado', value: formatCurrency(data.presupuesto, data.moneda || 'USD') });
    }
    if (data.habitacionesReq) {
      list.push({ label: 'Habitaciones Requeridas', value: `${data.habitacionesReq} habitaciones` });
    }
    if (data.propertyTitle) {
      list.push({ label: 'Inmueble de Referencia', value: `${data.propertyRef ? `[${data.propertyRef}] ` : ''}${data.propertyTitle}` });
    }
  } else if (data.type === 'CONSULTA_PROPIEDAD') {
    list.push({ label: 'Sección del Portal', value: 'Ficha de Catálogo - Consulta a Agente' });
    if (data.propertyRef) list.push({ label: 'Código de Referencia', value: data.propertyRef });
    if (data.propertyTitle) list.push({ label: 'Título del Inmueble', value: data.propertyTitle });
    if (data.propertyLocation) list.push({ label: 'Ubicación', value: data.propertyLocation });
    if (data.propertyPrice) {
      list.push({ label: 'Precio Publicado', value: formatCurrency(data.propertyPrice, data.propertyCurrency || 'USD') });
    }
    if (data.assignedAdvisorName) {
      list.push({
        label: 'Asesor Asignado',
        value: `${data.assignedAdvisorName}${data.assignedAdvisorPhone ? ` (+${data.assignedAdvisorPhone})` : ''}`,
      });
    }
  } else if (data.type === 'AGENDAR_CITA') {
    list.push({ label: 'Sección del Portal', value: 'Ficha de Catálogo - Agendar Visita / Cita' });
    if (data.propertyRef) list.push({ label: 'Código de Referencia', value: data.propertyRef });
    if (data.propertyTitle) list.push({ label: 'Título del Inmueble', value: data.propertyTitle });
    if (data.propertyLocation) list.push({ label: 'Ubicación', value: data.propertyLocation });
    if (data.propertyPrice) {
      list.push({ label: 'Precio Publicado', value: formatCurrency(data.propertyPrice, data.propertyCurrency || 'USD') });
    }
    if (data.assignedAdvisorName) {
      list.push({
        label: 'Asesor Asignado',
        value: `${data.assignedAdvisorName}${data.assignedAdvisorPhone ? ` (+${data.assignedAdvisorPhone})` : ''}`,
      });
    }
    if (data.fechaCita) list.push({ label: 'Fecha Solicitada', value: data.fechaCita });
    if (data.horaCita) list.push({ label: 'Horario / Franja', value: data.horaCita });
    list.push({
      label: 'Modalidad de Cita',
      value: data.modalidadCita === 'VIRTUAL_MEET' ? 'Videollamada Google Meet' : 'Visita Técnica Presencial en Sitio',
    });
  }

  // Forma de Pago / Adquisición y Condición de Aprobación
  if (data.formaPago === 'CONTADO') {
    list.push({
      label: 'Forma de Pago',
      value: '🟢 Compra de Contado (Fondos Propios / Listo para Aprobación)',
    });
    list.push({
      label: 'Condición de Agendamiento',
      value: '✅ Aceptación prioritaria expedita (sin trámite crediticio)',
    });
  } else if (data.formaPago === 'FINANCIAMIENTO_BANCARIO') {
    list.push({
      label: 'Forma de Pago',
      value: '🟡 Financiamiento Bancario (Crédito Hipotecario)',
    });
    list.push({
      label: '¿Crédito Pre-Aprobado?',
      value: data.creditoPreaprobado === 'SI' ? 'Sí, ya cuenta con carta de pre-aprobación' : 'No / En trámite inicial',
    });
    list.push({
      label: '¿Requiere Asesoría Bancaria?',
      value: data.requiereAsesoriaCredito ? 'Sí, solicita trámite con bancos aliados (BAC, BCR, BNCR, Scotiabank, Davivienda)' : 'No, lo gestiona por cuenta propia',
    });
    list.push({
      label: 'Condición de Agendamiento',
      value: '⏳ Sujeto a aprobación y revisión de precalificación previa por el asesor',
    });
  } else if (data.formaPago === 'ALQUILER' || data.esAlquiler) {
    list.push({
      label: 'Modalidad',
      value: '🔵 Alquiler / Renta Residencial o Comercial',
    });
    if (data.fechaEstimadaMudanza) {
      list.push({
        label: 'Fecha Estimada Mudanza',
        value: data.fechaEstimadaMudanza,
      });
    }
    list.push({
      label: 'Condición de Agendamiento',
      value: '⏳ Sujeto a revisión de perfil y requisitos de arrendamiento antes de visita',
    });
  }

  // 3. Notes / message
  if (data.mensaje && data.mensaje.trim()) {
    list.push({ label: 'Mensaje / Observaciones', value: data.mensaje.trim() });
  }

  // 4. Timestamp
  const now = new Date();
  list.push({
    label: 'Fecha y Hora de Registro',
    value: now.toLocaleString('es-CR', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
  });

  return list;
}

/**
 * Generates formatted WhatsApp text message for the agency contact number
 */
export function buildInquiryWhatsAppMessage(
  data: InboundInquiryData,
  agencyName: string,
  details: { label: string; value: string }[]
): string {
  let headerEmoji = '🚨';
  let title = 'NUEVO CONTACTO DESDE EL PORTAL WEB';

  switch (data.type) {
    case 'QUIERO_VENDER':
      headerEmoji = '🏡';
      title = 'NUEVA SOLICITUD: QUIERO VENDER MI PROPIEDAD';
      break;
    case 'QUIERO_RENTAR':
      headerEmoji = '🔑';
      title = 'NUEVA SOLICITUD: QUIERO PONER EN RENTA';
      break;
    case 'ASESORIA_INMOBILIARIA':
      headerEmoji = '📋';
      title = 'SOLICITUD DE ASESORÍA INMOBILIARIA ESPECIALIZADA';
      break;
    case 'QUIERO_COMPRAR':
      headerEmoji = '🎯';
      title = 'NUEVO CLIENTE COMPRADOR (REQUERIMIENTO)';
      break;
    case 'CONSULTA_PROPIEDAD':
      headerEmoji = '💬';
      title = `CONSULTA DE PROPIEDAD [REF: ${data.propertyRef || 'WEB'}]`;
      break;
    case 'AGENDAR_CITA':
      headerEmoji = '📅';
      title = `NUEVA CITA / VISITA AGENDADA [REF: ${data.propertyRef || 'WEB'}]`;
      break;
  }

  let text = `${headerEmoji} *ALERTA CRM - ${title}*\n`;
  text += `Estimado equipo de *${agencyName}*:\n\n`;
  text += `Se ha recibido un nuevo registro a través del portal público con los siguientes detalles:\n\n`;

  details.forEach((item) => {
    text += `▪️ *${item.label}:* ${item.value}\n`;
  });

  text += `\n*Información registrada de manera inmediata en el CRM de ${agencyName}.*`;
  return text;
}

/**
 * Generates an executive, styled HTML email for the agency inbox
 */
export function buildInquiryEmailHtml(
  data: InboundInquiryData,
  agencyName: string,
  details: { label: string; value: string }[]
): { subject: string; html: string; text: string } {
  let subjectPrefix = 'Nueva Solicitud Web';
  switch (data.type) {
    case 'QUIERO_VENDER':
      subjectPrefix = '🏡 Quiero Vender Propiedad';
      break;
    case 'QUIERO_RENTAR':
      subjectPrefix = '🔑 Quiero Poner en Renta';
      break;
    case 'ASESORIA_INMOBILIARIA':
      subjectPrefix = '📋 Solicitud de Asesoría';
      break;
    case 'QUIERO_COMPRAR':
      subjectPrefix = '🎯 Nuevo Requerimiento de Compra';
      break;
    case 'CONSULTA_PROPIEDAD':
      subjectPrefix = `💬 Consulta Inmueble ${data.propertyRef || ''}`;
      break;
    case 'AGENDAR_CITA':
      subjectPrefix = `📅 Cita / Visita Agendada ${data.propertyRef || ''}`;
      break;
  }

  const subject = `${subjectPrefix} - ${data.clientNombre} | ${agencyName}`;

  const rowsHtml = details
    .map(
      (item, idx) => `
    <tr style="background-color: ${idx % 2 === 0 ? '#f8fafc' : '#ffffff'};">
      <td style="padding: 10px 14px; font-weight: 600; color: #334155; font-size: 13px; border-bottom: 1px solid #e2e8f0; width: 38%;">
        ${item.label}
      </td>
      <td style="padding: 10px 14px; color: #0f172a; font-size: 13px; border-bottom: 1px solid #e2e8f0;">
        ${item.value}
      </td>
    </tr>`
    )
    .join('');

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.08); border: 1px solid #e2e8f0;">
    <!-- Header -->
    <tr>
      <td style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 24px; text-align: left; border-bottom: 3px solid #0284c7;">
        <span style="display: inline-block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; color: #38bdf8; font-weight: 700; margin-bottom: 4px;">
          ${agencyName} • Módulo de Notificaciones Inbound
        </span>
        <h1 style="color: #ffffff; font-size: 20px; font-weight: 700; margin: 0 0 4px 0;">
          ${subjectPrefix}
        </h1>
        <p style="color: #94a3b8; font-size: 13px; margin: 0;">
          Registro capturado y sincronizado en el CRM
        </p>
      </td>
    </tr>

    <!-- Main Body -->
    <tr>
      <td style="padding: 24px;">
        <p style="font-size: 14px; color: #334155; line-height: 1.5; margin: 0 0 16px 0;">
          Estimado equipo de <strong>${agencyName}</strong>, se ha recibido una nueva interacción desde la página web pública. A continuación se detallan los datos registrados:
        </p>

        <!-- Details Table -->
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 20px;">
          ${rowsHtml}
        </table>

        <!-- Actions -->
        <table width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td style="text-align: center; padding-top: 10px;">
              <a href="https://wa.me/${(data.clientTelefono || '').replace(/\D/g, '')}" style="display: inline-block; background-color: #16a34a; color: #ffffff; font-weight: 600; font-size: 13px; padding: 12px 22px; border-radius: 8px; text-decoration: none; margin-right: 8px;">
                Contactar Cliente por WhatsApp
              </a>
              ${
                data.clientEmail
                  ? `<a href="mailto:${data.clientEmail}" style="display: inline-block; background-color: #0284c7; color: #ffffff; font-weight: 600; font-size: 13px; padding: 12px 22px; border-radius: 8px; text-decoration: none;">
                Responder por Correo
              </a>`
                  : ''
              }
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="background-color: #f8fafc; padding: 16px 24px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b;">
        <p style="margin: 0 0 4px 0;">
          <strong>${agencyName}</strong> • Sistema Integral Inmobiliario y CRM
        </p>
        <p style="margin: 0;">
          Este mensaje fue generado automáticamente por la rutina de notificaciones del portal público.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
`;

  const text = details.map((item) => `${item.label}: ${item.value}`).join('\n');

  return { subject, html, text };
}

/**
 * Executes the complete notification routine:
 * 1. Formats detailed breakdown
 * 2. Generates WhatsApp URL for Identidad y Marca general number (+ assigned advisor if applicable)
 * 3. Formats HTML and Plain text email
 * 4. Calls backend API to record / dispatch email
 * 5. Registers client automatically in CRM Directorio de Clientes
 * 6. If it is an appointment, registers event in CRM Calendar
 * 7. Caches inbound notification record locally and in Firestore
 */
export async function executeInboundNotificationRoutine(
  data: InboundInquiryData
): Promise<InboundNotificationRoutineResult> {
  const settings = getLocalAgencySettings();
  const agencyName = settings.agencyName || 'Terravia Inmobiliaria';
  const generalWhatsapp = (settings.generalWhatsapp || '50670255586').replace(/\D/g, '') || '50670255586';
  const recipientEmail = settings.contactEmail || 'contacto@inmobiliaria.cr';

  const notificationId = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const timestamp = new Date().toISOString();

  // 1. Build structured list of details
  const detailsSummary = buildInquiryDetailsList(data);

  // 2. Format WhatsApp Message
  const waMessage = buildInquiryWhatsAppMessage(data, agencyName, detailsSummary);
  const agencyWhatsappUrl = `https://wa.me/${generalWhatsapp}?text=${encodeURIComponent(waMessage)}`;

  // Optional: Assigned advisor direct WhatsApp URL
  let advisorWhatsappNumber: string | undefined;
  let advisorWhatsappUrl: string | undefined;
  if (data.assignedAdvisorPhone) {
    const cleanAdvisorPhone = data.assignedAdvisorPhone.replace(/\D/g, '');
    if (cleanAdvisorPhone) {
      advisorWhatsappNumber = cleanAdvisorPhone;
      advisorWhatsappUrl = `https://wa.me/${cleanAdvisorPhone}?text=${encodeURIComponent(waMessage)}`;
    }
  }

  // 3. Format Email
  const { subject, html, text } = buildInquiryEmailHtml(data, agencyName, detailsSummary);
  const mailtoUrl = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(text)}`;

  // 4. Register client in CRM Client Directory
  try {
    let clientCategory: any = 'CLIENTE_COMPRADOR';
    if (data.type === 'QUIERO_VENDER') clientCategory = 'PROPIETARIO_VENDIENDO';
    else if (data.type === 'QUIERO_RENTAR') clientCategory = 'PROPIETARIO_ALQUILER';
    else if (data.type === 'ASESORIA_INMOBILIARIA') clientCategory = 'PROPIETARIO_VENDIENDO';

    const isAppointment = data.type === 'AGENDAR_CITA';
    const isSeller = data.type === 'QUIERO_VENDER' || data.type === 'ASESORIA_INMOBILIARIA';
    const isRental = data.type === 'QUIERO_RENTAR';

    const clientRecordData = {
      nombre: data.clientNombre,
      telefono: data.clientTelefono,
      email: data.clientEmail || '',
      categoria: clientCategory,
      tipoPropiedad: (data.tipoPropiedad as any) || 'Casa',
      presupuesto: data.presupuesto || data.propertyPrice || 0,
      moneda: (data.moneda === 'CRC' ? 'CRC' : 'USD') as 'USD' | 'CRC',
      zonaDeseada: data.ubicacion || data.propertyLocation || 'Costa Rica',
      habitacionesReq: data.habitacionesReq || 0,
      banosReq: 0,
      areaConstruccionReq: data.construccionM2 || 0,
      estadoSeguimiento: 'ACTIVO' as const,
      canalOrigen: 'WHATSAPP' as const,
      asesorResponsable: data.assignedAdvisorName || 'Director Inmobiliario',
      propertyId: data.propertyRef,
      propertyTitle: data.propertyTitle,
      propertyRef: data.propertyRef,
      propertyLocation: data.propertyLocation,
      // Clasificación de temperatura automática
      temperaturaCliente: 'CALIENTE' as const,
      temperaturaCompra: !isSeller && !isRental ? ('CALIENTE' as const) : null,
      temperaturaVenta: isSeller ? ('CALIENTE' as const) : null,
      temperaturaAlquiler: isRental ? ('CALIENTE' as const) : null,
      // Prioridad recomendada automáticamente
      prioridadNivel: isAppointment ? ('CRITICA' as const) : ('ALTA' as const),
      prioridadScore: isAppointment ? 96 : 88,
      prioridadRecomendacion: isAppointment
        ? data.formaPago === 'CONTADO'
          ? '🔥 PRIORIDAD CRÍTICA (CONTADO): Cita solicitada con fondos propios listos. Aprobación expedita.'
          : '⭐ ALTA PRIORIDAD: Cita solicitada con financiamiento/alquiler. Validar perfil y requisitos antes de confirmar.'
        : '⭐ ALTA PRIORIDAD: Consulta directa entrante. Responder por WhatsApp con ficha y disponibilidad.',
      notas: `[${data.type}]: ${
        data.formaPago === 'CONTADO'
          ? 'Forma de pago: Compra de Contado (Fondos Propios directos).'
          : data.formaPago === 'FINANCIAMIENTO_BANCARIO'
          ? `Forma de pago: Financiamiento Bancario. Pre-Aprobado: ${data.creditoPreaprobado || 'No/Trámite'}. Requiere trámite con bancos aliados: ${data.requiereAsesoriaCredito ? 'Sí' : 'No'}.`
          : 'Modalidad: Alquiler / Arrendamiento.'
      } ${data.mensaje || ''}. Ubicación: ${data.ubicacion || data.propertyLocation || 'N/A'}.`,
    };

    const newClient = await addClientRecord(clientRecordData);

    // Save as WhatsApp conversation record linked to the contact
    try {
      const waConv: WhatsAppCapturedConversation = {
        id: `wa-inbound-${Date.now()}`,
        clientId: newClient.id,
        clientNombre: data.clientNombre,
        clientTelefono: data.clientTelefono,
        clientEmail: data.clientEmail || '',
        agencyWhatsappNumber: generalWhatsapp,
        agencyAdvisorName: data.assignedAdvisorName || 'Director Inmobiliario',
        fechaCaptura: new Date().toISOString(),
        ultimaActualizacion: new Date().toISOString(),
        origen: 'CLICK_DIRECTO_WEB',
        propertyRef: data.propertyRef,
        propertyTitle: data.propertyTitle,
        estadoCrm: 'CAPTURADO',
        mensajes: [
          {
            id: `msg-${Date.now()}-1`,
            remitente: 'CLIENTE',
            texto: `${data.type}: ${data.propertyTitle ? `Consulta sobre [${data.propertyRef || ''}] ${data.propertyTitle}. ` : ''}${data.mensaje || ''} (Pago: ${data.formaPago || 'A convenir'})`,
            timestamp: new Date().toISOString(),
          },
        ],
        extraccion: {
          intencion: isSeller ? 'VENTA' : isRental ? 'ALQUILER' : 'COMPRA',
          intencionLabel: isSeller ? 'Cliente Propietario Vendedor' : isRental ? 'Cliente Buscando Renta' : 'Cliente Comprador Urgente',
          presupuestoCompra: !isSeller && !isRental ? (data.presupuesto || data.propertyPrice || null) : null,
          presupuestoAlquiler: isRental ? (data.presupuesto || null) : null,
          precioVentaPrevisto: isSeller ? (data.presupuesto || data.propertyPrice || null) : null,
          moneda: data.moneda === 'CRC' ? 'CRC' : 'USD',
          tipoPropiedad: (data.tipoPropiedad as any) || 'Casa',
          ubicacion: data.ubicacion || data.propertyLocation || 'Costa Rica',
          detallesClave: {
            habitaciones: data.habitacionesReq || 0,
            formaPagoOFinanciamiento: data.formaPago || 'A evaluar',
            datosParaPublicacionOBusqueda: data.mensaje || data.propertyTitle || '',
          },
          resumenEjecutivo: `Notificación entrante [${data.type}] enviada directamente al WhatsApp oficial por ${data.clientNombre}.`,
          temperatura: {
            global: 'CALIENTE',
            paraCompra: !isSeller && !isRental ? 'CALIENTE' : null,
            paraVenta: isSeller ? 'CALIENTE' : null,
            paraAlquiler: isRental ? 'CALIENTE' : null,
            justificacion: 'Interacción directa con solicitud de asesoría inmobiliaria formal desde el portal.',
          },
          prioridad: {
            nivel: isAppointment ? 'CRITICA' : 'ALTA',
            score: isAppointment ? 96 : 88,
            recomendacion: isAppointment ? '🔥 PRIORIDAD CRÍTICA: Confirmar cita inmediatamente' : '⭐ ALTA PRIORIDAD: Contactar por WhatsApp de inmediato',
            motivos: ['Mensaje directo recibido en WhatsApp oficial', 'Lead activo en tiempo real'],
            accionSugerida: 'Abrir chat y coordinar seguimiento.',
          },
        },
      };
      await saveWhatsAppConversation(waConv);
    } catch (waErr) {
      console.warn('[NotificationRoutine] Error saving WhatsApp record:', waErr);
    }
  } catch (err) {
    console.warn('[NotificationRoutine] Error saving to client directory:', err);
  }

  // 5. If it's a scheduled appointment/showing, register event into CRM Calendar
  if (data.type === 'AGENDAR_CITA') {
    try {
      const eventDate = data.fechaCita || new Date(Date.now() + 86400000).toISOString().split('T')[0];
      const horaParts = (data.horaCita || '10:00').split(' - ');
      const horaInicio = horaParts[0] || '10:00';
      const horaFin = horaParts[1] || '11:00';

      let condicionTag = '[🟡 REVISIÓN PENDIENTE]';
      if (data.formaPago === 'CONTADO') {
        condicionTag = '[🟢 CONTADO - LISTO PARA APROBAR]';
      } else if (data.formaPago === 'FINANCIAMIENTO_BANCARIO') {
        condicionTag = data.creditoPreaprobado === 'SI'
          ? '[🟡 CRÉDITO PRE-APROBADO - REVISAR]'
          : '[🟡 FINANCIAMIENTO - REQUIERE ASESORÍA]';
      } else if (data.formaPago === 'ALQUILER' || data.esAlquiler) {
        condicionTag = '[🔵 ALQUILER - REVISAR REQUISITOS]';
      }

      await saveCalendarEvent({
        clientNombre: data.clientNombre,
        clientTelefono: data.clientTelefono,
        clientEmail: data.clientEmail || '',
        tipoEvento: data.modalidadCita === 'VIRTUAL_MEET' ? 'GOOGLE_MEET' : 'VISITA_PROPIEDAD',
        titulo: `${condicionTag} Visita ${data.propertyRef ? `[${data.propertyRef}] ` : ''}${data.propertyTitle || 'Propiedad'}`,
        descripcion: `Solicitud de Visita Web (Pendiente de Confirmación).\nCondición: ${condicionTag}\nModalidad: ${
          data.modalidadCita === 'VIRTUAL_MEET' ? 'Virtual (Meet)' : 'Presencial en sitio'
        }.\nAsesor: ${data.assignedAdvisorName || 'Por asignar'}.\nDetalle Financiero: ${
          data.formaPago === 'CONTADO'
            ? 'Compra de Contado (Fondos Propios directos)'
            : data.formaPago === 'FINANCIAMIENTO_BANCARIO'
            ? `Financiamiento Bancario. Pre-Aprobado: ${data.creditoPreaprobado || 'No/Trámite'}. Trámite bancos aliados: ${data.requiereAsesoriaCredito ? 'Sí' : 'No'}`
            : 'Alquiler'
        }.\nComentarios: ${data.mensaje || 'Ninguno'}`,
        fecha: eventDate,
        horaInicio,
        horaFin,
        estado: 'PENDIENTE',
        lugar: data.propertyLocation || 'Por coordinar con el asesor',
        propertyRef: data.propertyRef,
        propertyTitle: data.propertyTitle,
        creadoEl: new Date().toISOString(),
      });
    } catch (err) {
      console.warn('[NotificationRoutine] Error saving calendar event:', err);
    }
  }

  // 6. Save Inbound Notification Record locally and to Firestore
  const fullNotificationRecord = {
    id: notificationId,
    timestamp,
    type: data.type,
    clientNombre: data.clientNombre,
    clientTelefono: data.clientTelefono,
    clientEmail: data.clientEmail || '',
    agencyName,
    generalWhatsapp,
    recipientEmail,
    subject,
    detailsSummary,
    status: 'NUEVA',
    data,
  };

  try {
    const existingRaw = localStorage.getItem(INBOUND_STORAGE_KEY);
    const existingList = existingRaw ? JSON.parse(existingRaw) : [];
    localStorage.setItem(INBOUND_STORAGE_KEY, JSON.stringify([fullNotificationRecord, ...existingList.slice(0, 99)]));
    window.dispatchEvent(new CustomEvent('inbound_notification_received', { detail: fullNotificationRecord }));
  } catch (err) {
    console.warn('[NotificationRoutine] Error caching inbound record locally:', err);
  }

  try {
    const docRef = doc(db, 'notificaciones_inbound', notificationId);
    const sanitized = cleanFirestoreData(fullNotificationRecord);
    await setDoc(docRef, sanitized, { merge: true });
  } catch (err) {
    console.warn('[NotificationRoutine] Error saving inbound record to Firestore:', err);
  }

  // 7. Dispatch to server-side notification endpoint (Express /api/notifications/inbound)
  let emailSent = false;
  try {
    const resp = await fetch('/api/notifications/inbound', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        notificationId,
        recipientEmail,
        generalWhatsapp,
        subject,
        html,
        text,
        data,
        detailsSummary,
      }),
    });
    if (resp.ok) {
      const resJson = await resp.json();
      emailSent = Boolean(resJson.emailSent);
    }
  } catch (err) {
    console.warn('[NotificationRoutine] Server dispatch error (continuing with client routine):', err);
  }

  return {
    id: notificationId,
    success: true,
    emailSent,
    recipientEmail,
    emailSubject: subject,
    emailHtml: html,
    emailText: text,
    mailtoUrl,
    agencyWhatsappNumber: generalWhatsapp,
    agencyWhatsappUrl,
    advisorWhatsappNumber,
    advisorWhatsappUrl,
    summaryTitle: subject,
    detailsSummary,
  };
}

/**
 * Borrado en cascada de notificaciones entrantes asociadas a un cliente
 */
export function deleteCascadeInboundNotificationsForClient(clientInfo?: { telefono?: string; email?: string }): void {
  try {
    const raw = localStorage.getItem(INBOUND_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;

    const cleanPhone = clientInfo?.telefono ? clientInfo.telefono.replace(/[^\d]/g, '') : '';
    const cleanEmail = clientInfo?.email ? clientInfo.email.trim().toLowerCase() : '';

    const remaining = parsed.filter((item: any) => {
      const itemPhone = item?.clientTelefono ? item.clientTelefono.replace(/[^\d]/g, '') : '';
      const itemEmail = item?.clientEmail ? item.clientEmail.trim().toLowerCase() : '';
      if (cleanPhone && itemPhone && (itemPhone === cleanPhone || itemPhone.endsWith(cleanPhone))) return false;
      if (cleanEmail && itemEmail && itemEmail === cleanEmail) return false;
      return true;
    });

    localStorage.setItem(INBOUND_STORAGE_KEY, JSON.stringify(remaining));
  } catch (e) {
    console.warn('Error in deleteCascadeInboundNotificationsForClient:', e);
  }
}

/**
 * Limpieza de todas las notificaciones entrantes (al vaciar directorio)
 */
export function clearAllInboundNotifications(): void {
  try {
    localStorage.removeItem(INBOUND_STORAGE_KEY);
  } catch (e) {
    console.warn('Error in clearAllInboundNotifications:', e);
  }
}
