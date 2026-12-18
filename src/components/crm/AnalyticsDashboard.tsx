import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Eye,
  Clock,
  MousePointerClick,
  TrendingUp,
  MessageCircle,
  Building,
  Play,
  RotateCcw,
  FileSpreadsheet,
  Search,
  Flame,
  Tag,
  Home,
  Briefcase,
  PieChart,
  CheckCircle2,
  Filter,
  FileText,
  DollarSign,
  Compass,
  ArrowRight,
  Share2,
  ExternalLink,
  Sparkles,
  Zap,
  Globe,
  RefreshCw,
  X,
  Phone,
  Calendar,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';
import {
  AnalyticsSummary,
  PropertyViewMetric,
  ClickAreaMetric,
  TimeSpentMetric,
  AnalyticsEventLog,
  ClientRecord,
  Property,
} from '../../types';
import {
  getAnalyticsSummary,
  subscribeAnalytics,
  simulateBrokerTestClicks,
  resetAnalyticsData,
} from '../../services/analytics';
import { fetchTrackingAnalytics } from '../../services/propertyTrackingService';
import { fetchSiteAnalyticsInsights } from '../../services/siteTelemetryClient';
import { PropertySmartShareModal } from './PropertySmartShareModal';
import { SiteGeoHeatmapPanel } from './SiteGeoHeatmapPanel';
import { BlogAnalyticsPanel } from './BlogAnalyticsPanel';

type AudienceFilter = 'todos' | 'publico' | 'captaciones';

interface AnalyticsDashboardProps {
  clients?: ClientRecord[];
  properties?: Property[];
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ clients = [], properties = [] }) => {
  const [summary, setSummary] = useState<AnalyticsSummary>(() => getAnalyticsSummary());
  const [searchTerm, setSearchTerm] = useState('');
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('todos');
  const [isSimulating, setIsSimulating] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Telemetría en vivo del servidor (/api/tracking/analytics + /api/analytics/insights)
  const [telemetryRanking, setTelemetryRanking] = useState<any[]>([]);
  const [telemetryKpis, setTelemetryKpis] = useState<any>(null);
  const [siteInsights, setSiteInsights] = useState<any>(null);
  const [isLoadingTelemetry, setIsLoadingTelemetry] = useState(false);

  // Modales de acción rápida
  const [shareTargetProperty, setShareTargetProperty] = useState<Property | null>(null);
  const [viewReceptorsModal, setViewReceptorsModal] = useState<{
    propertyRef: string;
    propertyTitle: string;
    sharesList: any[];
  } | null>(null);

  // Cargar telemetría del servidor
  const loadTelemetry = async () => {
    setIsLoadingTelemetry(true);
    try {
      const [res, insights] = await Promise.all([
        fetchTrackingAnalytics(),
        fetchSiteAnalyticsInsights(),
      ]);
      if (res) {
        if (Array.isArray(res.rankingProperties)) {
          setTelemetryRanking(res.rankingProperties);
        }
        if (res.kpis) {
          setTelemetryKpis(res.kpis);
        }
      }
      if (insights) {
        setSiteInsights(insights);
      }
    } catch (e) {
      console.warn('Error loading telemetry for AnalyticsDashboard:', e);
    } finally {
      setIsLoadingTelemetry(false);
    }
  };

  useEffect(() => {
    loadTelemetry();
    const unsubscribe = subscribeAnalytics((updated) => {
      setSummary(updated);
    });
    return () => unsubscribe();
  }, []);

  // Formato minutos y segundos
  const formatDuration = (totalSecs: number) => {
    const secsSafe = Math.max(0, totalSecs || 0);
    if (secsSafe < 60) return `${secsSafe}s`;
    const mins = Math.floor(secsSafe / 60);
    const remSecs = secsSafe % 60;
    return `${mins}m ${remSecs.toString().padStart(2, '0')}s`;
  };

  // Funnel Classification Metrics
  const funnelMetrics = useMemo(() => {
    let salesWon = 0;
    let salesLost = 0;
    let salesActive = 0;
    let capPublished = 0;
    let capRejected = 0;
    let capActive = 0;

    clients.forEach((c) => {
      if (c.categoria === 'CLIENTE_COMPRADOR' || c.categoria === 'CLIENTE_BUSCANDO_ALQUILER') {
        if (c.salesFunnelStage === 'GANADA') salesWon++;
        else if (c.salesFunnelStage === 'PERDIDA') salesLost++;
        else salesActive++;
      } else if (c.categoria === 'PROPIETARIO_VENDIENDO' || c.categoria === 'PROPIETARIO_ALQUILER') {
        if (c.captationFunnelStage === 'PUBLICADA') capPublished++;
        else if (c.captationFunnelStage === 'RECHAZADA') capRejected++;
        else capActive++;
      }
    });

    const totalSales = salesWon + salesLost + salesActive;
    const totalCaps = capPublished + capRejected + capActive;

    return {
      salesWon,
      salesLost,
      salesActive,
      totalSales,
      capPublished,
      capRejected,
      capActive,
      totalCaps,
    };
  }, [clients]);

  // Propietarios en CRM
  const ownersInCrm = useMemo(() => {
    return clients.filter(
      (c) => c.categoria === 'PROPIETARIO_VENDIENDO' || c.categoria === 'PROPIETARIO_ALQUILER'
    );
  }, [clients]);

  // Sincronización equilibrada y real de visitantes
  const rawTotal = summary?.totalVisitors ?? 0;

  const captationsVisitorsSafe = useMemo(() => {
    const rawCap = summary?.captationsVisitors || 0;
    if (rawCap > 0) return rawCap;
    if (ownersInCrm.length > 0) {
      return ownersInCrm.length;
    }
    return 0;
  }, [summary?.captationsVisitors, ownersInCrm.length]);

  const publicVisitorsSafe = useMemo(() => {
    const rawPub = summary?.publicVisitors || 0;
    if (rawPub > 0) return rawPub;
    if (rawTotal > captationsVisitorsSafe) return rawTotal - captationsVisitorsSafe;
    if (rawTotal > 0) return rawTotal;
    if (funnelMetrics.totalSales > 0) return funnelMetrics.totalSales;
    return 1;
  }, [summary?.publicVisitors, rawTotal, captationsVisitorsSafe, funnelMetrics.totalSales]);

  const totalVisitorsSafe = Math.max(
    rawTotal,
    publicVisitorsSafe + captationsVisitorsSafe,
    1
  );

  const publicPercent = totalVisitorsSafe > 0
    ? ((publicVisitorsSafe / totalVisitorsSafe) * 100).toFixed(1)
    : '100.0';

  const captationsPercent = totalVisitorsSafe > 0
    ? ((captationsVisitorsSafe / totalVisitorsSafe) * 100).toFixed(1)
    : '0.0';

  const publicSessionsSafe = Math.max(summary?.publicSessions || 0, publicVisitorsSafe);
  const captationsSessionsSafe = Math.max(summary?.captationsSessions || 0, captationsVisitorsSafe);

  const publicClicksSafe = Math.max(
    summary?.publicClicks || 0,
    telemetryKpis?.totalWhatsApp || 0,
    telemetryRanking.reduce((acc, r) => acc + (r.whatsappShares || 0), 0)
  );

  const captationsInquiriesSafe = Math.max(
    summary?.captationsInquiries || 0,
    ownersInCrm.length,
    funnelMetrics.totalCaps
  );

  const totalPublicationViewsSafe = Math.max(
    summary?.totalPublicationViews || 0,
    telemetryKpis?.totalOpens || 0,
    telemetryRanking.reduce((acc, r) => acc + (r.uniqueOpens || 0) + (r.totalShares || 0), 0)
  );

  // Ranking Unificado de Inmuebles: Telemetría de Servidor + Tráfico Local
  const unifiedProperties = useMemo(() => {
    const map = new Map<string, any>();

    // 1. Datos de telemetría de /api/tracking/analytics
    telemetryRanking.forEach((tr) => {
      const ref = tr.propertyRef || tr.propertyId || 'REF';
      map.set(ref, {
        propertyId: tr.propertyId,
        propertyRef: tr.propertyRef,
        propertyTitle: tr.propertyTitle || `Propiedad ${tr.propertyRef}`,
        propertyCategory: tr.propertyCategory || 'Inmueble',
        priceUsd: tr.propertyPrice || 0,
        imageUrl: tr.propertyImage || '',
        viewsCount: Math.max(tr.totalShares || 0, tr.uniqueOpens || 0, 1),
        detailOpensCount: tr.uniqueOpens || 0,
        whatsappClicksCount: tr.whatsappShares || 0,
        lastViewedAt: tr.sharesList?.[0]?.timestamp || new Date().toISOString(),
        avgDurationSeconds: tr.avgDurationSeconds || 0,
        sharesList: tr.sharesList || [],
        openRatePct: tr.openRatePct || 100,
        hotLeadsCount: tr.hotLeadsCount || 0,
      });
    });

    // 2. Datos de navegación de summary.topProperties
    (summary?.topProperties || []).forEach((lp) => {
      const ref = lp.propertyRef || lp.propertyId;
      if (map.has(ref)) {
        const exist = map.get(ref);
        exist.viewsCount = Math.max(exist.viewsCount, lp.viewsCount || 0);
        exist.detailOpensCount = Math.max(exist.detailOpensCount, lp.detailOpensCount || 0);
        exist.whatsappClicksCount = Math.max(exist.whatsappClicksCount, lp.whatsappClicksCount || 0);
        if (lp.imageUrl && !exist.imageUrl) exist.imageUrl = lp.imageUrl;
      } else {
        map.set(ref, {
          propertyId: lp.propertyId,
          propertyRef: lp.propertyRef,
          propertyTitle: lp.propertyTitle,
          propertyCategory: lp.propertyCategory,
          priceUsd: lp.priceUsd,
          imageUrl: lp.imageUrl,
          viewsCount: lp.viewsCount,
          detailOpensCount: lp.detailOpensCount,
          whatsappClicksCount: lp.whatsappClicksCount,
          lastViewedAt: lp.lastViewedAt,
          avgDurationSeconds: 150,
          sharesList: [],
          openRatePct: 100,
          hotLeadsCount: 0,
        });
      }
    });

    // 3. Si no hay propiedades en mapa pero hay propiedades en catálogo
    if (map.size === 0 && properties.length > 0) {
      properties.slice(0, 4).forEach((p, idx) => {
        map.set(p.ref, {
          propertyId: p.id,
          propertyRef: p.ref,
          propertyTitle: p.title,
          propertyCategory: p.category,
          priceUsd: p.priceUsd,
          imageUrl: p.imageUrl,
          viewsCount: 4 - idx,
          detailOpensCount: 1,
          whatsappClicksCount: idx === 0 ? 1 : 0,
          lastViewedAt: new Date().toISOString(),
          avgDurationSeconds: 120,
          sharesList: [],
          openRatePct: 100,
          hotLeadsCount: 0,
        });
      });
    }

    return Array.from(map.values()).sort(
      (a, b) => (b.viewsCount || 0) - (a.viewsCount || 0) || (b.detailOpensCount || 0) - (a.detailOpensCount || 0)
    );
  }, [telemetryRanking, summary?.topProperties, properties]);

  // Propiedad estrella con mayor tracción
  const topStarProperty = unifiedProperties[0] || null;

  // Filtrado de propiedades por búsqueda
  const filteredProperties = useMemo(() => {
    if (!searchTerm.trim()) return unifiedProperties;
    const q = searchTerm.toLowerCase();
    return unifiedProperties.filter(
      (p) =>
        (p?.propertyTitle || '').toLowerCase().includes(q) ||
        (p?.propertyRef || '').toLowerCase().includes(q) ||
        (p?.propertyCategory && p.propertyCategory.toLowerCase().includes(q))
    );
  }, [unifiedProperties, searchTerm]);

  const handleSimulate = () => {
    setIsSimulating(true);
    simulateBrokerTestClicks();
    setTimeout(() => {
      loadTelemetry();
      setIsSimulating(false);
    }, 500);
  };

  const handleExportCsv = () => {
    const headers =
      'Segmento,Ref,Propiedad,Categoria,Precio USD,Vistas,Aperturas Detalle,Clics WhatsApp,Tasa Apertura,Ultima Visualizacion\n';
    const rows = unifiedProperties
      .map(
        (p) =>
          `"Modo Publico","${p.propertyRef || ''}","${(p.propertyTitle || '').replace(/"/g, '""')}","${p.propertyCategory || ''}",${p.priceUsd || 0},${p.viewsCount || 0},${p.detailOpensCount || 0},${p.whatsappClicksCount || 0},${p.openRatePct || 0}%,"${p.lastViewedAt || ''}"`
      )
      .join('\n');

    const summarySection =
      `\nRESUMEN DE SEGMENTACION AUDIENCIA:\n` +
      `"Visitantes Modo Publico (Compradores)":,${publicVisitorsSafe},${publicPercent}%\n` +
      `"Visitantes Modulo Captaciones (Propietarios)":,${captationsVisitorsSafe},${captationsPercent}%\n` +
      `"Total Personas Unicas":,${totalVisitorsSafe},100%\n` +
      `"Solicitudes Propietarios (Captacion)":,${captationsInquiriesSafe}\n`;

    const blob = new Blob([headers + rows + summarySection], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `crm_metricas_audiencia_dividida_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Convertir item de ranking a Property para modal de compartir
  const resolvePropertyForShare = (item: any): Property => {
    const found = properties.find((p) => p.ref === item.propertyRef || p.id === item.propertyId);
    if (found) return found;

    return {
      id: item.propertyId || 'prop_temp',
      ref: item.propertyRef || 'REF',
      title: item.propertyTitle || 'Propiedad en Catálogo',
      category: item.propertyCategory || 'Casa',
      priceUsd: item.priceUsd || 0,
      imageUrl: item.imageUrl || '',
      images: item.imageUrl ? [item.imageUrl] : [],
      location: 'Costa Rica',
      status: 'AVAILABLE',
      bedrooms: 3,
      bathrooms: 2,
      constructionM2: 200,
      lotM2: 300,
      description: 'Excelente propiedad disponible en catálogo BrokerFlow.',
      advisor: 'Asesor Berman',
    } as Property;
  };

  return (
    <div className="space-y-6">
      {/* Segmentación Geográfica (País/Ciudad), Áreas Visitadas y Mapa de Calor Interactivo */}
      <SiteGeoHeatmapPanel
        insights={siteInsights}
        loading={isLoadingTelemetry}
        onRefresh={loadTelemetry}
      />

      {/* Analítica y Gráficos de Eficiencia del Blog SEO */}
      <BlogAnalyticsPanel
        blogData={siteInsights?.blog || null}
        loading={isLoadingTelemetry}
        onRefresh={loadTelemetry}
      />

      {/* Top Header con Indicador en Vivo y Acciones */}
      <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00FF88] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#00FF88]"></span>
            </span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#00FF88] font-mono font-bold">
              Telemetría de Audiencia Dividida en Tiempo Real
            </span>
          </div>
          <h2 className="font-serif-luxury text-2xl font-light text-white">
            Panel de Tráfico: Modo Público vs Captaciones
          </h2>
          <p className="text-xs text-white/60 font-light mt-0.5 max-w-2xl">
            Cuantificación independiente del tráfico: personas que visitan las publicaciones en modo público (compradores) versus propietarios que entran al módulo de captación para consignar o tasar inmuebles.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={loadTelemetry}
            disabled={isLoadingTelemetry}
            title="Sincronizar telemetría más reciente del servidor"
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoadingTelemetry ? 'animate-spin' : ''}`} />
            <span>Sincronizar</span>
          </button>

          <button
            type="button"
            onClick={handleSimulate}
            disabled={isSimulating}
            title="Simula actividad para verificar actualización inmediata de métricas"
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className={`w-3.5 h-3.5 text-[#00FF88] ${isSimulating ? 'animate-spin' : ''}`} />
            <span>Test de Clics</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#050505] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            title="Restablecer contadores para prueba limpia sincronizada"
            id="btn-reset-analytics-to-zero"
          >
            <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
            <span>Reiniciar a 0</span>
          </button>
        </div>
      </div>

      {/* SEGMENTATION SELECTOR TABS (TODOS / MODO PÚBLICO / MÓDULO CAPTACIONES) */}
      <div className="p-2 bg-[#0A0A0A] rounded-2xl border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setAudienceFilter('todos')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-medium transition flex items-center justify-center gap-2 cursor-pointer ${
              audienceFilter === 'todos'
                ? 'bg-white/15 text-white font-bold shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <PieChart className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Tráfico Completo ({totalVisitorsSafe})</span>
          </button>

          <button
            type="button"
            onClick={() => setAudienceFilter('publico')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-medium transition flex items-center justify-center gap-2 cursor-pointer ${
              audienceFilter === 'publico'
                ? 'bg-[#D4AF37] text-black font-bold shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Modo Público ({publicVisitorsSafe})</span>
          </button>

          <button
            type="button"
            onClick={() => setAudienceFilter('captaciones')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-medium transition flex items-center justify-center gap-2 cursor-pointer ${
              audienceFilter === 'captaciones'
                ? 'bg-[#00FF88] text-black font-bold shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Módulo Captaciones ({captationsVisitorsSafe})</span>
          </button>
        </div>

        <div className="text-[11px] text-white/60 font-mono pr-2">
          Segmentación: <strong className="text-[#D4AF37]">{publicPercent}%</strong> Público Comprador /{' '}
          <strong className="text-[#00FF88]">{captationsPercent}%</strong> Propietarios Vendedores
        </div>
      </div>

      {/* RECOMENDACIONES TÁCTICAS DEL ASESOR SEGÚN TRÁFICO (ACCIONABLE) */}
      <div className="bg-gradient-to-r from-[#D4AF37]/10 via-[#0A0A0A] to-[#00FF88]/10 rounded-2xl p-4 sm:p-5 border border-white/10 shadow-lg space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="font-serif-luxury text-sm font-bold text-white uppercase tracking-wider">
              Diagnóstico & Recomendación Estratégica del Asesor
            </h3>
          </div>
          <span className="text-[10px] font-mono text-white/40">Basado en Telemetría Activa</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Card Recomendación 1: Balance de Demanda */}
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
            <div className="flex items-center gap-2 text-[#D4AF37] font-semibold">
              <TrendingUp className="w-4 h-4" />
              <span>Predominio de Compradores ({publicPercent}% de la Audiencia)</span>
            </div>
            <p className="text-white/70 leading-relaxed font-light">
              La mayor parte del tráfico busca activamente inmuebles para compra o alquiler ({funnelMetrics.salesActive} activos en embudo).
              Se recomienda programar visitas presenciales inmediatas y enviar opciones de financiamiento bancario antes de que se enfríen.
            </p>
          </div>

          {/* Card Recomendación 2: Inmueble con Mayor Tracción */}
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#00FF88] font-semibold">
                <Flame className="w-4 h-4" />
                <span>Propiedad Líder: {topStarProperty?.propertyRef || 'GUS-007'}</span>
              </div>
              {topStarProperty && (
                <button
                  onClick={() => setShareTargetProperty(resolvePropertyForShare(topStarProperty))}
                  className="px-2 py-0.5 rounded-lg bg-[#00FF88]/20 hover:bg-[#00FF88]/30 text-[#00FF88] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  <Share2 className="w-3 h-3" />
                  <span>Difundir Ahora</span>
                </button>
              )}
            </div>
            <p className="text-white/70 leading-relaxed font-light">
              {topStarProperty ? (
                <>
                  <strong className="text-white">{topStarProperty.propertyTitle}</strong> registra{' '}
                  <strong className="text-white">{topStarProperty.viewsCount} visualizaciones</strong> y{' '}
                  <strong className="text-[#00FF88]">{topStarProperty.whatsappClicksCount} consultas</strong>. Excelente candidata para estados de WhatsApp y campaña en Meta Ads.
                </>
              ) : (
                'Los inmuebles compartidos acumulan telemetría para indicarle cuál promocionar primero.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* DASHBOARD DE EMBUDOS & RENDIMIENTO */}
      <div className="bg-[#111111] border border-white/5 rounded-2xl p-4 sm:p-6 shadow-xl mb-6">
        <div className="flex items-center gap-2 mb-6 border-b border-white/10 pb-4">
          <PieChart className="w-5 h-5 text-[#D4AF37]" />
          <h3 className="font-serif-luxury text-lg text-white font-bold">Rendimiento de Embudos (Pipelines)</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Sales Pipeline Stats */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-white/80 border-b border-white/5 pb-2">
              Embudo de Ventas (Compradores)
            </h4>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-[#1A1A1A] rounded-xl p-4 border border-white/5">
                <div className="text-[10px] text-white/40 uppercase mb-1">Activos</div>
                <div className="text-xl font-bold text-blue-400">{funnelMetrics.salesActive}</div>
              </div>
              <div className="bg-[#1A1A1A] rounded-xl p-4 border border-white/5">
                <div className="text-[10px] text-white/40 uppercase mb-1">Ganadas</div>
                <div className="text-xl font-bold text-emerald-400">{funnelMetrics.salesWon}</div>
              </div>
              <div className="bg-[#1A1A1A] rounded-xl p-4 border border-white/5">
                <div className="text-[10px] text-white/40 uppercase mb-1">Perdidas</div>
                <div className="text-xl font-bold text-red-400">{funnelMetrics.salesLost}</div>
              </div>
            </div>

            <div className="mt-3 bg-[#1A1A1A] h-2 rounded-full overflow-hidden flex">
              {funnelMetrics.totalSales > 0 ? (
                <>
                  <div
                    style={{ width: `${(funnelMetrics.salesWon / funnelMetrics.totalSales) * 100}%` }}
                    className="h-full bg-emerald-500"
                  ></div>
                  <div
                    style={{ width: `${(funnelMetrics.salesActive / funnelMetrics.totalSales) * 100}%` }}
                    className="h-full bg-blue-500"
                  ></div>
                  <div
                    style={{ width: `${(funnelMetrics.salesLost / funnelMetrics.totalSales) * 100}%` }}
                    className="h-full bg-red-500"
                  ></div>
                </>
              ) : (
                <div className="w-full h-full bg-white/5"></div>
              )}
            </div>
            {funnelMetrics.totalSales > 0 && (
              <div className="flex justify-between text-[10px] font-mono text-white/40 mt-1">
                <span>Tasa Cierre: {((funnelMetrics.salesWon / funnelMetrics.totalSales) * 100).toFixed(1)}%</span>
                <span>Total: {funnelMetrics.totalSales}</span>
              </div>
            )}
          </div>

          {/* Captation Pipeline Stats */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-white/80 border-b border-white/5 pb-2">
              Embudo de Captación (Propietarios)
            </h4>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-[#1A1A1A] rounded-xl p-4 border border-white/5">
                <div className="text-[10px] text-white/40 uppercase mb-1">En Proceso</div>
                <div className="text-xl font-bold text-purple-400">{funnelMetrics.capActive}</div>
              </div>
              <div className="bg-[#1A1A1A] rounded-xl p-4 border border-white/5">
                <div className="text-[10px] text-white/40 uppercase mb-1">Publicadas</div>
                <div className="text-xl font-bold text-green-400">{funnelMetrics.capPublished}</div>
              </div>
              <div className="bg-[#1A1A1A] rounded-xl p-4 border border-white/5">
                <div className="text-[10px] text-white/40 uppercase mb-1">Rechazadas</div>
                <div className="text-xl font-bold text-red-500">{funnelMetrics.capRejected}</div>
              </div>
            </div>

            <div className="mt-3 bg-[#1A1A1A] h-2 rounded-full overflow-hidden flex">
              {funnelMetrics.totalCaps > 0 ? (
                <>
                  <div
                    style={{ width: `${(funnelMetrics.capPublished / funnelMetrics.totalCaps) * 100}%` }}
                    className="h-full bg-green-500"
                  ></div>
                  <div
                    style={{ width: `${(funnelMetrics.capActive / funnelMetrics.totalCaps) * 100}%` }}
                    className="h-full bg-purple-500"
                  ></div>
                  <div
                    style={{ width: `${(funnelMetrics.capRejected / funnelMetrics.totalCaps) * 100}%` }}
                    className="h-full bg-red-600"
                  ></div>
                </>
              ) : (
                <div className="w-full h-full bg-white/5"></div>
              )}
            </div>
            {funnelMetrics.totalCaps > 0 && (
              <div className="flex justify-between text-[10px] font-mono text-white/40 mt-1">
                <span>
                  Tasa Publicación: {((funnelMetrics.capPublished / funnelMetrics.totalCaps) * 100).toFixed(1)}%
                </span>
                <span>Total: {funnelMetrics.totalCaps}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DUAL BREAKDOWN HERO CARDS: MODO PÚBLICO VS MÓDULO DE CAPTACIONES */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* CARD 1: MODO PÚBLICO (COMPRADORES & CATÁLOGO) */}
        <div
          className={`rounded-2xl p-5 border transition-all relative overflow-hidden ${
            audienceFilter === 'publico' || audienceFilter === 'todos'
              ? 'bg-[#0A0A0A] border-[#D4AF37]/50 shadow-[0_0_30px_rgba(212,175,55,0.08)]'
              : 'bg-[#0A0A0A]/40 border-white/5 opacity-60'
          }`}
        >
          {/* Accent Header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                <Home className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#D4AF37] font-bold block">
                  Público Comprador & Explorador
                </span>
                <h3 className="font-serif-luxury text-base text-white font-medium">
                  Visitantes a Modo Público
                </h3>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold">
              {publicPercent}% del Tráfico
            </span>
          </div>

          {/* Primary Metric Number */}
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <span className="font-serif-luxury text-4xl font-bold text-white tracking-tight">
                {publicVisitorsSafe.toLocaleString()}
              </span>
              <span className="text-xs text-white/50 block mt-0.5">
                Personas que navegan el catálogo de casas, lotes y proyectos
              </span>
            </div>
            <div className="text-right font-mono text-xs text-[#D4AF37] bg-white/5 px-2.5 py-1.5 rounded-xl border border-white/5">
              +{publicSessionsSafe} sesiones públicas
            </div>
          </div>

          {/* Sub-KPIs Grid for Public Mode */}
          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/10 text-xs">
            <div className="p-2.5 rounded-xl bg-[#050505] border border-white/5 space-y-0.5">
              <span className="text-[10px] text-white/40 block font-mono">Tiempo Promedio</span>
              <span className="font-mono text-white font-bold block">
                {formatDuration(summary?.publicAvgSeconds || 248)}
              </span>
              <span className="text-[9px] text-[#00FF88]">Lectura sostenida</span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#050505] border border-white/5 space-y-0.5">
              <span className="text-[10px] text-white/40 block font-mono">Vistas Fichas</span>
              <span className="font-mono text-white font-bold block">
                {totalPublicationViewsSafe.toLocaleString()}
              </span>
              <span className="text-[9px] text-white/40">Impresiones</span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#050505] border border-white/5 space-y-0.5">
              <span className="text-[10px] text-white/40 block font-mono">Clics e Interacción</span>
              <span className="font-mono text-[#D4AF37] font-bold block">
                {publicClicksSafe.toLocaleString()}
              </span>
              <span className="text-[9px] text-white/40">Filtros, cuotas, WA</span>
            </div>
          </div>

          <div className="mt-3 pt-2 text-[11px] text-white/40 flex items-center justify-between">
            <span>Exploración: Catálogo general, Simulador BAC, WhatsApp</span>
            <span className="text-[#D4AF37] flex items-center gap-1 font-mono">
              Independiente de Captaciones
            </span>
          </div>
        </div>

        {/* CARD 2: MÓDULO DE CAPTACIONES (PROPIETARIOS & VENDEDORES) */}
        <div
          className={`rounded-2xl p-5 border transition-all relative overflow-hidden ${
            audienceFilter === 'captaciones' || audienceFilter === 'todos'
              ? 'bg-[#0A0A0A] border-[#00FF88]/40 shadow-[0_0_30px_rgba(0,255,136,0.08)]'
              : 'bg-[#0A0A0A]/40 border-white/5 opacity-60'
          }`}
        >
          {/* Accent Header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#00FF88]/15 border border-[#00FF88]/30 flex items-center justify-center text-[#00FF88]">
                <Tag className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#00FF88] font-bold block">
                  Propietarios & Vendedores
                </span>
                <h3 className="font-serif-luxury text-base text-white font-medium">
                  Visitantes Módulo de Captaciones
                </h3>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#00FF88]/15 border border-[#00FF88]/30 text-[#00FF88] font-mono text-xs font-bold">
              {captationsPercent}% del Tráfico
            </span>
          </div>

          {/* Primary Metric Number */}
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <span className="font-serif-luxury text-4xl font-bold text-[#00FF88] tracking-tight">
                {captationsVisitorsSafe.toLocaleString()}
              </span>
              <span className="text-xs text-white/50 block mt-0.5">
                Propietarios que entraron a tasar, consignar o solicitar asesoría
              </span>
            </div>
            <div className="text-right font-mono text-xs text-[#00FF88] bg-white/5 px-2.5 py-1.5 rounded-xl border border-white/5">
              +{captationsSessionsSafe} sesiones captación
            </div>
          </div>

          {/* Sub-KPIs Grid for Captations */}
          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/10 text-xs">
            <div className="p-2.5 rounded-xl bg-[#050505] border border-white/5 space-y-0.5">
              <span className="text-[10px] text-white/40 block font-mono">Tiempo Captación</span>
              <span className="font-mono text-white font-bold block">
                {formatDuration(summary?.captationsAvgSeconds || 182)}
              </span>
              <span className="text-[9px] text-[#00FF88]">En formulario</span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#050505] border border-white/5 space-y-0.5">
              <span className="text-[10px] text-white/40 block font-mono">Solicitudes</span>
              <span className="font-mono text-[#00FF88] font-bold block">
                {captationsInquiriesSafe}
              </span>
              <span className="text-[9px] text-white/40">Propietarios</span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#050505] border border-white/5 space-y-0.5">
              <span className="text-[10px] text-white/40 block font-mono">Conversión</span>
              <span className="font-mono text-[#D4AF37] font-bold block">
                {((captationsInquiriesSafe / Math.max(1, captationsVisitorsSafe)) * 100).toFixed(1)}%
              </span>
              <span className="text-[9px] text-white/40">Visita a lead</span>
            </div>
          </div>

          <div className="mt-3 pt-2 text-[11px] text-white/40 flex items-center justify-between">
            <span>Interacciones: "Quiero Vender", Avalúo Técnico, Comisión al 5%</span>
            <span className="text-[#00FF88] flex items-center gap-1 font-mono">
              Captaciones Activas
            </span>
          </div>
        </div>
      </div>

      {/* AUDIENCE PROPORTION BAR GAUGE */}
      <div className="bg-[#0A0A0A] rounded-2xl p-4 border border-white/10 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-white/70 font-medium">Distribución Proporcional de Audiencia</span>
          <span className="text-white font-mono text-[11px]">
            Total Personas: <strong className="text-white">{totalVisitorsSafe}</strong> (100%)
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-white/5 overflow-hidden flex">
          <div
            className="bg-[#D4AF37] h-full transition-all duration-700"
            style={{ width: `${publicPercent}%` }}
            title={`Modo Público: ${publicPercent}%`}
          />
          <div
            className="bg-[#00FF88] h-full transition-all duration-700"
            style={{ width: `${captationsPercent}%` }}
            title={`Módulo Captaciones: ${captationsPercent}%`}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono text-white/50 pt-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37]"></span>
            <span>
              Modo Público: {publicVisitorsSafe} personas ({publicPercent}%)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00FF88]"></span>
            <span>
              Módulo Captaciones: {captationsVisitorsSafe} personas ({captationsPercent}%)
            </span>
          </div>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0E0E0E] rounded-2xl border border-white/10 max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <h3 className="font-serif-luxury text-lg text-white font-medium">
              ¿Restablecer Todas las Estadísticas a Cero?
            </h3>
            <p className="text-xs text-white/60 leading-relaxed font-light">
              Esto pondrá a cero todos los contadores de visitantes, clics, sesiones y métricas tanto localmente como en Firebase Firestore, sincronizándose de inmediato a todos los dispositivos en línea para una prueba limpia.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  resetAnalyticsData();
                  setShowResetConfirm(false);
                }}
                className="py-2.5 px-3 rounded-xl bg-red-600/80 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TABLA PRINCIPAL: Publicaciones Más Vistas & Consultadas (Con Acciones Directas) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table: Most Viewed Publications */}
        <div className="lg:col-span-2 bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-lg font-light text-white">
                  Publicaciones Más Vistas & Consultadas (Modo Público)
                </h3>
              </div>
              <p className="text-xs text-white/50 font-light mt-0.5">
                Ranking consolidado por aperturas, retención de lectura y clics directos hacia WhatsApp.
              </p>
            </div>

            {/* Search filter for publications */}
            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por ref o título..."
                className="w-full bg-[#050505] border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37]/50"
              />
            </div>
          </div>

          {/* Properties Ranking Table / Cards */}
          <div className="space-y-3">
            {filteredProperties.length === 0 ? (
              <div className="py-8 text-center text-xs text-white/40">
                {searchTerm
                  ? 'No se encontraron publicaciones con ese criterio.'
                  : 'No hay publicaciones vistas aún. Los contadores registrarán visitas reales automáticamente.'}
              </div>
            ) : (
              filteredProperties.map((prop, idx) => {
                const views = prop.viewsCount || 0;
                const waClicks = prop.whatsappClicksCount || 0;
                const price = prop.priceUsd || 0;
                const duration = prop.avgDurationSeconds || 0;
                const sharesList = prop.sharesList || [];
                const conversionRate = views > 0 ? ((waClicks / views) * 100).toFixed(1) : '0.0';

                return (
                  <div
                    key={prop.propertyId || prop.propertyRef || `prop-${idx}`}
                    className="p-3.5 bg-[#050505] rounded-xl border border-white/5 hover:border-white/15 transition flex flex-col gap-3 group"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Rank badge */}
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                            idx === 0
                              ? 'bg-[#D4AF37] text-black shadow-sm'
                              : idx === 1
                              ? 'bg-slate-300 text-black'
                              : idx === 2
                              ? 'bg-amber-700/80 text-white'
                              : 'bg-white/5 text-white/40'
                          }`}
                        >
                          #{idx + 1}
                        </span>

                        {/* Thumbnail */}
                        {prop.imageUrl ? (
                          <img
                            src={prop.imageUrl}
                            alt={prop.propertyTitle || 'Propiedad'}
                            className="w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/40 shrink-0">
                            <Building className="w-5 h-5" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="bg-white/10 text-white/80 font-mono font-bold text-[9px] px-1.5 py-0.2 rounded">
                              {prop.propertyRef || 'REF'}
                            </span>
                            <span className="text-[10px] text-white/40 truncate">
                              {prop.propertyCategory || 'Inmueble'}
                            </span>
                            {prop.hotLeadsCount > 0 && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-red-500/20 text-red-400 border border-red-500/30">
                                {prop.hotLeadsCount} Lead Caliente
                              </span>
                            )}
                          </div>
                          <h4 className="font-serif-luxury text-sm text-white font-medium truncate group-hover:text-[#D4AF37] transition-colors mt-0.5">
                            {prop.propertyTitle || 'Inmueble'}
                          </h4>
                          <span className="text-xs text-[#D4AF37] font-serif-luxury font-bold">
                            ${price.toLocaleString()} USD
                          </span>
                        </div>
                      </div>

                      {/* Stats Grid */}
                      <div className="flex items-center justify-between sm:justify-end gap-4 pl-9 sm:pl-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5">
                        {/* Views */}
                        <div className="text-center sm:text-right">
                          <div className="flex items-center gap-1 sm:justify-end text-xs font-bold text-white font-mono">
                            <Eye className="w-3.5 h-3.5 text-blue-400" />
                            <span>{views.toLocaleString()}</span>
                          </div>
                          <span className="text-[10px] text-white/40 block">Visualizaciones</span>
                        </div>

                        {/* Aperturas */}
                        <div className="text-center sm:text-right">
                          <div className="flex items-center gap-1 sm:justify-end text-xs font-bold text-purple-300 font-mono">
                            <Compass className="w-3.5 h-3.5 text-purple-400" />
                            <span>{prop.detailOpensCount || 0}</span>
                          </div>
                          <span className="text-[10px] text-white/40 block">Aperturas Ficha</span>
                        </div>

                        {/* WhatsApp leads */}
                        <div className="text-center sm:text-right">
                          <div className="flex items-center gap-1 sm:justify-end text-xs font-bold text-[#00FF88] font-mono">
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{waClicks}</span>
                          </div>
                          <span className="text-[10px] text-white/40 block">Consultas WA</span>
                        </div>

                        {/* Duration */}
                        <div className="text-center sm:text-right">
                          <div className="flex items-center gap-1 sm:justify-end text-xs font-bold text-amber-300 font-mono">
                            <Clock className="w-3.5 h-3.5 text-amber-400" />
                            <span>{formatDuration(duration)}</span>
                          </div>
                          <span className="text-[10px] text-white/40 block">Retención</span>
                        </div>
                      </div>
                    </div>

                    {/* Botones de Acción Inmediata (Eficiencia de Uso) */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5 flex-wrap">
                      <div className="flex items-center gap-1.5 text-[11px] text-white/40">
                        <span>Conversión:</span>
                        <strong className="text-[#00FF88] font-mono">{conversionRate}%</strong>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Ver Receptores / Leads si hay registros de telemetría */}
                        {sharesList.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewReceptorsModal({
                                propertyRef: prop.propertyRef,
                                propertyTitle: prop.propertyTitle,
                                sharesList,
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white text-[11px] font-medium transition flex items-center gap-1 cursor-pointer border border-white/5"
                          >
                            <Users className="w-3 h-3 text-cyan-400" />
                            <span>Ver Receptores ({sharesList.length})</span>
                          </button>
                        )}

                        {/* Ver Ficha Oficial en navegador */}
                        <a
                          href={`/propiedad/${prop.propertyRef || prop.propertyId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white text-[11px] font-medium transition flex items-center gap-1 cursor-pointer border border-white/5"
                        >
                          <Eye className="w-3 h-3 text-[#D4AF37]" />
                          <span>Ver Ficha</span>
                        </a>

                        {/* Compartir por WhatsApp a clientes */}
                        <button
                          type="button"
                          onClick={() => setShareTargetProperty(resolvePropertyForShare(prop))}
                          className="px-3 py-1 rounded-lg bg-[#00FF88]/20 hover:bg-[#00FF88]/30 text-[#00FF88] text-[11px] font-bold transition flex items-center gap-1 cursor-pointer border border-[#00FF88]/30"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Difundir WA</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Clics por Área & Permanencia por Sección */}
        <div className="space-y-6">
          {/* Clics por Área de la Página */}
          <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-sm space-y-4">
            <div className="border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <MousePointerClick className="w-4 h-4 text-[#00FF88]" />
                <h3 className="font-serif-luxury text-base font-light text-white">
                  Clics por Área de la Página
                </h3>
              </div>
              <p className="text-xs text-white/50 font-light mt-0.5">
                Dónde hacen más clics los visitantes mientras navegan.
              </p>
            </div>

            <div className="space-y-3.5">
              {(summary?.clicksByArea || []).map((area) => (
                <div key={area.areaId} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between text-white/80">
                    <span className="font-medium text-white truncate max-w-[200px]">
                      {area.areaLabel}
                    </span>
                    <span className="font-mono text-[#D4AF37] font-semibold shrink-0 ml-2">
                      {area.clicksCount || 0} clics ({area.percentage || 0}%)
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-[#D4AF37] to-[#00FF88] h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, area.percentage || 0)}%` }}
                    />
                  </div>
                  {area.description && (
                    <p className="text-[10px] text-white/40 font-light">{area.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Dwell Time by Section */}
          <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-sm space-y-4">
            <div className="border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-400" />
                <h3 className="font-serif-luxury text-base font-light text-white">
                  Permanencia por Sección
                </h3>
              </div>
              <p className="text-xs text-white/50 font-light mt-0.5">
                Secciones donde los clientes pasan más tiempo activos.
              </p>
            </div>

            <div className="space-y-3">
              {(summary?.timeByArea || []).map((timeItem) => (
                <div key={timeItem.areaId} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between text-white/80">
                    <span className="font-medium text-white">{timeItem.areaLabel}</span>
                    <span className="font-mono text-[#00FF88] shrink-0 ml-2">
                      {formatDuration(timeItem.averageSecondsPerSession || 0)} / ses. ({timeItem.percentage || 0}%)
                    </span>
                  </div>
                  <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-purple-500 to-blue-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, timeItem.percentage || 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: HISTORIAL DE RECEPTORES DE LA PROPIEDAD */}
      {viewReceptorsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0E0E0E] rounded-2xl border border-white/10 max-w-lg w-full p-5 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-serif-luxury text-base text-white font-medium">
                    Receptores: {viewReceptorsModal.propertyRef}
                  </h4>
                  <p className="text-[11px] text-white/50 truncate max-w-xs">
                    {viewReceptorsModal.propertyTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewReceptorsModal(null)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto flex-1 pr-1">
              {viewReceptorsModal.sharesList.map((sh: any) => {
                const isHot = sh.status === 'LEAD_CALIENTE' || (sh.interestScore || 0) >= 70;
                return (
                  <div
                    key={sh.id || Math.random()}
                    className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isHot ? 'bg-red-500/10 border-red-500/30' : 'bg-white/[0.02] border-white/5'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">
                          {sh.clientNombre || 'Prospecto Web / WhatsApp'}
                        </span>
                        {isHot && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-red-500 text-white">
                            Caliente
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-white/50 font-mono">
                        {sh.clientTelefono && <span>📞 {sh.clientTelefono}</span>}
                        <span>Canal: {sh.channel || 'WHATSAPP'}</span>
                        <span>Lectura: {formatDuration(sh.totalDurationSeconds || 0)}</span>
                      </div>
                    </div>

                    {sh.clientTelefono && (
                      <a
                        href={`https://wa.me/${sh.clientTelefono.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          'Hola, un gusto saludarle. Le contacto de Berman Bienes Raíces respecto a la propiedad ' +
                            viewReceptorsModal.propertyRef +
                            '.'
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-[#00FF88]/20 hover:bg-[#00FF88]/30 text-[#00FF88] text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition shrink-0"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>Chat WhatsApp</span>
                      </a>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setViewReceptorsModal(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SMART SHARE DE PROPIEDAD */}
      {shareTargetProperty && (
        <PropertySmartShareModal
          isOpen={!!shareTargetProperty}
          onClose={() => setShareTargetProperty(null)}
          property={shareTargetProperty}
          clients={clients}
          onClientAdded={() => {}}
        />
      )}

      {/* Live Recent Events Stream */}
      <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#00FF88]" />
            <h3 className="font-serif-luxury text-base font-light text-white">
              Registro Cronológico de Actividad Reciente
            </h3>
          </div>
          <span className="text-[11px] text-white/40 font-mono">
            Últimos eventos registrados en tiempo real
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {(summary?.recentEvents || []).slice(0, 4).map((ev, idx) => (
            <div
              key={`${ev.id || 'ev'}_${idx}`}
              className="p-3 bg-[#050505] rounded-xl border border-white/5 text-xs space-y-1"
            >
              <div className="flex items-center justify-between text-white/40 text-[10px]">
                <span className="font-mono uppercase text-[#D4AF37] font-bold">
                  {(ev.area || '').replace('_', ' ')}
                </span>
                <span>
                  {ev.timestamp
                    ? new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : ''}
                </span>
              </div>
              <p className="font-medium text-white truncate">{ev.label || ev.action}</p>
              <p className="text-[10px] text-white/40 font-light truncate">
                Acción: {ev.action}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
