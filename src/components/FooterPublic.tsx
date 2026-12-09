import React, { useState, useEffect } from 'react';
import { Scale, MapPin, Building2, Instagram, Facebook, Linkedin, Youtube, Twitter, MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { getLocalizedBrand } from '../utils/brandLocalization';

interface FooterPublicProps {
  onOpenCrm: () => void;
}

export const FooterPublic: React.FC<FooterPublicProps> = ({ onOpenCrm }) => {
  const { language, t } = useLanguage();
  const { settings } = useAgencySettings();
  const brand = getLocalizedBrand(settings, language);
  const [logoFailed, setLogoFailed] = useState(false);

  const activeFooterLogo = settings.logoFooterUrl || settings.logoUrl;

  useEffect(() => {
    setLogoFailed(false);
  }, [activeFooterLogo]);

  const cleanWhatsapp = (settings.generalWhatsapp || '50670255586').replace(/\D/g, '');

  // Redes Sociales Oficiales — solo mostrar las que tienen enlace real configurado
  const agencySocials = settings?.socialLinks;
  const publicSocials: Array<{ key: string; name: string; url: string; icon: React.ReactNode; bgClass: string; textClass: string; hoverClass: string }> = [];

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
      icon: <Instagram className="w-4 h-4" />,
      bgClass: 'bg-pink-500/15 border-pink-500/30',
      textClass: 'text-pink-400',
      hoverClass: 'hover:bg-pink-500/25 hover:border-pink-500/50',
    });
  }

  const fbUrl = agencySocials?.facebookVisible !== false ? normalizeUrl(agencySocials?.facebook || '', 'facebook') : '';
  if (fbUrl) {
    publicSocials.push({
      key: 'facebook',
      name: 'Facebook',
      url: fbUrl,
      icon: <Facebook className="w-4 h-4" />,
      bgClass: 'bg-blue-600/15 border-blue-600/30',
      textClass: 'text-blue-400',
      hoverClass: 'hover:bg-blue-600/25 hover:border-blue-600/50',
    });
  }

  const ttUrl = agencySocials?.tiktokVisible !== false ? normalizeUrl(agencySocials?.tiktok || '', 'tiktok') : '';
  if (ttUrl) {
    publicSocials.push({
      key: 'tiktok',
      name: 'TikTok',
      url: ttUrl,
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.25 1.17 2.29 2.38 2.63.79.23 1.66.17 2.4-.18.87-.41 1.48-1.22 1.66-2.14.07-.46.08-.93.07-1.4V.02h.01z" />
        </svg>
      ),
      bgClass: 'bg-teal-500/15 border-teal-500/30',
      textClass: 'text-teal-400',
      hoverClass: 'hover:bg-teal-500/25 hover:border-teal-500/50',
    });
  }

  const liUrl = agencySocials?.linkedinVisible !== false ? normalizeUrl(agencySocials?.linkedin || '', 'linkedin') : '';
  if (liUrl) {
    publicSocials.push({
      key: 'linkedin',
      name: 'LinkedIn',
      url: liUrl,
      icon: <Linkedin className="w-4 h-4" />,
      bgClass: 'bg-sky-600/15 border-sky-600/30',
      textClass: 'text-sky-400',
      hoverClass: 'hover:bg-sky-600/25 hover:border-sky-600/50',
    });
  }

  const ytUrl = agencySocials?.youtubeVisible !== false ? normalizeUrl(agencySocials?.youtube || '', 'youtube') : '';
  if (ytUrl) {
    publicSocials.push({
      key: 'youtube',
      name: 'YouTube',
      url: ytUrl,
      icon: <Youtube className="w-4 h-4" />,
      bgClass: 'bg-red-600/15 border-red-600/30',
      textClass: 'text-red-400',
      hoverClass: 'hover:bg-red-600/25 hover:border-red-600/50',
    });
  }

  const twUrl = agencySocials?.twitterVisible !== false ? normalizeUrl(agencySocials?.twitter || '', 'x') : '';
  if (twUrl) {
    publicSocials.push({
      key: 'twitter',
      name: 'X (Twitter)',
      url: twUrl,
      icon: <Twitter className="w-4 h-4" />,
      bgClass: 'bg-white/10 border-white/20',
      textClass: 'text-[var(--text-primary)]',
      hoverClass: 'hover:bg-white/20 hover:border-white/40',
    });
  }

  return (
    <footer
      className="text-xs pt-0 pb-16 border-t transition-colors duration-200"
      style={{
        backgroundColor: 'var(--bg-surface-raised)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
      }}
    >
      <div
        className="w-full h-1.5 shadow-xs mb-10 transition-colors duration-200"
        style={{ background: 'var(--footer-stripe-gradient, linear-gradient(90deg, #1F3316 0%, #324F23 50%, #1F3316 100%))' }}
      />
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col items-center text-center">
          <div
            className="h-12 min-w-[48px] max-w-[150px] rounded-xl p-2 shadow-xs mb-3 flex items-center justify-center overflow-hidden border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {!logoFailed && activeFooterLogo ? (
              <img
                alt={`${brand.agencyName} Logo`}
                className="h-full w-auto max-w-full object-contain"
                src={activeFooterLogo}
                onError={() => setLogoFailed(true)}
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-8 h-8 flex items-center justify-center text-[var(--accent-primary)] font-bold text-sm">
                {brand.shortName ? brand.shortName.substring(0, 2).toUpperCase() : <Building2 className="w-5 h-5 text-[var(--accent-primary)]" />}
              </div>
            )}
          </div>
          <h4 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {brand.agencyName}
          </h4>
          <p className="text-[11px] mt-1 max-w-xs font-normal leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {brand.footerDescription}
          </p>

          {publicSocials.length > 0 && (
            <div className="mt-3.5 flex items-center justify-center gap-2.5 flex-wrap">
              {publicSocials.map((social) => (
                <a
                  key={social.key}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-9 h-9 rounded-full border flex items-center justify-center transition-[transform,background-color,border-color] duration-150 active:scale-95 shadow-xs ${social.bgClass} ${social.textClass} ${social.hoverClass}`}
                  title={`${social.name} Oficial de ${brand.agencyName}`}
                  aria-label={`${social.name} Oficial de ${brand.agencyName}`}
                >
                  {social.icon}
                </a>
              ))}
              {settings.generalWhatsapp && (
                <a
                  href={`https://wa.me/${cleanWhatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-full border border-[#25D366]/40 bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] flex items-center justify-center transition-[transform,background-color] duration-150 active:scale-95 shadow-xs"
                  title="WhatsApp Oficial"
                  aria-label="WhatsApp Oficial"
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                </a>
              )}
            </div>
          )}
        </div>

        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-8 sm:gap-16 text-[11px] border-y py-4 max-w-2xl mx-auto text-center"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-col items-center text-center">
            <span className="font-semibold block mb-1" style={{ color: 'var(--text-primary)' }}>
              {language === 'en' ? 'Direct Contact' : 'Contacto Directo'}
            </span>
            <p className="break-words font-normal" style={{ color: 'var(--text-secondary)' }}>
              {settings.contactEmail || 'contacto@inmobiliaria.com'}
            </p>
            <p className="font-mono tabular-nums text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              (+{cleanWhatsapp})
            </p>
            <p className="text-[9px] mt-0.5 font-bold" style={{ color: 'var(--accent-primary)' }}>
              {settings.agents?.[0]?.name || (language === 'en' ? 'General Management' : 'Dirección General')}
            </p>
          </div>

          <div className="hidden sm:block w-px h-12 self-center opacity-30" style={{ backgroundColor: 'var(--border-subtle)' }} />

          <div className="flex flex-col items-center text-center max-w-xs">
            <span className="font-semibold mb-1 flex items-center justify-center gap-1" style={{ color: 'var(--text-primary)' }}>
              <MapPin className="w-3 h-3" style={{ color: 'var(--accent-primary)' }} />
              {language === 'en' ? 'Coverage Areas' : 'Zonas de Cobertura'}
            </span>
            <p className="font-normal leading-relaxed text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              {brand.footerCoverage}
            </p>
          </div>
        </div>

        <div
          className="p-3.5 rounded-xl border space-y-2 text-center text-[11px] max-w-2xl mx-auto"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-center gap-2 font-semibold" style={{ color: 'var(--text-primary)' }}>
            <Scale className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span>
              {language === 'en'
                ? 'Multidisciplinary Professional Accreditation'
                : 'Respaldo Profesional Multidisciplinario'}
            </span>
          </div>
          <p className="text-[10px] leading-relaxed max-w-xs mx-auto font-normal" style={{ color: 'var(--text-secondary)' }}>
            {brand.footerDisclaimer}
          </p>
        </div>

        <div className="text-center text-[10px] space-y-1.5 font-normal pt-2" style={{ color: 'var(--text-secondary)' }}>
          <p>
            © {new Date().getFullYear()} {brand.footerCopyright}{' '}
            {t('footer.rights', 'Todos los derechos reservados.')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 pt-1 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
            <span className="hover:opacity-80 transition-opacity cursor-pointer py-1">
              {language === 'en' ? 'Terms of Service' : 'Términos de Servicio'}
            </span>
            <span className="opacity-40">•</span>
            <span className="hover:opacity-80 transition-opacity cursor-pointer py-1">
              {language === 'en' ? 'Privacy Policy' : 'Política de Privacidad'}
            </span>
            <span className="opacity-40">•</span>
            <button
              type="button"
              onClick={onOpenCrm}
              className="hover:text-[var(--accent-primary)] hover:opacity-100 transition-colors cursor-pointer underline opacity-70 inline-flex items-center gap-1 py-1"
              id="footer-crm-sole-access-link"
              title={t('footer.restricted_crm', 'Acceso Restringido al CRM')}
            >
              <span>{t('footer.restricted_crm', 'Acceso al CRM')}</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
