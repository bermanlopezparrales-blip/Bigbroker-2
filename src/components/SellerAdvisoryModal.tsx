import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Building2,
  CheckCircle2,
  Send,
  MessageCircle,
  Clock,
  ShieldCheck,
  Coins,
  Layers,
  Scale,
} from 'lucide-react';
import { PropertyCategory } from '../types';
import { submitSellerRequest } from '../services/sellerRequests';
import { trackCaptationInquiry, trackCaptationVisitor } from '../services/analytics';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_AGENCY_SERVICES } from '../services/agencySettingsService';
import { getLocalizedService } from '../utils/brandLocalization';
import { executeInboundNotificationRoutine } from '../services/notificationRoutineService';
import { buildWhatsAppUrl, formatWhatsAppPhone } from '../utils/phoneUtils';

interface SellerAdvisoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SellerAdvisoryModal: React.FC<SellerAdvisoryModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const { settings } = useAgencySettings();
  const agencyName = settings?.agencyName || 'Inmobiliaria & Bienes Raíces';
  const agencyWhatsapp = (settings?.generalWhatsapp || '50670255586').replace(/\D/g, '');

  const availableServices = (
    settings?.customServices && settings.customServices.length > 0
      ? settings.customServices
      : DEFAULT_AGENCY_SERVICES
  ).filter((s) => s.enabled);

  const [modalidadTab, setModalidadTab] = useState<'VENTA' | 'ALQUILER' | 'ASESORIA'>('VENTA');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [tipoPropiedad, setTipoPropiedad] = useState<PropertyCategory>('Casa');
  const [ubicacion, setUbicacion] = useState('');
  const [precioEstimado, setPrecioEstimado] = useState<string>('');
  const [moneda, setMoneda] = useState<'USD' | 'CRC'>('USD');
  const [areaM2, setAreaM2] = useState<string>('');
  const [construccionM2, setConstruccionM2] = useState<string>('');

  // Servicios Anexos dinámicos a cotizar
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(() =>
    availableServices.slice(0, 1).map((s) => s.id)
  );
  const [detalles, setDetalles] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const isDirty = Boolean(nombre || telefono || email || detalles || precioEstimado || ubicacion);

  const handleSafeClose = () => {
    if (isDirty && !submittedRef) {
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

  const toggleService = (srvId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(srvId) ? prev.filter((id) => id !== srvId) : [...prev, srvId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !telefono.trim()) return;

    setIsSubmitting(true);
    try {
      const selectedServicesList = availableServices
        .filter((s) => selectedServiceIds.includes(s.id))
        .map((s) => s.name);

      const anexosSeleccionados = selectedServicesList.join(', ');
      const fullDetalles = `Servicios Anexos: ${anexosSeleccionados || 'Ninguno'}. ${detalles ? `Notas: ${detalles}` : ''}`;

      const normalizedPhone = formatWhatsAppPhone(telefono.trim()) || telefono.trim();

      const res = await submitSellerRequest({
        nombre: nombre.trim(),
        telefono: normalizedPhone,
        email: email.trim(),
        tipoPropiedad,
        modalidad: modalidadTab,
        ubicacion: ubicacion.trim() || 'Costa Rica',
        precioEstimado: precioEstimado ? Number(precioEstimado) : undefined,
        moneda,
        areaM2: areaM2 ? Number(areaM2) : undefined,
        construccionM2: construccionM2 ? Number(construccionM2) : undefined,
        requiereAvaluo: selectedServiceIds.includes('avaluo'),
        estadoLegal: fullDetalles,
        detalles: fullDetalles,
      });

      trackCaptationInquiry(`${nombre.trim()} (${tipoPropiedad} en ${ubicacion.trim() || 'CR'})`);
      setSubmittedRef(res.refCode);

      // Ejecutar la rutina completa de notificaciones (Email a correo general + WhatsApp a general + CRM)
      const inboundType =
        modalidadTab === 'VENTA'
          ? 'QUIERO_VENDER'
          : modalidadTab === 'ALQUILER'
          ? 'QUIERO_RENTAR'
          : 'ASESORIA_INMOBILIARIA';

      const notifResult = await executeInboundNotificationRoutine({
        type: inboundType,
        clientNombre: nombre.trim(),
        clientTelefono: normalizedPhone,
        clientEmail: email.trim() || undefined,
        tipoPropiedad,
        modalidad:
          modalidadTab === 'VENTA'
            ? 'Quiero Vender'
            : modalidadTab === 'ALQUILER'
            ? 'Poner en Renta'
            : 'Asesoría Inmobiliaria',
        ubicacion: ubicacion.trim() || 'Costa Rica',
        presupuesto: precioEstimado ? Number(precioEstimado) : undefined,
        moneda,
        areaM2: areaM2 ? Number(areaM2) : undefined,
        construccionM2: construccionM2 ? Number(construccionM2) : undefined,
        serviciosAnexos: selectedServicesList,
        estadoLegal: fullDetalles,
        mensaje: detalles.trim() || undefined,
      });
    } catch (err) {
      console.error('Error enviando solicitud en modal:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const operacionTextoModal =
    modalidadTab === 'ALQUILER'
      ? 'poner en renta mi propiedad'
      : modalidadTab === 'ASESORIA'
      ? 'solicitar asesoría inmobiliaria'
      : 'vender mi propiedad';

  const agencyWaUrl = buildWhatsAppUrl(
    agencyWhatsapp,
    `Hola, deseo ${operacionTextoModal} con ${agencyName}.\n\nTipo: ${tipoPropiedad}\nUbicación: ${
      ubicacion || 'Por definir'
    }\nPrecio estimado: ${precioEstimado ? `${moneda} ${precioEstimado}` : 'A evaluar en análisis de mercado'}\nMi nombre: ${nombre || 'Propietario'}\nTeléfono WhatsApp: ${telefono || '—'}\nRef Expediente: ${submittedRef || 'SOL-PROPIETARIO'}`
  );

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
        {/* Sticky Header */}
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
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <span className="text-[9px] uppercase font-bold tracking-[0.2em] block truncate max-w-[200px]" style={{ color: 'var(--accent-primary)' }}>
                {agencyName}
              </span>
              <h3 className="font-serif-luxury text-xs sm:text-base font-light truncate" style={{ color: 'var(--text-primary)' }}>
                {isEn ? 'Owner Module' : 'Módulo para Propietarios'}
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

        <div className="p-4 space-y-3.5">
          {/* Description */}
          <div
            className="p-3 border rounded-xl text-xs leading-relaxed font-light"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {isEn ? (
              <>
                Manage the sale or rental of your property with professional backing from <strong style={{ color: 'var(--text-primary)' }}>{agencyName}</strong>. Strategically promote your asset before our network of <strong style={{ color: 'var(--accent-primary)' }}>over 25+ qualified investors</strong>.
              </>
            ) : (
              <>
                Gestione la venta o alquiler de su propiedad con el respaldo profesional de <strong style={{ color: 'var(--text-primary)' }}>{agencyName}</strong>. Promueva su inmueble de manera estratégica ante nuestra red de <strong style={{ color: 'var(--accent-primary)' }}>más de 25+ inversionistas calificados</strong>.
              </>
            )}
          </div>

          {/* Commission Note */}
          <div
            className="p-3 border rounded-xl space-y-1.5 text-[11px]"
            style={{
              backgroundColor: 'var(--badge-tag-bg)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--badge-tag-text)',
            }}
          >
            <div className="flex items-center gap-1.5 font-semibold text-[10px] uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Service Conditions:' : 'Condiciones del Servicio:'}</span>
            </div>
            {modalidadTab === 'ALQUILER' ? (
              <p className="leading-relaxed">
                {isEn ? (
                  <>
                    For rentals, the service fee will be the{' '}
                    <strong style={{ color: 'var(--accent-primary)' }}>equivalent of the first month\'s rent</strong>, excluding the security deposit, which remains managed by the owner for warranty or repairs.
                  </>
                ) : (
                  <>
                    En caso de alquiler, el costo del servicio será el{' '}
                    <strong style={{ color: 'var(--accent-primary)' }}>equivalente del monto al primer mes de alquiler</strong>, exceptuando el monto de depósito, el cual será el monto a administrar en poder del propietario para reparaciones o garantía.
                  </>
                )}
              </p>
            ) : modalidadTab === 'VENTA' ? (
              <div className="space-y-1.5 leading-relaxed">
                {isEn ? (
                  <>
                    <p>
                      The commission for promoting and selling the property is{' '}
                      <strong style={{ color: 'var(--accent-primary)' }}>5% of the final sale price</strong>, and on that 5% fee a{' '}
                      <strong style={{ color: 'var(--accent-primary)' }}>13% VAT</strong> is added{' '}
                      (payable solely upon successful formal closing and deed signature by the agency).
                    </p>
                    <p className="text-[10px] opacity-90 italic">
                      * By legal and tax regulation, we are mandatory VAT withholding agents for real estate brokerage activities.
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      La comisión por el servicio de promoción y venta de la propiedad es del{' '}
                      <strong style={{ color: 'var(--accent-primary)' }}>5% del valor que se logre vender la propiedad</strong>, y en base a ese 5% del valor que se vende la propiedad se suma un{' '}
                      <strong style={{ color: 'var(--accent-primary)' }}>IVA del 13%</strong>{' '}
                      (pagadero únicamente contra el éxito de la venta formal por parte de la empresa y cierre de la venta).
                    </p>
                    <p className="text-[10px] opacity-90 italic">
                      * Por disposición legal y normativa tributaria, somos recaudadores de IVA obligatoriamente por la actividad que desarrollamos en bienes raíces.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-1.5 leading-relaxed">
                {isEn ? (
                  <>
                    <p>
                      • <strong>Sale:</strong> 5% commission on final closed sale price + 13% VAT on that 5% (payable solely upon successful formal closing). Mandatory VAT withholding agent.
                    </p>
                    <p>
                      • <strong>Rental:</strong> Equivalent to the first month\'s rent (excluding the security deposit held by the owner).
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      • <strong>Venta:</strong> Comisión por el servicio del 5% del valor que se logre vender la propiedad + IVA del 13% sobre dicho 5% (pagadero únicamente contra el éxito y cierre formal de la venta). Somos recaudadores de IVA obligatoriamente por la actividad que desarrollamos en bienes raíces.
                    </p>
                    <p>
                      • <strong>Alquiler:</strong> Equivalente del monto al primer mes de alquiler (exceptuando el depósito administrado por el propietario).
                    </p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Modalidad Selection Tabs */}
          <div
            className="flex p-1 rounded-xl text-xs border"
            style={{
              backgroundColor: 'var(--bg-main)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {[
              { id: 'VENTA', label: isEn ? 'Want to Sell' : 'Quiero Vender' },
              { id: 'ALQUILER', label: isEn ? 'Put up for Rent' : 'Poner en Renta' },
              { id: 'ASESORIA', label: isEn ? 'Real Estate Advisory' : 'Asesoría Inmobiliaria' },
            ].map((tab) => {
              const isActive = modalidadTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModalidadTab(tab.id as any)}
                  className="flex-1 py-1.5 text-[11px] font-semibold rounded-lg transition cursor-pointer"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-primary)' : 'transparent',
                    color: isActive ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {submittedRef ? (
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
                {isEn ? 'Request Registered' : 'Solicitud Registrada'}
              </h4>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'File / Ref:' : 'Expediente:'} <strong className="font-mono" style={{ color: 'var(--accent-primary)' }}>{submittedRef}</strong>. {isEn ? `Our advisory team at ${agencyName} will contact you shortly.` : `Nuestro equipo de asesores de ${agencyName} se pondrá en contacto a la brevedad.`}
              </p>
              <a
                href={agencyWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-md transition hover:opacity-90 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <MessageCircle className="w-4 h-4 fill-current" />
                <span>{isEn ? `Contact ${agencyName}` : `Contactar a ${agencyName}`}</span>
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="space-y-2">
                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Full Name *' : 'Nombre Completo *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={isEn ? 'E.g.: Jane Doe' : 'Ej: Licda. María Gómez'}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full border rounded-lg p-2.5 text-xs outline-none transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Phone / WhatsApp *' : 'Teléfono / WhatsApp *'}
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+506 8888-8888"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      className="w-full border rounded-lg p-2.5 text-xs outline-none transition font-mono"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Email Address' : 'Correo Electrónico'}
                    </label>
                    <input
                      type="email"
                      placeholder={isEn ? 'email@example.com' : 'correo@ejemplo.com'}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border rounded-lg p-2.5 text-xs outline-none transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Property Type *' : 'Tipo de Propiedad *'}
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
                      <option value="Casa">{isEn ? 'Single Family Home' : 'Casa'}</option>
                      <option value="Casas de lujo">{isEn ? 'Luxury Home' : 'Casa de Lujo'}</option>
                      <option value="Apartamento">{isEn ? 'Apartment' : 'Apartamento'}</option>
                      <option value="Lote residencial">{isEn ? 'Residential Lot' : 'Lote Residencial'}</option>
                      <option value="Lote en condominio">{isEn ? 'Gated Lot' : 'Lote en Condominio'}</option>
                      <option value="Lote rural">{isEn ? 'Rural Land / Farm' : 'Lote Rural / Finca'}</option>
                      <option value="Lote de playa">{isEn ? 'Beach Lot' : 'Lote de Playa'}</option>
                      <option value="Edificio comercial">{isEn ? 'Commercial Building' : 'Edificio Comercial'}</option>
                      <option value="Bodegas industriales">{isEn ? 'Industrial Warehouse' : 'Bodega Industrial'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {isEn ? 'Location / Canton *' : 'Ubicación / Cantón *'}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={isEn ? 'E.g.: Escazu, Guanacaste' : 'Ej: Escazú, Guanacaste'}
                      value={ubicacion}
                      onChange={(e) => setUbicacion(e.target.value)}
                      className="w-full border rounded-lg p-2 text-xs outline-none transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      {modalidadTab === 'ALQUILER'
                        ? (isEn ? 'Estimated Monthly Rent' : 'Renta Mensual Estimada')
                        : (isEn ? 'Target / Asking Price' : 'Precio Pretendido o Estimado')}
                    </label>
                    <div
                      className="flex border rounded-lg p-0.5 text-[9px]"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setMoneda('USD')}
                        className="px-1.5 py-0.5 rounded font-bold transition"
                        style={{
                          backgroundColor: moneda === 'USD' ? 'var(--accent-primary)' : 'transparent',
                          color: moneda === 'USD' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        }}
                      >
                        USD $
                      </button>
                      <button
                        type="button"
                        onClick={() => setMoneda('CRC')}
                        className="px-1.5 py-0.5 rounded font-bold transition"
                        style={{
                          backgroundColor: moneda === 'CRC' ? 'var(--accent-primary)' : 'transparent',
                          color: moneda === 'CRC' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        }}
                      >
                        CRC ₡
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    placeholder={moneda === 'USD' ? (isEn ? 'E.g.: 320000' : 'Ej: 320000') : (isEn ? 'E.g.: 165000000' : 'Ej: 165000000')}
                    value={precioEstimado}
                    onChange={(e) => setPrecioEstimado(e.target.value)}
                    className="w-full border rounded-lg p-2 text-xs font-mono font-bold outline-none transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  />
                </div>

                {/* Servicios Anexos Dinámicos desde CRM (Costos a Cotizar) */}
                {availableServices.length > 0 && (
                  <div
                    className="p-3 border rounded-xl space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface-raised)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-semibold flex items-center gap-1" style={{ color: 'var(--accent-primary)' }}>
                        <Layers className="w-3 h-3" />
                        {isEn ? 'Optional Additional Services:' : 'Servicios Anexos Opcionales:'}
                      </span>
                      <span className="text-[9px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                        {isEn ? 'Upon Request' : 'A cotizar'}
                      </span>
                    </div>
                    <div className="space-y-1.5 pt-0.5">
                      {availableServices.map((srv) => {
                        const localizedSrv = getLocalizedService(srv, language);
                        return (
                          <label
                            key={srv.id}
                            className="flex items-start gap-2 text-[11px] cursor-pointer p-1.5 rounded transition hover:opacity-80"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            <input
                              type="checkbox"
                              checked={selectedServiceIds.includes(srv.id)}
                              onChange={() => toggleService(srv.id)}
                              className="mt-0.5 rounded"
                            />
                            <div>
                              <span className="font-medium block leading-tight" style={{ color: 'var(--text-primary)' }}>{localizedSrv.name}</span>
                              {localizedSrv.description && (
                                <span className="text-[10px] block leading-tight mt-0.5" style={{ color: 'var(--text-secondary)' }}>{localizedSrv.description}</span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Additional notes' : 'Notas adicionales'}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={isEn ? 'Details regarding sizes, liens or amenities...' : 'Detalles sobre medidas, gravámenes o amenidades...'}
                    value={detalles}
                    onChange={(e) => setDetalles(e.target.value)}
                    className="w-full border rounded-lg p-2 text-xs outline-none resize-none transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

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
                    <span>{isEn ? 'Sending...' : 'Enviando...'}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{isEn ? `Request Advisory with ${agencyName}` : `Solicitar Asesoría con ${agencyName}`}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Footer Backing Text */}
          <div className="pt-2 border-t flex items-start gap-2 text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            <Scale className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
            <p>
              {isEn ? (
                <>
                  Professional backing by <strong style={{ color: 'var(--text-primary)' }}>{agencyName}</strong> with comprehensive legal counsel.
                </>
              ) : (
                <>
                  Respaldo profesional por <strong style={{ color: 'var(--text-primary)' }}>{agencyName}</strong> y acompañamiento jurídico integral.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
