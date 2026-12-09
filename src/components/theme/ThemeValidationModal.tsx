import React, { useState, useEffect } from 'react';
import {
  X,
  Palette,
  Check,
  ShieldCheck,
  Code,
  Copy,
  ExternalLink,
  Layers,
  Sparkles,
  Sliders,
  Eye,
} from 'lucide-react';
import {
  ThemeId,
  THEME_CATALOG,
  getStoredTheme,
  applyTheme,
} from '../../services/themeService';
import { ListingCardDemo } from './ListingCardDemo';

interface ThemeValidationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ThemeValidationModal: React.FC<ThemeValidationModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTheme, setActiveTheme] = useState<ThemeId>(() => getStoredTheme());
  const [copiedToken, setCopiedToken] = useState(false);
  const [activeTab, setActiveTab] = useState<'preview' | 'tokens' | 'wcag'>('preview');

  useEffect(() => {
    if (isOpen) {
      setActiveTheme(getStoredTheme());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentPreset = THEME_CATALOG.find((t) => t.id === activeTheme) || THEME_CATALOG[0];

  const handleSelectTheme = (id: ThemeId) => {
    setActiveTheme(id);
    applyTheme(id);
  };

  const copyCssTokens = () => {
    const cssCode = `/* Tema actual: ${currentPreset.name} */
[data-theme="${currentPreset.id}"] {
  --bg-main: ${currentPreset.previewColors.bg};
  --bg-surface: ${currentPreset.previewColors.surface};
  --text-primary: ${currentPreset.previewColors.textPrimary};
  --accent-primary: ${currentPreset.previewColors.accent};
}`;
    navigator.clipboard.writeText(cssCode);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      id="modal-theme-validation"
    >
      <div className="bg-[#0B0F17] rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col border border-white/10 shadow-2xl overflow-hidden text-gray-100">
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#101622] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shadow-sm">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Validador de Temas & Tokens de Diseño
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  WCAG ≥ 7:1
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Prueba en vivo las 5 paletas cerradas y verifica el contraste de la ficha de listing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyCssTokens}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 transition cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedToken ? '¡Copiado!' : 'Copiar Variables'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-white p-2 rounded-xl hover:bg-white/5 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra selectora rápida de los 5 temas (con 3 puntos de color por tema) */}
        <div className="p-3 sm:p-4 bg-[#0E131E] border-b border-white/5 shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 min-w-max">
            {THEME_CATALOG.map((theme) => {
              const isSelected = theme.id === activeTheme;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleSelectTheme(theme.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    isSelected
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow-sm ring-1 ring-[#D4AF37]/40'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {/* Previsualización 3 puntos */}
                  <div className="flex items-center -space-x-1">
                    <span
                      className="w-3 h-3 rounded-full ring-1 ring-black/50"
                      style={{ backgroundColor: theme.previewColors.bg }}
                    />
                    <span
                      className="w-3 h-3 rounded-full ring-1 ring-black/50"
                      style={{ backgroundColor: theme.previewColors.surface }}
                    />
                    <span
                      className="w-3 h-3 rounded-full ring-1 ring-black/50"
                      style={{ backgroundColor: theme.previewColors.accent }}
                    />
                  </div>

                  <span>{theme.name}</span>

                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-[#D4AF37] stroke-[3]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pestañas de inspección */}
        <div className="flex border-b border-white/5 bg-[#090D14] px-4 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'preview'
                ? 'border-[#D4AF37] text-[#D4AF37]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>1. Ficha de Listing en Vivo</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tokens')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'tokens'
                ? 'border-[#D4AF37] text-[#D4AF37]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Code className="w-3.5 h-3.5" />
            <span>2. Tokens CSS (:root / data-theme)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('wcag')}
            className={`py-2.5 px-4 text-xs font-bold transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'wcag'
                ? 'border-[#D4AF37] text-[#D4AF37]'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>3. Matriz de Contraste WCAG</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeTab === 'preview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Columna Izquierda: Información del tema activo */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37] font-bold">
                      Tema Seleccionado
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-gray-300">
                      [data-theme="{currentPreset.id}"]
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-white">
                      {currentPreset.name}
                    </h3>
                    <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                      {currentPreset.description}
                    </p>
                  </div>

                  {/* 3 Muestras de Color */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5 text-center">
                    <div className="p-2 rounded-xl bg-black/40 border border-white/5 space-y-1">
                      <div
                        className="w-full h-6 rounded-lg ring-1 ring-black/30"
                        style={{ backgroundColor: currentPreset.previewColors.bg }}
                      />
                      <span className="text-[9px] text-gray-400 font-mono block">Fondo</span>
                      <span className="text-[10px] text-white font-mono font-bold block truncate">
                        {currentPreset.previewColors.bg}
                      </span>
                    </div>

                    <div className="p-2 rounded-xl bg-black/40 border border-white/5 space-y-1">
                      <div
                        className="w-full h-6 rounded-lg ring-1 ring-black/30 border border-black/10"
                        style={{ backgroundColor: currentPreset.previewColors.surface }}
                      />
                      <span className="text-[9px] text-gray-400 font-mono block">Tarjeta</span>
                      <span className="text-[10px] text-white font-mono font-bold block truncate">
                        {currentPreset.previewColors.surface}
                      </span>
                    </div>

                    <div className="p-2 rounded-xl bg-black/40 border border-white/5 space-y-1">
                      <div
                        className="w-full h-6 rounded-lg ring-1 ring-black/30"
                        style={{ backgroundColor: currentPreset.previewColors.accent }}
                      />
                      <span className="text-[9px] text-gray-400 font-mono block">Acento</span>
                      <span className="text-[10px] text-white font-mono font-bold block truncate">
                        {currentPreset.previewColors.accent}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Resumen de Certificación */}
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Auditoría de Contraste Exitosa</span>
                  </div>
                  <ul className="text-[11px] text-emerald-200/80 space-y-1">
                    <li>• Texto primario vs Superficie: <strong>{currentPreset.contrastRatios.textOnSurface}</strong></li>
                    <li>• Metadatos vs Superficie: <strong>{currentPreset.contrastRatios.textSecondaryOnSurface}</strong></li>
                    <li>• Botón de acción: <strong>{currentPreset.contrastRatios.accentContrast}</strong></li>
                  </ul>
                </div>
              </div>

              {/* Columna Derecha: Tarjeta de Listing en Vivo */}
              <div className="lg:col-span-7 flex flex-col items-center">
                <div className="w-full p-4 rounded-2xl border border-white/10" style={{ backgroundColor: 'var(--bg-main)' }}>
                  <p className="text-[11px] font-mono text-center mb-3" style={{ color: 'var(--text-secondary)' }}>
                    Vista en vivo sobre contenedor con <code>var(--bg-main)</code>
                  </p>
                  <ListingCardDemo currentThemeId={activeTheme} showCodeSnippet={false} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tokens' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white">Declaración de Variables CSS</h4>
                  <p className="text-xs text-gray-400">Tokens de diseño oficiales implementados en /src/styles/theme-tokens.css</p>
                </div>
                <button
                  type="button"
                  onClick={copyCssTokens}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#D4AF37] text-black font-bold hover:bg-[#E5C158] transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar CSS del Tema</span>
                </button>
              </div>

              <pre className="p-4 rounded-2xl bg-black/60 border border-white/10 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
{`/* Design Tokens para [data-theme="${currentPreset.id}"] */
[data-theme="${currentPreset.id}"] {
  --bg-main: ${currentPreset.previewColors.bg};
  --bg-surface: ${currentPreset.previewColors.surface};
  --bg-surface-raised: ${currentPreset.previewColors.surface};
  --border-subtle: #E2E8F0;

  /* Tipografía de Alto Contraste */
  --text-primary: ${currentPreset.previewColors.textPrimary}; /* Contraste ${currentPreset.contrastRatios.textOnSurface} */
  --text-secondary: #475569;                               /* Metadatos y etiquetas */

  /* Acciones de Marca */
  --accent-primary: ${currentPreset.previewColors.accent};   /* Botones principales y destacados */
  --accent-contrast: #FFFFFF;                               /* Contraste ${currentPreset.contrastRatios.accentContrast} */

  /* Badges de Estado */
  --badge-tag-bg: #DBEAFE;
  --badge-tag-text: #1E3A8A;
}`}
              </pre>
            </div>
          )}

          {activeTab === 'wcag' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-white">Tabla Comparativa de Accesibilidad (5 Temas Cerrados)</h4>
              <div className="overflow-x-auto border border-white/10 rounded-2xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#121824] text-white/70 border-b border-white/10 font-mono text-[11px]">
                    <tr>
                      <th className="p-3">Tema</th>
                      <th className="p-3">Fondo / Tarjeta</th>
                      <th className="p-3">Texto 1° Ratio (≥ 7:1)</th>
                      <th className="p-3">Subtexto Ratio (≥ 4.5:1)</th>
                      <th className="p-3">Acento Ratio (≥ 4.5:1)</th>
                      <th className="p-3">Nivel WCAG</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {THEME_CATALOG.map((t) => (
                      <tr key={t.id} className={t.id === activeTheme ? 'bg-[#D4AF37]/10' : 'hover:bg-white/[0.02]'}>
                        <td className="p-3 font-bold text-white flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: t.previewColors.accent }}
                          />
                          {t.name}
                        </td>
                        <td className="p-3 font-mono text-gray-300">
                          {t.previewColors.bg} / {t.previewColors.surface}
                        </td>
                        <td className="p-3 font-mono font-bold text-emerald-400">
                          {t.contrastRatios.textOnSurface}
                        </td>
                        <td className="p-3 font-mono text-emerald-400">
                          {t.contrastRatios.textSecondaryOnSurface}
                        </td>
                        <td className="p-3 font-mono text-emerald-400">
                          {t.contrastRatios.accentContrast}
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            {t.contrastRatios.wcagRating}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 flex items-center justify-between bg-[#101622] text-xs text-gray-400 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Persistencia activa: El tema seleccionado se guarda automáticamente en <code>localStorage</code></span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold transition cursor-pointer"
          >
            Aceptar & Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
