import React from 'react';
import {
  Bell,
  Mail,
  Smartphone,
  Eye,
} from 'lucide-react';
import { ClientRecord } from '../../types';

interface ClientModalAlertsTabProps {
  alertsEnabled: boolean;
  setAlertsEnabled: (v: boolean) => void;
  alertChannelEmail: boolean;
  setAlertChannelEmail: (v: boolean) => void;
  alertChannelWhatsApp: boolean;
  setAlertChannelWhatsApp: (v: boolean) => void;
  alertEmailRecipient: string;
  setAlertEmailRecipient: (v: string) => void;
  alertWhatsAppRecipient: string;
  setAlertWhatsAppRecipient: (v: string) => void;
  email: string;
  telefono: string;
  alertMinScore: number;
  setAlertMinScore: (v: number) => void;
  alertFrequency: 'IMMEDIATE' | 'DAILY_DIGEST';
  setAlertFrequency: (v: 'IMMEDIATE' | 'DAILY_DIGEST') => void;
  alertOperation: 'VENTA' | 'ALQUILER' | 'AMBAS';
  setAlertOperation: (v: 'VENTA' | 'ALQUILER' | 'AMBAS') => void;
  alertPropertyTypes: string[];
  setAlertPropertyTypes: (v: string[]) => void;
  setShowAlertPreview: (v: boolean) => void;
  clientToEdit?: ClientRecord | null;
}

export const ClientModalAlertsTab: React.FC<ClientModalAlertsTabProps> = ({
  alertsEnabled,
  setAlertsEnabled,
  alertChannelEmail,
  setAlertChannelEmail,
  alertChannelWhatsApp,
  setAlertChannelWhatsApp,
  alertEmailRecipient,
  setAlertEmailRecipient,
  alertWhatsAppRecipient,
  setAlertWhatsAppRecipient,
  email,
  telefono,
  alertMinScore,
  setAlertMinScore,
  alertFrequency,
  setAlertFrequency,
  alertOperation,
  setAlertOperation,
  alertPropertyTypes,
  setAlertPropertyTypes,
  setShowAlertPreview,
  clientToEdit,
}) => {
  return (
    <div className="p-4 bg-gradient-to-br from-[#0F172A]/70 to-[#0A0A0A] border border-[#D4AF37]/30 rounded-xl space-y-4 animate-in fade-in duration-150">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#D4AF37]/20 text-[#D4AF37]">
            <Bell className="w-5 h-5" />
          </span>
          <div>
            <label className="text-xs uppercase tracking-wider font-bold text-[#D4AF37] block">
              Alertas Automáticas de Nuevos Ingresos al Catálogo
            </label>
            <span className="text-[11px] text-white/50">
              Notificar al cliente cuando se incorporen inmuebles afines a su búsqueda
            </span>
          </div>
        </div>

        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={alertsEnabled}
            onChange={(e) => setAlertsEnabled(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#D4AF37]"></div>
        </label>
      </div>

      {alertsEnabled && (
        <div className="space-y-3.5 pt-2 border-t border-white/10">
          {/* Channels & Recipients */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Channel Email */}
            <div className="p-3 bg-black/40 rounded-xl border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertChannelEmail}
                    onChange={(e) => setAlertChannelEmail(e.target.checked)}
                    className="accent-[#D4AF37] rounded"
                  />
                  <Mail className="w-3.5 h-3.5 text-blue-400" />
                  <span>Notificar por Correo</span>
                </label>
                {email && (
                  <button
                    type="button"
                    onClick={() => setAlertEmailRecipient(email)}
                    className="text-[9px] text-[#D4AF37] hover:underline"
                  >
                    Usar principal
                  </button>
                )}
              </div>
              <input
                type="email"
                disabled={!alertChannelEmail}
                value={alertEmailRecipient}
                onChange={(e) => setAlertEmailRecipient(e.target.value)}
                placeholder={email || 'correo@cliente.com'}
                className="w-full bg-[#111] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none disabled:opacity-40"
              />
            </div>

            {/* Channel WhatsApp */}
            <div className="p-3 bg-black/40 rounded-xl border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertChannelWhatsApp}
                    onChange={(e) => setAlertChannelWhatsApp(e.target.checked)}
                    className="accent-[#D4AF37] rounded"
                  />
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Notificar por WhatsApp</span>
                </label>
                {telefono && (
                  <button
                    type="button"
                    onClick={() => setAlertWhatsAppRecipient(telefono)}
                    className="text-[9px] text-[#D4AF37] hover:underline"
                  >
                    Usar teléfono
                  </button>
                )}
              </div>
              <input
                type="text"
                disabled={!alertChannelWhatsApp}
                value={alertWhatsAppRecipient}
                onChange={(e) => setAlertWhatsAppRecipient(e.target.value)}
                placeholder={telefono || '+506 8888-8888'}
                className="w-full bg-[#111] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none disabled:opacity-40"
              />
            </div>
          </div>

          {/* Matching Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <span className="text-[10px] text-white/50 block mb-1">Umbral Mínimo Match</span>
              <select
                value={alertMinScore}
                onChange={(e) => setAlertMinScore(Number(e.target.value))}
                className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white text-xs outline-none"
              >
                <option value={50}>50% - Criterios Flexibles</option>
                <option value={65}>65% - Balance Recomendado</option>
                <option value={75}>75% - Alta Coincidencia</option>
                <option value={85}>85% - Coincidencia Estricta</option>
              </select>
            </div>

            <div>
              <span className="text-[10px] text-white/50 block mb-1">Frecuencia de Envío</span>
              <select
                value={alertFrequency}
                onChange={(e) => setAlertFrequency(e.target.value as any)}
                className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white text-xs outline-none"
              >
                <option value="IMMEDIATE">Inmediata al Catalogar</option>
                <option value="DAILY_DIGEST">Resumen Diario</option>
              </select>
            </div>

            <div>
              <span className="text-[10px] text-white/50 block mb-1">Operación Monitoreada</span>
              <select
                value={alertOperation}
                onChange={(e) => setAlertOperation(e.target.value as any)}
                className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white text-xs outline-none"
              >
                <option value="VENTA">Solo Ventas</option>
                <option value="ALQUILER">Solo Alquileres</option>
                <option value="AMBAS">Ventas y Alquileres</option>
              </select>
            </div>
          </div>

          {/* Tipos Monitoreados */}
          <div>
            <span className="text-[10px] text-white/50 block mb-1">Tipos de Inmuebles Permitidos:</span>
            <div className="flex flex-wrap gap-1.5">
              {['Casa', 'Apartamento', 'Lote', 'Villa', 'Bodega', 'Edificio comercial'].map((typeOption) => {
                const isSelected = alertPropertyTypes.includes(typeOption);
                return (
                  <button
                    key={typeOption}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setAlertPropertyTypes(alertPropertyTypes.filter((t) => t !== typeOption));
                      } else {
                        setAlertPropertyTypes([...alertPropertyTypes, typeOption]);
                      }
                    }}
                    className={`px-3 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/50'
                        : 'bg-white/5 text-white/60 border border-white/5 hover:text-white'
                    }`}
                  >
                    {isSelected ? '✓ ' : '+ '} {typeOption}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preview Button */}
          <div className="pt-2 flex items-center justify-between border-t border-white/10">
            <span className="text-[10px] text-white/40">
              {clientToEdit?.alertConfig?.totalAlertsSent
                ? `${clientToEdit.alertConfig.totalAlertsSent} alertas enviadas previamente`
                : 'Listo para recibir alertas'}
            </span>
            <button
              type="button"
              onClick={() => setShowAlertPreview(true)}
              className="px-3.5 py-1.5 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold rounded-lg transition cursor-pointer flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Ver Vista Previa de Notificación</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
