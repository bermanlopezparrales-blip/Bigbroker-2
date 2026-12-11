import React, { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Clock,
  Lock,
  MousePointerClick,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { getLocalAnalyticsSummary } from '../../services/saasAnalyticsTracker';

interface SaasAnalyticsDashboardProps {
  onBack: () => void;
}

const SECTION_LABELS: Record<string, string> = {
  hero: 'Hero / Portada',
  videos: 'Videos IA & Demos',
  embudo: 'Calculadora ROI & Embudo',
  planes: 'Planes y Precios',
  faq: 'Preguntas Frecuentes',
};

export const SaasAnalyticsDashboard: React.FC<SaasAnalyticsDashboardProps> = ({ onBack }) => {
  const [secretKey, setSecretKey] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dataSource, setDataSource] = useState<'supabase_cloud' | 'local_only'>('local_only');
  const [summary, setSummary] = useState<any>(null);

  const clarityConfigured = Boolean((import.meta as any).env?.VITE_CLARITY_ID);

  const loadStats = async (keyToUse: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const resp = await fetch(`/api/analytics/stats?key=${encodeURIComponent(keyToUse)}`);
      const json = await resp.json();
      if (!resp.ok || !json?.ok) {
        setErrorMsg(json?.error || 'Clave incorrecta.');
        setLoading(false);
        return;
      }
      setAuthenticated(true);
      if (json.supabaseConnected && json.summary) {
        setDataSource('supabase_cloud');
        setSummary(json.summary);
      } else {
        setDataSource('local_only');
        setSummary(getLocalAnalyticsSummary());
      }
    } catch {
      // Fallback local si no hay Pages Functions en localhost
      if (keyToUse === 'BIGBROKER2026') {
        setAuthenticated(true);
        setDataSource('local_only');
        setSummary(getLocalAnalyticsSummary());
      } else {
        setErrorMsg('Clave incorrecta o sin conexión con el servidor.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    loadStats(secretKey.trim());
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">Analítica BigBroker 2</h1>
              <p className="text-xs text-slate-400">Panel privado de visitas, tiempo y clics</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Clave de Administrador
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  placeholder="Ingresa SAAS_ADMIN_SECRET (o BIGBROKER2026)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-4 py-3 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {errorMsg && <p className="text-xs text-rose-400 font-semibold">{errorMsg}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-3 text-sm transition cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Verificando...' : 'Entrar al Panel de Estadísticas'}
            </button>

            <button
              type="button"
              onClick={onBack}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 hover:bg-slate-800 text-slate-300 font-semibold py-2.5 text-xs transition cursor-pointer"
            >
              ← Volver a la página principal
            </button>
          </form>
        </div>
      </div>
    );
  }

  const sectionData = (summary?.sections || []).map((s: any) => ({
    name: SECTION_LABELS[s.section] || s.section,
    avgSeconds: s.avgSeconds,
    views: s.views,
  }));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Volver a BigBroker 2
            </button>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              Panel de Estadísticas y Embudo · BigBroker 2
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Seguimiento semanal de visitantes, tiempo detenido por sección, clics y rendimiento UTM.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
                dataSource === 'supabase_cloud'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {dataSource === 'supabase_cloud' ? 'Supabase Cloud Activo' : 'Modo Local (Conecta Supabase en Cloudflare para datos globales)'}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
                clarityConfigured
                  ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {clarityConfigured ? 'Microsoft Clarity Activo' : 'Clarity listo (falta VITE_CLARITY_ID)'}
            </span>

            <button
              type="button"
              onClick={() => loadStats(secretKey)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Actualizar
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-400" /> Visitas esta semana
            </div>
            <div className="text-3xl font-black text-white mt-2">{summary?.currentWeekVisitors ?? 0}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Total 8 sem: {summary?.totalVisitors8w ?? 0}</div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-400" /> Tiempo promedio
            </div>
            <div className="text-3xl font-black text-white mt-2">{summary?.avgDurationSec ?? 0}s</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Por sesión en la landing</div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <ScrollText className="w-4 h-4 text-sky-400" /> Scroll promedio
            </div>
            <div className="text-3xl font-black text-white mt-2">{summary?.avgScrollPct ?? 0}%</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Profundidad de lectura</div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <MousePointerClick className="w-4 h-4 text-purple-400" /> Clics registrados
            </div>
            <div className="text-3xl font-black text-white mt-2">{summary?.totalClicks ?? 0}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Leads captados: {summary?.totalLeads ?? 0}</div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 col-span-2 lg:col-span-1">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-amber-400" /> Tráfico Móvil
            </div>
            <div className="text-3xl font-black text-white mt-2">{summary?.mobilePct ?? 0}%</div>
            <div className="text-[11px] text-slate-500 mt-0.5">vs. {100 - (summary?.mobilePct ?? 0)}% Escritorio</div>
          </div>
        </div>

        {/* Gráficos Principales */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
            <h2 className="text-base font-extrabold text-white mb-4">Visitas y Sesiones por Semana (Últimas 8 semanas)</h2>
            <div className="h-64">
              {summary?.weekly?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.weekly}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="weekStart" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 12 }}
                    />
                    <Bar dataKey="visitors" name="Visitantes únicos" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="clicks" name="Clics" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Aún no hay visitas registradas en el periodo. Navega la landing para ver datos en tiempo real.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
            <h2 className="text-base font-extrabold text-white mb-4">Dónde se detienen más (Segundos promedio por sección)</h2>
            <div className="h-64">
              {sectionData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sectionData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                    <YAxis dataKey="name" type="category" width={145} stroke="#cbd5e1" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 12 }}
                    />
                    <Bar dataKey="avgSeconds" name="Segundos promedio" fill="#38bdf8" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Los tiempos por sección se registran automáticamente al recorrer y salir de la página.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Ranking de Clics y Rendimiento por Campaña UTM */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
            <h2 className="text-base font-extrabold text-white mb-4">Ranking de Secciones y Botones con Más Clics</h2>
            <div className="space-y-2.5">
              {(summary?.topClicks || []).length ? (
                summary.topClicks.map((item: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-xs sm:text-sm"
                  >
                    <span className="text-slate-200 font-medium truncate pr-3">
                      {idx + 1}. {item.label}
                    </span>
                    <span className="rounded-lg bg-amber-500/20 text-amber-300 font-bold px-2.5 py-0.5 text-xs shrink-0">
                      {item.count} clics
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">Todavía no hay clics registrados.</p>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
            <h2 className="text-base font-extrabold text-white mb-4">Rendimiento por Campaña UTM (Facebook / Reels / Ads)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Fuente / Campaña</th>
                    <th className="py-2 px-2 text-right">Visitas</th>
                    <th className="py-2 px-2 text-right">Clics</th>
                    <th className="py-2 pl-2 text-right">Leads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {(summary?.campaigns || []).length ? (
                    summary.campaigns.map((c: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-3 font-medium text-slate-200">{c.campaign}</td>
                        <td className="py-2.5 px-2 text-right text-slate-300">{c.visits}</td>
                        <td className="py-2.5 px-2 text-right text-amber-400 font-semibold">{c.clicks}</td>
                        <td className="py-2.5 pl-2 text-right text-emerald-400 font-bold">{c.leads}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-500 text-xs">
                        Sin datos de campañas UTM todavía.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
