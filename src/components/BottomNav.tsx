import React from 'react';
import { Home, Building, Calculator, Tag, MessageSquare, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface BottomNavProps {
  currentView: 'public' | 'crm';
  activeSection: string;
  onNavigateSection: (sectionId: string) => void;
  onToggleCrm: () => void;
  onOpenSellerModal?: () => void;
  onOpenBuyerModal?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentView,
  activeSection,
  onNavigateSection,
  onToggleCrm,
  onOpenSellerModal,
  onOpenBuyerModal,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 backdrop-blur-xl border-t px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] shadow-[0_-8px_32px_rgba(0,0,0,0.4)] transition-colors duration-250"
      style={{
        backgroundColor: 'var(--bg-surface-raised)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
      }}
      id="bottom-floating-navigation"
    >
      <div className="max-w-md mx-auto grid grid-cols-5 items-center justify-between text-center">
        {/* Nav Item 1: Inicio / Home */}
        <button
          type="button"
          onClick={() => {
            if (currentView !== 'public') onToggleCrm();
            onNavigateSection('inicio');
          }}
          className="flex flex-col items-center gap-1 active:scale-95 transition cursor-pointer"
          style={{
            color: currentView === 'public' && activeSection === 'inicio' ? 'var(--accent-primary)' : 'var(--text-secondary)',
          }}
        >
          <Home
            className="w-5 h-5"
            style={{
              color: currentView === 'public' && activeSection === 'inicio' ? 'var(--accent-primary)' : 'inherit',
            }}
          />
          <span className="text-[9px] font-medium tracking-wider uppercase">
            {isEn ? 'Home' : 'Inicio'}
          </span>
        </button>

        {/* Nav Item 2: Catálogo / Catalog */}
        <button
          type="button"
          onClick={() => {
            if (currentView !== 'public') onToggleCrm();
            onNavigateSection('catalogo');
          }}
          className="flex flex-col items-center gap-1 active:scale-95 transition cursor-pointer"
          style={{
            color: currentView === 'public' && activeSection === 'catalogo' ? 'var(--accent-primary)' : 'var(--text-secondary)',
          }}
        >
          <Building
            className="w-5 h-5"
            style={{
              color: currentView === 'public' && activeSection === 'catalogo' ? 'var(--accent-primary)' : 'inherit',
            }}
          />
          <span className="text-[9px] font-medium tracking-wider uppercase">
            {isEn ? 'Catalog' : 'Catálogo'}
          </span>
        </button>

        {/* Nav Item 3: WhatsApp CTA (Center Prominent elevated) */}
        <div className="relative -top-3.5 flex flex-col items-center">
          <button
            type="button"
            onClick={() => {
              if (onOpenBuyerModal) {
                onOpenBuyerModal();
              } else {
                window.open('https://wa.me/50670255586', '_blank');
              }
            }}
            className="w-12 h-12 hover:opacity-95 rounded-full flex items-center justify-center shadow-lg border-2 active:scale-90 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderColor: 'var(--bg-surface-raised)',
            }}
            id="bottom-wa-central-btn"
          >
            <MessageSquare className="w-5 h-5 fill-current" />
          </button>
          <span className="text-[9px] font-medium tracking-wider uppercase mt-0.5" style={{ color: 'var(--accent-primary)' }}>
            {isEn ? 'Advisory' : 'Asesoría'}
          </span>
        </div>

        {/* Nav Item 4: Simulador / Calculator */}
        <button
          type="button"
          onClick={() => {
            if (currentView !== 'public') onToggleCrm();
            onNavigateSection('calculadora');
          }}
          className="flex flex-col items-center gap-1 active:scale-95 transition cursor-pointer"
          style={{
            color: currentView === 'public' && activeSection === 'calculadora' ? 'var(--accent-primary)' : 'var(--text-secondary)',
          }}
        >
          <Calculator
            className="w-5 h-5"
            style={{
              color: currentView === 'public' && activeSection === 'calculadora' ? 'var(--accent-primary)' : 'inherit',
            }}
          />
          <span className="text-[9px] font-medium tracking-wider uppercase">
            {isEn ? 'Calculator' : 'Simulador'}
          </span>
        </button>

        {/* Nav Item 5: Vender (o Volver si está en CRM) */}
        {currentView === 'crm' ? (
          <button
            type="button"
            onClick={onToggleCrm}
            className="flex flex-col items-center gap-1 active:scale-95 transition cursor-pointer"
            id="bottom-nav-back-portal-btn"
            style={{ color: 'var(--accent-primary)' }}
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-[9px] font-medium tracking-wider uppercase">
              {isEn ? 'Portal' : 'Portal'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (onOpenSellerModal) {
                onOpenSellerModal();
              } else {
                onNavigateSection('vender-propiedad');
              }
            }}
            className="flex flex-col items-center gap-1 active:scale-95 transition cursor-pointer"
            id="bottom-nav-vender-btn"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Tag className="w-5 h-5" />
            <span className="text-[9px] font-medium tracking-wider uppercase">
              {isEn ? 'Sell' : 'Vender'}
            </span>
          </button>
        )}
      </div>
    </nav>
  );
};

