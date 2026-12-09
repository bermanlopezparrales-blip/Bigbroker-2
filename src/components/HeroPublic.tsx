import React from 'react';
import { ArrowRight, MapPin, Search, Tag } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { getLocalizedBrand } from '../utils/brandLocalization';
import { useLocalizedProperty, isPropertyRentalOnly } from '../utils/propertyLocalization';
import { useExchangeRate, resolvePropertyDualPrices } from '../services/currency';
import { formatListingTitle } from './PropertyCard';
import { Property } from '../types';

interface HeroPublicProps {
  featuredProperty?: Property | null;
  onSelectProperty?: (property: Property) => void;
  onExploreCatalog?: () => void;
  onOpenSellerModal?: () => void;
  onOpenBuyerModal?: () => void;
}

export const HeroPublic: React.FC<HeroPublicProps> = ({
  featuredProperty,
  onSelectProperty,
  onExploreCatalog,
  onOpenSellerModal,
  onOpenBuyerModal,
}) => {
  const { language, t } = useLanguage();
  const isEn = language === 'en';
  const { settings } = useAgencySettings();
  const brand = getLocalizedBrand(settings, language);
  const exchangeData = useExchangeRate();
  const localizedFeatured = useLocalizedProperty(featuredProperty || null, language);

  const featuredPrices = featuredProperty ? resolvePropertyDualPrices(featuredProperty, exchangeData) : null;
  const featuredIsRental = featuredProperty ? isPropertyRentalOnly(featuredProperty) : false;

  // Normalize punctuation if a stored tagline lacks a space/period before "Conversemos"
  const cleanTagline = (brand.tagline || '')
    .replace(/([a-záéíóúñ])\s+(Conversemos|Let['’]s talk)/g, '$1. $2')
    .replace(/\n{2,}/g, ' ');

  return (
    <section
      id="inicio"
      className="px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 pt-7 sm:pt-10 pb-10 sm:pb-12 border-b relative overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: 'var(--bg-main)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Subtle architectural ambient light */}
      <div
        className="absolute -top-24 right-0 w-[28rem] h-[28rem] rounded-full blur-3xl pointer-events-none opacity-[0.07]"
        style={{ backgroundColor: 'var(--accent-primary)' }}
      />

      <div className="w-full relative z-10 hero-authored-entrance">
        <div className="lg:grid lg:grid-cols-12 lg:gap-10 xl:gap-14 lg:items-center">
          {/* Left Column: Editorial Headline, Copy, Primary Actions & Provenance Strip */}
          <div className="lg:col-span-7">
            <h1
              className="font-editorial-display text-[30px] sm:text-[40px] lg:text-[46px] xl:text-[50px] leading-[1.12] font-semibold mb-4 tracking-[-0.02em]"
              style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
            >
              {brand.mainSlogan}
            </h1>

            <p
              className="text-sm sm:text-base font-normal leading-relaxed max-w-[62ch] mb-6"
              style={{ color: 'var(--text-secondary)', textWrap: 'pretty' }}
            >
              {cleanTagline}
            </p>

            {/* Primary & Secondary Conversion CTAs (preserving analytics/switcher IDs) */}
            <div className="flex flex-wrap items-center gap-3 mb-7">
              <button
                type="button"
                id="switcher-quiero-comprar-btn"
                onClick={() => {
                  if (onExploreCatalog) {
                    onExploreCatalog();
                  } else if (onOpenBuyerModal) {
                    onOpenBuyerModal();
                  }
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md cursor-pointer transition-[transform,opacity] duration-150 ease-[var(--ease-out-quart)] active:scale-[0.97] hover:opacity-95"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Explore Properties' : 'Explorar Propiedades'}</span>
              </button>

              <button
                type="button"
                id="switcher-quiero-vender-btn"
                onClick={() => {
                  if (onOpenSellerModal) {
                    onOpenSellerModal();
                  } else {
                    const el = document.getElementById('vender-propiedad');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm border flex items-center gap-2 cursor-pointer transition-[transform,border-color,background-color] duration-150 ease-[var(--ease-out-quart)] active:scale-[0.97]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Tag className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <span>{t('mode.seller', isEn ? 'Sell or Appraise Property' : 'Vender o Valorar Propiedad')}</span>
              </button>
            </div>

            {/* Quiet Architectural Provenance Metrics Strip (Tabular Numerals) */}
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t tabular-nums"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <p className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--accent-primary)' }}>
                  {isEn ? '12+ Yrs' : '12+ Años'}
                </p>
                <p className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Architecture & Brokerage' : 'Arquitectura & Corretaje'}
                </p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  100%
                </p>
                <p className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Cadastral Due Diligence' : 'Revisión Catastral'}
                </p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  $48M+
                </p>
                <p className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Curated Portfolio' : 'Cartera Analizada'}
                </p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--accent-primary)' }}>
                  {isEn ? 'GAM & Coast' : 'GAM & Costa'}
                </p>
                <p className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {isEn ? 'Escazú • Santa Ana • Guanacaste' : 'Escazú • Santa Ana • Guanacaste'}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Real Featured Property Architectural Showcase */}
          <div className="lg:col-span-5 mt-8 lg:mt-0">
            {featuredProperty ? (
              <div
                onClick={() => onSelectProperty && onSelectProperty(featuredProperty)}
                className="property-card-interactive rounded-2xl overflow-hidden border shadow-[var(--card-shadow)] cursor-pointer group"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="relative aspect-[16/10] sm:aspect-[4/3] bg-neutral-900 overflow-hidden">
                  <img
                    src={featuredProperty.imageUrl}
                    alt={formatListingTitle(localizedFeatured.title)}
                    className="property-card-photo w-full h-full object-cover"
                    fetchPriority="high"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = '1';
                        img.src = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80';
                      }
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />
                  <div className="absolute top-3 left-3">
                    <span
                      className="inline-block text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-lg backdrop-blur-md border"
                      style={{
                        backgroundColor: 'rgba(11, 15, 23, 0.78)',
                        borderColor: 'rgba(212, 175, 55, 0.45)',
                        color: '#E5C158',
                      }}
                    >
                      {isEn ? 'Featured Residence' : 'Propiedad Destacada'}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-[11px] text-white/85 mb-0.5">
                        <MapPin className="w-3 h-3 shrink-0 text-[#E5C158]" />
                        <span className="truncate">{localizedFeatured.location || featuredProperty.location}</span>
                      </div>
                      <p className="text-sm sm:text-base font-bold leading-snug line-clamp-1">
                        {formatListingTitle(localizedFeatured.title)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="tabular-nums">
                    <span className="text-[10px] uppercase tracking-wider font-semibold block" style={{ color: 'var(--text-secondary)' }}>
                      {featuredIsRental ? (isEn ? 'Monthly Rent' : 'Renta Mensual') : isEn ? 'Asking Price' : 'Inversión'}
                    </span>
                    <span className="text-lg sm:text-xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                      {featuredIsRental && featuredPrices
                        ? `$${featuredPrices.rentUsd.toLocaleString()} USD/mes`
                        : featuredProperty.currencyPrimary === 'CRC' && featuredPrices
                          ? `₡${featuredPrices.saleCrc.toLocaleString()}`
                          : featuredPrices
                            ? `$${featuredPrices.saleUsd.toLocaleString()} USD`
                            : ''}
                    </span>
                  </div>
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl border shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                    style={{
                      backgroundColor: 'var(--bg-surface-raised)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <span>{isEn ? 'View Dossier' : 'Ver Ficha'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
};
