import React from 'react';
import { ExternalLink, Handshake, ShieldCheck, Building2, Globe } from 'lucide-react';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { useLanguage } from '../context/LanguageContext';
import { AgencyPartner } from '../types';
import { getLocalizedPartner } from '../utils/brandLocalization';

export const PartnersSection: React.FC = () => {
  const { settings } = useAgencySettings();
  const { language } = useLanguage();

  const partners: AgencyPartner[] = (settings.partners || []).filter(
    (p) => p.active !== false
  );

  // If no partners are configured/active, do not render empty section
  if (partners.length === 0) {
    return null;
  }

  return (
    <section className="px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 py-12 w-full" id="partners">
      <div className="text-center mb-8 max-w-3xl mx-auto">
        <div
          className="inline-flex items-center gap-1.5 border px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mb-2"
          style={{
            backgroundColor: 'var(--badge-tag-bg)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-primary)',
          }}
        >
          <Handshake className="w-3.5 h-3.5" />
          <span>{language === 'en' ? 'Strategic Alliances' : 'Alianzas Estratégicas & Respaldo'}</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
          {language === 'en' ? 'Our Partners & Strategic Allies' : 'Nuestros Partners & Aliados Estratégicos'}
        </h2>
        
        <p className="text-xs sm:text-sm mt-2 leading-relaxed font-normal" style={{ color: 'var(--text-secondary)' }}>
          {language === 'en'
            ? 'We collaborate closely with leading banking institutions, notary law firms, and certified appraisers to guarantee secure, seamless transactions.'
            : 'Colaboramos de la mano con las principales entidades financieras, notarías jurídicas y peritos certificados de Costa Rica para brindarle máxima solidez en cada negociación.'}
        </p>
      </div>

      {/* Grid of Partners */}
      <div className="flex flex-wrap justify-center items-stretch gap-6 max-w-7xl mx-auto">
        {partners.map((partner) => {
          const localized = getLocalizedPartner(partner, language);
          const hasWebsite = Boolean(partner.websiteUrl && partner.websiteUrl.trim());
          const cleanUrl = hasWebsite
            ? partner.websiteUrl!.startsWith('http://') || partner.websiteUrl!.startsWith('https://')
              ? partner.websiteUrl!
              : `https://${partner.websiteUrl!}`
            : '';

          return (
            <div
              key={partner.id}
              className="w-full sm:w-[calc(50%-16px)] lg:w-[calc(33.333%-16px)] xl:w-[360px] max-w-[390px] rounded-2xl border p-5 flex flex-col justify-between shadow-[var(--card-shadow)] transition-all duration-200 hover:-translate-y-0.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <div>
                {/* Header: Logo & Category */}
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div
                    className="w-14 h-14 rounded-xl border p-1.5 flex items-center justify-center overflow-hidden shrink-0 shadow-xs"
                    style={{
                      backgroundColor: 'var(--bg-surface-raised)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {partner.logoUrl ? (
                      <img
                        src={partner.logoUrl}
                        alt={`${partner.name} logo`}
                        className="max-h-full max-w-full object-contain rounded-lg"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          // Fallback to initial/icon if image fails
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <Building2 className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
                    )}
                  </div>

                  {localized.category && (
                    <span
                      className="text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full border truncate max-w-[170px]"
                      style={{
                        backgroundColor: 'var(--badge-tag-bg)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      {localized.category}
                    </span>
                  )}
                </div>

                {/* Partner Name */}
                <h3 className="text-base sm:text-lg font-bold leading-snug mb-2" style={{ color: 'var(--text-primary)' }}>
                  {partner.name}
                </h3>

                {/* Description */}
                <p className="text-xs font-normal leading-relaxed mb-4" style={{ color: 'var(--text-secondary)' }}>
                  {localized.description}
                </p>
              </div>

              {/* Action: Website Link */}
              {hasWebsite ? (
                <div className="pt-3 border-t mt-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                  <a
                    href={cleanUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-between w-full px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer hover:opacity-90 border"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{language === 'en' ? 'Visit Website' : 'Visitar Sitio Web'}</span>
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 ml-1.5 opacity-80" />
                  </a>
                </div>
              ) : (
                <div className="pt-3 border-t mt-auto flex items-center gap-1.5 text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                  <span>{language === 'en' ? 'Accredited Ally in Costa Rica' : 'Aliado Acreditado en Costa Rica'}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
