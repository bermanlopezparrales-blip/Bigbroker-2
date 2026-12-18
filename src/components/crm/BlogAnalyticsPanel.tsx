import React, { useMemo } from 'react';
import {
  BookOpen,
  Users,
  Eye,
  Clock,
  MousePointerClick,
  ArrowDownCircle,
  TrendingUp,
  RefreshCw,
  Award,
  MessageCircle,
  Building2,
  Share2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ComposedChart,
  Line,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

interface BlogAnalyticsPanelProps {
  blogData: {
    summary?: {
      totalArticlesPublished: number;
      totalViews: number;
      totalUniqueVisitors: number;
      totalClicks: number;
      avgReadingSeconds: number;
      avgScrollDepth: number;
      avgCompletionRate: number;
    };
    articles?: any[];
  } | null;
  loading?: boolean;
  onRefresh?: () => void;
}

const CLICK_COLORS = ['#10B981', '#D4AF37', '#38BDF8', '#A855F7', '#F59E0B', '#64748B'];

function formatDuration(secs: number): string {
  const s = Math.max(0, Math.round(secs || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem.toString().padStart(2, '0')}s`;
}

function getDecisionBadge(a: any): { label: string; color: string } {
  if (!a.views || a.views === 0) {
    return { label: 'Sin visitas aún · Compartir', color: 'bg-slate-700/60 text-slate-300 border-slate-600' };
  }
  if (a.efficiencyScore >= 70) {
    return { label: 'Alto Rendimiento · Escalar', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
  }
  if (a.avgScrollDepth >= 60 && a.ctrPct < 5) {
    return { label: 'Buena lectura · Reforzar CTA', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }
  if (a.avgScrollDepth < 40) {
    return { label: 'Bajo scroll · Mejorar intro', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
  }
  return { label: 'Rendimiento estable', color: 'bg-sky-500/20 text-sky-300 border-sky-500/40' };
}

export const BlogAnalyticsPanel: React.FC<BlogAnalyticsPanelProps> = ({
  blogData,
  loading = false,
  onRefresh,
}) => {
  const summary = blogData?.summary || {
    totalArticlesPublished: 0,
    totalViews: 0,
    totalUniqueVisitors: 0,
    totalClicks: 0,
    avgReadingSeconds: 0,
    avgScrollDepth: 0,
    avgCompletionRate: 0,
  };
  const articles: any[] = Array.isArray(blogData?.articles) ? blogData.articles : [];

  const chartArticles = useMemo(() => {
    return articles.slice(0, 10).map((a) => ({
      ...a,
      shortTitle: String(a.title || '').length > 22 ? `${String(a.title).slice(0, 22)}…` : a.title,
    }));
  }, [articles]);

  const clickTypeDistribution = useMemo(() => {
    const totals = {
      whatsapp: 0,
      property: 0,
      share: 0,
      cta: 0,
      related_post: 0,
      other: 0,
    };
    articles.forEach((a) => {
      const cb = a.clickBreakdown || {};
      totals.whatsapp += cb.whatsapp || 0;
      totals.property += cb.property || 0;
      totals.share += cb.share || 0;
      totals.cta += cb.cta || 0;
      totals.related_post += cb.related_post || 0;
      totals.other += cb.other || 0;
    });
    return [
      { name: 'WhatsApp Asesoría', value: totals.whatsapp },
      { name: 'Propiedades Relacionadas', value: totals.property },
      { name: 'Compartir Artículo', value: totals.share },
      { name: 'CTA / Enlaces', value: totals.cta },
      { name: 'Otros Artículos', value: totals.related_post },
      { name: 'Enlaces Internos', value: totals.other },
    ].filter((d) => d.value > 0);
  }, [articles]);

  const scrollFunnelBlog = useMemo(() => {
    const s25 = articles.reduce((acc, a) => acc + (a.scroll25Count || 0), 0);
    const s50 = articles.reduce((acc, a) => acc + (a.scroll50Count || 0), 0);
    const s75 = articles.reduce((acc, a) => acc + (a.scroll75Count || 0), 0);
    const s100 = articles.reduce((acc, a) => acc + (a.scroll100Count || 0), 0);
    return [
      { nivel: '25% Leído', lectores: s25 },
      { nivel: '50% Leído', lectores: s50 },
      { nivel: '75% Leído', lectores: s75 },
      { nivel: '100% Completo', lectores: s100 },
    ];
  }, [articles]);

  return (
    <div className="bg-[#0B101B] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
            <BookOpen className="w-3.5 h-3.5" />
            Analítica Editorial & Eficiencia de Artículos SEO
          </div>
          <h3 className="text-lg font-bold text-white mt-0.5">
            Rendimiento del Blog: Visitantes, Tiempo, Scroll y Clics por Artículo
          </h3>
          <p className="text-xs text-slate-400">
            Mide qué artículos retienen lectores, llegan al final de la lectura y generan clics reales hacia WhatsApp y propiedades.
          </p>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="self-start sm:self-auto px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar Datos
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <BookOpen className="w-3 h-3 text-[#D4AF37]" /> Publicados
          </div>
          <div className="text-xl font-bold text-white mt-1">{summary.totalArticlesPublished}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <Users className="w-3 h-3 text-emerald-400" /> Visitantes Únicos
          </div>
          <div className="text-xl font-bold text-white mt-1">{summary.totalUniqueVisitors}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <Eye className="w-3 h-3 text-sky-400" /> Vistas Totales
          </div>
          <div className="text-xl font-bold text-white mt-1">{summary.totalViews}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-400" /> Tiempo Prom.
          </div>
          <div className="text-xl font-bold text-white mt-1">{formatDuration(summary.avgReadingSeconds)}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <ArrowDownCircle className="w-3 h-3 text-purple-400" /> Scroll Prom.
          </div>
          <div className="text-xl font-bold text-white mt-1">{summary.avgScrollDepth}%</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <MousePointerClick className="w-3 h-3 text-rose-400" /> Clics Totales
          </div>
          <div className="text-xl font-bold text-white mt-1">{summary.totalClicks}</div>
        </div>
      </div>

      {articles.length === 0 ? (
        <div className="text-center py-10 bg-[#111827]/60 rounded-2xl border border-dashed border-white/10">
          <BookOpen className="w-8 h-8 text-slate-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-300">No hay artículos publicados todavía</p>
          <p className="text-xs text-slate-400 mt-1">
            Publica tu primer artículo SEO en el gestor de Blog para comenzar a medir visitantes, lectura, scroll y clics.
          </p>
        </div>
      ) : (
        <>
          {/* Gráficos principales */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Gráfico 1: Visitantes Únicos, Vistas y Clics por Artículo */}
            <div className="bg-[#111827] border border-white/10 rounded-2xl p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                Visitantes, Vistas y Clics por Artículo
              </h4>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartArticles} margin={{ top: 8, right: 12, left: 0, bottom: 26 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="shortTitle" tick={{ fill: '#94A3B8', fontSize: 10 }} angle={-18} textAnchor="end" interval={0} height={52} />
                    <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="uniqueVisitors" name="Visitantes Únicos" fill="#10B981" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="views" name="Vistas" fill="#38BDF8" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="totalClicks" name="Clics" fill="#D4AF37" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Gráfico 2: Tiempo de Lectura (seg) vs Uso del Scroll (%) */}
            <div className="bg-[#111827] border border-white/10 rounded-2xl p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Retención: Tiempo Promedio (seg) vs Scroll (%)
              </h4>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartArticles} margin={{ top: 8, right: 12, left: 0, bottom: 26 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="shortTitle" tick={{ fill: '#94A3B8', fontSize: 10 }} angle={-18} textAnchor="end" interval={0} height={52} />
                    <YAxis yAxisId="left" tick={{ fill: '#F59E0B', fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 100]} unit="%" tick={{ fill: '#A855F7', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="avgReadingSeconds" name="Tiempo Prom. (seg)" fill="#F59E0B" radius={[5, 5, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="avgScrollDepth" name="Scroll Prom. (%)" stroke="#A855F7" strokeWidth={2.5} dot={{ r: 4 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Fila 2: Embudo de Scroll del Blog + Desglose de Clics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#111827] border border-white/10 rounded-2xl p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-1.5">
                <ArrowDownCircle className="w-3.5 h-3.5 text-purple-400" />
                Embudo de Lectura / Uso del Scroll en Artículos
              </h4>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scrollFunnelBlog} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis type="number" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <YAxis type="category" dataKey="nivel" width={92} tick={{ fill: '#E2E8F0', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                    />
                    <Bar dataKey="lectores" name="Sesiones que alcanzaron" fill="#A855F7" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#111827] border border-white/10 rounded-2xl p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-1.5">
                <MousePointerClick className="w-3.5 h-3.5 text-[#D4AF37]" />
                Dónde Hacen Clic los Lectores del Blog
              </h4>
              {clickTypeDistribution.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-xs text-slate-400 text-center px-4">
                  Cuando los lectores hagan clic en WhatsApp, propiedades recomendadas o compartir, aquí verás su distribución exacta.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-3">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={clickTypeDistribution}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={38}
                          outerRadius={66}
                          paddingAngle={3}
                        >
                          {clickTypeDistribution.map((_, idx) => (
                            <Cell key={idx} fill={CLICK_COLORS[idx % CLICK_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {clickTypeDistribution.map((item, idx) => (
                      <div key={item.name} className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-slate-200 truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CLICK_COLORS[idx % CLICK_COLORS.length] }} />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="font-bold text-white">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tabla Ranking de Eficiencia por Artículo */}
          <div className="bg-[#111827] border border-white/10 rounded-2xl p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#D4AF37]" />
              Tabla de Eficiencia por Artículo Publicado (Para Toma de Decisiones)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-3">Artículo</th>
                    <th className="py-2 px-2 text-right">Visitantes</th>
                    <th className="py-2 px-2 text-right">Vistas</th>
                    <th className="py-2 px-2 text-right">Tiempo Prom.</th>
                    <th className="py-2 px-2 text-right">Scroll %</th>
                    <th className="py-2 px-2 text-right">Lectura ≥75%</th>
                    <th className="py-2 px-2 text-right">Clics (CTR)</th>
                    <th className="py-2 px-2 text-right">Eficiencia</th>
                    <th className="py-2 pl-2">Decisión Sugerida</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {articles.map((a) => {
                    const badge = getDecisionBadge(a);
                    return (
                      <tr key={a.postId || a.slug} className="hover:bg-white/5">
                        <td className="py-3 pr-3 max-w-[260px]">
                          <div className="font-semibold text-white line-clamp-1">{a.title}</div>
                          <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                            <span>{a.category}</span>
                            {a.clickBreakdown?.whatsapp > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-400">
                                <MessageCircle className="w-2.5 h-2.5" /> {a.clickBreakdown.whatsapp} WA
                              </span>
                            )}
                            {a.clickBreakdown?.property > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#D4AF37]">
                                <Building2 className="w-2.5 h-2.5" /> {a.clickBreakdown.property} Prop.
                              </span>
                            )}
                            {a.clickBreakdown?.share > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-sky-400">
                                <Share2 className="w-2.5 h-2.5" /> {a.clickBreakdown.share}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right font-bold text-emerald-400">{a.uniqueVisitors}</td>
                        <td className="py-3 px-2 text-right text-sky-400">{a.views}</td>
                        <td className="py-3 px-2 text-right text-amber-300">{formatDuration(a.avgReadingSeconds)}</td>
                        <td className="py-3 px-2 text-right text-purple-300 font-semibold">{a.avgScrollDepth}%</td>
                        <td className="py-3 px-2 text-right text-slate-300">{a.completionRate75}%</td>
                        <td className="py-3 px-2 text-right font-bold text-[#D4AF37]">
                          {a.totalClicks} <span className="text-[10px] font-normal text-slate-400">({a.ctrPct}%)</span>
                        </td>
                        <td className="py-3 px-2 text-right">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/10 text-white">
                            {a.efficiencyScore}/100
                          </span>
                        </td>
                        <td className="py-3 pl-2">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${badge.color}`}>
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
