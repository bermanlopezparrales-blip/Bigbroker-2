import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Gift,
  MessageCircle,
  Send,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';

interface RoiAndFunnelSectionProps {
  onOpenDemo: () => void;
}

export const RoiAndFunnelSection: React.FC<RoiAndFunnelSectionProps> = ({ onOpenDemo }) => {
  // Calculadora ROI interactiva
  const [dealsPerYear, setDealsPerYear] = useState(6);
  const [avgCommissionUsd, setAvgCommissionUsd] = useState(4500);

  const roiStats = useMemo(() => {
    const extraDeals = Math.max(1, Math.round(dealsPerYear * 0.35));
    const recoveredRevenue = extraDeals * avgCommissionUsd;
    const annualCost = 565; // Plan Master anual contado
    const roiMultiple = Math.round(recoveredRevenue / annualCost);
    return { extraDeals, recoveredRevenue, annualCost, roiMultiple };
  }, [dealsPerYear, avgCommissionUsd]);

  // Embudo de captación + UTM tracking
  const [fullName, setFullName] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('CR');
  const [teamSize, setTeamSize] = useState('1');
  const [mainGoal, setMainGoal] = useState('mas_cierres_whatsapp');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ whatsappCloseUrl?: string; message?: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
    try {
      const resp = await fetch('/api/marketing/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          agencyName,
          email,
          whatsapp,
          country,
          teamSize,
          mainGoal,
          utmSource: params.get('utm_source') || 'direct',
          utmMedium: params.get('utm_medium') || 'organic',
          utmCampaign: params.get('utm_campaign') || 'founders_30',
          sourceSection: 'landing_funnel',
        }),
      });
      const data = await resp.json();
      if (!data?.ok) {
        setErrorMsg(data?.error || 'Revisa tus datos e intenta nuevamente.');
      } else {
        setResult(data);
      }
    } catch {
      const fallbackMsg = encodeURIComponent(
        `Hola! Soy ${fullName}${agencyName ? ` de ${agencyName}` : ''} (${country}). Quiero aplicar a la oferta de fundadores de BigBroker 2.`
      );
      setResult({
        whatsappCloseUrl: `https://wa.me/50670255586?text=${fallbackMsg}`,
        message: '¡Registro listo! Haz clic abajo para activar tu demo y oferta de fundadores por WhatsApp.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="embudo" className="py-20 px-4 sm:px-6 border-t border-slate-900 bg-gradient-to-b from-slate-950 via-slate-900/40 to-slate-950">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Columna Izquierda: Calculadora ROI + Oferta Fundadores */}
        <div className="lg:col-span-6 rounded-3xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-300">
              <Calculator className="w-3.5 h-3.5" /> Calculadora de Retorno (ROI)
            </span>
            <h2 className="mt-4 text-2xl sm:text-3xl font-black text-white">
              Con 1 sola venta extra pagas BigBroker 2 por más de 5 años
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Ajusta tus números reales y calcula cuánto dinero estás dejando sobre la mesa por seguimiento manual en WhatsApp y falta de CRM.
            </p>

            <div className="mt-6 space-y-5">
              <div>
                <div className="flex justify-between text-xs sm:text-sm font-semibold">
                  <span className="text-slate-300">Ventas que cierras al año</span>
                  <span className="text-amber-400 font-bold">{dealsPerYear} propiedades / año</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={40}
                  value={dealsPerYear}
                  onChange={(e) => setDealsPerYear(Number(e.target.value))}
                  className="w-full mt-2 accent-amber-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs sm:text-sm font-semibold">
                  <span className="text-slate-300">Comisión promedio por venta</span>
                  <span className="text-amber-400 font-bold">${avgCommissionUsd.toLocaleString('en-US')} USD</span>
                </div>
                <input
                  type="range"
                  min={1500}
                  max={25000}
                  step={500}
                  value={avgCommissionUsd}
                  onChange={(e) => setAvgCommissionUsd(Number(e.target.value))}
                  className="w-full mt-2 accent-amber-500 cursor-pointer"
                />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div className="text-xs text-emerald-300 font-semibold flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" /> Ingreso extra estimado
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white mt-1">
                  +${roiStats.recoveredRevenue.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Solo recuperando +{roiStats.extraDeals} {roiStats.extraDeals === 1 ? 'venta' : 'ventas'}/año
                </div>
              </div>

              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                <div className="text-xs text-amber-300 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Retorno sobre inversión
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white mt-1">
                  {roiStats.roiMultiple}x ROI
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  vs. Plan Master Anual (${roiStats.annualCost}/año)
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 to-orange-500/10 p-4 flex items-start gap-3">
            <Gift className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-slate-200">
              <strong className="text-amber-300">Cupo Fundadores (Primeros 30 Clientes):</strong>{' '}
              20% OFF en pago anual + migración inicial de tus primeras 15 propiedades + sesión de onboarding 1-a-1 sin costo.
            </div>
          </div>
        </div>

        {/* Columna Derecha: Formulario de Embudo de Captación */}
        <div className="lg:col-span-6 rounded-3xl border border-amber-500/40 bg-slate-900 p-6 sm:p-8 shadow-2xl shadow-amber-500/5">
          {!result ? (
            <form onSubmit={handleLeadSubmit} className="space-y-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Users className="w-3.5 h-3.5" /> Solicita Demo Guiada + Oferta Fundadores
                </span>
                <h3 className="mt-1 text-2xl font-black text-white">
                  Activa tu prueba y bloquea el precio de lanzamiento
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-400">
                  Te mostramos el sistema funcionando en 10 minutos con tu propia marca y te damos acceso inmediato a la demo.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Tu nombre completo *"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <input
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  placeholder="Nombre de tu inmobiliaria (opcional)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="WhatsApp (ej. +506 8888-8888) *"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Correo electrónico"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="CR">Costa Rica (SINPE / Cuotas)</option>
                  <option value="NI">Nicaragua (USD Internacional)</option>
                  <option value="PA">Panamá</option>
                  <option value="MX">México</option>
                  <option value="CO">Colombia</option>
                  <option value="US">Estados Unidos / Otros</option>
                </select>

                <select
                  value={teamSize}
                  onChange={(e) => setTeamSize(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="1">Soy corredor independiente (1 asesor)</option>
                  <option value="2-3">Agencia pequeña (2 a 3 asesores)</option>
                  <option value="4-6">Agencia mediana (4 a 6 asesores)</option>
                  <option value="7-10">Agencia grande (7 a 10+ asesores)</option>
                </select>
              </div>

              <select
                value={mainGoal}
                onChange={(e) => setMainGoal(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white focus:border-amber-500 focus:outline-none"
              >
                <option value="mas_cierres_whatsapp">Quiero cerrar más ventas con fichas pro y WhatsApp</option>
                <option value="bot_24_7">Quiero el Bot WhatsApp 24/7 con Inteligencia Artificial</option>
                <option value="organizar_equipo">Quiero organizar un equipo de varios asesores y leads</option>
                <option value="web_propia_seo">Quiero mi propia página web inmobiliaria con SEO</option>
              </select>

              {errorMsg && <p className="text-xs text-rose-400 font-semibold">{errorMsg}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-3.5 px-6 text-sm sm:text-base shadow-lg shadow-amber-500/20 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Registrando tu cupo...' : 'Desbloquear Demo + Oferta Fundadores'}
              </button>

              <p className="text-[11px] text-center text-slate-500">
                Sin compromiso ni tarjeta requerida · Respuesta directa por WhatsApp en menos de 15 minutos.
              </p>
            </form>
          ) : (
            <div className="h-full flex flex-col justify-center space-y-5 text-center py-6">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-white">¡Cupo registrado con éxito!</h3>
                <p className="mt-2 text-sm text-slate-300">{result.message}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                {result.whatsappCloseUrl && (
                  <a
                    href={result.whatsappCloseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-6 py-3.5 text-sm transition"
                  >
                    <MessageCircle className="w-4 h-4" /> Abrir WhatsApp y Agendar Demo
                  </a>
                )}
                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-white font-bold px-6 py-3.5 text-sm transition cursor-pointer"
                >
                  Entrar a la Demo ahora
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
