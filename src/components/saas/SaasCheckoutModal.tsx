import React, { useState } from 'react';
import { X, ShieldCheck, CreditCard, Smartphone, Globe, CheckCircle2, CalendarClock, Sparkles, ArrowRight } from 'lucide-react';
import {
  BillingPlansResponse,
  BillingRegion,
  PaymentMode,
  PaymentProvider,
  SaasPlan,
  createBillingCheckout,
  submitSinpeReport,
} from '../../services/saasBillingService';

interface SaasCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: SaasPlan | null;
  region: BillingRegion;
  initialMode: PaymentMode;
  billingData: BillingPlansResponse;
}

export const SaasCheckoutModal: React.FC<SaasCheckoutModalProps> = ({
  isOpen,
  onClose,
  plan,
  region,
  initialMode,
  billingData,
}) => {
  const [selectedRegion, setSelectedRegion] = useState<BillingRegion>(region);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(initialMode);
  const [installmentsCount, setInstallmentsCount] = useState<number>(6);
  const [provider, setProvider] = useState<PaymentProvider>(
    region === 'CR' ? (initialMode === 'full_100' ? 'sinpe' : 'onvo') : 'lemonsqueezy'
  );

  const [agencyName, setAgencyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [countryCode, setCountryCode] = useState(region === 'CR' ? 'CR' : 'NI');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [sinpeRef, setSinpeRef] = useState('');
  const [sinpeSubmitted, setSinpeSubmitted] = useState(false);

  if (!isOpen || !plan) return null;

  const usdToCrc = billingData.usdToCrcRate || 510;

  const computeDisplayedPrice = () => {
    if (selectedRegion === 'CR') {
      if (paymentMode === 'full_100') {
        const usd = provider === 'sinpe' ? plan.annualFullCashUsd : plan.annualFullCardUsd;
        return { usd, crc: Math.round(usd * usdToCrc), label: 'Pago 100% Anual (20% OFF)' };
      }
      if (paymentMode === 'installments_bank') {
        const usd = plan.annualInstallmentsUsd;
        return {
          usd,
          crc: Math.round(usd * usdToCrc),
          monthlyInstallmentUsd: Number((usd / installmentsCount).toFixed(2)),
          label: `${installmentsCount} cuotas bancarias sin fricción`,
        };
      }
      const usd = Math.ceil(plan.monthlyNetUsd * 1.045);
      return { usd, crc: Math.round(usd * usdToCrc), label: 'Suscripción Mensual Automática' };
    }
    if (paymentMode === 'recurring_monthly') {
      return { usd: plan.monthlyIntlCardUsd, crc: 0, label: 'Suscripción Mensual Internacional' };
    }
    return { usd: plan.annualIntlCardUsd, crc: 0, label: 'Pago 100% Anual Internacional (20% OFF)' };
  };

  const pricing = computeDisplayedPrice();

  const handleRegionSwitch = (next: BillingRegion) => {
    setSelectedRegion(next);
    if (next === 'CR') {
      setCountryCode('CR');
      setProvider(paymentMode === 'full_100' ? 'sinpe' : 'onvo');
    } else {
      setCountryCode('NI');
      if (paymentMode === 'installments_bank') setPaymentMode('recurring_monthly');
      setProvider('lemonsqueezy');
    }
  };

  const handleModeSwitch = (next: PaymentMode) => {
    setPaymentMode(next);
    if (selectedRegion === 'CR') {
      if (next === 'full_100') setProvider('sinpe');
      else if (provider === 'sinpe') setProvider('onvo');
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const resp = await createBillingCheckout({
        agencyName,
        ownerName,
        ownerEmail,
        ownerPhone,
        countryCode,
        region: selectedRegion,
        planId: plan.id,
        paymentMode,
        billingCycle: paymentMode === 'recurring_monthly' ? 'monthly' : 'annual',
        provider,
        installmentsCount: paymentMode === 'installments_bank' ? installmentsCount : 1,
      });
      if (!resp?.ok) {
        setErrorMsg(resp?.error || 'No se pudo generar la orden.');
      } else {
        setOrderResult(resp);
        if (resp.checkoutUrl) {
          window.open(resp.checkoutUrl, '_blank', 'noopener,noreferrer');
        }
      }
    } catch {
      setErrorMsg('Conexión con el backend de cobros no disponible en modo estático. Contáctanos por WhatsApp para activación inmediata.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSinpeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sinpeRef.trim() || !orderResult) return;
    setIsSubmitting(true);
    try {
      const resp = await submitSinpeReport({
        orderRef: orderResult.orderRef,
        ownerEmail,
        agencyName,
        planId: plan.id,
        billingCycle: paymentMode === 'recurring_monthly' ? 'monthly' : 'annual',
        amountPaid: orderResult.sinpeInstructions?.amountCrc || pricing.crc,
        currency: 'CRC',
        referenceNumber: sinpeRef,
        senderPhone: ownerPhone,
      });
      if (resp?.ok) setSinpeSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-900/90">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
              <Sparkles className="w-3.5 h-3.5" /> Suscripción Directa BigBroker 2
            </span>
            <h3 className="text-xl font-bold text-white mt-0.5">
              {plan.name} · Hasta {plan.maxUsers} {plan.maxUsers === 1 ? 'asesor' : 'asesores'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {!orderResult ? (
            <form onSubmit={handleCreateOrder} className="space-y-5">
              {/* Selector de Región */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => handleRegionSwitch('CR')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    selectedRegion === 'CR' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-4 h-4" /> Costa Rica (SINPE / Cuotas)
                </button>
                <button
                  type="button"
                  onClick={() => handleRegionSwitch('INTL')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    selectedRegion === 'INTL' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Globe className="w-4 h-4" /> Internacional (NI / LATAM / USA)
                </button>
              </div>

              {/* Modalidad: Pago 100% vs Plazos vs Mensual */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('full_100')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    paymentMode === 'full_100'
                      ? 'border-emerald-500 bg-emerald-500/10 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold uppercase text-emerald-400">Pago 100% Anual</div>
                  <div className="text-sm font-semibold mt-0.5">Ahorra 20%</div>
                </button>

                {selectedRegion === 'CR' && (
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('installments_bank')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      paymentMode === 'installments_bank'
                        ? 'border-amber-500 bg-amber-500/10 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold uppercase text-amber-400">Pago a Plazos</div>
                    <div className="text-sm font-semibold mt-0.5">3, 6 o 12 cuotas</div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleModeSwitch('recurring_monthly')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    paymentMode === 'recurring_monthly'
                      ? 'border-sky-500 bg-sky-500/10 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold uppercase text-sky-400">Mensual SaaS</div>
                  <div className="text-sm font-semibold mt-0.5">Renovación mensual</div>
                </button>
              </div>

              {/* Selector de cuotas si es pago a plazos */}
              {selectedRegion === 'CR' && paymentMode === 'installments_bank' && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 px-4 py-3">
                  <div className="flex items-center gap-2 text-sm text-amber-200">
                    <CalendarClock className="w-4 h-4 text-amber-400" />
                    <span>Plazo en cuotas bancarias (Tasa Cero / MiniCuotas):</span>
                  </div>
                  <div className="flex gap-1.5">
                    {[3, 6, 12].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setInstallmentsCount(n)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          installmentsCount === n
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {n} meses
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Pasarela de pago */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Pasarela de pago
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {selectedRegion === 'CR' ? (
                    <>
                      {paymentMode === 'full_100' && (
                        <button
                          type="button"
                          onClick={() => setProvider('sinpe')}
                          className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer ${
                            provider === 'sinpe'
                              ? 'border-emerald-500 bg-emerald-500/15 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-400'
                          }`}
                        >
                          <div className="font-bold text-sm">SINPE Móvil</div>
                          <div className="text-emerald-400 mt-0.5">Mejor precio · 0% recargo</div>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setProvider('onvo')}
                        className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer ${
                          provider === 'onvo'
                            ? 'border-amber-500 bg-amber-500/15 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-sm">Onvo Pay</div>
                        <div className="text-slate-400 mt-0.5">Tarjeta CR · Cuotas · Recurrencia</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setProvider('tilopay')}
                        className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer ${
                          provider === 'tilopay'
                            ? 'border-amber-500 bg-amber-500/15 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-sm">Tilopay</div>
                        <div className="text-slate-400 mt-0.5">Tasa Cero · Visa / Mastercard</div>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setProvider('lemonsqueezy')}
                        className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer ${
                          provider === 'lemonsqueezy'
                            ? 'border-amber-500 bg-amber-500/15 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-sm">Lemon Squeezy</div>
                        <div className="text-slate-400 mt-0.5">Tarjeta Global / PayPal / Apple Pay</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setProvider('paddle')}
                        className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer ${
                          provider === 'paddle'
                            ? 'border-amber-500 bg-amber-500/15 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-sm">Paddle</div>
                        <div className="text-slate-400 mt-0.5">Facturación Global SaaS</div>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Datos de la agencia */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  placeholder="Nombre de tu agencia o marca"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <input
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Tu nombre completo"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <input
                  required
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="Correo electrónico corporativo"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <input
                  required
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="WhatsApp (ej. +506 / +505...)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Resumen de monto */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">{pricing.label}</div>
                  <div className="text-2xl font-extrabold text-white">
                    ${pricing.usd} USD
                    {selectedRegion === 'CR' && pricing.crc > 0 && (
                      <span className="text-sm font-medium text-slate-400 ml-2">
                        (≈ ₡{pricing.crc.toLocaleString('es-CR')})
                      </span>
                    )}
                  </div>
                  {'monthlyInstallmentUsd' in pricing && pricing.monthlyInstallmentUsd && (
                    <div className="text-xs text-amber-400 mt-0.5">
                      {installmentsCount} cuotas de ${pricing.monthlyInstallmentUsd} USD/mes
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-3 text-sm transition cursor-pointer disabled:opacity-60"
                >
                  <CreditCard className="w-4 h-4" />
                  {isSubmitting ? 'Generando orden...' : 'Continuar al pago'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {errorMsg && <p className="text-xs text-rose-400 font-medium">{errorMsg}</p>}
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Suscripción directa sin comisiones de tiendas (Google Play / App Store). Instalación PWA inmediata.</span>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                <div className="flex items-center gap-2 text-emerald-400 font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  Orden generada: {orderResult.orderRef}
                </div>
                <p className="text-sm text-slate-300 mt-1">
                  Plan <strong>{orderResult.summary?.planName}</strong> · Total:{' '}
                  <strong>${orderResult.summary?.chargedUsd} USD</strong>
                </p>
              </div>

              {orderResult.sinpeInstructions && !sinpeSubmitted && (
                <form onSubmit={handleSinpeSubmit} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950 p-4">
                  <h4 className="font-bold text-white text-sm">Instrucciones SINPE Móvil (0% recargo)</h4>
                  <ul className="text-xs text-slate-300 space-y-1">
                    <li>• Teléfono SINPE: <strong className="text-amber-400">{orderResult.sinpeInstructions.phone}</strong></li>
                    <li>• Titular: <strong>{orderResult.sinpeInstructions.holder}</strong></li>
                    <li>• Monto exacto: <strong>₡{orderResult.sinpeInstructions.amountCrc.toLocaleString('es-CR')}</strong> (${orderResult.sinpeInstructions.amountUsd} USD)</li>
                    <li>• Detalle / Concepto: <strong>{orderResult.sinpeInstructions.concept}</strong></li>
                  </ul>
                  <input
                    required
                    value={sinpeRef}
                    onChange={(e) => setSinpeRef(e.target.value)}
                    placeholder="Ingresa el número de comprobante SINPE"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 text-sm cursor-pointer"
                  >
                    {isSubmitting ? 'Registrando comprobante...' : 'Confirmar comprobante SINPE'}
                  </button>
                </form>
              )}

              {sinpeSubmitted && (
                <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                  ¡Comprobante recibido! Activaremos tu espacio aislado de <strong>BigBroker 2</strong> y te enviaremos tus credenciales por correo y WhatsApp.
                </div>
              )}

              {orderResult.checkoutUrl && (
                <a
                  href={orderResult.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3 text-sm"
                >
                  Abrir pasarela de pago segura
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
