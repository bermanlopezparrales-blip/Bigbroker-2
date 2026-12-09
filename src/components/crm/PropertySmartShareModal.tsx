import React, { useState, useMemo } from 'react';
import {
  X,
  Share2,
  Send,
  User,
  Users,
  Search,
  Phone,
  CheckCircle2,
  Building,
  UserPlus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Property, ClientRecord } from '../../types';
import { recordPropertyShare } from '../../services/propertyTrackingService';
import { generateWhatsAppShareData } from '../../utils/propertyHtmlGenerator';
import { formatWhatsAppPhone, openWhatsAppUrl } from '../../utils/phoneUtils';
import { useAgencySettings } from '../../context/AgencySettingsContext';

export interface PropertySmartShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  property: Property;
  clients: ClientRecord[];
  onClientAdded?: (newClient: ClientRecord) => void;
}

export const PropertySmartShareModal: React.FC<PropertySmartShareModalProps> = ({
  isOpen,
  onClose,
  property,
  clients,
  onClientAdded,
}) => {
  const mouseDownTargetRef = React.useRef<EventTarget | null>(null);
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const { settings } = useAgencySettings();
  const agencyName = settings?.agencyName || 'Inmobiliaria & Bienes Raíces';
  const activeAdvisor = settings?.agents?.[0] || { name: 'Asesor Inmobiliario', phoneWhatsapp: '+506 7025-5586' };

  const [mode, setMode] = useState<'branded' | 'whitelabel'>('branded');
  const [recipientType, setRecipientType] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>('');

  // New recipient form
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [autoSaveDirectory, setAutoSaveDirectory] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const lastSubmitRef = React.useRef<number>(0);

  // Clientes filtrados
  const filteredClients = useMemo(() => {
    if (!searchTerm.trim()) return clients.slice(0, 8);
    const q = searchTerm.toLowerCase();
    return clients
      .filter(
        (c) =>
          c.nombre?.toLowerCase().includes(q) ||
          c.telefono?.includes(q)
      )
      .slice(0, 8);
  }, [clients, searchTerm]);

  const selectedClient = useMemo(() => {
    return clients.find((c) => c.id === selectedClientId);
  }, [clients, selectedClientId]);

  if (!isOpen) return null;

  const handleShare = () => {
    const now = Date.now();
    if (isSending || now - lastSubmitRef.current < 1500) return;
    lastSubmitRef.current = now;
    setIsSending(true);
    try {
      const finalClientId = recipientType === 'EXISTING' ? selectedClientId : '';
      const finalClientName =
        recipientType === 'EXISTING'
          ? (selectedClient?.nombre || '')
          : newName.trim();
      const finalClientPhone =
        recipientType === 'EXISTING'
          ? (selectedClient?.telefono || '')
          : newPhone.trim();

      const normalizedPhone = finalClientPhone ? formatWhatsAppPhone(finalClientPhone) : '';
      const trackingToken = `${mode === 'whitelabel' ? 'trk_mls_' : 'trk_wa_'}${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      // 1. Generar una única ficha web interactiva con portada OpenGraph de forma 100% síncrona
      const { waUrl } = generateWhatsAppShareData(
        property,
        mode,
        normalizedPhone || undefined,
        {
          agencyName,
          advisorName: activeAdvisor.name,
          advisorPhone: activeAdvisor.phoneWhatsapp,
          advisorRole: (activeAdvisor as any).role,
          customDomain: settings?.customDomain,
          recipientName: finalClientName || undefined,
          clientId: finalClientId || undefined,
          trackingToken,
        }
      );

      // 2. Abrir WhatsApp de inmediato con el enlace único de la ficha web (cero envíos duplicados ni fotos sueltas)
      if (waUrl) {
        openWhatsAppUrl(waUrl);
      }

      // 3. Registrar telemetría y contacto en segundo plano sin bloquear la apertura de WhatsApp
      recordPropertyShare({
        channel: 'WHATSAPP',
        property,
        clientId: finalClientId || undefined,
        clientNombre: finalClientName || (normalizedPhone ? `Prospecto (${normalizedPhone})` : 'Prospecto WhatsApp'),
        clientTelefono: normalizedPhone || undefined,
        asesor: activeAdvisor.name,
        advisorEmail: (activeAdvisor as any).email || '',
        trackingToken,
      })
        .then(async (shareRes) => {
          if (recipientType === 'NEW' && autoSaveDirectory && (finalClientName || normalizedPhone)) {
            try {
              const resId = await fetch('/api/tracking/identify-lead', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  shareId: shareRes?.share?.id,
                  clientNombre: finalClientName || `Prospecto +${normalizedPhone}`,
                  clientTelefono: normalizedPhone,
                  categoria: 'COMPRADOR',
                  createInDirectory: true,
                }),
              });
              const idData = await resId.json();
              if (idData.success && idData.client && onClientAdded) {
                onClientAdded(idData.client);
              }
            } catch (_) {}
          }
        })
        .catch(() => {});

      onClose();
    } catch (e) {
      console.error('Error al compartir propiedad:', e);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in modal-floating-overlay"
      onMouseDown={(e) => {
        mouseDownTargetRef.current = e.target;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && mouseDownTargetRef.current === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-[#111111] border border-white/15 rounded-2xl max-w-lg w-[calc(100vw-1rem)] sm:w-full flex flex-col shadow-2xl overflow-hidden modal-floating-card">
        {/* Header */}
        <div className="p-3.5 sm:p-5 border-b border-white/10 flex items-center justify-between bg-black/40 modal-floating-header">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 mr-2 modal-title-container">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#25D366]/15 border border-[#25D366]/30 flex items-center justify-center text-[#25D366] shrink-0">
              <Share2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">Compartir Ficha por WhatsApp</h3>
              <p className="text-[10px] sm:text-xs text-white/50 truncate">
                Vincula el destinatario para activar telemetría y seguimiento real.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="modal-close-btn p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition shrink-0 ml-1.5"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Property Bar */}
        <div className="px-5 py-3 bg-[#161616] border-b border-white/10 flex items-center gap-3">
          {property.imageUrl ? (
            <img
              src={property.imageUrl}
              alt={property.title}
              className="w-12 h-10 object-cover rounded-lg border border-white/10 shrink-0"
            />
          ) : (
            <div className="w-12 h-10 rounded-lg bg-white/5 flex items-center justify-center text-white/40 shrink-0">
              <Building className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.2 rounded bg-[#D4AF37]/20 text-[#D4AF37] font-mono font-bold text-[10px]">
                {property.ref}
              </span>
              <span className="text-xs text-white font-bold truncate max-w-xs">{property.title}</span>
            </div>
            <div className="text-[11px] text-white/50 mt-0.5">
              ${(property.priceUsd || 0).toLocaleString()} USD
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Tipo de Ficha: Oficial vs Marca Blanca */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-white/70">Tipo de Ficha:</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('branded')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                  mode === 'branded'
                    ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow'
                    : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                }`}
              >
                <span>Ficha Oficial Agencia</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('whitelabel')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                  mode === 'whitelabel'
                    ? 'bg-blue-500 text-white border-blue-400 shadow'
                    : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                }`}
              >
                <span>Ficha Marca Blanca MLS</span>
              </button>
            </div>
          </div>

          {/* Selector de Destinatario: Existente vs Nuevo */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-white/70">Destinatario:</label>
              <div className="flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setRecipientType('EXISTING')}
                  className={`px-2 py-0.5 rounded font-bold transition ${
                    recipientType === 'EXISTING'
                      ? 'bg-white/20 text-white'
                      : 'text-white/40 hover:text-white'
                  }`}
                >
                  Directorio ({clients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientType('NEW')}
                  className={`px-2 py-0.5 rounded font-bold transition ${
                    recipientType === 'NEW'
                      ? 'bg-white/20 text-white'
                      : 'text-white/40 hover:text-white'
                  }`}
                >
                  Nuevo Contacto
                </button>
              </div>
            </div>

            {recipientType === 'EXISTING' ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar cliente en el directorio..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-[#181818] border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="max-h-40 overflow-y-auto space-y-1">
                  {filteredClients.map((c) => {
                    const isSelected = selectedClientId === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => setSelectedClientId(c.id)}
                        className={`p-2 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                          isSelected
                            ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white'
                            : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05] text-white/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{c.nombre}</div>
                          <div className="text-[11px] text-white/50">{c.telefono || 'Sin teléfono'}</div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 bg-[#181818] p-3 rounded-xl border border-white/10">
                <div className="space-y-1">
                  <label className="text-[11px] text-white/60">Nombre del Contacto:</label>
                  <input
                    type="text"
                    placeholder="Ej: Carlos Gómez"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-white/60">Teléfono WhatsApp:</label>
                  <input
                    type="tel"
                    placeholder="Ej: 8888-9999"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={autoSaveDirectory}
                    onChange={(e) => setAutoSaveDirectory(e.target.checked)}
                    className="rounded border-white/20 text-[#D4AF37] focus:ring-0"
                  />
                  <span className="text-xs text-white/80 font-medium">
                    Guardar automáticamente como nuevo lead en el Directorio
                  </span>
                </label>
              </div>
            )}
          </div>

          {/* Action button */}
          <button
            type="button"
            onClick={handleShare}
            disabled={isSending}
            className="w-full py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-black font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-xl cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>{isSending ? 'Preparando Envío...' : 'Enviar Ficha por WhatsApp'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
