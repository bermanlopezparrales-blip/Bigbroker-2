import React from 'react';
import { Sparkles, Building } from 'lucide-react';
import { useAgencySettings } from '../../context/AgencySettingsContext';

interface AiChatFloatingButtonProps {
  isOpen: boolean;
  onClick: () => void;
}

export const AiChatFloatingButton: React.FC<AiChatFloatingButtonProps> = ({ isOpen, onClick }) => {
  const { settings } = useAgencySettings();
  const currentBrandName = settings?.shortName || settings?.agencyName || 'BrokerFlow AI';
  const currentBrandLogo = settings?.logoUrl || settings?.logoFooterUrl || '';

  if (isOpen) return null;

  return (
    <button
      id="btn-terravia-ai-floating"
      data-active="true"
      onClick={onClick}
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-4 sm:bottom-6 sm:left-6 z-[9990] flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-[#233A1B] hover:bg-[#1A2E14] border-2 border-[#324F23] shadow-2xl hover:shadow-[#233A1B]/30 text-white transition-all transform hover:-translate-y-0.5 group active:scale-95 cursor-pointer"
      title={`Abrir Asistente Inmobiliario ${currentBrandName} (Gemini)`}
    >
      <div className="relative">
        <div className="w-8 h-8 rounded-full bg-white border border-white/40 overflow-hidden flex items-center justify-center shadow-md p-1 shrink-0">
          {currentBrandLogo ? (
            <img
              src={currentBrandLogo}
              alt={currentBrandName}
              className="max-w-full max-h-full object-contain"
              referrerPolicy="no-referrer"
            />
          ) : (
            <Building className="w-4 h-4 text-[#233A1B]" />
          )}
        </div>
        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#233A1B] animate-pulse" />
      </div>

      <div className="text-left hidden sm:block">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold tracking-wide text-white transition-colors truncate max-w-[140px]">
            {currentBrandName} Copilot
          </span>
          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-white/20 text-white border border-white/30 flex items-center gap-0.5">
            <Sparkles className="w-2 h-2 text-white" /> CRM Asesor
          </span>
        </div>
        <p className="text-[10px] text-white/85 font-medium">Asistente Privado del Corredor</p>
      </div>
    </button>
  );
};
