import React, { useState, useEffect } from 'react';
import {
  X,
  MessageCircle,
  Copy,
  Check,
  Flame,
  Clock,
  TrendingUp,
  Landmark,
  Phone,
} from 'lucide-react';
import { identifyTrackingLead } from '../../services/propertyTrackingService';
import { buildWhatsAppUrl, openWhatsAppUrl } from '../../utils/phoneUtils';

export interface QuickFollowUpTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName: string;
  clientPhone?: string;
  propertyRef: string;
  propertyTitle: string;
  shareId?: string;
  onActionLogged?: (type: string) => void;
  onPhoneUpdated?: (newPhone: string) => void;
}

export const QuickFollowUpTemplatesModal: React.FC<QuickFollowUpTemplatesModalProps> = ({
  isOpen,
  onClose,
  clientName,
  clientPhone,
  propertyRef,
  propertyTitle,
  shareId,
  onActionLogged,
  onPhoneUpdated,
}) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [destPhone, setDestPhone] = useState<string>(clientPhone || '');
  const [isSavingPhone, setIsSavingPhone] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDestPhone(clientPhone || '');
    setCopiedIdx(null);
  }, [isOpen, clientPhone, shareId]);

  if (!isOpen) return null;

  // Saludo profesional estricto SIN mención de nombres para evitar errores cuando no se conoce el nombre
  const greeting = 'Hola, un gusto saludarle';

  const templates = [
    {
      id: 'hot_lead_visit',
      title: 'Coordinar Visita Presencial (Lead Caliente)',
      tag: 'Alta Retención',
      tagColor: 'bg-red-500/20 text-red-300 border-red-500/30',
      icon: <Flame className="w-4 h-4 text-red-400" />,
      text: `${greeting}. Vi que estuvo revisando con detalle la opción ${propertyTitle} (${propertyRef}). Esta propiedad ha tenido mucho interés esta semana; ¿le gustaría que coordinemos una visita presencial para conocerla en persona este fin de semana?`,
    },
    {
      id: 'followup_24h',
      title: 'Seguimiento 24h Post-Envío (Sin Respuesta)',
      tag: 'Recordatorio',
      tagColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      icon: <Clock className="w-4 h-4 text-amber-400" />,
      text: `${greeting}. Quería validar si tuvo oportunidad de revisar la información y fotos de ${propertyTitle} (${propertyRef}) que le compartí. Si tiene alguna duda sobre el precio, la zona o la distribución, con gusto le apoyo.`,
    },
    {
      id: 'cma_comparables',
      title: 'Comparativa de Precios & Opciones Similares',
      tag: 'CMA Mercado',
      tagColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      icon: <TrendingUp className="w-4 h-4 text-blue-400" />,
      text: `${greeting}. Respecto a ${propertyTitle} (${propertyRef}), ¿se ajusta a lo que está buscando o prefiere que le prepare una comparativa de precios con 2 opciones similares en la misma zona para comparar?`,
    },
    {
      id: 'banking_financing',
      title: 'Asesoría de Financiamiento & Cuota Bancaria',
      tag: 'Mesa Bancaria',
      tagColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      icon: <Landmark className="w-4 h-4 text-emerald-400" />,
      text: `${greeting}. Para la propiedad ${propertyTitle} (${propertyRef}) tenemos corridas financieras preliminares con cuotas muy atractivas. ¿Le gustaría que le comparta una simulación de financiamiento bancario con prima y cuota mensual estimada?`,
    },
  ];

  const handleCopy = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2500);
    if (onActionLogged) onActionLogged(templates[idx].id);
  };

  const handleOpenWhatsApp = async (text: string, id: string) => {
    const raw = destPhone || clientPhone || '';
    const cleanPhone = raw.replace(/\D/g, '');
    const finalPhone = cleanPhone.length === 8 ? `506${cleanPhone}` : cleanPhone;

    // Si tenemos shareId y el teléfono fue ingresado o cambiado, vincularlo en el servidor
    if (shareId && finalPhone && (!clientPhone || finalPhone !== clientPhone.replace(/\D/g, ''))) {
      try {
        setIsSavingPhone(true);
        await identifyTrackingLead({ shareId, clientTelefono: `+${finalPhone}` });
        if (onPhoneUpdated) onPhoneUpdated(`+${finalPhone}`);
      } catch (_) {} finally {
        setIsSavingPhone(false);
      }
    }

    const url = buildWhatsAppUrl(finalPhone || undefined, text);
    openWhatsAppUrl(url);
    if (onActionLogged) onActionLogged(id);
  };

  const displayName = !clientName || clientName.toLowerCase().includes('prospecto')
    ? 'Prospecto Interesado'
    : clientName;

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-[#111111] border border-white/15 rounded-2xl max-w-xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-black/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#25D366]/15 border border-[#25D366]/30 flex items-center justify-center text-[#25D366]">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Respuestas Tácticas de Seguimiento WhatsApp
              </h3>
              <p className="text-xs text-white/50">
                Plantillas profesionales listas para enviar al contacto con 1 clic.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Client & Phone Context Bar with Quick Edit */}
        <div className="px-5 py-3 bg-black/50 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-white/50 font-medium">Destinatario:</span>
            <span className="text-white font-bold">{displayName}</span>
            <span className="px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] font-mono font-bold text-[11px]">
              {propertyRef}
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-black/60 px-2 py-1 rounded-lg border border-white/10">
            <Phone className="w-3.5 h-3.5 text-[#25D366]" />
            <input
              type="tel"
              placeholder="Número WhatsApp (8888-8888)"
              value={destPhone}
              onChange={(e) => setDestPhone(e.target.value)}
              className="bg-transparent border-none text-white font-mono text-xs w-36 outline-none placeholder:text-white/30"
            />
            {destPhone && destPhone !== clientPhone && (
              <span className="text-[10px] text-[#25D366] font-semibold">Listo para enviar</span>
            )}
          </div>
        </div>

        {/* Body: Template Cards */}
        <div className="p-5 overflow-y-auto space-y-3.5 flex-1">
          {templates.map((tmpl, idx) => (
            <div
              key={tmpl.id}
              className="bg-[#181818] hover:bg-[#1C1C1C] transition p-3.5 rounded-xl border border-white/10 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {tmpl.icon}
                  <span className="text-xs font-bold text-white">{tmpl.title}</span>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${tmpl.tagColor}`}>
                  {tmpl.tag}
                </span>
              </div>

              <p className="text-xs text-white/80 bg-black/40 p-2.5 rounded-lg border border-white/5 leading-relaxed font-sans">
                {tmpl.text}
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopy(tmpl.text, idx)}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                >
                  {copiedIdx === idx ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">¡Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenWhatsApp(tmpl.text, tmpl.id)}
                  disabled={isSavingPhone}
                  className="px-3.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-black font-extrabold text-xs flex items-center gap-1.5 transition shadow-lg shadow-[#25D366]/20 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{isSavingPhone ? 'Guardando...' : 'Enviar por WhatsApp'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
