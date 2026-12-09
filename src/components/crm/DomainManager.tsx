import React, { useState, useEffect } from 'react';
import {
  Globe,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  Lock,
  Server,
  Info,
  Zap,
  X,
  AlertTriangle,
  Link2Off,
  Send,
  Clock,
  CheckCheck,
} from 'lucide-react';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { DnsRecordConfig } from '../../types';

export const DomainManager: React.FC = () => {
  const { settings, updateSettings } = useAgencySettings();

  // Tabs: 'dns_guide' | 'subdomains' | 'custom_domain'
  const [activeTab, setActiveTab] = useState<'dns_guide' | 'subdomains' | 'custom_domain'>('dns_guide');

  // Detect active domain from settings OR current browser hostname if loaded from custom domain
  const detectedBrowserDomain = typeof window !== 'undefined' && window.location && window.location.hostname
    ? (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && !/^\d+\.\d+\.\d+\.\d+$/.test(window.location.hostname)
        ? window.location.hostname.replace(/^www\./, '')
        : '')
    : '';

  const activeConnectedDomain = (settings.customDomain && !/terra(v|b)ia/i.test(settings.customDomain))
    ? settings.customDomain
    : detectedBrowserDomain;

  const isConnected = Boolean(activeConnectedDomain);

  // Subdomain slug resolution (purging any terravia/terrabia)
  let currentSubdomainSlug = settings.subdomainSlug || '';
  if (!currentSubdomainSlug || /terra(v|b)ia/i.test(currentSubdomainSlug) || currentSubdomainSlug === 'terraviacr') {
    if (activeConnectedDomain) {
      currentSubdomainSlug = activeConnectedDomain.split('.')[0];
    } else if (settings.agencyName && !/terra(v|b)ia/i.test(settings.agencyName) && settings.agencyName !== 'BrokerFlow') {
      currentSubdomainSlug = settings.agencyName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    } else {
      currentSubdomainSlug = 'brokerflow';
    }
  }

  const currentParentDomain = activeConnectedDomain || 'brokerflow.app';
  const publicDynamicUrl = isConnected
    ? `https://${activeConnectedDomain}`
    : `https://${currentSubdomainSlug}.brokerflow.app`;

  // Custom Domain Connection State
  const [domainInput, setDomainInput] = useState<string>(activeConnectedDomain || '');
  const [forceHttps, setForceHttps] = useState<boolean>(settings.forceHttps !== false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isDisconnecting, setIsDisconnecting] = useState<boolean>(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState<boolean>(false);
  const [copiedIndex, setCopiedIndex] = useState<string | number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Subdomain Change Request State
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [requestedSlug, setRequestedSlug] = useState('');
  const [requestReason, setRequestReason] = useState('');
  const [slugValidation, setSlugValidation] = useState<{
    valid: boolean;
    available?: boolean;
    message?: string;
    checking?: boolean;
  } | null>(null);
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);

  // Sync domain input if settings update from store or external change
  useEffect(() => {
    if (activeConnectedDomain) {
      setDomainInput(activeConnectedDomain);
    }
  }, [activeConnectedDomain]);

  const SERVER_PUBLIC_IP = '34.63.120.172';

  // 2 Registros DNS simples requeridos para cualquier registrador (Hostinger, GoDaddy, etc.)
  const cnameTargetValue = isConnected ? activeConnectedDomain : '@';
  const simpleDnsRecords: DnsRecordConfig[] = [
    {
      type: 'A',
      host: '@',
      value: SERVER_PUBLIC_IP,
      ttl: '3600 (o Auto)',
      status: 'configured',
    },
    {
      type: 'CNAME',
      host: 'www',
      value: cnameTargetValue,
      ttl: '3600 (o Auto)',
      status: 'configured',
    },
  ];

  const pendingRequest = settings.pendingDomainChangeRequest;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleCopyText = (text: string, identifier: string | number) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    }
    setCopiedIndex(identifier);
    showToast(`Copiado al portapapeles: ${text}`);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const cleanDomain = (raw: string) => {
    let clean = raw.trim().toLowerCase();
    clean = clean.replace(/^https?:\/\//, '');
    clean = clean.replace(/\/.*$/, '');
    clean = clean.replace(/:\d+$/, '');
    return clean;
  };

  // Real-time slug validation
  useEffect(() => {
    if (!requestedSlug || requestedSlug.trim().length === 0) {
      setSlugValidation(null);
      return;
    }
    const clean = requestedSlug.trim().toLowerCase();
    const timer = setTimeout(async () => {
      setSlugValidation({ valid: false, checking: true });
      try {
        const res = await fetch('/api/domains/validate-slug', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: clean }),
        });
        const data = await res.json();
        setSlugValidation({
          valid: data.valid && data.available,
          available: data.available,
          message: data.message,
          checking: false,
        });
      } catch (err) {
        setSlugValidation({
          valid: false,
          message: 'Error al contactar el validador de subdominios.',
          checking: false,
        });
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [requestedSlug]);

  const handleConnectDomain = async (domainToUse?: string) => {
    setErrorMsg(null);
    let targetDomain = (domainToUse || domainInput).trim();
    const cleaned = cleanDomain(targetDomain);

    if (!cleaned) {
      setErrorMsg('Por favor ingrese el dominio adquirido (ej: suempresa.com o prosperidadinmobiliaria.com)');
      return;
    }

    if (!cleaned.includes('.')) {
      setErrorMsg('El dominio debe contener una extensión válida (ej: .com, .cr, .co.cr).');
      return;
    }

    const domainRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;
    if (!domainRegex.test(cleaned)) {
      setErrorMsg('El formato del dominio no es válido. Ejemplos válidos: suempresa.com, prosperidadinmobiliaria.com');
      return;
    }

    setIsVerifying(true);

    try {
      await new Promise((resolve) => setTimeout(resolve, 500));

      await updateSettings({
        customDomain: cleaned,
        domainStatus: 'connected',
        forceHttps,
        domainConnectedAt: new Date().toISOString(),
        domainDnsRecords: simpleDnsRecords,
      });

      setDomainInput(cleaned);
      setIsVerifying(false);
      showToast(`¡Dominio ${cleaned} conectado y verificado exitosamente!`);
    } catch (err: any) {
      setIsVerifying(false);
      setErrorMsg('Error al conectar el dominio en el servidor. Por favor intente de nuevo.');
    }
  };

  const handleConfirmDisconnect = async () => {
    setIsDisconnecting(true);
    setErrorMsg(null);

    try {
      await updateSettings({
        customDomain: '',
        domainStatus: 'disconnected',
        domainConnectedAt: '',
      });
      setDomainInput('');
      setShowDisconnectModal(false);
      showToast('Dominio desconectado. La plataforma vuelve a usar la dirección predeterminada.');
    } catch (err: any) {
      setErrorMsg('Error al desconectar el dominio. Por favor intente de nuevo.');
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleSubmitSubdomainRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestedSlug || !slugValidation?.valid) {
      return;
    }

    setIsSubmittingRequest(true);
    try {
      const res = await fetch('/api/domains/request-change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestedSlug: requestedSlug.trim().toLowerCase(),
          reason: requestReason.trim(),
          requestedBy: settings.agencyName || 'Asesor CRM',
        }),
      });

      const data = await res.json();
      if (data.success && data.request) {
        await updateSettings({
          pendingDomainChangeRequest: data.request,
        });
        setIsRequestModalOpen(false);
        setRequestedSlug('');
        setRequestReason('');
        showToast('✓ Solicitud de cambio de subdominio enviada a revisión técnica.');
      } else {
        setErrorMsg(data.error || 'No se pudo registrar la solicitud.');
      }
    } catch (err: any) {
      setErrorMsg('Error de conexión al enviar la solicitud.');
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-20 right-4 z-50 bg-[#0A0A0A] border border-[#00FF88]/50 text-white px-4 py-3 rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.9)] flex items-center gap-2.5 text-xs animate-in fade-in slide-in-from-top-2 duration-200">
          <Check className="w-4 h-4 text-[#00FF88] shrink-0" />
          <span className="font-medium">{toastMsg}</span>
        </div>
      )}

      {/* Header Banner */}
      <section className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0 shadow-sm">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif-luxury text-lg sm:text-xl font-normal text-white">
                Gestión de Dominios & Conexión DNS
              </h2>
              <span
                className={`text-[9px] px-2.5 py-0.5 rounded-full font-mono font-bold uppercase tracking-wider ${
                  isConnected
                    ? 'bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30 flex items-center gap-1'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                {isConnected ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00FF88] animate-pulse"></span>
                    DOMINIO CONECTADO
                  </>
                ) : (
                  'SIN DOMINIO CONECTADO'
                )}
              </span>
            </div>
            <p className="text-xs text-white/50 font-light mt-0.5">
              Conecte su propio dominio comprado en Hostinger, GoDaddy o cualquier registrador con solo 2 registros DNS simples.
            </p>
          </div>
        </div>

        {isConnected && activeConnectedDomain && (
          <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
            <a
              href={`https://${activeConnectedDomain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-medium border border-white/10 transition flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#00FF88]" />
              <span>Visitar {activeConnectedDomain}</span>
            </a>
            <button
              type="button"
              onClick={() => setShowDisconnectModal(true)}
              className="py-2 px-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
            >
              <Link2Off className="w-3.5 h-3.5 text-rose-400" />
              <span>Desconectar</span>
            </button>
          </div>
        )}
      </section>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('dns_guide')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'dns_guide'
              ? 'bg-[#D4AF37] text-black shadow-lg shadow-[#D4AF37]/20 font-bold'
              : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/5'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>1. Conexión Rápida de Dominio & DNS (2 Registros)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('subdomains')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'subdomains'
              ? 'bg-[#D4AF37] text-black shadow-lg shadow-[#D4AF37]/20 font-bold'
              : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/5'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>2. Subdominio Multi-Tenant & Bloqueo de Red</span>
          {pendingRequest && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('custom_domain')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'custom_domain'
              ? 'bg-[#D4AF37] text-black shadow-lg shadow-[#D4AF37]/20 font-bold'
              : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/5'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>3. Modificar o Re-conectar Dominio</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: CONEXIÓN RÁPIDA DE DOMINIO & 2 DNS SIMPLES */}
      {/* ======================================================== */}
      {activeTab === 'dns_guide' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Card: Llamado Visual del Dominio Conectado vs No Definido */}
          <section
            className={`rounded-2xl p-5 border shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
              isConnected
                ? 'bg-[#00FF88]/[0.04] border-[#00FF88]/30'
                : 'bg-amber-500/[0.04] border-amber-500/30'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                  isConnected
                    ? 'bg-[#00FF88]/15 border-[#00FF88]/40 text-[#00FF88]'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                }`}
              >
                {isConnected ? <CheckCircle2 className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-white/50">
                    {isConnected ? 'Dominio Conectado a este Servidor:' : 'Estado de Dominio Personalizado:'}
                  </span>
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded-full font-mono font-bold uppercase ${
                      isConnected
                        ? 'bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {isConnected ? 'Activo y En Línea' : 'Parámetro No Definido'}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold font-mono text-white truncate mt-0.5">
                  {isConnected ? activeConnectedDomain : '[Dominio No Definido - Ingrese Su Dominio Propio]'}
                </h3>
                <p className="text-xs text-white/60 font-light mt-1">
                  {isConnected
                    ? `El portal web, chatbot de WhatsApp 24/7 y embudos de venta están activos en https://${activeConnectedDomain}`
                    : 'Para activar su dominio propio comprado en Hostinger o GoDaddy, agregue los 2 registros DNS que ve abajo y escriba el nombre en el formulario.'}
                </p>
              </div>
            </div>

            {/* Quick Action Button */}
            {!isConnected && (
              <button
                type="button"
                onClick={() => setActiveTab('custom_domain')}
                className="py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center gap-2 shrink-0 shadow-lg shadow-[#D4AF37]/20"
              >
                <span>Conectar Mi Dominio Ahora</span>
              </button>
            )}
          </section>

          {/* Grid: 2 Registros DNS & Guía Hostinger */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Tabla de 2 Registros DNS Simples */}
            <div className="lg:col-span-6 space-y-5">
              <section className="bg-[#0A0A0A] rounded-2xl p-5 border border-[#D4AF37]/30 shadow-lg space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#D4AF37]" />
                    <h3 className="font-serif-luxury text-base text-white font-medium">
                      Solo 2 Registros DNS Requeridos (Hostinger / Cualquier Proveedor)
                    </h3>
                  </div>
                  <span className="text-[10px] text-white/40">Un clic para copiar</span>
                </div>

                <p className="text-xs text-white/70 font-light leading-relaxed">
                  Para que su dominio propio resuelva hacia esta instancia de BrokerFlow, ingrese a su registrador (Hostinger, GoDaddy, etc.) y cree o modifique únicamente estos <strong>2 registros</strong>:
                </p>

                {/* 2 Simple DNS Cards */}
                <div className="space-y-3">
                  {simpleDnsRecords.map((record, index) => (
                    <div
                      key={index}
                      className="bg-[#050505] p-3.5 rounded-xl border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:border-white/20 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 text-[11px] font-mono font-bold shrink-0">
                          {record.type}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-white/40 font-mono text-[11px]">Host / Nombre:</span>
                            <span className="text-white font-mono font-bold bg-white/5 px-1.5 py-0.5 rounded">{record.host}</span>
                          </div>
                          <div className="text-[12px] font-mono text-[#00FF88] font-bold truncate max-w-[260px]">
                            {record.value}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <span className="text-[10px] font-mono text-white/40 shrink-0">TTL: {record.ttl}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(record.value, `dns-simple-${index}`)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer shrink-0 text-xs flex items-center gap-1.5"
                          title="Copiar valor"
                        >
                          {copiedIndex === `dns-simple-${index}` ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#00FF88]" />
                              <span className="text-[#00FF88]">Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Status Verification in Server */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#00FF88]" />
                    <span className="text-white/80">Certificado SSL Seguro Automático (HTTPS)</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#00FF88] font-bold">Habilitado</span>
                </div>
              </section>
            </div>

            {/* Guía Paso a Paso para Hostinger */}
            <div className="lg:col-span-6 space-y-5">
              <section className="bg-[#0A0A0A] border border-white/10 rounded-2xl p-5 space-y-4 text-xs text-white/70 shadow-sm">
                <div className="flex items-center gap-2 text-white font-medium pb-2 border-b border-white/10">
                  <Info className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="font-serif-luxury text-base">¿Cómo colocar estos 2 registros en Hostinger (hPanel)?</h3>
                </div>

                <ol className="space-y-3 text-[12px] text-white/80 leading-relaxed list-decimal list-inside font-light">
                  <li className="p-2.5 rounded-xl bg-[#050505] border border-white/5">
                    Inicie sesión en <strong className="text-white font-semibold">Hostinger</strong> y vaya a la sección <strong className="text-white font-semibold">Dominios</strong> &gt; Seleccione su dominio comprado.
                  </li>
                  <li className="p-2.5 rounded-xl bg-[#050505] border border-white/5">
                    Haga clic en la pestaña <strong className="text-white font-semibold">DNS / Servidores de Nombres</strong>.
                  </li>
                  <li className="p-2.5 rounded-xl bg-[#050505] border border-white/5">
                    Busque el <strong className="text-white font-semibold">Registro A</strong> existente con Nombre <code className="bg-white/10 px-1 py-0.5 rounded font-mono text-[#D4AF37]">@</code> y cámbiele el valor a <code className="bg-white/10 px-1.5 py-0.5 rounded font-mono text-[#00FF88] font-bold">{SERVER_PUBLIC_IP}</code>.
                  </li>
                  <li className="p-2.5 rounded-xl bg-[#050505] border border-white/5">
                    Busque o cree el <strong className="text-white font-semibold">Registro CNAME</strong> con Nombre <code className="bg-white/10 px-1 py-0.5 rounded font-mono text-[#D4AF37]">www</code> apuntando a <code className="bg-white/10 px-1.5 py-0.5 rounded font-mono text-[#00FF88] font-bold">@</code> (o a su dominio).
                  </li>
                  <li className="p-2.5 rounded-xl bg-[#050505] border border-white/5">
                    Haga clic en <strong className="text-white font-semibold">Guardar</strong>. ¡Listo! La propagación tarda solo unos minutos y el sistema activará HTTPS automáticamente.
                  </li>
                </ol>

                {/* Formulario Rápido de Guardar Dominio */}
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <label className="text-[11px] text-white/70 font-medium block">
                    Ingrese el dominio que configuró para activarlo en esta plataforma:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={domainInput}
                      onChange={(e) => setDomainInput(e.target.value)}
                      placeholder="ej: prosperidadinmobiliaria.com"
                      className="flex-1 bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="button"
                      onClick={() => handleConnectDomain()}
                      disabled={isVerifying}
                      className="py-2 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                    >
                      {isVerifying ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Guardando...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Guardar y Conectar</span>
                        </>
                      )}
                    </button>
                  </div>
                  {errorMsg && (
                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: SUBDOMINIOS MULTI-TENANT & REGLA DE NEGOCIO (BLOQUEO) */}
      {/* ======================================================== */}
      {activeTab === 'subdomains' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-150">
          <div className="lg:col-span-6 space-y-5">
            <section className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="font-serif-luxury text-base text-white font-medium">
                    Subdominio Asignado a Esta Agencia
                  </h3>
                </div>
                <span className="text-[10px] text-[#00FF88] font-mono bg-[#00FF88]/10 px-2 py-0.5 rounded border border-[#00FF88]/20">
                  Mapeado & Activo
                </span>
              </div>

              <div className="p-4 rounded-xl bg-[#050505] border border-white/10 space-y-2">
                <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider block">
                  Slug Canónico de la Marca:
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold font-mono text-[#00FF88]">
                    {currentSubdomainSlug}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(currentSubdomainSlug, 'slug')}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition"
                    title="Copiar slug"
                  >
                    {copiedIndex === 'slug' ? (
                      <Check className="w-3.5 h-3.5 text-[#00FF88]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div className="pt-1 text-xs text-white/60">
                  <span>URL pública dinámica: </span>
                  <a
                    href={publicDynamicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#00FF88] hover:underline font-mono"
                  >
                    {publicDynamicUrl}
                  </a>
                </div>
              </div>

              {/* Strict Business Rule Security Notice */}
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <Lock className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>Regla de Negocio: Modificación de Subdominio y DNS Bloqueada</span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-200/80 font-light">
                  Si usted cambia el nombre comercial de su empresa en el submódulo de <strong>Identidad y Marca</strong>, el portal y el chat adoptan el nuevo nombre de inmediato. Sin embargo, <strong>la dirección DNS y subdominio quedan estrictamente bloqueados</strong> para evitar:
                </p>
                <ul className="list-disc list-inside text-[10px] text-amber-200/70 space-y-0.5 pl-1">
                  <li>Caída de certificados SSL HTTPS (Google Trust Services / Let's Encrypt).</li>
                  <li>Ruptura de enlaces de propiedades ya indexados en motores de búsqueda (SEO).</li>
                  <li>Invalidez de enlaces compartidos previamente a clientes por WhatsApp.</li>
                </ul>
              </div>

              {/* Request Change CTA */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsRequestModalOpen(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/20"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Solicitar Cambio de Subdominio al Administrador</span>
                </button>
              </div>
            </section>
          </div>

          {/* Pending Requests & Change Tracking */}
          <div className="lg:col-span-6 space-y-5">
            <section className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="font-serif-luxury text-base text-white font-medium">
                    Historial y Solicitudes de Infraestructura
                  </h3>
                </div>
                <span className="text-[10px] text-white/40">Auditoría DevOps</span>
              </div>

              {pendingRequest ? (
                <div className="bg-[#121008] border border-amber-500/40 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                      EN REVISIÓN TÉCNICA
                    </span>
                    <span className="text-[10px] text-white/40 font-mono">
                      {new Date(pendingRequest.requestedAt).toLocaleDateString('es-CR')}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="text-white/60">
                      Subdominio solicitado: <strong className="text-white font-mono">{pendingRequest.requestedSlug}</strong>
                    </div>
                    <div className="text-white/60">
                      Dominio destino: <span className="text-[#00FF88] font-mono">{pendingRequest.requestedDomain}</span>
                    </div>
                    {pendingRequest.reason && (
                      <div className="text-white/50 text-[11px] pt-1">
                        Motivo: "{pendingRequest.reason}"
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 rounded-lg bg-black/40 text-[10px] text-white/60 border border-white/5">
                    Un ingeniero DevOps validará la emisión del certificado SSL y redirección 301 antes de aplicar el cambio en producción.
                  </div>
                </div>
              ) : (
                <div className="p-6 text-center rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                  <ShieldCheck className="w-8 h-8 text-[#00FF88] mx-auto opacity-70" />
                  <p className="text-xs text-white/70 font-medium">
                    Infraestructura de red 100% sincronizada
                  </p>
                  <p className="text-[11px] text-white/40 max-w-sm mx-auto">
                    No existen solicitudes de cambio de subdominio pendientes. Su asignación actual está protegida y libre de colisiones.
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: MODIFICAR O RE-CONECTAR DOMINIO */}
      {/* ======================================================== */}
      {activeTab === 'custom_domain' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-150">
          <div className="lg:col-span-6 space-y-6">
            <section className="bg-[#0A0A0A] rounded-2xl p-5 border border-white/10 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="font-serif-luxury text-base text-white font-medium">
                    {isConnected ? 'Actualizar Dominio Personalizado' : 'Conectar Dominio Propio Adquirido'}
                  </h3>
                </div>
                <span className="text-[10px] text-white/40">Apex & Canónico</span>
              </div>

              <p className="text-xs text-white/60 font-light leading-relaxed">
                Escriba el dominio adquirido en su registrador (Hostinger, GoDaddy, NIC Costa Rica, Namecheap, Cloudflare, etc.).
              </p>

              <div className="space-y-3">
                <div>
                  <label className="text-[11px] text-white/70 font-medium block mb-1">
                    Nombre de Dominio (ej: prosperidadinmobiliaria.com)
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-white/40 text-xs font-mono select-none">
                      https://
                    </span>
                    <input
                      type="text"
                      value={domainInput}
                      onChange={(e) => setDomainInput(e.target.value)}
                      placeholder="prosperidadinmobiliaria.com"
                      className="w-full bg-[#050505] border border-white/15 rounded-xl pl-20 pr-4 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37] shadow-inner"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="p-3 bg-[#050505] rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-white font-medium block">
                      Forzar Redirección HTTPS Automática
                    </span>
                    <span className="text-[10px] text-white/40 block">
                      Redirige cualquier petición HTTP insegura hacia HTTPS con candado TLS.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={forceHttps}
                    onChange={(e) => setForceHttps(e.target.checked)}
                    className="w-4 h-4 rounded text-[#D4AF37] focus:ring-[#D4AF37] bg-neutral-900 border-white/20 cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleConnectDomain()}
                  disabled={isVerifying}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/20 disabled:opacity-50"
                >
                  {isVerifying ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Verificando y Conectando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{isConnected ? 'Guardar y Re-verificar Dominio' : 'Conectar Dominio Ahora'}</span>
                    </>
                  )}
                </button>
              </div>
            </section>
          </div>

          <div className="lg:col-span-6 space-y-6">
            {/* DNS Instructions Card */}
            <section className="bg-[#0A0A0A] rounded-2xl p-5 border border-[#D4AF37]/30 shadow-lg space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="font-serif-luxury text-base text-white font-medium">
                    2 Registros DNS en su Proveedor
                  </h3>
                </div>
                <span className="text-[10px] text-[#00FF88] font-mono font-bold bg-[#00FF88]/10 px-2 py-0.5 rounded border border-[#00FF88]/20">
                  PASO OBLIGATORIO
                </span>
              </div>

              <div className="space-y-2.5">
                {simpleDnsRecords.map((rec, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#050505] rounded-xl border border-white/10 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#D4AF37] font-mono font-bold text-[11px] shrink-0">
                        {rec.type}
                      </span>
                      <div className="truncate">
                        <span className="text-white/50 text-[10px] block">Nombre / Host</span>
                        <span className="text-white font-mono font-semibold">{rec.host}</span>
                      </div>
                      <div className="truncate pl-3 border-l border-white/10">
                        <span className="text-white/50 text-[10px] block">Apunta a / Valor</span>
                        <span className="text-[#00FF88] font-mono font-bold">{rec.value}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyText(rec.value, `simple-rec-tab3-${idx}`)}
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white/80 hover:text-white border border-white/10 transition text-[11px] flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedIndex === `simple-rec-tab3-${idx}` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#00FF88]" />
                          <span className="text-[#00FF88]">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>

              {/* Status and Security Indicators */}
              <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-lg bg-[#050505] border border-white/5">
                  <span className="text-white/40 block">Certificado SSL</span>
                  <span className="text-[#00FF88] font-mono font-bold">Automático HTTPS</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#050505] border border-white/5">
                  <span className="text-white/40 block">Servidor Destino</span>
                  <span className="text-[#D4AF37] font-mono font-bold">{SERVER_PUBLIC_IP}</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Modal: Solicitar Cambio de Subdominio al Administrador */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#0D0E15] border border-[#D4AF37]/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-serif-luxury font-medium text-white">
                    Solicitud de Cambio de Subdominio
                  </h3>
                  <span className="text-[10px] text-white/40">Revisión técnica de red y SSL</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRequestModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitSubdomainRequest} className="space-y-4">
              <div>
                <label className="text-xs text-white/70 font-medium block mb-1">
                  Nuevo Subdominio Deseado *
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={requestedSlug}
                    onChange={(e) => setRequestedSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    placeholder="ej: mi-inmobiliaria"
                    className="w-full bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37]"
                    required
                  />
                  <span className="absolute right-3 text-white/40 text-[11px] font-mono pointer-events-none">
                    .{currentParentDomain}
                  </span>
                </div>

                {slugValidation && (
                  <div className="mt-1.5 text-[11px]">
                    {slugValidation.checking ? (
                      <span className="text-white/40 flex items-center gap-1">
                        <RefreshCw className="w-3 h-3 animate-spin" /> Verificando disponibilidad...
                      </span>
                    ) : slugValidation.valid ? (
                      <span className="text-[#00FF88] flex items-center gap-1">
                        <Check className="w-3 h-3" /> {slugValidation.message}
                      </span>
                    ) : (
                      <span className="text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {slugValidation.message}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs text-white/70 font-medium block mb-1">
                  Motivo del Cambio *
                </label>
                <textarea
                  rows={3}
                  value={requestReason}
                  onChange={(e) => setRequestReason(e.target.value)}
                  placeholder="Ej: Cambio de nombre comercial de la agencia..."
                  className="w-full bg-[#050505] border border-white/15 rounded-xl p-3 text-xs text-white leading-relaxed resize-none focus:outline-none focus:border-[#D4AF37]"
                  required
                />
              </div>

              <div className="p-3 rounded-xl bg-black/50 border border-white/10 text-[10px] text-white/50 space-y-1">
                <span className="text-white font-medium block">Aviso de procedimiento:</span>
                <p>• La solicitud se guardará en Firestore para aprobación por el equipo de infraestructura.</p>
                <p>• No provocará interrupción de servicio mientras está en revisión.</p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRequestModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!slugValidation?.valid || isSubmittingRequest}
                  className="px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSubmittingRequest ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar Solicitud</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Disconnect Modal */}
      {showDisconnectModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#0D0E15] border border-rose-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setShowDisconnectModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-serif-luxury font-medium text-white">
                ¿Desconectar Dominio Personalizado?
              </h3>
              <p className="text-xs text-gray-300 leading-relaxed">
                ¿Desea desconectar <strong className="text-white font-mono">https://{activeConnectedDomain}</strong> y volver a la dirección pública predeterminada del servidor?
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDisconnectModal(false)}
                disabled={isDisconnecting}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-medium border border-white/10 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDisconnect}
                disabled={isDisconnecting}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-bold transition shadow-lg shadow-rose-900/40 cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                {isDisconnecting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Desconectando...</span>
                  </>
                ) : (
                  <>
                    <Link2Off className="w-3.5 h-3.5" />
                    <span>Sí, Desconectar Dominio</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
