import React, { useEffect, useRef, useState } from 'react';
import { MapPin, MessageCircle, Camera, Video, Car, Eye, Heart, Building2 } from 'lucide-react';
import { isFavorite, toggleFavorite, subscribeFavorites } from '../services/favoritesService';
import { Property } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { resolvePropertyAdvisor, getPropertyAdvisorWhatsappUrl } from '../utils/propertyAdvisor';
import { useLocalizedProperty, isPublicSpecialBadge, isPropertyRentalOnly } from '../utils/propertyLocalization';
import {
  calculateCostaRicaCashFormalization,
  resolvePropertyCommercialModality,
  doesPropertyAcceptFinancing,
  getCommercialModalityMeta,
} from '../utils/costaRicaClosingCosts';
import { analyzePropertyTypology } from '../utils/propertyTypology';
import { autoTranslateToEnglishSync } from '../services/brandAutoTranslationService';
import { useExchangeRate, resolvePropertyDualPrices } from '../services/currency';
import {
  trackPropertyImpression,
  trackPropertyDetailOpen,
  trackPropertyWhatsAppClick,
} from '../services/analytics';

interface PropertyCardProps {
  property: Property;
  onSelectProperty: (property: Property) => void;
}

const PRESERVED_ACRONYMS = new Set([
  'USD', 'CRC', 'GAM', 'BAC', 'BCR', 'BNCR', 'BBR', 'GUS', 'ROB', 'GEI',
  'M2', '2D', '3D', '4D', '2H', '3H', '4H', 'HOA', 'VIP', 'CR', 'II', 'III',
]);

export function formatListingTitle(raw: string): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  const letters = trimmed.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
  if (letters.length < 8) return trimmed;
  const upperCount = letters.replace(/[^A-ZÁÉÍÓÚÜÑ]/g, '').length;
  if (upperCount / letters.length < 0.65) return trimmed;

  const lowerMinor = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'y', 'o', 'con', 'para', 'por', 'a', 'al', 'in', 'at', 'with', 'and', 'for']);
  return trimmed
    .toLowerCase()
    .split(' ')
    .map((word, idx) => {
      const clean = word.replace(/[^a-záéíóúüñ0-9]/gi, '').toUpperCase();
      if (PRESERVED_ACRONYMS.has(clean)) {
        return word.toUpperCase();
      }
      if (idx > 0 && lowerMinor.has(word)) {
        return word;
      }
      return word.replace(/(^|[|/\-("¡¿])([a-záéíóúüñ])/g, (_, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`);
    })
    .join(' ');
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  onSelectProperty,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const localized = useLocalizedProperty(property, language);
  const exchangeData = useExchangeRate();
  const { rate: tc, rateLabel, saleUsd, saleCrc, rentUsd, rentCrc } = resolvePropertyDualPrices(property, exchangeData);
  const isRental = isPropertyRentalOnly(property);
  const commercialModality = resolvePropertyCommercialModality(property);
  const acceptsFinancing = doesPropertyAcceptFinancing(property);
  const modalityMeta = getCommercialModalityMeta(commercialModality, isEn, acceptsFinancing);
  const cashFormalization = calculateCostaRicaCashFormalization(saleUsd, tc, 'COMPRADOR_100');
  const typology = analyzePropertyTypology(property, tc);

  const [isFav, setIsFav] = useState<boolean>(() => isFavorite(property.id || property.ref));
  const cardRef = useRef<HTMLElement | null>(null);
  const impressionTrackedRef = useRef<boolean>(false);

  useEffect(() => {
    return subscribeFavorites(() => {
      setIsFav(isFavorite(property.id || property.ref));
    });
  }, [property.id, property.ref]);

  // Viewport-gated impression telemetry (avoids firing 80 simultaneous impressions on initial load)
  useEffect(() => {
    impressionTrackedRef.current = false;
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      trackPropertyImpression(property);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !impressionTrackedRef.current) {
          impressionTrackedRef.current = true;
          trackPropertyImpression(property);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [property.id]);

  const handleCardClick = () => {
    trackPropertyDetailOpen(property);
    onSelectProperty(property);
  };

  const getPriceLabel = (op: Property['operation']) => {
    switch (op) {
      case 'VENTA':
        return isEn ? 'Sale Price' : 'Precio de Venta';
      case 'ALQUILER':
        return isEn ? 'Monthly Rent' : 'Renta Mensual';
      case 'VENTA / ALQUILER':
        return isEn ? 'Sale / Rent' : 'Venta / Renta';
      case 'LOTE / INVERSIÓN':
        return isEn ? 'Lot Investment' : 'Inversión Lote';
      case 'EXCLUSIVA':
        return isEn ? 'Exclusive Listing' : 'Propiedad Exclusiva';
      default:
        return isEn ? 'Price' : 'Precio';
    }
  };

  const { settings } = useAgencySettings();
  const assignedAdvisor = resolvePropertyAdvisor(property, settings);
  const advisorWhatsappUrl = getPropertyAdvisorWhatsappUrl(property, assignedAdvisor, language, 'consulta');

  const totalPhotos = Array.from(new Set([property.imageUrl, ...(property.galleryImages || [])].filter(Boolean))).length;
  const displayTitle = formatListingTitle(localized.title);

  const isZeroMetric = (val?: string | number | null) =>
    !val || /^0([.,]0+)?(\s*m[²2]?)?$/i.test(String(val).trim());

  const builtM2 = Number(property.constructionM2) > 0 ? Number(property.constructionM2) : 0;
  const lotM2 = Number(property.lotM2) > 0 ? Number(property.lotM2) : 0;
  const fallbackAreaLabel = !isZeroMetric(property.specsValue3)
    ? String(property.specsValue3)
    : isEn
      ? 'Consult'
      : 'Consultar';
  const safeZoningLabel = !isZeroMetric(localized.specsValue3)
    ? localized.specsValue3
    : !isZeroMetric(property.specsValue3)
      ? property.specsValue3
      : isEn
        ? 'Residential'
        : 'Residencial';
  const primaryAreaValue = builtM2 > 0 ? `${builtM2.toLocaleString()} m²` : lotM2 > 0 ? `${lotM2.toLocaleString()} m²` : fallbackAreaLabel;
  const primaryAreaCaption = builtM2 > 0 ? (isEn ? 'Built' : 'Const.') : lotM2 > 0 ? (isEn ? 'Lot' : 'Terreno') : isEn ? 'Area' : 'Área';

  return (
    <article
      ref={cardRef}
      className="property-card-interactive rounded-2xl overflow-hidden border flex flex-col h-full group shadow-[var(--card-shadow)] cursor-pointer"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
      id={`property-card-${property.ref}`}
      onClick={handleCardClick}
    >
      {/* Clean Architectural Photography Frame (4:3 ratio, unobscured subject) */}
      <div
        className="relative aspect-[4/3] bg-neutral-900 overflow-hidden cursor-pointer on-image-overlay property-media-overlay shrink-0"
        data-media-overlay="true"
      >
        <img
          alt={displayTitle}
          className="property-card-photo w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          src={property.imageUrl}
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = '1';
              img.src = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80';
            }
          }}
        />
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/55 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />

        {/* Single Clean Status Badge (Top-Left) */}
        <div className="absolute top-3 left-3 z-10 max-w-[65%]">
          <span
            className={`${modalityMeta.badgeClasses} inline-block text-[10px] font-bold px-2.5 py-1 rounded-lg tracking-wider uppercase shadow-md backdrop-blur-md truncate max-w-full`}
            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.85)' }}
          >
            {modalityMeta.shortLabel}
          </span>
        </div>

        {/* Media Count + Accessible Favorite Button (Top-Right) */}
        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
          {property.videoUrl && (
            <span
              className="bg-rose-600/90 border border-white/25 text-white text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1 backdrop-blur-md shadow-md"
              title="Video Tour"
            >
              <Video className="w-3 h-3 text-white" />
              <span>Video</span>
            </span>
          )}
          {totalPhotos > 1 && (
            <span className="bg-black/70 border border-white/25 text-white text-[10px] font-mono tabular-nums px-2 py-1 rounded-full flex items-center gap-1 backdrop-blur-md shadow-md">
              <Camera className="w-3 h-3 text-white/90" />
              <span className="font-semibold">{totalPhotos}</span>
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const next = toggleFavorite(property.id || property.ref);
              setIsFav(next);
            }}
            className={`w-9 h-9 rounded-full border backdrop-blur-md shadow-md flex items-center justify-center transition-[transform,background-color,color] duration-150 ease-[var(--ease-out-quart)] active:scale-90 cursor-pointer ${
              isFav
                ? 'bg-rose-600 text-white border-rose-400'
                : 'bg-black/60 text-white/90 hover:text-white hover:bg-black/80 border-white/30'
            }`}
            title={isFav ? (isEn ? 'Remove from favorites' : 'Quitar de favoritos') : isEn ? 'Save to favorites' : 'Guardar en favoritos'}
            aria-label={isFav ? (isEn ? 'Remove from favorites' : 'Quitar de favoritos') : isEn ? 'Save to favorites' : 'Guardar en favoritos'}
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-current text-white' : ''}`} />
          </button>
        </div>

        {/* Subtle Bottom-Left Special Highlight Pill (only when present) */}
        {localized.specialBadge && isPublicSpecialBadge(localized.specialBadge) && (
          <div className="absolute bottom-2.5 left-3 z-10">
            <span
              className={`text-[10px] px-2.5 py-0.5 rounded-md font-bold backdrop-blur-md shadow-md border ${
                (property.specialBadge || '').includes('Profesional')
                  ? 'bg-black/75 text-[#00FF88] border-[#00FF88]/50'
                  : 'bg-black/75 text-white border-white/25'
              }`}
            >
              {localized.specialBadge}
            </span>
          </div>
        )}
      </div>

      {/* Property Details Body */}
      <div className="p-4 flex flex-col flex-1">
        {/* Typology & Reference Meta Row */}
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span
            className="text-[10px] font-bold uppercase tracking-[0.12em] truncate"
            style={{ color: 'var(--accent-primary)' }}
          >
            {isEn ? typology.styleLabelEn : typology.styleLabel}
          </span>
          <span
            className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded border shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            REF {property.ref}
          </span>
        </div>

        {/* Price Block — High Hierarchy with Tabular Numerals */}
        <div className="mb-2.5 pb-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="text-xl sm:text-[22px] font-bold tracking-tight tabular-nums leading-none" style={{ color: 'var(--text-primary)' }}>
              {isRental ? (
                <>
                  ${rentUsd.toLocaleString()}{' '}
                  <span className="text-xs font-semibold text-emerald-400">
                    USD{isEn ? '/mo' : '/mes'}
                  </span>
                </>
              ) : property.currencyPrimary === 'CRC' ? (
                <>
                  ₡{saleCrc.toLocaleString()}{' '}
                  <span className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>CRC</span>
                </>
              ) : (
                <>
                  ${saleUsd.toLocaleString()}{' '}
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>USD</span>
                </>
              )}
            </span>

            <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {isRental
                ? `≈ ₡${rentCrc.toLocaleString()}`
                : property.operation === 'VENTA / ALQUILER' && property.rentPriceUsd
                  ? `${isEn ? 'Rent' : 'Alq'}: $${property.rentPriceUsd.toLocaleString()}${isEn ? '/mo' : '/mes'}`
                  : property.currencyPrimary === 'CRC'
                    ? `≈ $${saleUsd.toLocaleString()} USD`
                    : `≈ ₡${saleCrc.toLocaleString()}`}
            </span>
          </div>

          {/* Compact Financial Context Row */}
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] tabular-nums">
            {!isRental && acceptsFinancing ? (
              <span className="flex items-center gap-1 font-medium truncate" style={{ color: 'var(--text-secondary)' }}>
                <Building2 className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <span>
                  {isEn ? 'Est. payment:' : 'Cuota est.:'}{' '}
                  <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {property.currencyPrimary === 'CRC'
                      ? `~₡${Math.round(saleCrc * 0.8 * 0.0077).toLocaleString()}`
                      : `~$${Math.round(saleUsd * 0.8 * 0.007).toLocaleString()}`}
                  </strong>
                  {isEn ? '/mo' : '/mes'}
                </span>
              </span>
            ) : !isRental && !acceptsFinancing && cashFormalization.totalCashOutlayUsd > 0 ? (
              <span className="font-medium truncate text-emerald-400">
                {isEn ? 'Total w/ closing:' : 'Total c/ gastos:'}{' '}
                <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {property.currencyPrimary === 'CRC'
                    ? `₡${cashFormalization.totalCashOutlayCrc.toLocaleString()}`
                    : `$${cashFormalization.totalCashOutlayUsd.toLocaleString()}`}
                </strong>
              </span>
            ) : (
              <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {getPriceLabel(property.operation)}
              </span>
            )}

            <span className="text-[10px] font-mono shrink-0 opacity-80" style={{ color: 'var(--text-secondary)' }}>
              TC ₡{tc.toFixed(0)} ({rateLabel.replace(/[()]/g, '').trim().split(/\s+/).pop()})
            </span>
          </div>
        </div>

        {/* Location */}
        <div className="flex items-center gap-1.5 text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
          <MapPin className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'var(--accent-primary)' }} />
          <span className="truncate font-medium">{localized.location || property.location}</span>
        </div>

        {/* Normalized Title (2-line consistent height across grid) */}
        <h3
          className="text-[15px] sm:text-base font-bold leading-snug line-clamp-2 min-h-[2.6rem] mb-1.5 transition-opacity duration-150 group-hover:opacity-90"
          style={{ color: 'var(--text-primary)', textWrap: 'pretty' }}
        >
          {displayTitle}
        </h3>

        <p
          className="text-xs line-clamp-2 mb-3 font-normal leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          {localized.description}
        </p>

        {/* Specifications Strip — Tabular Numerals, Zero-Safe */}
        {typology.isPureLot ? (
          <div
            className="grid grid-cols-3 gap-1.5 py-2.5 border-y text-center text-xs mb-3 mt-auto tabular-nums"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {lotM2 > 0 ? `${lotM2.toLocaleString()} m²` : fallbackAreaLabel}
              </span>
              <span className="text-[9px] uppercase tracking-[0.12em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Lot Area' : 'Terreno'}
              </span>
            </div>
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-sm font-bold text-emerald-400">
                {isEn ? 'Yes' : 'Sí'}
              </span>
              <span className="text-[9px] uppercase tracking-[0.12em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Surveyed' : 'Plano Visado'}
              </span>
            </div>
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-sm font-bold truncate px-1" style={{ color: 'var(--text-primary)' }}>
                {safeZoningLabel}
              </span>
              <span className="text-[9px] uppercase tracking-[0.12em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Zoning' : 'Uso Suelo'}
              </span>
            </div>
          </div>
        ) : typology.hasStructureOnLot ? (
          <div
            className="grid grid-cols-4 gap-1.5 py-2.5 border-y text-center text-xs mb-3 mt-auto tabular-nums"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {lotM2 > 0 ? `${lotM2.toLocaleString()}m²` : fallbackAreaLabel}
              </span>
              <span className="text-[9px] uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Lot' : 'Terreno'}
              </span>
            </div>
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {builtM2 > 0 ? `${builtM2.toLocaleString()}m²` : '—'}
              </span>
              <span className="text-[9px] uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Built' : 'Const.'}
              </span>
            </div>
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="text-xs sm:text-sm font-bold flex items-center justify-center gap-1" style={{ color: 'var(--text-primary)' }}>
                <Car className="w-3 h-3 text-amber-400" />
                {typology.parkingCount > 0 ? typology.parkingCount : property.parking || '—'}
              </span>
              <span className="text-[9px] uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Parking' : 'Autos'}
              </span>
            </div>
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {property.bedrooms || '1+'}
              </span>
              <span className="text-[9px] uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Rooms' : 'Habs'}
              </span>
            </div>
          </div>
        ) : (
          <div
            className="grid grid-cols-4 gap-1.5 py-2.5 border-y text-center text-xs mb-3 mt-auto tabular-nums"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {property.bedrooms ?? '—'}
              </span>
              <span className="text-[9px] uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Beds' : 'Habs'}
              </span>
            </div>
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {property.bathrooms ?? '—'}
              </span>
              <span className="text-[9px] uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Baths' : 'Baños'}
              </span>
            </div>
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="text-xs sm:text-sm font-bold flex items-center justify-center gap-1" style={{ color: 'var(--text-primary)' }}>
                <Car className="w-3 h-3 text-amber-400" />
                {typology.parkingCount > 0 ? typology.parkingCount : property.parking || '—'}
              </span>
              <span className="text-[9px] uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                {isEn ? 'Parking' : 'Autos'}
              </span>
            </div>
            <div
              className="p-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface-raised)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-xs sm:text-sm font-bold truncate px-0.5" style={{ color: 'var(--text-primary)' }}>
                {primaryAreaValue}
              </span>
              <span className="text-[9px] uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
                {primaryAreaCaption}
              </span>
            </div>
          </div>
        )}

        {/* Advisor Attribution + Action CTAs */}
        <div>
          <div
            className="flex items-center justify-between gap-2 mb-2.5 px-2.5 py-1.5 border rounded-xl"
            style={{
              backgroundColor: 'var(--bg-surface-raised)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-7 h-7 rounded-full overflow-hidden border shrink-0 flex items-center justify-center"
                style={{
                  borderColor: 'var(--accent-primary)',
                  backgroundColor: 'var(--bg-main)',
                }}
              >
                {assignedAdvisor.photoUrl ? (
                  <img
                    src={assignedAdvisor.photoUrl}
                    alt={assignedAdvisor.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="text-[10px] font-bold" style={{ color: 'var(--accent-primary)' }}>
                    {assignedAdvisor.name.substring(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate leading-tight" style={{ color: 'var(--text-primary)' }}>
                  {assignedAdvisor.name}
                </div>
                <div className="text-[9px] truncate leading-tight font-medium" style={{ color: 'var(--accent-primary)' }}>
                  {isEn ? assignedAdvisor.roleEn || autoTranslateToEnglishSync(assignedAdvisor.role) : assignedAdvisor.role}
                </div>
              </div>
            </div>
            <span className="text-[9px] uppercase tracking-wider font-mono shrink-0" style={{ color: 'var(--text-secondary)' }}>
              {isEn ? 'Advisor' : 'Asesor'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCardClick();
              }}
              className="min-h-[40px] flex items-center justify-center gap-1.5 text-xs font-bold py-2 px-2.5 rounded-xl transition-[transform,opacity,border-color] duration-150 ease-[var(--ease-out-quart)] active:scale-[0.97] cursor-pointer border hover:opacity-95"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              id={`btn-view-ficha-${property.ref}`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              <span className="truncate">{isEn ? 'View Details' : 'Ver Ficha'}</span>
            </button>

            <a
              className="min-h-[40px] flex items-center justify-center gap-1.5 text-xs font-bold py-2 px-2.5 rounded-xl transition-[transform,opacity] duration-150 ease-[var(--ease-out-quart)] active:scale-[0.97] shadow-sm cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
              href={advisorWhatsappUrl}
              rel="noopener noreferrer"
              target="_blank"
              onClick={(e) => {
                e.stopPropagation();
                trackPropertyWhatsAppClick(property, assignedAdvisor.name);
              }}
              id={`btn-wa-advisor-${property.ref}`}
            >
              <MessageCircle className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="truncate">{isEn ? 'Inquire' : 'Consultar'}</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
};
