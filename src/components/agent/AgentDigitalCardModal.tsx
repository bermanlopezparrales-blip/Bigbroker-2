import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { AgentProfile, Property } from '../../types';
import { AgentDigitalCard } from './AgentDigitalCard';

interface AgentDigitalCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  agent: AgentProfile | null;
  properties?: Property[];
  onSelectProperty?: (property: Property) => void;
}

export const AgentDigitalCardModal: React.FC<AgentDigitalCardModalProps> = ({
  isOpen,
  onClose,
  agent,
  properties = [],
  onSelectProperty,
}) => {
  // Bloquear el scroll del body del fondo mientras el modal está abierto para evitar interferencia en móviles
  useEffect(() => {
    if (isOpen) {
      const origOverflow = document.body.style.overflow;
      const origTouchAction = document.body.style.touchAction;
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
      return () => {
        document.body.style.overflow = origOverflow;
        document.body.style.touchAction = origTouchAction;
      };
    }
  }, [isOpen]);

  if (!isOpen || !agent) return null;

  return (
    <div
      className="agent-vcard-modal-overlay fixed inset-0 z-50 overflow-y-auto bg-black/90 backdrop-blur-md flex flex-col items-center justify-start p-0 sm:py-6 sm:px-4 animate-in fade-in duration-200"
      style={{
        WebkitOverflowScrolling: 'touch',
        touchAction: 'pan-y',
        overscrollBehaviorY: 'contain',
      }}
    >
      {/* Botón flotante siempre accesible en la esquina superior */}
      <button
        type="button"
        onClick={onClose}
        className="fixed top-3 right-3 sm:top-4 sm:right-4 z-50 w-10 h-10 rounded-full bg-black/85 hover:bg-black text-white border border-white/25 flex items-center justify-center shadow-2xl transition cursor-pointer active:scale-95"
        title="Cerrar Tarjeta"
        aria-label="Cerrar Tarjeta"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Contenedor del contenido: sin overflow anidado para permitir scroll fluido en móviles */}
      <div className="relative w-full max-w-md shrink-0 my-0 sm:my-auto">
        <AgentDigitalCard
          agent={agent}
          properties={properties}
          onBack={onClose}
          onSelectProperty={onSelectProperty}
          isModal={true}
        />
      </div>
    </div>
  );
};
