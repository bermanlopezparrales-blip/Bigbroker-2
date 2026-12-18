import React from 'react';
import { BookOpen, ArrowUpRight, Compass, CheckCircle2, MessageCircle, Sparkles, Building2, Clock } from 'lucide-react';
import { BlogPost } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAgencySettings } from '../context/AgencySettingsContext';

interface BermanBlogSectionProps {
  posts: BlogPost[];
  onSelectPost: (post: BlogPost) => void;
}

export const BermanBlogSection: React.FC<BermanBlogSectionProps> = ({ posts, onSelectPost }) => {
  const { language } = useLanguage();
  const { settings } = useAgencySettings();
  const isEn = language === 'en';

  // Oculto automáticamente en cualquier instancia que aún no haya publicado su primer artículo
  if (!Array.isArray(posts) || posts.length === 0) return null;

  const isBermanBrand =
    (typeof window !== 'undefined' && /bermanbienesraices|brokerflow-ber-3/i.test(window.location.hostname)) ||
    /berman/i.test(settings?.agencyName || '') ||
    /berman/i.test(settings?.customDomain || '');

  const cleanWhatsapp = (settings?.generalWhatsapp || '50670255586').replace(/\D/g, '');
  const featuredPost = posts.find((p) => p.featured) || posts[0];
  const secondaryPosts = posts.filter((p) => p.id !== featuredPost.id).slice(0, 4);

  const arquitecturaWaUrl = `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
    isEn
      ? 'Hello Berman Arquitectura, I read your Real Estate & Architecture guide on bermanbienesraices.com and would like advice on designing or developing a project in Costa Rica.'
      : 'Hola Berman Arquitectura, vi la sección de Guías y Arquitectura en bermanbienesraices.com y me gustaría asesoría para diseñar o desarrollar un proyecto en Costa Rica.'
  )}`;

  return (
    <section
      id="blog-guias"
      className="py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--border-subtle)] bg-[var(--bg-main)]"
    >
      <div className="max-w-7xl mx-auto space-y-10">
        {/* Encabezado Editorial */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[var(--badge-tag-bg)] text-[var(--accent-primary)] border border-[var(--border-subtle)]">
              <BookOpen className="w-3.5 h-3.5" />
              {isEn ? 'Real Estate Education & Guides' : 'Blog & Guías Inmobiliarias'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
              {isBermanBrand
                ? isEn
                  ? 'Guides to Buy, Invest & Build Safely in Costa Rica'
                  : 'Guías para Comprar, Invertir y Desarrollar con Seguridad en Costa Rica'
                : isEn
                ? `Real Estate Guides & Insights — ${settings?.agencyName || ''}`
                : `Guías y Consejos Inmobiliarios — ${settings?.agencyName || ''}`}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {isBermanBrand
                ? isEn
                  ? 'Technical real estate checklists, due diligence advice, and architectural feasibility insights powered by Berman Bienes Raíces & Berman Arquitectura.'
                  : 'Artículos prácticos sobre debida diligencia registral, financiamiento, selección de zonas y potencial constructivo respaldados por Berman Bienes Raíces y Berman Arquitectura.'
                : isEn
                ? 'Helpful articles, buyer checklists, and market insights published directly by our advisory team.'
                : 'Artículos prácticos, consejos técnicos y análisis de mercado publicados por nuestro equipo asesor.'}
            </p>
          </div>
        </div>

        {/* Grid Principal: Artículo Destacado + Columna Derecha */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Artículo Pilar Destacado */}
          <article className="lg:col-span-7 rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm flex flex-col group">
            <div
              onClick={() => onSelectPost(featuredPost)}
              className="relative h-56 sm:h-64 overflow-hidden bg-slate-900 cursor-pointer"
            >
              <img
                src={
                  featuredPost.featuredImage ||
                  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80'
                }
                alt={featuredPost.featuredImageAlt || featuredPost.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute top-4 left-4 flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow">
                  {featuredPost.category || (isEn ? 'Featured Guide' : 'Guía Pilar')}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-black/60 text-white backdrop-blur-xs">
                  <Clock className="w-3 h-3" />
                  {featuredPost.readingTimeMin || 5} min
                </span>
              </div>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <h3
                  onClick={() => onSelectPost(featuredPost)}
                  className="text-lg sm:text-xl font-bold text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  {featuredPost.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {featuredPost.metaDescription || featuredPost.subtitle}
                </p>

                {isBermanBrand && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                    {[
                      isEn ? 'National Registry & Title Check' : 'Estudio Registral y Plano Catastrado',
                      isEn ? 'Municipal Zoning & Water Permits' : 'Uso de Suelo y Disponibilidad de Agua',
                      isEn ? 'Bank Financing & Closing Costs' : 'Financiamiento y Costos de Cierre',
                      isEn ? 'Architectural Feasibility Support' : 'Factibilidad con Berman Arquitectura',
                    ].map((item) => (
                      <div key={item} className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onSelectPost(featuredPost)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-bold hover:opacity-90 transition shadow-sm cursor-pointer"
                >
                  {isEn ? 'Read Full Guide' : 'Leer Guía Completa'}
                  <ArrowUpRight className="w-4 h-4" />
                </button>
                <a
                  href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                    `Hola ${settings?.agencyName || ''}, leí la guía "${featuredPost.title}" en su sitio web y deseo asesoría personalizada.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-emerald-500/60 hover:text-emerald-400 transition"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  {isEn ? 'Ask an Advisor' : 'Consultar con un Asesor'}
                </a>
              </div>
            </div>
          </article>

          {/* Columna Derecha: Ancla Berman Arquitectura (solo Berman) + Más Artículos */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {isBermanBrand && (
              <div className="rounded-2xl p-6 border border-[var(--accent-primary)]/35 bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-surface)] to-[var(--accent-primary)]/10 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/30">
                    <Compass className="w-3.5 h-3.5" />
                    Berman Arquitectura
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {isEn ? 'Sister Brand' : 'División de Proyectos'}
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-[var(--text-primary)] leading-snug">
                    {isEn
                      ? 'Buying Land or Planning to Build? Design & Develop with Berman Arquitectura'
                      : '¿Buscas Lote para Construir o Remodelar? Desarrolla tu Proyecto con Berman Arquitectura'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    {isEn
                      ? 'Before purchasing land or an investment property, our architecture division evaluates zoning coverage, topographic feasibility, custom architectural design, and construction planning.'
                      : 'Antes de comprar un terreno o propiedad de inversión, nuestra división especializada evalúa cobertura municipal, factibilidad constructiva, anteproyecto arquitectónico y diseño a la medida.'}
                  </p>
                </div>

                <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                  <li className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                    <span>{isEn ? 'Lot feasibility & municipal zoning analysis' : 'Factibilidad constructiva y análisis de uso de suelo'}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                    <span>{isEn ? 'Luxury residences, condos & commercial developments' : 'Diseño residencial, condominios y proyectos de inversión'}</span>
                  </li>
                </ul>

                <div className="pt-2">
                  <a
                    href={arquitecturaWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--accent-primary)]/40 text-xs font-bold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {isEn ? 'Consult Berman Arquitectura' : 'Solicitar Asesoría con Berman Arquitectura'}
                  </a>
                </div>
              </div>
            )}

            {/* Más Publicaciones del Blog */}
            {secondaryPosts.length > 0 && (
              <div className="rounded-2xl p-5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3.5 flex-1">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {isEn ? 'More Articles from Our Blog' : 'Más Guías de Nuestro Blog'}
                </div>

                <div className="space-y-3">
                  {secondaryPosts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPost(p)}
                      className="w-full text-left p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)]/50 transition group cursor-pointer"
                    >
                      <div className="text-[10px] font-bold uppercase text-[var(--accent-primary)] mb-0.5">
                        {p.category} • {p.readingTimeMin || 5} min
                      </div>
                      <div className="text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] flex items-center justify-between gap-2">
                        <span className="line-clamp-2">{p.title}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      </div>
                      {(p.metaDescription || p.subtitle) && (
                        <p className="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-2">
                          {p.metaDescription || p.subtitle}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
