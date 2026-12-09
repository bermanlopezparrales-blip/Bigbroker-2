import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  UserCheck,
  Handshake,
  Users,
  Home,
  Phone,
  X,
  Check,
  Copy,
  Send,
  FileCode2,
  ExternalLink,
  Loader2,
  UserPlus,
  Info,
} from 'lucide-react';
import { ClientRecord, Property } from '../../types';
import {
  FicheBrandingMode,
  generateWhatsAppShareData,
  buildStandalonePropertyHtmlPayload,
  getPropertyShareUrl,
} from '../../utils/propertyHtmlGenerator';
import { isContactBroker, isContactOwner, isContactBuyerOrTenant, DirectoryContactPickerModal } from './DirectoryContactPickerModal';
import { formatPhoneDisplay, formatWhatsAppPhone, openWhatsAppUrl } from '../../utils/phoneUtils';
import { recordPropertyShare } from '../../services/propertyTrackingService';

interface FicheClientWhatsAppDispatcherProps {
  currentProperty: Property;
  ficheMode: FicheBrandingMode;
  clientsList: ClientRecord[];
  selectedShareClient: ClientRecord | null;
  onSelectShareClient: (client: ClientRecord | null) => void;
  whatsappPhone: string;
  onChangeWhatsappPhone: (phone: string) => void;
  currentBrandName: string;
  advisorId: string;
  advisorName: string;
  advisorPhone?: string;
  advisorEmail?: string;
  advisorRole?: string;
  agencyGeneralPhone?: string;
  agencyContactEmail?: string;
  logoUrl?: string;
  customDomain?: string;
  themeId?: string;
  onOpenHtmlTab: () => void;
  onShowToast: (msg: string) => void;
}

export const FicheClientWhatsAppDispatcher: React.FC<FicheClientWhatsAppDispatcherProps> = ({
  currentProperty,
  ficheMode,
  clientsList,
  selectedShareClient,
  onSelectShareClient,
  whatsappPhone,
  onChangeWhatsappPhone,
  currentBrandName,
  advisorId,
  advisorName,
  advisorPhone,
  advisorEmail,
  advisorRole,
  agencyGeneralPhone,
  agencyContactEmail,
  logoUrl,
  customDomain,
  themeId,
  onOpenHtmlTab,
  onShowToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'BUYER' | 'BROKER' | 'OWNER'>('ALL');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isModalPickerOpen, setIsModalPickerOpen] = useState(false);
  const [isSendingHtmlDoc, setIsSendingHtmlDoc] = useState(false);
  const [isSendingWebLink, setIsSendingWebLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Si se cambia a modo colegaje, sugerir filtro de corredores automáticamente si no había filtro manual
  useEffect(() => {
    if (ficheMode === 'colegaje' || ficheMode === 'whitelabel') {
      setRoleFilter('BROKER');
    } else if (roleFilter === 'BROKER' && !selectedShareClient) {
      setRoleFilter('ALL');
    }
  }, [ficheMode]);

  const counts = useMemo(() => {
    let buyers = 0;
    let brokers = 0;
    let owners = 0;
    for (const c of clientsList) {
      if (isContactBroker(c)) brokers++;
      else if (isContactOwner(c)) owners++;
      else if (isContactBuyerOrTenant(c)) buyers++;
    }
    return {
      all: clientsList.length,
      buyers,
      brokers,
      owners,
    };
  }, [clientsList]);

  const normalizeText = (s?: string) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const filteredClients = useMemo(() => {
    const q = normalizeText(searchQuery);
    const digitsQ = searchQuery.replace(/\D/g, '');

    return clientsList
      .filter((c) => {
        if (!c) return false;
        if (roleFilter === 'BROKER' && !isContactBroker(c)) return false;
        if (roleFilter === 'OWNER' && !isContactOwner(c)) return false;
        if (roleFilter === 'BUYER' && !isContactBuyerOrTenant(c)) return false;

        if (!q && !digitsQ) return true;

        const nameNorm = normalizeText(c.nombre);
        const phoneRaw = String(c.telefono || '');
        const phoneDigits = phoneRaw.replace(/\D/g, '');
        const companyNorm = normalizeText(
          `${c.empresa || ''} ${c.empresaAsesor || ''} ${c.colegajeAgencia || ''} ${c.zonaDeseada || ''}`
        );
        const emailNorm = normalizeText(c.email);

        return (
          (q && (nameNorm.includes(q) || companyNorm.includes(q) || emailNorm.includes(q))) ||
          (digitsQ.length >= 2 && phoneDigits.includes(digitsQ))
        );
      })
      .slice(0, 40);
  }, [clientsList, roleFilter, searchQuery]);

  const getRoleBadge = (c: ClientRecord) => {
    if (isContactBroker(c)) {
      return {
        label: '🤝 Corredor Colega',
        cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      };
    }
    if (isContactOwner(c)) {
      return {
        label: '🏠 Propietario',
        cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      };
    }
    return {
      label: '👤 Comprador / Cliente',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    };
  };

  const handleSelectContact = (c: ClientRecord) => {
    onSelectShareClient(c);
    if (c.telefono) {
      const digits = c.telefono.replace(/\D/g, '');
      const displayPhone = digits.startsWith('506') && digits.length === 11 ? digits.slice(3) : digits;
      onChangeWhatsappPhone(displayPhone);
    }
    setSearchQuery('');
    setIsDropdownOpen(false);
  };

  const handleClearSelection = () => {
    onSelectShareClient(null);
    onChangeWhatsappPhone('');
    setSearchQuery('');
  };

  const resolveRecipientMeta = () => {
    const cleanPhone = whatsappPhone ? formatWhatsAppPhone(whatsappPhone) : '';
    const matchedClient =
      selectedShareClient ||
      (cleanPhone.length >= 8
        ? clientsList.find((c) => (c.telefono || '').replace(/\D/g, '').slice(-8) === cleanPhone.slice(-8)) || null
        : null);

    return {
      cleanPhone,
      matchedClient,
      clientNombre:
        matchedClient?.nombre || (cleanPhone ? `Contacto WhatsApp (${cleanPhone})` : 'Prospecto Web / WhatsApp'),
      clientId: matchedClient?.id,
    };
  };

  // OPCIÓN 1: Ver Ficha Web + Enviar Ficha Web con Portada por WhatsApp
  const handleSendWebFicheWhatsApp = async () => {
    const { cleanPhone, matchedClient, clientNombre, clientId } = resolveRecipientMeta();
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 8) {
      onShowToast('Selecciona primero un contacto del directorio o escribe los 8 dígitos de WhatsApp.');
      return;
    }

    setIsSendingWebLink(true);
    const trackingToken = `trk_wa_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    recordPropertyShare({
      channel: 'WHATSAPP',
      property: currentProperty,
      clientId,
      clientNombre,
      clientTelefono: cleanPhone,
      trackingToken,
      asesor: advisorName,
      advisorEmail,
    }).catch(() => {});

    const { waUrl, text, allPhotos } = generateWhatsAppShareData(currentProperty, ficheMode, cleanPhone, {
      agencyName: currentBrandName,
      advisorName,
      advisorPhone,
      advisorRole,
      customDomain,
      recipientName: matchedClient?.nombre,
      clientId,
      trackingToken,
    });

    // Intentar despacho directo automático por el motor WhatsApp vinculado; si no está conectado, abrir WhatsApp Web/App con tarjeta OpenGraph
    try {
      const resp = await fetch('/api/whatsapp/engine/send-property-package', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advisorId: advisorId || 'agent-director',
          toPhone: cleanPhone,
          caption: text,
          imageUrls: allPhotos.length > 0 ? [allPhotos[0]] : [],
          propertyTitle: currentProperty.title,
          propertyRef: currentProperty.ref,
          coverOnly: true,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (data?.success) {
        onShowToast(`✅ Ficha Web con imagen de portada enviada por WhatsApp a ${matchedClient?.nombre || cleanPhone}.`);
        setIsSendingWebLink(false);
        return;
      }
    } catch (_) {}

    setIsSendingWebLink(false);
    if (waUrl) {
      openWhatsAppUrl(waUrl);
      onShowToast(`Abriendo WhatsApp para enviar Ficha Web a ${matchedClient?.nombre || cleanPhone}...`);
    }
  };

  // OPCIÓN 2: Enviar Archivo .HTML Autónomo por WhatsApp SIN necesidad de descargarlo localmente
  const handleSendStandaloneHtmlWhatsApp = async () => {
    const { cleanPhone, matchedClient, clientNombre, clientId } = resolveRecipientMeta();
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 8) {
      onShowToast('Selecciona primero un contacto del directorio o escribe su número de WhatsApp.');
      return;
    }

    try {
      setIsSendingHtmlDoc(true);
      onShowToast(`Empaquetando ficha .HTML autónoma en memoria para ${matchedClient?.nombre || cleanPhone}...`);

      const trackingToken = `trk_html_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      recordPropertyShare({
        channel: 'WHATSAPP',
        property: currentProperty,
        clientId,
        clientNombre,
        clientTelefono: cleanPhone,
        trackingToken,
        asesor: advisorName,
        advisorEmail,
      }).catch(() => {});

      const { htmlContent, fileName } = await buildStandalonePropertyHtmlPayload(currentProperty, ficheMode, {
        agencyName: currentBrandName,
        agentName: advisorName,
        agentPhone: advisorPhone,
        agentEmail: advisorEmail || agencyContactEmail,
        agencyPhone: agencyGeneralPhone || advisorPhone,
        agencyEmail: agencyContactEmail || advisorEmail,
        logoUrl,
        lang: 'es',
        themeId,
      });

      const isColegaje = ficheMode === 'colegaje' || ficheMode === 'whitelabel';
      const caption = isColegaje
        ? `📄 *FICHA DE PROPIEDAD (.HTML)*\n🏡 *${currentProperty.title}* (Ref: ${currentProperty.ref})\n📍 ${currentProperty.location}\n\n👉 *Toque el archivo adjunto para visualizar las fotografías, video e información completa del inmueble.*`
        : `📄 *FICHA INTERACTIVA OFICIAL (.HTML)*\n🏢 *${currentBrandName}*\n🏡 *${currentProperty.title}* (Ref: ${currentProperty.ref})\n📍 ${currentProperty.location}\n\n👉 *Toque el archivo adjunto para abrir la ficha completa en su teléfono o computadora (incluye fotos, video y mapa).*`;

      // 1. Envío directo desde servidor vía WhatsApp vinculado (CERO descarga local)
      const res = await fetch('/api/whatsapp/engine/send-html-dossier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advisorId: advisorId || 'agent-director',
          toPhone: cleanPhone,
          htmlContent,
          fileName,
          caption,
          propertyTitle: currentProperty.title,
          propertyRef: currentProperty.ref,
        }),
      });
      const result = await res.json().catch(() => null);

      if (result?.success) {
        onShowToast(`✅ Archivo ${fileName} enviado directo al WhatsApp de ${matchedClient?.nombre || cleanPhone} (sin descargar).`);
        return;
      }

      // 2. Respaldo móvil nativo (Web Share API con archivo en memoria, sin guardar en carpeta Descargas)
      const htmlFile = new File([htmlContent], fileName, { type: 'text/html' });
      const navAny = navigator as any;
      if (navAny?.canShare && navAny.canShare({ files: [htmlFile] })) {
        await navAny.share({
          title: fileName,
          text: caption,
          files: [htmlFile],
        });
        onShowToast(`✅ Archivo ${fileName} compartido directamente.`);
        return;
      }

      // 3. Último respaldo en PC si la sesión QR del servidor estuviera desconectada:
      // Abrir chat de WhatsApp del cliente con enlace directo y notificar claramente
      const { waUrl } = generateWhatsAppShareData(currentProperty, ficheMode, cleanPhone, {
        agencyName: currentBrandName,
        advisorName,
        advisorPhone,
        advisorRole,
        customDomain,
        recipientName: matchedClient?.nombre,
        clientId,
        trackingToken,
      });
      onShowToast(
        'Tu línea QR del servidor está desconectada: abriendo WhatsApp directo con la ficha lista para enviar.'
      );
      if (waUrl) openWhatsAppUrl(waUrl);
    } catch (err) {
      console.error('Error enviando HTML directo por WhatsApp:', err);
      onShowToast('No se pudo despachar el archivo HTML en este momento.');
    } finally {
      setIsSendingHtmlDoc(false);
    }
  };

  // OPCIÓN 3: Copiar Enlace Rastreado (Vinculado al cliente seleccionado si existe)
  const handleCopyTrackedLink = () => {
    const { cleanPhone, matchedClient, clientNombre, clientId } = resolveRecipientMeta();
    const trackingToken = `trk_cp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    recordPropertyShare({
      channel: 'WHATSAPP',
      property: currentProperty,
      clientId,
      clientNombre,
      clientTelefono: cleanPhone || undefined,
      trackingToken,
      asesor: advisorName,
      advisorEmail,
    }).catch(() => {});

    const { shareUrl: trackedUrl } = generateWhatsAppShareData(
      currentProperty,
      ficheMode,
      cleanPhone || undefined,
      {
        agencyName: currentBrandName,
        advisorName,
        advisorPhone,
        advisorRole,
        customDomain,
        recipientName: matchedClient?.nombre,
        clientId,
        trackingToken,
      }
    );

    const fallbackUrl = getPropertyShareUrl(currentProperty, ficheMode, customDomain);
    navigator.clipboard.writeText(trackedUrl || fallbackUrl);
    setCopiedLink(true);
    onShowToast(
      matchedClient
        ? `✅ Enlace personalizado para ${matchedClient.nombre} copiado al portapapeles.`
        : '✅ Enlace con vista previa de portada copiado al portapapeles.'
    );
    setTimeout(() => setCopiedLink(false), 2400);
  };

  const hasValidRecipient = Boolean(
    selectedShareClient || (whatsappPhone && whatsappPhone.replace(/\D/g, '').length >= 8)
  );

  return (
    <div className="space-y-3 pt-2 border-t border-white/10" ref={containerRef}>
      {/* Cabecera del Buscador Inteligente de Directorio */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="text-xs font-bold text-white flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Destinatario del Directorio o WhatsApp Directo</span>
          </label>
          <p className="text-[11px] text-white/50">
            Busca al instante por nombre, teléfono o agencia y envía cualquiera de las 3 modalidades
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalPickerOpen(true)}
          className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/35 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Abrir Directorio Completo ({counts.all})</span>
        </button>
      </div>

      {/* Píldoras Rápidas por Categoría */}
      <div className="flex items-center flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            setRoleFilter('ALL');
            setIsDropdownOpen(true);
          }}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
            roleFilter === 'ALL'
              ? 'bg-white text-black border-white font-bold'
              : 'bg-[#0A0A0A] text-white/60 border-white/10 hover:text-white'
          }`}
        >
          Todos ({counts.all})
        </button>
        <button
          type="button"
          onClick={() => {
            setRoleFilter('BUYER');
            setIsDropdownOpen(true);
          }}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
            roleFilter === 'BUYER'
              ? 'bg-emerald-400 text-black border-emerald-400 font-bold'
              : 'bg-[#0A0A0A] text-white/60 border-white/10 hover:text-white'
          }`}
        >
          👤 Compradores ({counts.buyers})
        </button>
        <button
          type="button"
          onClick={() => {
            setRoleFilter('BROKER');
            setIsDropdownOpen(true);
          }}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
            roleFilter === 'BROKER'
              ? 'bg-sky-400 text-black border-sky-400 font-bold'
              : 'bg-[#0A0A0A] text-white/60 border-white/10 hover:text-white'
          }`}
        >
          🤝 Corredores Colegas ({counts.brokers})
        </button>
        <button
          type="button"
          onClick={() => {
            setRoleFilter('OWNER');
            setIsDropdownOpen(true);
          }}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
            roleFilter === 'OWNER'
              ? 'bg-amber-400 text-black border-amber-400 font-bold'
              : 'bg-[#0A0A0A] text-white/60 border-white/10 hover:text-white'
          }`}
        >
          🏠 Propietarios ({counts.owners})
        </button>
      </div>

      {/* Tarjeta de Contacto Seleccionado O Buscador Instantáneo Autocompletable */}
      {selectedShareClient ? (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-emerald-500 text-black font-extrabold text-xs flex items-center justify-center shrink-0">
              {(selectedShareClient.nombre || 'CL')
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase())
                .join('')}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-bold text-white truncate">
                  {selectedShareClient.nombre}
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${
                    getRoleBadge(selectedShareClient).cls
                  }`}
                >
                  {getRoleBadge(selectedShareClient).label}
                </span>
              </div>
              <div className="text-xs font-mono text-emerald-300 mt-0.5 flex items-center gap-2 flex-wrap">
                <span>📱 {formatPhoneDisplay(selectedShareClient.telefono || whatsappPhone)}</span>
                {(selectedShareClient.empresa || selectedShareClient.colegajeAgencia) && (
                  <span className="text-[11px] font-sans text-white/60">
                    • {selectedShareClient.empresa || selectedShareClient.colegajeAgencia}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClearSelection}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition"
            title="Cambiar cliente seleccionado"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cambiar</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          {/* Buscador Autocompletable Inteligente */}
          <div className="sm:col-span-7 relative">
            <Search className="w-4 h-4 text-[#D4AF37] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setIsDropdownOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsDropdownOpen(true);
              }}
              placeholder="Escribe nombre, teléfono o agencia para buscar..."
              className="w-full pl-9 pr-8 py-2.5 bg-[#070707] rounded-xl text-xs text-white placeholder-white/40 border border-white/15 focus:outline-none focus:border-[#D4AF37]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Lista Flotante Limpia de Resultados */}
            {isDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-[#101010] border border-white/20 rounded-xl shadow-2xl max-h-64 overflow-y-auto divide-y divide-white/5">
                {filteredClients.length === 0 ? (
                  <div className="p-3.5 text-center space-y-2">
                    <p className="text-xs text-white/50">No se encontraron coincidencias con "{searchQuery}".</p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        setIsModalPickerOpen(true);
                      }}
                      className="text-xs font-bold text-[#00FF88] hover:underline cursor-pointer"
                    >
                      + Crear nuevo contacto rápido en el Directorio
                    </button>
                  </div>
                ) : (
                  filteredClients.map((c) => {
                    const badge = getRoleBadge(c);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectContact(c)}
                        className="w-full px-3 py-2.5 text-left hover:bg-white/10 transition flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{c.nombre}</div>
                          <div className="text-[11px] text-white/55 font-mono truncate">
                            {c.telefono ? formatPhoneDisplay(c.telefono) : 'Sin teléfono'}{' '}
                            {c.empresa || c.colegajeAgencia ? `• ${c.empresa || c.colegajeAgencia}` : ''}
                          </div>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Teléfono directo manual (si no está en directorio o se edita al vuelo) */}
          <div className="sm:col-span-5 relative">
            <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-white/45 text-xs font-mono font-bold">
              +506
            </span>
            <input
              type="tel"
              value={whatsappPhone}
              onChange={(e) => onChangeWhatsappPhone(e.target.value)}
              placeholder="8888-8888 (o directo)"
              className="w-full pl-12 pr-3 py-2.5 bg-[#070707] rounded-xl text-xs font-mono text-white placeholder-white/35 border border-white/15 focus:outline-none focus:border-[#00FF88]"
            />
          </div>
        </div>
      )}

      {/* PANEL DE LAS 3 ACCIONES INTEGRADAS CON EL CLIENTE SELECCIONADO */}
      <div className="p-3 rounded-xl bg-[#080808] border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-1 text-[11px]">
          <span className="text-white/70 font-semibold">
            {hasValidRecipient
              ? `Listo para enviar (${
                  ficheMode === 'colegaje' || ficheMode === 'whitelabel'
                    ? 'Modo Corredor sin marca'
                    : ficheMode === 'agency_only'
                    ? 'Modo Institucional'
                    : 'Modo Marca Oficial'
                }):`
              : 'Selecciona un contacto arriba o ingresa su WhatsApp para activar envío directo:'}
          </span>
          <button
            type="button"
            onClick={onOpenHtmlTab}
            className="text-[#D4AF37] hover:underline font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Vista previa Ficha Web en pestaña</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {/* ACCIÓN 1: Enviar Ficha Web Interactiva (con imagen de portada en WhatsApp) */}
          <button
            type="button"
            onClick={handleSendWebFicheWhatsApp}
            disabled={isSendingWebLink || isSendingHtmlDoc}
            className="py-2.5 px-3 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] active:scale-[0.99] text-black font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm disabled:opacity-60"
            title="Envía la Ficha Web con Imagen de Portada y Telemetría directamente al WhatsApp seleccionado"
          >
            {isSendingWebLink ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enviando Web...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>1. Enviar Ficha Web (Portada)</span>
              </>
            )}
          </button>

          {/* ACCIÓN 2: Enviar Archivo .HTML Autónomo directo por WhatsApp SIN descargar */}
          <button
            type="button"
            onClick={handleSendStandaloneHtmlWhatsApp}
            disabled={isSendingHtmlDoc || isSendingWebLink}
            className="py-2.5 px-3 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] active:scale-[0.99] text-black font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm disabled:opacity-60"
            title="Genera en memoria y envía el archivo .HTML autónomo directo al WhatsApp del cliente o corredor sin descargarlo a tu PC, para que corra de manera local"
          >
            {isSendingHtmlDoc ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enviando .HTML...</span>
              </>
            ) : (
              <>
                <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                <span>2. Enviar .HTML Local (Sin Descargar)</span>
              </>
            )}
          </button>

          {/* ACCIÓN 3: Copiar Enlace Personalizado */}
          <button
            type="button"
            onClick={handleCopyTrackedLink}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
              copiedLink
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-white/10 hover:bg-white/15 text-white border-white/15'
            }`}
            title="Copia el enlace vinculado al cliente seleccionado para pegarlo donde prefieras"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? '¡Enlace Copiado!' : '3. Copiar Enlace'}</span>
          </button>
        </div>

        <p className="text-[10px] text-white/45 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          <span>
            <strong>Opción 1</strong> envía el link con tarjeta de portada y radar de lectura •{' '}
            <strong>Opción 2</strong> entrega el archivo <code className="text-white/75">.html</code> directo al chat sin guardarlo en tu equipo para abrirlo local/offline •{' '}
            <strong>Opción 3</strong> copia el enlace rastreado.
          </span>
        </p>
      </div>

      {/* Modal Completo de Directorio con Búsqueda, Pestañas y Creación Rápida */}
      <DirectoryContactPickerModal
        isOpen={isModalPickerOpen}
        onClose={() => setIsModalPickerOpen(false)}
        clients={clientsList}
        defaultFilter={ficheMode === 'colegaje' || ficheMode === 'whitelabel' ? 'BROKER' : 'ALL'}
        title="Seleccionar Destinatario del Directorio CRM"
        subtitle="Busca por nombre, teléfono o inmobiliaria, o registra un contacto nuevo al instante"
        onSelectContact={(contact) => {
          handleSelectContact(contact);
          setIsModalPickerOpen(false);
        }}
      />
    </div>
  );
};
