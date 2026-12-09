import { Property } from '../types';

export interface AdvisorEmailConfig {
  isConfigured: boolean;
  email: string;
  senderName: string;
  verified: boolean;
  lastVerified?: string;
}

export interface SentEmailLog {
  id: string;
  from: string;
  to: string;
  clientName?: string;
  subject: string;
  propertyRef?: string;
  propertyTitle?: string;
  type: 'FICHA_PROPIEDAD' | 'DOSSIER_CMA' | 'EXPEDIENTE_LEGAL' | 'GENERAL';
  date: string;
  status: 'SENT' | 'FAILED';
  error?: string;
}

export interface SendEmailPayload {
  fromEmail?: string;
  to: string;
  clientName?: string;
  subject: string;
  html: string;
  text?: string;
  propertyRef?: string;
  propertyTitle?: string;
  type?: 'FICHA_PROPIEDAD' | 'DOSSIER_CMA' | 'EXPEDIENTE_LEGAL' | 'GENERAL';
}

export async function getAdvisorEmailConfig(email: string): Promise<AdvisorEmailConfig> {
  try {
    const res = await fetch(`/api/email/config?email=${encodeURIComponent(email)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('[EmailService] Error obteniendo config de correo:', err);
    return {
      isConfigured: false,
      email,
      senderName: '',
      verified: false,
    };
  }
}

export async function saveAdvisorEmailConfig(
  email: string,
  appPassword: string,
  senderName?: string
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch('/api/email/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, appPassword, senderName }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error de conexión con el servidor.' };
  }
}

export async function disconnectAdvisorEmail(
  email: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch('/api/email/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false };
  }
}

export async function sendAdvisorEmail(
  payload: SendEmailPayload
): Promise<{ success: boolean; message?: string; error?: string; log?: SentEmailLog }> {
  try {
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || 'No se pudo enviar el correo.' };
  }
}

export async function getSentEmailHistory(email: string): Promise<SentEmailLog[]> {
  try {
    const res = await fetch(`/api/email/history?email=${encodeURIComponent(email)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('[EmailService] Error obteniendo historial:', err);
    return [];
  }
}

/**
 * Genera plantilla HTML formal y responsive para envío de Ficha de Propiedad
 */
export function generatePropertyEmailHtml(
  property: Property,
  advisor: { name: string; email?: string; phoneWhatsapp?: string; role?: string; photoUrl?: string },
  agency: { agencyName?: string; logoUrl?: string; customDomain?: string },
  personalNote?: string
): string {
  const brandName = agency.agencyName || 'Berman Bienes Raíces';
  const advisorName = advisor.name || 'Director Inmobiliario';
  const advisorRole = advisor.role || 'Asesor Inmobiliario';
  const advisorPhone = advisor.phoneWhatsapp || '+506 7025-5586';
  const advisorEmail = advisor.email || '';
  const priceUsd = property.priceUsd ? `$${property.priceUsd.toLocaleString()} USD` : 'A consultar';
  const priceCrc = property.priceCrc ? `₡${property.priceCrc.toLocaleString()} CRC` : '';
  const propertyUrl = agency.customDomain
    ? `https://${agency.customDomain}/#prop-${property.id}`
    : `https://bermanbienesraices.com/#prop-${property.id}`;

  const cleanPhoto = property.imageUrl || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${property.title} - ${brandName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0F172A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #F8FAFC;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0F172A; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 620px; background-color: #0A0A0A; border-radius: 18px; border: 1px solid rgba(212, 175, 55, 0.35); overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
          
          <!-- Encabezado de Marca -->
          <tr>
            <td style="background: linear-gradient(135deg, #18150D 0%, #0A0A0A 100%); padding: 24px 28px; border-bottom: 1px solid rgba(212, 175, 55, 0.25);">
              <table role="presentation" width="100%">
                <tr>
                  <td>
                    <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #D4AF37; font-weight: 700; display: block; margin-bottom: 4px;">FICHA TÉCNICA INMOBILIARIA OFICIAL</span>
                    <h1 style="margin: 0; font-size: 22px; color: #FFFFFF; font-weight: 700;">${brandName}</h1>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; background-color: rgba(212, 175, 55, 0.15); color: #D4AF37; border: 1px solid rgba(212, 175, 55, 0.4); padding: 5px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; font-family: monospace;">
                      REF: ${property.ref}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Mensaje Personalizado del Asesor (si existe) -->
          ${personalNote ? `
          <tr>
            <td style="padding: 20px 28px 8px 28px; background-color: #121212; border-bottom: 1px solid rgba(255,255,255,0.06);">
              <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #E2E8F0; font-style: italic;">
                "${personalNote.replace(/\n/g, '<br>')}"
              </p>
            </td>
          </tr>
          ` : ''}

          <!-- Foto Principal de Portada -->
          <tr>
            <td style="padding: 0; position: relative;">
              <img src="${cleanPhoto}" alt="${property.title}" style="width: 100%; max-height: 320px; object-fit: cover; display: block; border-bottom: 2px solid #D4AF37;">
            </td>
          </tr>

          <!-- Datos Principales y Precio -->
          <tr>
            <td style="padding: 24px 28px;">
              <span style="font-size: 12px; text-transform: uppercase; color: #94A3B8; font-weight: 600; letter-spacing: 1px;">
                ${property.category || 'Inmueble Residencial'} • ${property.location}
              </span>
              <h2 style="margin: 8px 0 16px 0; font-size: 20px; color: #FFFFFF; line-height: 1.35;">
                ${property.title}
              </h2>

              <!-- Cuadro de Precio -->
              <table role="presentation" width="100%" style="background: linear-gradient(135deg, rgba(212, 175, 55, 0.12) 0%, rgba(212, 175, 55, 0.04) 100%); border: 1px solid rgba(212, 175, 55, 0.3); border-radius: 12px; margin-bottom: 20px;">
                <tr>
                  <td style="padding: 16px 20px;">
                    <span style="font-size: 11px; color: #D4AF37; text-transform: uppercase; font-weight: 700; display: block;">PRECIO DE VENTA OFICIAL</span>
                    <div style="font-size: 26px; font-weight: 800; color: #FFFFFF; margin-top: 2px;">
                      ${priceUsd}
                      ${priceCrc ? `<span style="font-size: 13px; font-weight: 400; color: #94A3B8; margin-left: 8px;">(≈ ${priceCrc})</span>` : ''}
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Atributos Físicos -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
                <tr>
                  ${property.lotM2 ? `
                  <td style="padding: 8px 12px; background-color: #171717; border-radius: 8px; text-align: center; border: 1px solid rgba(255,255,255,0.08);">
                    <span style="font-size: 10px; color: #94A3B8; display: block;">TERRENO</span>
                    <strong style="font-size: 14px; color: #FFFFFF;">${property.lotM2} m²</strong>
                  </td>
                  <td width="8"></td>
                  ` : ''}
                  ${property.constructionM2 ? `
                  <td style="padding: 8px 12px; background-color: #171717; border-radius: 8px; text-align: center; border: 1px solid rgba(255,255,255,0.08);">
                    <span style="font-size: 10px; color: #94A3B8; display: block;">CONSTRUCCIÓN</span>
                    <strong style="font-size: 14px; color: #FFFFFF;">${property.constructionM2} m²</strong>
                  </td>
                  <td width="8"></td>
                  ` : ''}
                  ${property.bedrooms ? `
                  <td style="padding: 8px 12px; background-color: #171717; border-radius: 8px; text-align: center; border: 1px solid rgba(255,255,255,0.08);">
                    <span style="font-size: 10px; color: #94A3B8; display: block;">HABITACIONES</span>
                    <strong style="font-size: 14px; color: #FFFFFF;">${property.bedrooms}</strong>
                  </td>
                  <td width="8"></td>
                  ` : ''}
                  ${property.bathrooms ? `
                  <td style="padding: 8px 12px; background-color: #171717; border-radius: 8px; text-align: center; border: 1px solid rgba(255,255,255,0.08);">
                    <span style="font-size: 10px; color: #94A3B8; display: block;">BAÑOS</span>
                    <strong style="font-size: 14px; color: #FFFFFF;">${property.bathrooms}</strong>
                  </td>
                  ` : ''}
                </tr>
              </table>

              <!-- Descripción -->
              ${property.description ? `
              <div style="background-color: #121212; padding: 16px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.06); margin-bottom: 22px;">
                <h4 style="margin: 0 0 8px 0; font-size: 12px; color: #D4AF37; text-transform: uppercase;">Resumen Descriptivo:</h4>
                <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #CBD5E1;">
                  ${property.description.length > 320 ? property.description.slice(0, 320) + '...' : property.description}
                </p>
              </div>
              ` : ''}

              <!-- Botón Ver Ficha Completa -->
              <table role="presentation" width="100%">
                <tr>
                  <td align="center">
                    <a href="${propertyUrl}" target="_blank" style="display: inline-block; background: linear-gradient(135deg, #D4AF37 0%, #E5C158 100%); color: #000000; font-weight: 800; font-size: 14px; padding: 14px 28px; border-radius: 10px; text-decoration: none; box-shadow: 0 4px 15px rgba(212,175,55,0.35);">
                      Ver Ficha Técnica Completa & Fotos →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Firma del Asesor -->
          <tr>
            <td style="background-color: #050505; padding: 22px 28px; border-top: 1px solid rgba(255,255,255,0.1);">
              <table role="presentation" width="100%">
                <tr>
                  <td>
                    <strong style="font-size: 15px; color: #FFFFFF; display: block;">${advisorName}</strong>
                    <span style="font-size: 12px; color: #94A3B8; display: block; margin-top: 2px;">${advisorRole} • ${brandName}</span>
                    <div style="margin-top: 8px; font-size: 12px; color: #CBD5E1;">
                      <span>WhatsApp / Tel: <strong style="color: #00FF88;">${advisorPhone}</strong></span>
                      ${advisorEmail ? `<span style="margin-left: 12px; color: #94A3B8;">${advisorEmail}</span>` : ''}
                    </div>
                  </td>
                  <td align="right">
                    <a href="https://wa.me/${advisorPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hola ${advisorName}, le escribo respecto al correo de la propiedad ${property.ref}`)}" target="_blank" style="display: inline-block; background-color: #25D366; color: #FFFFFF; font-weight: 700; font-size: 12px; padding: 8px 16px; border-radius: 8px; text-decoration: none;">
                      Escribir por WhatsApp
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
