import type { AgencySettings, ClientRecord, CrmUserRole, Property } from '../types';

const SESSION_KEY = 'crm_advisor_session';

export interface StoredCrmSession {
  uid?: string;
  email?: string | null;
  displayName?: string | null;
  crmRole?: CrmUserRole;
  agentId?: string;
  phoneWhatsapp?: string;
  sessionToken?: string;
}

export function getStoredCrmSession(): StoredCrmSession | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredCrmSession) : null;
  } catch {
    return null;
  }
}

let interceptorInstalled = false;

/** Adjunta la sesión CRM (token firmado) a toda petición relativa /api/ del navegador. */
export function installCrmFetchAuthInterceptor(): void {
  if (typeof window === 'undefined' || interceptorInstalled) return;
  interceptorInstalled = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : (input as Request).url;
      if (url && url.startsWith('/api/')) {
        const s = getStoredCrmSession();
        if (s?.sessionToken || s?.email) {
          const headers = new Headers(init?.headers || (typeof input !== 'string' && !(input instanceof URL) ? (input as Request).headers : undefined));
          if (s.sessionToken) headers.set('x-crm-session-token', s.sessionToken);
          if (s.email) headers.set('x-crm-user-email', String(s.email));
          if (s.agentId) headers.set('x-crm-agent-id', s.agentId);
          return originalFetch(input, { ...(init || {}), headers });
        }
      }
    } catch {
      // continuar con fetch original
    }
    return originalFetch(input, init);
  };
}

export function normalizeAdvisorName(name?: string | null): string {
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/liseth(?!e)/g, 'lissethe')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function namesMatch(a?: string | null, b?: string | null): boolean {
  const x = normalizeAdvisorName(a);
  const y = normalizeAdvisorName(b);
  if (!x || !y) return false;
  return x === y || x.includes(y) || y.includes(x);
}

type UserLike = { email?: string | null; displayName?: string | null; crmRole?: CrmUserRole; agentId?: string; uid?: string } | null | undefined;

export function resolveUserCrmRole(user: UserLike, _settings?: AgencySettings | null): CrmUserRole {
  const stored = getStoredCrmSession();
  const role = (user as any)?.crmRole || stored?.crmRole;
  if (role === 'ASESOR') return 'ASESOR';
  if (role === 'TITULAR') return 'TITULAR';
  // Sin rol explícito (sesiones previas al aislamiento) → titular, preserva el funcionamiento actual.
  return 'TITULAR';
}

export function isTitularUser(user: UserLike, settings?: AgencySettings | null): boolean {
  return resolveUserCrmRole(user, settings) === 'TITULAR';
}

export function resolveUserAgentId(user: UserLike, settings?: AgencySettings | null): string {
  const stored = getStoredCrmSession();
  const direct = (user as any)?.agentId || stored?.agentId;
  if (direct) return String(direct);
  const email = String(user?.email || '').toLowerCase().trim();
  const agent = (settings?.agents || []).find((a) => a?.email && a.email.toLowerCase().trim() === email);
  return agent?.id || '';
}

export function canEditProperty(user: UserLike, property: Property | null | undefined, settings?: AgencySettings | null): boolean {
  if (!property) return false;
  if (isTitularUser(user, settings)) return true;
  const agentId = resolveUserAgentId(user, settings);
  const email = String(user?.email || '').toLowerCase().trim();
  const p: any = property;
  if (agentId && [p.asesorId, p.advisorId, p.createdByAdvisorId].some((v) => v && String(v) === agentId)) return true;
  if (email && [p.asesorEmail, p.createdByEmail].some((v) => v && String(v).toLowerCase().trim() === email)) return true;
  const agent = (settings?.agents || []).find((a) => a.id === agentId);
  const ownerName = agent?.name || user?.displayName;
  return namesMatch(p.asesorNombre || p.advisorName, ownerName) && !p.asesorId && !p.advisorId;
}

export const canReassignProperty = isTitularUser;
export const canManageBrandAndSeo = isTitularUser;
export const canManageUsersAndPin = isTitularUser;
export const canManageChatbot = isTitularUser;
export const canViewOwnersAndAssignments = isTitularUser;

export function matchesClientOwner(client: ClientRecord | null | undefined, user: UserLike, settings?: AgencySettings | null): boolean {
  if (!client) return false;
  if (isTitularUser(user, settings)) return true;
  const agentId = resolveUserAgentId(user, settings);
  const email = String(user?.email || '').toLowerCase().trim();
  const c: any = client;
  if (agentId && c.asesorId && String(c.asesorId) === agentId) return true;
  if (email && c.asesorEmail && String(c.asesorEmail).toLowerCase().trim() === email) return true;
  const agent = (settings?.agents || []).find((a) => a.id === agentId);
  return namesMatch(c.asesorResponsable, agent?.name || user?.displayName);
}
