import React, { useState, useEffect } from 'react';
import { Menu, X, MessageCircle, Globe, Building2, Instagram, Facebook, Linkedin, Youtube, Twitter } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { capturePublicWhatsAppClick } from '../services/whatsAppCaptureService';
import { getLocalizedBrand } from '../utils/brandLocalization';

interface HeaderPublicProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenSellerModal?: () => void;
  onOpenBuyerModal?: () => void;
  onOpenCrm?: () => void;
  hasPublishedBlogPosts?: boolean;
}

export const HeaderPublic: React.FC<HeaderPublicProps> = ({
  onNavigateSection,
  onOpenSellerModal,
  onOpenBuyerModal,
  hasPublishedBlogPosts = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const { language, setLanguage, t } = useLanguage();
  const { settings } = useAgencySettings();
  const brand = getLocalizedBrand(settings, language);

  useEffect(() => {
    setLogoFailed(false);
  }, [settings?.logoUrl]);

  const handleNavClick = (sectionId: string) => {
    setMenuOpen(false);
    onNavigateSection(sectionId);
  };

  const cleanWhatsapp = (settings.generalWhatsapp || '50670255586').replace(/\D/g, '');

  // Redes Sociales Oficiales — solo mostrar plataformas con URL real configurada
  const agencySocials = settings?.socialLinks;
  const publicSocials: Array<{ key: string; name: string; url: string; icon: React.ReactNode; colorClass: string }> = [];

  const normalizeUrl = (url: string, platform: string) => {
    if (!url) return '';
    const clean = url.trim();
    if (clean.startsWith('@')) {
      const handle = clean.replace('@', '');
      return handle ? `https://${platform}.com/${handle}` : '';
    }
    const full = !/^https?:\/\//i.test(clean)
      ? !clean.includes('.') && !clean.includes('/')
        ? `https://${platform}.com/${clean}`
        : `https://${clean}`
      : clean;
    try {
      const parsed = new URL(full);
      const pathClean = parsed.pathname.replace(/\/+$/, '');
      if (!pathClean) return '';
    } catch {
      return '';
    }
    return full;
  };

  const igUrl = agencySocials?.instagramVisible !== false ? normalizeUrl(agencySocials?.instagram || '', 'instagram') : '';
  if (igUrl) {
    publicSocials.push({
      key: 'instagram',
      name: 'Instagram',
      url: igUrl,
      icon: <Instagram className="w-3.5 h-3.5" />,
      colorClass: 'hover:text-pink-400',
    });
  }

  const fbUrl = agencySocials?.facebookVisible !== false ? normalizeUrl(agencySocials?.facebook || '', 'facebook') : '';
  if (fbUrl) {
    publicSocials.push({
      key: 'facebook',
      name: 'Facebook',
      url: fbUrl,
      icon: <Facebook className="w-3.5 h-3.5" />,
      colorClass: 'hover:text-blue-400',
    });
  }

  const ttUrl = agencySocials?.tiktokVisible !== false ? normalizeUrl(agencySocials?.tiktok || '', 'tiktok') : '';
  if (ttUrl) {
    publicSocials.push({
      key: 'tiktok',
      name: 'TikTok',
      url: ttUrl,
      icon: (
        <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.25 1.17 2.29 2.38 2.63.79.23 1.66.17 2.4-.18.87-.41 1.48-1.22 1.66-2.14.07-.46.08-.93.07-1.4V.02h.01z" />
        </svg>
      ),
      colorClass: 'hover:text-teal-300',
    });
  }

  const liUrl = agencySocials?.linkedinVisible !== false ? normalizeUrl(agencySocials?.linkedin || '', 'linkedin') : '';
  if (liUrl) {
    publicSocials.push({
      key: 'linkedin',
      name: 'LinkedIn',
      url: liUrl,
      icon: <Linkedin className="w-3.5 h-3.5" />,
      colorClass: 'hover:text-sky-400',
    });
  }

  const ytUrl = agencySocials?.youtubeVisible !== false ? normalizeUrl(agencySocials?.youtube || '', 'youtube') : '';
  if (ytUrl) {
    publicSocials.push({
      key: 'youtube',
      name: 'YouTube',
      url: ytUrl,
      icon: <Youtube className="w-3.5 h-3.5" />,
      colorClass: 'hover:text-red-400',
    });
  }

  const twUrl = agencySocials?.twitterVisible !== false ? normalizeUrl(agencySocials?.twitter || '', 'x') : '';
  if (twUrl) {
    publicSocials.push({
      key: 'twitter',
      name: 'X (Twitter)',
      url: twUrl,
      icon: <Twitter className="w-3.5 h-3.5" />,
      colorClass: 'hover:text-white',
    });
  }

  // Evitar duplicar "Berman Bienes Raíces | Bienes Raíces" cuando el subtítulo ya está contenido en el nombre
  const rawCoverageAreas = (settings as any)?.coverageAreas as string[] | undefined;
  const subtitleDuplicatesName =
    brand.subtitle &&
    brand.agencyName &&
    brand.agencyName.toLowerCase().includes(brand.subtitle.trim().toLowerCase());
  const ribbonSecondaryText = subtitleDuplicatesName
    ? Array.isArray(rawCoverageAreas) && rawCoverageAreas.length > 0
      ? rawCoverageAreas.slice(0, 4).join(' • ')
      : language === 'en'
        ? 'Costa Rica Luxury Real Estate & Architecture'
        : 'Arquitectura, Peritajes & Bienes Raíces en Costa Rica'
    : brand.subtitle;

  return (
    <>
      {/* Cinta superior institucional sobria — oculta en móvil estrecho para dar protagonismo al contenido y evitar overflow */}
      <div
        className="hidden sm:block w-full text-[11px] font-medium tracking-wide py-1.5 px-4 shadow-inner border-b z-50 relative transition-colors duration-200"
        style={{
          backgroundColor: 'var(--ribbon-bg, #28421E)',
          borderColor: 'var(--ribbon-border, #1F3316)',
          color: 'var(--ribbon-text, #FFFFFF)',
        }}
      >
        <div className="w-full px-2 lg:px-4 xl:px-8 2xl:px-12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex items-center gap-1.5 font-bold shrink-0 truncate" style={{ color: 'var(--ribbon-accent, #CF8B39)' }}>
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--ribbon-accent, #CF8B39)' }} />
              {brand.agencyName}
            </span>
            {ribbonSecondaryText && (
              <>
                <span className="opacity-40 shrink-0">•</span>
                <span className="opacity-85 font-normal truncate">{ribbonSecondaryText}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {publicSocials.length > 0 && (
              <div className="flex items-center gap-1.5 pr-3 border-r border-white/15">
                {publicSocials.map((social) => (
                  <a
                    key={social.key}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`transition-colors duration-150 p-1.5 rounded-md ${social.colorClass}`}
                    title={`${social.name} Oficial - ${brand.agencyName}`}
                    aria-label={`${social.name} Oficial - ${brand.agencyName}`}
                    style={{ color: 'var(--ribbon-text, #FFFFFF)' }}
                  >
                    {social.icon}
                  </a>
                ))}
              </div>
            )}

            {settings.generalWhatsapp && (
              <a
                href={`https://wa.me/${cleanWhatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:opacity-90 transition-opacity flex items-center gap-1.5 text-[11px] py-0.5 tabular-nums"
                style={{ color: 'var(--ribbon-text, #FFFFFF)' }}
              >
                <MessageCircle className="w-3.5 h-3.5" style={{ color: 'var(--ribbon-accent, #CF8B39)' }} />
                <span className="font-mono">+{cleanWhatsapp}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Main Sticky Header with Dynamic Theme Tokens & Accessible Touch Targets */}
      <header className="sticky top-0 z-40 bg-[var(--bg-surface-raised)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] shadow-xs transition-colors duration-200 safe-top-header">
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 py-2.5 sm:py-3 flex items-center justify-between gap-2">
          {/* Brand Logo Container */}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('inicio');
            }}
            className="flex items-center gap-2.5 group min-w-0"
            id="public-brand-logo-btn"
          >
            <div className="h-9 min-w-[36px] max-w-[110px] bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg p-1 shadow-xs flex items-center justify-center flex-shrink-0 group-hover:border-[var(--accent-primary)]/40 transition-colors duration-150 overflow-hidden">
              {!logoFailed && settings.logoUrl ? (
                <img
                  alt={settings.agencyName || 'Inmobiliaria Logo'}
                  className="h-full w-auto max-w-full object-contain"
                  src={settings.logoUrl}
                  onError={() => setLogoFailed(true)}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-7 h-7 flex items-center justify-center text-[var(--accent-primary)] font-bold text-sm">
                  {settings.shortName ? settings.shortName.substring(0, 2).toUpperCase() : <Building2 className="w-5 h-5 text-[var(--accent-primary)]" />}
                </div>
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[var(--accent-primary)] text-base sm:text-lg tracking-wide leading-tight font-bold truncate">
                {brand.shortName || brand.agencyName || 'Inmobiliaria'}
              </span>
              <span className="text-[9px] uppercase tracking-[0.18em] text-[var(--text-secondary)] -mt-0.5 font-sans font-semibold truncate">
                {brand.subtitle || 'Bienes Raíces'}
              </span>
            </div>
          </a>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-xs text-[var(--text-secondary)] font-medium">
            <button
              onClick={() => handleNavClick('catalogo')}
              className="py-2 hover:text-[var(--accent-primary)] transition-colors duration-150 cursor-pointer"
            >
              {t('nav.catalog', 'Catálogo de Inmuebles')}
            </button>
            <button
              onClick={() => handleNavClick('filtros')}
              className="py-2 hover:text-[var(--accent-primary)] transition-colors duration-150 cursor-pointer"
            >
              {t('nav.search', 'Buscador Avanzado')}
            </button>
            <button
              onClick={() => handleNavClick('calculadora')}
              className="py-2 hover:text-[var(--accent-primary)] transition-colors duration-150 cursor-pointer"
            >
              {t('nav.mortgage', 'Simulador Hipotecario')}
            </button>
            <button
              onClick={() => handleNavClick('testimonios')}
              className="py-2 hover:text-[var(--accent-primary)] transition-colors duration-150 cursor-pointer"
            >
              {t('nav.reviews', 'Reseñas & Casos')}
            </button>
            {hasPublishedBlogPosts && (
              <button
                onClick={() => handleNavClick('blog-guias')}
                className="py-2 hover:text-[var(--accent-primary)] transition-colors duration-150 cursor-pointer"
              >
                {t('nav.blog', 'Blog & Guías')}
              </button>
            )}
            <button
              onClick={() => handleNavClick('equipo')}
              className="py-2 hover:text-[var(--accent-primary)] transition-colors duration-150 cursor-pointer"
            >
              {t('nav.team', 'Equipo & Peritajes')}
            </button>
            <button
              onClick={() => {
                if (onOpenSellerModal) {
                  onOpenSellerModal();
                } else {
                  handleNavClick('vender-propiedad');
                }
              }}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[var(--badge-tag-bg)] text-[var(--badge-tag-text)] border border-[var(--border-subtle)] hover:opacity-90 active:scale-[0.97] transition-[transform,opacity] duration-150 cursor-pointer font-semibold"
            >
              {t('nav.sell', 'Vender Propiedad')}
            </button>
          </nav>

          {/* Right Controls: Bilingual Switcher, WhatsApp & Mobile Menu (≥38px touch targets) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="flex items-center bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-full p-0.5 shadow-inner"
              id="language-switcher-pill"
              title="Cambiar idioma / Switch language"
            >
              <button
                type="button"
                onClick={() => setLanguage('es')}
                className={`min-w-[36px] min-h-[36px] px-2.5 rounded-full text-[11px] font-bold tracking-wider transition-colors duration-150 cursor-pointer flex items-center justify-center ${
                  language === 'es'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                aria-label="Seleccionar Español"
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`min-w-[36px] min-h-[36px] px-2.5 rounded-full text-[11px] font-bold tracking-wider transition-colors duration-150 cursor-pointer flex items-center justify-center ${
                  language === 'en'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                aria-label="Select English"
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                capturePublicWhatsAppClick({
                  customMessage: `Hola, deseo comunicarme con un asesor de ${brand.agencyName}.`,
                }).catch((err) => console.warn('Capture error:', err));
                if (onOpenBuyerModal) {
                  onOpenBuyerModal();
                } else {
                  window.open(`https://wa.me/${cleanWhatsapp}`, '_blank');
                }
              }}
              className="min-h-[38px] flex items-center gap-1.5 bg-[#25D366] hover:bg-[#1fa952] text-black text-xs font-bold px-3.5 py-2 rounded-full shadow-xs active:scale-[0.97] transition-[transform,background-color] duration-150 cursor-pointer"
              id="header-whatsapp-chat-btn"
            >
              <MessageCircle className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="hidden xs:inline sm:inline">{t('nav.whatsapp', 'WhatsApp')}</span>
            </button>

            <button
              aria-label="Abrir menú"
              className="w-10 h-10 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-main)] flex items-center justify-center transition-colors duration-150 cursor-pointer lg:hidden"
              id="public-menu-toggle-btn"
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X className="w-5 h-5 stroke-2" /> : <Menu className="w-5 h-5 stroke-2" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {menuOpen && (
          <div className="lg:hidden bg-[var(--bg-surface-raised)] border-b border-[var(--border-subtle)] px-4 py-3 text-sm flex flex-col gap-1.5 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--border-subtle)] pb-2.5 mb-1">
              <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>Idioma / Language:</span>
              </span>
              <div className="flex items-center bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-full p-0.5">
                <button
                  type="button"
                  onClick={() => setLanguage('es')}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-bold ${
                    language === 'es' ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Español
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-bold ${
                    language === 'en' ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <button
              className="min-h-[40px] text-left text-[var(--text-primary)] py-2 font-medium tracking-wide hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
              onClick={() => handleNavClick('catalogo')}
            >
              {t('nav.catalog', 'Catálogo de Inmuebles')}
            </button>
            <button
              className="min-h-[40px] text-left text-[var(--text-primary)] py-2 font-medium tracking-wide hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
              onClick={() => handleNavClick('filtros')}
            >
              {t('nav.search', 'Buscador Avanzado')}
            </button>
            <button
              className="min-h-[40px] text-left text-[var(--text-primary)] py-2 font-medium tracking-wide hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
              onClick={() => handleNavClick('calculadora')}
            >
              {t('nav.mortgage', 'Simulador Hipotecario')}
            </button>
            <button
              className="min-h-[40px] text-left text-[var(--text-primary)] py-2 font-medium tracking-wide hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
              onClick={() => handleNavClick('testimonios')}
            >
              {t('nav.reviews', 'Reseñas & Casos de Éxito')}
            </button>
            {hasPublishedBlogPosts && (
              <button
                className="min-h-[40px] text-left text-[var(--text-primary)] py-2 font-medium tracking-wide hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                onClick={() => handleNavClick('blog-guias')}
              >
                {t('nav.blog', 'Blog & Guías')}
              </button>
            )}
            <button
              className="min-h-[40px] text-left text-[var(--text-primary)] py-2 font-medium tracking-wide hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
              onClick={() => handleNavClick('equipo')}
            >
              {t('nav.team', 'Equipo & Peritajes')}
            </button>
            <button
              className="min-h-[42px] text-left text-[var(--accent-primary)] py-2 font-semibold tracking-wide hover:opacity-80 transition-opacity flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 cursor-pointer"
              onClick={() => {
                if (onOpenSellerModal) {
                  setMenuOpen(false);
                  onOpenSellerModal();
                } else {
                  handleNavClick('vender-propiedad');
                }
              }}
            >
              <span>{t('nav.sell', 'Vender Propiedad')}</span>
              <span className="text-[10px] bg-[var(--badge-tag-bg)] text-[var(--badge-tag-text)] px-2 py-0.5 rounded border border-[var(--border-subtle)] uppercase font-bold">
                {t('nav.owners_badge', 'Propietarios')}
              </span>
            </button>

            {publicSocials.length > 0 && (
              <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between">
                <span className="text-xs text-[var(--text-secondary)]">{language === 'en' ? 'Follow us:' : 'Síguenos:'}</span>
                <div className="flex items-center gap-2">
                  {publicSocials.map((social) => (
                    <a
                      key={social.key}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-9 h-9 rounded-full bg-[var(--bg-main)] text-[var(--text-primary)] hover:text-[var(--accent-primary)] flex items-center justify-center transition-colors"
                      title={social.name}
                      aria-label={social.name}
                    >
                      {social.icon}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </header>
    </>
  );
};
