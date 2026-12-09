import React from 'react';
import { Building2, ShieldCheck, Clock, MessageSquare, User, Instagram, Facebook, Linkedin, Youtube, Twitter } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { getLocalizedAgent } from '../utils/brandLocalization';

export const TeamSection: React.FC = () => {
  const { language, t } = useLanguage();
  const { settings } = useAgencySettings();

  const activeAgents = (settings.agents || []).filter(
    (a) => a.active !== false && a.showInPublicWeb !== false
  );

  const count = activeAgents.length;

  // Adapt dynamic grid & flex layout:
  // - 1 agent: strictly centered in the space with proportional width
  // - 2 agents: distributed outward starting from the center (symmetrical balance)
  // - 3+ agents: distributed equitably across columns with centered orphan rows
  const getContainerLayoutClass = () => {
    if (count === 1) {
      return 'flex justify-center items-stretch w-full max-w-4xl mx-auto';
    }
    if (count === 2) {
      return 'flex flex-wrap justify-center items-stretch gap-6 w-full max-w-5xl mx-auto';
    }
    if (count === 4) {
      return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full max-w-6xl mx-auto';
    }
    // 3 or 5+ agents: centered flex layout for equitable columns and centered trailing cards
    return 'flex flex-wrap justify-center items-stretch gap-6 w-full max-w-6xl mx-auto';
  };

  const getCardWidthClass = () => {
    if (count === 1) {
      return 'w-full max-w-md sm:max-w-lg';
    }
    if (count === 2) {
      return 'w-full sm:w-[calc(50%-12px)] max-w-md min-w-[280px]';
    }
    if (count === 4) {
      return 'w-full';
    }
    // 3, 5, etc.
    return 'w-full sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] max-w-sm min-w-[280px]';
  };

  return (
    <section className="px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 pt-12 pb-6 w-full" id="equipo">
      <div className="text-center mb-8 max-w-3xl mx-auto">
        <span
          className="text-[10px] sm:text-xs uppercase tracking-[0.25em] font-semibold block mb-1"
          style={{ color: 'var(--accent-primary)' }}
        >
          {t('team.badge', 'Liderazgo & Compromiso Técnico')}
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
          {t('team.title', 'Nuestro Equipo y Experiencia')}
        </h2>
        <p className="text-xs sm:text-sm mt-2 leading-relaxed font-normal" style={{ color: 'var(--text-secondary)' }}>
          {t(
            'team.sub',
            'Más de 12 años fusionando la rigurosidad del diseño arquitectónico, el avalúo inmobiliario certificado y el corretaje estratégico para salvaguardar el patrimonio de nuestros clientes en Costa Rica.'
          )}
        </p>
      </div>

      {/* Dynamic Agent Cards Grid (Driven by CRM Submodule) */}
      <div className={getContainerLayoutClass()}>
        {activeAgents.length === 0 ? (
          <div
            className="w-full max-w-md mx-auto py-12 text-center rounded-2xl border p-6 shadow-sm"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <User className="w-8 h-8 mx-auto mb-2 opacity-60" style={{ color: 'var(--accent-primary)' }} />
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {language === 'en' ? 'Comprehensive Real Estate Advisory' : 'Asesoría Inmobiliaria Integral'}
            </p>
            <p className="text-xs mt-1 font-normal max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
              {language === 'en'
                ? 'Our team of licensed brokers and appraisal experts is at your service for personalized guidance.'
                : 'Nuestro equipo de corredores y arquitectos peritos está a su disposición para brindarle acompañamiento personalizado.'}
            </p>
            <a
              href={`https://wa.me/${(settings.generalWhatsapp || '50670255586').replace(/\D/g, '')}?text=${encodeURIComponent(
                language === 'en'
                  ? 'Hello, I would like to coordinate personalized real estate advisory.'
                  : 'Hola, deseo coordinar una asesoría inmobiliaria personalizada con un asesor.'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-xl bg-[#25D366] text-black font-semibold text-xs hover:bg-[#20bd5a] transition"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{language === 'en' ? 'Contact Real Estate Management' : 'Contactar a la Dirección Inmobiliaria'}</span>
            </a>
          </div>
        ) : (
          activeAgents.map((agent) => {
            const cleanPhone = (agent.phoneWhatsapp || '50670255586').replace(/\D/g, '');
            const localized = getLocalizedAgent(agent, language);

            return (
              <div
                key={agent.id}
                className={`${getCardWidthClass()} rounded-2xl border p-4 shadow-[var(--card-shadow)] flex flex-col justify-between gap-3 transition-all duration-250 hover:border-[var(--accent-primary)]/40`}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className="relative w-16 h-16 rounded-full overflow-hidden border-2 flex-shrink-0 shadow-inner flex items-center justify-center"
                      style={{
                        borderColor: 'var(--accent-primary)',
                        backgroundColor: 'var(--bg-main)',
                      }}
                    >
                      {agent.photoUrl ? (
                        <img
                          alt={agent.name}
                          className="w-full h-full object-cover object-top"
                          src={agent.photoUrl}
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center" style={{ color: 'var(--accent-primary)' }}>
                          <User className="w-7 h-7" />
                        </div>
                      )}
                      {localized.techBadge && (
                        <span
                          className="absolute bottom-0 inset-x-0 text-[7px] sm:text-[8px] uppercase tracking-tighter text-center py-0.5 font-bold border-t z-10 truncate px-0.5"
                          style={{
                            backgroundColor: 'var(--bg-surface-raised)',
                            color: 'var(--accent-primary)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          {localized.techBadge}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span
                        className="text-[10px] uppercase font-semibold tracking-[0.12em] block truncate"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {agent.isPrimary ? (language === 'en' ? 'Leadership' : 'Dirección') : (language === 'en' ? 'Advisory' : 'Asesoría')}
                      </span>
                      <h3 className="text-base sm:text-lg font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {agent.name}
                      </h3>
                      <p className="text-[11px] sm:text-xs font-normal truncate" style={{ color: 'var(--text-secondary)' }}>
                        {localized.role}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed font-normal line-clamp-4" style={{ color: 'var(--text-secondary)' }}>
                    {localized.description}
                  </p>
                </div>

                {/* Redes Sociales del Asesor en la Tarjeta Pública */}
                {(() => {
                  const rawSocials = agent.socialLinks;
                  const agencySocials = settings?.socialLinks;
                  const normalizeSoc = (url: string, platform: string) => {
                    if (!url) return '';
                    const clean = url.trim();
                    if (clean.startsWith('@')) {
                      const h = clean.replace('@', '');
                      return h ? `https://${platform}.com/${h}` : '';
                    }
                    const full = !/^https?:\/\//i.test(clean)
                      ? !clean.includes('.') && !clean.includes('/')
                        ? `https://${platform}.com/${clean}`
                        : `https://${clean}`
                      : clean;
                    try {
                      const parsed = new URL(full);
                      if (!parsed.pathname.replace(/\/+$/, '')) return '';
                    } catch {
                      return '';
                    }
                    return full;
                  };

                  const socs: Array<{ key: string; name: string; url: string; icon: React.ReactNode; colorClass: string }> = [];

                  if (rawSocials?.instagramVisible !== false) {
                    const v = rawSocials?.instagram?.trim() || agencySocials?.instagram?.trim() || '';
                    if (normalizeSoc(v, 'social')) socs.push({
                      key: 'instagram',
                      name: 'Instagram',
                      url: normalizeSoc(v, 'instagram'),
                      icon: <Instagram className="w-3.5 h-3.5" />,
                      colorClass: 'bg-pink-500/15 text-pink-500 hover:bg-pink-500/25 border-pink-500/30',
                    });
                  }
                  if (rawSocials?.facebookVisible !== false) {
                    const v = rawSocials?.facebook?.trim() || agencySocials?.facebook?.trim() || '';
                    if (normalizeSoc(v, 'social')) socs.push({
                      key: 'facebook',
                      name: 'Facebook',
                      url: normalizeSoc(v, 'facebook'),
                      icon: <Facebook className="w-3.5 h-3.5" />,
                      colorClass: 'bg-blue-600/15 text-blue-500 hover:bg-blue-600/25 border-blue-500/30',
                    });
                  }
                  if (rawSocials?.tiktokVisible !== false) {
                    const v = rawSocials?.tiktok?.trim() || agencySocials?.tiktok?.trim() || '';
                    if (normalizeSoc(v, 'social')) socs.push({
                      key: 'tiktok',
                      name: 'TikTok',
                      url: normalizeSoc(v, 'tiktok'),
                      icon: (
                        <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.25 1.17 2.29 2.38 2.63.79.23 1.66.17 2.4-.18.87-.41 1.48-1.22 1.66-2.14.07-.46.08-.93.07-1.4V.02h.01z" />
                        </svg>
                      ),
                      colorClass: 'bg-teal-500/15 text-teal-400 hover:bg-teal-500/25 border-teal-500/30',
                    });
                  }
                  if (rawSocials?.linkedinVisible !== false) {
                    const v = rawSocials?.linkedin?.trim() || agencySocials?.linkedin?.trim() || '';
                    if (normalizeSoc(v, 'social')) socs.push({
                      key: 'linkedin',
                      name: 'LinkedIn',
                      url: normalizeSoc(v, 'linkedin'),
                      icon: <Linkedin className="w-3.5 h-3.5" />,
                      colorClass: 'bg-sky-600/15 text-sky-500 hover:bg-sky-600/25 border-sky-500/30',
                    });
                  }
                  if (rawSocials?.youtubeVisible !== false) {
                    const v = rawSocials?.youtube?.trim() || agencySocials?.youtube?.trim() || '';
                    if (normalizeSoc(v, 'social')) socs.push({
                      key: 'youtube',
                      name: 'YouTube',
                      url: normalizeSoc(v, 'youtube'),
                      icon: <Youtube className="w-3.5 h-3.5" />,
                      colorClass: 'bg-red-600/15 text-red-500 hover:bg-red-600/25 border-red-500/30',
                    });
                  }
                  if (rawSocials?.twitterVisible !== false) {
                    const v = rawSocials?.twitter?.trim() || agencySocials?.twitter?.trim() || '';
                    if (normalizeSoc(v, 'social')) socs.push({
                      key: 'twitter',
                      name: 'X (Twitter)',
                      url: normalizeSoc(v, 'x'),
                      icon: <Twitter className="w-3.5 h-3.5" />,
                      colorClass: 'bg-neutral-500/15 text-[var(--text-primary)] hover:bg-neutral-500/25 border-neutral-500/30',
                    });
                  }

                  if (socs.length === 0) return null;

                  return (
                    <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap pt-2 pb-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60 mr-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {language === 'en' ? 'Social:' : 'Redes:'}
                      </span>
                      {socs.map((s) => (
                        <a
                          key={s.key}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all hover:scale-110 shadow-2xs ${s.colorClass}`}
                          title={`${s.name} - ${agent.name}`}
                        >
                          {s.icon}
                        </a>
                      ))}
                    </div>
                  );
                })()}

                {/* Action Buttons: Tarjeta Digital vCard & Direct WhatsApp */}
                <div className="flex flex-col sm:flex-row items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('open_agent_card', { detail: agent }));
                    }}
                    className="w-full sm:flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold py-2 px-2.5 rounded-xl border transition cursor-pointer hover:border-[var(--accent-primary)]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface-raised)',
                      color: 'var(--text-primary)',
                    }}
                    title={language === 'en' ? `View Digital Business Card for ${agent.name}` : `Ver Tarjeta Digital y Guardar Contacto de ${agent.name}`}
                  >
                    <User className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                    <span className="truncate">{language === 'en' ? 'Digital Card' : 'Tarjeta Digital'}</span>
                  </button>

                  <a
                    className="w-full sm:flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold py-2 px-2.5 rounded-xl transition cursor-pointer shadow-md hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-contrast)',
                    }}
                    href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                      language === 'en'
                        ? `Hello ${agent.name}, I would like property advisory.`
                        : `Hola ${agent.name}, quisiera asesoría inmobiliaria o arquitectónica.`
                    )}`}
                    rel="noopener noreferrer"
                    target="_blank"
                    id={`team-wa-${agent.id}-btn`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 fill-current" />
                    <span className="tracking-wide truncate">WhatsApp</span>
                  </a>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Value Proposition Cards (Bilingual) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-6">
        <div
          className="p-3.5 rounded-xl border text-xs flex gap-3 shadow-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mt-0.5 shrink-0" style={{ color: 'var(--accent-primary)' }}>
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-medium tracking-wide" style={{ color: 'var(--text-primary)' }}>
              {language === 'en' ? 'Architectural Criteria' : 'Criterio Arquitectónico'}
            </h4>
            <p className="font-light text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {language === 'en'
                ? 'We evaluate remodeling potential, solar exposure, and structural integrity beyond pure square meters.'
                : 'No solo vendemos metros cuadrados; interpretamos el potencial de remodelación, orientación solar y vida útil.'}
            </p>
          </div>
        </div>

        <div
          className="p-3.5 rounded-xl border text-xs flex gap-3 shadow-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mt-0.5 shrink-0" style={{ color: 'var(--accent-primary)' }}>
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-medium tracking-wide" style={{ color: 'var(--text-primary)' }}>
              {language === 'en' ? 'Cadastral & Legal Armor' : 'Blindaje Catastral & Legal'}
            </h4>
            <p className="font-light text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {language === 'en'
                ? 'Exhaustive title, cadastre, easement, and municipal visa sanitation before signing purchase options.'
                : 'Revisión exhaustiva de planos de catastro, gravámenes registrales, servidumbres y viabilidad municipal.'}
            </p>
          </div>
        </div>

        <div
          className="p-3.5 rounded-xl border text-xs flex gap-3 shadow-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mt-0.5 shrink-0 text-emerald-400">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-medium tracking-wide" style={{ color: 'var(--text-primary)' }}>
              {language === 'en' ? 'Direct Advisory Desk' : 'Mesa de Respuesta Directa'}
            </h4>
            <p className="font-light text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {language === 'en'
                ? 'Direct WhatsApp channels with qualified advisors and fast banking credit desk coordination.'
                : 'Canales directos de WhatsApp con asesores autorizados y gestión ágil de precalificación bancaria.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
