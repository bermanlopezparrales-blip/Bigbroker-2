import { Property, AgentProfile, AgencySettings } from '../types';
import { DEFAULT_AGENTS } from '../services/agencySettingsService';
import { buildWhatsAppUrl } from './phoneUtils';
import { resolvePropertyDualPrices } from '../services/currency';
import { isPropertyRentalOnly } from './propertyLocalization';

/**
 * Resuelve el asesor asignado a una propiedad específica (casa, lote o alquiler).
 * Prioriza:
 * 1. asesorId que coincida con la lista de agentes activos de la agencia (settings.agents)
 * 2. asesorNombre que coincida con un agente activo de la agencia
 * 3. Asesor Maestro o primario activo configurado en el CRM
 * 
 * Si un asesor fue eliminado de la base de datos en "Identidad y Marca",
 * esta función garantiza que NUNCA se muestre la foto o nombre del asesor borrado,
 * redirigiendo la propiedad de forma inmediata hacia el Asesor Maestro.
 */
export function resolvePropertyAdvisor(
  property?: Property | null,
  settings?: AgencySettings | null,
  explicitOverrideAdvisorId?: string
): AgentProfile {
  const allAgents: AgentProfile[] =
    settings?.agents && Array.isArray(settings.agents) && settings.agents.length > 0
      ? settings.agents.filter((a): a is AgentProfile => Boolean(a && a.id))
      : DEFAULT_AGENTS;

  // Filtrar exclusivamente agentes activos
  const activeAgents = allAgents.filter((a) => a && a.active !== false);

  // 0. Regla de Atribución al Compartir: si el enlace incluye ?agt=<agentId> (o override explícito)
  // y no estamos en modo colegaje/marca blanca, mostrar el contacto del asesor que compartió la ficha.
  try {
    let agtParam = (explicitOverrideAdvisorId || '').trim();
    if (!agtParam && typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const modeParam = (sp.get('mode') || '').toLowerCase();
      if (modeParam !== 'colegaje' && modeParam !== 'whitelabel') {
        agtParam = (sp.get('agt') || '').trim();
      }
    }
    if (agtParam) {
      const agtLower = agtParam.toLowerCase();
      const matchedSharingAgent = activeAgents.find(
        (a) =>
          a.id === agtParam ||
          String((a as any).slug || '').toLowerCase() === agtLower ||
          String(a.email || '').toLowerCase().trim() === agtLower
      );
      if (matchedSharingAgent) {
        return matchedSharingAgent;
      }
    }
  } catch (_) {}

  const fallbackAdvisor: AgentProfile =
    activeAgents.find((a) => a && a.isMaster && a.active !== false) ||
    activeAgents.find((a) => a && a.isPrimary && a.active !== false) ||
    activeAgents.find((a) => a && a.active !== false) ||
    activeAgents[0] ||
    DEFAULT_AGENTS[0] ||
    ({
      id: 'agent-director',
      name: 'Director Inmobiliario',
      role: 'Director Inmobiliario & Perito Valuador',
      phoneWhatsapp: '50670255586',
      phone: '+506 7025-5586',
      email: 'director@brokerflow.app',
      active: true,
      isPrimary: true,
      isMaster: true,
    } as AgentProfile);

  if (!property) {
    return fallbackAdvisor;
  }

  // 1. Búsqueda por ID de asesor asignado entre los asesores activos actuales
  const targetId = property.asesorId || property.advisorId;
  if (targetId) {
    const foundById = activeAgents.find((a) => a && a.id === targetId);
    if (foundById) return foundById;
  }

  // 2. Búsqueda por nombre de asesor asignado entre los asesores activos actuales
  const targetName = (property.asesorNombre || property.advisorName || '').trim().toLowerCase();
  if (targetName) {
    const foundByName = activeAgents.find((a) => {
      if (!a || !a.name) return false;
      const aName = a.name.trim().toLowerCase();
      return (
        aName === targetName ||
        aName.includes(targetName) ||
        targetName.includes(aName)
      );
    });
    if (foundByName) return foundByName;
  }

  // 3. Si el asesor asignado ya no existe en la base de datos de asesores (fue eliminado o desactivado),
  // nunca se resucita la foto o datos antiguos: se retorna de inmediato el Asesor Maestro activo.
  return fallbackAdvisor;
}

/**
 * Genera la URL de WhatsApp directa para el asesor asignado a la propiedad con mensaje prellenado enriquecido
 */
export function getPropertyAdvisorWhatsappUrl(
  property: Property,
  advisor: AgentProfile,
  language: string = 'es',
  purpose: 'consulta' | 'visita' = 'consulta'
): string {
  const cleanPhone = (advisor.phoneWhatsapp || advisor.phone || '50670255586').replace(/\D/g, '') || '50670255586';
  const isEn = language === 'en';

  const { saleUsd, saleCrc, rentUsd } = resolvePropertyDualPrices(property);
  let priceStr = '';
  if (property.operation === 'ALQUILER') {
    priceStr = isEn ? `$${rentUsd.toLocaleString()} USD/mo` : `$${rentUsd.toLocaleString()} USD/mes`;
  } else if (property.currencyPrimary === 'CRC') {
    priceStr = `₡${saleCrc.toLocaleString()} CRC (~$${saleUsd.toLocaleString()} USD)`;
  } else {
    priceStr = `$${saleUsd.toLocaleString()} USD (~₡${saleCrc.toLocaleString()} CRC)`;
  }

  const ref = property.ref || property.id;
  const title = property.title || 'Propiedad';
  const loc = property.location || property.zone || 'Costa Rica';
  const isRental = isPropertyRentalOnly(property);

  let message = '';
  if (purpose === 'visita') {
    message = isEn
      ? `Hello ${advisor.name}, I am viewing property Ref: ${ref} ("${title}") in ${loc} (${priceStr}) on your website. I would like to schedule a showing. What availability do you have this week?`
      : `Hola ${advisor.name}, estoy viendo en su sitio web la propiedad Ref: ${ref} ("${title}") en ${loc} (${priceStr}). Me gustaría coordinar una visita técnica para conocerla. ¿Qué disponibilidad tiene esta semana?`;
  } else if (isRental) {
    message = isEn
      ? `Hello ${advisor.name}, I am interested in rental property Ref: ${ref} ("${title}") in ${loc} (${priceStr}). Could you please share more details, availability, and lease requirements? Thank you.`
      : `Hola ${advisor.name}, me interesa la propiedad en alquiler Ref: ${ref} ("${title}") en ${loc} (${priceStr}). ¿Me podría compartir más detalles sobre su disponibilidad, requisitos y condiciones de arrendamiento? Muchas gracias.`;
  } else {
    message = isEn
      ? `Hello ${advisor.name}, I am interested in property Ref: ${ref} ("${title}") in ${loc} (${priceStr}). Could you please share more details, availability, and financing options? Thank you.`
      : `Hola ${advisor.name}, me interesa la propiedad Ref: ${ref} ("${title}") en ${loc} (${priceStr}). ¿Me podría compartir más detalles sobre su disponibilidad y opciones de financiamiento bancario? Muchas gracias.`;
  }

  return buildWhatsAppUrl(cleanPhone, message);
}
