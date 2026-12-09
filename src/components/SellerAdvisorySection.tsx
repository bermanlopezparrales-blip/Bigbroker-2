import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Send,
  Sparkles,
  ShieldCheck,
  FileCheck2,
  Phone,
  MessageCircle,
  Clock,
  Coins,
  ChevronRight,
  Calculator,
  ArrowRight,
  Layers,
  Scale,
} from 'lucide-react';
import { PropertyCategory } from '../types';
import { submitSellerRequest } from '../services/sellerRequests';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_AGENCY_SERVICES } from '../services/agencySettingsService';
import { getLocalizedService } from '../utils/brandLocalization';
import { executeInboundNotificationRoutine } from '../services/notificationRoutineService';
import { buildWhatsAppUrl, formatWhatsAppPhone } from '../utils/phoneUtils';

interface SellerAdvisorySectionProps {
  onOpenCalculator?: () => void;
}

export const SellerAdvisorySection: React.FC<SellerAdvisorySectionProps> = ({
  onOpenCalculator,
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

  // Servicios Anexos dinámicos (a cotizar)
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(() =>
    availableServices.slice(0, 1).map((s) => s.id)
  );

  // Situación del inmueble
  const [hasWater, setHasWater] = useState(true);
  const [hasPlano, setHasPlano] = useState(true);
  const [sinGravamen, setSinGravamen] = useState(true);
  const [detalles, setDetalles] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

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

      const estadoInmueble = [
        hasWater ? 'Agua confirmada' : null,
        hasPlano ? 'Plano visado' : null,
        sinGravamen ? 'Libre de gravamen' : null,
      ]
        .filter(Boolean)
        .join(', ');

      const fullDetalles = `Servicios Anexos solicitados: ${anexosSeleccionados || 'Ninguno'}. Estado: ${estadoInmueble}. ${
        detalles ? `Notas: ${detalles}` : ''
      }`;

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

      setSubmittedRef(res.refCode);

      // Rutina de notificación (Email a correo general + WhatsApp a general + CRM)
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
        estadoLegal: estadoInmueble,
        mensaje: detalles.trim() || undefined,
      });
    } catch (err) {
      console.error('Error enviando solicitud de propietario:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const operacionTexto =
    modalidadTab === 'ALQUILER'
      ? 'poner en renta mi propiedad'
      : modalidadTab === 'ASESORIA'
      ? 'solicitar asesoría inmobiliaria'
      : 'vender mi propiedad';

  const agencyWaUrl = buildWhatsAppUrl(
    agencyWhatsapp,
    `Hola, deseo ${operacionTexto} con ${agencyName}.\n\nTipo: ${tipoPropiedad}\nUbicación: ${
      ubicacion || 'Por definir'
    }\nPrecio estimado: ${precioEstimado ? `${moneda} ${precioEstimado}` : 'A evaluar en análisis de mercado'}\nMi nombre: ${nombre || 'Propietario'}\nTeléfono WhatsApp: ${telefono || '—'}\nRef Expediente: ${submittedRef || 'SOL-PROPIETARIO'}`
  );

  return (
    <section className="px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 py-10 w-full" id="vender-propiedad">
      {/* Container with Theme Tokens */}
      <div
        className="max-w-5xl mx-auto rounded-2xl border p-5 sm:p-8 relative overflow-hidden shadow-[var(--card-shadow)] transition-colors duration-250"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Glow Accent */}
        <div
          className="absolute -top-16 -right-16 w-36 h-36 rounded-full blur-3xl pointer-events-none opacity-20"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        />

        {/* Header Badge & Title */}
        <div className="mb-4">
          <div
            className="inline-flex items-center gap-1.5 border px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mb-2"
            style={{
              backgroundColor: 'var(--badge-tag-bg)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-primary)',
            }}
          >
            <Sparkles className="w-3 h-3" />
            <span>{isEn ? 'Owner Module' : 'Módulo para Propietarios'}</span>
          </div>

          <h2 className="font-serif-luxury text-2xl font-light leading-tight" style={{ color: 'var(--text-primary)' }}>
            {isEn ? 'Looking to Sell or Need Real Estate Advisory?' : '¿Desea Vender o Requiere Asesoría Inmobiliaria?'}
          </h2>
          
          <p className="text-xs mt-2 font-light leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {isEn ? (
              <>
                Sell your property with the professional backing of <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>{agencyName}</strong>. You can request a Comparative Market Analysis (CMA) to determine an ideal, competitive price and market it to our network of <strong className="font-semibold" style={{ color: 'var(--accent-primary)' }}>over 25+ qualified investors</strong>.
              </>
            ) : (
              <>
                Venda su propiedad con el respaldo profesional de <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>{agencyName}</strong>. Puede solicitar análisis comparativo de mercado (CMA) para determinar un precio vendible o adecuado al mercado y ofrecerlo a nuestra red de <strong className="font-semibold" style={{ color: 'var(--accent-primary)' }}>más de 25+ inversionistas calificados</strong>.
              </>
            )}
          </p>
        </div>

        {/* Banner de Comisión del Servicio Principal (Venta y Alquiler) */}
        <div
          className="p-3.5 border rounded-xl mb-4 space-y-2"
          style={{
            backgroundColor: 'var(--badge-tag-bg)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-semibold text-xs" style={{ color: 'var(--text-primary)' }}>
              {isEn ? 'Transparent Fees & Service Conditions' : 'Condiciones Transparentes de Honorarios & Servicio'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px] leading-relaxed">
            {/* Tarifa Venta */}
            <div
              className={`p-2.5 rounded-lg border transition ${
                modalidadTab === 'VENTA' ? 'ring-1 ring-[var(--accent-primary)]/40 shadow-xs' : ''
              }`}
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: modalidadTab === 'VENTA' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-[10px] uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                  {isEn ? 'In Case of Sale' : 'En caso de Venta'}
                </span>
                {modalidadTab === 'VENTA' && (
                  <span className="text-[9px] px-1.5 py-0.2 rounded font-medium bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                    {isEn ? 'Selected' : 'Seleccionado'}
                  </span>
                )}
              </div>
              <div className="space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? (
                  <>
                    <p>
                      The commission for the promotion and sale service is{' '}
                      <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>5% of the closed sale price</strong>, and on that 5% fee a{' '}
                      <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>13% VAT</strong> is applied{' '}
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
                      <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>5% del valor que se logre vender la propiedad</strong>, y en base a ese 5% del valor que se vende la propiedad se suma un{' '}
                      <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>IVA del 13%</strong>{' '}
                      (pagadero únicamente contra el éxito de la venta formal por parte de la empresa y cierre de la venta).
                    </p>
                    <p className="text-[10px] opacity-90 italic">
                      * Por disposición legal y normativa tributaria, somos recaudadores de IVA obligatoriamente por la actividad que desarrollamos en bienes raíces.
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Tarifa Alquiler */}
            <div
              className={`p-2.5 rounded-lg border transition ${
                modalidadTab === 'ALQUILER' ? 'ring-1 ring-[var(--accent-primary)]/40 shadow-xs' : ''
              }`}
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: modalidadTab === 'ALQUILER' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-[10px] uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                  {isEn ? 'In Case of Rental' : 'En caso de Alquiler'}
                </span>
                {modalidadTab === 'ALQUILER' && (
                  <span className="text-[9px] px-1.5 py-0.2 rounded font-medium bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                    {isEn ? 'Selected' : 'Seleccionado'}
                  </span>
                )}
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>
                {isEn ? (
                  <>
                    The service fee will be the{' '}
                    <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      equivalent of the first month\'s rent
                    </strong>
                    , excluding the security deposit, which is retained and administered by the owner for repairs or warranty.
                  </>
                ) : (
                  <>
                    El costo del servicio será el{' '}
                    <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      equivalente del monto al primer mes de alquiler
                    </strong>
                    , exceptuando el monto de depósito, el cual será el monto a administrar en poder del propietario para reparaciones o garantía.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Modalidad Selection Tabs */}
        <div
          className="flex border p-1 rounded-xl mb-4 text-xs"
          style={{
            backgroundColor: 'var(--bg-main)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {[
            { id: 'VENTA', label: isEn ? 'Want to Sell' : 'Quiero Vender' },
            { id: 'ALQUILER', label: isEn ? 'Put up for Rent' : 'Poner en Alquiler' },
            { id: 'ASESORIA', label: isEn ? 'Real Estate Advisory' : 'Asesoría Inmobiliaria' },
          ].map((tab) => {
            const isActive = modalidadTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setModalidadTab(tab.id as any)}
                className="flex-1 py-2 text-[11px] font-semibold rounded-lg transition cursor-pointer"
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
          /* Success Screen */
          <div
            className="border rounded-xl p-5 text-center space-y-4 animate-in fade-in duration-300"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-500">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div>
              <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-emerald-500 block">
                {isEn ? 'Request Received Successfully' : 'Solicitud Recibida con Éxito'}
              </span>
              <h3 className="font-serif-luxury text-xl font-light mt-0.5" style={{ color: 'var(--text-primary)' }}>
                {isEn ? 'File / Ref:' : 'Expediente:'} {submittedRef}
              </h3>
              <p className="text-xs font-light mt-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? (
                  <>
                    The advisory team at <strong style={{ color: 'var(--text-primary)' }}>{agencyName}</strong> will review your property to structure a market analysis and present it to our network of qualified investors.
                  </>
                ) : (
                  <>
                    El equipo de asesores de <strong style={{ color: 'var(--text-primary)' }}>{agencyName}</strong> revisará su propiedad para estructurar el análisis de mercado y presentarla a nuestra red de inversionistas.
                  </>
                )}
              </p>
            </div>

            {/* Direct WhatsApp button */}
            <div className="pt-2">
              <a
                href={agencyWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-xl font-semibold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <MessageCircle className="w-4 h-4 fill-current" />
                <span>{isEn ? `Contact ${agencyName}` : `Contactar a ${agencyName}`}</span>
              </a>
            </div>

            <button
              type="button"
              onClick={() => {
                setSubmittedRef(null);
                setDetalles('');
                setPrecioEstimado('');
              }}
              className="text-[11px] underline cursor-pointer pt-2 block mx-auto hover:opacity-80"
              style={{ color: 'var(--text-secondary)' }}
            >
              {isEn ? 'Register another property' : 'Registrar otra propiedad'}
            </button>
          </div>
        ) : (
          /* Interactive Owner Form */
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            {/* 1. Contact Details */}
            <div
              className="border p-3 rounded-xl space-y-2.5"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="text-[10px] uppercase tracking-[0.2em] font-semibold block" style={{ color: 'var(--accent-primary)' }}>
                {isEn ? '1. Owner Information' : '1. Datos del Propietario'}
              </span>

              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Full Name *' : 'Nombre Completo *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isEn ? 'E.g.: John Doe' : 'Ej: Ing. Mario Castro Fallas'}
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
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Phone / WhatsApp *' : 'Teléfono / WhatsApp *'}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+506 8888-8888"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full border rounded-lg p-2.5 text-xs outline-none transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                <div>
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Email Address' : 'Correo Electrónico'}
                  </label>
                  <input
                    type="email"
                    placeholder={isEn ? 'owner@email.com' : 'propietario@correo.com'}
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
            </div>

            {/* 2. Characteristics */}
            <div
              className="border p-3 rounded-xl space-y-2.5"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="text-[10px] uppercase tracking-[0.2em] font-semibold block" style={{ color: 'var(--accent-primary)' }}>
                {isEn ? '2. Property Information' : '2. Datos de la Propiedad'}
              </span>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Category *' : 'Categoría *'}
                  </label>
                  <select
                    value={tipoPropiedad}
                    onChange={(e) => setTipoPropiedad(e.target.value as any)}
                    className="w-full border rounded-lg p-2.5 text-xs outline-none transition cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <optgroup label={isEn ? '── Residential ──' : '── Residencial ──'}>
                      <option value="Casa">{isEn ? 'Single Family Home' : 'Casa Individual'}</option>
                      <option value="Casas de lujo">{isEn ? 'Luxury / Designer Home' : 'Casa de Lujo / Autor'}</option>
                      <option value="Apartamento">{isEn ? 'Apartment / Condo' : 'Apartamento'}</option>
                      <option value="Villa">{isEn ? 'Villa' : 'Villa'}</option>
                    </optgroup>
                    <optgroup label={isEn ? '── Lots & Land ──' : '── Lotes y Terrenos ──'}>
                      <option value="Lote residencial">{isEn ? 'Residential Lot' : 'Lote Residencial Abierto'}</option>
                      <option value="Lote en condominio">{isEn ? 'Gated Community Lot' : 'Lote en Condominio'}</option>
                      <option value="Lote rural">{isEn ? 'Rural Land / Farm' : 'Lote Rural / Finca'}</option>
                      <option value="Lote de playa">{isEn ? 'Beachfront / Coastal Lot' : 'Lote de Playa / Costa'}</option>
                    </optgroup>
                    <optgroup label={isEn ? '── Commercial & Industrial ──' : '── Comercial & Industrial ──'}>
                      <option value="Edificio comercial">{isEn ? 'Commercial Building' : 'Edificio Comercial'}</option>
                      <option value="Bodegas industriales">{isEn ? 'Industrial Warehouse' : 'Bodega Industrial'}</option>
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Location / Canton *' : 'Ubicación / Cantón *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={isEn ? 'E.g.: Santa Ana, Escazu, Guanacaste' : 'Ej: Santa Ana, Escazú, Guanacaste'}
                    value={ubicacion}
                    onChange={(e) => setUbicacion(e.target.value)}
                    className="w-full border rounded-lg p-2.5 text-xs outline-none transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

              {/* Price estimation with USD / CRC switch */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {modalidadTab === 'ALQUILER'
                      ? (isEn ? 'Estimated Monthly Rent' : 'Renta Mensual Estimada')
                      : (isEn ? 'Target / Asking Price' : 'Precio Pretendido o Estimado')}
                  </label>
                  <div
                    className="flex border rounded-lg p-0.5 text-[10px]"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setMoneda('USD')}
                      className="px-2 py-0.5 rounded font-bold transition cursor-pointer"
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
                      className="px-2 py-0.5 rounded font-bold transition cursor-pointer"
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
                  placeholder={moneda === 'USD' ? (isEn ? 'E.g.: 350000' : 'Ej: 350000') : (isEn ? 'E.g.: 180000000' : 'Ej: 180000000')}
                  value={precioEstimado}
                  onChange={(e) => setPrecioEstimado(e.target.value)}
                  className="w-full border rounded-lg p-2.5 text-xs font-mono font-bold outline-none transition"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Lot Area (m²)' : 'Terreno (m²)'}
                  </label>
                  <input
                    type="number"
                    placeholder={isEn ? 'E.g.: 650' : 'Ej: 650'}
                    value={areaM2}
                    onChange={(e) => setAreaM2(e.target.value)}
                    className="w-full border rounded-lg p-2 text-xs outline-none transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                <div>
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Construction (m²)' : 'Construcción (m²)'}
                  </label>
                  <input
                    type="number"
                    placeholder={isEn ? 'E.g.: 300 (0 if land only)' : 'Ej: 300 (0 si es lote)'}
                    value={construccionM2}
                    onChange={(e) => setConstruccionM2(e.target.value)}
                    className="w-full border rounded-lg p-2 text-xs outline-none transition"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* 3. SERVICIOS ANEXOS DINÁMICOS DESDE CRM (CON COSTOS A COTIZAR) */}
            {availableServices.length > 0 && (
              <div
                className="border p-3.5 rounded-xl space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-surface-raised)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.2em] font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent-primary)' }}>
                    <Layers className="w-3.5 h-3.5" />
                    {isEn ? '3. Optional Additional Services (Quotes Upon Request)' : '3. Servicios Anexos Opcionales (Costos a Cotizar)'}
                  </span>
                  <span
                    className="text-[9px] px-1.5 py-0.5 rounded font-mono border"
                    style={{
                      backgroundColor: 'var(--badge-tag-bg)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    {isEn ? 'Optional' : 'Opcionales'}
                  </span>
                </div>
                <p className="text-[10px] leading-tight" style={{ color: 'var(--text-secondary)' }}>
                  {isEn
                    ? 'Select any additional services you wish to quote to prepare and optimize marketing for your property:'
                    : 'Seleccione los servicios anexos que desea cotizar para preparar y optimizar la comercialización de su inmueble:'}
                </p>

                <div className="space-y-2 pt-1">
                  {availableServices.map((srv) => {
                    const localizedSrv = getLocalizedService(srv, language);
                    return (
                      <label
                        key={srv.id}
                        className="flex items-start gap-2 text-[11px] cursor-pointer p-2 rounded-lg border transition hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--bg-main)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedServiceIds.includes(srv.id)}
                          onChange={() => toggleService(srv.id)}
                          className="mt-0.5 rounded cursor-pointer"
                          style={{ accentColor: 'var(--accent-primary)' }}
                        />
                        <div>
                          <span className="font-medium block" style={{ color: 'var(--text-primary)' }}>{localizedSrv.name}</span>
                          {localizedSrv.description && (
                            <span className="text-[10px] block leading-relaxed mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                              {localizedSrv.description}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="pt-1">
                  <label className="block text-[10px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? 'Notes or additional requirements' : 'Notas o requerimientos adicionales'}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={isEn ? 'Details regarding condition, liens, or specific questions...' : 'Detalles sobre estado de conservación, gravámenes actuales o dudas...'}
                    value={detalles}
                    onChange={(e) => setDetalles(e.target.value)}
                    className="w-full border rounded-lg p-2 text-xs outline-none transition resize-none"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full font-bold text-xs py-3.5 rounded-xl shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer disabled:opacity-50 hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
              id="btn-enviar-solicitud-vender"
            >
              {isSubmitting ? (
                <>
                  <Clock className="w-4 h-4 animate-spin" />
                  <span>{isEn ? 'Processing request...' : 'Procesando solicitud...'}</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>{isEn ? `Request Advisory / Sell with ${agencyName}` : `Solicitar Asesoría / Vender con ${agencyName}`}</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* RESPALDO PROFESIONAL GENERAL EN FOOTER DE SECCIÓN */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        <div className="mt-4 pt-4 border-t space-y-2 text-[10px]" style={{ borderColor: 'var(--border-subtle)' }}>
          <div
            className="p-2.5 rounded-xl border flex items-center justify-center text-center gap-2 max-w-3xl mx-auto"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Scale className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
            <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {isEn ? (
                <>
                  <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>Professional backing and real estate advisory</strong> by{' '}
                  <span style={{ color: 'var(--accent-primary)' }}>{agencyName}</span> with{' '}
                  <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>legal and notarial support</strong>.
                </>
              ) : (
                <>
                  <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>Respaldo profesional y asesoría inmobiliaria</strong> por{' '}
                  <span style={{ color: 'var(--accent-primary)' }}>{agencyName}</span> con{' '}
                  <strong className="font-medium" style={{ color: 'var(--text-primary)' }}>acompañamiento legal y notarial</strong>.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center text-center text-[10px] gap-x-6 gap-y-1.5 px-1 max-w-3xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
            {isEn ? (
              <>
                <span>• Sale: 5% commission on closed property sale value + 13% VAT on the 5% (payable solely upon successful closing). Required VAT collectors.</span>
                <span>• Rental: Equivalent to 1st month rent (security deposit held by owner).</span>
              </>
            ) : (
              <>
                <span>• Venta: Comisión del 5% del valor que se logre vender la propiedad + IVA del 13% sobre el 5% (pagadero únicamente contra el éxito y cierre formal). Recaudadores de IVA obligatoriamente por actividad en bienes raíces.</span>
                <span>• Alquiler: Costo equivalente al 1er mes de alquiler (depósito en garantía en poder del propietario)</span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
