import React, { useState, useEffect } from 'react';
import { Download, Smartphone, X, Apple } from 'lucide-react';
import { useAgencySettings } from '../../context/AgencySettingsContext';

export const PwaInstallBanner: React.FC = () => {
  const { settings } = useAgencySettings();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('bf_pwa_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [hasScrolledEnough, setHasScrolledEnough] = useState<boolean>(false);
  const [showIosGuide, setShowIosGuide] = useState<boolean>(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleScroll = () => {
      if (window.scrollY > 520) {
        setHasScrolledEnough(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const isIos = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

  const dismissBanner = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem('bf_pwa_banner_dismissed', '1');
    } catch {}
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosGuide(true);
    } else {
      dismissBanner();
    }
  };

  // Defer PWA install prompt until user engages/scrolls so it never pushes the Hero below the fold
  if (isInstalled || isDismissed || !hasScrolledEnough || (!deferredPrompt && !isIos)) return null;

  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 z-40 max-w-sm animate-in fade-in slide-in-from-bottom-3 duration-200">
      <div
        id="pwa-install-app-banner"
        className="p-3.5 bg-[var(--bg-surface-raised)]/95 backdrop-blur-xl rounded-2xl border border-[var(--border-subtle)] shadow-2xl flex flex-col gap-2.5 relative"
      >
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Cerrar sugerencia de instalación"
          className="absolute top-2 right-2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 pr-7">
          <div className="w-9 h-9 rounded-xl bg-[var(--badge-tag-bg)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-[var(--text-primary)] truncate">
              {settings?.agencyName || 'Inmobiliaria'} — App Móvil
            </h4>
            <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
              Acceso directo sin descargas pesadas en iOS, Android o PC.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleInstallClick}
            className="min-h-[38px] flex-1 py-2 px-3.5 rounded-xl bg-[var(--accent-primary)] hover:opacity-95 text-[var(--accent-contrast)] font-bold text-xs transition-[transform,opacity] duration-150 flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Instalar App</span>
          </button>
          <button
            type="button"
            onClick={dismissBanner}
            className="min-h-[38px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs transition-colors cursor-pointer"
          >
            Ahora no
          </button>
        </div>

        {showIosGuide && (
          <div className="p-2.5 bg-black/75 rounded-xl border border-white/10 text-[11px] text-white/85 space-y-1">
            <p className="font-semibold text-[#D4AF37] flex items-center gap-1">
              <Apple className="w-3.5 h-3.5" /> En Safari (iPhone/iPad):
            </p>
            <p className="text-white/75">
              Toque <strong>Compartir</strong> y seleccione <strong>"Agregar a pantalla de inicio"</strong>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
