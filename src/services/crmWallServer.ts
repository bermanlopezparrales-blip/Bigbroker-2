import fs from "fs";
import type { Express, Request, Response } from "express";
import type {
  WallChannelId,
  WallPostType,
  WallPostStatus,
  WallPost,
  WallComment,
  WallPropertyAttachment,
  AgencyNewsItem,
} from "../types";
import { resolveActor, isTitular, type CrmActor } from "./crmServerSecurity";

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

let cachedWallPosts: WallPost[] = [];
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

function saveWallPosts() {
  try {
    fs.writeFileSync(WALL_FILE, JSON.stringify(cachedWallPosts, null, 2), "utf8");
  } catch (e) {
    console.warn("[CRM-Wall] Error guardando muro:", e);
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
  cachedWallPosts = loadJsonArray<WallPost>(WALL_FILE);
  cachedNewsFeed = loadJsonArray<AgencyNewsItem>(NEWS_FILE);
}

/** Construye un adjunto seguro de propiedad (NUNCA incluye datos del propietario). */
export function buildSafePropertyAttachment(prop: any): WallPropertyAttachment | undefined {
  if (!prop || !prop.id) return undefined;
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
  };
}

/** Registra automáticamente una novedad cuando se ingresa una propiedad nueva al inventario. */
export function recordPropertyCreatedNews(
  prop: any,
  actor?: CrmActor | null
) {
  if (!prop || !prop.id) return;
  const propId = String(prop.id);
  const alreadyExists = cachedNewsFeed.some(
    (n) => n.kind === "PROPIEDAD_NUEVA" && n.property?.propertyId === propId
  );
  if (alreadyExists) return;

  const safeProp = buildSafePropertyAttachment(prop);
  if (!safeProp) return;

  const item: AgencyNewsItem = {
    id: `news-prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "PROPIEDAD_NUEVA",
    title: safeProp.title,
    summary: `${safeProp.category || "Inmueble"} en ${safeProp.location || "Costa Rica"} (${safeProp.operation || "VENTA"})`,
    createdAt: new Date().toISOString(),
    advisorId: actor?.agentId || safeProp.advisorId || "",
    advisorEmail: actor?.email || prop.asesorEmail || "",
    advisorName: actor?.name || safeProp.advisorName || "Asesor de Agencia",
    advisorPhone: actor?.phoneWhatsapp || prop.asesorTelefono || "",
    property: safeProp,
  };
  cachedNewsFeed.unshift(item);
  if (cachedNewsFeed.length > 300) cachedNewsFeed = cachedNewsFeed.slice(0, 300);
  saveNewsFeed();
}

function actorOwnsItem(
  actor: CrmActor,
  authorId?: string,
  authorEmail?: string
): boolean {
  const aEm = String(actor.email || "").toLowerCase().trim();
  const tEm = String(authorEmail || "").toLowerCase().trim();
  if (aEm && tEm && aEm === tEm) return true;
  if (actor.agentId && authorId && actor.agentId === authorId) return true;
  if (actor.uid && authorId && actor.uid === authorId) return true;
  return false;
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
    isPinAuthorized: (req: Request) => boolean;
  }
) {
  initCrmWallStorage();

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

  // GET /api/wall/posts
  app.get("/api/wall/posts", (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const channelQ = String(req.query.channel || "").toUpperCase().trim();
    const advisorQ = String(req.query.advisor || "").toLowerCase().trim();
    const zoneQ = String(req.query.zone || "").toLowerCase().trim();
    const propTypeQ = String(req.query.propertyType || "").toLowerCase().trim();
    const postTypeQ = String(req.query.postType || "").toUpperCase().trim();
    const statusQ = String(req.query.status || "").toUpperCase().trim();
    const q = String(req.query.q || "").toLowerCase().trim();

    let list = [...cachedWallPosts];
    if (channelQ && channelQ !== "ALL" && VALID_CHANNELS.includes(channelQ as WallChannelId)) {
      list = list.filter((p) => p.channel === channelQ);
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
        const hay = `${p.title || ""} ${p.content || ""} ${p.zone || ""} ${p.propertyType || ""} ${p.budgetText || ""} ${p.authorName} ${p.attachedProperty?.ref || ""} ${p.attachedProperty?.title || ""} ${commentsText}`.toLowerCase();
        return hay.includes(q);
      });
    }

    // Orden: fijados primero, luego más recientes
    list.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const channelCounts: Record<string, number> = {};
    for (const ch of VALID_CHANNELS) {
      channelCounts[ch] = cachedWallPosts.filter((p) => p.channel === ch).length;
    }

    res.json({ success: true, posts: list, channelCounts, total: cachedWallPosts.length });
  });

  // POST /api/wall/posts (todos los asesores pueden publicar y colocar comunicados sin autorización previa)
  app.post("/api/wall/posts", (req, res) => {
    try {
      const actor = requireCrmUser(req, res);
      if (!actor) return;

      const b = req.body || {};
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

      let attachedProperty: WallPropertyAttachment | undefined;
      if (b.attachedPropertyId) {
        const found = deps.getProperties().find(
          (p: any) => String(p?.id) === String(b.attachedPropertyId) || String(p?.ref || "") === String(b.attachedPropertyId)
        );
        if (found) attachedProperty = buildSafePropertyAttachment(found);
      }

      const settings = deps.getSettings();
      const now = new Date().toISOString();
      const newPost: WallPost = {
        id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        channel,
        postType,
        status: "ACTIVA",
        pinned: Boolean(b.pinned && isTitular(actor)),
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

      cachedWallPosts.unshift(newPost);
      saveWallPosts();

      // Si es un comunicado (de cualquier asesor), replicarlo automáticamente en Novedades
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

      res.json({ success: true, post: newPost });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error publicando en el muro" });
    }
  });

  // POST /api/wall/posts/:id/comments
  app.post("/api/wall/posts/:id/comments", (req, res) => {
    try {
      const actor = requireCrmUser(req, res);
      if (!actor) return;

      const post = cachedWallPosts.find((p) => p.id === req.params.id);
      if (!post) return res.status(404).json({ success: false, error: "Publicación no encontrada." });

      const b = req.body || {};
      const content = String(b.content || "").trim();
      let attachedProperty: WallPropertyAttachment | undefined;
      if (b.attachedPropertyId) {
        const found = deps.getProperties().find(
          (p: any) => String(p?.id) === String(b.attachedPropertyId) || String(p?.ref || "") === String(b.attachedPropertyId)
        );
        if (found) attachedProperty = buildSafePropertyAttachment(found);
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
        content,
        attachedProperty,
        externalLink: String(b.externalLink || "").trim() || undefined,
        createdAt: new Date().toISOString(),
      };

      post.comments = Array.isArray(post.comments) ? [...post.comments, comment] : [comment];
      post.updatedAt = comment.createdAt;
      saveWallPosts();
      res.json({ success: true, comment, post });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error guardando comentario" });
    }
  });

  // PATCH /api/wall/posts/:id/status (autor o Asesor Titular)
  app.patch("/api/wall/posts/:id/status", (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const post = cachedWallPosts.find((p) => p.id === req.params.id);
    if (!post) return res.status(404).json({ success: false, error: "Publicación no encontrada." });

    if (!isTitular(actor) && !actorOwnsItem(actor, post.authorId, post.authorEmail)) {
      return res.status(403).json({ success: false, error: "Solo el autor o el Asesor Titular pueden cambiar el estado de esta publicación." });
    }

    const nextStatus = String(req.body?.status || "").toUpperCase() as WallPostStatus;
    if (!VALID_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ success: false, error: "Estado inválido." });
    }
    post.status = nextStatus;
    post.updatedAt = new Date().toISOString();
    saveWallPosts();
    res.json({ success: true, post });
  });

  // PATCH /api/wall/posts/:id/pin (EXCLUSIVO Asesor Titular)
  app.patch("/api/wall/posts/:id/pin", (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;
    if (!isTitular(actor)) {
      return res.status(403).json({ success: false, error: "Solo el Asesor Titular puede fijar o desfijar publicaciones." });
    }
    const post = cachedWallPosts.find((p) => p.id === req.params.id);
    if (!post) return res.status(404).json({ success: false, error: "Publicación no encontrada." });
    post.pinned = req.body?.pinned !== undefined ? Boolean(req.body.pinned) : !post.pinned;
    post.updatedAt = new Date().toISOString();
    saveWallPosts();
    res.json({ success: true, post });
  });

  // DELETE /api/wall/posts/:id (autor propio o Asesor Titular para moderar a otros)
  app.delete("/api/wall/posts/:id", (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const idx = cachedWallPosts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: "Publicación no encontrada." });

    const target = cachedWallPosts[idx];
    if (!isTitular(actor) && !actorOwnsItem(actor, target.authorId, target.authorEmail)) {
      return res.status(403).json({
        success: false,
        error: "Solo el Asesor Titular puede moderar o eliminar publicaciones y comunicados de otros asesores.",
      });
    }

    cachedWallPosts.splice(idx, 1);
    saveWallPosts();

    // Remover también de novedades si era un comunicado
    const beforeNews = cachedNewsFeed.length;
    cachedNewsFeed = cachedNewsFeed.filter((n) => n.postId !== target.id);
    if (cachedNewsFeed.length !== beforeNews) saveNewsFeed();

    res.json({ success: true, deletedId: target.id });
  });

  // DELETE /api/wall/posts/:postId/comments/:commentId (autor propio o Asesor Titular)
  app.delete("/api/wall/posts/:postId/comments/:commentId", (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const post = cachedWallPosts.find((p) => p.id === req.params.postId);
    if (!post) return res.status(404).json({ success: false, error: "Publicación no encontrada." });

    const comment = (post.comments || []).find((c) => c.id === req.params.commentId);
    if (!comment) return res.status(404).json({ success: false, error: "Comentario no encontrado." });

    if (!isTitular(actor) && !actorOwnsItem(actor, comment.authorId, comment.authorEmail)) {
      return res.status(403).json({
        success: false,
        error: "Solo el Asesor Titular puede eliminar comentarios de otros asesores.",
      });
    }

    post.comments = post.comments.filter((c) => c.id !== comment.id);
    saveWallPosts();
    res.json({ success: true, post });
  });

  // GET /api/news (Novedades para cada asesor: comunicados + propiedades ingresadas recientemente por día, hora y corredor)
  app.get("/api/news", (req, res) => {
    const actor = requireCrmUser(req, res);
    if (!actor) return;

    const kindQ = String(req.query.kind || "").toUpperCase().trim();
    const advisorQ = String(req.query.advisor || "").toLowerCase().trim();
    const daysQ = Number(req.query.days || 0);

    // Combinar feed persistido + propiedades recientes del inventario actual (sin exponer datos de propietario)
    const itemsMap = new Map<string, AgencyNewsItem>();
    for (const n of cachedNewsFeed) {
      itemsMap.set(n.id, n);
    }

    const existingPropIds = new Set(
      cachedNewsFeed
        .filter((n) => n.kind === "PROPIEDAD_NUEVA" && n.property?.propertyId)
        .map((n) => String(n.property!.propertyId))
    );

    const props = deps.getProperties() || [];
    for (const p of props) {
      if (!p || !p.id || existingPropIds.has(String(p.id))) continue;
      const safeProp = buildSafePropertyAttachment(p);
      if (!safeProp) continue;
      const rawTs = p.createdAt || p.fechaCreacion || p.updatedAt || p.fechaActualizacion;
      let isoDate = "";
      if (rawTs && !isNaN(new Date(rawTs).getTime())) {
        isoDate = new Date(rawTs).toISOString();
      } else {
        // Extraer timestamp de IDs tipo prop-1796176313907 si existe
        const m = String(p.id).match(/(\d{13})/);
        if (m) {
          const ms = Number(m[1]);
          if (ms > 1600000000000 && ms < 2500000000000) isoDate = new Date(ms).toISOString();
        }
      }
      if (!isoDate) isoDate = new Date(Date.now() - 86400000 * 7).toISOString();

      const id = `news-inv-${p.id}`;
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
