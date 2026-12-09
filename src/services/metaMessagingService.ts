import { ClientRecord, LeadConversationMessage, MetaIntegrationConfig } from '../types';

export function getInstanceBrandSlug(agencyName?: string, domain?: string): string {
  const cleanName = (agencyName || '').toLowerCase();
  const cleanDomain = (domain || (typeof window !== 'undefined' ? window.location.hostname : '')).toLowerCase();

  if (cleanName.includes('berman') || cleanDomain.includes('berman')) return 'berman';
  if (cleanName.includes('prosperidad') || cleanDomain.includes('prosperidad')) return 'prosperidad';
  if (cleanName.includes('terravia') || cleanDomain.includes('terravia')) return 'terravia';
  if (cleanName.includes('bigbroker') || cleanDomain.includes('bigbroker')) return 'bigbroker';

  const fromName = cleanName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  return fromName || 'brokerflow';
}

export function getDefaultVerifyTokenForInstance(agencyName?: string, domain?: string): string {
  const slug = getInstanceBrandSlug(agencyName, domain);
  return `${slug}_secret_verify_token_2026`;
}

const META_CONFIG_KEY = 'terravia_meta_integration_config_v1';
const CONVERSATIONS_KEY = 'terravia_conversations_log_v1';

export const DEFAULT_META_CONFIG: MetaIntegrationConfig = {
  webhookVerifyToken: 'brokerflow_secreto_crm_123',
  webhookEndpointUrl: typeof window !== 'undefined' ? `${window.location.origin}/api/webhook/meta` : 'https://brokerflow.app/api/webhook/meta',
  whatsappPhoneNumberId: '',
  whatsappBusinessAccountId: '',
  whatsappAccessToken: '',
  facebookPageId: '',
  facebookPageAccessToken: '',
  facebookAppId: '',
  marketplaceAutoLead: true,
  notificacionesSonoras: true,
  notificacionesPush: true,
};

export function getMetaConfig(agencyName?: string, domain?: string): MetaIntegrationConfig {
  const slug = getInstanceBrandSlug(agencyName, domain);
  const defaultToken = `${slug}_secret_verify_token_2026`;
  const storageKey = `brokerflow_meta_config_${slug}_v1`;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://brokerflow.app';
  const computedEndpoint = `${origin}/api/webhook/meta`;

  try {
    let raw = localStorage.getItem(storageKey);
    if (!raw) {
      raw = localStorage.getItem(META_CONFIG_KEY);
    }

    if (!raw) {
      const initCfg = {
        ...DEFAULT_META_CONFIG,
        webhookVerifyToken: defaultToken,
        webhookEndpointUrl: computedEndpoint,
      };
      localStorage.setItem(storageKey, JSON.stringify(initCfg));
      return initCfg;
    }

    const parsed = JSON.parse(raw);
    let token = parsed.webhookVerifyToken || defaultToken;

    // Purga y rectificación automática de token de marca cruzada (ej: terravia_secret... en instancia de Berman o Prosperidad)
    if (token.includes('terravia') && slug !== 'terravia') {
      token = defaultToken;
    } else if (token.includes('berman') && slug !== 'berman') {
      token = defaultToken;
    } else if (token.includes('prosperidad') && slug !== 'prosperidad') {
      token = defaultToken;
    } else if (token.includes('bigbroker') && slug !== 'bigbroker') {
      token = defaultToken;
    }

    const updatedCfg = {
      ...DEFAULT_META_CONFIG,
      ...parsed,
      webhookEndpointUrl: computedEndpoint,
      webhookVerifyToken: token,
    };
    localStorage.setItem(storageKey, JSON.stringify(updatedCfg));
    return updatedCfg;
  } catch (err) {
    return {
      ...DEFAULT_META_CONFIG,
      webhookVerifyToken: defaultToken,
      webhookEndpointUrl: computedEndpoint,
    };
  }
}

export function saveMetaConfig(config: MetaIntegrationConfig, agencyName?: string, domain?: string): void {
  const slug = getInstanceBrandSlug(agencyName, domain);
  const storageKey = `brokerflow_meta_config_${slug}_v1`;
  try {
    localStorage.setItem(storageKey, JSON.stringify(config));
    localStorage.setItem(META_CONFIG_KEY, JSON.stringify(config));
  } catch (err) {
    console.warn('Error saving Meta config:', err);
  }
}

export function playNotificationChime(): void {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    // First chime note
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    gain1.gain.setValueAtTime(0.15, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.25);

    // Second chime note (higher)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880.0, now + 0.12); // A5
    gain2.gain.setValueAtTime(0.18, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.45);
  } catch (e) {
    // Audio contexts might be blocked until user gesture, safe to ignore
  }
}

/**
 * Dispatches an app-wide event when an incoming message is received
 */
export function notifyIncomingLead(leadData: {
  leadName: string;
  phone: string;
  canal: 'WHATSAPP' | 'MESSENGER_MARKETPLACE';
  mensaje: string;
  propertyRef?: string;
}): void {
  playNotificationChime();
  const event = new CustomEvent('terravia_meta_new_lead', { detail: leadData });
  window.dispatchEvent(event);
}

/**
 * Simulates an incoming WhatsApp message from a client asking about a property.
 * Automatically feeds the CRM directory and notifies the user.
 */
export function simulateIncomingWhatsAppMessage(
  clientList: ClientRecord[],
  onLeadCaptured: (client: ClientRecord) => void,
  customMsg?: string,
  customPhone?: string,
  customName?: string
): void {
  const phone = customPhone || '+506 8923-4567';
  const name = customName || 'Lic. Rodrigo Carvajal';
  const messageText =
    customMsg ||
    'Hola, vi la casa moderna en Escazú en la web (Ref: ESC-001). ¿Sigue disponible para coordinar una visita este fin de semana?';

  const newMsg: LeadConversationMessage = {
    id: `msg-${Date.now()}`,
    canal: 'WHATSAPP',
    direccion: 'ENTRANTE',
    remitente: name,
    contenido: messageText,
    timestamp: new Date().toISOString(),
    propiedadRef: 'ESC-001',
    leido: false,
  };

  // Find existing client or create new
  const existingClient = clientList.find(
    (c) => c.telefono.replace(/[^\d]/g, '') === phone.replace(/[^\d]/g, '')
  );

  if (existingClient) {
    const updated: ClientRecord = {
      ...existingClient,
      historialConversaciones: [...(existingClient.historialConversaciones || []), newMsg],
      ultimoContacto: new Date().toISOString(),
      notas: `${existingClient.notas ? existingClient.notas + '\n' : ''}[WhatsApp ${new Date().toLocaleDateString()}]: ${messageText}`,
    };
    onLeadCaptured(updated);
  } else {
    const isRentalQuery = /alquiler|renta|alquilar|inquilino|rent/i.test(messageText);
    const newClient: ClientRecord = {
      id: `client-wa-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      nombre: name,
      telefono: phone,
      categoria: isRentalQuery ? 'CLIENTE_BUSCANDO_ALQUILER' : 'CLIENTE_COMPRADOR',
      rolContacto: isRentalQuery ? 'INQUILINO' : 'COMPRADOR',
      divisionCrm: isRentalQuery ? 'CLIENTE_BUSCANDO_ALQUILER' : 'COMPRADOR_SIN_PROPIEDAD',
      propertyOperation: isRentalQuery ? 'ALQUILER' : 'VENTA',
      canalOrigen: 'WHATSAPP',
      tipoPropiedad: 'Casa',
      zonaDeseada: 'Escazú',
      presupuesto: 450000,
      moneda: 'USD',
      propertyRef: 'ESC-001',
      propertyTitle: 'Residencia Moderna en Escazú',
      estadoSeguimiento: 'ACTIVO',
      asesorResponsable: 'Director Inmobiliario',
      fechaRegistro: new Date().toISOString(),
      notas: `Lead captado automáticamente vía WhatsApp Meta API.\nConsulta: "${messageText}"`,
      historialConversaciones: [newMsg],
    };
    onLeadCaptured(newClient);
  }

  notifyIncomingLead({
    leadName: name,
    phone,
    canal: 'WHATSAPP',
    mensaje: messageText,
    propertyRef: 'ESC-001',
  });
}

/**
 * Simulates an incoming Facebook Messenger / Marketplace lead inquiry.
 */
export function simulateIncomingMessengerMessage(
  clientList: ClientRecord[],
  onLeadCaptured: (client: ClientRecord) => void,
  customMsg?: string,
  customName?: string
): void {
  const name = customName || 'Valeria Soto (Marketplace)';
  const phone = '+506 7012-3344';
  const messageText =
    customMsg ||
    'Hola, ¿esta propiedad sigue disponible en Facebook Marketplace? ¿Aceptan financiamiento bancario o prima fraccionada?';

  const newMsg: LeadConversationMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    canal: 'MESSENGER_MARKETPLACE',
    direccion: 'ENTRANTE',
    remitente: name,
    contenido: messageText,
    timestamp: new Date().toISOString(),
    propiedadRef: 'STA-002',
    leido: false,
  };

  // Find existing client or create new
  const existingClient = clientList.find(
    (c) => c.telefono.replace(/[^\d]/g, '') === phone.replace(/[^\d]/g, '')
  );

  if (existingClient) {
    const updated: ClientRecord = {
      ...existingClient,
      historialConversaciones: [...(existingClient.historialConversaciones || []), newMsg],
      ultimoContacto: new Date().toISOString(),
      notas: `${existingClient.notas ? existingClient.notas + '\n' : ''}[Messenger ${new Date().toLocaleDateString()}]: ${messageText}`,
    };
    onLeadCaptured(updated);
  } else {
    const isRentalQuery = /alquiler|renta|alquilar|inquilino|rent/i.test(messageText);
    const newClient: ClientRecord = {
      id: `client-fb-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      nombre: name,
      telefono: phone,
      categoria: isRentalQuery ? 'CLIENTE_BUSCANDO_ALQUILER' : 'CLIENTE_COMPRADOR',
      rolContacto: isRentalQuery ? 'INQUILINO' : 'COMPRADOR',
      divisionCrm: isRentalQuery ? 'CLIENTE_BUSCANDO_ALQUILER' : 'COMPRADOR_SIN_PROPIEDAD',
      propertyOperation: isRentalQuery ? 'ALQUILER' : 'VENTA',
      canalOrigen: 'MESSENGER_MARKETPLACE',
      tipoPropiedad: 'Apartamento',
      zonaDeseada: 'Santa Ana',
      presupuesto: 220000,
      moneda: 'USD',
      propertyRef: 'STA-002',
      propertyTitle: 'Apartamento Contemporáneo Santa Ana',
      estadoSeguimiento: 'ACTIVO',
      asesorResponsable: 'Director Inmobiliario',
      fechaRegistro: new Date().toISOString(),
      notas: `Lead captado automáticamente vía Facebook Messenger Marketplace.\nConsulta: "${messageText}"`,
      historialConversaciones: [newMsg],
    };
    onLeadCaptured(newClient);
  }

  notifyIncomingLead({
    leadName: name,
    phone,
    canal: 'MESSENGER_MARKETPLACE',
    mensaje: messageText,
    propertyRef: 'STA-002',
  });
}
