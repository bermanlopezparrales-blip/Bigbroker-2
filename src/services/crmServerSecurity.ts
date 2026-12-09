/**
 * Seguridad CRM de servidor: roles TITULAR / ASESOR, tokens firmados (HMAC) y aislamiento por asesor.
 * Funciones puras que reciben `settings` para no depender del estado mutable de server.ts.
 */
import crypto from "crypto";

export const SUPER_ADMIN = "bermanlopezparrales@gmail.com";
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type ServerCrmRole = "TITULAR" | "ASESOR";

export interface CrmActor {
  uid: string;
  email: string;
  name: string;
  agentId: string;
  phoneWhatsapp: string;
  crmRole: ServerCrmRole;
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

export function ensureTokenSecret(settings: any): boolean {
  if (settings.crmTokenSecret && String(settings.crmTokenSecret).length >= 32) return false;
  settings.crmTokenSecret = crypto.randomBytes(32).toString("hex");
  return true;
}

export function signCrmToken(settings: any, payload: Record<string, any>): string {
  const body = b64url(JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + TOKEN_TTL_MS }));
  const sig = crypto.createHmac("sha256", String(settings.crmTokenSecret)).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyCrmToken(settings: any, token: string): Record<string, any> | null {
  try {
    if (!token || !settings.crmTokenSecret) return null;
    const [body, sig] = String(token).split(".");
    if (!body || !sig) return null;
    const expected = crypto.createHmac("sha256", String(settings.crmTokenSecret)).update(body).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload?.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function normName(s?: string | null): string {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/liseth(?!e)/g, "lissethe")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function namesMatch(a?: string | null, b?: string | null): boolean {
  const x = normName(a);
  const y = normName(b);
  if (!x || !y) return false;
  return x === y || x.includes(y) || y.includes(x);
}

const OWNER_EMAILS_BY_INSTANCE: Record<string, string[]> = {
  ber3: [SUPER_ADMIN, "bermanbienesraices@gmail.com", "contacto@bermanbienesraices.com"],
  rob: ["rc_lopez123@yahoo.es"],
  gei: ["info@terraviacr.com"],
};

/** Cuentas ASESOR conocidas de la instancia 3003 (Lissethe y Gustavo). */
const SEED_ADVISORS_BER3 = [
  { agentId: "agent-1795389376561", name: "Lissethe Ortega", email: "lissetheortega02@gmail.com", phone: "50672118008", password: "Lissethe2026*" },
  { agentId: "agent-1796176313907", name: "Gustavo Romero M", email: "gustavoromero.rah@gmail.com", phone: "50672581005", password: "Gustavo2026*" },
];

/** Crea/sincroniza advisorAccounts. Devuelve true si hubo cambios que persistir. */
export function ensureAdvisorAccounts(settings: any, instanceKey: string): boolean {
  let changed = ensureTokenSecret(settings);
  if (!Array.isArray(settings.advisorAccounts)) {
    settings.advisorAccounts = [];
    changed = true;
  }
  if (!Array.isArray(settings.authorizedEmails)) settings.authorizedEmails = [];
  const accounts: any[] = settings.advisorAccounts;
  const byEmail = (e: string) => accounts.find((a) => String(a.email || "").toLowerCase().trim() === e);
  const now = new Date().toISOString();
  const agents: any[] = Array.isArray(settings.agents) ? settings.agents : [];
  const ownerEmails = OWNER_EMAILS_BY_INSTANCE[instanceKey] || [];

  if (instanceKey === "ber3") {
    for (const seed of SEED_ADVISORS_BER3) {
      const agent = agents.find((a) => a?.id === seed.agentId);
      if (agent && !agent.email) {
        agent.email = seed.email;
        changed = true;
      }
      if (!settings.authorizedEmails.map((e: string) => String(e).toLowerCase().trim()).includes(seed.email)) {
        settings.authorizedEmails.push(seed.email);
        changed = true;
      }
      if (!byEmail(seed.email)) {
        accounts.push({
          id: `acct-${seed.agentId}`,
          email: seed.email,
          name: agent?.name || seed.name,
          crmRole: "ASESOR",
          agentId: seed.agentId,
          phoneWhatsapp: agent?.phoneWhatsapp || seed.phone,
          photoUrl: agent?.photoUrl || "",
          active: true,
          password: seed.password,
          showInPublicWeb: agent?.showInPublicWeb !== false,
          createdAt: now,
          updatedAt: now,
        });
        changed = true;
      }
    }
  }

  const masterAgent = agents.find((a) => a?.isMaster) || agents.find((a) => a?.isPrimary) || agents[0];
  for (const raw of settings.authorizedEmails as string[]) {
    const email = String(raw || "").toLowerCase().trim();
    if (!email || byEmail(email)) continue;
    const linked = agents.find((a) => a?.email && String(a.email).toLowerCase().trim() === email);
    const isOwner = ownerEmails.includes(email) || email === SUPER_ADMIN;
    const asAdvisor = !isOwner && linked && !linked.isMaster && !linked.isPrimary;
    accounts.push({
      id: `acct-${Buffer.from(email).toString("hex").slice(0, 10)}`,
      email,
      name: (linked || masterAgent)?.name || email,
      crmRole: asAdvisor ? "ASESOR" : "TITULAR",
      agentId: (linked || (isOwner ? masterAgent : undefined))?.id || "",
      phoneWhatsapp: (linked || masterAgent)?.phoneWhatsapp || settings.generalWhatsapp || "",
      photoUrl: (linked || masterAgent)?.photoUrl || "",
      active: true,
      password: asAdvisor ? `Asesor${Math.random().toString(36).slice(2, 8)}*` : undefined,
      isOwnerAccount: isOwner,
      createdAt: now,
      updatedAt: now,
    });
    changed = true;
  }
  // Siempre debe existir al menos un TITULAR activo.
  if (!accounts.some((a) => a.crmRole === "TITULAR" && a.active !== false) && accounts.length > 0) {
    const first = accounts.find((a) => a.isOwnerAccount) || accounts[0];
    first.crmRole = "TITULAR";
    first.active = true;
    changed = true;
  }
  return changed;
}

export function findAccount(settings: any, email: string): any | null {
  const e = String(email || "").toLowerCase().trim();
  return (settings.advisorAccounts || []).find((a: any) => String(a.email || "").toLowerCase().trim() === e) || null;
}

export function accountToActor(account: any, settings: any): CrmActor {
  return {
    uid: `acct-${account.id}`,
    email: String(account.email).toLowerCase().trim(),
    name: account.name || account.email,
    agentId: account.agentId || "",
    phoneWhatsapp: account.phoneWhatsapp || "",
    crmRole: account.crmRole === "ASESOR" ? "ASESOR" : "TITULAR",
  };
}

/** Resuelve el actor autenticado SOLO desde un token válido; el rol se toma en vivo de la cuenta. */
export function resolveActor(req: any, settings: any): CrmActor | null {
  const token = String(req?.headers?.["x-crm-session-token"] || "");
  const payload = verifyCrmToken(settings, token);
  if (!payload?.email) return null;
  const account = findAccount(settings, payload.email);
  if (account) {
    if (account.active === false) return null;
    return accountToActor(account, settings);
  }
  if (String(payload.email).toLowerCase() === SUPER_ADMIN) {
    return { uid: "super-admin", email: SUPER_ADMIN, name: "Berman López (Titular)", agentId: "", phoneWhatsapp: "", crmRole: "TITULAR" };
  }
  return null;
}

export function isTitular(actor: CrmActor | null): boolean {
  return !!actor && actor.crmRole === "TITULAR";
}

export function sanitizeSettings(settings: any, actor: CrmActor | null): any {
  if (isTitular(actor)) return settings;
  const copy = { ...settings };
  delete copy.emergencyPin;
  delete copy.advisorPassword;
  delete copy.crmTokenSecret;
  delete copy.masterPin;
  delete copy.advisorAccounts;
  return copy;
}

export function clientBelongsToActor(client: any, actor: CrmActor | null): boolean {
  if (!client || !actor) return false;
  if (actor.crmRole === "TITULAR") return true;
  if (actor.agentId && client.asesorId && String(client.asesorId) === actor.agentId) return true;
  if (client.asesorEmail && String(client.asesorEmail).toLowerCase().trim() === actor.email) return true;
  return namesMatch(client.asesorResponsable, actor.name);
}

export function propertyBelongsToActor(prop: any, actor: CrmActor | null): boolean {
  if (!prop || !actor) return false;
  if (actor.crmRole === "TITULAR") return true;
  if (actor.agentId && [prop.asesorId, prop.advisorId, prop.createdByAdvisorId].some((v) => v && String(v) === actor.agentId)) return true;
  if ([prop.asesorEmail, prop.createdByEmail].some((v) => v && String(v).toLowerCase().trim() === actor.email)) return true;
  if (!prop.asesorId && !prop.advisorId && !prop.createdByAdvisorId) {
    return namesMatch(prop.asesorNombre || prop.advisorName, actor.name);
  }
  return false;
}

const OWNER_SENSITIVE_KEYS = [
  "nombre", "cedula", "telefono", "email", "notasConfidenciales",
  "nombreCorredorColega", "telefonoCorredorColega", "empresaCorredorColega",
  "nombreTercero", "telefonoTercero", "empresaTercero",
];

/** Oculta datos del propietario y trazabilidad de clientes a quien no es TITULAR ni dueño de la propiedad. */
export function sanitizePropertyForActor(prop: any, actor: CrmActor | null): any {
  if (!prop) return prop;
  if (isTitular(actor) || propertyBelongsToActor(prop, actor)) return prop;
  const copy = { ...prop };
  if (copy.propietario && typeof copy.propietario === "object") {
    const p = { ...copy.propietario };
    for (const k of OWNER_SENSITIVE_KEYS) delete p[k];
    copy.propietario = p;
  }
  delete copy.clientesVinculados;
  delete copy.conversacionesResumen;
  delete copy.historialEnvios;
  delete copy.omniMlsContractUrl;
  delete copy.omniMlsExclusivityContract;
  return copy;
}

export function assignedAdvisorLabel(client: any, settings: any): string {
  const byId = (settings.agents || []).find((a: any) => a?.id && a.id === client?.asesorId);
  return byId?.name || client?.asesorResponsable || "otro asesor de la agencia";
}
