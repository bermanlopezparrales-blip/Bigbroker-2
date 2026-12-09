import QRCode from 'qrcode';
import { AgentProfile, AgencySettings } from '../types';

/**
 * Normaliza un texto para convertirlo en un slug limpio para URL
 * Ej: "Silvia Mora Rivel" -> "silvia-mora-rivel"
 */
export function slugify(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .normalize('NFD') // Quitar tildes
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');
}

/**
 * Obtiene el slug identificador único para la URL de la tarjeta del asesor
 */
export function getAgentSlug(agent: AgentProfile): string {
  if (agent.slug && agent.slug.trim()) {
    return slugify(agent.slug.trim());
  }
  return slugify(agent.name || agent.id);
}

/**
 * Busca un asesor en la lista por ID, por slug o por coincidencia de nombre
 */
export function findAgentByQuery(agents: AgentProfile[], query: string): AgentProfile | undefined {
  if (!query || !Array.isArray(agents)) return undefined;
  const cleanQuery = query.toLowerCase().trim();
  const slugQuery = slugify(cleanQuery);

  // 1. Coincidencia exacta por ID
  let match = agents.find((a) => a.id.toLowerCase() === cleanQuery);
  if (match) return match;

  // 2. Coincidencia por slug configurado o calculado
  match = agents.find((a) => getAgentSlug(a) === slugQuery);
  if (match) return match;

  // 3. Coincidencia parcial por nombre
  match = agents.find((a) => slugify(a.name) === slugQuery || a.name.toLowerCase().includes(cleanQuery));
  if (match) return match;

  // 4. Coincidencia por ID parcial
  return agents.find((a) => a.id.toLowerCase().includes(cleanQuery));
}

/**
 * Genera la URL pública absoluta para compartir la tarjeta del asesor
 * Optimizado para WhatsApp, redes sociales y Open Graph preview
 */
export function getAgentCardUrl(agent: AgentProfile, settings?: AgencySettings): string {
  if (typeof window === 'undefined') return '';
  const slug = getAgentSlug(agent);

  // Intentar leer settings desde localStorage si no fue provisto
  let effectiveSettings = settings;
  if (!effectiveSettings) {
    try {
      const saved = localStorage.getItem('bbr_agency_settings_v1');
      if (saved) effectiveSettings = JSON.parse(saved);
    } catch {}
  }

  let domain = '';
  const currentHost = window.location.hostname || '';
  const currentPort = window.location.port ? `:${window.location.port}` : '';
  const isIpHost = currentHost && /^\d+\.\d+\.\d+\.\d+$/.test(currentHost);

  // 1. Dominio personalizado oficial configurado y activo
  if (effectiveSettings?.customDomain && effectiveSettings?.domainStatus === 'connected') {
    const cd = effectiveSettings.customDomain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (cd && !/^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(cd)) {
      domain = `https://${cd}`;
    }
  }

  // 2. Si el usuario navega por un dominio web real registrado
  if (!domain && currentHost && !isIpHost && !currentHost.includes('localhost') && !currentHost.includes('127.0.0.1') && !currentHost.includes('ais-dev')) {
    domain = `${window.location.protocol}//${currentHost}${currentPort}`;
  }

  // 3. Si se accede por IP pública (ej: 34.63.120.172:3003) -> Usar wildcard nip.io para que WhatsApp active el preview de Open Graph y reconozca el enlace
  if (!domain && isIpHost) {
    domain = `http://${currentHost}.nip.io${currentPort}`;
  }

  // 4. Localhost en desarrollo
  if (!domain && (currentHost.includes('localhost') || currentHost.includes('127.0.0.1'))) {
    domain = `${window.location.protocol}//${currentHost}${currentPort}`;
  }

  // 5. Fallback final
  if (!domain) {
    domain = window.location.origin || 'http://34.63.120.172.nip.io:3003';
  }

  return `${domain}/?asesor=${encodeURIComponent(slug)}`;
}

/**
 * Convierte la foto de perfil del asesor a un objeto File para Web Share API
 */
export async function getAgentPhotoFile(agent: AgentProfile): Promise<File | null> {
  const photoUrl = agent.photoUrl || agent.avatarUrl;
  if (!photoUrl || typeof window === 'undefined') return null;

  try {
    const slug = getAgentSlug(agent);
    if (photoUrl.startsWith('data:image/')) {
      const parts = photoUrl.split(',');
      const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
      const bstr = atob(parts[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      const blob = new Blob([u8arr], { type: mime });
      const ext = mime.includes('png') ? 'png' : 'jpg';
      return new File([blob], `${slug}-perfil.${ext}`, { type: mime });
    }

    const fetchUrl = photoUrl.startsWith('http') && !photoUrl.includes(window.location.host)
      ? `/api/proxy-image?url=${encodeURIComponent(photoUrl)}`
      : photoUrl;

    const res = await fetch(fetchUrl);
    if (res.ok) {
      const blob = await res.blob();
      const ext = blob.type.includes('png') ? 'png' : 'jpg';
      return new File([blob], `${slug}-perfil.${ext}`, { type: blob.type || 'image/jpeg' });
    }
  } catch (err) {
    console.warn('No se pudo convertir foto del asesor a archivo:', err);
  }
  return null;
}

/**
 * Construye el contenido del archivo vCard 3.0 estándar compatible con iOS y Android
 */
export function buildVCardString(agent: AgentProfile, settings?: AgencySettings): string {
  const agencyName = settings?.agencyName || 'BrokerFlow Inmobiliaria';
  const cleanPhone = (agent.phoneWhatsapp || agent.phone || '50670255586').replace(/\D/g, '');
  const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`;
  const cardUrl = getAgentCardUrl(agent, settings);

  // Separar nombre y apellido
  const nameParts = (agent.name || 'Asesor Inmobiliario').trim().split(/\s+/);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ') || '';

  // Limpiar descripción de saltos de línea para vCard
  const sanitizedDesc = (agent.description || '').replace(/\r?\n/g, ' ').slice(0, 300);
  const officeAddress = agent.officeAddress || 'San José, Costa Rica';

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N;CHARSET=UTF-8:${lastName};${firstName};;;`,
    `FN;CHARSET=UTF-8:${agent.name}`,
    `ORG;CHARSET=UTF-8:${agencyName}`,
    `TITLE;CHARSET=UTF-8:${agent.role || 'Asesor Inmobiliario'}`,
    `ROLE;CHARSET=UTF-8:${agent.department || 'Dirección de Ventas & Corretaje'}`,
    `TEL;TYPE=CELL,VOICE,pref:${formattedPhone}`,
  ];

  if (agent.email) {
    lines.push(`EMAIL;TYPE=WORK,INTERNET:${agent.email.trim()}`);
  }

  if (cardUrl) {
    lines.push(`URL;TYPE=WORK:${cardUrl}`);
  }

  if (sanitizedDesc) {
    lines.push(`NOTE;CHARSET=UTF-8:${sanitizedDesc}`);
  }

  lines.push(`ADR;TYPE=WORK;CHARSET=UTF-8:;;${officeAddress};San José;;;Costa Rica`);

  if (agent.photoUrl && agent.photoUrl.startsWith('http')) {
    lines.push(`PHOTO;VALUE=URI:${agent.photoUrl}`);
  }

  lines.push('END:VCARD');

  return lines.join('\r\n');
}

/**
 * Descarga directamente el archivo .vcf al dispositivo del usuario
 */
export function downloadVCardFile(agent: AgentProfile, settings?: AgencySettings): void {
  if (typeof window === 'undefined') return;
  const vcardContent = buildVCardString(agent, settings);
  const blob = new Blob([vcardContent], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const filename = `${getAgentSlug(agent)}.vcf`;
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Genera mensajes pre-redactados para compartir la tarjeta por WhatsApp y correo
 */
export function generateAgentShareMessages(agent: AgentProfile, settings?: AgencySettings) {
  const agencyName = settings?.agencyName || 'BrokerFlow Inmobiliaria';
  const cardUrl = getAgentCardUrl(agent, settings);
  const cleanPhone = (agent.phoneWhatsapp || agent.phone || '').replace(/\D/g, '');

  const whatsappMessage =
    `*${agent.name}* | ${agent.role || 'Asesor Inmobiliario'}\n` +
    `*${agencyName}*\n\n` +
    `Hola, te comparto mi tarjeta digital de presentación profesional.\n\n` +
    `📸 *Haz clic en el enlace para abrir mi perfil interactivo, ver mi foto y explorar mis propiedades asociadas:*\n` +
    `👉 ${cardUrl}\n\n` +
    `📱 *Contacto Directo:*\n` +
    `• WhatsApp: +${cleanPhone}\n` +
    (agent.email ? `• Correo: ${agent.email}\n` : '') +
    `\n_Desde el enlace puedes guardar mi contacto directamente en tu celular o consultar sobre cualquier inmueble disponible._`;

  const emailSubject = `Tarjeta de Contacto Profesional - ${agent.name} (${agencyName})`;
  const emailBody = `Hola,\n\nTe comparto la tarjeta digital interactiva de ${agent.name}, ${agent.role} en ${agencyName}.\n\nPuedes agregar el contacto a tu teléfono y ver mi catálogo de propiedades asociadas en el siguiente enlace:\n${cardUrl}\n\nSaludos cordiales,\n${agent.name}\n${agencyName}`;

  return {
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`,
    directAgentWhatsappUrl: `https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hola ${agent.name}, vi tu tarjeta digital y me gustaría hacerte una consulta.`)}`,
    emailUrl: `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`,
    whatsappMessage,
    emailSubject,
    emailBody,
    cardUrl,
  };
}

/**
 * Genera el Código QR como Data URL (PNG) a partir de la URL de la tarjeta
 */
export async function generateAgentQrDataUrl(url: string): Promise<string> {
  try {
    return await QRCode.toDataURL(url, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#0F2F3A', // Color institucional verde oscuro / teal elegante
        light: '#FFFFFF',
      },
    });
  } catch (error) {
    console.error('Error generando QR de tarjeta digital:', error);
    return '';
  }
}
