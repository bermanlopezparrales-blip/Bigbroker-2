import React, { useState } from 'react';
import { X, Calendar, MessageCircle, Clock, MapPin, User, Check, Send, Phone, Mail, Sparkles, Video, Compass } from 'lucide-react';
import { Property, AgentProfile } from '../../types';
import { executeInboundNotificationRoutine } from '../../services/notificationRoutineService';
import { getLocalizedProperty, isPropertyRentalOnly, isPropertyHybridSaleRent } from '../../utils/propertyLocalization';
import {
  calculateCostaRicaCashFormalization,
  resolvePropertyCommercialModality,
  doesPropertyAcceptFinancing,
} from '../../utils/costaRicaClosingCosts';
import { useExchangeRate } from '../../services/currency';

interface PropertyInquiryModalProps {
  property: Property;
  assignedAdvisor: AgentProfile;
  initialMode?: 'CONSULTA' | 'AGENDAR_CITA';
  onClose: () => void;
  language?: string;
}

export const PropertyInquiryModal: React.FC<PropertyInquiryModalProps> = ({
  property,
  assignedAdvisor,
  initialMode = 'CONSULTA',
  onClose,
  language = 'es',
}) => {
  const isEn = language === 'en';
  const localized = getLocalizedProperty(property, isEn ? 'en' : 'es');
  const [mode, setMode] = useState<'CONSULTA' | 'AGENDAR_CITA'>(initialMode);

  // Commercial modality check: cash-only vs financed vs rent vs rent+option
  const isRental = isPropertyRentalOnly(property);
  const isHybrid = isPropertyHybridSaleRent(property);
  const commercialModality = resolvePropertyCommercialModality(property);
  const acceptsFinancing = doesPropertyAcceptFinancing(property);
  const exchangeData = useExchangeRate();
  const cashFormalization = calculateCostaRicaCashFormalization(
    property.priceUsd || 0,
    exchangeData.rate || 515,
    property.condicionesFondosPropios?.traspasoPagadoPor || 'COMPRADOR_100'
  );

  // Form State
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [formaPago, setFormaPago] = useState<'CONTADO' | 'FINANCIAMIENTO_BANCARIO' | 'ALQUILER' | ''>(
    isRental ? 'ALQUILER' : 'CONTADO'
  );
  const [creditoPreaprobado, setCreditoPreaprobado] = useState<'SI' | 'NO' | 'EN_TRAMITE'>('SI');
  const [requiereAsesoriaCredito, setRequiereAsesoriaCredito] = useState<boolean>(true);
  const [fechaEstimadaMudanza, setFechaEstimadaMudanza] = useState<string>('');
  const [fechaCita, setFechaCita] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return tomorrow.toISOString().split('T')[0];
  });
  const [horaCita, setHoraCita] = useState('10:00 - 11:30');
  const [modalidadCita, setModalidadCita] = useState<'PRESENCIAL' | 'VIRTUAL_MEET'>('PRESENCIAL');
  const [mensaje, setMensaje] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !telefono.trim()) {
      alert(isEn ? 'Please enter your name and contact phone number.' : 'Por favor ingrese su nombre y número de teléfono.');
      return;
    }

    if (!isRental && !formaPago) {
      alert(
        isEn
          ? 'Please select whether you plan to finance with a bank or buy in cash (required).'
          : 'Por favor seleccione si desea financiar la propiedad con banco o comprar de contado (requisito indispensable).'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await executeInboundNotificationRoutine({
        type: mode === 'AGENDAR_CITA' ? 'AGENDAR_CITA' : 'CONSULTA_PROPIEDAD',
        clientNombre: nombre.trim(),
        clientTelefono: telefono.trim(),
        clientEmail: email.trim() || undefined,
        propertyRef: property.ref,
        propertyTitle: property.title,
        propertyLocation: property.location,
        propertyPrice: property.priceUsd,
        propertyCurrency: 'USD',
        formaPago: isRental || formaPago === 'ALQUILER' ? 'ALQUILER' : formaPago ? formaPago : undefined,
        creditoPreaprobado:
          !isRental && acceptsFinancing && formaPago === 'FINANCIAMIENTO_BANCARIO'
            ? creditoPreaprobado
            : undefined,
        requiereAsesoriaCredito:
          !isRental && acceptsFinancing && formaPago === 'FINANCIAMIENTO_BANCARIO'
            ? requiereAsesoriaCredito
            : undefined,
        esAlquiler: isRental || formaPago === 'ALQUILER',
        fechaEstimadaMudanza: isRental || formaPago === 'ALQUILER' ? fechaEstimadaMudanza : undefined,
        assignedAdvisorName: assignedAdvisor.name,
        assignedAdvisorPhone: assignedAdvisor.phoneWhatsapp || assignedAdvisor.phone,
        assignedAdvisorEmail: assignedAdvisor.email,
        fechaCita: mode === 'AGENDAR_CITA' ? fechaCita : undefined,
        horaCita: mode === 'AGENDAR_CITA' ? horaCita : undefined,
        modalidadCita: mode === 'AGENDAR_CITA' ? modalidadCita : undefined,
        mensaje: mensaje.trim() || undefined,
      });

      // Vincular sesión en navegador para telemetría
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem('bf_user_phone', telefono.trim());
        }
        const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const trackingToken = searchParams?.get('tid') || searchParams?.get('trk') || undefined;
        const formActionType = mode === 'AGENDAR_CITA' ? 'FORMULARIO_CITA_ENVIADO' : 'FORMULARIO_CONSULTA_ENVIADO';
        const formActionLabel =
          mode === 'AGENDAR_CITA'
            ? `Solicitó cita para ${fechaCita || 'pronto'} (${horaCita})`
            : 'Envió consulta formal al asesor desde la ficha';
        fetch('/api/tracking/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            trackingToken,
            propertyRef: property.ref,
            propertyTitle: property.title,
            propertyPrice: property.priceUsd,
            clientTelefono: telefono.trim(),
            clientNombre: nombre.trim(),
            channel: 'WHATSAPP',
            durationSeconds: 0,
            eventOnly: true,
            clickedCtas: [formActionType],
            interactionEvent: { type: formActionType, label: formActionLabel },
          }),
        }).catch(() => {});
      } catch (_) {}

      setIsSuccess(true);
    } catch (err) {
      console.error('Error submitting property inquiry:', err);
      alert(isEn ? 'Could not complete notification. Please try via direct WhatsApp.' : 'Ocurrió un error. Por favor intente por WhatsApp directo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isDirty = Boolean(nombre || telefono || email || mensaje);

  const handleSafeClose = () => {
    if (isDirty && !isSuccess) {
      if (!window.confirm(isEn ? 'Do you want to close? Entered information will not be saved.' : '¿Desea cerrar? La información ingresada no se guardará.')) {
        return;
      }
    }
    onClose();
  };

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSafeClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDirty, isSuccess]);

  return (
    <>
      <div
        className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 modal-floating-overlay"
        onClick={(e) => {
          // Prevent accidental closes on touch or drag release outside the modal card
          // Users must click the (X) button to exit
        }}
      >
        <div
          className="rounded-2xl max-w-lg w-[calc(100vw-1rem)] sm:w-full max-h-[92vh] overflow-y-auto shadow-2xl border relative transition-colors duration-250 modal-floating-card"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {/* Header */}
          <div
            className="p-3 sm:p-4 flex items-center justify-between sticky top-0 z-10 border-b backdrop-blur-md modal-floating-header"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 mr-2 modal-title-container">
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--badge-tag-bg)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-primary)',
                }}
              >
                {mode === 'AGENDAR_CITA' ? <Calendar className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
              </div>
              <div className="min-w-0 flex-1 overflow-hidden">
                <span className="text-[10px] uppercase font-bold tracking-wider block truncate" style={{ color: 'var(--accent-primary)' }}>
                  {mode === 'AGENDAR_CITA' ? (isEn ? 'Schedule Tour' : 'Agendar Visita / Cita') : (isEn ? 'Property Inquiry' : 'Consulta con Asesor')}
                </span>
                <h3 className="font-serif-luxury text-xs sm:text-base font-light truncate" style={{ color: 'var(--text-primary)' }}>
                  Ref: {property.ref} • {localized.title}
                </h3>
              </div>
            </div>
            <button
              onClick={handleSafeClose}
              className="modal-close-btn w-8 h-8 rounded-full border flex items-center justify-center transition cursor-pointer hover:opacity-80 shrink-0 ml-1.5"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              aria-label="Cerrar"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Mode Switch Tabs */}
          <div className="p-3 sm:px-5 border-b grid grid-cols-2 gap-1.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-main)' }}>
            <button
              type="button"
              onClick={() => setMode('CONSULTA')}
              className="py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              style={{
                backgroundColor: mode === 'CONSULTA' ? 'var(--accent-primary)' : 'transparent',
                color: mode === 'CONSULTA' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{isEn ? 'Consult Advisor' : 'Consultar Asesor'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('AGENDAR_CITA')}
              className="py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              style={{
                backgroundColor: mode === 'AGENDAR_CITA' ? 'var(--accent-primary)' : 'transparent',
                color: mode === 'AGENDAR_CITA' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{isEn ? 'Schedule Showing' : 'Agendar Visita'}</span>
            </button>
          </div>

          {/* Property Reference Banner */}
          <div
            className="p-3 sm:px-5 flex items-center justify-between border-b text-xs"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                {localized.location || property.location}
              </span>
            </div>
            <span className="font-bold font-mono text-xs shrink-0" style={{ color: 'var(--accent-primary)' }}>
              ${property.priceUsd.toLocaleString()} USD
            </span>
          </div>

          {/* Assigned Advisor Info */}
          <div className="p-3 sm:px-5 flex items-center gap-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="w-9 h-9 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden flex items-center justify-center shrink-0 border" style={{ borderColor: 'var(--accent-primary)' }}>
              {assignedAdvisor.photoUrl ? (
                <img src={assignedAdvisor.photoUrl} alt={assignedAdvisor.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>
                  {assignedAdvisor.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] uppercase tracking-wider block" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Assigned Agent' : 'Asesor Asignado'}
              </span>
              <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                {assignedAdvisor.name}
              </p>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full border font-mono" style={{ backgroundColor: 'var(--badge-tag-bg)', color: 'var(--accent-primary)', borderColor: 'var(--border-subtle)' }}>
              +{assignedAdvisor.phoneWhatsapp || '50670255586'}
            </span>
          </div>

          {/* Form or Success State */}
          {isSuccess ? (
            <div className="p-8 text-center space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div
                className="w-16 h-16 mx-auto rounded-full flex items-center justify-center border"
                style={{
                  backgroundColor: 'var(--badge-tag-bg)',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary)',
                }}
              >
                <Check className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h3 className="font-serif-luxury text-xl font-light" style={{ color: 'var(--text-primary)' }}>
                  {isEn ? 'Request Received Successfully' : '¡Solicitud Enviada con Éxito!'}
                </h3>
                <p className="text-xs max-w-sm mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {isEn
                    ? `Your inquiry for Ref: ${property.ref} has been processed. Our team and agent ${assignedAdvisor.name} will contact you shortly.`
                    : `Su consulta para la propiedad Ref: ${property.ref} ha sido procesada. Nuestro equipo y el asesor ${assignedAdvisor.name} se comunicarán con usted a la brevedad.`}
                </p>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer hover:opacity-90 shadow-md"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {isEn ? 'Close' : 'Entendido, Cerrar'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Your Full Name *' : 'Su Nombre Completo *'}
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Ing. Carlos Montero"
                className="w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition focus:border-[var(--accent-primary)]"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Phone / WhatsApp *' : 'Teléfono / WhatsApp *'}
                </label>
                <input
                  type="tel"
                  required
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="+506 8800-0000"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition focus:border-[var(--accent-primary)]"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Email Address' : 'Correo Electrónico'}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@ejemplo.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition focus:border-[var(--accent-primary)]"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {/* Forma de Adquisición / Pago & Calificación Financiera */}
            {!isRental ? (
              <div className="pt-2 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    <span style={{ color: 'var(--text-primary)' }}>
                      {isEn ? 'Acquisition / Interest Method *' : 'Forma de Adquisición / Interés *'}
                    </span>
                  </label>
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full border font-mono"
                    style={{
                      backgroundColor: 'var(--badge-tag-bg)',
                      color: 'var(--accent-primary)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {!acceptsFinancing
                      ? (isEn ? 'Cash Only (Own Funds)' : 'Solo Fondos Propios')
                      : (isEn ? 'Required' : 'Requisito Indispensable')}
                  </span>
                </div>

                <div className={`grid grid-cols-1 ${acceptsFinancing && isHybrid ? 'sm:grid-cols-3' : acceptsFinancing || isHybrid ? 'sm:grid-cols-2' : ''} gap-2`}>
                  <label
                    onClick={() => setFormaPago('CONTADO')}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                      formaPago === 'CONTADO' || !acceptsFinancing
                        ? 'ring-1 ring-emerald-400 bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-[var(--bg-main)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="property_forma_pago"
                      checked={formaPago === 'CONTADO' || !acceptsFinancing}
                      onChange={() => setFormaPago('CONTADO')}
                      className="mt-0.5 cursor-pointer text-emerald-500 focus:ring-emerald-400"
                    />
                    <div className="text-left">
                      <span className="text-xs font-bold block text-emerald-400">
                        {isEn ? '🟢 Cash (Own Funds)' : '🟢 Contado (Fondos Propios)'}
                      </span>
                      <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                        {isEn ? 'Direct bank transfer · No loan needed' : 'Transferencia bancaria directa'}
                      </span>
                    </div>
                  </label>

                  {acceptsFinancing && (
                    <label
                      onClick={() => setFormaPago('FINANCIAMIENTO_BANCARIO')}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                        formaPago === 'FINANCIAMIENTO_BANCARIO' ? 'ring-1 ring-amber-400 bg-amber-500/10 border-amber-500/40' : 'bg-[var(--bg-main)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="property_forma_pago"
                        checked={formaPago === 'FINANCIAMIENTO_BANCARIO'}
                        onChange={() => setFormaPago('FINANCIAMIENTO_BANCARIO')}
                        className="mt-0.5 cursor-pointer text-amber-500 focus:ring-amber-400"
                      />
                      <div className="text-left">
                        <span className="text-xs font-bold block text-amber-400">
                          {isEn ? '🟡 Bank Financing' : '🟡 Financiar con Banco'}
                        </span>
                        <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Mortgage loan (Advisor review required)' : 'Crédito hipotecario (Requiere revisión)'}
                        </span>
                      </div>
                    </label>
                  )}

                  {isHybrid && (
                    <label
                      onClick={() => setFormaPago('ALQUILER')}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                        formaPago === 'ALQUILER' ? 'ring-1 ring-sky-400 bg-sky-500/10 border-sky-500/40' : 'bg-[var(--bg-main)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="property_forma_pago"
                        checked={formaPago === 'ALQUILER'}
                        onChange={() => setFormaPago('ALQUILER')}
                        className="mt-0.5 cursor-pointer text-sky-500 focus:ring-sky-400"
                      />
                      <div className="text-left">
                        <span className="text-xs font-bold block text-sky-400">
                          {isEn ? '🔵 Monthly Rental' : '🔵 Alquiler Mensual'}
                        </span>
                        <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Interest in leasing' : 'Interés en arrendar'}
                        </span>
                      </div>
                    </label>
                  )}
                </div>

                {/* Sub-preguntas de Financiamiento Bancario */}
                {acceptsFinancing && formaPago === 'FINANCIAMIENTO_BANCARIO' && (
                  <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2.5 text-xs animate-in fade-in duration-200">
                    <div>
                      <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider block mb-1">
                        1. ¿Cuenta actualmente con crédito pre-aprobado?
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCreditoPreaprobado('SI')}
                          className={`p-2 rounded-lg border text-left text-[11px] font-medium transition cursor-pointer flex items-center justify-between ${
                            creditoPreaprobado === 'SI'
                              ? 'bg-amber-500/20 border-amber-400 text-white font-bold'
                              : 'bg-black/20 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          <span>Sí, ya cuento con pre-aprobación</span>
                          {creditoPreaprobado === 'SI' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreditoPreaprobado('NO')}
                          className={`p-2 rounded-lg border text-left text-[11px] font-medium transition cursor-pointer flex items-center justify-between ${
                            creditoPreaprobado === 'NO'
                              ? 'bg-amber-500/20 border-amber-400 text-white font-bold'
                              : 'bg-black/20 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          <span>Aún no / En trámite inicial</span>
                          {creditoPreaprobado === 'NO' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider block mb-1">
                        2. ¿Desea que le ayudemos a tramitar su financiamiento con bancos aliados?
                      </span>
                      <p className="text-[10px] text-white/60 mb-1.5 leading-relaxed">
                        Gestionamos su precalificación y trámite con entidades aliadas (BAC Credomatic, BCR, Banco Nacional, Scotiabank, Davivienda) sin ningún costo adicional.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRequiereAsesoriaCredito(true)}
                          className={`p-2 rounded-lg border text-left text-[11px] font-medium transition cursor-pointer flex items-center justify-between ${
                            requiereAsesoriaCredito
                              ? 'bg-amber-500/20 border-amber-400 text-white font-bold'
                              : 'bg-black/20 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          <span>Sí, deseo asesoría bancaria</span>
                          {requiereAsesoriaCredito && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRequiereAsesoriaCredito(false)}
                          className={`p-2 rounded-lg border text-left text-[11px] font-medium transition cursor-pointer flex items-center justify-between ${
                            !requiereAsesoriaCredito
                              ? 'bg-amber-500/20 border-amber-400 text-white font-bold'
                              : 'bg-black/20 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          <span>No, lo tramito por mi cuenta</span>
                          {!requiereAsesoriaCredito && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </button>
                      </div>
                    </div>

                    <div className="p-2 rounded-lg bg-black/40 border border-amber-500/20 text-[10px] text-amber-200/90 leading-relaxed">
                      ⏳ <strong>Condición de Agendamiento:</strong> Al ser con crédito bancario, la cita se registra en estado <em>Pendiente de Confirmación</em>. El asesor recibirá sus datos para validar la viabilidad crediticia y confirmar la visita formal.
                    </div>
                  </div>
                )}

                {/* Sub-campo si eligió Alquiler en modalidad híbrida */}
                {formaPago === 'ALQUILER' && isHybrid && (
                  <div className="p-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 space-y-2 text-[11px]">
                    <label className="block text-[10px] text-sky-300 font-semibold">
                      Fecha estimada deseada para mudanza o inicio de contrato:
                    </label>
                    <input
                      type="text"
                      value={fechaEstimadaMudanza}
                      onChange={(e) => setFechaEstimadaMudanza(e.target.value)}
                      placeholder="Ej. Inmediata / Próximo mes"
                      className="w-full px-3 py-1.5 rounded-lg border border-white/15 bg-[var(--bg-main)] text-xs text-white outline-none focus:border-sky-400"
                    />
                  </div>
                )}

                {/* Nota y total estimado para Compra de Contado (Fondos Propios) */}
                {formaPago === 'CONTADO' && (
                  <div className="p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-300 leading-relaxed space-y-1">
                    <div>
                      ✅ <strong>Condición de Agendamiento:</strong> Compra con fondos propios vía transferencia bancaria ({commercialModality === 'COMPRA_FONDOS_PROPIOS' ? 'modalidad exclusiva de contado' : 'sin trámite hipotecario'}). Aprobación prioritaria expedita.
                    </div>
                    {cashFormalization.priceUsd > 0 && (
                      <div className="text-[10px] font-mono text-emerald-200/90 pt-1 border-t border-emerald-500/20">
                        Total referencial con formalización CR (~{cashFormalization.effectivePercent}%):{' '}
                        <strong>${cashFormalization.totalCashOutlayUsd.toLocaleString()} USD</strong> (Casa ${cashFormalization.priceUsd.toLocaleString()} + Formalización ${cashFormalization.totalFormalizationUsd.toLocaleString()}).
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Caso Alquiler */
              <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                    🔵 Modalidad: Alquiler / Arrendamiento
                  </label>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-blue-500/30 bg-blue-500/15 text-blue-300">
                    Sujeto a Requisitos
                  </span>
                </div>

                <div>
                  <label className="block text-[10px] text-white/60 mb-1">
                    Fecha estimada deseada para mudanza o inicio de contrato:
                  </label>
                  <input
                    type="text"
                    value={fechaEstimadaMudanza}
                    onChange={(e) => setFechaEstimadaMudanza(e.target.value)}
                    placeholder="Ej. Inmediata / Primeros días del próximo mes"
                    className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[var(--bg-main)] text-xs text-white outline-none focus:border-blue-400"
                  />
                </div>

                <div className="p-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-[11px] text-blue-300 leading-relaxed">
                  ⏳ <strong>Condición de Agendamiento:</strong> Al igual que en financiamiento, las citas de alquiler se registran en estado <em>Pendiente de Confirmación</em> para que el asesor valide previamente los requisitos de arrendamiento antes de la visita formal.
                </div>
              </div>
            )}

            {/* Appointment Specific Fields */}
            {mode === 'AGENDAR_CITA' && (
              <div className="space-y-3 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Preferred Date *' : 'Fecha Deseada *'}
                    </label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().split('T')[0]}
                      value={fechaCita}
                      onChange={(e) => setFechaCita(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition focus:border-[var(--accent-primary)]"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Time Slot' : 'Franja Horaria'}
                    </label>
                    <select
                      value={horaCita}
                      onChange={(e) => setHoraCita(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition focus:border-[var(--accent-primary)] cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="09:00 - 10:30">{isEn ? 'Morning (09:00 - 10:30)' : 'Mañana (09:00 - 10:30)'}</option>
                      <option value="10:30 - 12:00">{isEn ? 'Morning (10:30 - 12:00)' : 'Mañana (10:30 - 12:00)'}</option>
                      <option value="13:30 - 15:00">{isEn ? 'Afternoon (13:30 - 15:00)' : 'Tarde (13:30 - 15:00)'}</option>
                      <option value="15:00 - 16:30">{isEn ? 'Afternoon (15:00 - 16:30)' : 'Tarde (15:00 - 16:30)'}</option>
                      <option value="16:30 - 18:00">{isEn ? 'Afternoon (16:30 - 18:00)' : 'Tarde (16:30 - 18:00)'}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Appointment Modality' : 'Modalidad de Cita'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setModalidadCita('PRESENCIAL')}
                      className="p-2.5 rounded-xl border text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                      style={{
                        backgroundColor: modalidadCita === 'PRESENCIAL' ? 'var(--badge-tag-bg)' : 'transparent',
                        borderColor: modalidadCita === 'PRESENCIAL' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        color: modalidadCita === 'PRESENCIAL' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span className="font-semibold">{isEn ? 'In-Person Showing' : 'Visita en Sitio'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalidadCita('VIRTUAL_MEET')}
                      className="p-2.5 rounded-xl border text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                      style={{
                        backgroundColor: modalidadCita === 'VIRTUAL_MEET' ? 'var(--badge-tag-bg)' : 'transparent',
                        borderColor: modalidadCita === 'VIRTUAL_MEET' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        color: modalidadCita === 'VIRTUAL_MEET' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span className="font-semibold">{isEn ? 'Google Meet Call' : 'Videollamada'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                {mode === 'AGENDAR_CITA'
                  ? isEn ? 'Additional Comments or Questions' : 'Comentarios o requerimientos para la visita'
                  : isEn ? 'Specific Question or Message' : 'Consulta o Pregunta Específica'}
              </label>
              <textarea
                rows={2}
                value={mensaje}
                onChange={(e) => setMensaje(e.target.value)}
                placeholder={
                  mode === 'AGENDAR_CITA'
                    ? isEn ? 'e.g., I would like to attend with my spouse and inspect amenities and parking.' : 'Ej. Deseo asistir con mi cónyuge y revisar áreas comunes y estacionamiento.'
                    : isRental
                    ? isEn ? 'e.g., I would like to inquire about lease requirements and move-in availability.' : 'Ej. Quisiera saber requisitos de arrendamiento y disponibilidad para mudanza.'
                    : isEn ? 'e.g., I would like to inquire about bank financing and title status.' : 'Ej. Quisiera saber disponibilidad para financiamiento bancario y estado del título.'
                }
                className="w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm outline-none transition focus:border-[var(--accent-primary)] resize-none"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            {/* Notice */}
            <div
              className="p-2.5 rounded-xl border text-[11px] leading-relaxed flex items-center gap-2"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
              <span>
                {mode === 'AGENDAR_CITA'
                  ? 'Se notificará de inmediato por WhatsApp y Correo al asesor responsable para coordinar la cita en agenda bajo estado Pendiente de Confirmación.'
                  : 'Se enviará un correo y un mensaje de WhatsApp a la dirección general y al asesor con todos los detalles de su solicitud.'}
              </span>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 rounded-xl font-bold text-xs sm:text-sm tracking-wide transition shadow-lg flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: mode === 'AGENDAR_CITA' ? '#00FF88' : 'var(--accent-primary)',
                  color: mode === 'AGENDAR_CITA' ? '#000000' : 'var(--accent-contrast)',
                }}
              >
                {isSubmitting ? (
                  <span>{isEn ? 'Processing notification...' : 'Procesando notificación y agenda...'}</span>
                ) : (
                  <>
                    <Calendar className="w-4 h-4" />
                    <span>
                      {mode === 'AGENDAR_CITA'
                        ? 'Solicitar Agendamiento (Pendiente de Confirmación)'
                        : isEn ? 'Send Inquiry to Agency and Agent' : 'Enviar Consulta a Agencia y Asesor'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
          )}
        </div>
      </div>
    </>
  );
};
