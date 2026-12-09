import React, { useState, useEffect } from 'react';
import {
  X,
  Send,
  User,
  Phone,
  Building,
  CheckCircle2,
  DollarSign,
  MapPin,
  FileText,
  Search,
  MessageCircle,
  Sparkles,
  BedDouble,
  Bath,
  Maximize2,
  Users,
} from 'lucide-react';
import { ClientRecord, ClientWhatsAppLog } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';

interface SendRequirementModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: ClientRecord | null;
  advisorsInCrm: ClientRecord[];
  onRecordDispatch: (client: ClientRecord, log: ClientWhatsAppLog) => void;
}

// Catálogo pre-cargado de asesores y corredores aliados reconocidos en Costa Rica
const PRELOADED_ADVISORS = [
  {
    id: 'adv-01',
    nombre: 'Lic. Carlos Arguedas Calderón',
    empresa: 'Broker Colega / Alianza MLS',
    telefono: '+506 8722-6655',
    especialidad: 'Comercial & Residencial Escazú / Rohrmoser',
  },
  {
    id: 'adv-02',
    nombre: 'Licda. Marianela Soto Quesada',
    empresa: 'ReMax Platinum Costa Rica',
    telefono: '+506 8388-9933',
    especialidad: 'Residencial Condominios Santa Ana / Guachipelín',
  },
  {
    id: 'adv-03',
    nombre: 'Ing. David Castro Valverde',
    empresa: 'Century 21 Costa Rica',
    telefono: '+506 8844-1122',
    especialidad: 'Lotes, Terrenos & Desarrollo Valle Central',
  },
  {
    id: 'adv-04',
    nombre: 'Lic. Roberto Monge Pardo',
    empresa: 'Monge & Asociados MLS',
    telefono: '+506 8911-3344',
    especialidad: 'Casas de Lujo & Residencias Premium',
  },
];

export const SendRequirementModal: React.FC<SendRequirementModalProps> = ({
  isOpen,
  onClose,
  client,
  advisorsInCrm,
  onRecordDispatch,
}) => {
  const { settings } = useAgencySettings();
  const agencyName = settings?.agencyName || 'Agencia Inmobiliaria';
  const primaryAdvisor = settings?.agents?.[0]?.name || 'Director Inmobiliario';
  const agencyPhone = settings?.generalWhatsapp || settings?.agents?.[0]?.phoneWhatsapp || '+506 7025-5586';

  // Modos de selección de asesor
  const [advisorMode, setAdvisorMode] = useState<'catalog' | 'manual'>('catalog');
  
  // Asesor seleccionado del catálogo
  const [selectedAdvisorId, setSelectedAdvisorId] = useState<string>(PRELOADED_ADVISORS[0].id);
  
  // Asesor manual (no en catálogo)
  const [manualAdvisorNombre, setManualAdvisorNombre] = useState('');
  const [manualAdvisorTelefono, setManualAdvisorTelefono] = useState('');
  const [manualAdvisorEmpresa, setManualAdvisorEmpresa] = useState('');

  // Personalización del mensaje y datos del requerimiento
  const [clientDisplayName, setClientDisplayName] = useState(client?.nombre || '');
  const [presupuestoOverride, setPresupuestoOverride] = useState(
    client?.presupuesto ? `$${client.presupuesto.toLocaleString()} USD` : '$450,000 USD'
  );
  const [seguimientoTecnico, setSeguimientoTecnico] = useState(
    client?.notas || 'Cliente pre-calificado bancariamente con prima disponible. Listo para visitar opciones esta misma semana.'
  );
  const [customNote, setCustomNote] = useState('');
  const [sentSuccess, setSentSuccess] = useState(false);

  useEffect(() => {
    if (client) {
      setClientDisplayName(client.nombre || '');
      setPresupuestoOverride(client.presupuesto ? `$${client.presupuesto.toLocaleString()} USD` : '$450,000 USD');
      setSeguimientoTecnico(client.notas || 'Cliente pre-calificado bancariamente con prima disponible. Listo para visitar opciones esta misma semana.');
    }
  }, [client]);

  // Combinar asesores de CRM + Catálogo de Alianzas
  const safeAdvisorsInCrm = advisorsInCrm || [];
  const combinedAdvisors = [
    ...safeAdvisorsInCrm.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      empresa: c.empresaAsesor || 'Asesor Inmobiliario CRM',
      telefono: c.telefono,
      especialidad: c.zonaDeseada ? `Zona: ${c.zonaDeseada}` : 'Corredor Aliado',
    })),
    ...PRELOADED_ADVISORS.filter(
      (pa) => !safeAdvisorsInCrm.some((c) => c.telefono.replace(/\D/g, '') === pa.telefono.replace(/\D/g, ''))
    ),
  ];

  // Resolver asesor activo
  const activeAdvisor = combinedAdvisors.find((a) => a.id === selectedAdvisorId) || combinedAdvisors[0];

  const targetName = advisorMode === 'catalog' ? activeAdvisor?.nombre : manualAdvisorNombre.trim() || 'Estimado Colega';
  const targetPhone = advisorMode === 'catalog' ? activeAdvisor?.telefono : manualAdvisorTelefono.trim();
  const targetEmpresa = advisorMode === 'catalog' ? activeAdvisor?.empresa : manualAdvisorEmpresa.trim();

  // Generar mensaje formal para WhatsApp
  const generateMessage = () => {
    return `Estimado(a) *${targetName}*${targetEmpresa ? ` (${targetEmpresa})` : ''}, le saluda *${primaryAdvisor}*, de *${agencyName}*.

Le contacto para compartirle el *REQUERIMIENTO TÉCNICO & FINANCIERO* de nuestro cliente en búsqueda activa, para coordinar co-corretaje en alianza (Comisión 50/50):

👤 *Cliente:* ${clientDisplayName}
🎯 *Tipo de Inmueble:* ${client.tipoPropiedad || 'Propiedad Residencial'}
📍 *Zona de Interés:* ${client.zonaDeseada || 'Santa Ana / Escazú / Valle Central'}
💰 *Presupuesto Aprobado:* ${presupuestoOverride}
${client.habitacionesReq ? `🛏️ *Habitaciones:* ${client.habitacionesReq}+` : ''}
${client.banosReq ? `🚿 *Baños:* ${client.banosReq}+` : ''}
${client.areaTerrenoMinM2 ? `📐 *Terreno Mínimo:* ${client.areaTerrenoMinM2} m²` : ''}
${client.usoSueloReq ? `📋 *Uso de Suelo:* ${client.usoSueloReq}` : ''}

📌 *Seguimiento Técnico:*
${seguimientoTecnico}

${customNote ? `💬 *Nota Adicional:* ${customNote}\n` : ''}¿Cuenta en su inventario directo o en captación con alguna propiedad que cumpla con estos parámetros para coordinar visita formal?

Quedo a su disposición.
*${primaryAdvisor}* | ${agencyName}
📞 ${agencyPhone}`;
  };

  const handleSendWhatsApp = () => {
    const cleanPhone = targetPhone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      alert('Por favor ingrese un número de teléfono válido para el asesor.');
      return;
    }

    const message = generateMessage();
    const encoded = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encoded}`;

    // Registrar en log de métricas
    const logEntry: ClientWhatsAppLog = {
      id: `req-${Date.now()}`,
      propertyTitle: `Requerimiento: ${client.tipoPropiedad} en ${client.zonaDeseada || 'Valle Central'}`,
      timestamp: new Date().toISOString(),
      asesor: primaryAdvisor,
      tipoEnvio: 'REQUERIMIENTO_TECNICO',
      destinatarioNombre: `${targetName}${targetEmpresa ? ` (${targetEmpresa})` : ''}`,
      destinatarioTelefono: targetPhone,
      resumen: `Envío de requerimiento para cliente ${clientDisplayName} (${presupuestoOverride})`,
    };

    onRecordDispatch(client, logEntry);

    // Abrir WhatsApp
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');

    setSentSuccess(true);
    setTimeout(() => {
      setSentSuccess(false);
      onClose();
    }, 1800);
  };

  if (!isOpen || !client) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#0A0A0A] rounded-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-white/10 text-[#E0E0E0] relative flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0A0A0A]/95 backdrop-blur-md px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#00FF88]/15 border border-[#00FF88]/30 flex items-center justify-center text-[#00FF88]">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#D4AF37] block">
                Alianzas MLS & Co-Corretaje
              </span>
              <h3 className="font-serif-luxury text-lg font-light text-white">
                Enviar Requerimiento Técnico a Colega
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 text-xs">
          {sentSuccess && (
            <div className="p-3.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-300 flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <p className="font-semibold text-xs">Requerimiento despachado por WhatsApp</p>
                <p className="text-[11px] text-emerald-400/80">
                  El envío quedó guardado en el historial y métricas del cliente.
                </p>
              </div>
            </div>
          )}

          {/* 1. Datos del Cliente & Requerimiento */}
          <div className="bg-[#050505] p-3.5 rounded-xl border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                Ficha del Requerimiento Activo:
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20 font-medium">
                {client.tipoPropiedad}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] text-white/50 block mb-1">Nombre y Apellido del Cliente:</label>
                <input
                  type="text"
                  value={clientDisplayName}
                  onChange={(e) => setClientDisplayName(e.target.value)}
                  className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="text-[10px] text-white/50 block mb-1">Presupuesto Aprobado:</label>
                <input
                  type="text"
                  value={presupuestoOverride}
                  onChange={(e) => setPresupuestoOverride(e.target.value)}
                  className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-2.5 py-1.5 text-[#00FF88] font-mono text-xs outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t border-white/5 text-[11px] text-white/70">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3 h-3 text-[#D4AF37]" />
                <span className="truncate">{client.zonaDeseada || 'Zona Abierta'}</span>
              </div>
              {client.habitacionesReq && (
                <div className="flex items-center gap-1.5">
                  <BedDouble className="w-3 h-3 text-cyan-400" />
                  <span>{client.habitacionesReq}+ Habitaciones</span>
                </div>
              )}
              {client.banosReq && (
                <div className="flex items-center gap-1.5">
                  <Bath className="w-3 h-3 text-cyan-400" />
                  <span>{client.banosReq}+ Baños</span>
                </div>
              )}
            </div>

            <div>
              <label className="text-[10px] text-white/50 block mb-1">Seguimiento Técnico & Financiero:</label>
              <textarea
                rows={2}
                value={seguimientoTecnico}
                onChange={(e) => setSeguimientoTecnico(e.target.value)}
                placeholder="Estado del cliente, precalificación bancaria, tiempo de compra..."
                className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37] placeholder:text-white/20 resize-none"
              />
            </div>
          </div>

          {/* 2. Selección del Asesor / Colega Destino */}
          <div className="bg-[#050505] p-3.5 rounded-xl border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] block">
                2. Destinatario (Asesor Inmobiliario o Broker Colega)
              </label>

              {/* Selector de modo */}
              <div className="flex items-center gap-1 bg-[#0A0A0A] p-0.5 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setAdvisorMode('catalog')}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer ${
                    advisorMode === 'catalog'
                      ? 'bg-[#D4AF37] text-black shadow-xs'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  Del Catálogo CRM
                </button>
                <button
                  type="button"
                  onClick={() => setAdvisorMode('manual')}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer ${
                    advisorMode === 'manual'
                      ? 'bg-[#D4AF37] text-black shadow-xs'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  Marcar Otro Número
                </button>
              </div>
            </div>

            {advisorMode === 'catalog' ? (
              <div className="space-y-2">
                <label className="text-[10px] text-white/50 block">Seleccione el asesor colega aliado:</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                  {combinedAdvisors.map((adv) => {
                    const isSelected = selectedAdvisorId === adv.id;
                    return (
                      <button
                        key={adv.id}
                        type="button"
                        onClick={() => setSelectedAdvisorId(adv.id)}
                        className={`p-2 rounded-xl text-left border transition cursor-pointer flex flex-col gap-0.5 ${
                          isSelected
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow-xs'
                            : 'bg-[#0A0A0A] border-white/10 text-white/70 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[11px] text-white truncate">{adv.nombre}</span>
                          {isSelected && <span className="text-[9px] text-[#D4AF37] font-bold">✓ Seleccionado</span>}
                        </div>
                        <span className="text-[10px] text-[#D4AF37] truncate">{adv.empresa}</span>
                        <div className="flex items-center justify-between text-[10px] text-white/50 mt-1">
                          <span className="font-mono">{adv.telefono}</span>
                          <span className="text-[9px] text-white/40 truncate">{adv.especialidad}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="p-2 bg-[#D4AF37]/10 border border-[#D4AF37]/20 rounded-lg text-[11px] text-[#D4AF37]">
                  💡 Ingrese los datos de un asesor colega que no esté registrado en el catálogo.
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-1">
                    <label className="text-[10px] text-white/50 block mb-1">Nombre del Asesor *</label>
                    <input
                      type="text"
                      value={manualAdvisorNombre}
                      onChange={(e) => setManualAdvisorNombre(e.target.value)}
                      placeholder="Ej: Lic. Mario Salazar"
                      className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="text-[10px] text-white/50 block mb-1">Agencia / Empresa</label>
                    <input
                      type="text"
                      value={manualAdvisorEmpresa}
                      onChange={(e) => setManualAdvisorEmpresa(e.target.value)}
                      placeholder="Ej: Keller Williams / Independiente"
                      className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="text-[10px] text-white/50 block mb-1">WhatsApp (+506) *</label>
                    <input
                      type="text"
                      value={manualAdvisorTelefono}
                      onChange={(e) => setManualAdvisorTelefono(e.target.value)}
                      placeholder="+506 8899-0011"
                      className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 3. Vista Previa del Mensaje para WhatsApp */}
          <div className="bg-[#050505] p-3.5 rounded-xl border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider text-white/50 flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                Mensaje formateado para WhatsApp (Envío directo):
              </span>
              <span className="text-[10px] font-mono text-emerald-400 font-semibold">
                Destino: {targetPhone || 'Sin número'}
              </span>
            </div>

            <pre className="p-2.5 bg-[#0A0A0A] border border-white/10 rounded-lg text-white/80 font-mono text-[10px] whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
              {generateMessage()}
            </pre>

            <div>
              <label className="text-[10px] text-white/40 block mb-1">Nota adicional personalizada (opcional):</label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Ej: El cliente puede visitar este sábado a las 10 am..."
                className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-2.5 py-1 text-white text-xs outline-none focus:border-[#D4AF37] placeholder:text-white/20"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 z-10 bg-[#0A0A0A]/95 backdrop-blur-md px-5 py-3 border-t border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSendWhatsApp}
            className="px-5 py-2 rounded-xl bg-[#00FF88] hover:bg-[#00FF88]/90 text-black text-xs font-bold transition cursor-pointer flex items-center gap-2 shadow-[0_0_20px_rgba(0,255,136,0.3)]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Enviar Requerimiento por WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
};
