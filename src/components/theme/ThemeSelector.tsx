import React, { useState, useEffect, useRef } from 'react';
import {
  Palette,
  Check,
  ChevronDown,
  Sparkles,
  ShieldCheck,
  Sun,
  Moon,
} from 'lucide-react';
import {
  ThemeId,
  THEME_CATALOG,
  getStoredTheme,
  applyTheme,
  ThemePreset,
} from '../../services/themeService';

interface ThemeSelectorProps {
  variant?: 'compact-pill' | 'grid-cards' | 'segmented-bar';
  showContrastBadge?: boolean;
  currentThemeId?: ThemeId;
  onThemeChanged?: (themeId: ThemeId) => void;
  className?: string;
}

export const ThemeSelector: React.FC<ThemeSelectorProps> = ({
  variant = 'compact-pill',
  showContrastBadge = true,
  currentThemeId,
  onThemeChanged,
  className = '',
}) => {
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(
    () => currentThemeId || getStoredTheme()
  );
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sincronizar si cambia la prop currentThemeId
  useEffect(() => {
    if (currentThemeId && currentThemeId !== currentTheme) {
      setCurrentTheme(currentThemeId);
    }
  }, [currentThemeId]);

  // Sincronizar estado cuando el tema cambie globalmente
  useEffect(() => {
    const handleThemeEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ themeId: ThemeId }>;
      if (customEvent.detail && customEvent.detail.themeId) {
        setCurrentTheme(customEvent.detail.themeId);
      }
    };

    window.addEventListener('terravia_theme_changed', handleThemeEvent);
    return () => window.removeEventListener('terravia_theme_changed', handleThemeEvent);
  }, []);

  // Manejador para cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleSelectTheme = (id: ThemeId) => {
    applyTheme(id);
    setCurrentTheme(id);
    setIsOpen(false);
    if (onThemeChanged) {
      onThemeChanged(id);
    }
  };

  const activeThemeMeta = THEME_CATALOG.find((t) => t.id === currentTheme) || THEME_CATALOG[0];

  // =========================================================================
  // VARIANTE 1: Compact Pill con Popover Dropdown (Ideal para Header/Navbar)
  // =========================================================================
  if (variant === 'compact-pill') {
    return (
      <div className={`relative inline-block ${className}`} ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label="Seleccionar tema visual"
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer border border-white/10 hover:border-white/20 bg-black/40 backdrop-blur-md text-white/90 shadow-sm"
          title={`Tema actual: ${activeThemeMeta.name}`}
        >
          <div className="flex items-center -space-x-1">
            <span
              className="w-2.5 h-2.5 rounded-full ring-1 ring-black/40 shadow-xs"
              style={{ backgroundColor: activeThemeMeta.previewColors.bg }}
              title="Fondo"
            />
            <span
              className="w-2.5 h-2.5 rounded-full ring-1 ring-black/40 shadow-xs"
              style={{ backgroundColor: activeThemeMeta.previewColors.surface }}
              title="Tarjeta"
            />
            <span
              className="w-2.5 h-2.5 rounded-full ring-1 ring-black/40 shadow-xs"
              style={{ backgroundColor: activeThemeMeta.previewColors.accent }}
              title="Acento"
            />
          </div>

          <span className="hidden sm:inline text-[11px] font-semibold tracking-tight">
            {activeThemeMeta.name.split(' ')[0]}
          </span>

          <ChevronDown className={`w-3 h-3 text-white/50 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {/* Dropdown flotante con los 5 temas cerrados */}
        {isOpen && (
          <div className="absolute right-0 mt-2 w-72 rounded-2xl p-2 bg-[#0F141C] border border-white/10 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-xl">
            <div className="px-3 py-2 border-b border-white/5 mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-bold text-white/60 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#D4AF37]" />
                Paletas de Contraste
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded font-mono bg-white/5 text-emerald-400 border border-emerald-500/20">
                WCAG AAA / AA+
              </span>
            </div>

            <div className="space-y-1">
              {THEME_CATALOG.map((theme) => {
                const isSelected = theme.id === currentTheme;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleSelectTheme(theme.id)}
                    className={`w-full text-left p-2.5 rounded-xl transition flex items-center justify-between gap-2.5 cursor-pointer ${
                      isSelected
                        ? 'bg-white/10 text-white font-semibold shadow-sm'
                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Previsualización de 3 puntos de color (Fondo, Tarjeta, Acento) */}
                      <div className="flex items-center -space-x-1.5 shrink-0 p-1 rounded-lg bg-black/40 border border-white/10">
                        <span
                          className="w-3.5 h-3.5 rounded-full ring-1 ring-black/60 shadow-xs"
                          style={{ backgroundColor: theme.previewColors.bg }}
                          title="Fondo"
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full ring-1 ring-black/60 shadow-xs"
                          style={{ backgroundColor: theme.previewColors.surface }}
                          title="Superficie"
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full ring-1 ring-black/60 shadow-xs"
                          style={{ backgroundColor: theme.previewColors.accent }}
                          title="Acento"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold leading-tight truncate">
                            {theme.name}
                          </p>
                          {theme.mode === 'dark' ? (
                            <Moon className="w-2.5 h-2.5 text-blue-400 shrink-0" />
                          ) : (
                            <Sun className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[10px] text-white/40 truncate">
                          {theme.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5">
                      <span className="text-[9px] font-mono px-1 rounded bg-black/30 text-white/50">
                        {theme.contrastRatios.wcagRating}
                      </span>
                      {isSelected && (
                        <div className="w-4 h-4 rounded-full bg-[#D4AF37] text-black flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VARIANTE 2: Grid Cards (Para panel de ajustes y BrandIdentityManager)
  // =========================================================================
  return (
    <div className={`space-y-4 ${className}`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {THEME_CATALOG.map((theme) => {
          const isSelected = theme.id === currentTheme;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => handleSelectTheme(theme.id)}
              className={`p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-3 relative overflow-hidden group ${
                isSelected
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 shadow-md ring-1 ring-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              {/* Badge activo */}
              {isSelected && (
                <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-[var(--accent-primary)] text-white flex items-center gap-1 shadow-sm">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                  <span>Activo</span>
                </div>
              )}

              {/* Encabezado del preset */}
              <div className="space-y-1 pr-14">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {theme.category}
                  </span>
                  {theme.mode === 'dark' ? (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      Dark
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-amber-500/10 text-amber-500 border border-amber-500/20">
                      Light
                    </span>
                  )}
                </div>
                <h4 className="text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                  {theme.name}
                </h4>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                  {theme.description}
                </p>
              </div>

              {/* Previsualización visual de 3 puntos de color obligatorios (Fondo, Tarjeta, Acento) */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
                  <span>Muestra de Paleta:</span>
                  <span className="font-mono text-emerald-500 font-semibold">
                    {theme.contrastRatios.wcagRating} (7:1+)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Color 1: Fondo */}
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-full ring-2 ring-black/20 shadow-xs"
                      style={{ backgroundColor: theme.previewColors.bg }}
                    />
                    <span className="text-[10px] text-[var(--text-secondary)] font-mono">Fondo</span>
                  </div>

                  {/* Color 2: Tarjeta / Superficie */}
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-full ring-2 ring-black/20 shadow-xs border border-black/10"
                      style={{ backgroundColor: theme.previewColors.surface }}
                    />
                    <span className="text-[10px] text-[var(--text-secondary)] font-mono">Tarjeta</span>
                  </div>

                  {/* Color 3: Acento */}
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-full ring-2 ring-black/40 shadow-xs"
                      style={{ backgroundColor: theme.previewColors.accent }}
                    />
                    <span className="text-[10px] text-white/60 font-mono">Acento</span>
                  </div>
                </div>
              </div>

              {/* Verificación de Contraste */}
              {showContrastBadge && (
                <div className="pt-1 flex items-center justify-between text-[11px] text-white/40 border-t border-white/5">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Contraste texto:
                  </span>
                  <span className="font-mono text-white/80 font-bold">
                    {theme.contrastRatios.textOnSurface.split(' ')[0]}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
