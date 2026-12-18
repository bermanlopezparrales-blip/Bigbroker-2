import React, { useState, useMemo } from 'react';
import {
  Globe,
  MapPin,
  Flame,
  Layers,
  Clock,
  MousePointerClick,
  Smartphone,
  Monitor,
  Tablet,
  RefreshCw,
  ArrowDownCircle,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  ComposedChart,
  Line,
  Legend,
} from 'recharts';

interface SiteGeoHeatmapPanelProps {
  insights: any | null;
  loading?: boolean;
  onRefresh?: () => void;
}

const CHART_COLORS = ['#D4AF37', '#10B981', '#38BDF8', '#F59E0B', '#A855F7', '#F43F5E', '#14B8A6', '#6366F1'];

const COUNTRY_FLAGS: Record<string, string> = {
  CR: '🇨🇷', US: '🇺🇸', CA: '🇨🇦', MX: '🇲🇽', PA: '🇵🇦', NI: '🇳🇮', GT: '🇬🇹',
  SV: '🇸🇻', HN: '🇭🇳', CO: '🇨🇴', PE: '🇵🇪', CL: '🇨🇱', AR: '🇦🇷', BR: '🇧🇷',
  EC: '🇪🇨', DO: '🇩🇴', PR: '🇵🇷', UY: '🇺🇾', ES: '🇪🇸', GB: '🇬🇧', DE: '🇩🇪',
  FR: '🇫🇷', IT: '🇮🇹', NL: '🇳🇱', CH: '🇨🇭', IL: '🇮🇱', AU: '🇦🇺',
};

const HEATMAP_SECTIONS = [
  { id: 'hero_principal', label: '1. Portada Principal (Hero)', bandStart: 0, bandEnd: 11 },
  { id: 'filtros', label: '2. Buscador Avanzado & Filtros', bandStart: 11, bandEnd: 19 },
  { id: 'catalogo', label: '3. Catálogo de Inmuebles', bandStart: 19, bandEnd: 46 },
  { id: 'vender_inmueble', label: '4. Quiero Vender (Propietarios)', bandStart: 46, bandEnd: 57 },
  { id: 'calculadora', label: '5. Simulador Hipotecario', bandStart: 57, bandEnd: 68 },
  { id: 'testimonios', label: '6. Reseñas & Casos de Éxito', bandStart: 68, bandEnd: 76 },
  { id: 'blog_guias', label: '7. Blog & Guías SEO', bandStart: 76, bandEnd: 84 },
  { id: 'equipo', label: '8. Equipo & Peritajes', bandStart: 84, bandEnd: 91 },
  { id: 'aliados', label: '9. Aliados Estratégicos', bandStart: 91, bandEnd: 96 },
  { id: 'footer', label: '10. Footer & Contacto', bandStart: 96, bandEnd: 100 },
];

function formatSecs(secs: number): string {
  const s = Math.max(0, Math.round(secs || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem.toString().padStart(2, '0')}s`;
}

export const SiteGeoHeatmapPanel: React.FC<SiteGeoHeatmapPanelProps> = ({
  insights,
  loading = false,
  onRefresh,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'geo' | 'areas' | 'heatmap'>('geo');
  const [selectedCountry, setSelectedCountry] = useState<string>('ALL');
  const [heatmapDevice, setHeatmapDevice] = useState<'all' | 'desktop' | 'mobile'>('all');

  const overview = insights?.overview || {};
  const geo = insights?.geo || { totalCountries: 0, byCountry: [], byCity: [] };
  const areas: any[] = Array.isArray(insights?.areas) ? insights.areas : [];
  const heatmap = insights?.heatmap || { totalPoints: 0, maxCellCount: 1, gridCells: [], points: [], scrollFunnel: {} };

  const filteredCities = useMemo(() => {
    if (selectedCountry === 'ALL') return geo.byCity || [];
    const found = (geo.byCountry || []).find((c: any) => c.countryCode === selectedCountry);
    return found ? (found.cities || []).map((ct: any) => ({ ...ct, countryCode: found.countryCode, countryName: found.countryName })) : [];
  }, [geo, selectedCountry]);

  const topAreaByTime = useMemo(() => {
    return [...areas].sort((a, b) => (b.totalSeconds || 0) - (a.totalSeconds || 0))[0] || null;
  }, [areas]);

  const topAreaByClicks = useMemo(() => {
    return [...areas].sort((a, b) => (b.clicksCount || 0) - (a.clicksCount || 0))[0] || null;
  }, [areas]);

  const filteredHeatPoints = useMemo(() => {
    const pts: any[] = Array.isArray(heatmap.points) ? heatmap.points : [];
    if (heatmapDevice === 'all') return pts;
    return pts.filter((p) => p.device === heatmapDevice);
  }, [heatmap.points, heatmapDevice]);

  const scrollFunnelData = useMemo(() => {
    const f = heatmap.scrollFunnel || {};
    const base = Math.max(1, f.totalSessions || 0);
    return [
      { stage: '25% Página', sesiones: f.reached25 || 0, pct: f.totalSessions ? Math.round(((f.reached25 || 0) / base) * 100) : 0 },
      { stage: '50% Página', sesiones: f.reached50 || 0, pct: f.totalSessions ? Math.round(((f.reached50 || 0) / base) * 100) : 0 },
      { stage: '75% Página', sesiones: f.reached75 || 0, pct: f.totalSessions ? Math.round(((f.reached75 || 0) / base) * 100) : 0 },
      { stage: '90%+ Final', sesiones: f.reached90 || 0, pct: f.totalSessions ? Math.round(((f.reached90 || 0) / base) * 100) : 0 },
    ];
  }, [heatmap.scrollFunnel]);

  const areaClicksMap = useMemo(() => {
    const map: Record<string, { clicks: number; seconds: number; pct: number }> = {};
    const maxClicks = Math.max(1, ...areas.map((a) => a.clicksCount || 0));
    areas.forEach((a) => {
      map[a.areaId] = {
        clicks: a.clicksCount || 0,
        seconds: a.totalSeconds || 0,
        pct: Math.round(((a.clicksCount || 0) / maxClicks) * 100),
      };
    });
    return map;
  }, [areas]);

  return (
    <div className="bg-[#0B101B] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xl">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
            <Flame className="w-3.5 h-3.5" />
            Inteligencia de Audiencia & Comportamiento en Vivo
          </div>
          <h3 className="text-lg font-bold text-white mt-0.5">
            Segmentación por País, Áreas Visitadas y Mapa de Calor
          </h3>
          <p className="text-xs text-slate-400">
            Datos reales capturados en servidor por instancia (geolocalización, permanencia por sección, clics y profundidad de scroll).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-[#131B2E] p-1 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setActiveSubTab('geo')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeSubTab === 'geo' ? 'bg-[#D4AF37] text-black' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Países & Ciudades
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('areas')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeSubTab === 'areas' ? 'bg-[#D4AF37] text-black' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Áreas & Tiempo
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('heatmap')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeSubTab === 'heatmap' ? 'bg-[#D4AF37] text-black' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Mapa de Calor
            </button>
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Globe className="w-3 h-3 text-sky-400" /> Países Activos
          </div>
          <div className="text-xl font-bold text-white mt-1">{geo.totalCountries || 0}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Users className="w-3 h-3 text-emerald-400" /> Visitantes Únicos
          </div>
          <div className="text-xl font-bold text-white mt-1">{overview.uniqueVisitors || 0}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-400" /> Tiempo Promedio
          </div>
          <div className="text-xl font-bold text-white mt-1">{formatSecs(overview.avgDwellSeconds || 0)}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <MousePointerClick className="w-3 h-3 text-[#D4AF37]" /> Clics Capturados
          </div>
          <div className="text-xl font-bold text-white mt-1">{overview.totalClicks || 0}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <ArrowDownCircle className="w-3 h-3 text-purple-400" /> Scroll Promedio
          </div>
          <div className="text-xl font-bold text-white mt-1">{overview.avgScrollDepth || 0}%</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Smartphone className="w-3 h-3 text-rose-400" /> Móvil / PC
          </div>
          <div className="text-sm font-bold text-white mt-1.5 flex items-center gap-2">
            <span>{overview.devices?.mobilePct || 0}% 📱</span>
            <span className="text-slate-500">/</span>
            <span>{overview.devices?.desktopPct || 0}% 💻</span>
          </div>
        </div>
      </div>

      {/* TAB 1: PAÍSES Y CIUDADES */}
      {activeSubTab === 'geo' && (
        <div className="space-y-5">
          {(geo.byCountry || []).length === 0 ? (
            <div className="text-center py-10 bg-[#111827]/60 rounded-2xl border border-dashed border-white/10">
              <Globe className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-300">Aún no hay visitas georreferenciadas registradas</p>
              <p className="text-xs text-slate-400 mt-1">
                En cuanto los usuarios naveguen en el portal público, verás aquí el desglose automático por país, región y ciudad.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* BarChart Top Países */}
                <div className="lg:col-span-2 bg-[#111827] border border-white/10 rounded-2xl p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Visitas y Clics por País (Top 10)
                  </h4>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={(geo.byCountry || []).slice(0, 10)} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="countryName" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                        <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="visits" name="Visitas" fill="#D4AF37" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="uniqueVisitors" name="Únicos" fill="#10B981" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="clicks" name="Clics" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* PieChart Distribución por País */}
                <div className="bg-[#111827] border border-white/10 rounded-2xl p-4 flex flex-col">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Cuota Geográfica (%)
                  </h4>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={(geo.byCountry || []).slice(0, 6)}
                          dataKey="visits"
                          nameKey="countryName"
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={75}
                          paddingAngle={3}
                        >
                          {(geo.byCountry || []).slice(0, 6).map((_: any, idx: number) => (
                            <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 mt-1">
                    {(geo.byCountry || []).slice(0, 5).map((c: any, idx: number) => (
                      <div key={c.countryCode} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-slate-200 truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                          <span>{COUNTRY_FLAGS[c.countryCode] || '🌐'}</span>
                          <span className="truncate">{c.countryName}</span>
                        </span>
                        <span className="font-bold text-white">{c.sharePct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Desglose por Ciudad y Región con filtro por País */}
              <div className="bg-[#111827] border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    Detalle por País, Región y Ciudad
                  </h4>
                  <select
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className="bg-[#0B101B] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white"
                  >
                    <option value="ALL">Todos los países ({(geo.byCountry || []).length})</option>
                    {(geo.byCountry || []).map((c: any) => (
                      <option key={c.countryCode} value={c.countryCode}>
                        {COUNTRY_FLAGS[c.countryCode] || '🌐'} {c.countryName} ({c.visits} visitas)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-400">
                        <th className="py-2 pr-3">País</th>
                        <th className="py-2 px-3">Ciudad / Región</th>
                        <th className="py-2 px-3 text-right">Visitas</th>
                        <th className="py-2 px-3 text-right">Únicos</th>
                        <th className="py-2 px-3 text-right">Clics</th>
                        <th className="py-2 pl-3 text-right">Tiempo Prom.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredCities.slice(0, 20).map((row: any, i: number) => (
                        <tr key={`${row.countryCode}-${row.city}-${i}`} className="hover:bg-white/5">
                          <td className="py-2.5 pr-3 font-semibold text-white whitespace-nowrap">
                            {COUNTRY_FLAGS[row.countryCode] || '🌐'} {row.countryName}
                          </td>
                          <td className="py-2.5 px-3 text-slate-300">
                            {row.city}
                            {row.region && row.region !== row.city && row.region !== 'General' && (
                              <span className="text-slate-500"> · {row.region}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#D4AF37]">{row.visits}</td>
                          <td className="py-2.5 px-3 text-right text-emerald-400">{row.uniqueVisitors}</td>
                          <td className="py-2.5 px-3 text-right text-sky-400">{row.clicks}</td>
                          <td className="py-2.5 pl-3 text-right text-amber-300">{formatSecs(row.avgDwellSeconds)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: SEGMENTACIÓN DETALLADA DE ÁREAS VISITADAS */}
      {activeSubTab === 'areas' && (
        <div className="space-y-5">
          {/* Insights rápidos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Área con Mayor Tiempo de Permanencia
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {topAreaByTime?.areaLabel || 'Sin datos aún'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-extrabold text-emerald-400">{formatSecs(topAreaByTime?.totalSeconds || 0)}</div>
                <div className="text-[10px] text-slate-400">{topAreaByTime?.timeSharePct || 0}% del tiempo total</div>
              </div>
            </div>

            <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  Área con Mayor Cantidad de Clics
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {topAreaByClicks?.areaLabel || 'Sin datos aún'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-extrabold text-amber-400">{topAreaByClicks?.clicksCount || 0} clics</div>
                <div className="text-[10px] text-slate-400">{topAreaByClicks?.clickSharePct || 0}% de los clics</div>
              </div>
            </div>
          </div>

          {/* Gráfico dual Tiempo vs Clics por Área */}
          <div className="bg-[#111827] border border-white/10 rounded-2xl p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              Comparativa por Área de la Página: Tiempo Total (seg) vs Clics
            </h4>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={areas} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="shortLabel" tick={{ fill: '#94A3B8', fontSize: 10 }} angle={-20} textAnchor="end" interval={0} height={50} />
                  <YAxis yAxisId="left" tick={{ fill: '#10B981', fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fill: '#D4AF37', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="left" dataKey="totalSeconds" name="Tiempo Total (seg)" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar yAxisId="right" dataKey="clicksCount" name="Clics" fill="#D4AF37" radius={[6, 6, 0, 0]} />
                  <Line yAxisId="left" type="monotone" dataKey="avgSeconds" name="Prom. por Sesión (seg)" stroke="#38BDF8" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabla detallada de áreas */}
          <div className="bg-[#111827] border border-white/10 rounded-2xl p-4 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 pr-3">Sección / Área de la Página</th>
                  <th className="py-2 px-3 text-right">Sesiones</th>
                  <th className="py-2 px-3 text-right">Clics</th>
                  <th className="py-2 px-3 text-right">% Clics</th>
                  <th className="py-2 px-3 text-right">Tiempo Total</th>
                  <th className="py-2 px-3 text-right">Tiempo Prom.</th>
                  <th className="py-2 pl-3 text-right">Índice Atención</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {areas.map((a) => (
                  <tr key={a.areaId} className="hover:bg-white/5">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-white">{a.areaLabel}</div>
                      <div className="text-[10px] text-slate-400">{a.description}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{a.visitsCount}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#D4AF37]">{a.clicksCount}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{a.clickSharePct}%</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-400">{formatSecs(a.totalSeconds)}</td>
                    <td className="py-2.5 px-3 text-right text-sky-400">{formatSecs(a.avgSeconds)}</td>
                    <td className="py-2.5 pl-3 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-white">
                        {a.engagementScore}/100
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MAPA DE CALOR INTERACTIVO & EMBUDO DE SCROLL */}
      {activeSubTab === 'heatmap' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Mapa de calor visual sobre wireframe de la página */}
          <div className="lg:col-span-3 bg-[#111827] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-rose-400" />
                  Mapa de Calor de Clics ({filteredHeatPoints.length} puntos)
                </h4>
                <p className="text-[11px] text-slate-400">
                  Zonas rojas/naranjas indican mayor concentración real de clics en la página pública.
                </p>
              </div>
              <div className="flex items-center gap-1 bg-[#0B101B] p-1 rounded-lg border border-white/10">
                {(['all', 'desktop', 'mobile'] as const).map((dev) => (
                  <button
                    key={dev}
                    type="button"
                    onClick={() => setHeatmapDevice(dev)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      heatmapDevice === dev ? 'bg-[#D4AF37] text-black' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {dev === 'desktop' && <Monitor className="w-3 h-3" />}
                    {dev === 'mobile' && <Smartphone className="w-3 h-3" />}
                    {dev === 'all' ? 'Todos' : dev === 'desktop' ? 'PC' : 'Móvil'}
                  </button>
                ))}
              </div>
            </div>

            {/* Canvas Wireframe + Thermal Overlay */}
            <div className="relative w-full h-[540px] rounded-xl overflow-hidden border border-white/15 bg-gradient-to-b from-[#090D16] via-[#0E1525] to-[#090D16]">
              {/* Bandas proporcionales de cada sección */}
              {HEATMAP_SECTIONS.map((sec) => {
                const stat = areaClicksMap[sec.id] || { clicks: 0, seconds: 0, pct: 0 };
                const heatAlpha = Math.min(0.32, (stat.pct / 100) * 0.32);
                return (
                  <div
                    key={sec.id}
                    style={{
                      top: `${sec.bandStart}%`,
                      height: `${sec.bandEnd - sec.bandStart}%`,
                      backgroundColor: heatAlpha > 0 ? `rgba(249, 115, 22, ${heatAlpha})` : 'transparent',
                    }}
                    className="absolute left-0 right-0 border-b border-dashed border-white/10 px-3 flex items-center justify-between pointer-events-none"
                  >
                    <span className="text-[10px] font-semibold text-slate-300/90 bg-black/45 px-2 py-0.5 rounded">
                      {sec.label}
                    </span>
                    <span className="text-[10px] font-bold text-amber-300 bg-black/50 px-2 py-0.5 rounded">
                      {stat.clicks} clics · {formatSecs(stat.seconds)}
                    </span>
                  </div>
                );
              })}

              {/* Manchas térmicas reales de clics */}
              {filteredHeatPoints.map((pt: any, idx: number) => (
                <div
                  key={idx}
                  title={`${pt.areaId}${pt.label ? ` · ${pt.label}` : ''} (${pt.device})`}
                  style={{
                    left: `${Math.min(97, Math.max(3, pt.xPct))}%`,
                    top: `${Math.min(97, Math.max(3, pt.pageYPct))}%`,
                    transform: 'translate(-50%, -50%)',
                    background:
                      'radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(249,115,22,0.55) 35%, rgba(234,179,8,0.28) 65%, rgba(56,189,248,0) 100%)',
                  }}
                  className="absolute w-12 h-12 rounded-full pointer-events-auto cursor-crosshair mix-blend-screen"
                />
              ))}

              {filteredHeatPoints.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="bg-black/75 border border-white/10 rounded-xl px-4 py-3 text-center max-w-xs">
                    <Flame className="w-6 h-6 text-amber-400 mx-auto mb-1" />
                    <div className="text-xs font-bold text-white">Mapa de Calor listo para capturar</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Cada clic en el portal público aparecerá aquí en tiempo real según su posición exacta.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Leyenda térmica */}
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>Menor actividad</span>
              <div className="flex-1 mx-3 h-2 rounded-full bg-gradient-to-r from-sky-500/40 via-emerald-400/70 via-amber-400 to-rose-500" />
              <span>Zona caliente (alta interacción)</span>
            </div>
          </div>

          {/* Embudo de Scroll + Dispositivos */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-[#111827] border border-white/10 rounded-2xl p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-1.5">
                <ArrowDownCircle className="w-4 h-4 text-purple-400" />
                Profundidad de Scroll del Portal
              </h4>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scrollFunnelData} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <YAxis type="category" dataKey="stage" width={82} tick={{ fill: '#E2E8F0', fontSize: 11 }} />
                    <Tooltip
                      formatter={(val: any) => [`${val}% de sesiones`, 'Alcance']}
                      contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                    />
                    <Bar dataKey="pct" name="% Alcance" fill="#A855F7" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                Te indica hasta qué parte de tu sitio bajan los visitantes antes de salir o hacer clic en WhatsApp.
              </p>
            </div>

            <div className="bg-[#111827] border border-white/10 rounded-2xl p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Distribución por Dispositivo
              </h4>
              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="flex items-center gap-1.5 text-slate-200"><Smartphone className="w-3.5 h-3.5 text-emerald-400" /> Teléfono Móvil</span>
                    <span className="font-bold text-white">{overview.devices?.mobile || 0} ({overview.devices?.mobilePct || 0}%)</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${overview.devices?.mobilePct || 0}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="flex items-center gap-1.5 text-slate-200"><Monitor className="w-3.5 h-3.5 text-sky-400" /> Computadora / PC</span>
                    <span className="font-bold text-white">{overview.devices?.desktop || 0} ({overview.devices?.desktopPct || 0}%)</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-sky-400 rounded-full" style={{ width: `${overview.devices?.desktopPct || 0}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="flex items-center gap-1.5 text-slate-200"><Tablet className="w-3.5 h-3.5 text-amber-400" /> Tablet</span>
                    <span className="font-bold text-white">{overview.devices?.tablet || 0} ({overview.devices?.tabletPct || 0}%)</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-400 rounded-full" style={{ width: `${overview.devices?.tabletPct || 0}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
