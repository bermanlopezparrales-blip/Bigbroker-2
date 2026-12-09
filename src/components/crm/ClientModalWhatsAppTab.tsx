import React, { useState, useEffect } from 'react';
import {
  MessageCircle,
  Flame,
  Sun,
  Snowflake,
  Zap,
  TrendingUp,
  Sparkles,
  Bot,
  Send,
  ExternalLink,
  CheckCircle2,
  DollarSign,
  Home,
  Building,
  MapPin,
  Clock,
  User,
  Shield,
  Phone,
  FileText,
  BedDouble,
  Bath,
  Maximize2,
  Sliders,
  Check,
  AlertCircle,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  ClientRecord,
  ContactMainRole,
  LeadTemperature,
  LeadPriorityLevel,
  WhatsAppExtractedCustomerInfo,
  WhatsAppCapturedConversation,
} from '../../types';
import {
  extractCustomerInfoWithAI,
  saveWhatsAppConversation,
} from '../../services/whatsAppCaptureService';
import { cleanRemnantObservationText } from '../../services/clientDirectory';
import { buildWhatsAppUrl } from '../../utils/phoneUtils';

interface ClientModalWhatsAppTabProps {
  clientToEdit?: ClientRecord | null;
  nombre: string;
  setNombre: (v: string) => void;
  telefono: string;
  setTelefono: (v: string) => void;
  tipoPropiedad: 'Lote' | 'Casa' | 'Apartamento' | 'Bodega' | 'Edificio comercial' | 'General';
  setTipoPropiedad: (v: any) => void;
  zonaDeseada: string;
  setZonaDeseada: (v: string) => void;
  presupuesto: number | string;
  setPresupuesto: (v: number | string) => void;
  moneda: 'USD' | 'CRC';
  setMoneda: (v: 'USD' | 'CRC') => void;
  notas: string;
  setNotas: (v: string) => void;
  habitacionesReq: number | string;
  setHabitacionesReq: (v: any) => void;
  banosReq: number | string;
  setBanosReq: (v: any) => void;
  areaTerrenoMinM2: number | string;
  setAreaTerrenoMinM2: (v: any) => void;
  usoSueloReq: string;
  setUsoSueloReq: (v: any) => void;
  rolContacto: ContactMainRole;
  handleSelectRole: (role: ContactMainRole) => void;
  temperaturaCliente: LeadTemperature;
  setTemperaturaCliente: (v: LeadTemperature) => void;
  temperaturaVenta: LeadTemperature | null;
  setTemperaturaVenta: (v: LeadTemperature | null) => void;
  temperaturaCompra: LeadTemperature | null;
  setTemperaturaCompra: (v: LeadTemperature | null) => void;
  temperaturaAlquiler: LeadTemperature | null;
  setTemperaturaAlquiler: (v: LeadTemperature | null) => void;
  prioridadNivel: LeadPriorityLevel;
  setPrioridadNivel: (v: LeadPriorityLevel) => void;
  prioridadScore: number | string;
  setPrioridadScore: (v: number | string) => void;
  prioridadRecomendacion: string;
  setPrioridadRecomendacion: (v: string) => void;
  precioVentaPrevisto: number | string;
  setPrecioVentaPrevisto: (v: number | string) => void;
  presupuestoAlquiler: number | string;
  setPresupuestoAlquiler: (v: number | string) => void;
  whatsappExtraction?: WhatsAppExtractedCustomerInfo;
  setWhatsappExtraction: (v: WhatsAppExtractedCustomerInfo | undefined) => void;
  clientWhatsAppConversations: WhatsAppCapturedConversation[];
  generalWhatsapp: string;
  agencyAdvisorName: string;
}

export const ClientModalWhatsAppTab: React.FC<ClientModalWhatsAppTabProps> = ({
  clientToEdit,
  nombre,
  setNombre,
  telefono,
  setTelefono,
  tipoPropiedad,
  setTipoPropiedad,
  zonaDeseada,
  setZonaDeseada,
  presupuesto,
  setPresupuesto,
  moneda,
  setMoneda,
  notas,
  setNotas,
  habitacionesReq,
  setHabitacionesReq,
  banosReq,
  setBanosReq,
  areaTerrenoMinM2,
  setAreaTerrenoMinM2,
  usoSueloReq,
  setUsoSueloReq,
  rolContacto,
  handleSelectRole,
  temperaturaCliente,
  setTemperaturaCliente,
  temperaturaVenta,
  setTemperaturaVenta,
  temperaturaCompra,
  setTemperaturaCompra,
  temperaturaAlquiler,
  setTemperaturaAlquiler,
  prioridadNivel,
  setPrioridadNivel,
  prioridadScore,
  setPrioridadScore,
  prioridadRecomendacion,
  setPrioridadRecomendacion,
  precioVentaPrevisto,
  setPrecioVentaPrevisto,
  presupuestoAlquiler,
  setPresupuestoAlquiler,
  whatsappExtraction,
  setWhatsappExtraction,
  clientWhatsAppConversations,
  generalWhatsapp,
  agencyAdvisorName,
}) => {
  const [pasteChatText, setPasteChatText] = useState('');
  const [isExtractingAI, setIsExtractingAI] = useState(false);
  const [directReplyText, setDirectReplyText] = useState('');
  const [customJustification, setCustomJustification] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'extraccion' | 'conversaciones' | 'clasificacion'>('extraccion');

  useEffect(() => {
    setPasteChatText('');
    setIsExtractingAI(false);
    setDirectReplyText('');
    setCustomJustification('');
    setActiveSubTab('extraccion');
  }, [clientToEdit]);

  const cleanClientPhone = (telefono || '').replace(/\D/g, '');
  const cleanAgencyPhone = (generalWhatsapp || '50670255586').replace(/\D/g, '');

  const generateDirectWhatsAppUrl = () => {
    if (!cleanClientPhone) return '#';
    const textToSend =
      directReplyText.trim() ||
      `Hola ${nombre || 'Estimado(a)'}, le saluda ${agencyAdvisorName || 'su asesor inmobiliario'} respecto a su consulta inmobiliaria.`;
    return buildWhatsAppUrl(cleanClientPhone, textToSend);
  };

  const handleRunAiExtraction = async (textToProcess?: string) => {
    const rawText = textToProcess || pasteChatText;
    if (!rawText.trim()) return;

    setIsExtractingAI(true);
    try {
      const extracted = await extractCustomerInfoWithAI(rawText, cleanAgencyPhone);
      setWhatsappExtraction(extracted);

      // Auto-populate fields
      if (extracted.nombre && (!nombre || nombre === 'Nuevo Contacto')) {
        setNombre(extracted.nombre);
      }
      if (extracted.telefono && !telefono) {
        setTelefono(extracted.telefono);
      }
      if (extracted.tipoPropiedad) {
        setTipoPropiedad(extracted.tipoPropiedad as any);
      }
      if (
        extracted.ubicacion &&
        !zonaDeseada &&
        extracted.ubicacion !== 'Gran Área Metropolitana (GAM), Costa Rica' &&
        extracted.ubicacion !== 'Costa Rica'
      ) {
        setZonaDeseada(extracted.ubicacion);
      }
      if (extracted.presupuestoCompra) {
        setPresupuesto(extracted.presupuestoCompra.toString());
      }
      if (extracted.precioVentaPrevisto) {
        setPrecioVentaPrevisto(extracted.precioVentaPrevisto.toString());
      }
      if (extracted.presupuestoAlquiler) {
        setPresupuestoAlquiler(extracted.presupuestoAlquiler.toString());
      }
      if (extracted.moneda) {
        setMoneda(extracted.moneda);
      }

      // Temperatura automática
      if (extracted.temperatura?.global) {
        setTemperaturaCliente(extracted.temperatura.global);
      }
      if (extracted.temperatura?.paraVenta !== undefined) {
        setTemperaturaVenta(extracted.temperatura.paraVenta);
      }
      if (extracted.temperatura?.paraCompra !== undefined) {
        setTemperaturaCompra(extracted.temperatura.paraCompra);
      }
      if (extracted.temperatura?.paraAlquiler !== undefined) {
        setTemperaturaAlquiler(extracted.temperatura.paraAlquiler);
      }
      if (extracted.temperatura?.justificacion) {
        setCustomJustification(extracted.temperatura.justificacion);
      }

      // Prioridad automática recomendada
      if (extracted.prioridad?.nivel) {
        setPrioridadNivel(extracted.prioridad.nivel);
      }
      if (extracted.prioridad?.score !== undefined) {
        setPrioridadScore(extracted.prioridad.score.toString());
      }
      if (extracted.prioridad?.recomendacion) {
        setPrioridadRecomendacion(extracted.prioridad.recomendacion);
      }

      // Detalles técnicos
      if (extracted.detallesClave?.habitaciones) {
        setHabitacionesReq(extracted.detallesClave.habitaciones.toString());
      }
      if (extracted.detallesClave?.banos) {
        setBanosReq(extracted.detallesClave.banos.toString());
      }
      if (extracted.detallesClave?.areaTerrenoM2) {
        setAreaTerrenoMinM2(extracted.detallesClave.areaTerrenoM2.toString());
      }
      if (extracted.detallesClave?.usoSuelo) {
        setUsoSueloReq(extracted.detallesClave.usoSuelo);
      }
      const cleanedObs = cleanRemnantObservationText(extracted.detallesClave?.datosParaPublicacionOBusqueda);
      if (cleanedObs && !notas) {
        setNotas(cleanedObs);
      }

      // Adapt role
      if (extracted.intencion === 'VENTA') {
        handleSelectRole('PROPIETARIO');
      } else if (extracted.intencion === 'COMPRA') {
        handleSelectRole('COMPRADOR');
      }

      // Guardar conversación en el registro del cliente
      const newConv: WhatsAppCapturedConversation = {
        id: `wa-${Date.now()}`,
        clientId: clientToEdit?.id,
        clientNombre: extracted.nombre || nombre || 'Contacto WhatsApp',
        clientTelefono: extracted.telefono || telefono || cleanAgencyPhone,
        agencyWhatsappNumber: cleanAgencyPhone,
        agencyAdvisorName: agencyAdvisorName || 'Director Inmobiliario',
        fechaCaptura: new Date().toISOString(),
        ultimaActualizacion: new Date().toISOString(),
        origen: 'INGESTA_MANUAL',
        mensajes: [
          {
            id: `msg-${Date.now()}`,
            remitente: 'CLIENTE',
            texto: rawText.trim(),
            timestamp: new Date().toISOString(),
          },
        ],
        extraccion: extracted,
        estadoCrm: 'CAPTURADO',
      };
      await saveWhatsAppConversation(newConv);
      setPasteChatText('');
    } catch (err: any) {
      console.error('Error extrayendo con IA:', err);
      alert('Error en extracción: ' + (err.message || err));
    } finally {
      setIsExtractingAI(false);
    }
  };

  const loadScenarioCompradorUrgente = () => {
    const text = `Cliente: Buenas tardes, vi en su sitio web la casa en Escazú por $380,000 USD. Mi nombre es Ing. Alejandro Monge (+506 8833-2211). Tenemos el crédito hipotecario preaprobado por $350,000 con BAC Credomatic y $50,000 en fondos propios de prima. Necesitamos una casa de 3 habitaciones, 2.5 baños y patio cerrado en Escazú o Santa Ana para mudanza en 3 semanas. ¿Podemos agendar visita para este sábado en la mañana?\nAsesor: ¡Buenas tardes Ing. Monge! Con gusto le atiende Terravia. Es una excelente opción. Coordinaremos la visita con el propietario para el sábado a las 10:00 am.`;
    setPasteChatText(text);
    handleRunAiExtraction(text);
  };

  const loadScenarioPropietarioVenta = () => {
    const text = `Cliente: Hola, le contacto al WhatsApp oficial de Terravia. Me llamo Doña Carmen Solís (+506 8765-4321). Soy propietaria de un lote de 850 m² en Curridabat, plano, con uso de suelo residencial mixto y todos los servicios al día. Mi precio estimado para la venta es de $185,000 USD negociable. Quiero que ustedes lo promocionen en su catálogo web y redes sociales.\nAsesor: Buenas tardes Doña Carmen. Excelente propiedad. ¿Tiene plano catastrado y estudio de registro a mano para iniciar la captación formal?`;
    setPasteChatText(text);
    handleRunAiExtraction(text);
  };

  const loadScenarioAlquiler = () => {
    const text = `Cliente: Hola, busco apartamento en alquiler en Rohrmoser o La Sabana. Mi presupuesto mensual máximo es de $1,200 USD. Trabajo en multinacional, contrato indefinido, 2 habitaciones, 2 baños, 1 parqueo bajo techo y amenidades como piscina o gimnasio. Me urge para ingresar el primer día del próximo mes.\nAsesor: Saludos cordiales. Tenemos un apartamento en torre en Rohrmoser por $1,150 USD con cuota de mantenimiento incluida.`;
    setPasteChatText(text);
    handleRunAiExtraction(text);
  };

  return (
    <div className="space-y-4">
      {/* 1. Header de Conexión & Teléfono Guardado en Identidad y Marca */}
      <div className="bg-gradient-to-r from-emerald-950/40 via-[#0A0A0A] to-[#050505] p-3.5 rounded-2xl border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#25D366]/20 border border-[#25D366]/40 flex items-center justify-center text-[#25D366] shrink-0 shadow-md">
            <MessageCircle className="w-5 h-5 fill-current" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#25D366]">
                WhatsApp CRM & Identidad de Marca
              </span>
              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-mono">
                {clientWhatsAppConversations.length} {clientWhatsAppConversations.length === 1 ? 'chat registrado' : 'chats registrados'}
              </span>
            </div>
            <h4 className="font-serif-luxury text-sm sm:text-base font-medium text-white">
              {nombre || 'Contacto Directo WhatsApp'} {telefono ? `(${telefono})` : ''}
            </h4>
            <p className="text-[10px] text-white/50 flex items-center gap-1 mt-0.5">
              <span>Número de contacto oficial guardado en Identidad y Marca:</span>
              <strong className="text-white font-mono">+{cleanAgencyPhone}</strong>
            </p>
          </div>
        </div>

        {/* Botón WhatsApp Directo */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={generateDirectWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-sm ${
              cleanClientPhone
                ? 'bg-[#25D366] hover:bg-[#1fa952] text-black cursor-pointer'
                : 'bg-white/10 text-white/40 cursor-not-allowed pointer-events-none'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Chatear por WhatsApp</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Sub-Tabs Selector con Botones Estáticos (Cero Cinta) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-b border-white/10 pb-2.5 text-xs">
        <button
          type="button"
          onClick={() => setActiveSubTab('extraccion')}
          className={`px-3 py-2 rounded-xl font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
            activeSubTab === 'extraccion'
              ? 'bg-[#D4AF37] text-black shadow-sm font-bold'
              : 'bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>1. Datos Extraídos por IA</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('clasificacion')}
          className={`px-3 py-2 rounded-xl font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
            activeSubTab === 'clasificacion'
              ? 'bg-rose-500 text-white shadow-sm font-bold'
              : 'bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>2. Temperatura & Prioridad</span>
          {temperaturaCliente === 'CALIENTE' && (
            <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('conversaciones')}
          className={`px-3 py-2 rounded-xl font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 text-center ${
            activeSubTab === 'conversaciones'
              ? 'bg-emerald-600 text-white shadow-sm font-bold'
              : 'bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>3. Conversaciones ({clientWhatsAppConversations.length})</span>
        </button>
      </div>

      {/* SUBTAB 1: EXTRACCIÓN INTELIGENTE DE DATOS */}
      {activeSubTab === 'extraccion' && (
        <div className="space-y-4 animate-in fade-in duration-150">
          {/* Box de Ingesta Rápida con IA */}
          <div className="p-3.5 bg-gradient-to-br from-[#0F172A]/70 via-[#0A0A0A] to-[#050505] rounded-xl border border-indigo-500/30 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-300">
                  <Bot className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-xs font-bold text-white">
                    Extractor Inteligente Gemini para WhatsApp
                  </h4>
                  <p className="text-[10px] text-white/50">
                    Pegue el mensaje o transcripción de WhatsApp para extraer intención, presupuestos, inmueble y prioridad.
                  </p>
                </div>
              </div>

              {/* Botones de simulación rápida */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[9px] text-white/40">Simular:</span>
                <button
                  type="button"
                  onClick={loadScenarioCompradorUrgente}
                  className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-[10px] font-semibold transition cursor-pointer"
                  title="Simular chat de comprador con preaprobación bancaria urgente"
                >
                  🔥 Comprador Urgente
                </button>
                <button
                  type="button"
                  onClick={loadScenarioPropietarioVenta}
                  className="px-2 py-1 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 rounded-lg text-[10px] font-semibold transition cursor-pointer"
                  title="Simular chat de propietario vendiendo lote"
                >
                  🏡 Vender Lote
                </button>
                <button
                  type="button"
                  onClick={loadScenarioAlquiler}
                  className="px-2 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-lg text-[10px] font-semibold transition cursor-pointer"
                  title="Simular chat de alquiler"
                >
                  🔑 Alquiler
                </button>
              </div>
            </div>

            <textarea
              rows={3}
              value={pasteChatText}
              onChange={(e) => setPasteChatText(e.target.value)}
              placeholder="Pegue aquí el texto recibido por WhatsApp (Ej: 'Hola, me interesa comprar casa en Escazú con presupuesto de $350k y crédito preaprobado...')..."
              className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-white text-xs outline-none focus:border-indigo-400 placeholder:text-white/30 resize-none font-mono"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-white/40">
                Al procesar, la IA asignará automáticamente Temperatura (Caliente/Tibio/Frío), Prioridad (Crítica/Alta/Media/Baja) y llenará los campos.
              </span>

              <button
                type="button"
                disabled={isExtractingAI || !pasteChatText.trim()}
                onClick={() => handleRunAiExtraction()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-md disabled:opacity-40 flex items-center gap-1.5 shrink-0"
              >
                {isExtractingAI ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                    <span>Analizando con IA...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>⚡ Analizar & Extraer</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Formulario de Datos Extraídos Estructurados */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* A. Intención Principal */}
            <div className="bg-[#050505] p-3 rounded-xl border border-white/10 space-y-2">
              <label className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] block">
                1. ¿Qué desea hacer el cliente? (Intención)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    handleSelectRole('COMPRADOR');
                    if (whatsappExtraction) {
                      setWhatsappExtraction({ ...whatsappExtraction, intencion: 'COMPRA' });
                    }
                  }}
                  className={`p-2 rounded-lg text-xs font-bold border transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                    whatsappExtraction?.intencion === 'COMPRA' || (!whatsappExtraction && rolContacto === 'COMPRADOR')
                      ? 'bg-blue-600/30 border-blue-400 text-blue-200'
                      : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 text-blue-400" />
                  <span>Comprar</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleSelectRole('PROPIETARIO');
                    if (whatsappExtraction) {
                      setWhatsappExtraction({ ...whatsappExtraction, intencion: 'VENTA' });
                    }
                  }}
                  className={`p-2 rounded-lg text-xs font-bold border transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                    whatsappExtraction?.intencion === 'VENTA' || (!whatsappExtraction && rolContacto === 'PROPIETARIO')
                      ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Vender</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (whatsappExtraction) {
                      setWhatsappExtraction({ ...whatsappExtraction, intencion: 'ALQUILER' });
                    }
                  }}
                  className={`p-2 rounded-lg text-xs font-bold border transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                    whatsappExtraction?.intencion === 'ALQUILER'
                      ? 'bg-purple-600/30 border-purple-400 text-purple-200'
                      : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <Building className="w-3.5 h-3.5 text-purple-400" />
                  <span>Alquilar</span>
                </button>
              </div>
            </div>

            {/* B. Tipo de Inmueble */}
            <div className="bg-[#050505] p-3 rounded-xl border border-white/10 space-y-2">
              <label className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] block">
                2. Tipo de Inmueble
              </label>
              <select
                value={tipoPropiedad}
                onChange={(e) => setTipoPropiedad(e.target.value as any)}
                className="w-full bg-[#111] border border-white/10 rounded-lg p-2 text-white text-xs outline-none"
              >
                <option value="Casa">Casa Habitacional / Residencial</option>
                <option value="Apartamento">Apartamento / Condominio en Torre</option>
                <option value="Lote">Lote / Terreno / Quinta</option>
                <option value="Bodega">Bodega / Galpón Industrial</option>
                <option value="Edificio comercial">Edificio Comercial / Oficinas</option>
                <option value="General">Inmueble Mixto / General</option>
              </select>
            </div>

            {/* C. Presupuesto para Compra */}
            <div className="bg-[#050505] p-3 rounded-xl border border-white/10 space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-blue-300 block">
                3. Presupuesto para Compra
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-mono text-white/50">$</span>
                <input
                  type="number"
                  value={presupuesto}
                  onChange={(e) => setPresupuesto(e.target.value)}
                  placeholder="Ej: 350000"
                  className="flex-1 bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs"
                />
              </div>
              <span className="text-[9px] text-white/40 block">Monto máximo para adquisición</span>
            </div>

            {/* D. Presupuesto para Alquiler */}
            <div className="bg-[#050505] p-3 rounded-xl border border-white/10 space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-purple-300 block">
                4. Presupuesto para Alquiler (Mensual)
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-mono text-white/50">$</span>
                <input
                  type="number"
                  value={presupuestoAlquiler}
                  onChange={(e) => setPresupuestoAlquiler(e.target.value)}
                  placeholder="Ej: 1200"
                  className="flex-1 bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs"
                />
              </div>
              <span className="text-[9px] text-white/40 block">Canon mensual previsto</span>
            </div>

            {/* E. Precio Previsto para Venta de su Propiedad */}
            <div className="bg-[#050505] p-3 rounded-xl border border-white/10 space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-300 block">
                5. Precio Previsto para Venta de su Propiedad
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-mono text-white/50">$</span>
                <input
                  type="number"
                  value={precioVentaPrevisto}
                  onChange={(e) => setPrecioVentaPrevisto(e.target.value)}
                  placeholder="Ej: 280000"
                  className="flex-1 bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs"
                />
              </div>
              <span className="text-[9px] text-white/40 block">
                En caso de ser propietario o vender para comprar
              </span>
            </div>

            {/* F. Ubicación de Lote, Casa o Apartamento */}
            <div className="bg-[#050505] p-3 rounded-xl border border-white/10 space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] block">
                6. Ubicación de Lote, Casa o Apartamento
              </span>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <input
                  type="text"
                  value={zonaDeseada}
                  onChange={(e) => setZonaDeseada(e.target.value)}
                  placeholder="Ej: Escazú, Santa Ana, Rohrmoser, Curridabat..."
                  className="flex-1 bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs"
                />
              </div>
              <span className="text-[9px] text-white/40 block">Provincia, Cantón o Sector de interés</span>
            </div>
          </div>

          {/* Demás Detalles Técnicos Mencionados en Conversación */}
          <div className="p-3.5 bg-[#050505] rounded-xl border border-white/10 space-y-3">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#D4AF37]" />
              7. Demás Detalles Importantes Mencionados (Para Buscar o Incluir en Publicación)
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <span className="text-[10px] text-white/50 block mb-0.5">Habitaciones</span>
                <input
                  type="number"
                  value={habitacionesReq}
                  onChange={(e) => setHabitacionesReq(e.target.value)}
                  placeholder="3"
                  className="w-full bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs"
                />
              </div>

              <div>
                <span className="text-[10px] text-white/50 block mb-0.5">Baños</span>
                <input
                  type="number"
                  step="0.5"
                  value={banosReq}
                  onChange={(e) => setBanosReq(e.target.value)}
                  placeholder="2.5"
                  className="w-full bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs"
                />
              </div>

              <div>
                <span className="text-[10px] text-white/50 block mb-0.5">Área Terreno (m²)</span>
                <input
                  type="number"
                  value={areaTerrenoMinM2}
                  onChange={(e) => setAreaTerrenoMinM2(e.target.value)}
                  placeholder="300"
                  className="w-full bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs"
                />
              </div>

              <div>
                <span className="text-[10px] text-white/50 block mb-0.5">Uso de Suelo</span>
                <input
                  type="text"
                  value={usoSueloReq}
                  onChange={(e) => setUsoSueloReq(e.target.value)}
                  placeholder="Residencial / Comercial"
                  className="w-full bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs"
                />
              </div>
            </div>

            {/* Datos adicionales para publicación / búsqueda */}
            <div>
              <span className="text-[10px] text-white/50 block mb-1">
                Observaciones Clave para Publicación o Búsqueda:
              </span>
              <textarea
                rows={2}
                value={cleanRemnantObservationText(notas)}
                onChange={(e) => {
                  setNotas(e.target.value);
                }}
                placeholder="Amenidades requeridas, fecha estimada de visita o compra, detalles de crédito..."
                className="w-full bg-[#111] border border-white/10 rounded-lg p-2 text-white text-xs resize-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: CLASIFICACIÓN DE TEMPERATURA & RECOMENDACIÓN DE PRIORIDAD */}
      {activeSubTab === 'clasificacion' && (
        <div className="space-y-4 animate-in fade-in duration-150">
          {/* Card de Prioridad Automática */}
          <div className="p-4 bg-gradient-to-br from-rose-950/40 via-[#0A0A0A] to-[#050505] rounded-2xl border border-rose-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-rose-500/20 text-rose-400">
                  <TrendingUp className="w-5 h-5" />
                </span>
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-rose-400 block">
                    Recomendación Automática de Prioridad CRM
                  </span>
                  <h4 className="text-sm font-bold text-white">
                    Score de Atención Recomendado: {prioridadScore}/100 ({prioridadNivel})
                  </h4>
                </div>
              </div>

              {/* Badges de Nivel */}
              <div className="flex items-center gap-1">
                {(['CRITICA', 'ALTA', 'MEDIA', 'BAJA'] as LeadPriorityLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setPrioridadNivel(lvl);
                      if (lvl === 'CRITICA') setPrioridadScore(95);
                      else if (lvl === 'ALTA') setPrioridadScore(85);
                      else if (lvl === 'MEDIA') setPrioridadScore(65);
                      else setPrioridadScore(35);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                      prioridadNivel === lvl
                        ? lvl === 'CRITICA'
                          ? 'bg-rose-600 text-white ring-2 ring-rose-400 shadow-md'
                          : lvl === 'ALTA'
                          ? 'bg-amber-500 text-black ring-2 ring-amber-300'
                          : lvl === 'MEDIA'
                          ? 'bg-blue-600 text-white'
                          : 'bg-white/10 text-white/60'
                        : 'bg-white/5 text-white/40 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Barra Visual de Prioridad */}
            <div className="w-full bg-black/50 h-2.5 rounded-full overflow-hidden border border-white/10">
              <div
                className={`h-full transition-all duration-300 ${
                  Number(prioridadScore) >= 90
                    ? 'bg-gradient-to-r from-amber-500 to-rose-600'
                    : Number(prioridadScore) >= 75
                    ? 'bg-gradient-to-r from-blue-500 to-amber-500'
                    : 'bg-blue-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, Number(prioridadScore) || 50))}%` }}
              />
            </div>

            {/* Texto de Recomendación de Prioridad */}
            <div className="p-3 bg-black/40 rounded-xl border border-white/10 space-y-1.5">
              <span className="text-[10px] text-white/50 uppercase font-bold tracking-wider block">
                ¿Por qué dar prioridad a este cliente? (Justificación IA):
              </span>
              <textarea
                rows={2}
                value={
                  prioridadRecomendacion ||
                  whatsappExtraction?.prioridad?.recomendacion ||
                  'Prioridad calculada en base a intención confirmada, presupuesto verificado y canal activo de WhatsApp.'
                }
                onChange={(e) => setPrioridadRecomendacion(e.target.value)}
                className="w-full bg-transparent border-0 text-white text-xs outline-none resize-none font-sans"
              />
            </div>
          </div>

          {/* Clasificación Automática de Temperatura (Venta, Compra o Alquiler) */}
          <div className="p-4 bg-[#050505] rounded-2xl border border-white/10 space-y-4">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37] block mb-1">
                Clasificación de Temperatura del Cliente (Caliente, Tibio, Frío)
              </span>
              <p className="text-[11px] text-white/60">
                Determine la temperatura global y la categoría específica para orientar el seguimiento comercial.
              </p>
            </div>

            {/* Selector Global */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTemperaturaCliente('CALIENTE')}
                className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                  temperaturaCliente === 'CALIENTE'
                    ? 'bg-rose-500/25 border-rose-500 text-white shadow-lg ring-1 ring-rose-400'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Flame className="w-5 h-5 text-rose-500 fill-current animate-pulse" />
                  <div className="text-left">
                    <span className="font-bold text-xs block text-rose-400">CALIENTE</span>
                    <span className="text-[9px] text-white/50 block">Listo para comprar/vender</span>
                  </div>
                </div>
                {temperaturaCliente === 'CALIENTE' && <Check className="w-4 h-4 text-rose-400" />}
              </button>

              <button
                type="button"
                onClick={() => setTemperaturaCliente('TIBIO')}
                className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                  temperaturaCliente === 'TIBIO'
                    ? 'bg-amber-500/25 border-amber-400 text-white shadow-lg ring-1 ring-amber-300'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Sun className="w-5 h-5 text-amber-400 fill-current" />
                  <div className="text-left">
                    <span className="font-bold text-xs block text-amber-300">TIBIO</span>
                    <span className="text-[9px] text-white/50 block">Evaluando opciones</span>
                  </div>
                </div>
                {temperaturaCliente === 'TIBIO' && <Check className="w-4 h-4 text-amber-400" />}
              </button>

              <button
                type="button"
                onClick={() => setTemperaturaCliente('FRIO')}
                className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                  temperaturaCliente === 'FRIO'
                    ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-lg ring-1 ring-cyan-300'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Snowflake className="w-5 h-5 text-cyan-400 fill-current" />
                  <div className="text-left">
                    <span className="font-bold text-xs block text-cyan-300">FRÍO</span>
                    <span className="text-[9px] text-white/50 block">Sondeo sin apuro</span>
                  </div>
                </div>
                {temperaturaCliente === 'FRIO' && <Check className="w-4 h-4 text-cyan-400" />}
              </button>
            </div>

            {/* Clasificación granular por tipo de operación */}
            <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {/* Venta */}
              <div className="p-2.5 bg-black/40 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[10px] uppercase text-emerald-400">Para Venta:</span>
                  <span className="text-[9px] text-white/40">Propietario</span>
                </div>
                <select
                  value={temperaturaVenta || ''}
                  onChange={(e) => setTemperaturaVenta((e.target.value as any) || null)}
                  className="w-full bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs outline-none"
                >
                  <option value="">-- No Aplica --</option>
                  <option value="CALIENTE">🔥 Caliente (Listo para captar)</option>
                  <option value="TIBIO">☀️ Tibio (Evaluando exclusividad)</option>
                  <option value="FRIO">❄️ Frío (Solo consulta de precio)</option>
                </select>
              </div>

              {/* Compra */}
              <div className="p-2.5 bg-black/40 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[10px] uppercase text-blue-400">Para Compra:</span>
                  <span className="text-[9px] text-white/40">Comprador</span>
                </div>
                <select
                  value={temperaturaCompra || ''}
                  onChange={(e) => setTemperaturaCompra((e.target.value as any) || null)}
                  className="w-full bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs outline-none"
                >
                  <option value="">-- No Aplica --</option>
                  <option value="CALIENTE">🔥 Caliente (Preaprobado / Contado)</option>
                  <option value="TIBIO">☀️ Tibio (Buscando opciones)</option>
                  <option value="FRIO">❄️ Frío (Futuro mediano plazo)</option>
                </select>
              </div>

              {/* Alquiler */}
              <div className="p-2.5 bg-black/40 rounded-xl border border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[10px] uppercase text-purple-400">Para Alquiler:</span>
                  <span className="text-[9px] text-white/40">Inquilino</span>
                </div>
                <select
                  value={temperaturaAlquiler || ''}
                  onChange={(e) => setTemperaturaAlquiler((e.target.value as any) || null)}
                  className="w-full bg-[#111] border border-white/10 rounded-lg p-1.5 text-white text-xs outline-none"
                >
                  <option value="">-- No Aplica --</option>
                  <option value="CALIENTE">🔥 Caliente (Mudanza inmediata)</option>
                  <option value="TIBIO">☀️ Tibio (1 a 2 meses)</option>
                  <option value="FRIO">❄️ Frío (Sondeo preliminar)</option>
                </select>
              </div>
            </div>

            {/* Justificación */}
            {(customJustification || whatsappExtraction?.temperatura?.justificacion) && (
              <div className="p-2.5 bg-white/5 rounded-xl border border-white/10 text-xs text-white/70">
                <span className="text-[9px] text-[#D4AF37] uppercase font-bold block mb-0.5">
                  Motivo de Clasificación:
                </span>
                {customJustification || whatsappExtraction?.temperatura?.justificacion}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: REGISTRO DE CONVERSACIONES WHATSAPP CAPTURADAS */}
      {activeSubTab === 'conversaciones' && (
        <div className="space-y-4 animate-in fade-in duration-150">
          <div className="p-3.5 bg-[#050505] rounded-xl border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400 flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" />
                Historial de Mensajes Capturados ({clientWhatsAppConversations.length})
              </span>
              <span className="text-[10px] text-white/40">
                Asesor: {agencyAdvisorName}
              </span>
            </div>

            {clientWhatsAppConversations.length === 0 ? (
              <div className="text-center py-8 px-4 bg-white/[0.02] border border-dashed border-white/10 rounded-xl space-y-2">
                <MessageCircle className="w-8 h-8 text-white/30 mx-auto" />
                <p className="text-xs text-white/60">
                  No hay chats de WhatsApp registrados aún para este contacto.
                </p>
                <p className="text-[10px] text-white/40 max-w-sm mx-auto">
                  Utilice la pestaña "Datos Extraídos por IA" para pegar una conversación o simular uno de los escenarios predefinidos.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {clientWhatsAppConversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="p-3 bg-black/40 rounded-xl border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[10px] border-b border-white/5 pb-1.5 text-white/50">
                      <span>{new Date(conv.fechaCaptura).toLocaleString()}</span>
                      <span className="bg-emerald-500/15 text-emerald-300 px-1.5 py-0.2 rounded font-mono">
                        {conv.origen}
                      </span>
                    </div>

                    {/* Mensajes */}
                    <div className="space-y-2">
                      {(conv.mensajes || []).map((m) => (
                        <div
                          key={m.id}
                          className={`flex ${m.remitente === 'CLIENTE' ? 'justify-start' : 'justify-end'}`}
                        >
                          <div
                            className={`max-w-[85%] p-2.5 rounded-xl text-xs ${
                              m.remitente === 'CLIENTE'
                                ? 'bg-[#1f2c34] text-white rounded-tl-none border border-white/5'
                                : 'bg-[#005c4b] text-white rounded-tr-none shadow-sm'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3 text-[9px] text-white/50 mb-0.5 font-bold">
                              <span>{m.remitente === 'CLIENTE' ? nombre || 'Cliente' : agencyAdvisorName}</span>
                              <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <p className="leading-relaxed whitespace-pre-wrap">{m.texto}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Redacción de Respuesta Rápida por WhatsApp */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              <span className="text-[10px] uppercase font-bold tracking-wider text-white/50 block">
                Enviar Respuesta Pre-redactada al Cliente por WhatsApp:
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={directReplyText}
                  onChange={(e) => setDirectReplyText(e.target.value)}
                  placeholder={`Hola ${nombre || 'Estimado(a)'}, le contacto para coordinar la visita a la propiedad...`}
                  className="flex-1 bg-[#111] border border-white/10 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-emerald-400"
                />
                <a
                  href={generateDirectWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-[#25D366] hover:bg-[#1fa952] text-black text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
