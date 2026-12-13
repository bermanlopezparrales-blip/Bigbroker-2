import React from 'react';
import { ArrowLeft, ShieldCheck, FileText, RefreshCcw } from 'lucide-react';

export type LegalPageType = 'terms' | 'privacy' | 'refunds';

interface SaasLegalPagesProps {
  page: LegalPageType;
  onNavigate: (path: string) => void;
}

export const SaasLegalPages: React.FC<SaasLegalPagesProps> = ({ page, onNavigate }) => {
  const effectiveDate = 'December 13, 2026';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/90 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2 text-sm font-bold text-amber-400 hover:text-amber-300"
          >
            <ArrowLeft className="w-4 h-4" /> Volver a BigBroker 2
          </a>
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-400">
            <a href="/pricing" onClick={(e) => { e.preventDefault(); onNavigate('/pricing'); }} className="hover:text-white">Pricing</a>
            <a href="/terms" onClick={(e) => { e.preventDefault(); onNavigate('/terms'); }} className={page === 'terms' ? 'text-amber-400' : 'hover:text-white'}>Terms</a>
            <a href="/privacy" onClick={(e) => { e.preventDefault(); onNavigate('/privacy'); }} className={page === 'privacy' ? 'text-amber-400' : 'hover:text-white'}>Privacy</a>
            <a href="/refunds" onClick={(e) => { e.preventDefault(); onNavigate('/refunds'); }} className={page === 'refunds' ? 'text-amber-400' : 'hover:text-white'}>Refunds</a>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        {page === 'terms' && (
          <article className="space-y-6">
            <div className="flex items-center gap-3">
              <FileText className="w-7 h-7 text-amber-400" />
              <div>
                <h1 className="text-3xl font-black text-white">Terms of Service / Términos de Servicio</h1>
                <p className="text-xs text-slate-400 mt-1">Effective Date / Fecha de vigencia: {effectiveDate} · BigBroker 2 SaaS</p>
              </div>
            </div>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="text-lg font-bold text-white">1. Service Description (Descripción del Servicio)</h2>
              <p>
                BigBroker 2 (<strong>https://bigbroker-2.pages.dev</strong>) provides a cloud-based B2B Software-as-a-Service (SaaS) real estate CRM, SEO property catalog, interactive property dossiers, AI copilot, and WhatsApp automation platform for real estate brokers and agencies.
              </p>

              <h2 className="text-lg font-bold text-white pt-2">2. Subscriptions, Billing & Merchant of Record</h2>
              <p>
                Subscriptions are offered on a recurring monthly or annual basis across four tiers (Senior, Master, Pro, and ProMaster) as published on our <a href="/pricing" className="text-amber-400 underline">Pricing Page</a>. For international USD orders, our order process is conducted by our online reseller and Merchant of Record, <strong>Paddle.com</strong>, which handles billing, invoicing, sales tax/VAT, and payment processing. For Costa Rica local orders, payments are processed via SINPE Móvil, Onvo Pay, or Tilopay.
              </p>

              <h2 className="text-lg font-bold text-white pt-2">3. Account Isolation & Acceptable Use</h2>
              <p>
                Each subscriber receives an isolated workspace. Users are responsible for maintaining the confidentiality of their credentials and ensuring that all property listings, images, and client communications comply with applicable real estate and data protection laws.
              </p>

              <h2 className="text-lg font-bold text-white pt-2">4. Cancellation & Termination</h2>
              <p>
                You may cancel your recurring subscription at any time before your next billing date. Upon cancellation, your account remains active through the end of the paid billing cycle with no further charges.
              </p>

              <h2 className="text-lg font-bold text-white pt-2">5. Contact Information</h2>
              <p>
                For legal, billing, or technical inquiries, contact BigBroker 2 Support at <strong>bermanlopezparrales@gmail.com</strong> or WhatsApp <strong>+506 7025-5586</strong>.
              </p>
            </section>
          </article>
        )}

        {page === 'privacy' && (
          <article className="space-y-6">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-7 h-7 text-emerald-400" />
              <div>
                <h1 className="text-3xl font-black text-white">Privacy Policy / Política de Privacidad</h1>
                <p className="text-xs text-slate-400 mt-1">Effective Date / Fecha de vigencia: {effectiveDate} · BigBroker 2 SaaS</p>
              </div>
            </div>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="text-lg font-bold text-white">1. Information We Collect</h2>
              <p>
                When you register for a demo or subscribe to BigBroker 2, we collect your name, agency name, business email address, WhatsApp phone number, country, and plan selection. Payment card details are never stored on our servers; they are processed securely by certified payment processors (<strong>Paddle.com</strong>, Onvo Pay, and Tilopay).
              </p>

              <h2 className="text-lg font-bold text-white pt-2">2. How We Use Information</h2>
              <p>
                We use your data strictly to provision your isolated BigBroker 2 workspace, manage your active subscription, provide technical onboarding/support, and measure aggregate website performance. We never sell or rent customer data to third parties.
              </p>

              <h2 className="text-lg font-bold text-white pt-2">3. Data Storage & Security</h2>
              <p>
                Data is stored using encrypted cloud infrastructure (Cloudflare Pages/R2 and Supabase/PostgreSQL) with strict tenant isolation and HTTPS/TLS encryption in transit.
              </p>

              <h2 className="text-lg font-bold text-white pt-2">4. Your Rights & Data Deletion</h2>
              <p>
                You may request access, correction, export, or permanent deletion of your account data at any time by emailing <strong>bermanlopezparrales@gmail.com</strong>. Requests are processed within 5 business days.
              </p>
            </section>
          </article>
        )}

        {page === 'refunds' && (
          <article className="space-y-6">
            <div className="flex items-center gap-3">
              <RefreshCcw className="w-7 h-7 text-sky-400" />
              <div>
                <h1 className="text-3xl font-black text-white">Refund Policy / Política de Reembolsos</h1>
                <p className="text-xs text-slate-400 mt-1">Effective Date / Fecha de vigencia: {effectiveDate} · BigBroker 2 SaaS</p>
              </div>
            </div>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="text-lg font-bold text-white">1. 14-Day Money-Back Guarantee (Garantía de 14 días)</h2>
              <p>
                All new BigBroker 2 SaaS subscriptions (monthly and annual) are backed by a <strong>14-day refund window</strong> from the date of initial purchase. If you are not satisfied with the platform for any reason within 14 days of your purchase, you may request a full refund without penalty.
              </p>

              <h2 className="text-lg font-bold text-white pt-2">2. How to Request a Refund</h2>
              <p>
                To request a refund, email <strong>bermanlopezparrales@gmail.com</strong> with your order reference number (e.g. <code>BB2-...</code>) or Paddle receipt email. For orders processed through <strong>Paddle.com</strong>, refunds are issued back to your original payment method in accordance with Paddle’s Buyer Terms, typically appearing within 3–5 business days.
              </p>

              <h2 className="text-lg font-bold text-white pt-2">3. Subscription Renewals & Cancellations</h2>
              <p>
                You may cancel recurring renewals at any time prior to the next billing date to prevent future charges. If you were billed in error or experienced a technical issue preventing access to the service, contact support within 14 days for a prompt refund review.
              </p>
            </section>
          </article>
        )}
      </main>

      <footer className="border-t border-slate-900 py-8 px-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} BigBroker 2 SaaS · Contact: bermanlopezparrales@gmail.com
      </footer>
    </div>
  );
};
