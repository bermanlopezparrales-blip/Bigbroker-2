import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  Smartphone,
  Facebook,
  MessageCircle,
  Bell,
  Sparkles,
  Play,
  ShieldCheck,
  ExternalLink,
  Volume2,
  RefreshCw,
  Info,
} from 'lucide-react';
import { ClientRecord, MetaIntegrationConfig } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import {
  getMetaConfig,
  saveMetaConfig,
  getInstanceBrandSlug,
  simulateIncomingWhatsAppMessage,
  simulateIncomingMessengerMessage,
  playNotificationChime,
} from '../../services/metaMessagingService';

interface MetaIntegrationModalProps {
  clients: ClientRecord[];
  onClose: () => void;
  onLeadCaptured: (client: ClientRecord) => void;
}

export const MetaIntegrationModal: React.FC<MetaIntegrationModalProps> = ({
  clients,
  onClose,
  onLeadCaptured,
}) => {
  const { settings } = useAgencySettings();
  const brandSlug = getInstanceBrandSlug(settings?.agencyName, settings?.customDomain);
  const [config, setConfig] = useState<MetaIntegrationConfig>(() =>
    getMetaConfig(settings?.agencyName, settings?.customDomain)
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'SETUP' | 'SIMULATOR'>('SETUP');

  // Simulation custom inputs
  const [simName, setSimName] = useState('Dra. Laura Monge');
  const [simPhone, setSimPhone] = useState('+506 8765-4321');
  const [simMessage, setSimMessage] = useState(
    'Buenas tardes, vi la propiedad en Escazú en Facebook Marketplace (Ref: ESC-001). ¿Tienen disponibilidad para mostrarla el viernes?'
  );
  const [simCanal, setSimCanal] = useState<'WHATSAPP' | 'MESSENGER'>('WHATSAPP');
  const [simStatus, setSimStatus] = useState<string | null>(null);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveMetaConfig(config, settings?.agencyName, settings?.customDomain);
    alert('Configuración de enlace de WhatsApp y Messenger Marketplace guardada con éxito.');
  };

  const handleRunSimulation = () => {
    if (simCanal === 'WHATSAPP') {
      simulateIncomingWhatsAppMessage(
        clients,
        (client) => {
          onLeadCaptured(client);
          setSimStatus(`✓ Lead captado vía WhatsApp: "${client.nombre}". Registrado en CRM.`);
        },
        simMessage,
        simPhone,
        simName
      );
    } else {
      simulateIncomingMessengerMessage(
        clients,
        (client) => {
          onLeadCaptured(client);
          setSimStatus(`✓ Lead captado vía Facebook Messenger Marketplace: "${client.nombre}". Registrado en CRM.`);
        },
        simMessage,
        simName
      );
    }
    setTimeout(() => setSimStatus(null), 5000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#0A0A0A] rounded-2xl max-w-2xl w-full h-[94dvh] sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-white/10 text-[#E0E0E0]">
        {/* Header */}
        <div className="p-4 border-b border-white/10 bg-[#050505] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400 block">
                Integración Meta Business
              </span>
              <h3 className="font-serif-luxury text-base font-normal text-white">
                Enlace de WhatsApp & Messenger Marketplace
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-white/10 bg-[#0A0A0A] px-4 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('SETUP')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'SETUP'
                ? 'border-[#D4AF37] text-white font-bold'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Enlace & Credenciales Meta</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('SIMULATOR')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'SIMULATOR'
                ? 'border-[#D4AF37] text-white font-bold'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <Play className="w-3.5 h-3.5 text-emerald-400" />
            <span>Simulador de Mensajes en Vivo</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {activeTab === 'SETUP' ? (
            <form onSubmit={handleSaveConfig} className="space-y-4">
              {/* Banner de Conexión Fácil Recomendada */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 to-black border border-emerald-500/30 space-y-2.5">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>Método 1 • Ultra Fácil (Anuncios de Facebook / Instagram)</span>
                  <span className="bg-emerald-500/20 text-emerald-300 text-[9px] px-2 py-0.5 rounded-full font-mono">RECOMENDADO</span>
                </div>
                <p className="text-white/80 text-[11px] leading-relaxed">
                  Si creas anuncios en <strong>Facebook o Instagram con botón "Enviar Mensaje a WhatsApp"</strong> (Click-to-WhatsApp Ads):
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-black/60 border border-white/5 space-y-1">
                    <span className="text-[#D4AF37] font-bold block">1. En tu Anuncio</span>
                    <p className="text-white/60 text-[10px]">Configura tu número de WhatsApp como destino del botón de mensaje.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/60 border border-white/5 space-y-1">
                    <span className="text-[#D4AF37] font-bold block">2. En BrokerFlow</span>
                    <p className="text-white/60 text-[10px]">Vincula tu número en la sección <strong>WhatsApp Bot</strong> con el código QR.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/60 border border-white/5 space-y-1">
                    <span className="text-emerald-400 font-bold block">3. ¡Automático!</span>
                    <p className="text-white/60 text-[10px]">El Chatbot IA responderá 24/7 a los leads de tus anuncios al instante sin configurar APIs.</p>
                  </div>
                </div>
              </div>

              {/* Separador */}
              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-white/10"></div>
                <span className="flex-shrink mx-4 text-white/40 text-[10px] uppercase tracking-widest font-semibold">
                  O Si utilizas la API Oficial de Meta Developers
                </span>
                <div className="flex-grow border-t border-white/10"></div>
              </div>

              {/* Webhook Endpoints for Meta App */}
              <div className="space-y-3">
                <label className="text-[10px] uppercase font-bold text-[#D4AF37] tracking-wider block">
                  1. Configuración del Webhook en developers.facebook.com
                </label>

                <div>
                  <span className="text-[10px] text-white/60 block mb-1">Callback URL (Punto de Enlace)</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={config.webhookEndpointUrl}
                      className="flex-1 bg-[#050505] border border-white/10 rounded-xl p-2 font-mono text-[11px] text-white"
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(config.webhookEndpointUrl, 'url')}
                      className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium text-xs border border-white/10 transition cursor-pointer flex items-center gap-1"
                    >
                      {copiedKey === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'url' ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-white/60 block mb-1">Verify Token (Token de Verificación)</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={config.webhookVerifyToken}
                      className="flex-1 bg-[#050505] border border-white/10 rounded-xl p-2 font-mono text-[11px] text-white"
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(config.webhookVerifyToken, 'token')}
                      className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium text-xs border border-white/10 transition cursor-pointer flex items-center gap-1"
                    >
                      {copiedKey === 'token' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'token' ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                </div>
              </div>

                <div className="p-3 rounded-xl bg-blue-950/20 border border-blue-500/20 space-y-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5 text-blue-400 font-bold text-[10px] uppercase">
                    <Info className="w-3.5 h-3.5" />
                    <span>Suscripciones requeridas en developers.facebook.com &gt; Webhooks</span>
                  </div>
                  <ul className="space-y-1 text-white/70 text-[10px] pl-1 font-mono">
                    <li>• <strong className="text-white">Página de Facebook / Messenger:</strong> Suscribir a <span className="text-[#D4AF37]">messages</span>, <span className="text-[#D4AF37]">messaging_postbacks</span> y <span className="text-[#D4AF37]">leadgen</span>.</li>
                    <li>• <strong className="text-white">Instagram Direct:</strong> Suscribir a <span className="text-[#D4AF37]">messages</span> y <span className="text-[#D4AF37]">messaging_postbacks</span>.</li>
                    <li>• <strong className="text-white">WhatsApp Cloud API:</strong> Suscribir a <span className="text-[#D4AF37]">messages</span>.</li>
                  </ul>
                </div>

              {/* WhatsApp Cloud API Fields */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>2. Credenciales WhatsApp Cloud API / Business</span>
                  </label>
                  <a
                    href="https://developers.facebook.com/apps"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-[#D4AF37] hover:underline flex items-center gap-0.5"
                  >
                    <span>Meta Developers</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">Phone Number ID</span>
                    <input
                      type="text"
                      value={config.whatsappPhoneNumberId || ''}
                      onChange={(e) => setConfig({ ...config, whatsappPhoneNumberId: e.target.value })}
                      placeholder="Ej: 109283746501928"
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">WhatsApp Business Account ID</span>
                    <input
                      type="text"
                      value={config.whatsappBusinessAccountId || ''}
                      onChange={(e) => setConfig({ ...config, whatsappBusinessAccountId: e.target.value })}
                      placeholder="Ej: 192837465019283"
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Facebook Page / Messenger Marketplace Fields */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <label className="text-[10px] uppercase font-bold text-blue-400 tracking-wider flex items-center gap-1.5">
                  <Facebook className="w-3.5 h-3.5" />
                  <span>3. Facebook Page, Messenger & Instagram Direct</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">Facebook Page ID / Usuario</span>
                    <input
                      type="text"
                      value={config.facebookPageId || ''}
                      onChange={(e) => setConfig({ ...config, facebookPageId: e.target.value })}
                      placeholder={`Ej: ${settings?.customDomain || `${brandSlug}.com`}`}
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">Facebook App ID</span>
                    <input
                      type="text"
                      value={config.facebookAppId || ''}
                      onChange={(e) => setConfig({ ...config, facebookAppId: e.target.value })}
                      placeholder="Ej: 984729182374610"
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Automation Toggles */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/5 cursor-pointer">
                  <div className="space-y-0.5">
                    <span className="font-semibold text-white block">Auto-Crear Lead al Recibir Mensaje</span>
                    <span className="text-[10px] text-white/50">
                      Crea automáticamente el cliente en el directorio con el inmueble de interés
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.marketplaceAutoLead}
                    onChange={(e) => setConfig({ ...config, marketplaceAutoLead: e.target.checked })}
                    className="rounded bg-[#050505] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37] w-4 h-4 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/5 cursor-pointer">
                  <div className="space-y-0.5 flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#D4AF37]" />
                    <div>
                      <span className="font-semibold text-white block">Notificación Sonora en Aplicación</span>
                      <span className="text-[10px] text-white/50">
                        Reproduce un timbre ejecutivo en el navegador cuando entra un mensaje
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={playNotificationChime}
                      className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-white/70 hover:text-white"
                    >
                      Probar sonido
                    </button>
                    <input
                      type="checkbox"
                      checked={config.notificacionesSonoras}
                      onChange={(e) => setConfig({ ...config, notificacionesSonoras: e.target.checked })}
                      className="rounded bg-[#050505] border-white/20 text-[#D4AF37] focus:ring-[#D4AF37] w-4 h-4 cursor-pointer"
                    />
                  </div>
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 shadow-md"
                >
                  <Check className="w-4 h-4" />
                  <span>Guardar Configuración Meta</span>
                </button>
              </div>
            </form>
          ) : (
            /* SIMULATOR TAB */
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                  <Play className="w-4 h-4" />
                  <span>Simulador Interactivo de Captación en Vivo</span>
                </div>
                <p className="text-emerald-200/80 text-[11px] leading-relaxed">
                  Pruebe en tiempo real cómo el CRM recibe un mensaje entrante de un cliente por WhatsApp o
                  Facebook Marketplace, reproduce el timbre de alerta, crea el contacto en el directorio y registra
                  la conversación.
                </p>
              </div>

              {simStatus && (
                <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-semibold text-xs flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>{simStatus}</span>
                </div>
              )}

              {/* Quick Preset Buttons */}
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-white/40 tracking-wider block">
                  Plantillas de prueba rápida:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSimCanal('WHATSAPP');
                      setSimName('Ing. Roberto Salazar');
                      setSimPhone('+506 8844-9900');
                      setSimMessage('Hola, vi la casa en Escazú ref ESC-001. Deseo consultar si aceptan financiamiento BAC y coordinar visita para el sábado.');
                    }}
                    className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-left transition cursor-pointer"
                  >
                    <span className="font-bold text-emerald-400 block text-[11px]">WhatsApp - Comprador Escazú</span>
                    <span className="text-[10px] text-white/50">Consulta por propiedad ESC-001 con visita</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSimCanal('MESSENGER');
                      setSimName('Mónica Chavarría (Marketplace)');
                      setSimPhone('+506 7120-4455');
                      setSimMessage('Hola, vi esta propiedad en Facebook Marketplace. ¿Sigue disponible? ¿Cuánto es la prima mínima?');
                    }}
                    className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-left transition cursor-pointer"
                  >
                    <span className="font-bold text-blue-400 block text-[11px]">Facebook Marketplace</span>
                    <span className="text-[10px] text-white/50">Consulta de prima y disponibilidad</span>
                  </button>
                </div>
              </div>

              {/* Custom message form */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">Canal de Entrada</span>
                    <select
                      value={simCanal}
                      onChange={(e) => setSimCanal(e.target.value as any)}
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs"
                    >
                      <option value="WHATSAPP">WhatsApp Business</option>
                      <option value="MESSENGER">Facebook Messenger Marketplace</option>
                    </select>
                  </div>
                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">Nombre del Cliente</span>
                    <input
                      type="text"
                      value={simName}
                      onChange={(e) => setSimName(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-white/50 block mb-0.5">Teléfono</span>
                    <input
                      type="text"
                      value={simPhone}
                      onChange={(e) => setSimPhone(e.target.value)}
                      className="w-full bg-[#050505] border border-white/10 rounded-xl p-2 text-white text-xs"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Mensaje Entrante</span>
                  <textarea
                    rows={3}
                    value={simMessage}
                    onChange={(e) => setSimMessage(e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-2.5 text-white text-xs resize-none"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleRunSimulation}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Disparar Mensaje Entrante y Captar Lead</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
