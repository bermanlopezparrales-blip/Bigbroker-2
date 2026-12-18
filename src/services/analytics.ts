import {
  AnalyticsSummary,
  AnalyticsEventLog,
  PropertyViewMetric,
  ClickAreaMetric,
  TimeSpentMetric,
  PageAreaId,
  Property,
} from '../types';
import { db, cleanFirestoreData } from './firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { getSettingsDocId } from './agencySettingsService';
import { startPublicSiteTelemetry } from './siteTelemetryClient';

const STORAGE_KEY_SUMMARY = 'bm_analytics_summary_v2';
const STORAGE_KEY_EVENTS = 'bm_analytics_events_v2';
const STORAGE_KEY_VISITOR = 'bm_visitor_id';
const STORAGE_KEY_SESSION = 'bm_session_id';
const STORAGE_KEY_RESET_V2 = 'bm_analytics_reset_v2_applied';
const STORAGE_KEY_RESET_V3 = 'bm_analytics_reset_v3_clean_zero';
const STORAGE_KEY_RESET_V4 = 'bm_analytics_reset_v4_clean_house';

// Initial clean baseline starting from zero
export const ZERO_BASELINE: AnalyticsSummary = {
  totalVisitors: 0,
  totalSessions: 0,
  totalPublicationViews: 0,
  totalClicks: 0,
  averageSessionSeconds: 0,

  // Segmentación Independiente: Modo Público (Compradores & Buscadores de Casas/Lotes)
  publicVisitors: 0,
  publicSessions: 0,
  publicAvgSeconds: 0,
  publicClicks: 0,

  // Segmentación Independiente: Módulo de Captaciones (Propietarios & Vendedores)
  captationsVisitors: 0,
  captationsSessions: 0,
  captationsAvgSeconds: 0,
  captationsClicks: 0,
  captationsInquiries: 0,

  lastUpdated: new Date().toISOString(),
  topProperties: [],
  clicksByArea: [
    {
      areaId: 'catalogo',
      areaLabel: 'Catálogo de Inmuebles (Fichas y Filtros)',
      clicksCount: 0,
      percentage: 0,
      description: 'Clics en fotos, tarjetas y apertura de especificaciones',
    },
    {
      areaId: 'calculadora',
      areaLabel: 'Calculadora Hipotecaria (Simulador BAC/BNCR)',
      clicksCount: 0,
      percentage: 0,
      description: 'Simulaciones de cuota mensual, prima y cálculo de ingresos',
    },
    {
      areaId: 'whatsapp_contacto',
      areaLabel: 'Contacto Directo WhatsApp (Asesores)',
      clicksCount: 0,
      percentage: 0,
      description: 'Conversión directa a chats de consulta y coordinación de citas',
    },
    {
      areaId: 'vender_inmueble',
      areaLabel: 'Módulo "Quiero Vender" / Captaciones',
      clicksCount: 0,
      percentage: 0,
      description: 'Consultas de propietarios para avalúo técnico y comisión al 5%',
    },
    {
      areaId: 'hero_principal',
      areaLabel: 'Cabecera Principal (Hero & Llamados)',
      clicksCount: 0,
      percentage: 0,
      description: 'Interacciones en botones superiores y alternador de público',
    },
    {
      areaId: 'mesa_tecnica',
      areaLabel: 'Mesa Técnica & Protocolo Legal',
      clicksCount: 0,
      percentage: 0,
      description: 'Verificación de estudio registral y respaldo arquitectónico',
    },
  ],
  timeByArea: [
    {
      areaId: 'catalogo',
      areaLabel: 'Exploración de Catálogo y Fichas',
      totalSeconds: 0,
      averageSecondsPerSession: 0,
      percentage: 0,
    },
    {
      areaId: 'calculadora',
      areaLabel: 'Simulador Bancario e Hipotecas',
      totalSeconds: 0,
      averageSecondsPerSession: 0,
      percentage: 0,
    },
    {
      areaId: 'vender_inmueble',
      areaLabel: 'Sección de Propietarios / Vender',
      totalSeconds: 0,
      averageSecondsPerSession: 0,
      percentage: 0,
    },
    {
      areaId: 'mesa_tecnica',
      areaLabel: 'Respaldo Técnico & Asesoría',
      totalSeconds: 0,
      averageSecondsPerSession: 0,
      percentage: 0,
    },
    {
      areaId: 'hero_principal',
      areaLabel: 'Portada & Búsqueda Inicial',
      totalSeconds: 0,
      averageSecondsPerSession: 0,
      percentage: 0,
    },
  ],
  recentEvents: [],
};

const DEFAULT_BASELINE: AnalyticsSummary = ZERO_BASELINE;

// Internal memory state
let memorySummary: AnalyticsSummary | null = null;
const listeners = new Set<(summary: AnalyticsSummary) => void>();

// Generate or retrieve visitor and session
function getVisitorId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let vid = localStorage.getItem(STORAGE_KEY_VISITOR);
    if (!vid) {
      vid = 'v_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
      localStorage.setItem(STORAGE_KEY_VISITOR, vid);
    }
    return vid;
  } catch {
    return 'temp_visitor';
  }
}

function initSession(): { isNewSession: boolean; sessionId: string } {
  if (typeof window === 'undefined') return { isNewSession: false, sessionId: 'server' };
  try {
    let sid = sessionStorage.getItem(STORAGE_KEY_SESSION);
    if (!sid) {
      sid = 's_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
      sessionStorage.setItem(STORAGE_KEY_SESSION, sid);
      return { isNewSession: true, sessionId: sid };
    }
    return { isNewSession: false, sessionId: sid };
  } catch {
    return { isNewSession: false, sessionId: 'temp_session' };
  }
}

// Normalizes and validates any summary object ensuring all fields are defined
function normalizeSummary(raw: any): AnalyticsSummary {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_BASELINE };
  }

  const totalVisitors = typeof raw.totalVisitors === 'number' ? raw.totalVisitors : 0;
  const totalSessions = typeof raw.totalSessions === 'number' ? raw.totalSessions : 0;
  const totalPublicationViews = typeof raw.totalPublicationViews === 'number' ? raw.totalPublicationViews : 0;
  const totalClicks = typeof raw.totalClicks === 'number' ? raw.totalClicks : 0;
  const averageSessionSeconds = typeof raw.averageSessionSeconds === 'number' ? raw.averageSessionSeconds : 0;

  let publicVisitors = typeof raw.publicVisitors === 'number' ? raw.publicVisitors : 0;
  let captationsVisitors = typeof raw.captationsVisitors === 'number' ? raw.captationsVisitors : 0;

  // Si hay visitantes totales pero la división quedó en 0, balancear correctamente
  if (totalVisitors > 0 && publicVisitors === 0 && captationsVisitors === 0) {
    publicVisitors = totalVisitors;
    captationsVisitors = 0;
  }

  let publicSessions = typeof raw.publicSessions === 'number' ? raw.publicSessions : 0;
  let captationsSessions = typeof raw.captationsSessions === 'number' ? raw.captationsSessions : 0;

  if (totalSessions > 0 && publicSessions === 0 && captationsSessions === 0) {
    publicSessions = totalSessions;
    captationsSessions = 0;
  }

  let publicClicks = typeof raw.publicClicks === 'number' ? raw.publicClicks : 0;
  let captationsClicks = typeof raw.captationsClicks === 'number' ? raw.captationsClicks : 0;

  if (totalClicks > 0 && publicClicks === 0 && captationsClicks === 0) {
    publicClicks = totalClicks;
    captationsClicks = 0;
  }

  const publicAvgSeconds = typeof raw.publicAvgSeconds === 'number' && raw.publicAvgSeconds > 0
    ? raw.publicAvgSeconds
    : (averageSessionSeconds > 0 ? averageSessionSeconds : 248);

  const captationsInquiries = typeof raw.captationsInquiries === 'number'
    ? raw.captationsInquiries
    : 0;

  const captationsAvgSeconds = typeof raw.captationsAvgSeconds === 'number' && raw.captationsAvgSeconds > 0
    ? raw.captationsAvgSeconds
    : 182;

  const topProperties = Array.isArray(raw.topProperties)
    ? raw.topProperties.map((p: any) => ({
        propertyId: p.propertyId || '1',
        propertyRef: p.propertyRef || 'BM-101',
        propertyTitle: p.propertyTitle || 'Inmueble',
        propertyCategory: p.propertyCategory || 'Casa',
        priceUsd: typeof p.priceUsd === 'number' ? p.priceUsd : 350000,
        imageUrl: p.imageUrl || '',
        viewsCount: typeof p.viewsCount === 'number' ? p.viewsCount : 0,
        detailOpensCount: typeof p.detailOpensCount === 'number' ? p.detailOpensCount : 0,
        whatsappClicksCount: typeof p.whatsappClicksCount === 'number' ? p.whatsappClicksCount : 0,
        lastViewedAt: p.lastViewedAt || new Date().toISOString(),
      }))
    : [];

  const clicksByArea = Array.isArray(raw.clicksByArea) && raw.clicksByArea.length > 0
    ? raw.clicksByArea
    : ZERO_BASELINE.clicksByArea;

  const timeByArea = Array.isArray(raw.timeByArea) && raw.timeByArea.length > 0
    ? raw.timeByArea
    : ZERO_BASELINE.timeByArea;

  const recentEvents = Array.isArray(raw.recentEvents)
    ? raw.recentEvents
    : [];

  return {
    totalVisitors,
    totalSessions,
    totalPublicationViews,
    totalClicks,
    averageSessionSeconds,
    publicVisitors,
    publicSessions,
    publicClicks,
    publicAvgSeconds,
    captationsVisitors,
    captationsSessions,
    captationsClicks,
    captationsInquiries,
    captationsAvgSeconds,
    topProperties,
    clicksByArea,
    timeByArea,
    recentEvents,
    lastUpdated: raw.lastUpdated || new Date().toISOString(),
  };
}

// Load current summary from storage or initialize
export function getAnalyticsSummary(): AnalyticsSummary {
  if (memorySummary) return memorySummary;

  if (typeof window !== 'undefined') {
    try {
      // Apply clean zero reset on first load of version 4 ("Casa nueva sin uso") to fulfill user request
      const resetApplied = localStorage.getItem(STORAGE_KEY_RESET_V4);
      if (!resetApplied) {
        localStorage.setItem(STORAGE_KEY_RESET_V4, 'true');
        localStorage.removeItem('bm_analytics_summary_v1');
        localStorage.removeItem('bm_analytics_events_v1');
        localStorage.removeItem('bm_analytics_summary_v2');
        localStorage.removeItem(STORAGE_KEY_RESET_V2);
        localStorage.removeItem(STORAGE_KEY_RESET_V3);
        localStorage.removeItem(STORAGE_KEY_EVENTS);
        memorySummary = {
          ...ZERO_BASELINE,
          clicksByArea: ZERO_BASELINE.clicksByArea.map(a => ({ ...a, clicksCount: 0, percentage: 0 })),
          timeByArea: ZERO_BASELINE.timeByArea.map(a => ({ ...a, totalSeconds: 0, averageSecondsPerSession: 0, percentage: 0 })),
          topProperties: [],
          recentEvents: [],
          lastUpdated: new Date().toISOString(),
        };
        saveSummary(memorySummary);
        if (db) {
          const docRef = doc(db, 'analytics_metrics', getSettingsDocId());
          setDoc(docRef, cleanFirestoreData(memorySummary)).catch(() => {});
        }
        return memorySummary;
      }

      const stored = localStorage.getItem(STORAGE_KEY_SUMMARY);
      if (stored) {
        memorySummary = normalizeSummary(JSON.parse(stored));
        return memorySummary;
      }
    } catch (e) {
      console.warn('Error reading analytics storage:', e);
    }
  }

  memorySummary = normalizeSummary(DEFAULT_BASELINE);
  saveSummary(memorySummary);
  return memorySummary;
}

function notifyListeners(summary: AnalyticsSummary) {
  listeners.forEach((cb) => {
    try {
      cb(summary);
    } catch (err) {
      console.error('Analytics listener error:', err);
    }
  });
}

function saveSummary(summary: AnalyticsSummary) {
  memorySummary = normalizeSummary(summary);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_SUMMARY, JSON.stringify(memorySummary));
    } catch (e) {
      console.warn('Error saving analytics storage:', e);
    }
  }
  notifyListeners(memorySummary);

  // Background sync to Firestore without blocking UI
  syncToFirestore(memorySummary);
}

let syncTimeout: any = null;
async function syncToFirestore(summary: AnalyticsSummary) {
  if (!db) return;
  if (syncTimeout) clearTimeout(syncTimeout);

  syncTimeout = setTimeout(async () => {
    try {
      const docRef = doc(db, 'analytics_metrics', getSettingsDocId());
      const sanitized = cleanFirestoreData({
        totalVisitors: summary.totalVisitors,
        totalSessions: summary.totalSessions,
        totalPublicationViews: summary.totalPublicationViews,
        totalClicks: summary.totalClicks,
        averageSessionSeconds: summary.averageSessionSeconds,
        publicVisitors: summary.publicVisitors,
        publicSessions: summary.publicSessions,
        publicAvgSeconds: summary.publicAvgSeconds,
        publicClicks: summary.publicClicks,
        captationsVisitors: summary.captationsVisitors,
        captationsSessions: summary.captationsSessions,
        captationsAvgSeconds: summary.captationsAvgSeconds,
        captationsClicks: summary.captationsClicks,
        captationsInquiries: summary.captationsInquiries,
        lastUpdated: summary.lastUpdated,
        clicksByArea: summary.clicksByArea,
        timeByArea: summary.timeByArea,
        recentEvents: (summary.recentEvents || []).slice(0, 30),
      });
      await setDoc(docRef, sanitized, { merge: true });
    } catch (err) {
      console.warn('Firestore analytics sync error:', err);
    }
  }, 2000);
}

let sharedAnalyticsUnsubscribe: (() => void) | null = null;

// Subscribe to analytics changes in the CRM in real-time
export function subscribeAnalytics(callback: (summary: AnalyticsSummary) => void): () => void {
  listeners.add(callback);
  callback(getAnalyticsSummary());

  if (!sharedAnalyticsUnsubscribe && db) {
    try {
      const docRef = doc(db, 'analytics_metrics', getSettingsDocId());
      sharedAnalyticsUnsubscribe = onSnapshot(
        docRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const remoteData = snapshot.data();
            const current = getAnalyticsSummary();
            const merged = normalizeSummary({
              ...current,
              ...remoteData,
            });
            memorySummary = merged;
            if (typeof window !== 'undefined') {
              try {
                localStorage.setItem(STORAGE_KEY_SUMMARY, JSON.stringify(merged));
              } catch {
                // ignore
              }
            }
            listeners.forEach((cb) => {
              try {
                cb(merged);
              } catch (e) {
                console.error('Analytics listener callback error:', e);
              }
            });
          } else {
            // Seed initial metrics doc in Firestore if empty
            const current = getAnalyticsSummary();
            syncToFirestore(current);
          }
        },
        (error) => {
          console.warn('Firestore analytics subscription warning:', error);
        }
      );
    } catch (err) {
      console.warn('Could not establish Firestore analytics onSnapshot:', err);
    }
  }

  return () => {
    listeners.delete(callback);
    if (listeners.size === 0 && sharedAnalyticsUnsubscribe) {
      sharedAnalyticsUnsubscribe();
      sharedAnalyticsUnsubscribe = null;
    }
  };
}

// Track when a user clicks on an area of the application
export function trackAreaClick(areaId: PageAreaId | string, action: string, label?: string, propMeta?: { id?: string; ref?: string }) {
  const current = getAnalyticsSummary();

  const totalClicks = current.totalClicks + 1;
  let eventCounter = 0;
  const newEvents: AnalyticsEventLog[] = [
    {
      id: `ev_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}_${++eventCounter}`,
      timestamp: new Date().toISOString(),
      area: areaId,
      action,
      label,
      propertyId: propMeta?.id,
      propertyRef: propMeta?.ref,
    },
    ...current.recentEvents.slice(0, 19),
  ];

  // Update click distribution
  const areaIndex = current.clicksByArea.findIndex((a) => a.areaId === areaId);
  let updatedClicksByArea = [...current.clicksByArea];

  if (areaIndex >= 0) {
    updatedClicksByArea[areaIndex] = {
      ...updatedClicksByArea[areaIndex],
      clicksCount: updatedClicksByArea[areaIndex].clicksCount + 1,
    };
  } else {
    updatedClicksByArea.push({
      areaId,
      areaLabel: label || areaId,
      clicksCount: 1,
      percentage: 0,
    });
  }

  // Recalculate percentages
  const sumClicks = updatedClicksByArea.reduce((acc, curr) => acc + curr.clicksCount, 0);
  updatedClicksByArea = updatedClicksByArea.map((item) => ({
    ...item,
    percentage: sumClicks > 0 ? Number(((item.clicksCount / sumClicks) * 100).toFixed(1)) : 0,
  }));

  const isCaptation = areaId === 'vender_inmueble';
  const publicClicks = isCaptation ? (current.publicClicks || 0) : (current.publicClicks || 0) + 1;
  const captationsClicks = isCaptation ? (current.captationsClicks || 0) + 1 : (current.captationsClicks || 0);

  saveSummary({
    ...current,
    totalClicks,
    publicClicks,
    captationsClicks,
    clicksByArea: updatedClicksByArea,
    recentEvents: newEvents,
    lastUpdated: new Date().toISOString(),
  });
}

// Track publication view (when a property is rendered or seen in catalog)
export function trackPropertyImpression(property: Partial<Property>) {
  if (!property.id) return;
  const current = getAnalyticsSummary();

  const totalPublicationViews = current.totalPublicationViews + 1;

  let topProps = [...current.topProperties];
  const idx = topProps.findIndex((p) => p.propertyId === property.id || p.propertyRef === property.ref);

  if (idx >= 0) {
    topProps[idx] = {
      ...topProps[idx],
      viewsCount: topProps[idx].viewsCount + 1,
      lastViewedAt: new Date().toISOString(),
    };
  } else {
    topProps.push({
      propertyId: property.id,
      propertyRef: property.ref || 'REF-N/A',
      propertyTitle: property.title || 'Propiedad en Catálogo',
      propertyCategory: property.category,
      priceUsd: property.priceUsd || 0,
      imageUrl: property.imageUrl,
      viewsCount: 1,
      detailOpensCount: 0,
      whatsappClicksCount: 0,
      lastViewedAt: new Date().toISOString(),
    });
  }

  // Sort by viewsCount descending
  topProps.sort((a, b) => b.viewsCount - a.viewsCount);

  saveSummary({
    ...current,
    totalPublicationViews,
    topProperties: topProps,
    lastUpdated: new Date().toISOString(),
  });
}

// Track when a user opens the detailed specification modal of a property
export function trackPropertyDetailOpen(property: Property) {
  const current = getAnalyticsSummary();

  trackAreaClick('detalle_propiedad', 'abrir_ficha_modal', property.title, {
    id: property.id,
    ref: property.ref,
  });

  let topProps = [...current.topProperties];
  const idx = topProps.findIndex((p) => p.propertyId === property.id || p.propertyRef === property.ref);

  if (idx >= 0) {
    topProps[idx] = {
      ...topProps[idx],
      detailOpensCount: (topProps[idx].detailOpensCount || 0) + 1,
      viewsCount: topProps[idx].viewsCount + 1,
      lastViewedAt: new Date().toISOString(),
    };
  } else {
    topProps.push({
      propertyId: property.id,
      propertyRef: property.ref,
      propertyTitle: property.title,
      propertyCategory: property.category,
      priceUsd: property.priceUsd,
      imageUrl: property.imageUrl,
      viewsCount: 1,
      detailOpensCount: 1,
      whatsappClicksCount: 0,
      lastViewedAt: new Date().toISOString(),
    });
  }

  topProps.sort((a, b) => b.viewsCount - a.viewsCount);

  const latestSummary = getAnalyticsSummary();
  saveSummary({
    ...latestSummary,
    totalPublicationViews: (latestSummary.totalPublicationViews || 0) + 1,
    publicClicks: (latestSummary.publicClicks || 0) + 1,
    topProperties: topProps,
  });
}

// Track when user clicks WhatsApp on a specific property
export function trackPropertyWhatsAppClick(property: Property, advisorName: string) {
  const current = getAnalyticsSummary();

  trackAreaClick('whatsapp_contacto', 'consulta_whatsapp_propiedad', `WhatsApp con ${advisorName}: ${property.ref}`, {
    id: property.id,
    ref: property.ref,
  });

  let topProps = [...current.topProperties];
  const idx = topProps.findIndex((p) => p.propertyId === property.id || p.propertyRef === property.ref);

  if (idx >= 0) {
    topProps[idx] = {
      ...topProps[idx],
      whatsappClicksCount: (topProps[idx].whatsappClicksCount || 0) + 1,
      lastViewedAt: new Date().toISOString(),
    };
    saveSummary({
      ...getAnalyticsSummary(),
      topProperties: topProps,
    });
  }
}

// Track time spent in a specific section
export function trackTimeOnSection(areaId: PageAreaId, secondsAdded: number) {
  if (secondsAdded <= 0) return;
  const current = getAnalyticsSummary();

  let timeByArea = [...current.timeByArea];
  const idx = timeByArea.findIndex((t) => t.areaId === areaId);

  if (idx >= 0) {
    const updatedSecs = timeByArea[idx].totalSeconds + secondsAdded;
    timeByArea[idx] = {
      ...timeByArea[idx],
      totalSeconds: updatedSecs,
      averageSecondsPerSession: Math.round(updatedSecs / Math.max(1, current.totalSessions)),
    };
  } else {
    timeByArea.push({
      areaId,
      areaLabel: areaId,
      totalSeconds: secondsAdded,
      averageSecondsPerSession: secondsAdded,
      percentage: 0,
    });
  }

  const totalTimeSum = timeByArea.reduce((acc, curr) => acc + curr.totalSeconds, 0);
  timeByArea = timeByArea.map((item) => ({
    ...item,
    percentage: totalTimeSum > 0 ? Number(((item.totalSeconds / totalTimeSum) * 100).toFixed(1)) : 0,
  }));

  // Update global average session duration
  const globalAverage = Math.round(totalTimeSum / Math.max(1, current.totalSessions));

  saveSummary({
    ...current,
    timeByArea,
    averageSessionSeconds: globalAverage,
    lastUpdated: new Date().toISOString(),
  });
}

// Track specifically a visitor interacting with Captaciones (Propietarios / Vender)
export function trackCaptationVisitor(action: string = 'acceso_modulo_captacion', label?: string) {
  const current = getAnalyticsSummary();
  const hasVisitedCaptations = typeof window !== 'undefined' ? sessionStorage.getItem('bm_visited_captations') : 'true';

  let newCaptationsVisitors = current.captationsVisitors;
  let newCaptationsSessions = current.captationsSessions;

  if (!hasVisitedCaptations) {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('bm_visited_captations', 'true');
    }
    newCaptationsVisitors += 1;
    newCaptationsSessions += 1;
  }

  saveSummary({
    ...current,
    captationsVisitors: newCaptationsVisitors,
    captationsSessions: newCaptationsSessions,
    captationsClicks: (current.captationsClicks || 0) + 1,
    lastUpdated: new Date().toISOString(),
  });

  trackAreaClick('vender_inmueble', action, label || 'Interacción en Captaciones');
}

// Track specifically an inquiry / submission from Captaciones (Propietarios)
export function trackCaptationInquiry(details?: string) {
  const current = getAnalyticsSummary();
  saveSummary({
    ...current,
    captationsInquiries: (current.captationsInquiries || 0) + 1,
    captationsClicks: (current.captationsClicks || 0) + 1,
    lastUpdated: new Date().toISOString(),
  });

  trackAreaClick('vender_inmueble', 'solicitud_captacion_enviada', details || 'Nueva solicitud de tasación / venta');
}

// Track visitor in Public Portal (Compradores / Catálogo)
export function trackPublicVisitor(action: string = 'navegacion_catalogo_publico', label?: string) {
  const current = getAnalyticsSummary();
  const hasVisitedPublic = typeof window !== 'undefined' ? sessionStorage.getItem('bm_visited_public') : 'true';

  let newPublicVisitors = current.publicVisitors;
  let newPublicSessions = current.publicSessions;

  if (!hasVisitedPublic) {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('bm_visited_public', 'true');
    }
    newPublicVisitors += 1;
    newPublicSessions += 1;
  }

  saveSummary({
    ...current,
    publicVisitors: newPublicVisitors,
    publicSessions: newPublicSessions,
    publicClicks: (current.publicClicks || 0) + 1,
    lastUpdated: new Date().toISOString(),
  });
}

// Reset analytics metrics (resets all stats, publication views, and clicks to zero)
export function resetAnalyticsData() {
  memorySummary = {
    ...ZERO_BASELINE,
    clicksByArea: ZERO_BASELINE.clicksByArea.map(a => ({ ...a, clicksCount: 0, percentage: 0 })),
    timeByArea: ZERO_BASELINE.timeByArea.map(a => ({ ...a, totalSeconds: 0, averageSecondsPerSession: 0, percentage: 0 })),
    topProperties: [],
    recentEvents: [],
    lastUpdated: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(STORAGE_KEY_EVENTS);
      localStorage.setItem(STORAGE_KEY_SUMMARY, JSON.stringify(memorySummary));
      localStorage.setItem(STORAGE_KEY_RESET_V3, 'true');
    } catch (e) {
      console.warn('Error clearing analytics storage:', e);
    }
  }

  saveSummary(memorySummary);

  if (db) {
    try {
      const docRef = doc(db, 'analytics_metrics', getSettingsDocId());
      setDoc(docRef, cleanFirestoreData(memorySummary)).catch((err) => {
        console.warn('Error pushing zero reset to Firestore:', err);
      });
    } catch (err) {
      console.warn('Error writing zero reset:', err);
    }
  }
}

// Generate realistic mock activity for broker testing
export function simulateBrokerTestClicks() {
  const current = getAnalyticsSummary();
  const fallbackProps = [
    { propertyId: '1', propertyRef: 'BBR-302', propertyTitle: 'Casa Moderna Guachipelín', propertyCategory: 'Casas de lujo', priceUsd: 385000, imageUrl: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80' },
    { propertyId: '2', propertyRef: 'BBR-537', propertyTitle: 'Propiedad BBR-537', propertyCategory: 'Casas de lujo', priceUsd: 450000, imageUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80' },
    { propertyId: '3', propertyRef: 'GUS-001', propertyTitle: 'Propiedad GUS-001', propertyCategory: 'Apartamentos', priceUsd: 220000, imageUrl: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80' },
    { propertyId: '4', propertyRef: 'GUS-007', propertyTitle: 'Propiedad GUS-007', propertyCategory: 'Penthouse', priceUsd: 590000, imageUrl: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80' },
  ];
  const sampleProperties = (current.topProperties && current.topProperties.length > 0) ? current.topProperties : fallbackProps;
  const randomProp = sampleProperties[Math.floor(Math.random() * sampleProperties.length)];

  trackPropertyDetailOpen({
    id: randomProp?.propertyId || '1',
    ref: randomProp?.propertyRef || 'BBR-302',
    title: randomProp?.propertyTitle || 'Casa Moderna Guachipelín',
    category: (randomProp?.propertyCategory as any) || 'Casas de lujo',
    priceUsd: randomProp?.priceUsd || 385000,
    imageUrl: randomProp?.imageUrl || '',
  } as Property);

  trackAreaClick('calculadora', 'simulador_interaccion', 'Cliente calculó prima en USD');
  trackAreaClick('whatsapp_contacto', 'clic_whatsapp_prueba', 'Consulta rápida recibida');
  trackTimeOnSection('catalogo', 24);
  trackTimeOnSection('calculadora', 18);

  // También simular un evento de captación para ver el balance entre público y captaciones
  if (Math.random() > 0.4) {
    trackCaptationVisitor('simulacion_captacion_prueba', 'Propietario consultó tasación oficial');
  }
}

// Automatic Session & Visitor tracker initializer
export function initAnalyticsTracking() {
  if (typeof window === 'undefined') return;

  getVisitorId();
  const { isNewSession } = initSession();

  if (isNewSession) {
    const current = getAnalyticsSummary();
    const isCaptation = typeof window !== 'undefined' && sessionStorage.getItem('bm_visited_captations') === 'true';
    saveSummary({
      ...current,
      totalVisitors: current.totalVisitors + 1,
      totalSessions: current.totalSessions + 1,
      publicVisitors: isCaptation ? (current.publicVisitors || 0) : (current.publicVisitors || 0) + 1,
      publicSessions: isCaptation ? (current.publicSessions || 0) : (current.publicSessions || 0) + 1,
      captationsVisitors: isCaptation ? (current.captationsVisitors || 0) + 1 : (current.captationsVisitors || 0),
      captationsSessions: isCaptation ? (current.captationsSessions || 0) + 1 : (current.captationsSessions || 0),
    });
  }

  // Active time interval listener to track dwell time
  let activeSection: PageAreaId = 'hero_principal';
  let activeSeconds = 0;

  const interval = setInterval(() => {
    if (document.visibilityState === 'visible') {
      activeSeconds += 3;
      if (activeSeconds >= 9) {
        trackTimeOnSection(activeSection, 9);
        activeSeconds = 0;
      }
    }
  }, 3000);

  // Simple scroll spy to update active section for dwell time
  const handleScroll = () => {
    const scrollPos = window.scrollY + 200;
    const catalogoEl = document.getElementById('catalogo');
    const calcEl = document.getElementById('calculadora');
    const venderEl = document.getElementById('vender-propiedad');

    if (calcEl && scrollPos >= calcEl.offsetTop) {
      activeSection = 'calculadora';
    } else if (venderEl && scrollPos >= venderEl.offsetTop) {
      activeSection = 'vender_inmueble';
    } else if (catalogoEl && scrollPos >= catalogoEl.offsetTop) {
      activeSection = 'catalogo';
    } else {
      activeSection = 'hero_principal';
    }
  };

  window.addEventListener('scroll', handleScroll, { passive: true });

  // Iniciar telemetría avanzada en servidor (país/ciudad, todas las áreas, mapa de calor y scroll)
  const stopServerTelemetry = startPublicSiteTelemetry();

  return () => {
    clearInterval(interval);
    window.removeEventListener('scroll', handleScroll);
    stopServerTelemetry();
  };
}
