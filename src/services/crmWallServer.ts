import fs from "fs";
import type { Express, Request, Response } from "express";
import type {
  WallScope,
  WallChannelId,
  WallPostType,
  WallPostStatus,
  WallPost,
  WallComment,
  WallPropertyAttachment,
  AgencyNewsItem,
} from "../types";
import { resolveActor, isTitular, SUPER_ADMIN, type CrmActor } from "./crmServerSecurity";
import { getNetworkCountryByCode } from "../utils/networkCountries";
import {
  isNetworkEnabledForInstance,
  getNetworkHubMode,
  listNetworkPosts,
  getNetworkPostById,
  upsertNetworkPost,
  deleteNetworkPost,
} from "./crmNetworkHub";

const WALL_FILE = "cached_wall_posts.json";
const NEWS_FILE = "cached_news_feed.json";

const VALID_CHANNELS: WallChannelId[] = [
  "GENERAL",
  "RESIDENCIAL",
  "INDUSTRIAL",
  "COMERCIAL",
  "LOTES",
  "ALQUILERES",
];

const VALID_POST_TYPES: WallPostType[] = [
  "SOLICITUD",
  "PROPIEDAD",
  "COMUNICADO",
  "PROCESO_NEGOCIO",
];

const VALID_STATUSES: WallPostStatus[] = ["ACTIVA", "EN_NEGOCIACION", "RESUELTA"];

let cachedLocalWallPosts: WallPost[] = [];
let cachedNewsFeed: AgencyNewsItem[] = [];

function loadJsonArray<T>(filePath: string): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn(`[CRM-Wall] Error leyendo ${filePath}:`, e);
  }
  return [];
}

function saveLocalWallPosts() {
  try {
    fs.writeFileSync(WALL_FILE, JSON.stringify(cachedLocalWallPosts, null, 2), "utf8");
  } catch (e) {
    console.warn("[CRM-Wall] Error guardando muro interno:", e);
  }
}

function saveNewsFeed() {
  try {
    fs.writeFileSync(NEWS_FILE, JSON.stringify(cachedNewsFeed.slice(0, 300), null, 2), "utf8");
  } catch (e) {
    console.warn("[CRM-Wall] Error guardando novedades:", e);
  }
}

export function initCrmWallStorage() {
  cachedLocalWallPosts = loadJsonArray<WallPost>(WALL_FILE);
  cachedNewsFeed = loadJsonArray<AgencyNewsItem>(NEWS_FILE);
}

function resolveInstanceCountryCode(settings: any): string {
  const fromEnv = String(process.env.INSTANCE_COUNTRY_CODE || "").toUpperCase().trim();
  if (fromEnv) return fromEnv;
  const fromSettings = String(settings?.countryCode || "").toUpperCase().trim();
  if (fromSettings) return fromSettings;
  return "CR";
}

function resolveOriginDomain(settings: any): string {
  const dom = String(settings?.customDomain || settings?.website || "").trim();
  if (!dom) return "";
  return dom.startsWith("http") ? dom.replace(/\/+$/, "") : `https://${dom.replace(/\/+$/, "")}`;
}

/** Construye un adjunto seguro de propiedad (NUNCA incluye datos del propietario). */
export function buildSafePropertyAttachment(
  prop: any,
  originMeta?: { instanceKey: string; agencyName: string; domain: string; countryCode: string }
): WallPropertyAttachment | undefined {
  if (!prop || !prop.id) return undefined;
  const refOrId = String(prop.ref || prop.id).trim();
  const publicShareUrl =
    originMeta?.domain && refOrId
      ? `${originMeta.domain}/ficha/${encodeURIComponent(refOrId)}?mode=colegaje`
      : undefined;

  return {
    propertyId: String(prop.id),
    ref: prop.ref ? String(prop.ref) : undefined,
    title: String(prop.title || "Propiedad"),
    location: prop.location || prop.zone || "",
    category: prop.category || "",
    operation: prop.operation || "VENTA",
    priceUsd: typeof prop.priceUsd === "number" ? prop.priceUsd : Number(prop.priceUsd) || 0,
    priceCrc: typeof prop.priceCrc === "number" ? prop.priceCrc : undefined,
    rentPriceUsd: typeof prop.rentPriceUsd === "number" ? prop.rentPriceUsd : undefined,
    currencyPrimary: prop.currencyPrimary === "CRC" ? "CRC" : "USD",
    imageUrl: prop.imageUrl || (Array.isArray(prop.galleryImages) ? prop.galleryImages[0] : "") || "",
    advisorName: prop.asesorNombre || prop.advisorName || "",
    advisorId: prop.asesorId || prop.advisorId || "",
    originInstanceKey: originMeta?.instanceKey,
    originAgencyName: originMeta?.agencyName,
    originDomain: originMeta?.domain,
    publicShareUrl,
    countryCode: originMeta?.countryCode,
  };
}

/** Compatibilidad: ya NO agrega automáticamente propiedades a Novedades (el Asesor Maestro decide). */
export function recordPropertyCreatedNews(_prop: any, _actor?: CrmActor | null) {
  // Las propiedades nuevas inician ocultas en Novedades (mostrarEnNovedades: false)
  // hasta que el Asesor Maestro decida mostrarlas via POST /api/properties/:id/toggle-news.
}

function actorOwnsItem(actor: CrmActor, authorId?: string, authorEmail?: string): boolean {
  const aEm = String(actor.email || "").toLowerCase().trim();
  const tEm = String(authorEmail || "").toLowerCase().trim();
  if (aEm && tEm && aEm === tEm) return true;
  if (actor.agentId && authorId && actor.agentId === authorId) return true;
  if (actor.uid && authorId && actor.uid === authorId) return true;
  return false;
}

/** Moderador global silencioso: nunca se revela a otros usuarios en UI ni en mensajes de error. */
function isSilentGlobalModerator(actor: CrmActor | null): boolean {
  if (!actor) return false;
  return String(actor.email || "").toLowerCase().trim() === SUPER_ADMIN;
}

function canModeratePost(actor: CrmActor, post: WallPost, myInstanceKey: string): boolean {
  if (actorOwnsItem(actor, post.authorId, post.authorEmail)) return true;
  if (isSilentGlobalModerator(actor)) return true;
  if (isTitular(actor)) {
    if ((post.scope || "INTERNO") === "INTERNO") return true;
    // En Red de Agencias, el Titular modera publicaciones de su propia agencia
    return !post.originInstanceKey || post.originInstanceKey === myInstanceKey;
  }
  return false;
}

function canPinPost(actor: CrmActor, post: WallPost, myInstanceKey: string): boolean {
  if (isSilentGlobalModerator(actor)) return true;
  if (isTitular(actor)) {
    if ((post.scope || "INTERNO") === "INTERNO") return true;
    return post.originInstanceKey === myInstanceKey;
  }
  return false;
}

function canModerateComment(actor: CrmActor, cmt: WallComment, postScope: WallScope, myInstanceKey: string): boolean {
  if (actorOwnsItem(actor, cmt.authorId, cmt.authorEmail)) return true;
  if (isSilentGlobalModerator(actor)) return true;
  if (isTitular(actor)) {
    if (postScope === "INTERNO") return true;
    return !cmt.originInstanceKey || cmt.originInstanceKey === myInstanceKey;
  }
  return false;
}

function decoratePostForActor(post: WallPost, actor: CrmActor, myInstanceKey: string) {
  const scope: WallScope = post.scope === "RED_AGENCIAS" ? "RED_AGENCIAS" : "INTERNO";
  return {
    ...post,
    scope,
    canModerate: canModeratePost(actor, post, myInstanceKey),
    canPin: canPinPost(actor, post, myInstanceKey),
    comments: (post.comments || []).map((c) => ({
      ...c,
      canModerate: canModerateComment(actor, c, scope, myInstanceKey),
    })),
  };
}

function getActorPhoto(actor: CrmActor, settings: any): string {
  const agents: any[] = Array.isArray(settings?.agents) ? settings.agents : [];
  const ag = agents.find(
    (a) =>
      (actor.agentId && a?.id === actor.agentId) ||
      (actor.email && String(a?.email || "").toLowerCase().trim() === actor.email.toLowerCase().trim())
  );
  return ag?.photoUrl || ag?.avatarUrl || "";
}

export function registerCrmWallRoutes(
  app: Express,
  deps: {
    getSettings: () => any;
    getProperties: () => any[];
    persistProperties: () => void;
    isPinAuthorized: (req: Request) => boolean;
    instanceKey: string;
    port: number;
  }
) {
  initCrmWallStorage();

  const myInstanceKey = String(process.env.NETWORK_INSTANCE_KEY || deps.instanceKey || `inst-${deps.port}`).trim();

  function requireCrmUser(req: Request, res: Response): CrmActor | null {
    const settings = deps.getSettings();
    const actor = resolveActor(req, settings);
    if (actor) return actor;
    if (deps.isPinAuthorized(req)) {
      return {
        uid: "titular-pin",
        email: settings?.generalEmail || "titular@agencia.com",
        name: settings?.agencyName ? `${settings.agencyName} (Titular)` : "Asesor Titular",
        crmRole: "TITULAR",
        agentId: settings?.agents?.find((a: any) => a?.isMaster || a?.isPrimary)?.id || "",
        phoneWhatsapp: settings?.generalWhatsapp || "",
      };
    }
    res.status(401).json({ success: false, error: "Sesión CRM requerida para acceder al Muro y Novedades." });
    return null;
  }

  function getOriginMeta() {
    const settings = deps.getSettings();
    const countryCode = resolveInstanceCountryCode(settings);
    const country = getNetworkCountryByCode(countryCode);
    return {
      instanceKey: myInstanceKey,
      agencyName: String(settings?.agencyName || process.env.INSTANCE_NAME || "Agencia BrokerFlow").trim(),
      domain: resolveOriginDomain(settings),
      port: deps.port,
      countryCode: country.code,
      countryName: country.name,
    };
  }

  // GET /api/wall/meta (información pública interna para el CRM, sin exponer roles secretos)
  app.get("/api/wall/meta", (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;
    const origin = getOriginMeta();
    res.json({
      success: true,
      instanceKey: origin.instanceKey,
      agencyName: origin.agencyName,
      countryCode: origin.countryCode,
      countryName: origin.countryName,
      networkEnabled: isNetworkEnabledForInstance(),
      hubMode: getNetworkHubMode(),
    });
  });

  // GET /api/wall/posts?scope=INTERNO|RED_AGENCIAS&channel=...&country=...&agency=...
  app.get("/api/wall/posts", async (req, res) => {
    try {
      const actor = requireCrmUser(req, res);
      if (!actor) return;

      const scopeQ: WallScope =
        String(req.query.scope || "INTERNO").toUpperCase().trim() === "RED_AGENCIAS"
          ? "RED_AGENCIAS"
          : "INTERNO";

      if (scopeQ === "RED_AGENCIAS" && !isNetworkEnabledForInstance()) {
        return res.json({
          success: true,
          scope: scopeQ,
          networkEnabled: false,
          posts: [],
          channelCounts: {},
          total: 0,
        });
      }

      const rawList: WallPost[] =
        scopeQ === "RED_AGENCIAS" ? await listNetworkPosts() : [...cachedLocalWallPosts];

      const channelQ = String(req.query.channel || "").toUpperCase().trim();
      const countryQ = String(req.query.country || "").toUpperCase().trim();
      const agencyQ = String(req.query.agency || "").toLowerCase().trim();
      const advisorQ = String(req.query.advisor || "").toLowerCase().trim();
      const zoneQ = String(req.query.zone || "").toLowerCase().trim();
      const propTypeQ = String(req.query.propertyType || "").toLowerCase().trim();
      const postTypeQ = String(req.query.postType || "").toUpperCase().trim();
      const statusQ = String(req.query.status || "").toUpperCase().trim();
      const q = String(req.query.q || "").toLowerCase().trim();

      let list = [...rawList];
      if (channelQ && channelQ !== "ALL" && VALID_CHANNELS.includes(channelQ as WallChannelId)) {
        list = list.filter((p) => p.channel === channelQ);
      }
      if (countryQ && countryQ !== "ALL" && countryQ !== "TODOS") {
        list = list.filter((p) => String(p.countryCode || "CR").toUpperCase() === countryQ);
      }
      if (agencyQ && agencyQ !== "all" && agencyQ !== "todas") {
        list = list.filter(
          (p) =>
            String(p.originAgencyName || "").toLowerCase().includes(agencyQ) ||
            String(p.originInstanceKey || "").toLowerCase() === agencyQ
        );
      }
      if (advisorQ && advisorQ !== "all" && advisorQ !== "todos") {
        list = list.filter(
          (p) =>
            p.authorId.toLowerCase() === advisorQ ||
            p.authorEmail.toLowerCase() === advisorQ ||
            p.authorName.toLowerCase().includes(advisorQ)
        );
      }
      if (zoneQ && zoneQ !== "all" && zoneQ !== "todas") {
        list = list.filter((p) => {
          const hay = `${p.zone || ""} ${p.title || ""} ${p.content || ""} ${p.attachedProperty?.location || ""}`.toLowerCase();
          return hay.includes(zoneQ);
        });
      }
      if (propTypeQ && propTypeQ !== "all" && propTypeQ !== "todos") {
        list = list.filter((p) => {
          const hay = `${p.propertyType || ""} ${p.attachedProperty?.category || ""} ${p.title || ""}`.toLowerCase();
          return hay.includes(propTypeQ);
        });
      }
      if (postTypeQ && postTypeQ !== "ALL" && VALID_POST_TYPES.includes(postTypeQ as WallPostType)) {
        list = list.filter((p) => p.postType === postTypeQ);
      }
      if (statusQ && statusQ !== "ALL" && VALID_STATUSES.includes(statusQ as WallPostStatus)) {
        list = list.filter((p) => p.status === statusQ);
      }
      if (q) {
        list = list.filter((p) => {
          const commentsText = (p.comments || []).map((c) => `${c.authorName} ${c.content}`).join(" ");
          const hay = `${p.title || ""} ${p.content || ""} ${p.zone || ""} ${p.propertyType || ""} ${p.budgetText || ""} ${p.authorName} ${p.originAgencyName || ""} ${p.countryName || ""} ${p.attachedProperty?.ref || ""} ${p.attachedProperty?.title || ""} ${commentsText}`.toLowerCase();
          return hay.includes(q);
        });
      }

      list.sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      const channelCounts: Record<string, number> = {};
      for (const ch of VALID_CHANNELS) {
        channelCounts[ch] = rawList.filter((p) => p.channel === ch).length;
      }

      res.json({
        success: true,
        scope: scopeQ,
        networkEnabled: isNetworkEnabledForInstance(),
        posts: list.map((p) => decoratePostForActor(p, actor, myInstanceKey)),
        channelCounts,
        total: rawList.length,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error cargando muro" });
    }
  });

  // POST /api/wall/posts (scope: INTERNO o RED_AGENCIAS)
  app.post("/api/wall/posts", async (req, res) => {
    try {
      const actor = requireCrmUser(req, res);
      if (!actor) return;

      const b = req.body || {};
      const scope: WallScope =
        String(b.scope || "INTERNO").toUpperCase().trim() === "RED_AGENCIAS"
          ? "RED_AGENCIAS"
          : "INTERNO";

      if (scope === "RED_AGENCIAS" && !isNetworkEnabledForInstance()) {
        return res.status(403).json({ success: false, error: "La Red Inter-Agencias está deshabilitada en esta instancia." });
      }

      const channel: WallChannelId = VALID_CHANNELS.includes(String(b.channel || "").toUpperCase() as WallChannelId)
        ? (String(b.channel).toUpperCase() as WallChannelId)
        : "GENERAL";
      const postType: WallPostType = VALID_POST_TYPES.includes(String(b.postType || "").toUpperCase() as WallPostType)
        ? (String(b.postType).toUpperCase() as WallPostType)
        : "SOLICITUD";
      const content = String(b.content || "").trim();
      const title = String(b.title || "").trim();

      if (!content && !title && !b.attachedPropertyId && !b.externalLink) {
        return res.status(400).json({ success: false, error: "Escriba un mensaje o adjunte una propiedad para publicar." });
      }

      const origin = getOriginMeta();
      const chosenCountry = getNetworkCountryByCode(b.countryCode || origin.countryCode);

      let attachedProperty: WallPropertyAttachment | undefined;
      if (b.attachedPropertyId) {
        const found = deps.getProperties().find(
          (p: any) => String(p?.id) === String(b.attachedPropertyId) || String(p?.ref || "") === String(b.attachedPropertyId)
        );
        if (found) {
          attachedProperty = buildSafePropertyAttachment(found, {
            instanceKey: origin.instanceKey,
            agencyName: origin.agencyName,
            domain: origin.domain,
            countryCode: chosenCountry.code,
          });
        }
      }

      const settings = deps.getSettings();
      const now = new Date().toISOString();
      const allowPin = Boolean(b.pinned) && (isTitular(actor) || isSilentGlobalModerator(actor));
      const newPost: WallPost = {
        id: `${scope === "RED_AGENCIAS" ? "net" : "post"}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        scope,
        channel,
        postType,
        status: "ACTIVA",
        pinned: allowPin,
        countryCode: chosenCountry.code,
        countryName: chosenCountry.name,
        originInstanceKey: origin.instanceKey,
        originAgencyName: origin.agencyName,
        originDomain: origin.domain,
        originPort: origin.port,
        title: title || undefined,
        content,
        zone: String(b.zone || "").trim() || attachedProperty?.location || undefined,
        propertyType: String(b.propertyType || "").trim() || attachedProperty?.category || undefined,
        operation: b.operation === "ALQUILER" || b.operation === "AMBAS" ? b.operation : b.operation === "VENTA" ? "VENTA" : undefined,
        budgetText: String(b.budgetText || "").trim() || undefined,
        externalLink: String(b.externalLink || "").trim() || undefined,
        attachedProperty,
        authorId: actor.agentId || actor.uid,
        authorEmail: actor.email,
        authorName: actor.name,
        authorPhone: actor.phoneWhatsapp || "",
        authorPhotoUrl: getActorPhoto(actor, settings),
        authorRole: actor.crmRole,
        comments: [],
        createdAt: now,
        updatedAt: now,
      };

      if (scope === "RED_AGENCIAS") {
        await upsertNetworkPost(newPost);
      } else {
        cachedLocalWallPosts.unshift(newPost);
        saveLocalWallPosts();
        // Comunicados del muro interno se replican en Novedades privadas de esta instancia
        if (postType === "COMUNICADO") {
          const newsItem: AgencyNewsItem = {
            id: `news-com-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: "COMUNICADO",
            title: title || `Comunicado en ${channel}`,
            summary: content.slice(0, 280),
            createdAt: now,
            advisorId: actor.agentId || actor.uid,
            advisorEmail: actor.email,
            advisorName: actor.name,
            advisorPhone: actor.phoneWhatsapp || "",
            channel,
            postId: newPost.id,
            property: attachedProperty,
          };
          cachedNewsFeed.unshift(newsItem);
          saveNewsFeed();
        }
      }

      res.json({ success: true, post: decoratePostForActor(newPost, actor, myInstanceKey) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error publicando en el muro" });
    }
  });

  async function findPostInScope(postId: string, scopeHint?: string): Promise<{ post: WallPost; scope: WallScope } | null> {
    const preferNet = String(scopeHint || "").toUpperCase() === "RED_AGENCIAS" || postId.startsWith("net-");
    if (preferNet) {
      const net = await getNetworkPostById(postId);
      if (net) return { post: net, scope: "RED_AGENCIAS" };
    }
    const local = cachedLocalWallPosts.find((p) => p.id === postId);
    if (local) return { post: local, scope: "INTERNO" };
    if (!preferNet) {
      const net = await getNetworkPostById(postId);
      if (net) return { post: net, scope: "RED_AGENCIAS" };
    }
    return null;
  }

  // POST /api/wall/posts/:id/comments
  app.post("/api/wall/posts/:id/comments", async (req, res) => {
    try {
      const actor = requireCrmUser(req, res);
      if (!actor) return;

      const b = req.body || {};
      const located = await findPostInScope(req.params.id, b.scope);
      if (!located) return res.status(404).json({ success: false, error: "Publicación no encontrada." });
      const { post, scope } = located;

      const content = String(b.content || "").trim();
      const origin = getOriginMeta();
      let attachedProperty: WallPropertyAttachment | undefined;
      if (b.attachedPropertyId) {
        const found = deps.getProperties().find(
          (p: any) => String(p?.id) === String(b.attachedPropertyId) || String(p?.ref || "") === String(b.attachedPropertyId)
        );
        if (found) {
          attachedProperty = buildSafePropertyAttachment(found, {
            instanceKey: origin.instanceKey,
            agencyName: origin.agencyName,
            domain: origin.domain,
            countryCode: origin.countryCode,
          });
        }
      }
      if (!content && !attachedProperty && !b.externalLink) {
        return res.status(400).json({ success: false, error: "Escriba un comentario o adjunte una propiedad." });
      }

      const settings = deps.getSettings();
      const comment: WallComment = {
        id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: actor.agentId || actor.uid,
        authorEmail: actor.email,
        authorName: actor.name,
        authorPhone: actor.phoneWhatsapp || "",
        authorPhotoUrl: getActorPhoto(actor, settings),
        authorRole: actor.crmRole,
        originInstanceKey: origin.instanceKey,
        originAgencyName: origin.agencyName,
        countryCode: origin.countryCode,
        content,
        attachedProperty,
        externalLink: String(b.externalLink || "").trim() || undefined,
        createdAt: new Date().toISOString(),
      };

      post.comments = Array.isArray(post.comments) ? [...post.comments, comment] : [comment];
      post.updatedAt = comment.createdAt;
      if (scope === "RED_AGENCIAS") await upsertNetworkPost(post);
      else saveLocalWallPosts();

      res.json({ success: true, comment, post: decoratePostForActor(post, actor, myInstanceKey) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error guardando comentario" });
    }
  });

  // PATCH /api/wall/posts/:id/status
  app.patch("/api/wall/posts/:id/status", async (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const located = await findPostInScope(req.params.id, req.body?.scope);
    if (!located) return res.status(404).json({ success: false, error: "Publicación no encontrada." });
    const { post, scope } = located;

    if (!canModeratePost(actor, post, myInstanceKey)) {
      return res.status(403).json({
        success: false,
        error: "Solo el autor o el Asesor Titular de su agencia pueden cambiar el estado de esta publicación.",
      });
    }

    const nextStatus = String(req.body?.status || "").toUpperCase() as WallPostStatus;
    if (!VALID_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ success: false, error: "Estado inválido." });
    }
    post.status = nextStatus;
    post.updatedAt = new Date().toISOString();
    if (scope === "RED_AGENCIAS") await upsertNetworkPost(post);
    else saveLocalWallPosts();
    res.json({ success: true, post: decoratePostForActor(post, actor, myInstanceKey) });
  });

  // PATCH /api/wall/posts/:id/pin
  app.patch("/api/wall/posts/:id/pin", async (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const located = await findPostInScope(req.params.id, req.body?.scope);
    if (!located) return res.status(404).json({ success: false, error: "Publicación no encontrada." });
    const { post, scope } = located;

    if (!canPinPost(actor, post, myInstanceKey)) {
      return res.status(403).json({ success: false, error: "Solo el Asesor Titular de su agencia puede fijar o desfijar esta publicación." });
    }
    post.pinned = req.body?.pinned !== undefined ? Boolean(req.body.pinned) : !post.pinned;
    post.updatedAt = new Date().toISOString();
    if (scope === "RED_AGENCIAS") await upsertNetworkPost(post);
    else saveLocalWallPosts();
    res.json({ success: true, post: decoratePostForActor(post, actor, myInstanceKey) });
  });

  // DELETE /api/wall/posts/:id
  app.delete("/api/wall/posts/:id", async (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const located = await findPostInScope(req.params.id, String(req.query.scope || ""));
    if (!located) return res.status(404).json({ success: false, error: "Publicación no encontrada." });
    const { post, scope } = located;

    if (!canModeratePost(actor, post, myInstanceKey)) {
      return res.status(403).json({
        success: false,
        error: "Solo el autor o el Asesor Titular de su agencia pueden moderar o eliminar esta publicación.",
      });
    }

    if (scope === "RED_AGENCIAS") {
      await deleteNetworkPost(post.id);
    } else {
      cachedLocalWallPosts = cachedLocalWallPosts.filter((p) => p.id !== post.id);
      saveLocalWallPosts();
      const beforeNews = cachedNewsFeed.length;
      cachedNewsFeed = cachedNewsFeed.filter((n) => n.postId !== post.id);
      if (cachedNewsFeed.length !== beforeNews) saveNewsFeed();
    }

    res.json({ success: true, deletedId: post.id });
  });

  // DELETE /api/wall/posts/:postId/comments/:commentId
  app.delete("/api/wall/posts/:postId/comments/:commentId", async (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const located = await findPostInScope(req.params.postId, String(req.query.scope || ""));
    if (!located) return res.status(404).json({ success: false, error: "Publicación no encontrada." });
    const { post, scope } = located;

    const comment = (post.comments || []).find((c) => c.id === req.params.commentId);
    if (!comment) return res.status(404).json({ success: false, error: "Comentario no encontrado." });

    if (!canModerateComment(actor, comment, scope, myInstanceKey)) {
      return res.status(403).json({
        success: false,
        error: "Solo el autor o el Asesor Titular de su agencia pueden eliminar este comentario.",
      });
    }

    post.comments = post.comments.filter((c) => c.id !== comment.id);
    if (scope === "RED_AGENCIAS") await upsertNetworkPost(post);
    else saveLocalWallPosts();
    res.json({ success: true, post: decoratePostForActor(post, actor, myInstanceKey) });
  });

  // POST /api/properties/:id/toggle-news (EXCLUSIVO Asesor Maestro/Titular de la instancia)
  app.post("/api/properties/:id/toggle-news", (req, res) => {
    try {
      const actor = requireCrmUser(req, res);
      if (!actor) return;
      if (!isTitular(actor)) {
        return res.status(403).json({
          success: false,
          error: "Solo el Asesor Maestro / Titular de esta instancia puede decidir qué propiedades se muestran en Novedades.",
        });
      }

      const propId = String(req.params.id || "").trim();
      const props = deps.getProperties();
      const target = props.find((p: any) => String(p?.id) === propId || String(p?.ref || "") === propId);
      if (!target) {
        return res.status(404).json({ success: false, error: "Propiedad no encontrada en esta instancia." });
      }

      const nextVisible =
        req.body?.visible !== undefined ? Boolean(req.body.visible) : !Boolean(target.mostrarEnNovedades);
      const now = new Date().toISOString();
      target.mostrarEnNovedades = nextVisible;
      if (nextVisible) {
        target.novedadesPublicadoAt = now;
        target.novedadesPublicadoPor = actor.name;
      }
      deps.persistProperties();

      // Sincronizar en cachedNewsFeed local (solo instancia actual)
      cachedNewsFeed = cachedNewsFeed.filter(
        (n) => !(n.kind === "PROPIEDAD_NUEVA" && String(n.property?.propertyId) === String(target.id))
      );
      if (nextVisible) {
        const origin = getOriginMeta();
        const safeProp = buildSafePropertyAttachment(target, {
          instanceKey: origin.instanceKey,
          agencyName: origin.agencyName,
          domain: origin.domain,
          countryCode: origin.countryCode,
        });
        if (safeProp) {
          cachedNewsFeed.unshift({
            id: `news-prop-${target.id}`,
            kind: "PROPIEDAD_NUEVA",
            title: safeProp.title,
            summary: `${safeProp.category || "Propiedad"} en ${safeProp.location || "Costa Rica"} • ${safeProp.operation || "VENTA"}`,
            createdAt: now,
            advisorId: safeProp.advisorId || "",
            advisorEmail: target.asesorEmail || target.createdByEmail || "",
            advisorName: safeProp.advisorName || actor.name,
            advisorPhone: target.asesorTelefono || "",
            property: safeProp,
          });
        }
      }
      saveNewsFeed();

      res.json({
        success: true,
        propertyId: target.id,
        mostrarEnNovedades: nextVisible,
        novedadesPublicadoAt: target.novedadesPublicadoAt || null,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error actualizando Novedades" });
    }
  });

  // GET /api/news (100% PRIVADO POR INSTANCIA: comunicados internos + propiedades autorizadas por el Asesor Maestro)
  app.get("/api/news", (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const kindQ = String(req.query.kind || "").toUpperCase().trim();
    const advisorQ = String(req.query.advisor || "").toLowerCase().trim();
    const daysQ = Number(req.query.days || 0);

    const origin = getOriginMeta();
    const itemsMap = new Map<string, AgencyNewsItem>();

    // 1. Comunicados internos de esta instancia
    for (const n of cachedNewsFeed) {
      if (n.kind === "COMUNICADO") {
        itemsMap.set(n.id, n);
      }
    }

    // 2. ÚNICAMENTE propiedades de esta instancia que el Asesor Maestro marcó con mostrarEnNovedades === true
    const props = deps.getProperties() || [];
    for (const p of props) {
      if (!p || !p.id || p.mostrarEnNovedades !== true) continue;
      const safeProp = buildSafePropertyAttachment(p, {
        instanceKey: origin.instanceKey,
        agencyName: origin.agencyName,
        domain: origin.domain,
        countryCode: origin.countryCode,
      });
      if (!safeProp) continue;

      const rawTs = p.novedadesPublicadoAt || p.createdAt || p.updatedAt;
      const isoDate =
        rawTs && !isNaN(new Date(rawTs).getTime())
          ? new Date(rawTs).toISOString()
          : new Date().toISOString();

      const id = `news-prop-${p.id}`;
      itemsMap.set(id, {
        id,
        kind: "PROPIEDAD_NUEVA",
        title: safeProp.title,
        summary: `${safeProp.category || "Propiedad"} en ${safeProp.location || "Costa Rica"} • ${safeProp.operation || "VENTA"}`,
        createdAt: isoDate,
        advisorId: safeProp.advisorId || "",
        advisorEmail: p.asesorEmail || p.createdByEmail || "",
        advisorName: safeProp.advisorName || "Asesor Titular",
        advisorPhone: p.asesorTelefono || "",
        property: safeProp,
      });
    }

    let list = Array.from(itemsMap.values());
    if (kindQ === "PROPIEDAD_NUEVA" || kindQ === "COMUNICADO") {
      list = list.filter((n) => n.kind === kindQ);
    }
    if (advisorQ && advisorQ !== "all" && advisorQ !== "todos") {
      list = list.filter(
        (n) =>
          String(n.advisorId || "").toLowerCase() === advisorQ ||
          String(n.advisorEmail || "").toLowerCase() === advisorQ ||
          String(n.advisorName || "").toLowerCase().includes(advisorQ)
      );
    }
    if (daysQ > 0) {
      const cutoff = Date.now() - daysQ * 86400000;
      list = list.filter((n) => new Date(n.createdAt).getTime() >= cutoff);
    }

    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({ success: true, news: list.slice(0, 150) });
  });
}
