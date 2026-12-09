import React, { useState } from 'react';
import {
  Bed,
  Bath,
  Maximize2,
  Car,
  Heart,
  Share2,
  MapPin,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Eye,
  Code2,
} from 'lucide-react';
import { ThemeId, THEME_CATALOG } from '../../services/themeService';

interface ListingCardDemoProps {
  currentThemeId: ThemeId;
  onSelectTheme?: (id: ThemeId) => void;
  showCodeSnippet?: boolean;
}

export const ListingCardDemo: React.FC<ListingCardDemoProps> = ({
  currentThemeId,
  showCodeSnippet = false,
}) => {
  const [isFavorite, setIsFavorite] = useState(false);
  const [currency, setCurrency] = useState<'USD' | 'CRC'>('USD');
  const [viewSnippet, setViewSnippet] = useState(showCodeSnippet);

  const themeMeta = THEME_CATALOG.find((t) => t.id === currentThemeId) || THEME_CATALOG[0];

  const priceUsd = 485000;
  const priceCrc = priceUsd * 515;

  return (
    <div className="w-full max-w-md mx-auto space-y-3">
      {/* Contenedor de la Tarjeta Listing con tokens de diseño puros */}
      <article
        id="listing-card-token-demo"
        className="rounded-2xl overflow-hidden transition-all duration-300 border flex flex-col group"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--card-shadow, 0 10px 30px -5px rgba(0,0,0,0.1))',
          color: 'var(--text-primary)',
        }}
      >
        {/* Cabecera / Imagen del Inmueble con Badges */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/10">
          <img
            src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80"
            alt="Villa Escazú Luxury"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
          />

          {/* Gradiente superior sutil para proteger legibilidad de badges */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />

          {/* Badges de Estado Superior (Tokens de diseño) */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide shadow-sm flex items-center gap-1"
              style={{
                backgroundColor: 'var(--badge-tag-bg)',
                color: 'var(--badge-tag-text)',
              }}
            >
              <Sparkles className="w-3 h-3" />
              <span>En Venta Exclusiva</span>
            </span>

            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wider backdrop-blur-md bg-black/40 text-white/90 border border-white/20"
            >
              REF-8042
            </span>
          </div>

          {/* Botones de acción flotantes en imagen */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
            <button
              type="button"
              onClick={() => setIsFavorite(!isFavorite)}
              aria-label="Guardar en favoritos"
              className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer ${
                isFavorite
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'bg-black/40 text-white/80 border-white/20 hover:text-white hover:bg-black/60'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              aria-label="Compartir ficha"
              className="w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md bg-black/40 text-white/80 border border-white/20 hover:text-white hover:bg-black/60 transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Tag de Certificación CFIA en pie de imagen */}
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 z-10">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/30 backdrop-blur-md flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              Peritaje Técnico CFIA
            </span>
          </div>
        </div>

        {/* Cuerpo Principal del Listing */}
        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
          {/* Ubicación y Tipo */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span
                className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1"
                style={{ color: 'var(--accent-primary)' }}
              >
                <MapPin className="w-3.5 h-3.5" />
                Jaboncillos, Escazú, San José
              </span>
              <button
                type="button"
                onClick={() => setCurrency(currency === 'USD' ? 'CRC' : 'USD')}
                className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border transition cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
                title="Alternar moneda de visualización"
              >
                {currency} ⇄ {currency === 'USD' ? 'CRC' : 'USD'}
              </button>
            </div>

            <h3
              className="text-base sm:text-lg font-bold leading-snug line-clamp-1"
              style={{ color: 'var(--text-primary)' }}
            >
              Villa Altamira Residencial & Spa
            </h3>

            {/* Precio Destacado */}
            <div className="pt-1">
              <div
                className="text-2xl font-extrabold tracking-tight font-sans"
                style={{ color: 'var(--text-primary)' }}
              >
                {currency === 'USD'
                  ? `$${priceUsd.toLocaleString('en-US')}`
                  : `₡${priceCrc.toLocaleString('es-CR')}`}
              </div>
              <p
                className="text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {currency === 'USD'
                  ? `Equiv. aprox. ₡${priceCrc.toLocaleString('es-CR')} (T.C. 515)`
                  : `Equiv. aprox. $${priceUsd.toLocaleString('en-US')} USD`}
              </p>
            </div>
          </div>

          {/* Grid de Metadatos del Inmueble */}
          <div
            className="grid grid-cols-4 gap-2 py-3 border-y text-center"
            style={{
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="space-y-0.5">
              <div
                className="flex items-center justify-center gap-1 text-xs font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                <Bed className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                <span>4</span>
              </div>
              <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                Recámaras
              </span>
            </div>

            <div className="space-y-0.5">
              <div
                className="flex items-center justify-center gap-1 text-xs font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                <Bath className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                <span>3.5</span>
              </div>
              <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                Baños
              </span>
            </div>

            <div className="space-y-0.5">
              <div
                className="flex items-center justify-center gap-1 text-xs font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                <Maximize2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                <span>380</span>
              </div>
              <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                m² const.
              </span>
            </div>

            <div className="space-y-0.5">
              <div
                className="flex items-center justify-center gap-1 text-xs font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                <Car className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                <span>3</span>
              </div>
              <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                Cochera
              </span>
            </div>
          </div>

          {/* Botones de Acción (Consumo de --accent-primary y --accent-contrast) */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              className="flex-1 py-2.5 px-4 rounded-xl font-bold text-xs shadow-sm transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              <span>Contactar Asesor</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              className="py-2.5 px-3.5 rounded-xl font-semibold text-xs border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
                backgroundColor: 'transparent',
              }}
            >
              Ver Ficha
            </button>
          </div>
        </div>

        {/* Barra de Verificación de Accesibilidad y Ratio de Contraste */}
        <div
          className="px-5 py-2.5 text-[11px] border-t flex items-center justify-between"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface-raised)',
            color: 'var(--text-secondary)',
          }}
        >
          <div className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Ratio WCAG:</span>
            <strong style={{ color: 'var(--text-primary)' }}>
              {themeMeta.contrastRatios.textOnSurface.split(' ')[0]}
            </strong>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
              Pass {themeMeta.contrastRatios.wcagRating}
            </span>
            <button
              type="button"
              onClick={() => setViewSnippet(!viewSnippet)}
              className="flex items-center gap-1 text-[10px] font-bold underline hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Code2 className="w-3 h-3" />
              <span>{viewSnippet ? 'Ocultar Código' : 'Ver Tokens'}</span>
            </button>
          </div>
        </div>
      </article>

      {/* Snippet de código HTML/CSS interactivo para validación del desarrollador */}
      {viewSnippet && (
        <div className="bg-[#0D1117] text-gray-300 p-4 rounded-xl border border-white/10 text-xs font-mono space-y-2 animate-in fade-in">
          <div className="flex items-center justify-between pb-2 border-b border-white/10 text-[11px]">
            <span className="text-[#D4AF37] font-bold">ListingCard.html / css</span>
            <span className="text-gray-400">Tokens en vivo: [data-theme="{currentThemeId}"]</span>
          </div>
          <pre className="overflow-x-auto p-2 bg-black/40 rounded text-[11px] leading-relaxed text-emerald-400">
{`/* Tarjeta consumiendo tokens */
.listing-card {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
}

.listing-badge {
  background-color: var(--badge-tag-bg);
  color: var(--badge-tag-text);
}

.listing-btn-primary {
  background-color: var(--accent-primary);
  color: var(--accent-contrast); /* Contraste ≥ 4.5:1 */
}`}
          </pre>
        </div>
      )}
    </div>
  );
};
