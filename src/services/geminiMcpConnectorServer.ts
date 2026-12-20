import type express from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { GoogleGenAI, Type } from "@google/genai";

export interface GeminiConnectorDeps {
  getSettings: () => any;
  getClients: () => any[];
  saveClients: () => void;
  getProperties: () => any[];
  saveProperties: () => void;
  getConversations: () => any[];
  findConversationByPhone: (phone: string) => any;
  recordOutgoingWhatsAppMessage: (phone: string, text: string, advisorId?: string) => void;
  sendWhatsAppMessage: (advisorId: string, toPhone: string, text: string) => Promise<boolean>;
  getWhatsAppStatus: () => { connected: boolean; phone?: string };
  getCalendarEvents: () => any[];
  saveCalendarEvents: () => void;
  getBlogPosts: () => any[];
  saveBlogPost: (post: any) => any;
  getEmailAccountsMap: () => Record<string, { email: string; appPassword: string; senderName?: string; verified?: boolean }>;
  resolveActor: (req: express.Request, settings: any) => any;
  isPinAuthorized: (req: express.Request) => boolean;
  broadcastRealtime?: (entity: string, payload?: any) => void;
  instanceKey: string;
}

interface AuditEntry {
  id: string;
  ts: string;
  source: "MCP_GEMINI_APP" | "CRM_COPILOT";
  tool: string;
  summary: string;
  success: boolean;
}

interface ConnectorConfig {
  enabled: boolean;
  connectorToken: string;
  allowDirectWhatsAppSend: boolean;
  allowDirectEmailSend: boolean;
  oauthTokens: Array<{
    accessToken: string;
    refreshToken: string;
    clientId: string;
    createdAt: string;
  }>;
  auditLog: AuditEntry[];
  updatedAt: string;
}

function generateSecureToken(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(24).toString("hex")}`;
}

function resolveCanonicalOrigin(req: express.Request, settings: any): string {
  const customDomain = String(settings?.customDomain || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const reqHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  const host = reqHost && !reqHost.startsWith("127.0.0.1") && !reqHost.startsWith("localhost") ? reqHost : customDomain || reqHost || "localhost:3000";
  const proto = String(req.headers["x-forwarded-proto"] || (host.includes("localhost") ? "http" : "https")).split(",")[0].trim();
  return `${proto}://${host}`;
}

function cleanDigits(val: string): string {
  return String(val || "").replace(/\D/g, "");
}

function normalizePhoneCR(raw: string): string {
  const d = cleanDigits(raw);
  if (d.length === 8) return `506${d}`;
  return d;
}

// Definición oficial de las 16 herramientas MCP (compatible con MCP JSON-RPC 2.0 y Gemini Function Calling)
export const MCP_TOOL_DEFINITIONS = [
  {
    name: "get_agency_overview",
    description:
      "Obtiene el resumen en vivo de la agencia inmobiliaria: nombre, estado de WhatsApp conectado, total de propiedades activas, clientes en directorio, embudo de ventas, citas próximas y artículos de blog.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "search_clients",
    description:
      "Busca contactos/clientes en el directorio CRM por nombre, teléfono, correo, zona, categoría o etapa del embudo.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Texto a buscar (nombre, teléfono, correo, zona o notas)" },
        stage: { type: "string", description: "Filtro opcional de etapa del embudo (LEAD, CONTACTADO, CALIFICADO, VISITA_AGENDADA, NEGOCIACION, GANADA, PERDIDA)" },
        limit: { type: "number", description: "Máximo de resultados (default 15, máx 40)" },
      },
      required: [],
    },
  },
  {
    name: "get_client_details",
    description:
      "Obtiene el expediente completo de un cliente (datos de contacto, presupuesto, zona, notas, etapa en embudo e historial real de conversaciones de WhatsApp).",
    inputSchema: {
      type: "object",
      properties: {
        clientIdOrPhoneOrName: { type: "string", description: "ID del cliente, número de teléfono o nombre completo/parcial" },
      },
      required: ["clientIdOrPhoneOrName"],
    },
  },
  {
    name: "create_client",
    description: "Crea un nuevo contacto/cliente/propietario/colega en el Directorio CRM.",
    inputSchema: {
      type: "object",
      properties: {
        nombre: { type: "string", description: "Nombre completo del contacto" },
        telefono: { type: "string", description: "Teléfono con código de país o 8 dígitos" },
        email: { type: "string", description: "Correo electrónico opcional" },
        categoria: {
          type: "string",
          description: "CLIENTE_COMPRADOR | CLIENTE_BUSCANDO_ALQUILER | PROPIETARIO_VENDIENDO | PROPIETARIO_ALQUILER | ASESOR_COLEGA",
        },
        presupuesto: { type: "number", description: "Presupuesto numérico opcional" },
        moneda: { type: "string", description: "USD o CRC" },
        zonaDeseada: { type: "string", description: "Zona o ubicación deseada" },
        tipoPropiedad: { type: "string", description: "Tipo de propiedad (Casa, Lote, Apartamento, Bodega, etc.)" },
        notas: { type: "string", description: "Notas o requerimientos del cliente" },
      },
      required: ["nombre", "telefono"],
    },
  },
  {
    name: "update_client",
    description:
      "Actualiza la información de un cliente existente en el directorio (nombre, teléfono, correo, presupuesto, zona, categoría, asesor responsable o agrega una nota de seguimiento).",
    inputSchema: {
      type: "object",
      properties: {
        clientIdOrPhoneOrName: { type: "string", description: "ID, teléfono o nombre del cliente a actualizar" },
        nombre: { type: "string" },
        telefono: { type: "string" },
        email: { type: "string" },
        presupuesto: { type: "number" },
        moneda: { type: "string" },
        zonaDeseada: { type: "string" },
        tipoPropiedad: { type: "string" },
        categoria: { type: "string" },
        asesorResponsable: { type: "string" },
        notaSeguimiento: { type: "string", description: "Nota nueva a agregar al historial y expediente del cliente" },
      },
      required: ["clientIdOrPhoneOrName"],
    },
  },
  {
    name: "move_client_funnel_stage",
    description:
      "Mueve un cliente a una nueva etapa del embudo de ventas (LEAD, CONTACTADO, CALIFICADO, VISITA_AGENDADA, NEGOCIACION, GANADA, PERDIDA) registrando el motivo.",
    inputSchema: {
      type: "object",
      properties: {
        clientIdOrPhoneOrName: { type: "string", description: "ID, teléfono o nombre del cliente" },
        newStage: {
          type: "string",
          description: "Nueva etapa: LEAD | CONTACTADO | CALIFICADO | VISITA_AGENDADA | NEGOCIACION | GANADA | PERDIDA",
        },
        reason: { type: "string", description: "Motivo del cambio de etapa" },
      },
      required: ["clientIdOrPhoneOrName", "newStage"],
    },
  },
  {
    name: "search_properties",
    description:
      "Busca propiedades del catálogo CRM por palabra clave, ubicación/provincia/cantón, operación (VENTA/ALQUILER), tipo, estado o rango de precio USD. Devuelve enlace oficial de ficha.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Texto a buscar (título, zona, referencia, descripción)" },
        operation: { type: "string", description: "VENTA o ALQUILER" },
        maxPriceUsd: { type: "number", description: "Precio máximo en USD" },
        minPriceUsd: { type: "number", description: "Precio mínimo en USD" },
        status: { type: "string", description: "AVAILABLE | RESERVED | SOLD | INACTIVE" },
        limit: { type: "number", description: "Máximo de resultados (default 12)" },
      },
      required: [],
    },
  },
  {
    name: "get_property_details",
    description: "Obtiene la ficha completa de una propiedad específica por su ID o referencia (ej. BBR-497).",
    inputSchema: {
      type: "object",
      properties: {
        propertyIdOrRef: { type: "string", description: "ID o referencia de la propiedad" },
      },
      required: ["propertyIdOrRef"],
    },
  },
  {
    name: "create_property",
    description: "Registra una nueva propiedad en el catálogo del CRM.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Título comercial atractivo" },
        operation: { type: "string", description: "VENTA o ALQUILER" },
        category: { type: "string", description: "Casa, Apartamento, Lote, Bodega, Local Comercial, Finca, etc." },
        priceUsd: { type: "number", description: "Precio en USD" },
        location: { type: "string", description: "Ubicación legible (ej. Escazú, San José)" },
        provincia: { type: "string" },
        canton: { type: "string" },
        bedrooms: { type: "number" },
        bathrooms: { type: "number" },
        constructionM2: { type: "number" },
        lotM2: { type: "number" },
        description: { type: "string" },
      },
      required: ["title", "operation", "priceUsd", "location"],
    },
  },
  {
    name: "update_property",
    description: "Actualiza datos de una propiedad existente (precio, estado AVAILABLE/RESERVED/SOLD/INACTIVE, título, descripción o ubicación).",
    inputSchema: {
      type: "object",
      properties: {
        propertyIdOrRef: { type: "string", description: "ID o referencia de la propiedad" },
        title: { type: "string" },
        priceUsd: { type: "number" },
        status: { type: "string", description: "AVAILABLE | RESERVED | SOLD | INACTIVE" },
        location: { type: "string" },
        description: { type: "string" },
      },
      required: ["propertyIdOrRef"],
    },
  },
  {
    name: "list_whatsapp_conversations",
    description: "Lista las conversaciones reales más recientes de la Bandeja de WhatsApp (solo chats reales con mensajes).",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number", description: "Cantidad de conversaciones recientes (default 15)" },
      },
      required: [],
    },
  },
  {
    name: "get_whatsapp_conversation",
    description: "Lee el historial completo de mensajes reales de WhatsApp de un cliente por teléfono o nombre.",
    inputSchema: {
      type: "object",
      properties: {
        phoneOrName: { type: "string", description: "Teléfono o nombre del contacto" },
        limit: { type: "number", description: "Últimos N mensajes (default 30)" },
      },
      required: ["phoneOrName"],
    },
  },
  {
    name: "send_whatsapp_message",
    description:
      "Envía INMEDIATAMENTE un mensaje de WhatsApp real a un único cliente usando la línea Baileys conectada del CRM y registra el mensaje en su historial.",
    inputSchema: {
      type: "object",
      properties: {
        toPhoneOrClientName: { type: "string", description: "Número de teléfono del destinatario o nombre exacto de un cliente del directorio" },
        message: { type: "string", description: "Texto exacto del mensaje de WhatsApp a enviar" },
      },
      required: ["toPhoneOrClientName", "message"],
    },
  },
  {
    name: "send_email_to_client",
    description:
      "Envía INMEDIATAMENTE un correo electrónico real a un cliente usando la cuenta SMTP configurada en el CRM y registra el envío en sus notas.",
    inputSchema: {
      type: "object",
      properties: {
        toEmailOrClientName: { type: "string", description: "Correo electrónico destino o nombre de un cliente del directorio que tenga email registrado" },
        subject: { type: "string", description: "Asunto del correo" },
        body: { type: "string", description: "Contenido del correo (texto claro o HTML simple)" },
      },
      required: ["toEmailOrClientName", "subject", "body"],
    },
  },
  {
    name: "manage_calendar_events",
    description: "Lista las citas próximas del calendario del CRM o crea una nueva cita/visita.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", description: "list | create" },
        title: { type: "string", description: "Título de la cita (para action=create)" },
        date: { type: "string", description: "Fecha YYYY-MM-DD (para action=create)" },
        time: { type: "string", description: "Hora HH:mm (para action=create)" },
        clientName: { type: "string" },
        clientPhone: { type: "string" },
        notes: { type: "string" },
      },
      required: ["action"],
    },
  },
  {
    name: "get_blog_and_posts",
    description: "Lista los artículos del Blog SEO publicados o crea un borrador/artículo nuevo en el blog de la agencia.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", description: "list | create" },
        title: { type: "string" },
        category: { type: "string" },
        contentHtml: { type: "string" },
        status: { type: "string", description: "DRAFT | PUBLISHED" },
      },
      required: ["action"],
    },
  },
];

export function registerGeminiMcpConnectorRoutes(app: express.Express, deps: GeminiConnectorDeps) {
  const CONFIG_FILE = path.join(process.cwd(), "gemini_mcp_connector_config.json");

  let config: ConnectorConfig = {
    enabled: true,
    connectorToken: generateSecureToken("bf_mcp"),
    allowDirectWhatsAppSend: true,
    allowDirectEmailSend: true,
    oauthTokens: [],
    auditLog: [],
    updatedAt: new Date().toISOString(),
  };

  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
      if (raw && typeof raw === "object") {
        config = {
          ...config,
          ...raw,
          connectorToken: raw.connectorToken || generateSecureToken("bf_mcp"),
          oauthTokens: Array.isArray(raw.oauthTokens) ? raw.oauthTokens : [],
          auditLog: Array.isArray(raw.auditLog) ? raw.auditLog : [],
        };
      }
    } else {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), "utf-8");
    }
  } catch (e: any) {
    console.warn("[GeminiMCP] Error inicializando config:", e?.message);
  }

  const persistConfig = () => {
    config.updatedAt = new Date().toISOString();
    try {
      const tmp = `${CONFIG_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(config, null, 2), "utf-8");
      fs.renameSync(tmp, CONFIG_FILE);
    } catch (e: any) {
      console.warn("[GeminiMCP] Error guardando config:", e?.message);
    }
  };

  const recordAudit = (source: "MCP_GEMINI_APP" | "CRM_COPILOT", tool: string, summary: string, success: boolean) => {
    config.auditLog.unshift({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      ts: new Date().toISOString(),
      source,
      tool,
      summary: summary.slice(0, 220),
      success,
    });
    if (config.auditLog.length > 120) {
      config.auditLog = config.auditLog.slice(0, 120);
    }
    persistConfig();
  };

  // Almacén temporal en memoria para códigos OAuth 2.0 y clientes registrados dinámicamente
  const oauthAuthCodes = new Map<
    string,
    { clientId: string; redirectUri: string; codeChallenge?: string; codeChallengeMethod?: string; expiresAt: number }
  >();
  const registeredOauthClients = new Map<string, { client_id: string; client_name: string; redirect_uris: string[] }>();

  const isValidConnectorToken = (token: string): boolean => {
    if (!token || !config.enabled) return false;
    if (token === config.connectorToken) return true;
    return config.oauthTokens.some((t) => t.accessToken === token);
  };

  const extractBearerToken = (req: express.Request): string => {
    const auth = String(req.headers.authorization || "").trim();
    if (auth.toLowerCase().startsWith("bearer ")) {
      return auth.slice(7).trim();
    }
    const qToken = String(req.query.token || "").trim();
    return qToken;
  };

  const findClientMatch = (query: string) => {
    const clients = deps.getClients() || [];
    const q = String(query || "").trim();
    const qLow = q.toLowerCase();
    const qDigits = cleanDigits(q);
    const q8 = qDigits.length >= 8 ? qDigits.slice(-8) : "";

    return (
      clients.find((c) => String(c.id || "") === q) ||
      (q8 ? clients.find((c) => cleanDigits(c.telefono || "").slice(-8) === q8) : undefined) ||
      clients.find((c) => String(c.email || "").toLowerCase() === qLow) ||
      clients.find((c) => String(c.nombre || "").toLowerCase() === qLow) ||
      clients.find((c) => String(c.nombre || "").toLowerCase().includes(qLow))
    );
  };

  const findPropertyMatch = (query: string) => {
    const props = deps.getProperties() || [];
    const q = String(query || "").trim().toLowerCase();
    return (
      props.find((p) => String(p.id || "").toLowerCase() === q || String(p.ref || "").toLowerCase() === q) ||
      props.find((p) => String(p.title || "").toLowerCase().includes(q))
    );
  };

  // Ejecutor central de las 16 herramientas (usado tanto por MCP remoto como por Copiloto interno)
  async function executeTool(
    toolName: string,
    args: Record<string, any>,
    origin: string,
    source: "MCP_GEMINI_APP" | "CRM_COPILOT"
  ): Promise<any> {
    const settings = deps.getSettings() || {};
    const agencyName = settings.agencyName || "Agencia Inmobiliaria";

    switch (toolName) {
      case "get_agency_overview": {
        const props = deps.getProperties() || [];
        const clients = deps.getClients() || [];
        const convs = deps.getConversations() || [];
        const events = deps.getCalendarEvents() || [];
        const waStatus = deps.getWhatsAppStatus();
        const activeProps = props.filter((p) => p.status !== "SOLD" && p.status !== "INACTIVE");
        const funnelCounts: Record<string, number> = {};
        clients.forEach((c) => {
          const st = c.salesFunnelStage || "LEAD";
          funnelCounts[st] = (funnelCounts[st] || 0) + 1;
        });
        const res = {
          agencyName,
          domain: origin,
          whatsappConnected: waStatus.connected,
          whatsappPhone: waStatus.phone || settings.generalWhatsapp || "",
          totalProperties: props.length,
          activeProperties: activeProps.length,
          totalClients: clients.length,
          realWhatsAppConversations: convs.length,
          upcomingCalendarEvents: events.length,
          publishedBlogPosts: (deps.getBlogPosts() || []).filter((b) => b.status === "PUBLISHED").length,
          salesFunnelBreakdown: funnelCounts,
        };
        recordAudit(source, toolName, `Resumen consultado (${activeProps.length} props, ${clients.length} clientes)`, true);
        return res;
      }

      case "search_clients": {
        const q = String(args.query || "").trim().toLowerCase();
        const qDigits = cleanDigits(q);
        const stage = String(args.stage || "").trim().toUpperCase();
        const limit = Math.min(40, Math.max(1, Number(args.limit) || 15));
        const clients = (deps.getClients() || []).filter((c) => {
          if (stage && String(c.salesFunnelStage || "").toUpperCase() !== stage) return false;
          if (!q) return true;
          return (
            String(c.nombre || "").toLowerCase().includes(q) ||
            String(c.email || "").toLowerCase().includes(q) ||
            String(c.zonaDeseada || "").toLowerCase().includes(q) ||
            String(c.notas || "").toLowerCase().includes(q) ||
            (qDigits.length >= 4 && cleanDigits(c.telefono || "").includes(qDigits))
          );
        });
        const items = clients.slice(0, limit).map((c) => ({
          id: c.id,
          nombre: c.nombre,
          telefono: c.telefono,
          email: c.email || "",
          categoria: c.categoria || "CLIENTE_COMPRADOR",
          etapaEmbudo: c.salesFunnelStage || "LEAD",
          presupuesto: c.presupuesto || null,
          moneda: c.moneda || "USD",
          zonaDeseada: c.zonaDeseada || "",
          asesorResponsable: c.asesorResponsable || "",
          temperatura: c.temperaturaCliente || "TIBIO",
        }));
        recordAudit(source, toolName, `Búsqueda "${q || stage || "todos"}" -> ${items.length} resultados`, true);
        return { totalMatched: clients.length, clients: items };
      }

      case "get_client_details": {
        const client = findClientMatch(args.clientIdOrPhoneOrName);
        if (!client) {
          return { error: `No se encontró ningún cliente que coincida con "${args.clientIdOrPhoneOrName}".` };
        }
        const conv = client.telefono ? deps.findConversationByPhone(client.telefono) : null;
        const recentMessages = (conv?.mensajes || client.historialConversaciones || []).slice(-25).map((m: any) => ({
          remitente: m.remitente || (m.direccion === "SALIENTE" ? "ASESOR" : "CLIENTE"),
          texto: m.texto || m.contenido,
          fecha: m.fechaHoraLegible || m.timestamp,
        }));
        recordAudit(source, toolName, `Expediente consultado: ${client.nombre}`, true);
        return {
          id: client.id,
          nombre: client.nombre,
          telefono: client.telefono,
          email: client.email || "",
          categoria: client.categoria,
          salesFunnelStage: client.salesFunnelStage || "LEAD",
          presupuesto: client.presupuesto,
          moneda: client.moneda || "USD",
          zonaDeseada: client.zonaDeseada,
          tipoPropiedad: client.tipoPropiedad,
          asesorResponsable: client.asesorResponsable,
          notas: client.notas || "",
          recentWhatsAppMessages: recentMessages,
        };
      }

      case "create_client": {
        const nombre = String(args.nombre || "").trim();
        const telefono = String(args.telefono || "").trim();
        if (!nombre || !telefono) return { error: "Se requieren 'nombre' y 'telefono'." };
        const normPhone = normalizePhoneCR(telefono);
        const existing = findClientMatch(normPhone);
        if (existing) {
          return { alreadyExists: true, message: `Ya existe un contacto con ese teléfono: ${existing.nombre}`, clientId: existing.id };
        }
        const now = new Date().toISOString();
        const newClient = {
          id: `cli-mcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          nombre,
          nombreManual: true,
          telefono: normPhone.startsWith("+") ? normPhone : `+${normPhone}`,
          email: String(args.email || "").trim(),
          categoria: args.categoria || "CLIENTE_COMPRADOR",
          salesFunnelStage: "LEAD",
          presupuesto: args.presupuesto ? Number(args.presupuesto) : undefined,
          moneda: args.moneda || "USD",
          zonaDeseada: args.zonaDeseada || "",
          tipoPropiedad: args.tipoPropiedad || "",
          notas: args.notas || "",
          asesorResponsable: settings.agents?.[0]?.name || agencyName,
          canalOrigen: "GEMINI_ASSISTANT",
          fechaCreacion: now,
          fechaActualizacion: now,
          notasHistorial: [
            {
              id: `note-mcp-${Date.now()}`,
              fecha: now,
              autor: "Google Gemini Assistant",
              texto: `Contacto creado vía Asistente Gemini.${args.notas ? ` Notas: ${args.notas}` : ""}`,
              categoria: "CRM",
            },
          ],
          historialConversaciones: [],
        };
        deps.getClients().unshift(newClient);
        deps.saveClients();
        deps.broadcastRealtime?.("clients", { action: "created", id: newClient.id });
        recordAudit(source, toolName, `Cliente creado: ${nombre} (${newClient.telefono})`, true);
        return { success: true, client: { id: newClient.id, nombre: newClient.nombre, telefono: newClient.telefono } };
      }

      case "update_client": {
        const client = findClientMatch(args.clientIdOrPhoneOrName);
        if (!client) return { error: `Cliente no encontrado: "${args.clientIdOrPhoneOrName}"` };
        if (args.nombre) {
          client.nombre = String(args.nombre).trim();
          client.nombreManual = true;
        }
        if (args.telefono) client.telefono = `+${normalizePhoneCR(args.telefono)}`;
        if (args.email !== undefined) client.email = String(args.email).trim();
        if (args.presupuesto !== undefined) client.presupuesto = Number(args.presupuesto);
        if (args.moneda) client.moneda = String(args.moneda);
        if (args.zonaDeseada !== undefined) client.zonaDeseada = String(args.zonaDeseada);
        if (args.tipoPropiedad !== undefined) client.tipoPropiedad = String(args.tipoPropiedad);
        if (args.categoria) {
          client.categoria = String(args.categoria);
          client.clasificacionManual = true;
        }
        if (args.asesorResponsable) client.asesorResponsable = String(args.asesorResponsable);
        if (args.notaSeguimiento) {
          const noteText = String(args.notaSeguimiento).trim();
          client.notas = client.notas ? `${noteText}\n${client.notas}` : noteText;
          if (!Array.isArray(client.notasHistorial)) client.notasHistorial = [];
          client.notasHistorial.unshift({
            id: `note-mcp-${Date.now()}`,
            fecha: new Date().toISOString(),
            autor: "Google Gemini Assistant",
            texto: noteText,
            categoria: "SEGUIMIENTO",
          });
        }
        client.fechaActualizacion = new Date().toISOString();
        deps.saveClients();
        deps.broadcastRealtime?.("clients", { action: "updated", id: client.id });
        recordAudit(source, toolName, `Cliente actualizado: ${client.nombre}`, true);
        return { success: true, clientId: client.id, nombre: client.nombre, updatedAt: client.fechaActualizacion };
      }

      case "move_client_funnel_stage": {
        const client = findClientMatch(args.clientIdOrPhoneOrName);
        if (!client) return { error: `Cliente no encontrado: "${args.clientIdOrPhoneOrName}"` };
        const prevStage = client.salesFunnelStage || "LEAD";
        const newStage = String(args.newStage || "").trim().toUpperCase();
        const reason = String(args.reason || "Actualizado por Asistente Google Gemini").trim();
        const now = new Date().toISOString();
        client.salesFunnelStage = newStage;
        client.fechaActualizacion = now;
        client.ultimoMovimientoEmbudo = {
          etapaAnterior: prevStage,
          etapaNueva: newStage,
          motivo: reason,
          fecha: now,
          origen: "GEMINI_ASSISTANT",
        };
        if (!Array.isArray(client.notasHistorial)) client.notasHistorial = [];
        client.notasHistorial.unshift({
          id: `note-stage-${Date.now()}`,
          fecha: now,
          autor: "Google Gemini Assistant",
          texto: `Embudo actualizado: ${prevStage} → ${newStage}. Motivo: ${reason}`,
          categoria: "EMBUDO",
        });
        deps.saveClients();
        deps.broadcastRealtime?.("clients", { action: "stage_moved", id: client.id, newStage });
        recordAudit(source, toolName, `${client.nombre}: ${prevStage} → ${newStage}`, true);
        return { success: true, client: client.nombre, previousStage: prevStage, newStage };
      }

      case "search_properties": {
        const q = String(args.query || "").trim().toLowerCase();
        const op = String(args.operation || "").trim().toUpperCase();
        const st = String(args.status || "").trim().toUpperCase();
        const maxP = args.maxPriceUsd ? Number(args.maxPriceUsd) : null;
        const minP = args.minPriceUsd ? Number(args.minPriceUsd) : null;
        const limit = Math.min(30, Math.max(1, Number(args.limit) || 12));

        const matched = (deps.getProperties() || []).filter((p) => {
          if (st && String(p.status || "AVAILABLE").toUpperCase() !== st) return false;
          if (!st && (p.status === "INACTIVE" || p.status === "papelera")) return false;
          if (op && !String(p.operation || "").toUpperCase().includes(op)) return false;
          const price = Number(p.operation === "ALQUILER" ? p.rentPriceUsd || p.priceUsd : p.priceUsd) || 0;
          if (maxP && price > maxP) return false;
          if (minP && price < minP) return false;
          if (!q) return true;
          return (
            String(p.title || "").toLowerCase().includes(q) ||
            String(p.ref || "").toLowerCase().includes(q) ||
            String(p.location || "").toLowerCase().includes(q) ||
            String(p.provincia || "").toLowerCase().includes(q) ||
            String(p.canton || "").toLowerCase().includes(q) ||
            String(p.category || "").toLowerCase().includes(q) ||
            String(p.description || "").toLowerCase().includes(q)
          );
        });

        const items = matched.slice(0, limit).map((p) => ({
          id: p.id,
          ref: p.ref || p.id,
          title: p.title,
          operation: p.operation,
          category: p.category,
          status: p.status || "AVAILABLE",
          priceUsd: p.operation === "ALQUILER" ? p.rentPriceUsd || p.priceUsd : p.priceUsd,
          location: p.location || [p.canton, p.provincia].filter(Boolean).join(", "),
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          constructionM2: p.constructionM2,
          lotM2: p.lotM2,
          url: `${origin}/propiedad/${encodeURIComponent(String(p.id))}`,
        }));
        recordAudit(source, toolName, `Propiedades buscadas ("${q || op || "todas"}") -> ${items.length}`, true);
        return { totalMatched: matched.length, properties: items };
      }

      case "get_property_details": {
        const p = findPropertyMatch(args.propertyIdOrRef);
        if (!p) return { error: `Propiedad no encontrada: "${args.propertyIdOrRef}"` };
        recordAudit(source, toolName, `Propiedad consultada: ${p.ref || p.id}`, true);
        return {
          ...p,
          url: `${origin}/propiedad/${encodeURIComponent(String(p.id))}`,
        };
      }

      case "create_property": {
        const title = String(args.title || "").trim();
        if (!title) return { error: "El título de la propiedad es obligatorio." };
        const id = `prop-mcp-${Date.now().toString().slice(-6)}`;
        const newProp = {
          id,
          ref: `BF-${Date.now().toString().slice(-4)}`,
          title,
          operation: String(args.operation || "VENTA").toUpperCase(),
          category: args.category || "Casa",
          priceUsd: Number(args.priceUsd) || 0,
          location: String(args.location || "Costa Rica"),
          provincia: args.provincia || "",
          canton: args.canton || "",
          bedrooms: Number(args.bedrooms) || 0,
          bathrooms: Number(args.bathrooms) || 0,
          constructionM2: Number(args.constructionM2) || 0,
          lotM2: Number(args.lotM2) || 0,
          description: String(args.description || ""),
          status: "AVAILABLE",
          advisor: settings.agents?.[0]?.name || agencyName,
          images: [],
          imageUrl: "",
          createdAt: new Date().toISOString(),
        };
        deps.getProperties().unshift(newProp);
        deps.saveProperties();
        deps.broadcastRealtime?.("properties", { action: "created", id: newProp.id });
        recordAudit(source, toolName, `Propiedad creada: ${title} ($${newProp.priceUsd})`, true);
        return { success: true, property: { id: newProp.id, ref: newProp.ref, title: newProp.title, url: `${origin}/propiedad/${newProp.id}` } };
      }

      case "update_property": {
        const p = findPropertyMatch(args.propertyIdOrRef);
        if (!p) return { error: `Propiedad no encontrada: "${args.propertyIdOrRef}"` };
        if (args.title) p.title = String(args.title);
        if (args.priceUsd !== undefined) p.priceUsd = Number(args.priceUsd);
        if (args.status) p.status = String(args.status).toUpperCase();
        if (args.location) p.location = String(args.location);
        if (args.description !== undefined) p.description = String(args.description);
        p.updatedAt = new Date().toISOString();
        deps.saveProperties();
        deps.broadcastRealtime?.("properties", { action: "updated", id: p.id });
        recordAudit(source, toolName, `Propiedad actualizada: ${p.ref || p.id} (${p.status})`, true);
        return { success: true, id: p.id, ref: p.ref, status: p.status, priceUsd: p.priceUsd };
      }

      case "list_whatsapp_conversations": {
        const limit = Math.min(30, Math.max(1, Number(args.limit) || 15));
        const convs = (deps.getConversations() || [])
          .filter((c) => Array.isArray(c.mensajes) && c.mensajes.length > 0)
          .sort((a, b) => new Date(b.ultimaActualizacion || 0).getTime() - new Date(a.ultimaActualizacion || 0).getTime())
          .slice(0, limit)
          .map((c) => {
            const last = c.mensajes[c.mensajes.length - 1];
            return {
              nombre: c.clientNombre,
              telefono: c.clientTelefono,
              mensajesCount: c.mensajes.length,
              ultimoMensaje: last?.texto || "",
              remitenteUltimo: last?.remitente || "",
              fecha: c.fechaHoraLegible || c.ultimaActualizacion,
            };
          });
        recordAudit(source, toolName, `Listadas ${convs.length} conversaciones reales de WhatsApp`, true);
        return { total: convs.length, conversations: convs };
      }

      case "get_whatsapp_conversation": {
        const target = String(args.phoneOrName || "").trim();
        const client = findClientMatch(target);
        const phoneToLookup = client?.telefono || target;
        const conv = deps.findConversationByPhone(phoneToLookup);
        const limit = Math.min(60, Math.max(1, Number(args.limit) || 30));
        if (!conv || !Array.isArray(conv.mensajes) || conv.mensajes.length === 0) {
          return { found: false, message: `No hay conversación real de WhatsApp registrada aún para "${target}".` };
        }
        recordAudit(source, toolName, `Historial leído: ${conv.clientNombre} (${conv.mensajes.length} msgs)`, true);
        return {
          found: true,
          nombre: conv.clientNombre,
          telefono: conv.clientTelefono,
          totalMessages: conv.mensajes.length,
          messages: conv.mensajes.slice(-limit).map((m: any) => ({
            remitente: m.remitente,
            texto: m.texto,
            fecha: m.fechaHoraLegible || m.timestamp,
          })),
        };
      }

      case "send_whatsapp_message": {
        if (!config.allowDirectWhatsAppSend) {
          return { error: "El envío directo de WhatsApp está desactivado en la configuración del Conector Gemini." };
        }
        const rawTarget = String(args.toPhoneOrClientName || "").trim();
        const message = String(args.message || "").trim();
        if (!rawTarget || !message) return { error: "Se requieren 'toPhoneOrClientName' y 'message'." };
        // Seguridad anti-spam masivo: rechazar múltiples números separados por coma/punto y coma
        if (rawTarget.includes(",") || rawTarget.includes(";")) {
          return { error: "Por seguridad solo se permite enviar 1 mensaje de WhatsApp a un destinatario por solicitud." };
        }
        const matchedClient = findClientMatch(rawTarget);
        const targetPhone = normalizePhoneCR(matchedClient?.telefono || rawTarget);
        if (targetPhone.length < 8) {
          return { error: `No se pudo resolver un número de teléfono válido para "${rawTarget}".` };
        }
        const sent = await deps.sendWhatsAppMessage("agent-director", targetPhone, message);
        if (!sent) {
          recordAudit(source, toolName, `Falló envío WhatsApp a +${targetPhone} (sesión Baileys desconectada)`, false);
          return {
            success: false,
            error: "No se pudo enviar el WhatsApp porque la sesión Baileys de esta instancia no está conectada en este momento.",
          };
        }
        deps.recordOutgoingWhatsAppMessage(targetPhone, message, "agent-director");
        recordAudit(source, toolName, `WhatsApp enviado a ${matchedClient?.nombre || `+${targetPhone}`}: "${message.slice(0, 60)}"`, true);
        return {
          success: true,
          recipientName: matchedClient?.nombre || `+${targetPhone}`,
          phone: `+${targetPhone}`,
          messageSent: message,
        };
      }

      case "send_email_to_client": {
        if (!config.allowDirectEmailSend) {
          return { error: "El envío directo de correos está desactivado en la configuración del Conector Gemini." };
        }
        const rawTarget = String(args.toEmailOrClientName || "").trim();
        const subject = String(args.subject || "").trim();
        const body = String(args.body || "").trim();
        if (!rawTarget || !subject || !body) return { error: "Se requieren 'toEmailOrClientName', 'subject' y 'body'." };
        if (rawTarget.includes(",") || rawTarget.includes(";")) {
          return { error: "Por seguridad solo se permite enviar correo a 1 destinatario por solicitud." };
        }

        const matchedClient = rawTarget.includes("@") ? findClientMatch(rawTarget) : findClientMatch(rawTarget);
        const toEmail = rawTarget.includes("@") ? rawTarget : String(matchedClient?.email || "").trim();
        if (!toEmail || !toEmail.includes("@")) {
          return { error: `El contacto "${rawTarget}" no tiene correo electrónico registrado.` };
        }

        const accountsMap = deps.getEmailAccountsMap() || {};
        const verifiedAcc = Object.values(accountsMap).find((a) => a && a.verified && a.email && a.appPassword);
        const smtpUser = verifiedAcc?.email || process.env.SMTP_USER || "";
        const smtpPass = verifiedAcc?.appPassword || process.env.SMTP_PASS || "";
        const senderName = verifiedAcc?.senderName || agencyName;

        if (!smtpUser || !smtpPass) {
          recordAudit(source, toolName, `Sin cuenta Gmail/SMTP configurada para enviar a ${toEmail}`, false);
          return {
            success: false,
            error: "No hay cuenta Gmail/SMTP verificada configurada en el módulo de Correo del CRM para esta instancia.",
          };
        }

        const transporter = nodemailer.createTransport({
          service: "gmail",
          auth: { user: smtpUser, pass: smtpPass },
          connectionTimeout: 10000,
        });

        await transporter.sendMail({
          from: `"${senderName}" <${smtpUser}>`,
          to: toEmail,
          subject,
          text: body.replace(/<[^>]+>/g, ""),
          html: body.includes("<") ? body : `<div style="font-family:Arial,sans-serif;line-height:1.6;">${body.replace(/\n/g, "<br/>")}</div>`,
        });

        if (matchedClient) {
          if (!Array.isArray(matchedClient.notasHistorial)) matchedClient.notasHistorial = [];
          matchedClient.notasHistorial.unshift({
            id: `note-email-${Date.now()}`,
            fecha: new Date().toISOString(),
            autor: "Google Gemini Assistant",
            texto: `📧 Correo enviado a ${toEmail} — Asunto: "${subject}"`,
            categoria: "EMAIL",
          });
          deps.saveClients();
        }
        recordAudit(source, toolName, `Correo enviado a ${toEmail} (${subject.slice(0, 50)})`, true);
        return { success: true, from: smtpUser, to: toEmail, subject };
      }

      case "manage_calendar_events": {
        const action = String(args.action || "list").toLowerCase();
        const events = deps.getCalendarEvents() || [];
        if (action === "create") {
          const ev = {
            id: `evt-mcp-${Date.now()}`,
            title: String(args.title || "Visita / Cita Inmobiliaria"),
            date: String(args.date || new Date().toISOString().slice(0, 10)),
            time: String(args.time || "10:00"),
            clientName: String(args.clientName || ""),
            clientPhone: String(args.clientPhone || ""),
            notes: String(args.notes || "Agendada vía Google Gemini"),
            status: "CONFIRMADA",
            createdAt: new Date().toISOString(),
          };
          events.unshift(ev);
          deps.saveCalendarEvents();
          deps.broadcastRealtime?.("calendar", { action: "created", id: ev.id });
          recordAudit(source, toolName, `Cita agendada: ${ev.title} (${ev.date} ${ev.time})`, true);
          return { success: true, event: ev };
        }
        const upcoming = events.slice(0, 20);
        recordAudit(source, toolName, `Consultadas ${upcoming.length} citas del calendario`, true);
        return { total: events.length, events: upcoming };
      }

      case "get_blog_and_posts": {
        const action = String(args.action || "list").toLowerCase();
        if (action === "create") {
          const title = String(args.title || "").trim();
          const contentHtml = String(args.contentHtml || "").trim();
          if (!title || !contentHtml) return { error: "Se requieren 'title' y 'contentHtml'." };
          const saved = deps.saveBlogPost({
            title,
            category: args.category || "Guía Inmobiliaria",
            contentHtml,
            status: String(args.status || "DRAFT").toUpperCase() === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          });
          recordAudit(source, toolName, `Artículo Blog creado: ${title} (${saved.status})`, true);
          return { success: true, post: { id: saved.id, slug: saved.slug, status: saved.status, url: `${origin}/blog/${saved.slug}` } };
        }
        const posts = (deps.getBlogPosts() || []).slice(0, 20).map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          status: p.status,
          viewsCount: p.viewsCount || 0,
          url: `${origin}/blog/${p.slug}`,
        }));
        recordAudit(source, toolName, `Listados ${posts.length} artículos del blog`, true);
        return { total: posts.length, posts };
      }

      default:
        return { error: `Herramienta MCP no reconocida: ${toolName}` };
    }
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // 1. DISCOVERY & OAUTH 2.0 (RFC 9728 / RFC 8414 / RFC 7591 + PKCE) PARA GEMINI APP
  // ══════════════════════════════════════════════════════════════════════════════
  app.get("/.well-known/oauth-protected-resource", (req, res) => {
    const origin = resolveCanonicalOrigin(req, deps.getSettings());
    res.json({
      resource: `${origin}/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      scopes_supported: ["crm:full"],
    });
  });

  app.get("/.well-known/oauth-authorization-server", (req, res) => {
    const origin = resolveCanonicalOrigin(req, deps.getSettings());
    res.json({
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/oauth/token`,
      registration_endpoint: `${origin}/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256", "plain"],
      token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
      scopes_supported: ["crm:full"],
    });
  });

  app.post("/oauth/register", (req, res) => {
    const body = req.body || {};
    const clientId = `mcp_cli_${crypto.randomBytes(12).toString("hex")}`;
    const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
    const clientName = String(body.client_name || "Google Gemini Connector");
    registeredOauthClients.set(clientId, { client_id: clientId, client_name: clientName, redirect_uris: redirectUris });
    res.status(201).json({
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    });
  });

  app.get("/oauth/authorize", (req, res) => {
    const agencyName = deps.getSettings()?.agencyName || "BrokerFlow CRM";
    const clientId = String(req.query.client_id || "");
    const redirectUri = String(req.query.redirect_uri || "");
    const state = String(req.query.state || "");
    const codeChallenge = String(req.query.code_challenge || "");
    const codeChallengeMethod = String(req.query.code_challenge_method || "");

    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Autorizar Google Gemini — ${esc(agencyName)}</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#090d16;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}
    .card{max-width:420px;width:100%;background:#111827;border:1px solid rgba(212,175,55,.35);border-radius:20px;padding:28px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
    h1{font-size:20px;margin:0 0 8px;color:#D4AF37}
    p{font-size:13px;color:#94a3b8;line-height:1.5;margin:0 0 18px}
    label{display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:#e2e8f0}
    input[type=password]{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#090d16;color:#fff;font-size:13px;margin-bottom:16px}
    button{width:100%;padding:12px;border-radius:12px;border:none;background:#D4AF37;color:#000;font-weight:800;font-size:14px;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    <h1>Conectar Google Gemini</h1>
    <p>Autoriza acceso permanente a <strong>${esc(agencyName)}</strong> para gestionar contactos, propiedades, embudos, WhatsApp y correos desde tu app de Google Gemini.</p>
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="${esc(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${esc(redirectUri)}" />
      <input type="hidden" name="state" value="${esc(state)}" />
      <input type="hidden" name="code_challenge" value="${esc(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${esc(codeChallengeMethod)}" />
      <label>Token Secreto del Conector (disponible en tu CRM → Copiloto AI)</label>
      <input type="password" name="connector_token" required placeholder="bf_mcp_..." />
      <button type="submit">Autorizar Conexión Permanente</button>
    </form>
  </div>
</body>
</html>`);
  });

  app.post("/oauth/authorize", (req, res) => {
    const body = req.body || {};
    const providedToken = String(body.connector_token || "").trim();
    const redirectUri = String(body.redirect_uri || "").trim();
    const state = String(body.state || "").trim();
    if (!providedToken || providedToken !== config.connectorToken) {
      return res.status(403).send("Token del conector inválido. Copia el token exacto desde tu CRM → Copiloto AI (Gemini).");
    }
    const code = crypto.randomBytes(24).toString("hex");
    oauthAuthCodes.set(code, {
      clientId: String(body.client_id || "gemini-app"),
      redirectUri,
      codeChallenge: String(body.code_challenge || ""),
      codeChallengeMethod: String(body.code_challenge_method || ""),
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
    const sep = redirectUri.includes("?") ? "&" : "?";
    return res.redirect(`${redirectUri}${sep}code=${encodeURIComponent(code)}${state ? `&state=${encodeURIComponent(state)}` : ""}`);
  });

  app.post("/oauth/token", (req, res) => {
    const body = req.body || {};
    const grantType = String(body.grant_type || "");

    if (grantType === "authorization_code") {
      const code = String(body.code || "");
      const entry = oauthAuthCodes.get(code);
      if (!entry || entry.expiresAt < Date.now()) {
        return res.status(400).json({ error: "invalid_grant", error_description: "Código de autorización inválido o expirado" });
      }
      if (entry.codeChallenge && body.code_verifier) {
        const verifier = String(body.code_verifier);
        const computed =
          entry.codeChallengeMethod === "S256"
            ? crypto.createHash("sha256").update(verifier).digest("base64url")
            : verifier;
        if (computed !== entry.codeChallenge) {
          return res.status(400).json({ error: "invalid_grant", error_description: "PKCE code_verifier inválido" });
        }
      }
      oauthAuthCodes.delete(code);
      const accessToken = generateSecureToken("bf_oa");
      const refreshToken = generateSecureToken("bf_rf");
      config.oauthTokens.push({
        accessToken,
        refreshToken,
        clientId: entry.clientId,
        createdAt: new Date().toISOString(),
      });
      if (config.oauthTokens.length > 20) config.oauthTokens = config.oauthTokens.slice(-20);
      persistConfig();

      return res.json({
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: 31536000,
        refresh_token: refreshToken,
        scope: "crm:full",
      });
    }

    if (grantType === "refresh_token") {
      const rf = String(body.refresh_token || "");
      const found = config.oauthTokens.find((t) => t.refreshToken === rf);
      if (!found) {
        return res.status(400).json({ error: "invalid_grant" });
      }
      return res.json({
        access_token: found.accessToken,
        token_type: "Bearer",
        expires_in: 31536000,
        refresh_token: found.refreshToken,
        scope: "crm:full",
      });
    }

    return res.status(400).json({ error: "unsupported_grant_type" });
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // 2. ENDPOINT MCP STREAMABLE HTTP (`POST /mcp`, `GET /mcp`, `DELETE /mcp`)
  // ══════════════════════════════════════════════════════════════════════════════
  app.options("/mcp", (_req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Mcp-Session-Id");
    res.status(204).end();
  });

  app.get("/mcp", (req, res) => {
    const origin = resolveCanonicalOrigin(req, deps.getSettings());
    const token = extractBearerToken(req);
    if (!isValidConnectorToken(token)) {
      res.setHeader("WWW-Authenticate", `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`);
      return res.status(401).json({ error: "unauthorized", message: "Se requiere token Bearer u OAuth 2.0 válido." });
    }
    res.json({
      name: `${deps.getSettings()?.agencyName || "BrokerFlow"} MCP Connector`,
      protocol: "Model Context Protocol (StreamableHTTP)",
      version: "1.0.0",
      toolsCount: MCP_TOOL_DEFINITIONS.length,
      endpoint: `${origin}/mcp`,
    });
  });

  app.delete("/mcp", (_req, res) => {
    res.status(204).end();
  });

  app.post("/mcp", async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    const origin = resolveCanonicalOrigin(req, deps.getSettings());
    const token = extractBearerToken(req);
    if (!isValidConnectorToken(token)) {
      res.setHeader("WWW-Authenticate", `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`);
      return res.status(401).json({
        jsonrpc: "2.0",
        id: req.body?.id ?? null,
        error: { code: -32001, message: "Unauthorized: Token del conector MCP inválido o ausente." },
      });
    }

    const rpc = req.body || {};
    const id = rpc.id ?? null;
    const method = String(rpc.method || "");
    const params = rpc.params || {};

    try {
      if (method === "initialize") {
        const agencyName = deps.getSettings()?.agencyName || "BrokerFlow CRM";
        return res.json({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: params.protocolVersion || "2025-03-26",
            capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
            serverInfo: {
              name: `${agencyName} CRM Connector`,
              version: "1.0.0",
            },
          },
        });
      }

      if (method === "notifications/initialized") {
        return res.status(202).end();
      }

      if (method === "ping") {
        return res.json({ jsonrpc: "2.0", id, result: {} });
      }

      if (method === "tools/list") {
        return res.json({
          jsonrpc: "2.0",
          id,
          result: { tools: MCP_TOOL_DEFINITIONS },
        });
      }

      if (method === "resources/list") {
        return res.json({
          jsonrpc: "2.0",
          id,
          result: {
            resources: [
              {
                uri: `crm://${deps.instanceKey}/overview`,
                name: "Resumen Ejecutivo del CRM",
                mimeType: "application/json",
              },
            ],
          },
        });
      }

      if (method === "tools/call") {
        const toolName = String(params.name || "");
        const toolArgs = params.arguments && typeof params.arguments === "object" ? params.arguments : {};
        const resultData = await executeTool(toolName, toolArgs, origin, "MCP_GEMINI_APP");
        return res.json({
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(resultData, null, 2) }],
            isError: Boolean(resultData?.error),
          },
        });
      }

      return res.json({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Método MCP no soportado: ${method}` },
      });
    } catch (err: any) {
      return res.status(500).json({
        jsonrpc: "2.0",
        id,
        error: { code: -32603, message: err?.message || "Error interno ejecutando herramienta MCP" },
      });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // 3. ADMINISTRACIÓN DEL CONECTOR EN CRM (SOLO ASESOR TITULAR)
  // ══════════════════════════════════════════════════════════════════════════════
  app.get("/api/gemini-connector/config", (req, res) => {
    const actor = deps.resolveActor(req, deps.getSettings());
    if (!actor && !deps.isPinAuthorized(req)) {
      return res.status(401).json({ success: false, error: "Sesión CRM requerida" });
    }
    if (actor && actor.crmRole === "ASESOR") {
      return res.status(403).json({ success: false, error: "Solo el Asesor Titular puede administrar el Conector Google Gemini." });
    }
    const origin = resolveCanonicalOrigin(req, deps.getSettings());
    const waStatus = deps.getWhatsAppStatus();
    const accountsMap = deps.getEmailAccountsMap() || {};
    const hasVerifiedEmail = Object.values(accountsMap).some((a) => a && a.verified) || Boolean(process.env.SMTP_USER);

    res.json({
      success: true,
      mcpUrl: `${origin}/mcp`,
      oauthMetadataUrl: `${origin}/.well-known/oauth-protected-resource`,
      enabled: config.enabled,
      connectorToken: config.connectorToken,
      allowDirectWhatsAppSend: config.allowDirectWhatsAppSend,
      allowDirectEmailSend: config.allowDirectEmailSend,
      connectedOAuthSessions: config.oauthTokens.length,
      whatsappConnected: waStatus.connected,
      whatsappPhone: waStatus.phone || "",
      emailConfigured: hasVerifiedEmail,
      toolsCount: MCP_TOOL_DEFINITIONS.length,
      tools: MCP_TOOL_DEFINITIONS.map((t) => ({ name: t.name, description: t.description })),
      auditLog: config.auditLog.slice(0, 30),
    });
  });

  app.post("/api/gemini-connector/config", (req, res) => {
    const actor = deps.resolveActor(req, deps.getSettings());
    if (!actor && !deps.isPinAuthorized(req)) {
      return res.status(401).json({ success: false, error: "Sesión CRM requerida" });
    }
    if (actor && actor.crmRole === "ASESOR") {
      return res.status(403).json({ success: false, error: "Solo el Asesor Titular puede modificar el Conector Google Gemini." });
    }
    const body = req.body || {};
    if (typeof body.enabled === "boolean") config.enabled = body.enabled;
    if (typeof body.allowDirectWhatsAppSend === "boolean") config.allowDirectWhatsAppSend = body.allowDirectWhatsAppSend;
    if (typeof body.allowDirectEmailSend === "boolean") config.allowDirectEmailSend = body.allowDirectEmailSend;
    if (body.rotateToken === true) {
      config.connectorToken = generateSecureToken("bf_mcp");
      config.oauthTokens = [];
    }
    persistConfig();
    res.json({
      success: true,
      enabled: config.enabled,
      connectorToken: config.connectorToken,
      allowDirectWhatsAppSend: config.allowDirectWhatsAppSend,
      allowDirectEmailSend: config.allowDirectEmailSend,
      connectedOAuthSessions: config.oauthTokens.length,
    });
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // 4. EJECUTOR AGÉNTICO GEMINI CON FUNCTION CALLING DENTRO DEL CRM
  // ══════════════════════════════════════════════════════════════════════════════
  app.post("/api/gemini-connector/execute", async (req, res) => {
    const actor = deps.resolveActor(req, deps.getSettings());
    if (!actor && !deps.isPinAuthorized(req)) {
      return res.status(401).json({ success: false, error: "Sesión CRM requerida" });
    }
    if (actor && actor.crmRole === "ASESOR") {
      return res.status(403).json({ success: false, error: "Solo el Asesor Titular puede usar el Modo Control Total." });
    }

    const promptText = String(req.body?.prompt || "").trim();
    if (!promptText) {
      return res.status(400).json({ success: false, error: "Escribe una instrucción para Gemini." });
    }

    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      return res.status(500).json({ success: false, error: "GEMINI_API_KEY no configurada en el servidor." });
    }

    try {
      const origin = resolveCanonicalOrigin(req, deps.getSettings());
      const agencyName = deps.getSettings()?.agencyName || "Agencia Inmobiliaria";
      const ai = new GoogleGenAI({ apiKey });

      const functionDeclarations = MCP_TOOL_DEFINITIONS.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: {
          type: Type.OBJECT,
          properties: Object.fromEntries(
            Object.entries(t.inputSchema.properties || {}).map(([k, v]: [string, any]) => [
              k,
              {
                type: v.type === "number" ? Type.NUMBER : Type.STRING,
                description: v.description || k,
              },
            ])
          ),
          required: t.inputSchema.required || [],
        },
      }));

      const contents: any[] = [{ role: "user", parts: [{ text: promptText }] }];
      const actionsExecuted: Array<{ tool: string; args: any; result: any }> = [];

      // Bucle agéntico (hasta 5 pasos encadenados: ej. buscar cliente -> buscar propiedad -> enviar WhatsApp -> mover embudo)
      let finalReply = "";
      for (let step = 0; step < 5; step++) {
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents,
          config: {
            systemInstruction: `Eres el Asistente Ejecutivo Personal de ${agencyName} con control directo sobre el CRM (${origin}).
Tienes permiso explícito del Asesor Titular para consultar/editar contactos, propiedades, embudos, calendario, blog y ENVIAR mensajes de WhatsApp y correos electrónicos al instante cuando te lo pida.
Responde siempre en español, de forma ejecutiva, clara y confirmando exactamente qué acciones ejecutaste.`,
            tools: [{ functionDeclarations }],
          },
        });

        const calls = response.functionCalls;
        if (calls && calls.length > 0) {
          const modelParts = response.candidates?.[0]?.content?.parts || [];
          contents.push({ role: "model", parts: modelParts });

          const responseParts: any[] = [];
          for (const call of calls) {
            const toolName = String(call.name || "");
            const toolArgs = (call.args || {}) as Record<string, any>;
            const toolResult = await executeTool(toolName, toolArgs, origin, "CRM_COPILOT");
            actionsExecuted.push({ tool: toolName, args: toolArgs, result: toolResult });
            responseParts.push({
              functionResponse: {
                name: toolName,
                response: { result: toolResult },
              },
            });
          }
          contents.push({ role: "user", parts: responseParts });
          continue;
        }

        finalReply = (response.text || "").trim();
        break;
      }

      res.json({
        success: true,
        reply: finalReply || "Acción ejecutada correctamente.",
        actionsExecuted,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error ejecutando asistente Gemini" });
    }
  });
}
