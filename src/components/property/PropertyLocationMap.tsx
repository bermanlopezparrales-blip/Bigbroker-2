import React, { useState } from 'react';
import {
  MapPin,
  Navigation,
  ExternalLink,
  Copy,
  Check,
  Compass,
  Layers,
  ZoomIn,
  ZoomOut,
  Sparkles,
} from 'lucide-react';
import { Property } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { getLocalizedProperty } from '../../utils/propertyLocalization';

interface PropertyLocationMapProps {
  property: Property;
  className?: string;
  showControls?: boolean;
}

export const PropertyLocationMap: React.FC<PropertyLocationMapProps> = ({
  property,
  className = '',
  showControls = true,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const localized = getLocalizedProperty(property, language);

  // Coordenadas numéricas seguras de Costa Rica
  const numLat = Number(property.lat || property.mapCoordinates?.lat || property.locationPin?.lat || 9.9326) || 9.9326;
  const numLng = Number(property.lng || property.mapCoordinates?.lng || property.locationPin?.lng || -84.1826) || -84.1826;
  const [zoom, setZoom] = useState<number>(15);
  const [copied, setCopied] = useState(false);

  const googleMapsUrl =
    property.locationPin?.googleMapsUrl ||
    `https://www.google.com/maps?q=${numLat},${numLng}`;

  const wazeUrl =
    property.locationPin?.wazeUrl ||
    `https://waze.com/ul?ll=${numLat},${numLng}&navigate=yes`;

  const embedUrl = `https://maps.google.com/maps?q=${numLat},${numLng}&hl=${isEn ? 'en' : 'es'}&z=${zoom}&output=embed`;

  const handleCopy = () => {
    navigator.clipboard.writeText(googleMapsUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const hasSpecificPin = Boolean(property.lat || property.mapCoordinates?.lat || property.locationPin?.lat);

  return (
    <div
      className={`rounded-2xl border overflow-hidden shadow-lg transition-colors duration-200 ${className}`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Header del Mapa */}
      <div
        className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--bg-surface-raised)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--badge-tag-bg)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-primary)',
            }}
          >
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                {isEn ? 'Geographic Location & Interactive Map' : 'Ubicación & Localización Geográfica'}
              </h4>
              {hasSpecificPin && (
                <span
                  className="text-[9px] border px-1.5 py-0.2 rounded-full font-mono font-bold"
                  style={{
                    backgroundColor: 'var(--badge-tag-bg)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {isEn ? 'Verified GPS Pin' : 'PIN GPS Verificado'}
                </span>
              )}
            </div>
            <p className="text-[11px] truncate max-w-md" style={{ color: 'var(--text-secondary)' }}>
              {localized.location || property.locationPin?.address || property.location || property.zone}
            </p>
          </div>
        </div>

        {/* Botones de Navegación Rápida */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-xs px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            title={isEn ? 'Open location in Google Maps' : 'Abrir ubicación en Google Maps'}
          >
            <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Google Maps</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>

          <a
            href={wazeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-xs px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            title={isEn ? 'Navigate to property with Waze' : 'Navegar a la propiedad con Waze'}
          >
            <Navigation className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Waze</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-xl border transition cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            title={isEn ? 'Copy coordinates and link' : 'Copiar coordenadas y enlace'}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Visor de Mapa Interactivo */}
      <div className="relative w-full h-72 sm:h-80 bg-neutral-950">
        <iframe
          title={isEn ? `Location of ${localized.title}` : `Ubicación de ${property.title}`}
          src={embedUrl}
          className="w-full h-full border-0 filter brightness-95 contrast-105"
          loading="lazy"
          allowFullScreen
        />

        {/* Indicador de Coordenadas Flotante */}
        <div className="absolute top-3 left-3 bg-[#0A0A0A]/90 backdrop-blur-md border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white shadow-xl flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></div>
          <span className="font-mono text-[11px] text-white/80">
            {numLat.toFixed(5)}, {numLng.toFixed(5)}
          </span>
          <span className="text-white/30 font-mono text-[10px]">•</span>
          <span className="text-[10px] text-white/50">{property.canton || property.zone || 'Costa Rica'}</span>
        </div>

        {/* Controles de Zoom Flotantes */}
        {showControls && (
          <div
            className="absolute bottom-3 right-3 flex items-center gap-1 backdrop-blur-md border p-1 rounded-xl shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(19, z + 1))}
              className="p-1.5 rounded-lg hover:opacity-75 transition cursor-pointer"
              title={isEn ? 'Zoom in' : 'Acercar mapa'}
            >
              <ZoomIn className="w-3.5 h-3.5" style={{ color: 'var(--text-primary)' }} />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(10, z - 1))}
              className="p-1.5 rounded-lg hover:opacity-75 transition cursor-pointer"
              title={isEn ? 'Zoom out' : 'Alejar mapa'}
            >
              <ZoomOut className="w-3.5 h-3.5" style={{ color: 'var(--text-primary)' }} />
            </button>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 text-[10px] font-semibold rounded-lg flex items-center gap-1 transition"
              style={{
                backgroundColor: 'var(--badge-tag-bg)',
                color: 'var(--accent-primary)',
              }}
            >
              <span>{isEn ? 'Expand' : 'Ampliar'}</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        )}
      </div>

      {/* Pie con detalles del entorno */}
      <div
        className="p-3 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
        style={{
          backgroundColor: 'var(--bg-surface-raised)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <div className="flex items-center gap-2">
          <Compass className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
          <span style={{ color: 'var(--text-primary)' }}>
            {property.provincia ? `${property.provincia} › ${property.canton || ''} › ${property.distrito || ''}` : (localized.location || property.location)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>Ref: {property.ref}</span>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-2"
            style={{ color: 'var(--accent-primary)' }}
          >
            {isEn ? 'View on Google Maps Satellite ↗' : 'Ver en Google Maps Satelital ↗'}
          </a>
        </div>
      </div>
    </div>
  );
};
