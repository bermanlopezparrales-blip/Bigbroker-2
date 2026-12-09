import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Eye,
  FileText,
  Building,
  Calculator,
  ShieldCheck,
  User,
  History,
  Key,
  HelpCircle,
  X,
  Search,
  Check,
  Sparkles,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { Property, Client } from '../../types';
import { recordPropertyShare } from '../../services/propertyTrackingService';
import { isPropertyRefOrIdMatch } from '../../utils/propertyCommercialScheme';
import { useAuth } from '../../context/AuthContext';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import {
  AdvisorEmailConfig,
  SentEmailLog,
  getAdvisorEmailConfig,
  saveAdvisorEmailConfig,
  disconnectAdvisorEmail,
  sendAdvisorEmail,
  getSentEmailHistory,
  generatePropertyEmailHtml,
} from '../../services/emailService';

interface CrmEmailInboxModuleProps {
  properties: Property[];
  clients?: Client[];
  onOpenClient?: (client: Client) => void;
}

export const CrmEmailInboxModule: React.FC<CrmEmailInboxModuleProps> = ({
  properties = [],
  clients = [],
}) => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();

  // Advisor email (default to logged-in user or fallback)
  const advisorEmail = (user?.email || 'bermanlopezparrales@gmail.com').trim().toLowerCase();
  const advisorName = user?.name || settings.agencyName || 'Director Inmobiliario';

  // Config State
  const [config, setConfig] = useState<AdvisorEmailConfig | null>(null);
  const [isLoadingConfig, setIsLoadingConfig] = useState<boolean>(true);
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [appPasswordInput, setAppPasswordInput] = useState<string>('');
  const [senderNameInput, setSenderNameInput] = useState<string>(advisorName);
  const [isSavingConfig, setIsSavingConfig] = useState<boolean>(false);
  const [configError, setConfigError] = useState<string>('');

  // Active Tab
  const [activeTab, setActiveTab] = useState<'compose' | 'history' | 'guide'>('compose');

  // Compose State
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [clientSearchTerm, setClientSearchTerm] = useState<string>('');
  const [toEmail, setToEmail] = useState<string>('');
  const [clientName, setClientName] = useState<string>('');
  const [subject, setSubject] = useState<string>('');
  const [templateType, setTemplateType] = useState<
    'FICHA_PROPIEDAD' | 'DOSSIER_CMA' | 'EXPEDIENTE_LEGAL' | 'GENERAL'
  >('FICHA_PROPIEDAD');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(properties[0]?.id || '');
  const [propertySearchTerm, setPropertySearchTerm] = useState<string>('');
  const [personalNote, setPersonalNote] = useState<string>('');
  const [customBody, setCustomBody] = useState<string>('');
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);

  // History State
  const [historyLogs, setHistoryLogs] = useState<SentEmailLog[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [selectedLogForDetail, setSelectedLogForDetail] = useState<SentEmailLog | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Load Config on Mount
  const refreshConfig = async () => {
    setIsLoadingConfig(true);
    try {
      const data = await getAdvisorEmailConfig(advisorEmail);
      setConfig(data);
      if (data.senderName) setSenderNameInput(data.senderName);
    } catch {
      // Ignored
    } finally {
      setIsLoadingConfig(false);
    }
  };

  const refreshHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const logs = await getSentEmailHistory(advisorEmail);
      setHistoryLogs(logs);
    } catch {
      // Ignored
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    refreshConfig();
    refreshHistory();
  }, [advisorEmail]);

  // Selected Property Object
  const selectedProperty = useMemo(() => {
    return properties.find((p) => p.id === selectedPropertyId) || properties[0];
  }, [properties, selectedPropertyId]);

  // Autocomplete filtered clients
  const filteredClients = useMemo(() => {
    if (!clientSearchTerm.trim()) return clients.slice(0, 8);
    const term = clientSearchTerm.toLowerCase();
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        (c.email && c.email.toLowerCase().includes(term)) ||
        (c.phone && c.phone.includes(term))
    );
  }, [clients, clientSearchTerm]);

  // Handle client select
  const handleSelectClient = (c: Client) => {
    setSelectedClientId(c.id);
    setClientName(c.name);
    setToEmail(c.email || '');
    setClientSearchTerm(c.name);
    if (!subject) {
      setSubject(`Propiedades de Interés - ${settings.agencyName || 'Berman Bienes Raíces'}`);
    }
  };

  // Generate Current HTML preview / payload
  const currentGeneratedHtml = useMemo(() => {
    if (templateType === 'FICHA_PROPIEDAD' && selectedProperty) {
      return generatePropertyEmailHtml(
        selectedProperty,
        {
          name: senderNameInput || advisorName,
          email: advisorEmail,
          phoneWhatsapp: '+506 7025-5586',
          role: 'Director Inmobiliario',
        },
        {
          agencyName: settings.agencyName || 'Berman Bienes Raíces',
          customDomain: settings.customDomain || 'bermanbienesraices.com',
        },
        personalNote
      );
    }

    if (templateType === 'DOSSIER_CMA') {
      const brand = settings.agencyName || 'Berman Bienes Raíces';
      return `<!DOCTYPE html>
<html>
<body style="background:#0F172A;color:#F8FAFC;font-family:sans-serif;padding:24px;">
  <div style="max-width:600px;margin:auto;background:#0A0A0A;border:1px solid #D4AF37;border-radius:16px;padding:28px;">
    <h2 style="color:#D4AF37;margin-top:0;">Dossier CMA • Dictamen Técnico de Valuación</h2>
    <p>Estimado/a ${clientName || 'Cliente'},</p>
    <p>${personalNote || 'Adjuntamos el informe técnico comparativo de mercado y opinión de valor comercial preparado bajo normativa oficial de valuación.'}</p>
    <div style="background:#161616;border-radius:12px;padding:16px;margin:20px 0;border-left:4px solid #D4AF37;">
      <strong>Inmueble:</strong> ${selectedProperty ? selectedProperty.title : 'Estudio de Mercado'}<br>
      <strong>Ubicación:</strong> ${selectedProperty ? selectedProperty.location : 'Costa Rica'}<br>
      <strong>Precio Sugerido Dictaminado:</strong> ${selectedProperty ? `$${selectedProperty.priceUsd.toLocaleString()} USD` : 'Según Muestra'}
    </div>
    <p>Para consultas técnicas sobre la fijación de precio o el expediente documental, quedo a su entera disposición.</p>
    <hr style="border:none;border-top:1px solid #333;margin:20px 0;">
    <small style="color:#94A3B8;">${brand} • ${senderNameInput || advisorName} (${advisorEmail})</small>
  </div>
</body>
</html>`;
    }

    if (templateType === 'EXPEDIENTE_LEGAL') {
      return `<!DOCTYPE html>
<html>
<body style="background:#0F172A;color:#F8FAFC;font-family:sans-serif;padding:24px;">
  <div style="max-width:600px;margin:auto;background:#0A0A0A;border:1px solid rgba(255,255,255,0.15);border-radius:16px;padding:28px;">
    <h2 style="color:#10B981;margin-top:0;">Expediente Legal & Documental Verificado</h2>
    <p>Estimado/a ${clientName || 'Cliente'},</p>
    <p>${personalNote || 'Le compartimos el estatus de revisión documental y factibilidad técnica de servicios para el inmueble de referencia.'}</p>
    <ul>
      <li><strong>Plano Catastrado:</strong> Registrado y visado municipalmente conforme.</li>
      <li><strong>Viabilidad de Agua:</strong> Carta de disponibilidad de agua potable vigente (AyA/ASADA).</li>
      <li><strong>Energía Eléctrica:</strong> Servicio disponible y activo.</li>
      <li><strong>Uso de Suelo:</strong> Certificación municipal de uso conforme.</li>
    </ul>
    <p>Documentación lista para trámite notarial o formalización de crédito hipotecario bancario.</p>
  </div>
</body>
</html>`;
    }

    // GENERAL
    return `<!DOCTYPE html>
<html>
<body style="background:#0F172A;color:#F8FAFC;font-family:sans-serif;padding:24px;">
  <div style="max-width:600px;margin:auto;background:#0A0A0A;border:1px solid rgba(255,255,255,0.15);border-radius:16px;padding:28px;">
    <p>Estimado/a ${clientName || 'Cliente'},</p>
    <p style="white-space:pre-wrap;line-height:1.6;">${customBody || personalNote || 'Saludos cordiales.'}</p>
    <hr style="border:none;border-top:1px solid #333;margin:20px 0;">
    <small style="color:#94A3B8;">${settings.agencyName || 'Berman Bienes Raíces'} • ${senderNameInput || advisorName} (${advisorEmail})</small>
  </div>
</body>
</html>`;
  }, [
    templateType,
    selectedProperty,
    senderNameInput,
    advisorName,
    advisorEmail,
    settings,
    personalNote,
    clientName,
    customBody,
  ]);

  // Set default subject on template change
  useEffect(() => {
    if (templateType === 'FICHA_PROPIEDAD' && selectedProperty) {
      setSubject(`Ficha Técnica: ${selectedProperty.title} (Ref: ${selectedProperty.ref})`);
    } else if (templateType === 'DOSSIER_CMA') {
      setSubject(`Dictamen Técnico Pericial CMA - ${settings.agencyName || 'Berman Bienes Raíces'}`);
    } else if (templateType === 'EXPEDIENTE_LEGAL') {
      setSubject(`Expediente Legal & Servicios: ${selectedProperty ? selectedProperty.title : 'Inmueble'}`);
    }
  }, [templateType, selectedProperty]);

  // Handle Save Google App Password
  const handleSaveAppPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appPasswordInput.trim()) {
      setConfigError('Por favor ingresa la Contraseña de aplicación de 16 caracteres de Google.');
      return;
    }

    setIsSavingConfig(true);
    setConfigError('');

    const res = await saveAdvisorEmailConfig(
      advisorEmail,
      appPasswordInput.trim(),
      senderNameInput.trim() || advisorName
    );

    setIsSavingConfig(false);

    if (res.success) {
      setShowConfigModal(false);
      setAppPasswordInput('');
      refreshConfig();
      showToast('¡Cuenta de Gmail conectada y verificada exitosamente!');
    } else {
      setConfigError(
        res.error ||
          'No se pudo verificar con Google. Asegúrate de tener la Verificación en 2 Pasos activada y haber generado una Contraseña de Aplicación.'
      );
    }
  };

  // Handle Disconnect
  const handleDisconnect = async () => {
    if (
      !confirm('¿Deseas desvincular tu cuenta de Gmail de BrokerFlow? Podrás reconectarla cuando gustes.')
    ) {
      return;
    }
    await disconnectAdvisorEmail(advisorEmail);
    refreshConfig();
    showToast('Cuenta de Gmail desvinculada.');
  };

  // Handle Send Email
  const handleSendEmail = async () => {
    if (!toEmail.trim()) {
      showToast('Por favor especifica el correo del destinatario.');
      return;
    }
    if (!config?.isConfigured) {
      setShowConfigModal(true);
      showToast('Conecta tu cuenta de Gmail con tu Contraseña de aplicación para enviar.');
      return;
    }

    setIsSending(true);
    let finalHtml = currentGeneratedHtml;
    if (selectedProperty) {
      try {
        const shareRes = await recordPropertyShare({
          channel: 'EMAIL',
          property: selectedProperty,
          clientId: selectedClient?.id,
          clientNombre: clientName.trim() || selectedClient?.nombre,
          clientTelefono: selectedClient?.telefono,
          clientEmail: toEmail.trim(),
          asesor: config?.senderName || advisorEmail,
          advisorEmail,
        });

        if (shareRes?.trackingToken) {
          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://bermanbienesraices.com';
          const pixelTag = `<img src="${origin}/api/email/track/open?tid=${shareRes.trackingToken}&pid=${encodeURIComponent(selectedProperty.ref)}&cid=${encodeURIComponent(selectedClient?.id || '')}" width="1" height="1" style="display:none;" alt="" />`;
          finalHtml = finalHtml + pixelTag;
        }
      } catch (errShare) {
        console.warn('Error registrando telemetría email:', errShare);
      }
    }

    const res = await sendAdvisorEmail({
      fromEmail: advisorEmail,
      to: toEmail.trim(),
      clientName: clientName.trim(),
      subject: subject.trim() || 'Ficha Inmobiliaria Oficial',
      html: finalHtml,
      propertyRef: selectedProperty?.ref || '',
      propertyTitle: selectedProperty?.title || '',
      type: templateType,
    });
    setIsSending(false);

    if (res.success) {
      showToast('✅ Correo enviado exitosamente a ' + toEmail);
      refreshHistory();
      // Reset form partially
      setPersonalNote('');
      if (templateType === 'GENERAL') setCustomBody('');
    } else {
      showToast('❌ Error: ' + (res.error || 'No se pudo enviar el correo'));
    }
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-[9995] bg-[#D4AF37] text-black px-4 py-2.5 rounded-xl font-medium text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Banner / Estado de Conexión de Gmail */}
      <div className="bg-[#0A0A0A] rounded-2xl p-6 border border-white/10 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0 shadow-inner">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Módulo Oficial de Correo Gmail
              </h1>
              {config?.isConfigured ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Conectado como {advisorEmail}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Sin Contraseña de Aplicación
                </span>
              )}
            </div>
            <p className="text-white/60 text-xs sm:text-sm mt-1 max-w-2xl">
              Envía fichas de propiedades, estudios CMA y expedientes legales directamente desde tu
              cuenta <strong className="text-white">{advisorEmail}</strong> con diseño de alta gama,
              sin almacenar correos pesados ni saturar el servidor.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {config?.isConfigured ? (
            <>
              <button
                type="button"
                onClick={() => setShowConfigModal(true)}
                className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 text-xs font-medium flex items-center gap-2 transition cursor-pointer"
                title="Editar contraseña o nombre de remitente"
              >
                <Key className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Configuración</span>
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-medium transition cursor-pointer"
              >
                Desconectar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfigModal(true)}
              className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold flex items-center gap-2 transition shadow cursor-pointer"
            >
              <Key className="w-4 h-4" />
              <span>Conectar mi Gmail (1 Minuto)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10 text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-blue-400" />
            <span>Guía Paso a Paso</span>
          </button>
        </div>
      </div>

      {/* Tabs de Navegación del Módulo */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('compose')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'compose'
              ? 'bg-[#D4AF37] text-black shadow'
              : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Redactar Correo</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('history');
            refreshHistory();
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'history'
              ? 'bg-[#D4AF37] text-black shadow'
              : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Historial de Envíos ({historyLogs.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('guide')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'guide'
              ? 'bg-[#D4AF37] text-black shadow'
              : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
          }`}
        >
          <Key className="w-3.5 h-3.5" />
          <span>Guía Google (1 Minuto)</span>
        </button>
      </div>

      {/* TAB 1: REDACTAR CORREO */}
      {activeTab === 'compose' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Panel Izquierdo: Formulario */}
          <div className="lg:col-span-7 space-y-5">
            {/* 1. Selección de Plantilla */}
            <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-3">
              <label className="text-xs font-semibold text-white/80 uppercase tracking-wider block">
                1. Selecciona la Plantilla a Enviar
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setTemplateType('FICHA_PROPIEDAD')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                    templateType === 'FICHA_PROPIEDAD'
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow'
                      : 'bg-white/5 border-white/10 text-white/70 hover:border-white/20'
                  }`}
                >
                  <Building className="w-4 h-4 text-[#D4AF37]" />
                  <span className="text-xs font-bold block">Ficha de Propiedad</span>
                  <span className="text-[10px] text-white/50">Foto, precio y ficha</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTemplateType('DOSSIER_CMA')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                    templateType === 'DOSSIER_CMA'
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow'
                      : 'bg-white/5 border-white/10 text-white/70 hover:border-white/20'
                  }`}
                >
                  <Calculator className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold block">Dossier CMA</span>
                  <span className="text-[10px] text-white/50">Valuación oficial</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTemplateType('EXPEDIENTE_LEGAL')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                    templateType === 'EXPEDIENTE_LEGAL'
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow'
                      : 'bg-white/5 border-white/10 text-white/70 hover:border-white/20'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-bold block">Expediente Legal</span>
                  <span className="text-[10px] text-white/50">Agua, plano y uso</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTemplateType('GENERAL')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                    templateType === 'GENERAL'
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow'
                      : 'bg-white/5 border-white/10 text-white/70 hover:border-white/20'
                  }`}
                >
                  <Mail className="w-4 h-4 text-blue-400" />
                  <span className="text-xs font-bold block">Mensaje Libre</span>
                  <span className="text-[10px] text-white/50">Texto personalizado</span>
                </button>
              </div>
            </div>

            {/* 2. Selector de Propiedad (si aplica) */}
            {templateType === 'FICHA_PROPIEDAD' && (
              <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-white/80 uppercase tracking-wider block">
                    2. Selecciona la Propiedad del Inventario
                  </label>
                  <span className="text-xs text-white/40">{properties.length} disponibles</span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-white/40 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={propertySearchTerm}
                    onChange={(e) => setPropertySearchTerm(e.target.value)}
                    placeholder="Buscar por ID, REF o título..."
                    className="w-full pl-9 pr-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-white/30 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="max-h-52 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                  {properties
                    .filter((p) => {
                      if (!propertySearchTerm.trim()) return true;
                      const t = propertySearchTerm.toLowerCase();
                      return (
                        isPropertyRefOrIdMatch(p, propertySearchTerm) ||
                        (p.title && p.title.toLowerCase().includes(t)) ||
                        (p.location && p.location.toLowerCase().includes(t))
                      );
                    })
                    .slice(0, 15)
                    .map((p) => {
                      const isSelected = p.id === selectedPropertyId;
                      return (
                        <div
                          key={p.id}
                          onClick={() => setSelectedPropertyId(p.id)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition ${
                            isSelected
                              ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                              : 'bg-white/5 border-white/5 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={p.imageUrl || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=150&q=80'}
                              alt={p.title}
                              className="w-10 h-10 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-[#D4AF37] font-bold">
                                  {p.ref}
                                </span>
                                <h4 className="text-xs font-semibold text-white truncate">
                                  {p.title}
                                </h4>
                              </div>
                              <p className="text-[11px] text-white/50 truncate">
                                {p.location} • ${p.priceUsd ? p.priceUsd.toLocaleString() : '0'} USD
                              </p>
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 3. Destinatario & Cliente */}
            <div className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 space-y-4">
              <label className="text-xs font-semibold text-white/80 uppercase tracking-wider block">
                3. Destinatario del Correo
              </label>

              {/* Autocomplete de Clientes CRM */}
              <div className="space-y-1.5">
                <span className="text-xs text-white/60">Seleccionar Cliente del CRM (opcional):</span>
                <div className="relative">
                  <User className="w-4 h-4 text-white/40 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={clientSearchTerm}
                    onChange={(e) => setClientSearchTerm(e.target.value)}
                    placeholder="Escribe el nombre o teléfono del cliente..."
                    className="w-full pl-9 pr-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-white/30 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {clientSearchTerm.trim() && filteredClients.length > 0 && (
                  <div className="max-h-36 overflow-y-auto bg-[#141414] border border-white/15 rounded-xl p-1.5 space-y-1 mt-1 shadow-2xl">
                    {filteredClients.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => handleSelectClient(c)}
                        className="p-2 rounded-lg hover:bg-white/10 cursor-pointer flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-white">{c.name}</span>
                          <span className="text-white/50 ml-2">
                            {c.email || c.phone || 'Sin datos de contacto'}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#D4AF37] font-semibold">Seleccionar</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Correo y Nombre Manual */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-white/60 block mb-1">
                    Correo del Destinatario *
                  </label>
                  <input
                    type="email"
                    value={toEmail}
                    onChange={(e) => setToEmail(e.target.value)}
                    placeholder="cliente@ejemplo.com"
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-[#D4AF37]"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] text-white/60 block mb-1">Nombre del Cliente</label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ej: Lic. Carlos Mendoza"
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Asunto */}
              <div>
                <label className="text-[11px] text-white/60 block mb-1">Asunto del Correo *</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Asunto oficial..."
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* Nota Personal del Asesor */}
              <div>
                <label className="text-[11px] text-white/60 block mb-1">
                  Mensaje o Nota Personal del Asesor (Opcional):
                </label>
                <textarea
                  rows={3}
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                  placeholder="Estimado cliente, con gusto le comparto la ficha con los detalles acordados..."
                  className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
                />
              </div>

              {templateType === 'GENERAL' && (
                <div>
                  <label className="text-[11px] text-white/60 block mb-1">Cuerpo del Mensaje *</label>
                  <textarea
                    rows={6}
                    value={customBody}
                    onChange={(e) => setCustomBody(e.target.value)}
                    placeholder="Escribe el contenido del mensaje formal..."
                    className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
                  />
                </div>
              )}
            </div>

            {/* Botón de Envío */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSendEmail}
                disabled={isSending || !toEmail.trim()}
                className="flex-1 py-3 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-50 text-black font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg cursor-pointer"
              >
                {isSending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                    <span>Enviando por Gmail...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 text-black" />
                    <span>Enviar Correo Oficial desde {advisorEmail}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs flex items-center gap-2 transition cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>Vista Previa</span>
              </button>
            </div>
          </div>

          {/* Panel Derecho: Live Preview */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#0A0A0A] rounded-2xl border border-white/10 overflow-hidden shadow-xl sticky top-20">
              <div className="p-4 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#D4AF37]" />
                  <span className="text-xs font-bold text-white">Vista Previa en Vivo</span>
                </div>
                <span className="text-[10px] text-white/40 uppercase tracking-wider font-mono">
                  Diseño Responsive
                </span>
              </div>

              <div className="p-3 bg-[#0F172A] max-h-[640px] overflow-y-auto custom-scrollbar">
                <iframe
                  title="Live Email Preview"
                  srcDoc={currentGeneratedHtml}
                  className="w-full h-[580px] rounded-xl border border-white/10 bg-black"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HISTORIAL DE ENVÍOS */}
      {activeTab === 'history' && (
        <div className="bg-[#0A0A0A] rounded-2xl p-6 border border-white/10 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Historial de Correos Enviados</h3>
              <p className="text-xs text-white/50">
                Registro de comunicaciones enviadas a través de Gmail ({advisorEmail})
              </p>
            </div>
            <button
              type="button"
              onClick={refreshHistory}
              disabled={isLoadingHistory}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white text-xs flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHistory ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
          </div>

          {historyLogs.length === 0 ? (
            <div className="p-12 text-center text-white/40 space-y-2 border border-dashed border-white/10 rounded-xl">
              <Mail className="w-8 h-8 mx-auto opacity-40 text-[#D4AF37]" />
              <p className="text-xs">Aún no has enviado correos desde este módulo.</p>
              <button
                type="button"
                onClick={() => setActiveTab('compose')}
                className="mt-2 px-3 py-1.5 bg-[#D4AF37] text-black font-semibold text-xs rounded-lg inline-block"
              >
                Redactar primer correo
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-white/50 text-[11px] uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Fecha</th>
                    <th className="pb-3 font-semibold">Destinatario</th>
                    <th className="pb-3 font-semibold">Asunto</th>
                    <th className="pb-3 font-semibold">Tipo</th>
                    <th className="pb-3 font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {historyLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.02] transition">
                      <td className="py-3 text-white/60 font-mono text-[11px] whitespace-nowrap">
                        {new Date(log.date).toLocaleDateString('es-CR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 font-medium text-white">
                        <div>{log.clientName || log.to}</div>
                        <div className="text-[11px] text-white/40">{log.to}</div>
                      </td>
                      <td className="py-3 text-white/80 max-w-xs truncate">
                        {log.subject}
                        {log.propertyRef && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-white/10 text-[#D4AF37] text-[10px] font-mono">
                            {log.propertyRef}
                          </span>
                        )}
                      </td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-white/80">
                          {log.type}
                        </span>
                      </td>
                      <td className="py-3">
                        {log.status === 'SENT' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Enviado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-400 font-semibold text-[11px]">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Falló
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GUÍA GOOGLE PASO A PASO */}
      {activeTab === 'guide' && (
        <div className="bg-[#0A0A0A] rounded-2xl p-6 sm:p-8 border border-white/10 space-y-6 shadow-xl max-w-3xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                Guía Rápida: Cómo Obtener tu Contraseña de Aplicación de Google
              </h3>
              <p className="text-xs text-white/50">
                Google requiere una clave especial de 16 letras para aplicaciones seguras como
                BrokerFlow. Toma menos de 1 minuto generarla.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Paso 1 */}
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-black font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <h4 className="text-sm font-bold text-white">
                  Verificar que tengas 'Verificación en 2 Pasos' activa
                </h4>
              </div>
              <p className="text-xs text-white/70 pl-8 leading-relaxed">
                Google solo permite generar contraseñas de aplicación si tu cuenta de Gmail tiene la
                seguridad en 2 pasos activada (con tu teléfono o autenticador).
              </p>
              <div className="pl-8 pt-1">
                <a
                  href="https://myaccount.google.com/signinoptions/two-step-verification"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#D4AF37] hover:underline font-semibold"
                >
                  <span>Abrir Verificación en 2 Pasos en Google</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Paso 2 */}
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-black font-bold text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <h4 className="text-sm font-bold text-white">
                  Entrar a 'Contraseñas de aplicaciones'
                </h4>
              </div>
              <p className="text-xs text-white/70 pl-8 leading-relaxed">
                Haz clic en el enlace oficial de Google para contraseñas de aplicaciones. Si te pide
                iniciar sesión, usa tu cuenta de Gmail habitual (<strong className="text-white">{advisorEmail}</strong>).
              </p>
              <div className="pl-8 pt-1">
                <a
                  href="https://myaccount.google.com/apppasswords"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-xs text-[#D4AF37] hover:bg-[#D4AF37]/25 font-bold transition"
                >
                  <span>Ir a Google Contraseñas de Aplicaciones</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Paso 3 */}
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-black font-bold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <h4 className="text-sm font-bold text-white">
                  Crear la contraseña y pegarla en BrokerFlow
                </h4>
              </div>
              <p className="text-xs text-white/70 pl-8 leading-relaxed">
                En el campo "Nombre de la aplicación", escribe <strong className="text-white">BrokerFlow</strong> y
                haz clic en <strong className="text-white">Crear</strong>. Google te mostrará un código de 16
                caracteres (ejemplo: <code className="bg-white/10 px-1.5 py-0.5 rounded text-[#D4AF37]">abcd efgh ijkl mnop</code>).
                Copia ese código y pégalo aquí en BrokerFlow.
              </p>
              <div className="pl-8 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfigModal(true)}
                  className="px-4 py-2 bg-[#D4AF37] text-black font-bold text-xs rounded-xl shadow cursor-pointer"
                >
                  Conectar mi Contraseña Ahora
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIGURACIÓN DE CONTRASEÑA */}
      {showConfigModal && (
        <div className="fixed inset-0 z-[9990] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121212] border border-[#D4AF37]/40 rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Key className="w-5 h-5 text-[#D4AF37]" />
                <h3 className="text-sm font-bold text-white">Conexión Segura con Gmail</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="p-1.5 text-white/60 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAppPassword} className="space-y-4">
              <div>
                <label className="text-[11px] text-white/60 block mb-1">Cuenta de Gmail</label>
                <input
                  type="text"
                  value={advisorEmail}
                  disabled
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white/70 text-xs font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] text-white/60 block mb-1">
                  Nombre visible del Remitente
                </label>
                <input
                  type="text"
                  value={senderNameInput}
                  onChange={(e) => setSenderNameInput(e.target.value)}
                  placeholder="Ej: Berman López - Berman Bienes Raíces"
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="text-[11px] text-white/60 block mb-1">
                  Contraseña de Aplicación de Google (16 letras) *
                </label>
                <input
                  type="password"
                  value={appPasswordInput}
                  onChange={(e) => setAppPasswordInput(e.target.value)}
                  placeholder="xxxx xxxx xxxx xxxx"
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-[#D4AF37]"
                  required
                />
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[10px] text-white/40">Generada en Google Security</span>
                  <a
                    href="https://myaccount.google.com/apppasswords"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-[#D4AF37] hover:underline flex items-center gap-1 font-semibold"
                  >
                    <span>Generar en Google</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {configError && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <span>{configError}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowConfigModal(false)}
                  className="px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingConfig}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold flex items-center gap-1.5 shadow"
                >
                  {isSavingConfig ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Verificando con Google...</span>
                    </>
                  ) : (
                    <span>Verificar y Guardar</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE VISTA PREVIA COMPLETA */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-[9990] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121212] border border-white/20 rounded-2xl w-full max-w-3xl h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="text-sm font-bold text-white">Vista Previa del Correo Oficial</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="p-1.5 text-white/60 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 p-4 bg-[#0F172A] overflow-hidden">
              <iframe
                title="Full Email Preview"
                srcDoc={currentGeneratedHtml}
                className="w-full h-full rounded-xl border border-white/10 bg-black"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
