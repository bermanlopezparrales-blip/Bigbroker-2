import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Globe,
  Laptop,
  Lock,
  MessageCircle,
  MessageSquare,
  Play,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  BillingPlansResponse,
  BillingRegion,
  FALLBACK_PLANS,
  PaymentMode,
  SaasPlan,
  fetchBillingPlans,
} from '../../services/saasBillingService';
import { SaasCheckoutModal } from './SaasCheckoutModal';
import { VideoShowcaseSection } from './VideoShowcaseSection';
import { RoiAndFunnelSection } from './RoiAndFunnelSection';
import { startSaasPageTracking, trackSaasEvent } from '../../services/saasAnalyticsTracker';

interface SaasLandingPageProps {
  onOpenDemoCatalog: () => void;
  onOpenCrmLogin: () => void;
}

const FAQ_ITEMS = [
  {
    q: '¿Necesito descargarla de Google Play o App Store?',
    a: 'No. BigBroker 2 funciona como Web App + PWA de última generación: la instalas en 1 clic directamente en Windows, Mac, Android y iPhone con ícono propio y pantalla completa, sin comisiones de tiendas ni bloqueos.',
  },
  {
    q: '¿Cómo funciona el pago a plazos en Costa Rica?',
    a: 'Puedes pagar el plan anual 100% al contado por SINPE Móvil (con 20% de descuento y 0% recargo), o dividirlo en 3, 6 o 12 cuotas bancarias (Tasa Cero / MiniCuotas) vía Onvo Pay / Tilopay, o pagar mes a mes con suscripción SaaS.',
  },
  {
    q: '¿Funciona fuera de Costa Rica (Nicaragua, Panamá, México, EE. UU.)?',
    a: 'Sí. Cambias la región a Internacional y pagas en USD con tarjeta, Apple Pay o PayPal a través de Lemon Squeezy o Paddle. Todo el CRM, catálogo y monedas se adaptan a tu país.',
  },
  {
    q: '¿Mis clientes y propiedades quedan mezclados con otras agencias?',
    a: 'Nunca. Cada suscripción opera en un espacio aislado con su propia marca, catálogo, SEO independiente y directorio privado de clientes.',
  },
];

export const SaasLandingPage: React.FC<SaasLandingPageProps> = ({
  onOpenDemoCatalog,
  onOpenCrmLogin,
}) => {
  const [billingData, setBillingData] = useState<BillingPlansResponse>(FALLBACK_PLANS);
  const [region, setRegion] = useState<BillingRegion>('CR');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('full_100');
  const [selectedPlan, setSelectedPlan] = useState<SaasPlan | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    fetchBillingPlans().then(setBillingData);
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/pricing') {
      setTimeout(() => {
        document.getElementById('planes')?.scrollIntoView({ behavior: 'smooth' });
      }, 180);
    }
    return startSaasPageTracking(['hero', 'videos', 'embudo', 'planes', 'faq']);
  }, []);

  const scrollToSection = (id: string) => {
    trackSaasEvent('click', id, `Navegar a sección: ${id}`);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const getPriceDisplay = (plan: SaasPlan) => {
    if (region === 'CR') {
      if (paymentMode === 'full_100') {
        return {
          main: `$${plan.annualFullCashUsd}`,
          suffix: '/ año (SINPE / 100%)',
          sub: `≈ ₡${Math.round(plan.annualFullCashUsd * billingData.usdToCrcRate).toLocaleString('es-CR')} · Ahorra 20%`,
        };
      }
      if (paymentMode === 'installments_bank') {
        const perMonth = (plan.annualInstallmentsUsd / 6).toFixed(2);
        return {
          main: `$${perMonth}`,
          suffix: '/ mes x 6 cuotas',
          sub: `Total $${plan.annualInstallmentsUsd} USD · Tasa Cero 3, 6 o 12 meses`,
        };
      }
      return {
        main: `$${Math.ceil(plan.monthlyNetUsd * 1.045)}`,
        suffix: '/ mes',
        sub: 'Suscripción mensual automática con tarjeta',
      };
    }
    if (paymentMode === 'recurring_monthly') {
      return {
        main: `$${plan.monthlyIntlCardUsd}`,
        suffix: '/ mes USD',
        sub: 'Cobro global Lemon Squeezy / Paddle',
      };
    }
    return {
      main: `$${plan.annualIntlCardUsd}`,
      suffix: '/ año USD (20% OFF)',
      sub: 'Pago anual 100% · Nicaragua, LATAM, USA y Global',
    };
  };

  const salesPhone = (billingData.gateways.CR.sinpe.phone || '+50670255586').replace(/\D/g, '');
  const whatsappDirectUrl = `https://wa.me/${salesPhone}?text=${encodeURIComponent(
    'Hola! Quiero información y una demo rápida de BigBroker 2 (Oferta Fundadores).'
  )}`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Barra Superior de Oferta Fundadores (Meta 30 primeros clientes) */}
      <div className="bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 text-slate-950 text-xs sm:text-sm font-extrabold py-2 px-4 text-center">
        <span>
          Oferta Fundadores (Primeros 30 Corredores): 20% OFF en pago anual + Onboarding 1-a-1 Gratis ·{' '}
        </span>
        <button
          type="button"
          onClick={() => scrollToSection('embudo')}
          className="underline underline-offset-2 hover:opacity-80 cursor-pointer"
        >
          Reservar mi cupo ahora →
        </button>
      </div>

      {/* Header Comercial */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-500/20">
              B2
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-white">BigBroker 2</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                SaaS Inmobiliario
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-300">
            <button type="button" onClick={() => scrollToSection('videos')} className="hover:text-amber-400 transition cursor-pointer">
              Videos & Demos IA
            </button>
            <button type="button" onClick={() => scrollToSection('embudo')} className="hover:text-amber-400 transition cursor-pointer">
              Calculadora ROI
            </button>
            <button type="button" onClick={() => scrollToSection('planes')} className="hover:text-amber-400 transition cursor-pointer">
              Planes y Precios
            </button>
            <button type="button" onClick={() => scrollToSection('faq')} className="hover:text-amber-400 transition cursor-pointer">
              Preguntas
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenDemoCatalog}
              className="text-xs sm:text-sm font-semibold text-slate-300 hover:text-white px-3 py-2 rounded-xl hover:bg-slate-800/70 transition cursor-pointer"
            >
              Demo en Vivo
            </button>
            <button
              type="button"
              onClick={onOpenCrmLogin}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold bg-slate-800 hover:bg-slate-700 text-white px-3.5 py-2 rounded-xl border border-slate-700 transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" /> Acceso Clientes
            </button>
          </div>
        </div>
      </header>

      {/* Hero de Alta Conversión */}
      <section id="hero" className="relative overflow-hidden pt-14 pb-20 px-4 sm:px-6">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.16),_transparent_60%)] pointer-events-none" />
        <div className="max-w-5xl mx-auto text-center relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-semibold text-amber-300 mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            Web App + PWA para PC, Mac, Android e iOS · Costa Rica, Nicaragua y LATAM
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-[1.08]">
            El CRM Inmobiliario con IA diseñado para{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500">
              cerrar 3x más ventas
            </span>
          </h1>
          <p className="mt-6 text-base sm:text-lg text-slate-300 max-w-3xl mx-auto leading-relaxed">
            Catálogo público con SEO aislado, fichas técnicas profesionales, calculadora hipotecaria,
            Smart Matching, Copiloto IA y automatización WhatsApp. Instálalo directo en cualquier
            dispositivo sin comisiones de tiendas.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => scrollToSection('embudo')}
              className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-7 py-3.5 text-sm sm:text-base shadow-lg shadow-amber-500/25 transition cursor-pointer"
            >
              <Rocket className="w-4 h-4" /> Solicitar Demo + Oferta Fundadores
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('videos')}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white font-bold px-6 py-3.5 text-sm sm:text-base transition cursor-pointer"
            >
              <Play className="w-4 h-4 text-amber-400 fill-amber-400" /> Ver Videos de Uso e IA
            </button>
            <button
              type="button"
              onClick={onOpenDemoCatalog}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-950 hover:bg-slate-900 text-slate-300 hover:text-white font-semibold px-5 py-3.5 text-sm transition cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-amber-400" /> Probar Catálogo
            </button>
          </div>

          <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl mx-auto text-xs text-slate-300">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 flex items-center justify-center gap-2">
              <Laptop className="w-4 h-4 text-amber-400" /> Windows & Mac PWA
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 flex items-center justify-center gap-2">
              <Smartphone className="w-4 h-4 text-amber-400" /> Android & iOS PWA
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 flex items-center justify-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400" /> Pago 100% o a Plazos
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 flex items-center justify-center gap-2">
              <MessageSquare className="w-4 h-4 text-sky-400" /> CRM + IA + WhatsApp
            </div>
          </div>
        </div>
      </section>

      {/* Hub de Videos Promocionales IA y Demos de Uso */}
      <VideoShowcaseSection
        onOpenDemo={onOpenDemoCatalog}
        onScrollToFunnel={() => scrollToSection('embudo')}
      />

      {/* Calculadora ROI + Embudo de Captación con UTM Tracking */}
      <RoiAndFunnelSection onOpenDemo={onOpenDemoCatalog} />

      {/* Sección de Planes y Precios */}
      <section id="planes" className="py-20 px-4 sm:px-6 border-t border-slate-900 bg-slate-950">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-black text-white">
              Planes transparentes para tu ritmo de crecimiento
            </h2>
            <p className="mt-3 text-slate-400 text-sm sm:text-base">
              Elige tu región y paga al <strong>100% con 20% de descuento</strong>, en{' '}
              <strong>cuotas bancarias (Tasa Cero)</strong> o en{' '}
              <strong>suscripción mensual SaaS</strong>.
            </p>
          </div>

          <div className="mt-8 flex flex-col md:flex-row items-center justify-center gap-4">
            <div className="inline-flex p-1 rounded-2xl bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => setRegion('CR')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  region === 'CR' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-4 h-4" /> Costa Rica (SINPE / Onvo / Tilopay)
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegion('INTL');
                  if (paymentMode === 'installments_bank') setPaymentMode('recurring_monthly');
                }}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  region === 'INTL' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Globe className="w-4 h-4" /> Internacional (Nicaragua / LATAM / USA)
              </button>
            </div>

            <div className="inline-flex p-1 rounded-2xl bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => setPaymentMode('full_100')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                  paymentMode === 'full_100' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Pago 100% Anual (-20%)
              </button>
              {region === 'CR' && (
                <button
                  type="button"
                  onClick={() => setPaymentMode('installments_bank')}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    paymentMode === 'installments_bank' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Pago a Plazos (Cuotas)
                </button>
              )}
              <button
                type="button"
                onClick={() => setPaymentMode('recurring_monthly')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                  paymentMode === 'recurring_monthly' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Mensual SaaS
              </button>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {billingData.plans.map((plan) => {
              const price = getPriceDisplay(plan);
              const isHighlighted = plan.id === 'master' || plan.id === 'pro';
              return (
                <div
                  key={plan.id}
                  className={`relative rounded-3xl p-6 flex flex-col justify-between border transition ${
                    isHighlighted
                      ? 'border-amber-500/60 bg-gradient-to-b from-slate-900 to-slate-950 shadow-xl shadow-amber-500/10'
                      : 'border-slate-800 bg-slate-900/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-extrabold text-white">{plan.name}</h3>
                      {plan.badge && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <div className="mt-5">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-4xl font-black text-white">{price.main}</span>
                        <span className="text-xs font-semibold text-slate-400">{price.suffix}</span>
                      </div>
                      <p className="text-xs text-emerald-400 font-medium mt-1">{price.sub}</p>
                    </div>

                    <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-slate-300">
                      {plan.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      trackSaasEvent('plan_open', 'planes', `Plan: ${plan.name} (${region}/${paymentMode})`);
                      setSelectedPlan(plan);
                    }}
                    className={`mt-8 w-full rounded-2xl py-3 px-4 text-sm font-extrabold transition cursor-pointer flex items-center justify-center gap-2 ${
                      isHighlighted
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-white'
                    }`}
                  >
                    <Zap className="w-4 h-4" /> Elegir {plan.name}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-slate-300">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
              <span>
                <strong>Venta 100% directa y segura:</strong> SINPE Móvil, Onvo Pay y Tilopay en Costa Rica; Lemon Squeezy y Paddle para Nicaragua, Centroamérica, México y EE. UU.
              </span>
            </div>
            <span className="text-amber-400 font-bold shrink-0">Activación inmediata · PWA Multi-dispositivo</span>
          </div>
        </div>
      </section>

      {/* FAQ Anti-objeciones */}
      <section id="faq" className="py-16 px-4 sm:px-6 border-t border-slate-900 bg-slate-950/80">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-black text-white text-center">Preguntas frecuentes</h2>
          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm sm:text-base font-bold text-white cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 text-amber-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <div className="px-5 pb-4 text-xs sm:text-sm text-slate-300 leading-relaxed">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-900 py-10 px-4 text-center text-xs text-slate-400 space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-5 font-semibold text-slate-300">
          <a href="/pricing" className="hover:text-amber-400 transition">Pricing / Precios</a>
          <a href="/terms" className="hover:text-amber-400 transition">Terms of Service / Términos</a>
          <a href="/privacy" className="hover:text-amber-400 transition">Privacy Policy / Privacidad</a>
          <a href="/refunds" className="hover:text-amber-400 transition">Refund Policy / Reembolsos</a>
        </div>
        <div className="text-slate-500">
          © {new Date().getFullYear()} BigBroker 2 SaaS · Plataforma Independiente Multi-Agente para Bienes Raíces · bermanlopezparrales@gmail.com
        </div>
      </footer>

      {/* Botón Flotante de WhatsApp Comercial para Cierre Directo */}
      <a
        href={whatsappDirectUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackSaasEvent('click', 'whatsapp', 'Botón Flotante Demo WhatsApp')}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-4 py-3 text-xs sm:text-sm shadow-2xl shadow-emerald-500/30 transition"
        aria-label="Hablar por WhatsApp sobre BigBroker 2"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline">Demo por WhatsApp</span>
      </a>

      <SaasCheckoutModal
        isOpen={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        plan={selectedPlan}
        region={region}
        initialMode={paymentMode}
        billingData={billingData}
      />
    </div>
  );
};
