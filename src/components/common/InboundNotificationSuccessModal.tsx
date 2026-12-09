import React from 'react';
import { CheckCircle2, MessageCircle, Mail, ExternalLink, X, Calendar, User, Clock, FileText, ChevronRight } from 'lucide-react';
import { InboundNotificationRoutineResult } from '../../types';

interface InboundNotificationSuccessModalProps {
  result: InboundNotificationRoutineResult | null;
  onClose: () => void;
}

export const InboundNotificationSuccessModal: React.FC<InboundNotificationSuccessModalProps> = ({
  result,
  onClose,
}) => {
  if (!result) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border relative transition-colors duration-250"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="p-4 sm:p-5 flex items-center justify-between sticky top-0 z-10 border-b backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-surface-raised)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-500 block">
                Notificación Enviada
              </span>
              <h3 className="font-serif-luxury text-base sm:text-lg font-light" style={{ color: 'var(--text-primary)' }}>
                ¡Registro Recibido con Éxito!
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full border flex items-center justify-center transition cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-main)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-5 space-y-4">
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Se ha ejecutado la rutina de notificación automática a la dirección general de la agencia.
          </p>

          {/* Channels Status Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Email Channel Card */}
            <div
              className="p-3 rounded-xl border flex flex-col justify-between space-y-2"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold block text-sky-400">
                    Correo Electrónico
                  </span>
                  <span className="text-xs font-medium block truncate" style={{ color: 'var(--text-primary)' }}>
                    {result.recipientEmail}
                  </span>
                  <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                    {result.emailSent ? 'Enviado desde el servidor' : 'Copia preparada'}
                  </span>
                </div>
              </div>
              <a
                href={result.mailtoUrl}
                className="w-full py-1.5 px-2 rounded-lg text-center text-[11px] font-medium border flex items-center justify-center gap-1 transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-surface-raised)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span>Abrir en Gestor de Correo</span>
                <ExternalLink className="w-3 h-3 text-sky-400" />
              </a>
            </div>

            {/* WhatsApp Channel Card */}
            <div
              className="p-3 rounded-xl border flex flex-col justify-between space-y-2"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold block text-emerald-500">
                    WhatsApp General
                  </span>
                  <span className="text-xs font-mono font-medium block truncate" style={{ color: 'var(--text-primary)' }}>
                    +{result.agencyWhatsappNumber}
                  </span>
                  <span className="text-[10px] block text-emerald-400">
                    Identidad y Marca
                  </span>
                </div>
              </div>
              <a
                href={result.agencyWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-1.5 px-2 rounded-lg text-center text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1 shadow-sm transition"
              >
                <MessageCircle className="w-3.5 h-3.5 fill-current" />
                <span>Abrir Chat de WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Optional Advisor Specific WhatsApp Button */}
          {result.advisorWhatsappUrl && (
            <div
              className="p-3 rounded-xl border flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                  <User className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-emerald-400 block">
                    Asesor Asignado
                  </span>
                  <span className="text-xs truncate font-mono block" style={{ color: 'var(--text-primary)' }}>
                    +{result.advisorWhatsappNumber}
                  </span>
                </div>
              </div>
              <a
                href={result.advisorWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-3 rounded-lg text-xs font-medium border flex items-center gap-1 hover:opacity-80 transition shrink-0"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span>Enviar al Asesor</span>
                <MessageCircle className="w-3 h-3 text-emerald-500" />
              </a>
            </div>
          )}

          {/* List of Details Shared in this Section */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider font-semibold flex items-center gap-1" style={{ color: 'var(--accent-primary)' }}>
                <FileText className="w-3.5 h-3.5" />
                <span>Detalles Compartidos de la Sección</span>
              </span>
              <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                {result.detailsSummary.length} campos registrados
              </span>
            </div>

            <div
              className="rounded-xl border divide-y overflow-hidden text-xs"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {result.detailsSummary.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <span className="font-medium text-[11px] sm:w-2/5 shrink-0" style={{ color: 'var(--text-secondary)' }}>
                    {item.label}
                  </span>
                  <span className="font-semibold text-xs sm:w-3/5 text-left sm:text-right break-words" style={{ color: 'var(--text-primary)' }}>
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Primary Action Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-xl font-bold text-xs sm:text-sm tracking-wide transition shadow-md cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              Entendido y Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
