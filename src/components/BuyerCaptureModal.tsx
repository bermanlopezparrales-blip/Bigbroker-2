import React, { useState } from 'react';
import {
  X,
  MessageCircle,
  ShoppingBag,
  ShieldCheck,
  CheckCircle2,
  Send,
  User,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  Home,
  Clock,
} from 'lucide-react';
import { PropertyCategory } from '../types';
import { addClientRecord } from '../services/clientDirectory';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { useLanguage } from '../context/LanguageContext';
import { executeInboundNotificationRoutine } from '../services/notificationRoutineService';

interface BuyerCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefilledPropertyTitle?: string;
}

export const BuyerCaptureModal: React.FC<BuyerCaptureModalProps> = ({
  isOpen,
  onClose,
  prefilledPropertyTitle,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const { settings } = useAgencySettings();
  const agencyName = settings?.agencyName || 'Agencia Inmobiliaria';
  const agencyPhoneClean = (settings?.generalWhatsapp || '50670255586').replace(/[^0-9]/g, '');
  const publicAdvisors = (settings?.agents || []).filter(
    (a) => a.active !== false && a.showInPublicWeb !== false
  );
  const primaryAdvisor = publicAdvisors[0] || settings?.agents?.[0] || {
    name: 'Asesor Inmobiliario',
    phoneWhatsapp: '50670255586',
  };

  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [tipoPropiedad, setTipoPropiedad] = useState<'Casa' | 'Lote' | 'Apartamento' | 'Edificio comercial' | 'Bodega' | 'General'>('Casa');
  const [zonaDeseada, setZonaDeseada] = useState('Santa Ana / Escazú');
  const [presupuesto, setPresupuesto] = useState('');
  const [moneda, setMoneda] = useState<'USD' | 'CRC'>('USD');
  const [formaPago, setFormaPago] = useState<'CONTADO' | 'FINANCIAMIENTO_BANCARIO' | ''>('');
  const [habitaciones, setHabitaciones] = useState('3');
  const [comentarios, setComentarios] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [generatedWaUrl, setGeneratedWaUrl] = useState('');

  const isDirty = Boolean(nombre || telefono || email || comentarios || presupuesto);

  const handleSafeClose = () => {
    if (isDirty && !isSuccess) {
      if (!window.confirm('¿Desea cerrar el formulario? Los datos ingresados no se guardarán.')) {
        return;
      }
    }
    onClose();
  };

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSafeClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDirty]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanNombre = nombre.trim();
    const cleanTelefono = telefono.trim();

    if (!cleanNombre) {
      alert(isEn ? 'Please enter your name to begin.' : 'Por favor ingrese su nombre para iniciar la atención.');
      return;
    }
    if (!cleanTelefono) {
      alert(isEn ? 'Please enter your phone or WhatsApp number to contact you.' : 'Por favor ingrese su número de teléfono o WhatsApp para contactarlo.');
      return;
    }

    if (!formaPago) {
      alert(isEn ? 'Please select whether you plan to finance with a bank or purchase in cash (required).' : 'Por favor seleccione si desea financiar con banco o comprar de contado (requisito indispensable).');
      return;
    }

    setIsSubmitting(true);

    try {
      const budgetNum = presupuesto ? Number(presupuesto) : 0;
      const numHab = habitaciones ? parseInt(habitaciones, 10) || 0 : 0;

      // Ejecutar la rutina completa de notificaciones de forma imperceptible (Email + WhatsApp general + CRM)
      const notifResult = await executeInboundNotificationRoutine({
        type: 'QUIERO_COMPRAR',
        clientNombre: cleanNombre,
        clientTelefono: cleanTelefono,
        clientEmail: email.trim() || undefined,
        tipoPropiedad,
        ubicacion: zonaDeseada.trim() || 'Costa Rica',
        presupuesto: budgetNum,
        moneda,
        formaPago,
        habitacionesReq: numHab,
        propertyTitle: prefilledPropertyTitle,
        mensaje: comentarios.trim() || undefined,
      });

      setGeneratedWaUrl(notifResult.agencyWhatsappUrl);
      setIsSuccess(true);
    } catch (err) {
      console.error('Error al capturar datos del comprador:', err);
      alert(isEn ? 'An issue occurred while recording your details. Redirecting to WhatsApp anyway...' : 'Ocurrió un inconveniente al registrar sus datos. Redirigiendo de todos modos a WhatsApp...');
      const targetPhone = agencyPhoneClean || '50670255586';
      window.open(`https://wa.me/${targetPhone}?text=${encodeURIComponent(`Hola, mi nombre es ${cleanNombre} y deseo comprar una propiedad con ${agencyName}.`)}`, '_blank');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 modal-floating-overlay"
      onClick={(e) => {
        // Prevent accidental closes on touch or drag release outside the modal card
        // Users must click the (X) button to exit
      }}
    >
      <div
        className="rounded-2xl max-w-md w-[calc(100vw-1rem)] sm:w-full max-h-[92vh] overflow-y-auto shadow-2xl border relative transition-colors duration-250 modal-floating-card"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="p-3 sm:p-4 flex items-center justify-between sticky top-0 z-10 border-b modal-floating-header"
          style={{
            backgroundColor: 'var(--bg-surface-raised)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 mr-2 modal-title-container">
            <div
              className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--badge-tag-bg)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-primary)',
              }}
            >
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <span className="text-[9px] uppercase font-bold tracking-[0.2em] block truncate max-w-[220px]" style={{ color: 'var(--accent-primary)' }}>
                {agencyName}
              </span>
              <h3 className="font-serif-luxury text-xs sm:text-base font-light truncate" style={{ color: 'var(--text-primary)' }}>
                {isEn ? 'I Want to Buy Property' : 'Quiero Comprar Propiedad'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSafeClose}
            className="modal-close-btn p-1.5 rounded-lg border transition cursor-pointer hover:opacity-80 shrink-0 ml-1.5"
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

        <div className="p-5 space-y-4 text-xs">
          {isSuccess ? (
            <div
              className="border rounded-xl p-5 text-center space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-500">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-serif-luxury text-lg" style={{ color: 'var(--text-primary)' }}>
                {isEn ? 'Information Registered Successfully!' : '¡Datos Registrados con Éxito!'}
              </h4>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? (
                  <>
                    Your contact was automatically registered in our CRM and an alert was sent to the advisory team at <strong style={{ color: 'var(--accent-primary)' }}>{agencyName}</strong>.
                  </>
                ) : (
                  <>
                    Su contacto fue ingresado automáticamente al CRM y se generó la alerta de atención al equipo inmobiliario de <strong style={{ color: 'var(--accent-primary)' }}>{agencyName}</strong>.
                  </>
                )}
              </p>
              <div className="pt-2 flex flex-col gap-2">
                <a
                  href={generatedWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                  <span>{isEn ? 'Open WhatsApp Chat' : 'Abrir Chat de WhatsApp'}</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-3 rounded-xl border text-xs font-medium transition cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {isEn ? 'Close' : 'Cerrar'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Mandatory Notice */}
              <div
                className="p-3 rounded-xl border flex items-start gap-2 text-[11px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--badge-tag-bg)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-primary)',
                }}
              >
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <p>
                  {isEn
                    ? 'To connect with our advisor on WhatsApp, please complete your name and phone number. Your preferences will be saved to present you with matching properties.'
                    : 'Para conectar con nuestro asesor por WhatsApp, complete su nombre y número telefónico. Sus preferencias se registrarán en nuestro sistema para presentarle opciones exactas.'}
                </p>
              </div>

              {/* Obligatory Fields */}
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-medium mb-1 flex items-center justify-between" style={{ color: 'var(--text-secondary)' }}>
                    <span style={{ color: 'var(--text-primary)' }}>
                      {isEn ? 'Full Name' : 'Nombre y Apellido'} <strong className="text-rose-500">*</strong>
                    </span>
                    <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Required' : 'Obligatorio'}
                    </span>
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 absolute left-3 top-3" style={{ color: 'var(--text-secondary)' }} />
                    <input
                      type="text"
                      required
                      placeholder={isEn ? 'E.g.: Alexander Morgan' : 'Ej: Ing. Alejandro Morales'}
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className="w-full border rounded-xl pl-9 pr-3 py-2.5 text-xs outline-none transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1 flex items-center justify-between" style={{ color: 'var(--text-secondary)' }}>
                    <span style={{ color: 'var(--text-primary)' }}>
                      {isEn ? 'Phone / WhatsApp' : 'Teléfono / WhatsApp'} <strong className="text-rose-500">*</strong>
                    </span>
                    <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Required' : 'Obligatorio'}
                    </span>
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 absolute left-3 top-3 text-emerald-500" />
                    <input
                      type="tel"
                      required
                      placeholder="+506 8888-8888"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      className="w-full border rounded-xl pl-9 pr-3 py-2.5 text-xs outline-none font-mono transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Email Address (Optional)' : 'Correo Electrónico (Opcional)'}
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 absolute left-3 top-3" style={{ color: 'var(--text-secondary)' }} />
                    <input
                      type="email"
                      placeholder={isEn ? 'email@example.com' : 'correo@ejemplo.com'}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border rounded-xl pl-9 pr-3 py-2 text-xs outline-none transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Preferences */}
              <div className="pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="text-[10px] uppercase font-bold tracking-wider block" style={{ color: 'var(--accent-primary)' }}>
                  {isEn ? 'Property You Are Looking For' : 'Propiedad que Busca'}
                </span>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Property Type' : 'Tipo de Inmueble'}
                    </label>
                    <select
                      value={tipoPropiedad}
                      onChange={(e) => setTipoPropiedad(e.target.value as any)}
                      className="w-full border rounded-lg p-2 text-xs outline-none cursor-pointer transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="Casa">{isEn ? 'House' : 'Casa'}</option>
                      <option value="Apartamento">{isEn ? 'Apartment' : 'Apartamento'}</option>
                      <option value="Lote">{isEn ? 'Lot / Land' : 'Lote / Terreno'}</option>
                      <option value="Edificio comercial">{isEn ? 'Commercial Building' : 'Edificio Comercial'}</option>
                      <option value="Bodega">{isEn ? 'Warehouse / Industrial' : 'Bodega / Industrial'}</option>
                      <option value="General">{isEn ? 'General / Farm' : 'General / Finca'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Min. Bedrooms' : 'Habitaciones mín.'}
                    </label>
                    <select
                      value={habitaciones}
                      onChange={(e) => setHabitaciones(e.target.value)}
                      className="w-full border rounded-lg p-2 text-xs outline-none cursor-pointer transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="1">{isEn ? '1 or more' : '1 o más'}</option>
                      <option value="2">{isEn ? '2 or more' : '2 o más'}</option>
                      <option value="3">{isEn ? '3 or more' : '3 o más'}</option>
                      <option value="4">{isEn ? '4 or more' : '4 o más'}</option>
                      <option value="5">{isEn ? '5 or more' : '5 o más'}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Desired Area or Canton' : 'Zona o Cantón Deseado'}
                  </label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 absolute left-3 top-2.5" style={{ color: 'var(--accent-primary)' }} />
                    <input
                      type="text"
                      placeholder={isEn ? 'E.g.: Santa Ana, Escazu, Guachipelin, Rohrmoser' : 'Ej: Santa Ana, Escazú, Guachipelín, Rohrmoser'}
                      value={zonaDeseada}
                      onChange={(e) => setZonaDeseada(e.target.value)}
                      className="w-full border rounded-lg pl-8 pr-2.5 py-2 text-xs outline-none transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Maximum Estimated Budget' : 'Presupuesto Máximo Estimado'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <select
                      value={moneda}
                      onChange={(e) => setMoneda(e.target.value as 'USD' | 'CRC')}
                      className="border rounded-lg p-2 text-xs font-bold outline-none cursor-pointer transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <option value="USD">USD ($)</option>
                      <option value="CRC">CRC (₡)</option>
                    </select>
                    <input
                      type="number"
                      placeholder={isEn ? 'E.g.: 350000' : 'Ej: 350000'}
                      value={presupuesto}
                      onChange={(e) => setPresupuesto(e.target.value)}
                      className="col-span-2 border rounded-lg p-2 text-xs outline-none font-mono transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--accent-primary)',
                      }}
                    />
                  </div>
                </div>

                {/* Forma de Adquisición / Pago: INDISPENSABLE para compradores de casa o lote */}
                <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                      <span style={{ color: 'var(--text-primary)' }}>
                        {isEn ? 'How do you plan to purchase? *' : '¿Cómo planea adquirir? *'}
                      </span>
                    </label>
                    <span
                      className="text-[9px] font-semibold px-2 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: 'var(--badge-tag-bg)',
                        color: 'var(--accent-primary)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      {isEn ? 'Required' : 'Indispensable'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label
                      onClick={() => setFormaPago('CONTADO')}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer transition flex items-start gap-2 ${
                        formaPago === 'CONTADO' ? 'ring-1 ring-[var(--accent-primary)]' : ''
                      }`}
                      style={{
                        backgroundColor: formaPago === 'CONTADO' ? 'var(--badge-tag-bg)' : 'var(--bg-main)',
                        borderColor: formaPago === 'CONTADO' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <input
                        type="radio"
                        name="buyer_forma_pago"
                        checked={formaPago === 'CONTADO'}
                        onChange={() => setFormaPago('CONTADO')}
                        className="mt-0.5 text-[var(--accent-primary)] focus:ring-[var(--accent-primary)] cursor-pointer"
                      />
                      <div>
                        <span className="font-bold block text-[11px]">
                          {isEn ? 'Cash Purchase' : 'Comprar de Contado'}
                        </span>
                        <span className="text-[9px] block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Own funds' : 'Fondos propios'}
                        </span>
                      </div>
                    </label>

                    <label
                      onClick={() => setFormaPago('FINANCIAMIENTO_BANCARIO')}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer transition flex items-start gap-2 ${
                        formaPago === 'FINANCIAMIENTO_BANCARIO' ? 'ring-1 ring-[var(--accent-primary)]' : ''
                      }`}
                      style={{
                        backgroundColor: formaPago === 'FINANCIAMIENTO_BANCARIO' ? 'var(--badge-tag-bg)' : 'var(--bg-main)',
                        borderColor: formaPago === 'FINANCIAMIENTO_BANCARIO' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <input
                        type="radio"
                        name="buyer_forma_pago"
                        checked={formaPago === 'FINANCIAMIENTO_BANCARIO'}
                        onChange={() => setFormaPago('FINANCIAMIENTO_BANCARIO')}
                        className="mt-0.5 text-[var(--accent-primary)] focus:ring-[var(--accent-primary)] cursor-pointer"
                      />
                      <div>
                        <span className="font-bold block text-[11px]">
                          {isEn ? 'Bank Financing' : 'Financiar con Banco'}
                        </span>
                        <span className="text-[9px] block" style={{ color: 'var(--text-secondary)' }}>
                          {isEn ? 'Mortgage loan' : 'Crédito hipotecario'}
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Comments or Requirements' : 'Comentario o Requisitos'}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={isEn ? 'Pool, single level, 24/7 security...' : 'Piscina, un solo nivel, seguridad 24/7...'}
                    value={comentarios}
                    onChange={(e) => setComentarios(e.target.value)}
                    className="w-full border rounded-lg p-2 text-xs outline-none resize-none transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full font-bold text-xs py-3 rounded-xl shadow-md flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {isSubmitting ? (
                  <>
                    <Clock className="w-4 h-4 animate-spin" />
                    <span>{isEn ? 'Saving to CRM and connecting...' : 'Guardando en CRM y conectando...'}</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-4 h-4 fill-current" />
                    <span>{isEn ? 'Submit & Open WhatsApp' : 'Enviar y Abrir WhatsApp'}</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
