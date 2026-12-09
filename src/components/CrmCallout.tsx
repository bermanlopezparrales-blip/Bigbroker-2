import React from 'react';
import { Zap, KeyRound, PlusCircle } from 'lucide-react';

interface CrmCalloutProps {
  onOpenCrm: () => void;
  onOpenNewCaptation?: () => void;
}

export const CrmCallout: React.FC<CrmCalloutProps> = ({ onOpenCrm, onOpenNewCaptation }) => {
  return (
    <section className="px-4 py-8 max-w-md mx-auto" id="crm-banner">
      <div
        className="rounded-2xl p-5 border text-center shadow-[var(--card-shadow)] relative overflow-hidden transition-colors duration-250"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <div
          className="absolute top-0 inset-x-0 h-px"
          style={{ background: 'linear-gradient(to right, transparent, var(--accent-primary), transparent)' }}
        ></div>
        <div
          className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.25em] uppercase font-medium mb-1.5"
          style={{ color: 'var(--accent-primary)' }}
        >
          <Zap className="w-3 h-3" style={{ color: 'var(--accent-primary)' }} />
          <span>Módulo Profesional para Agentes</span>
        </div>

        <h3 className="font-serif-luxury text-xl font-normal mb-1.5" style={{ color: 'var(--text-primary)' }}>
          ¿Desea publicar o gestionar una propiedad en nuestra red?
        </h3>

        <p className="text-xs font-light mb-4 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Acceso Agentes y Colaboradores: Ingrese al Módulo de Captación para registrar nuevos
          inmuebles, subir fichas técnicas con planos oficiales o compartir dosieres interactivos con
          clientes calificados.
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onOpenCrm}
            className="flex-1 font-semibold text-xs py-2.5 px-3 rounded-xl transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer shadow-md hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
            id="crm-callout-enter-btn"
          >
            <KeyRound className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="tracking-wide">Ingresar a CRM / Captación</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenCrm();
              if (onOpenNewCaptation) onOpenNewCaptation();
            }}
            className="text-xs py-2.5 px-3 rounded-xl border transition flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            id="crm-callout-publish-btn"
          >
            <PlusCircle className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Publicar Propiedad</span>
          </button>
        </div>
      </div>
    </section>
  );
};
