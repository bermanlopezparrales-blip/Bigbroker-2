import React, { useState, useEffect } from 'react';
import {
  Phone,
  Mail,
  MessageSquare,
  Globe,
  Download,
  Share2,
  Copy,
  Check,
  QrCode,
  MapPin,
  Clock,
  Briefcase,
  BadgeCheck,
  ExternalLink,
  ChevronLeft,
  ChevronDown,
  Send,
  Sparkles,
  User,
  Home,
  ArrowRight,
  ShieldCheck,
  Building2,
  Calendar,
  X,
  Instagram,
  Facebook,
  Linkedin,
  Youtube,
  Twitter,
} from 'lucide-react';
import { AgentProfile, Property } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useLanguage } from '../../context/LanguageContext';
import { getLocalizedAgent } from '../../utils/brandLocalization';
import { getLocalizedProperty } from '../../utils/propertyLocalization';
import {
  downloadVCardFile,
  getAgentCardUrl,
  generateAgentShareMessages,
  generateAgentQrDataUrl,
  getAgentSlug,
} from '../../utils/vcardGenerator';
import { addClientRecord } from '../../services/clientDirectory';
import { PropertyDetailModal } from '../PropertyDetailModal';

interface AgentDigitalCardProps {
  agent: AgentProfile;
  properties?: Property[];
  onBack?: () => void;
  onSelectProperty?: (property: Property) => void;
  isModal?: boolean;
}

export const AgentDigitalCard: React.FC<AgentDigitalCardProps> = ({
  agent,
  properties = [],
  onBack,
  onSelectProperty,
  isModal = false,
}) => {
  const { settings } = useAgencySettings();
  const { language } = useLanguage();
  const isEn = language === 'en';
  const localizedAgent = getLocalizedAgent(agent, language);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [showAllProperties, setShowAllProperties] = useState(false);
  const [previewProperty, setPreviewProperty] = useState<Property | null>(null);
  const [customPhoneInput, setCustomPhoneInput] = useState('');

  // Formulario de consulta del cliente
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [formSent, setFormSent] = useState(false);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const agencyName = settings?.agencyName || 'BrokerFlow Inmobiliaria';
  const cleanPhone = (agent.phoneWhatsapp || agent.phone || '50670255586').replace(/\D/g, '');
  const shareMessages = generateAgentShareMessages(agent, settings);
  const cardUrl = getAgentCardUrl(agent, settings);

  // Filtrar propiedades asignadas a este asesor
  const assignedProperties = properties.filter((p) => {
    if (!p) return false;
    if (p.status === 'inactiva' || p.status === 'papelera') return false;
    const matchId = (p.asesorId && p.asesorId === agent.id) || (p.advisorId && p.advisorId === agent.id);
    const normalize = (s: string) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const matchName =
      (p.asesorNombre && normalize(p.asesorNombre) === normalize(agent.name)) ||
      (p.advisorName && normalize(p.advisorName) === normalize(agent.name));
    const matchEmail = Boolean(agent.email && p.asesorEmail && normalize(p.asesorEmail) === normalize(agent.email));
    return matchId || matchName || matchEmail;
  });

  const isAssignedDirectly = assignedProperties.length > 0;
  const displayProperties = isAssignedDirectly
    ? assignedProperties
    : properties.filter((p) => p && p.status !== 'inactiva' && p.status !== 'papelera');

  // Redes sociales activas y visibles configuradas para el asesor
  // Redes sociales activas y visibles configuradas para el asesor (con respaldo de marca de la inmobiliaria)
  const rawSocials = agent.socialLinks;
  const agencySocials = settings?.socialLinks;
  const activeSocialItems: Array<{
    key: string;
    name: string;
    url: string;
    displayHandle: string;
    icon: React.ReactNode;
    bgClass: string;
    hoverBgClass: string;
    textClass: string;
    borderClass: string;
  }> = [];

  const normalizeSocialUrl = (url: string, platform?: string): string => {
    if (!url) return '';
    const clean = url.trim();
    if (clean.startsWith('@')) {
      const handle = clean.replace('@', '');
      if (platform === 'instagram') return `https://instagram.com/${handle}`;
      if (platform === 'tiktok') return `https://tiktok.com/@${handle}`;
      if (platform === 'twitter') return `https://x.com/${handle}`;
      if (platform === 'youtube') return `https://youtube.com/@${handle}`;
      if (platform === 'facebook') return `https://facebook.com/${handle}`;
      return `https://${clean}`;
    }
    if (!/^https?:\/\//i.test(clean)) {
      if (!clean.includes('.') && !clean.includes('/')) {
        if (platform === 'instagram') return `https://instagram.com/${clean}`;
        if (platform === 'tiktok') return `https://tiktok.com/@${clean}`;
        if (platform === 'twitter') return `https://x.com/${clean}`;
        if (platform === 'youtube') return `https://youtube.com/@${clean}`;
        if (platform === 'facebook') return `https://facebook.com/${clean}`;
      }
      return `https://${clean}`;
    }
    return clean;
  };

  const getCleanHandle = (url: string, fallback: string): string => {
    if (!url) return fallback;
    try {
      const clean = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      return clean || fallback;
    } catch {
      return fallback;
    }
  };

  // 1. Instagram
  if (rawSocials?.instagramVisible !== false) {
    const rawVal = rawSocials?.instagram?.trim() || agencySocials?.instagram?.trim() || 'https://instagram.com';
    activeSocialItems.push({
      key: 'instagram',
      name: 'Instagram',
      url: normalizeSocialUrl(rawVal, 'instagram'),
      displayHandle: getCleanHandle(rawVal, 'Instagram'),
      icon: <Instagram className="w-4 h-4" />,
      bgClass: 'bg-pink-600/30',
      hoverBgClass: 'hover:bg-pink-600/40',
      textClass: 'text-pink-300',
      borderClass: 'border-pink-500/40',
    });
  }

  // 2. Facebook
  if (rawSocials?.facebookVisible !== false) {
    const rawVal = rawSocials?.facebook?.trim() || agencySocials?.facebook?.trim() || 'https://facebook.com';
    activeSocialItems.push({
      key: 'facebook',
      name: 'Facebook',
      url: normalizeSocialUrl(rawVal, 'facebook'),
      displayHandle: getCleanHandle(rawVal, 'Facebook'),
      icon: <Facebook className="w-4 h-4" />,
      bgClass: 'bg-blue-600/30',
      hoverBgClass: 'hover:bg-blue-600/40',
      textClass: 'text-blue-300',
      borderClass: 'border-blue-500/40',
    });
  }

  // 3. LinkedIn
  if (rawSocials?.linkedinVisible !== false) {
    const rawVal = rawSocials?.linkedin?.trim() || agencySocials?.linkedin?.trim() || 'https://linkedin.com';
    activeSocialItems.push({
      key: 'linkedin',
      name: 'LinkedIn',
      url: normalizeSocialUrl(rawVal, 'linkedin'),
      displayHandle: getCleanHandle(rawVal, 'LinkedIn'),
      icon: <Linkedin className="w-4 h-4" />,
      bgClass: 'bg-sky-600/30',
      hoverBgClass: 'hover:bg-sky-600/40',
      textClass: 'text-sky-300',
      borderClass: 'border-sky-500/40',
    });
  }

  // 4. TikTok
  if (rawSocials?.tiktokVisible !== false) {
    const rawVal = rawSocials?.tiktok?.trim() || agencySocials?.tiktok?.trim() || 'https://tiktok.com';
    activeSocialItems.push({
      key: 'tiktok',
      name: 'TikTok',
      url: normalizeSocialUrl(rawVal, 'tiktok'),
      displayHandle: getCleanHandle(rawVal, 'TikTok'),
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.25 1.17 2.29 2.38 2.63.79.23 1.66.17 2.4-.18.87-.41 1.48-1.22 1.66-2.14.07-.46.08-.93.07-1.4V.02h.01z" />
        </svg>
      ),
      bgClass: 'bg-teal-500/30',
      hoverBgClass: 'hover:bg-teal-500/40',
      textClass: 'text-teal-300',
      borderClass: 'border-teal-500/40',
    });
  }

  // 5. YouTube
  if (rawSocials?.youtubeVisible !== false) {
    const rawVal = rawSocials?.youtube?.trim() || agencySocials?.youtube?.trim() || 'https://youtube.com';
    activeSocialItems.push({
      key: 'youtube',
      name: 'YouTube',
      url: normalizeSocialUrl(rawVal, 'youtube'),
      displayHandle: getCleanHandle(rawVal, 'YouTube'),
      icon: <Youtube className="w-4 h-4" />,
      bgClass: 'bg-red-600/30',
      hoverBgClass: 'hover:bg-red-600/40',
      textClass: 'text-red-300',
      borderClass: 'border-red-500/40',
    });
  }

  // 6. X (Twitter)
  if (rawSocials?.twitterVisible !== false) {
    const rawVal = rawSocials?.twitter?.trim() || agencySocials?.twitter?.trim() || 'https://x.com';
    activeSocialItems.push({
      key: 'twitter',
      name: 'X (Twitter)',
      url: normalizeSocialUrl(rawVal, 'twitter'),
      displayHandle: getCleanHandle(rawVal, 'X / Twitter'),
      icon: <Twitter className="w-4 h-4" />,
      bgClass: 'bg-white/15',
      hoverBgClass: 'hover:bg-white/25',
      textClass: 'text-white',
      borderClass: 'border-white/30',
    });
  }

  // 7. Sitio Web Personal
  if (rawSocials?.websiteVisible !== false && (rawSocials?.website?.trim() || agencySocials?.website?.trim())) {
    const rawVal = rawSocials?.website?.trim() || agencySocials?.website?.trim() || (settings?.customDomain ? `https://${settings.customDomain}` : '#');
    activeSocialItems.push({
      key: 'website',
      name: 'Sitio Web Personal',
      url: normalizeSocialUrl(rawVal),
      displayHandle: getCleanHandle(rawVal, 'Sitio Web'),
      icon: <Globe className="w-4 h-4" />,
      bgClass: 'bg-[#D4AF37]/30',
      hoverBgClass: 'hover:bg-[#D4AF37]/40',
      textClass: 'text-[#D4AF37]',
      borderClass: 'border-[#D4AF37]/40',
    });
  }

  // Generar Código QR al montar
  useEffect(() => {
    if (cardUrl) {
      generateAgentQrDataUrl(cardUrl).then((url) => setQrDataUrl(url));
    }
  }, [cardUrl]);

  // Compartir específicamente por WhatsApp (la foto se incrusta automáticamente en la tarjeta de WhatsApp)
  const handleShareWhatsApp = () => {
    window.open(shareMessages.whatsappUrl, '_blank');
  };

  // Manejo de compartir nativo o abrir modal de opciones
  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${agent.name} - ${agent.role || 'Asesor Inmobiliario'} • ${agencyName}`,
          text: shareMessages.whatsappMessage,
        });
        return;
      } catch (err) {
        // Fallback si el usuario cancela o no es compatible
      }
    }
    setIsShareModalOpen(true);
  };

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(cardUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleCopyMessage = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareMessages.whatsappMessage);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2500);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR_${getAgentSlug(agent)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Envío del formulario de consulta
  const handleSubmitInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPhone.trim()) return;

    setIsSubmittingForm(true);

    // 1. Guardar como lead en el directorio de clientes del CRM
    try {
      addClientRecord({
        nombre: formName.trim(),
        telefono: formPhone.trim(),
        email: formEmail.trim() || undefined,
        divisionCrm: 'COMPRADOR_SIN_PROPIEDAD',
        categoria: 'COMPRADOR',
        estado: 'PROSPECTO',
        asesor: agent.name,
        notas: `Consulta desde Tarjeta Digital vCard: "${formMessage.trim() || 'Solicitud de contacto'}"`,
        origen: 'TARJETA_DIGITAL_VCARD',
      } as any);
    } catch (err) {
      console.warn('No se pudo guardar automáticamente en directorio:', err);
    }

    // 2. Construir mensaje estructurado para WhatsApp del asesor
    const msg =
      `*NUEVA CONSULTA DESDE TARJETA DIGITAL*\n\n` +
      `*Asesor:* ${agent.name}\n` +
      `*Cliente:* ${formName.trim()}\n` +
      `*Teléfono:* ${formPhone.trim()}\n` +
      (formEmail.trim() ? `*Correo:* ${formEmail.trim()}\n` : '') +
      `*Mensaje:* ${formMessage.trim() || 'Hola, deseo ponerme en contacto contigo para recibir asesoría inmobiliaria.'}\n\n` +
      `_Enviado desde la Tarjeta Digital Profesional_`;

    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;

    setIsSubmittingForm(false);
    setFormSent(true);

    // Abrir WhatsApp en nueva pestaña
    window.open(waUrl, '_blank');
  };

  // Foto de portada por defecto o configurada
  const coverImage =
    agent.coverUrl ||
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';

  return (
    <div
      className={`agent-vcard-container w-full flex flex-col justify-start items-center font-sans ${
        isModal ? 'min-h-0 py-0' : 'min-h-screen py-0 sm:py-6 sm:px-4 bg-[#061116]'
      }`}
      style={{
        WebkitOverflowScrolling: 'touch',
        touchAction: 'pan-y',
      }}
    >
      {/* Tarjeta Contenedor Principal (Mobile-First Luxury Card) */}
      <div
        className="agent-digital-card w-full max-w-md bg-[#0F242D] border border-white/10 sm:rounded-3xl shadow-2xl flex flex-col text-white relative pb-12 sm:pb-8"
        style={{ color: '#FFFFFF', touchAction: 'pan-y' }}
      >
        {/* Barra superior de navegación */}
        <div className="absolute top-3 inset-x-3 z-30 flex items-center justify-between">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md text-white/90 border border-white/15 transition cursor-pointer shadow-lg"
              title={isEn ? 'Back' : 'Volver'}
              style={{ color: '#FFFFFF' }}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          ) : (
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[10px] text-white/80 font-medium"
              style={{ color: '#FFFFFF' }}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#00FF88]" />
              <span>{isEn ? 'Verified' : 'Verificado'}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsQrModalOpen(true)}
              className="p-2 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md text-white/90 border border-white/15 transition cursor-pointer shadow-lg"
              title={isEn ? 'View QR Code' : 'Ver Código QR'}
              style={{ color: '#FFFFFF' }}
            >
              <QrCode className="w-4 h-4 text-[#D4AF37]" />
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              className="p-2 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md text-white/90 border border-white/15 transition cursor-pointer shadow-lg"
              title={isEn ? 'Share Card' : 'Compartir Tarjeta'}
              style={{ color: '#FFFFFF' }}
            >
              <Share2 className="w-4 h-4 text-[#00FF88]" />
            </button>
          </div>
        </div>

        {/* 1. Header Portada / Banner */}
        <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-[#0A1A22] sm:rounded-t-3xl">
          <img
            src={coverImage}
            alt="Portada"
            className="w-full h-full object-cover brightness-[0.75] transition-transform duration-700 hover:scale-105"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-[#0F242D]" />

          {/* Marca de la Inmobiliaria en Portada */}
          <div className="absolute bottom-3 right-4 z-10 flex items-center gap-2 px-3 py-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 text-right">
            {settings?.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt=""
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
                className="h-4 max-w-[80px] object-contain"
              />
            ) : null}
            <span
              className="text-[11px] font-semibold text-white truncate max-w-[130px]"
              style={{ color: '#FFFFFF' }}
            >
              {agencyName}
            </span>
          </div>
        </div>

        {/* 2. Sección de Perfil & Avatar */}
        <div className="px-5 sm:px-6 relative pb-5">
          <div className="flex flex-col items-center sm:items-start sm:flex-row gap-4 -mt-16 sm:-mt-20 relative z-20">
            {/* Foto de Perfil */}
            <div className="relative shrink-0">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border-4 border-[#0F242D] shadow-2xl bg-[#09151B] ring-2 ring-[#D4AF37]/50 flex items-center justify-center">
                {agent.photoUrl && !avatarError ? (
                  <img
                    src={agent.photoUrl}
                    alt=""
                    onError={() => setAvatarError(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#122E3B] to-[#0A1A22] text-[#D4AF37] font-bold text-2xl font-serif-luxury tracking-wider select-none">
                    {agent.name
                      ? agent.name
                          .split(' ')
                          .filter(Boolean)
                          .map((w) => w[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()
                      : <User className="w-12 h-12 text-[#D4AF37]" />}
                  </div>
                )}
              </div>
              <div
                className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-[#00FF88] text-black flex items-center justify-center shadow-lg border-2 border-[#0F242D]"
                title="Asesor Verificado"
              >
                <BadgeCheck className="w-4 h-4 fill-black stroke-[#00FF88]" />
              </div>
            </div>

            {/* Datos del Asesor */}
            <div className="text-center sm:text-left flex-1 min-w-0 pt-1 sm:pt-14">
              <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                <h1
                  className="agent-card-name text-xl sm:text-2xl font-bold tracking-tight text-white font-serif-luxury"
                  style={{ color: '#FFFFFF' }}
                >
                  {agent.name}
                </h1>
              </div>

              <p
                className="agent-card-role text-sm font-semibold text-[#D4AF37] mt-0.5 truncate"
                style={{ color: '#D4AF37' }}
              >
                {localizedAgent.role || (isEn ? 'Commercial Director' : 'Directora Comercial')}
              </p>
              <p
                className="agent-card-dept text-xs font-medium truncate"
                style={{ color: 'rgba(255, 255, 255, 0.85)' }}
              >
                {agent.department ? (isEn ? 'Sales & Brokerage Division' : agent.department) : (isEn ? 'Sales & Brokerage Division' : 'Dirección de Ventas & Corretaje')}
              </p>
              <p
                className="agent-card-agency text-xs font-normal truncate mt-0.5"
                style={{ color: 'rgba(255, 255, 255, 0.65)' }}
              >
                {agencyName}
              </p>
            </div>
          </div>

          {/* Biografía / Descripción */}
          {(localizedAgent.description || agent.description) && (
            <div
              className="mt-4 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs sm:text-[13px] leading-relaxed font-light"
              style={{ color: 'rgba(255, 255, 255, 0.90)' }}
            >
              <p>{localizedAgent.description || agent.description}</p>
            </div>
          )}

          {/* 3. Barra de Canales & Redes Rápidas (Pills) */}
          <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
            {/* WhatsApp */}
            <a
              href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(isEn ? `Hello ${agent.name}, I am contacting you from your digital business card.` : `Hola ${agent.name}, te contacto desde tu tarjeta digital de presentación.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-10 h-10 rounded-full bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/40 flex items-center justify-center transition shadow-sm hover:scale-105"
              title={isEn ? 'Open WhatsApp' : 'Abrir WhatsApp'}
            >
              <MessageSquare className="w-4 h-4" />
            </a>

            {/* Teléfono */}
            <a
              href={`tel:+${cleanPhone}`}
              className="w-10 h-10 rounded-full bg-[#00FF88]/20 hover:bg-[#00FF88]/30 text-[#00FF88] border border-[#00FF88]/40 flex items-center justify-center transition shadow-sm hover:scale-105"
              title={isEn ? 'Call' : 'Llamar'}
            >
              <Phone className="w-4 h-4" />
            </a>

            {/* Correo */}
            {agent.email && (
              <a
                href={`mailto:${agent.email}`}
                className="w-10 h-10 rounded-full bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/40 flex items-center justify-center transition shadow-sm hover:scale-105"
                title={isEn ? 'Send Email' : 'Enviar Correo'}
              >
                <Mail className="w-4 h-4" />
              </a>
            )}

            {/* Redes Sociales Rápidas Configuradas para el Asesor */}
            {activeSocialItems.map((social) => (
              <a
                key={social.key}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-10 h-10 rounded-full ${social.bgClass} ${social.hoverBgClass} ${social.textClass} border ${social.borderClass} flex items-center justify-center transition shadow-sm hover:scale-105`}
                title={social.name}
              >
                {social.icon}
              </a>
            ))}

            {/* Web Principal Inmobiliaria */}
            <a
              href={settings?.customDomain ? `https://${settings.customDomain}` : window?.location?.origin || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="w-10 h-10 rounded-full bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#D4AF37] border border-[#D4AF37]/40 flex items-center justify-center transition shadow-sm hover:scale-105"
              title={isEn ? 'Agency Website' : 'Sitio Web de la Inmobiliaria'}
            >
              <Globe className="w-4 h-4" />
            </a>

            {/* Código QR rápido */}
            <button
              type="button"
              onClick={() => setIsQrModalOpen(true)}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white/90 border border-white/20 flex items-center justify-center transition shadow-sm hover:scale-105 cursor-pointer"
              title={isEn ? 'Show QR Code' : 'Mostrar Código QR'}
              style={{ color: '#FFFFFF' }}
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>

          {/* 4. Botones de Acción Clave */}
          <div className="mt-5 space-y-2.5">
            {/* Botón Principal Destacado: Compartir por WhatsApp con Foto y Enlace */}
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="w-full py-3.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] active:scale-95 text-black font-bold text-xs sm:text-sm shadow-xl shadow-[#25D366]/20 flex items-center justify-center gap-2.5 transition hover:scale-[1.01] cursor-pointer"
              title={isEn ? 'Share Digital Card on WhatsApp' : 'Compartir Tarjeta Digital por WhatsApp'}
            >
              <MessageSquare className="w-4 h-4 fill-black text-black stroke-[2.5]" />
              <span>{isEn ? 'Share Card on WhatsApp' : 'Compartir Tarjeta por WhatsApp'}</span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => downloadVCardFile(agent, settings)}
                className="w-full py-3 px-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] hover:from-[#E5C158] hover:to-[#D4AF37] text-black font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition hover:scale-[1.01] active:scale-95 cursor-pointer"
              >
                <Download className="w-4 h-4 text-black stroke-[2.5]" />
                <span className="truncate">{isEn ? 'Save Contact (.vcf)' : 'Guardar Contacto (.vcf)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="w-full py-3 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition hover:scale-[1.01] active:scale-95 cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[#00FF88]" />
                <span className="truncate">{isEn ? 'More Options / QR' : 'Más Opciones / QR'}</span>
              </button>
            </div>
          </div>

          {/* 5. Cajas de Información de Contacto Directo */}
          <div className="mt-6 space-y-2">
            <h3
              className="text-xs uppercase tracking-[0.18em] font-semibold text-[#D4AF37] flex items-center gap-1.5"
              style={{ color: '#D4AF37' }}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{isEn ? 'Direct Contact Channels' : 'Canales de Contacto Directo'}</span>
            </h3>

            <div className="space-y-2">
              {/* WhatsApp */}
              <a
                href={`https://wa.me/${cleanPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition group"
              >
                <div className="w-9 h-9 rounded-lg bg-[#25D366]/20 text-[#25D366] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    className="text-[10px] block font-mono"
                    style={{ color: 'rgba(255, 255, 255, 0.60)' }}
                  >
                    {isEn ? 'Mobile WhatsApp' : 'WhatsApp Móvil'}
                  </span>
                  <span
                    className="text-xs font-semibold text-white group-hover:text-[#25D366] transition"
                    style={{ color: '#FFFFFF' }}
                  >
                    +{cleanPhone}
                  </span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-white/40 group-hover:text-white" />
              </a>

              {/* Teléfono */}
              <a
                href={`tel:+${cleanPhone}`}
                className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition group"
              >
                <div className="w-9 h-9 rounded-lg bg-[#00FF88]/20 text-[#00FF88] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    className="text-[10px] block font-mono"
                    style={{ color: 'rgba(255, 255, 255, 0.60)' }}
                  >
                    {isEn ? 'Phone Call' : 'Llamada Telefónica'}
                  </span>
                  <span
                    className="text-xs font-semibold text-white group-hover:text-[#00FF88] transition"
                    style={{ color: '#FFFFFF' }}
                  >
                    +{cleanPhone}
                  </span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-white/40 group-hover:text-white" />
              </a>

              {/* Correo */}
              {agent.email && (
                <a
                  href={`mailto:${agent.email}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition group"
                >
                  <div className="w-9 h-9 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span
                      className="text-[10px] block font-mono"
                      style={{ color: 'rgba(255, 255, 255, 0.60)' }}
                    >
                      {isEn ? 'Email Address' : 'Correo Electrónico'}
                    </span>
                    <span
                      className="text-xs font-semibold text-white truncate block group-hover:text-blue-300 transition"
                      style={{ color: '#FFFFFF' }}
                    >
                      {agent.email}
                    </span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-white/40 group-hover:text-white" />
                </a>
              )}

              {/* Dirección / Ubicación */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] border border-white/10">
                <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    className="text-[10px] block font-mono"
                    style={{ color: 'rgba(255, 255, 255, 0.60)' }}
                  >
                    {isEn ? 'Location & Coverage' : 'Ubicación & Cobertura'}
                  </span>
                  <span
                    className="text-xs font-semibold text-white"
                    style={{ color: '#FFFFFF' }}
                  >
                    {agent.officeAddress || (isEn ? 'San José & Nationwide Coverage, Costa Rica' : 'San José & Cobertura Nacional, Costa Rica')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 5b. Redes Sociales & Perfiles Oficiales del Asesor */}
          {activeSocialItems.length > 0 && (
            <div className="mt-6 space-y-2.5">
              <h3
                className="agent-card-section-title text-xs uppercase tracking-[0.18em] font-semibold text-[#D4AF37] flex items-center gap-1.5"
                style={{ color: '#D4AF37' }}
              >
                <Globe className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{isEn ? 'Official Social Media' : 'Redes Sociales Oficiales'}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeSocialItems.map((social) => (
                  <a
                    key={social.key}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition group cursor-pointer"
                  >
                    <div
                      className={`w-9 h-9 rounded-lg ${social.bgClass} ${social.textClass} border ${social.borderClass} flex items-center justify-center shrink-0 shadow-sm`}
                    >
                      {social.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span
                        className="text-[10px] block font-mono"
                        style={{ color: 'rgba(255, 255, 255, 0.60)' }}
                      >
                        {social.name}
                      </span>
                      <span
                        className="text-xs font-semibold text-white truncate block group-hover:text-[#D4AF37] transition"
                        style={{ color: '#FFFFFF' }}
                      >
                        {social.displayHandle}
                      </span>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-white/40 group-hover:text-white shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* 6. Nuestros Servicios & Especialidades */}
          <div className="mt-6 space-y-2.5">
            <h3
              className="text-xs uppercase tracking-[0.18em] font-semibold text-[#D4AF37] flex items-center gap-1.5"
              style={{ color: '#D4AF37' }}
            >
              <Briefcase className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{isEn ? 'Specialties & Services' : 'Especialidades & Servicios'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col gap-1">
                <span
                  className="text-xs font-bold text-white flex items-center gap-1.5"
                  style={{ color: '#FFFFFF' }}
                >
                  <Building2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>{isEn ? 'Commercial Leadership' : 'Dirección Comercial'}</span>
                </span>
                <p
                  className="text-[11px] leading-snug"
                  style={{ color: 'rgba(255, 255, 255, 0.75)' }}
                >
                  {isEn ? 'Comprehensive leadership and coordination of real estate commercial strategies.' : 'Liderazgo y coordinación integral de estrategias comerciales inmobiliarias.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col gap-1">
                <span
                  className="text-xs font-bold text-white flex items-center gap-1.5"
                  style={{ color: '#FFFFFF' }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00FF88]" />
                  <span>{isEn ? 'Advisory & Appraisal' : 'Asesoría & Peritaje'}</span>
                </span>
                <p
                  className="text-[11px] leading-snug"
                  style={{ color: 'rgba(255, 255, 255, 0.75)' }}
                >
                  {isEn ? 'Technical criteria, certified appraisal, and legal protection in transactions.' : 'Criterio técnico, avalúo certificado y blindaje legal en compra y venta.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col gap-1">
                <span
                  className="text-xs font-bold text-white flex items-center gap-1.5"
                  style={{ color: '#FFFFFF' }}
                >
                  <Home className="w-3.5 h-3.5 text-blue-400" />
                  <span>{isEn ? 'Portfolio Management' : 'Gestión de Cartera'}</span>
                </span>
                <p
                  className="text-[11px] leading-snug"
                  style={{ color: 'rgba(255, 255, 255, 0.75)' }}
                >
                  {isEn ? 'Qualified marketing and strategic placement of properties for sale and rent.' : 'Promoción calificada y colocación estratégica de propiedades en venta y alquiler.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col gap-1">
                <span
                  className="text-xs font-bold text-white flex items-center gap-1.5"
                  style={{ color: '#FFFFFF' }}
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  <span>{isEn ? 'Banking Partnerships' : 'Alianzas Bancarias'}</span>
                </span>
                <p
                  className="text-[11px] leading-snug"
                  style={{ color: 'rgba(255, 255, 255, 0.75)' }}
                >
                  {isEn ? 'Agile financing management and prequalification with leading financial institutions.' : 'Gestión ágil de financiamiento y precalificación con entidades financieras.'}
                </p>
              </div>
            </div>
          </div>

          {/* 7. Horario de Trabajo */}
          <div className="mt-6 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
            <h4
              className="text-xs uppercase tracking-[0.18em] font-semibold text-[#D4AF37] flex items-center gap-1.5"
              style={{ color: '#D4AF37' }}
            >
              <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{isEn ? 'Business Hours' : 'Horas de Atención'}</span>
            </h4>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between py-1 border-b border-white/5">
                <span style={{ color: 'rgba(255, 255, 255, 0.70)' }}>{isEn ? 'Monday to Friday:' : 'Lunes a Viernes:'}</span>
                <span className="font-semibold text-white" style={{ color: '#FFFFFF' }}>08:00 AM - 06:00 PM</span>
              </div>
              <div className="flex justify-between py-1 border-b border-white/5">
                <span style={{ color: 'rgba(255, 255, 255, 0.70)' }}>{isEn ? 'Saturdays:' : 'Sábados:'}</span>
                <span className="font-semibold text-white" style={{ color: '#FFFFFF' }}>09:00 AM - 02:00 PM</span>
              </div>
              <div className="flex justify-between py-1">
                <span style={{ color: 'rgba(255, 255, 255, 0.70)' }}>{isEn ? 'Sundays:' : 'Domingos:'}</span>
                <span className="font-semibold text-[#00FF88]" style={{ color: '#00FF88' }}>{isEn ? 'By Appointment Only' : 'Atención con Cita Previa'}</span>
              </div>
            </div>
          </div>

          {/* 8. Código QR Directo */}
          {qrDataUrl && (
            <div className="mt-6 p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-center space-y-3">
              <div className="flex items-center justify-center gap-2">
                <QrCode className="w-4 h-4 text-[#D4AF37]" />
                <h4
                  className="text-xs uppercase tracking-[0.18em] font-semibold text-white"
                  style={{ color: '#FFFFFF' }}
                >
                  {isEn ? 'Card QR Code' : 'Código QR de la Tarjeta'}
                </h4>
              </div>

              <p
                className="text-[11px] max-w-xs mx-auto"
                style={{ color: 'rgba(255, 255, 255, 0.75)' }}
              >
                {isEn ? 'Scan with any smartphone camera to instantly open and save this digital card.' : 'Escanea con la cámara de cualquier teléfono para abrir y guardar esta tarjeta digital al instante.'}
              </p>

              <div className="inline-block p-3 bg-white rounded-2xl shadow-xl mx-auto">
                <img src={qrDataUrl} alt={`QR ${agent.name}`} className="w-40 h-40 object-contain mx-auto" />
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white font-medium transition cursor-pointer border border-white/15"
                  style={{ color: '#FFFFFF' }}
                >
                  <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>{isEn ? 'Download QR Code (PNG)' : 'Descargar Código QR (PNG)'}</span>
                </button>
              </div>
            </div>
          )}

          {/* 9. Cartera de Propiedades Asignadas a este Asesor */}
          {displayProperties.length > 0 && (
            <div className="mt-6 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-xs uppercase tracking-[0.18em] font-semibold text-[#D4AF37] flex items-center gap-1.5"
                  style={{ color: '#D4AF37' }}
                >
                  <Home className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>
                    {isEn ? 'Portfolio Properties' : 'Propiedades en Cartera'} ({displayProperties.length})
                  </span>
                </h3>
                {!isAssignedDirectly && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] font-medium border border-[#D4AF37]/30">
                    Catálogo Inmobiliaria
                  </span>
                )}
              </div>

              {!isAssignedDirectly && (
                <p className="text-[11px] leading-relaxed" style={{ color: 'rgba(255, 255, 255, 0.70)' }}>
                  {isEn
                    ? `Explore available properties with direct advisory from ${agent.name}:`
                    : `Explora el catálogo de propiedades disponibles con la asesoría directa de ${agent.name}:`}
                </p>
              )}

              <div className="space-y-2">
                {(showAllProperties ? displayProperties : displayProperties.slice(0, 4)).map((prop) => {
                  const locProp = getLocalizedProperty(prop, language);
                  return (
                    <div
                      key={prop.id}
                      onClick={() => {
                        if (onSelectProperty) {
                          onSelectProperty(prop);
                        } else {
                          setPreviewProperty(prop);
                        }
                      }}
                      className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center gap-3 transition cursor-pointer group"
                    >
                      <img
                        src={prop.imageUrl}
                        alt={locProp.title}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/10"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80';
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="text-[9px] uppercase font-mono text-[#D4AF37] font-semibold"
                            style={{ color: '#D4AF37' }}
                          >
                            Ref: {locProp.ref || prop.ref}
                          </span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-white/10 text-white/80 font-mono">
                            {locProp.category || prop.category}
                          </span>
                        </div>
                        <h5
                          className="text-xs font-bold text-white truncate group-hover:text-[#00FF88] transition mt-0.5"
                          style={{ color: '#FFFFFF' }}
                        >
                          {locProp.title}
                        </h5>
                        <p
                          className="text-[11px] font-semibold text-[#00FF88] mt-0.5"
                          style={{ color: '#00FF88' }}
                        >
                          ${(prop.priceUsd || 0).toLocaleString()} USD
                          {prop.priceCrc ? ` • ₡${prop.priceCrc.toLocaleString()}` : ''}
                        </p>
                        <p className="text-[10px] text-white/50 truncate mt-0.5">
                          📍 {locProp.location || prop.location}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-white/40 group-hover:text-white shrink-0" />
                    </div>
                  );
                })}
              </div>

              {displayProperties.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllProperties(!showAllProperties)}
                  className="w-full py-2 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-[#D4AF37] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <span>
                    {showAllProperties
                      ? (isEn ? 'Show fewer properties' : 'Ver menos propiedades')
                      : (isEn ? `View all ${displayProperties.length} properties` : `Ver todas las ${displayProperties.length} propiedades`)}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAllProperties ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>
          )}

          {/* 10. Formulario de Consultas Directas al Asesor */}
          <div className="mt-6 p-4 rounded-2xl bg-black/40 border border-white/10 space-y-3">
            <div className="flex items-center gap-2">
              <Send className="w-4 h-4 text-[#00FF88]" />
              <h4
                className="text-xs uppercase tracking-[0.18em] font-semibold text-white"
                style={{ color: '#FFFFFF' }}
              >
                {isEn ? 'Send Inquiry to' : 'Enviar Consulta a'} {agent.name.split(' ')[0]}
              </h4>
            </div>

            {formSent ? (
              <div className="p-4 rounded-xl bg-[#00FF88]/15 border border-[#00FF88]/30 text-center space-y-2">
                <Check className="w-6 h-6 text-[#00FF88] mx-auto" />
                <p className="text-xs font-bold text-white" style={{ color: '#FFFFFF' }}>
                  {isEn ? 'Message prepared!' : '¡Mensaje preparado!'}
                </p>
                <p
                  className="text-[11px]"
                  style={{ color: 'rgba(255, 255, 255, 0.75)' }}
                >
                  {isEn
                    ? 'The WhatsApp conversation has been prepared and your request has been logged.'
                    : 'Se ha generado la conversación en WhatsApp con el asesor y se ha registrado tu solicitud.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFormSent(false);
                    setFormMessage('');
                  }}
                  className="mt-2 text-xs text-[#00FF88] underline cursor-pointer font-medium"
                >
                  {isEn ? 'Send another message' : 'Enviar otro mensaje'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitInquiry} className="space-y-2.5">
                <div>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder={isEn ? 'Your full name *' : 'Tu nombre completo *'}
                    className="w-full bg-[#050D11] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37]"
                    style={{ color: '#FFFFFF', backgroundColor: '#050D11' }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="tel"
                    required
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder={isEn ? 'Phone / WhatsApp *' : 'Teléfono / WhatsApp *'}
                    className="w-full bg-[#050D11] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37]"
                    style={{ color: '#FFFFFF', backgroundColor: '#050D11' }}
                  />
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder={isEn ? 'Email address (optional)' : 'Correo electrónico (opcional)'}
                    className="w-full bg-[#050D11] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37]"
                    style={{ color: '#FFFFFF', backgroundColor: '#050D11' }}
                  />
                </div>

                <div>
                  <textarea
                    rows={3}
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    placeholder={isEn ? 'Which property or service are you interested in?...' : '¿En qué propiedad o servicio estás interesado?...'}
                    className="w-full bg-[#050D11] border border-white/10 rounded-xl p-3 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37] resize-none"
                    style={{ color: '#FFFFFF', backgroundColor: '#050D11' }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingForm}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-black font-bold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  <MessageSquare className="w-3.5 h-3.5 fill-black" />
                  <span>
                    {isSubmittingForm
                      ? (isEn ? 'Sending...' : 'Enviando...')
                      : (isEn ? 'Send Inquiry via WhatsApp' : 'Enviar Consulta por WhatsApp')}
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* Footer de la Tarjeta */}
          <div className="mt-8 pt-4 border-t border-white/10 text-center space-y-1">
            <p
              className="text-[11px] font-semibold"
              style={{ color: 'rgba(255, 255, 255, 0.70)' }}
            >
              {agencyName} • {isEn ? 'Real Estate Management & Brokerage' : 'Gestión & Corretaje Inmobiliario'}
            </p>
            <p
              className="text-[10px]"
              style={{ color: 'rgba(255, 255, 255, 0.50)' }}
            >
              {isEn ? 'Powered by BrokerFlow PropTech' : 'Desarrollado con BrokerFlow PropTech'}
            </p>
          </div>
        </div>
      </div>

      {/* Modal / Drawer para Compartir */}
      {isShareModalOpen && (
        <div className="agent-digital-card fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="w-full max-w-sm bg-[#0F242D] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
            style={{ color: '#FFFFFF' }}
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#00FF88]" />
                <h4 className="text-sm font-bold text-white" style={{ color: '#FFFFFF' }}>
                  {isEn ? 'Share Digital Card' : 'Compartir Tarjeta Digital'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="text-white/60 hover:text-white p-1 cursor-pointer"
                style={{ color: '#FFFFFF' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Vista Previa de lo que verá el cliente en WhatsApp */}
            <div className="p-3 rounded-2xl bg-white/[0.05] border border-[#00FF88]/30 flex items-center gap-3">
              <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#D4AF37] bg-black shrink-0 relative">
                {agent.photoUrl ? (
                  <img
                    src={agent.photoUrl}
                    alt={agent.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-7 h-7 text-[#D4AF37] m-auto mt-3" />
                )}
                <div className="absolute bottom-0 inset-x-0 bg-black/70 text-[8px] text-center text-[#00FF88] py-0.5 font-bold">
                  ENLACE
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] text-[#00FF88] font-bold flex items-center gap-1">
                  <span>●</span> {isEn ? 'WhatsApp Preview' : 'Vista previa de WhatsApp'}
                </div>
                <div className="text-xs font-bold text-white truncate" style={{ color: '#FFFFFF' }}>
                  {agent.name}
                </div>
                <div className="text-[11px] text-[#D4AF37] truncate" style={{ color: '#D4AF37' }}>
                  {localizedAgent.role || agent.role} • {agencyName}
                </div>
                <div className="text-[10px] text-white/60 truncate">
                  {displayProperties.length > 0
                    ? `${displayProperties.length} ${isEn ? 'properties in portfolio' : 'propiedades en cartera'}`
                    : agencyName}
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'rgba(255, 255, 255, 0.85)' }}>
              {isEn ? (
                <>When sending via WhatsApp, the client receives the profile photo of <strong style={{ color: '#FFFFFF' }}>{agent.name}</strong> and a direct link to their card and properties portfolio.</>
              ) : (
                <>Al enviar por WhatsApp, el cliente recibe la foto de perfil de <strong style={{ color: '#FFFFFF' }}>{agent.name}</strong> y un enlace directo a su tarjeta con su catálogo de propiedades.</>
              )}
            </p>

            <div className="space-y-2">
              {/* Compartir WhatsApp Directo (Web Share o Link con Preview) */}
              <button
                type="button"
                onClick={() => {
                  handleShareWhatsApp();
                }}
                className="w-full py-2.5 px-3.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-black text-xs font-bold flex items-center justify-between transition cursor-pointer shadow-lg shadow-[#25D366]/20"
              >
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-black" />
                  <span>{isEn ? 'Send to WhatsApp (with Photo & Link)' : 'Enviar por WhatsApp (con Foto y Enlace)'}</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>

              {/* Enviar a un número de WhatsApp específico */}
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <label className="text-[11px] font-medium text-white/80 block">
                  {isEn ? 'Or send to a specific WhatsApp number:' : 'O enviar a un número de WhatsApp específico:'}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="tel"
                    placeholder="Ej: +506 8888 8888"
                    value={customPhoneInput}
                    onChange={(e) => setCustomPhoneInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#25D366]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const targetPhone = customPhoneInput.replace(/\D/g, '');
                      if (!targetPhone) {
                        alert(isEn ? 'Please enter a valid phone number' : 'Por favor ingresa un número de teléfono válido con código de país');
                        return;
                      }
                      const waUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(shareMessages.whatsappMessage)}`;
                      window.open(waUrl, '_blank');
                    }}
                    className="px-3 py-2 rounded-xl bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/40 text-xs font-bold transition cursor-pointer shrink-0"
                  >
                    {isEn ? 'Send' : 'Enviar'}
                  </button>
                </div>
              </div>

              {/* Copiar Enlace Directo */}
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 text-xs font-semibold flex items-center justify-between transition cursor-pointer"
                style={{ color: '#FFFFFF' }}
              >
                <div className="flex items-center gap-2">
                  {copiedLink ? <Check className="w-4 h-4 text-[#00FF88]" /> : <Copy className="w-4 h-4 text-[#D4AF37]" />}
                  <span>{copiedLink ? (isEn ? 'Link copied! Generates photo preview' : '¡Enlace copiado! Genera foto en WhatsApp') : (isEn ? 'Copy Link for WhatsApp' : 'Copiar Enlace para WhatsApp')}</span>
                </div>
                <span className="text-[10px] text-white/50 font-mono">URL</span>
              </button>

              {/* Copiar Mensaje Completo */}
              <button
                type="button"
                onClick={handleCopyMessage}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/90 border border-white/10 text-xs font-medium flex items-center justify-between transition cursor-pointer"
                style={{ color: '#FFFFFF' }}
              >
                <div className="flex items-center gap-2">
                  {copiedMessage ? <Check className="w-4 h-4 text-[#00FF88]" /> : <Copy className="w-4 h-4 text-white/60" />}
                  <span>{copiedMessage ? (isEn ? 'Message Copied!' : '¡Mensaje Copiado!') : (isEn ? 'Copy Full Message Text' : 'Copiar Mensaje Completo de Texto')}</span>
                </div>
              </button>

              {/* Compartir por Correo */}
              <a
                href={shareMessages.emailUrl}
                className="w-full py-2.5 px-3.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-xs font-semibold flex items-center justify-between transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  <span>{isEn ? 'Share via Email' : 'Compartir por Correo Electrónico'}</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsShareModalOpen(false);
                  setIsQrModalOpen(true);
                }}
                className="text-xs text-[#D4AF37] hover:underline cursor-pointer inline-flex items-center gap-1 font-medium"
                style={{ color: '#D4AF37' }}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{isEn ? 'Or display QR Code to scan' : 'O mostrar Código QR para escanear'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Código QR Ampliado */}
      {isQrModalOpen && (
        <div className="agent-digital-card fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="w-full max-w-sm bg-[#0F242D] border border-white/15 rounded-3xl p-6 shadow-2xl text-center space-y-4"
            style={{ color: '#FFFFFF' }}
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#D4AF37]" />
                <h4 className="text-sm font-bold text-white" style={{ color: '#FFFFFF' }}>
                  {isEn ? 'Advisor QR Code' : 'Código QR del Asesor'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsQrModalOpen(false)}
                className="text-white/60 hover:text-white p-1 cursor-pointer"
                style={{ color: '#FFFFFF' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-[#D4AF37] bg-black">
                {agent.photoUrl ? (
                  <img src={agent.photoUrl} alt={agent.name} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-6 h-6 text-[#D4AF37] m-auto" />
                )}
              </div>
              <div className="text-left">
                <h5 className="text-sm font-bold text-white" style={{ color: '#FFFFFF' }}>{agent.name}</h5>
                <p className="text-[11px] text-[#D4AF37]" style={{ color: '#D4AF37' }}>{localizedAgent.role || agent.role}</p>
              </div>
            </div>

            {qrDataUrl && (
              <div className="p-3 bg-white rounded-2xl shadow-xl inline-block mx-auto">
                <img src={qrDataUrl} alt={`QR ${agent.name}`} className="w-52 h-52 object-contain" />
              </div>
            )}

            <p className="text-xs" style={{ color: 'rgba(255, 255, 255, 0.75)' }}>
              {isEn
                ? 'Ask your client to point their phone camera at this QR code.'
                : 'Pídele a tu cliente que apunte con la cámara de su celular hacia este código.'}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isEn ? 'Download PNG' : 'Descargar PNG'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs transition border border-white/15 cursor-pointer flex items-center gap-1.5"
                style={{ color: '#FFFFFF' }}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedLink ? (isEn ? 'Copied' : 'Copiado') : (isEn ? 'Copy URL' : 'Copiar URL')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Detalle de Propiedad */}
      {previewProperty && (
        <PropertyDetailModal
          property={previewProperty}
          onClose={() => setPreviewProperty(null)}
        />
      )}
    </div>
  );
};
