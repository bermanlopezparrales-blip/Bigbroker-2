import type express from "express";
import fs from "fs";
import path from "path";
import type { ServerBlogPost } from "./blogServerService";

export type PageSectionKey =
  | "hero_principal"
  | "filtros"
  | "catalogo"
  | "vender_inmueble"
  | "calculadora"
  | "testimonios"
  | "blog_guias"
  | "equipo"
  | "aliados"
  | "footer"
  | "whatsapp_contacto";

export const PAGE_SECTION_META: Record<
  PageSectionKey,
  { label: string; shortLabel: string; order: number; description: string }
> = {
  hero_principal: {
    label: "Portada Principal (Hero & Llamados)",
    shortLabel: "Hero / Portada",
    order: 1,
    description: "Primera pantalla, titular principal y botones de acción inicial",
  },
  filtros: {
    label: "Buscador Avanzado & Filtros",
    shortLabel: "Buscador",
    order: 2,
    description: "Selección de provincia, cantón, precio, moneda y tipo de propiedad",
  },
  catalogo: {
    label: "Catálogo de Inmuebles & Fichas",
    shortLabel: "Catálogo",
    order: 3,
    description: "Exploración de tarjetas, galerías y apertura de propiedades",
  },
  vender_inmueble: {
    label: "Sección Propietarios (Quiero Vender)",
    shortLabel: "Vender Propiedad",
    order: 4,
    description: "Captación de propietarios, avalúos y formularios de venta",
  },
  calculadora: {
    label: "Simulador Hipotecario Bancario",
    shortLabel: "Simulador",
    order: 5,
    description: "Cálculo de cuotas, primas, plazos y gastos de cierre",
  },
  testimonios: {
    label: "Reseñas & Casos de Éxito",
    shortLabel: "Testimonios",
    order: 6,
    description: "Prueba social y reseñas verificadas de clientes",
  },
  blog_guias: {
    label: "Blog & Guías Inmobiliarias",
    shortLabel: "Blog & Guías",
    order: 7,
    description: "Artículos SEO, guías de inversión y contenido editorial",
  },
  equipo: {
    label: "Equipo & Peritajes",
    shortLabel: "Equipo",
    order: 8,
    description: "Perfiles de asesores, tarjetas digitales y respaldo profesional",
  },
  aliados: {
    label: "Aliados Estratégicos & Bancos",
    shortLabel: "Aliados",
    order: 9,
    description: "Instituciones financieras y socios comerciales",
  },
  footer: {
    label: "Pie de Página & Contacto General",
    shortLabel: "Footer",
    order: 10,
    description: "Enlaces institucionales, redes sociales y datos de contacto",
  },
  whatsapp_contacto: {
    label: "Botones Directos de WhatsApp",
    shortLabel: "WhatsApp",
    order: 11,
    description: "Clics directos hacia WhatsApp de asesores y atención",
  },
};

const COUNTRY_NAMES: Record<string, string> = {
  CR: "Costa Rica",
  US: "Estados Unidos",
  CA: "Canadá",
  MX: "México",
  PA: "Panamá",
  NI: "Nicaragua",
  GT: "Guatemala",
  SV: "El Salvador",
  HN: "Honduras",
  CO: "Colombia",
  PE: "Perú",
  CL: "Chile",
  AR: "Argentina",
  BR: "Brasil",
  EC: "Ecuador",
  DO: "República Dominicana",
  PR: "Puerto Rico",
  UY: "Uruguay",
  PY: "Paraguay",
  BO: "Bolivia",
  VE: "Venezuela",
  ES: "España",
  GB: "Reino Unido",
  DE: "Alemania",
  FR: "Francia",
  IT: "Italia",
  NL: "Países Bajos",
  CH: "Suiza",
  IL: "Israel",
  AU: "Australia",
  XX: "Internacional / No determinado",
};

const TIMEZONE_TO_GEO: Record<string, { countryCode: string; city: string; region: string }> = {
  "America/Costa_Rica": { countryCode: "CR", city: "San José", region: "San José" },
  "America/Panama": { countryCode: "PA", city: "Ciudad de Panamá", region: "Panamá" },
  "America/Managua": { countryCode: "NI", city: "Managua", region: "Managua" },
  "America/Guatemala": { countryCode: "GT", city: "Ciudad de Guatemala", region: "Guatemala" },
  "America/El_Salvador": { countryCode: "SV", city: "San Salvador", region: "San Salvador" },
  "America/Tegucigalpa": { countryCode: "HN", city: "Tegucigalpa", region: "Francisco Morazán" },
  "America/Mexico_City": { countryCode: "MX", city: "Ciudad de México", region: "CDMX" },
  "America/Monterrey": { countryCode: "MX", city: "Monterrey", region: "Nuevo León" },
  "America/Cancun": { countryCode: "MX", city: "Cancún", region: "Quintana Roo" },
  "America/New_York": { countryCode: "US", city: "Nueva York / Este", region: "East Coast" },
  "America/Chicago": { countryCode: "US", city: "Chicago / Centro", region: "Central" },
  "America/Denver": { countryCode: "US", city: "Denver / Montaña", region: "Mountain" },
  "America/Los_Angeles": { countryCode: "US", city: "Los Ángeles / Pacífico", region: "California" },
  "America/Phoenix": { countryCode: "US", city: "Phoenix", region: "Arizona" },
  "America/Toronto": { countryCode: "CA", city: "Toronto", region: "Ontario" },
  "America/Vancouver": { countryCode: "CA", city: "Vancouver", region: "British Columbia" },
  "America/Bogota": { countryCode: "CO", city: "Bogotá", region: "Cundinamarca" },
  "America/Lima": { countryCode: "PE", city: "Lima", region: "Lima" },
  "America/Santiago": { countryCode: "CL", city: "Santiago", region: "Metropolitana" },
  "America/Argentina/Buenos_Aires": { countryCode: "AR", city: "Buenos Aires", region: "Buenos Aires" },
  "America/Sao_Paulo": { countryCode: "BR", city: "São Paulo", region: "São Paulo" },
  "America/Guayaquil": { countryCode: "EC", city: "Guayaquil", region: "Guayas" },
  "America/Santo_Domingo": { countryCode: "DO", city: "Santo Domingo", region: "Distrito Nacional" },
  "Europe/Madrid": { countryCode: "ES", city: "Madrid", region: "Madrid" },
  "Europe/London": { countryCode: "GB", city: "Londres", region: "England" },
  "Europe/Berlin": { countryCode: "DE", city: "Berlín", region: "Berlin" },
  "Europe/Paris": { countryCode: "FR", city: "París", region: "Île-de-France" },
  "Europe/Zurich": { countryCode: "CH", city: "Zúrich", region: "Zürich" },
};

interface GeoBucket {
  countryCode: string;
  countryName: string;
  visits: number;
  uniqueVisitors: string[];
  clicks: number;
  totalDwellSeconds: number;
  cities: Record<
    string,
    {
      city: string;
      region: string;
      visits: number;
      uniqueVisitors: string[];
      clicks: number;
      totalDwellSeconds: number;
    }
  >;
}

interface AreaBucket {
  areaId: PageSectionKey;
  visitsCount: number;
  clicksCount: number;
  totalSeconds: number;
  sessionsSeen: string[];
}

export interface HeatmapPoint {
  areaId: PageSectionKey;
  xPct: number;
  yPct: number;
  pageYPct: number;
  device: "mobile" | "tablet" | "desktop";
  label?: string;
  ts: string;
}

interface BlogArticleMetricStore {
  postId: string;
  slug: string;
  title?: string;
  views: number;
  uniqueVisitors: string[];
  totalReadingSeconds: number;
  readingSessions: number;
  totalClicks: number;
  clickBreakdown: {
    whatsapp: number;
    property: number;
    share: number;
    cta: number;
    related_post: number;
    other: number;
  };
  scrollSum: number;
  scrollSamples: number;
  maxScrollObserved: number;
  scroll25Count: number;
  scroll50Count: number;
  scroll75Count: number;
  scroll100Count: number;
  sessionMaxScroll: Record<string, number>;
  countries: Record<string, number>;
  lastActivityAt: string;
}

interface PersistedSiteAnalytics {
  version: number;
  updatedAt: string;
  totalVisits: number;
  uniqueVisitors: string[];
  totalClicks: number;
  totalDwellSeconds: number;
  devices: { mobile: number; tablet: number; desktop: number };
  scrollSessions: Record<string, number>; // sessionId -> maxScrollPct
  geo: Record<string, GeoBucket>;
  areas: Record<string, AreaBucket>;
  heatmapPoints: HeatmapPoint[];
  heatmapGrid: Record<string, number>; // "col_row" (10 cols x 20 rows) -> count
  blog: Record<string, BlogArticleMetricStore>;
}

function createEmptyStore(): PersistedSiteAnalytics {
  const areas: Record<string, AreaBucket> = {};
  (Object.keys(PAGE_SECTION_META) as PageSectionKey[]).forEach((k) => {
    areas[k] = {
      areaId: k,
      visitsCount: 0,
      clicksCount: 0,
      totalSeconds: 0,
      sessionsSeen: [],
    };
  });
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    totalVisits: 0,
    uniqueVisitors: [],
    totalClicks: 0,
    totalDwellSeconds: 0,
    devices: { mobile: 0, tablet: 0, desktop: 0 },
    scrollSessions: {},
    geo: {},
    areas,
    heatmapPoints: [],
    heatmapGrid: {},
    blog: {},
  };
}

function pushBoundedUnique(arr: string[], value: string, maxLen = 4000): boolean {
  if (!value) return false;
  if (arr.includes(value)) return false;
  arr.push(value);
  if (arr.length > maxLen) {
    arr.splice(0, arr.length - maxLen);
  }
  return true;
}

function normalizeSectionKey(raw: string): PageSectionKey {
  const clean = String(raw || "").trim().toLowerCase();
  if (clean in PAGE_SECTION_META) return clean as PageSectionKey;
  if (clean.includes("hero") || clean === "inicio") return "hero_principal";
  if (clean.includes("filtro") || clean.includes("search")) return "filtros";
  if (clean.includes("catalog") || clean.includes("propiedad")) return "catalogo";
  if (clean.includes("vender") || clean.includes("seller")) return "vender_inmueble";
  if (clean.includes("calc") || clean.includes("hipotec")) return "calculadora";
  if (clean.includes("testim") || clean.includes("resen")) return "testimonios";
  if (clean.includes("blog") || clean.includes("guia")) return "blog_guias";
  if (clean.includes("equip") || clean.includes("team")) return "equipo";
  if (clean.includes("aliad") || clean.includes("partner")) return "aliados";
  if (clean.includes("whatsapp")) return "whatsapp_contacto";
  if (clean.includes("footer")) return "footer";
  return "catalogo";
}

function resolveCountryName(code: string): string {
  const upper = String(code || "XX").toUpperCase().slice(0, 2);
  return COUNTRY_NAMES[upper] || upper;
}

// In-memory IP geo cache (avoids external calls for repeat requests)
const ipGeoCache = new Map<string, { countryCode: string; countryName: string; region: string; city: string; ts: number }>();

function extractClientIp(req: express.Request): string {
  const cfIp = String(req.headers["cf-connecting-ip"] || "").trim();
  if (cfIp) return cfIp;
  const xff = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  if (xff) return xff;
  return String(req.socket?.remoteAddress || "").replace(/^::ffff:/, "");
}

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("172.16.") ||
    ip.startsWith("172.17.") ||
    ip.startsWith("172.18.") ||
    ip.startsWith("172.19.") ||
    ip.startsWith("172.2") ||
    ip.startsWith("172.30.") ||
    ip.startsWith("172.31.")
  );
}

function resolveGeoSync(req: express.Request, timezoneHint?: string): {
  countryCode: string;
  countryName: string;
  region: string;
  city: string;
} {
  // 1. Cloudflare / Vercel / Reverse Proxy Geo Headers (instant & accurate in production)
  const cfCountry = String(req.headers["cf-ipcountry"] || req.headers["x-vercel-ip-country"] || "").trim().toUpperCase();
  const cfRegion = decodeSafe(String(req.headers["cf-region"] || req.headers["x-vercel-ip-country-region"] || "").trim());
  const cfCity = decodeSafe(String(req.headers["cf-ipcity"] || req.headers["x-vercel-ip-city"] || "").trim());

  if (cfCountry && cfCountry.length === 2 && cfCountry !== "XX" && cfCountry !== "T1") {
    return {
      countryCode: cfCountry,
      countryName: resolveCountryName(cfCountry),
      region: cfRegion || "General",
      city: cfCity || cfRegion || resolveCountryName(cfCountry),
    };
  }

  // 2. Check cached IP geo lookup
  const ip = extractClientIp(req);
  const cached = ip ? ipGeoCache.get(ip) : undefined;
  if (cached && Date.now() - cached.ts < 24 * 60 * 60 * 1000) {
    return {
      countryCode: cached.countryCode,
      countryName: cached.countryName,
      region: cached.region,
      city: cached.city,
    };
  }

  // Trigger non-blocking background IP lookup for public IPs (benefits subsequent events from same IP)
  if (ip && !isPrivateIp(ip) && !ipGeoCache.has(ip)) {
    ipGeoCache.set(ip, { countryCode: "XX", countryName: "Internacional", region: "General", city: "Desconocida", ts: Date.now() });
    fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,countryCode,regionName,city`)
      .then((r) => r.json())
      .then((data: any) => {
        if (data?.status === "success" && data?.countryCode) {
          ipGeoCache.set(ip, {
            countryCode: String(data.countryCode).toUpperCase(),
            countryName: String(data.country || resolveCountryName(data.countryCode)),
            region: String(data.regionName || "General"),
            city: String(data.city || data.regionName || "General"),
            ts: Date.now(),
          });
        }
      })
      .catch(() => {});
  }

  // 3. Timezone fallback (very reliable for LATAM/US/EU browsers)
  if (timezoneHint && TIMEZONE_TO_GEO[timezoneHint]) {
    const tz = TIMEZONE_TO_GEO[timezoneHint];
    return {
      countryCode: tz.countryCode,
      countryName: resolveCountryName(tz.countryCode),
      region: tz.region,
      city: tz.city,
    };
  }

  // 4. Accept-Language regional fallback (e.g. es-CR, en-US, es-MX)
  const acceptLang = String(req.headers["accept-language"] || "");
  const regionMatch = acceptLang.match(/[a-z]{2}-([A-Z]{2})/);
  if (regionMatch && regionMatch[1]) {
    const cc = regionMatch[1].toUpperCase();
    return {
      countryCode: cc,
      countryName: resolveCountryName(cc),
      region: "General",
      city: resolveCountryName(cc),
    };
  }

  return {
    countryCode: "CR",
    countryName: "Costa Rica",
    region: "General",
    city: "San José",
  };
}

function decodeSafe(val: string): string {
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

export interface SiteAnalyticsRouteDeps {
  getBlogPosts: () => ServerBlogPost[];
  getSettings: () => any;
  resolveActor: (req: express.Request, settings: any) => any;
  isPinAuthorized: (req: express.Request) => boolean;
}

export function registerSiteAnalyticsRoutes(app: express.Express, deps: SiteAnalyticsRouteDeps) {
  const DATA_FILE = path.join(process.cwd(), "cached_site_analytics.json");

  let store: PersistedSiteAnalytics = createEmptyStore();
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
      if (raw && typeof raw === "object") {
        store = {
          ...createEmptyStore(),
          ...raw,
          areas: { ...createEmptyStore().areas, ...(raw.areas || {}) },
          geo: raw.geo || {},
          blog: raw.blog || {},
          scrollSessions: raw.scrollSessions || {},
          heatmapPoints: Array.isArray(raw.heatmapPoints) ? raw.heatmapPoints : [],
          heatmapGrid: raw.heatmapGrid || {},
          uniqueVisitors: Array.isArray(raw.uniqueVisitors) ? raw.uniqueVisitors : [],
          devices: raw.devices || { mobile: 0, tablet: 0, desktop: 0 },
        };
      }
    }
  } catch (e: any) {
    console.warn("[SiteAnalytics] Error cargando archivo persistente, iniciando limpio:", e?.message);
  }

  let saveTimer: NodeJS.Timeout | null = null;
  const schedulePersist = () => {
    store.updatedAt = new Date().toISOString();
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        const tmp = `${DATA_FILE}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(store), "utf-8");
        fs.renameSync(tmp, DATA_FILE);
      } catch (err: any) {
        console.warn("[SiteAnalytics] Error guardando analítica:", err?.message);
      }
    }, 1500);
  };

  const ensureGeoBucket = (geo: { countryCode: string; countryName: string; region: string; city: string }) => {
    if (!store.geo[geo.countryCode]) {
      store.geo[geo.countryCode] = {
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        visits: 0,
        uniqueVisitors: [],
        clicks: 0,
        totalDwellSeconds: 0,
        cities: {},
      };
    }
    const countryBucket = store.geo[geo.countryCode];
    const cityKey = `${geo.city || "General"}__${geo.region || "General"}`;
    if (!countryBucket.cities[cityKey]) {
      countryBucket.cities[cityKey] = {
        city: geo.city || "General",
        region: geo.region || "General",
        visits: 0,
        uniqueVisitors: [],
        clicks: 0,
        totalDwellSeconds: 0,
      };
    }
    return { countryBucket, cityBucket: countryBucket.cities[cityKey] };
  };

  const ensureAreaBucket = (areaId: PageSectionKey) => {
    if (!store.areas[areaId]) {
      store.areas[areaId] = {
        areaId,
        visitsCount: 0,
        clicksCount: 0,
        totalSeconds: 0,
        sessionsSeen: [],
      };
    }
    return store.areas[areaId];
  };

  const ensureBlogBucket = (postId: string, slug: string, title?: string): BlogArticleMetricStore => {
    const key = String(postId || slug).trim();
    if (!store.blog[key]) {
      store.blog[key] = {
        postId: postId || key,
        slug: slug || key,
        title,
        views: 0,
        uniqueVisitors: [],
        totalReadingSeconds: 0,
        readingSessions: 0,
        totalClicks: 0,
        clickBreakdown: {
          whatsapp: 0,
          property: 0,
          share: 0,
          cta: 0,
          related_post: 0,
          other: 0,
        },
        scrollSum: 0,
        scrollSamples: 0,
        maxScrollObserved: 0,
        scroll25Count: 0,
        scroll50Count: 0,
        scroll75Count: 0,
        scroll100Count: 0,
        sessionMaxScroll: {},
        countries: {},
        lastActivityAt: new Date().toISOString(),
      };
    }
    if (title) store.blog[key].title = title;
    if (slug) store.blog[key].slug = slug;
    return store.blog[key];
  };

  // Endpoint público de ingesta de telemetría (soporta eventos individuales o lotes `events: []`)
  app.post("/api/analytics/collect", (req, res) => {
    try {
      const payload = req.body || {};
      const events: any[] = Array.isArray(payload.events) ? payload.events : [payload];
      const timezoneHint = String(payload.timezone || events[0]?.timezone || "").trim();
      const geo = resolveGeoSync(req, timezoneHint);

      for (const ev of events.slice(0, 60)) {
        if (!ev || typeof ev !== "object") continue;
        const type = String(ev.type || "").trim();
        const visitorId = String(ev.visitorId || payload.visitorId || "").slice(0, 80);
        const sessionId = String(ev.sessionId || payload.sessionId || "").slice(0, 80);
        const deviceRaw = String(ev.device || payload.device || "desktop").toLowerCase();
        const device: "mobile" | "tablet" | "desktop" =
          deviceRaw === "mobile" ? "mobile" : deviceRaw === "tablet" ? "tablet" : "desktop";

        const { countryBucket, cityBucket } = ensureGeoBucket(geo);

        if (type === "visit") {
          store.totalVisits += 1;
          pushBoundedUnique(store.uniqueVisitors, visitorId);
          store.devices[device] = (store.devices[device] || 0) + 1;

          countryBucket.visits += 1;
          pushBoundedUnique(countryBucket.uniqueVisitors, visitorId);
          cityBucket.visits += 1;
          pushBoundedUnique(cityBucket.uniqueVisitors, visitorId);
        } else if (type === "section_time") {
          const areaId = normalizeSectionKey(ev.areaId);
          const secs = Math.min(180, Math.max(1, Math.round(Number(ev.seconds) || 0)));
          const area = ensureAreaBucket(areaId);
          area.totalSeconds += secs;
          if (sessionId && pushBoundedUnique(area.sessionsSeen, sessionId, 3000)) {
            area.visitsCount += 1;
          }
          store.totalDwellSeconds += secs;
          countryBucket.totalDwellSeconds += secs;
          cityBucket.totalDwellSeconds += secs;
        } else if (type === "click") {
          const areaId = normalizeSectionKey(ev.areaId);
          const area = ensureAreaBucket(areaId);
          area.clicksCount += 1;
          if (sessionId && pushBoundedUnique(area.sessionsSeen, sessionId, 3000)) {
            area.visitsCount += 1;
          }
          store.totalClicks += 1;
          countryBucket.clicks += 1;
          cityBucket.clicks += 1;

          const xPct = Math.min(100, Math.max(0, Number(ev.xPct ?? 50)));
          const yPct = Math.min(100, Math.max(0, Number(ev.yPct ?? 50)));
          const pageYPct = Math.min(100, Math.max(0, Number(ev.pageYPct ?? yPct)));

          store.heatmapPoints.push({
            areaId,
            xPct: Math.round(xPct * 10) / 10,
            yPct: Math.round(yPct * 10) / 10,
            pageYPct: Math.round(pageYPct * 10) / 10,
            device,
            label: ev.label ? String(ev.label).slice(0, 60) : undefined,
            ts: new Date().toISOString(),
          });
          if (store.heatmapPoints.length > 2000) {
            store.heatmapPoints.splice(0, store.heatmapPoints.length - 2000);
          }

          const col = Math.min(9, Math.max(0, Math.floor((xPct / 100) * 10)));
          const row = Math.min(19, Math.max(0, Math.floor((pageYPct / 100) * 20)));
          const cellKey = `${col}_${row}`;
          store.heatmapGrid[cellKey] = (store.heatmapGrid[cellKey] || 0) + 1;
        } else if (type === "scroll_depth") {
          const pct = Math.min(100, Math.max(0, Math.round(Number(ev.maxScrollPct) || 0)));
          if (sessionId) {
            const prev = store.scrollSessions[sessionId] || 0;
            if (pct > prev) {
              store.scrollSessions[sessionId] = pct;
            }
            const keys = Object.keys(store.scrollSessions);
            if (keys.length > 3000) {
              for (const oldKey of keys.slice(0, keys.length - 3000)) {
                delete store.scrollSessions[oldKey];
              }
            }
          }
        } else if (type === "blog_telemetry") {
          const postId = String(ev.postId || "").trim();
          const slug = String(ev.slug || "").trim();
          if (!postId && !slug) continue;
          const b = ensureBlogBucket(postId || slug, slug || postId, ev.title ? String(ev.title) : undefined);
          b.lastActivityAt = new Date().toISOString();

          if (ev.isNewView) {
            b.views += 1;
            b.readingSessions += 1;
            pushBoundedUnique(b.uniqueVisitors, visitorId);
            b.countries[geo.countryCode] = (b.countries[geo.countryCode] || 0) + 1;
          } else if (visitorId) {
            pushBoundedUnique(b.uniqueVisitors, visitorId);
          }

          const secsDelta = Math.min(180, Math.max(0, Math.round(Number(ev.readingSecondsDelta) || 0)));
          if (secsDelta > 0) {
            b.totalReadingSeconds += secsDelta;
          }

          const clicksDelta = Math.min(50, Math.max(0, Math.round(Number(ev.clicksDelta) || 0)));
          if (clicksDelta > 0) {
            b.totalClicks += clicksDelta;
            const cType = String(ev.clickType || "other");
            if (cType === "whatsapp" || cType === "property" || cType === "share" || cType === "cta" || cType === "related_post") {
              b.clickBreakdown[cType] = (b.clickBreakdown[cType] || 0) + clicksDelta;
            } else {
              b.clickBreakdown.other = (b.clickBreakdown.other || 0) + clicksDelta;
            }
          }

          const scrollPct = Math.min(100, Math.max(0, Math.round(Number(ev.maxScrollPct) || 0)));
          if (scrollPct > 0 && sessionId) {
            const prevSessionScroll = b.sessionMaxScroll[sessionId] || 0;
            if (scrollPct > prevSessionScroll) {
              if (prevSessionScroll < 25 && scrollPct >= 25) b.scroll25Count += 1;
              if (prevSessionScroll < 50 && scrollPct >= 50) b.scroll50Count += 1;
              if (prevSessionScroll < 75 && scrollPct >= 75) b.scroll75Count += 1;
              if (prevSessionScroll < 95 && scrollPct >= 95) b.scroll100Count += 1;
              b.sessionMaxScroll[sessionId] = scrollPct;
              if (scrollPct > b.maxScrollObserved) b.maxScrollObserved = scrollPct;

              const sKeys = Object.keys(b.sessionMaxScroll);
              if (sKeys.length > 2000) {
                for (const ok of sKeys.slice(0, sKeys.length - 2000)) {
                  delete b.sessionMaxScroll[ok];
                }
              }
              const vals = Object.values(b.sessionMaxScroll);
              b.scrollSamples = vals.length;
              b.scrollSum = vals.reduce((acc, v) => acc + v, 0);
            }
          }
        }
      }

      schedulePersist();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error registrando telemetría" });
    }
  });

  // Endpoint de consulta completa para gráficos del CRM (Geo, Áreas, Heatmap y Blog)
  app.get("/api/analytics/insights", (req, res) => {
    try {
      const totalVisits = store.totalVisits || 0;
      const uniqueVisitors = store.uniqueVisitors.length || 0;
      const totalClicks = store.totalClicks || 0;
      const totalDwellSeconds = store.totalDwellSeconds || 0;
      const avgDwellSeconds = totalVisits > 0 ? Math.round(totalDwellSeconds / totalVisits) : 0;

      // Scroll funnel global
      const scrollValues = Object.values(store.scrollSessions);
      const totalScrollSessions = scrollValues.length;
      const avgScrollDepth =
        totalScrollSessions > 0
          ? Math.round(scrollValues.reduce((a, b) => a + b, 0) / totalScrollSessions)
          : 0;
      const scrollFunnel = {
        totalSessions: totalScrollSessions,
        reached25: scrollValues.filter((v) => v >= 25).length,
        reached50: scrollValues.filter((v) => v >= 50).length,
        reached75: scrollValues.filter((v) => v >= 75).length,
        reached90: scrollValues.filter((v) => v >= 90).length,
      };

      // Dispositivos
      const totalDev = (store.devices.mobile || 0) + (store.devices.tablet || 0) + (store.devices.desktop || 0);
      const devices = {
        mobile: store.devices.mobile || 0,
        tablet: store.devices.tablet || 0,
        desktop: store.devices.desktop || 0,
        mobilePct: totalDev > 0 ? Math.round(((store.devices.mobile || 0) / totalDev) * 100) : 0,
        tabletPct: totalDev > 0 ? Math.round(((store.devices.tablet || 0) / totalDev) * 100) : 0,
        desktopPct: totalDev > 0 ? Math.round(((store.devices.desktop || 0) / totalDev) * 100) : 0,
      };

      // Segmentación Geográfica por País y Ciudad
      const byCountry = Object.values(store.geo)
        .map((c) => {
          const cities = Object.values(c.cities || {})
            .map((ct) => ({
              city: ct.city,
              region: ct.region,
              visits: ct.visits,
              uniqueVisitors: ct.uniqueVisitors.length,
              clicks: ct.clicks,
              avgDwellSeconds: ct.visits > 0 ? Math.round(ct.totalDwellSeconds / ct.visits) : 0,
            }))
            .sort((a, b) => b.visits - a.visits);
          return {
            countryCode: c.countryCode,
            countryName: c.countryName,
            visits: c.visits,
            uniqueVisitors: c.uniqueVisitors.length,
            clicks: c.clicks,
            totalDwellSeconds: c.totalDwellSeconds,
            avgDwellSeconds: c.visits > 0 ? Math.round(c.totalDwellSeconds / c.visits) : 0,
            sharePct: totalVisits > 0 ? Math.round((c.visits / totalVisits) * 1000) / 10 : 0,
            cities,
          };
        })
        .sort((a, b) => b.visits - a.visits);

      const byCity = byCountry
        .flatMap((c) =>
          c.cities.map((ct) => ({
            ...ct,
            countryCode: c.countryCode,
            countryName: c.countryName,
          }))
        )
        .sort((a, b) => b.visits - a.visits)
        .slice(0, 30);

      // Segmentación detallada de áreas de la página
      const totalAreaClicks = Object.values(store.areas).reduce((acc, a) => acc + (a.clicksCount || 0), 0);
      const totalAreaSecs = Object.values(store.areas).reduce((acc, a) => acc + (a.totalSeconds || 0), 0);

      const areas = (Object.keys(PAGE_SECTION_META) as PageSectionKey[])
        .map((areaId) => {
          const meta = PAGE_SECTION_META[areaId];
          const b = store.areas[areaId] || {
            areaId,
            visitsCount: 0,
            clicksCount: 0,
            totalSeconds: 0,
            sessionsSeen: [],
          };
          const avgSeconds = b.visitsCount > 0 ? Math.round(b.totalSeconds / b.visitsCount) : 0;
          const clickSharePct = totalAreaClicks > 0 ? Math.round((b.clicksCount / totalAreaClicks) * 1000) / 10 : 0;
          const timeSharePct = totalAreaSecs > 0 ? Math.round((b.totalSeconds / totalAreaSecs) * 1000) / 10 : 0;
          // Índice de atención ponderado (tiempo + clics)
          const engagementScore = Math.min(100, Math.round(timeSharePct * 0.55 + clickSharePct * 0.45) * 2);
          return {
            areaId,
            areaLabel: meta.label,
            shortLabel: meta.shortLabel,
            description: meta.description,
            order: meta.order,
            visitsCount: b.visitsCount,
            clicksCount: b.clicksCount,
            clickSharePct,
            totalSeconds: b.totalSeconds,
            avgSeconds,
            timeSharePct,
            engagementScore,
          };
        })
        .sort((a, b) => a.order - b.order);

      // Matriz de Heatmap (10 cols x 20 rows) + últimos 500 puntos
      const gridCells: Array<{ col: number; row: number; count: number }> = [];
      let maxCellCount = 1;
      for (const [k, count] of Object.entries(store.heatmapGrid)) {
        const [colStr, rowStr] = k.split("_");
        const col = Number(colStr);
        const row = Number(rowStr);
        if (!Number.isNaN(col) && !Number.isNaN(row) && count > 0) {
          gridCells.push({ col, row, count });
          if (count > maxCellCount) maxCellCount = count;
        }
      }

      // Métricas de Blog combinadas con todos los artículos publicados
      const allBlogPosts = (deps.getBlogPosts() || []).filter((p) => p.status === "PUBLISHED");
      const matchedKeys = new Set<string>();

      const buildArticleRow = (post: ServerBlogPost | null, metric?: BlogArticleMetricStore) => {
        const views = Math.max(metric?.views || 0, post?.viewsCount || 0);
        const uniqueVis = metric?.uniqueVisitors?.length || (views > 0 ? Math.max(1, Math.round(views * 0.78)) : 0);
        const totalReadingSeconds = metric?.totalReadingSeconds || 0;
        const denomSessions = Math.max(1, metric?.readingSessions || views || 1);
        const avgReadingSeconds = views > 0 ? Math.round(totalReadingSeconds / denomSessions) : 0;
        const totalBlogClicks = metric?.totalClicks || 0;
        const avgBlogScroll =
          metric && metric.scrollSamples > 0 ? Math.round(metric.scrollSum / metric.scrollSamples) : 0;
        const completionRate75 =
          metric && metric.scrollSamples > 0
            ? Math.round((metric.scroll75Count / metric.scrollSamples) * 100)
            : 0;
        const ctrPct = views > 0 ? Math.round((totalBlogClicks / views) * 1000) / 10 : 0;

        // Efficiency Score (0–100): 40% lectura/tiempo + 35% profundidad scroll + 25% clics/CTR
        const timeScore = Math.min(100, Math.round((avgReadingSeconds / 150) * 100));
        const scrollScore = Math.min(100, avgBlogScroll);
        const ctrScore = Math.min(100, Math.round(ctrPct * 4));
        const efficiencyScore =
          views > 0 ? Math.round(timeScore * 0.4 + scrollScore * 0.35 + ctrScore * 0.25) : 0;

        const topCountries = Object.entries(metric?.countries || {})
          .map(([cc, count]) => ({ countryCode: cc, countryName: resolveCountryName(cc), count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5);

        return {
          postId: post?.id || metric?.postId || "",
          slug: post?.slug || metric?.slug || "",
          title: post?.title || metric?.title || "Artículo sin título",
          category: post?.category || "Blog",
          publishedAt: post?.publishedAt || post?.createdAt || metric?.lastActivityAt || "",
          views,
          uniqueVisitors: uniqueVis,
          totalReadingSeconds,
          avgReadingSeconds,
          totalClicks: totalBlogClicks,
          clickBreakdown: metric?.clickBreakdown || {
            whatsapp: 0,
            property: 0,
            share: 0,
            cta: 0,
            related_post: 0,
            other: 0,
          },
          avgScrollDepth: avgBlogScroll,
          maxScrollObserved: metric?.maxScrollObserved || 0,
          scroll25Count: metric?.scroll25Count || 0,
          scroll50Count: metric?.scroll50Count || 0,
          scroll75Count: metric?.scroll75Count || 0,
          scroll100Count: metric?.scroll100Count || 0,
          completionRate75,
          ctrPct,
          efficiencyScore,
          topCountries,
        };
      };

      const articles = allBlogPosts.map((post) => {
        const byId = store.blog[post.id];
        const bySlug = store.blog[post.slug];
        const metric = byId || bySlug;
        if (byId) matchedKeys.add(post.id);
        if (bySlug) matchedKeys.add(post.slug);
        return buildArticleRow(post, metric);
      });

      // Incluir también cualquier métrica de artículo que ya tuviera datos aunque haya cambiado de estado
      for (const [k, metric] of Object.entries(store.blog)) {
        if (!matchedKeys.has(k)) {
          articles.push(buildArticleRow(null, metric));
        }
      }

      articles.sort((a, b) => b.efficiencyScore - a.efficiencyScore || b.views - a.views);

      const blogTotalViews = articles.reduce((acc, a) => acc + a.views, 0);
      const blogTotalUnique = articles.reduce((acc, a) => acc + a.uniqueVisitors, 0);
      const blogTotalClicks = articles.reduce((acc, a) => acc + a.totalClicks, 0);
      const articlesWithData = articles.filter((a) => a.views > 0);
      const blogAvgReadingSeconds =
        articlesWithData.length > 0
          ? Math.round(
              articlesWithData.reduce((acc, a) => acc + a.avgReadingSeconds, 0) / articlesWithData.length
            )
          : 0;
      const blogAvgScrollDepth =
        articlesWithData.length > 0
          ? Math.round(
              articlesWithData.reduce((acc, a) => acc + a.avgScrollDepth, 0) / articlesWithData.length
            )
          : 0;
      const blogAvgCompletionRate =
        articlesWithData.length > 0
          ? Math.round(
              articlesWithData.reduce((acc, a) => acc + a.completionRate75, 0) / articlesWithData.length
            )
          : 0;

      res.json({
        success: true,
        updatedAt: store.updatedAt,
        overview: {
          totalVisits,
          uniqueVisitors,
          totalClicks,
          totalDwellSeconds,
          avgDwellSeconds,
          avgScrollDepth,
          devices,
        },
        geo: {
          totalCountries: byCountry.length,
          byCountry,
          byCity,
        },
        areas,
        heatmap: {
          totalPoints: store.heatmapPoints.length,
          maxCellCount,
          gridCells,
          points: store.heatmapPoints.slice(-500),
          scrollFunnel,
        },
        blog: {
          summary: {
            totalArticlesPublished: allBlogPosts.length,
            totalViews: blogTotalViews,
            totalUniqueVisitors: blogTotalUnique,
            totalClicks: blogTotalClicks,
            avgReadingSeconds: blogAvgReadingSeconds,
            avgScrollDepth: blogAvgScrollDepth,
            avgCompletionRate: blogAvgCompletionRate,
          },
          articles,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error consultando analítica avanzada" });
    }
  });

  // Reiniciar analítica avanzada (solo Titular o PIN)
  app.post("/api/analytics/reset", (req, res) => {
    try {
      const actor = deps.resolveActor(req, deps.getSettings());
      if (!actor && !deps.isPinAuthorized(req)) {
        return res.status(401).json({ success: false, error: "Sesión CRM requerida" });
      }
      if (actor && actor.crmRole === "ASESOR") {
        return res.status(403).json({ success: false, error: "Solo el Asesor Titular puede reiniciar estadísticas." });
      }
      store = createEmptyStore();
      schedulePersist();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error reiniciando analítica" });
    }
  });
}
