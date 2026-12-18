import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Clock,
  Calendar,
  Share2,
  Check,
  MessageCircle,
  Compass,
  BookOpen,
  Building2,
  MapPin,
  ArrowUpRight,
} from 'lucide-react';
import { BlogPost, Property } from '../types';
import { useAgencySettings } from '../context/AgencySettingsContext';
import { useLanguage } from '../context/LanguageContext';
import { sendBlogTelemetry, BlogClickType } from '../services/siteTelemetryClient';

interface BlogArticleViewProps {
  post: BlogPost;
  allPosts: BlogPost[];
  properties: Property[];
  onClose: () => void;
  onSelectPost: (post: BlogPost) => void;
  onSelectProperty: (prop: Property) => void;
}

export const BlogArticleView: React.FC<BlogArticleViewProps> = ({
  post,
  allPosts,
  properties,
  onClose,
  onSelectPost,
  onSelectProperty,
}) => {
  const { settings } = useAgencySettings();
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [copied, setCopied] = useState(false);
  const articleRef = useRef<HTMLElement | null>(null);

  // Telemetría granular por artículo: visitantes únicos, tiempo real de lectura, profundidad de scroll y clics
  useEffect(() => {
    if (!post?.id && !post?.slug) return;
    let activeSecs = 0;
    let maxScrollPct = 0;
    let lastReportedScroll = 0;

    // 1. Registrar vista + visitante único al abrir el artículo
    sendBlogTelemetry({
      postId: post.id,
      slug: post.slug,
      title: post.title,
      isNewView: true,
      immediate: true,
    });

    const calcScrollPct = () => {
      const el = articleRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const total = Math.max(1, el.scrollHeight - window.innerHeight * 0.65);
        const passed = Math.max(0, -rect.top + window.innerHeight * 0.35);
        return Math.min(100, Math.max(0, Math.round((passed / total) * 100)));
      }
      const docTotal = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return Math.min(100, Math.max(0, Math.round((window.scrollY / docTotal) * 100)));
    };

    const onScroll = () => {
      const pct = calcScrollPct();
      if (pct > maxScrollPct) maxScrollPct = pct;
    };

    const flushProgress = (useBeacon = false) => {
      if (activeSecs >= 2 || maxScrollPct > lastReportedScroll) {
        const secsToSend = activeSecs;
        const scrollToSend = maxScrollPct;
        activeSecs = 0;
        if (scrollToSend > lastReportedScroll) lastReportedScroll = scrollToSend;
        sendBlogTelemetry({
          postId: post.id,
          slug: post.slug,
          title: post.title,
          readingSecondsDelta: secsToSend,
          maxScrollPct: scrollToSend,
          useBeacon,
        });
      }
    };

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        activeSecs += 2;
        const pct = calcScrollPct();
        if (pct > maxScrollPct) maxScrollPct = pct;
        if (activeSecs >= 8 || maxScrollPct >= lastReportedScroll + 20) {
          flushProgress(false);
        }
      }
    }, 2000);

    const onHide = () => flushProgress(true);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushProgress(true);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
      flushProgress(true);
    };
  }, [post.id, post.slug, post.title]);

  const trackArticleClick = (clickType: BlogClickType) => {
    sendBlogTelemetry({
      postId: post.id,
      slug: post.slug,
      title: post.title,
      clicksDelta: 1,
      clickType,
    });
  };

  const isBermanBrand =
    (typeof window !== 'undefined' && /bermanbienesraices|brokerflow-ber-3/i.test(window.location.hostname)) ||
    /berman/i.test(settings?.agencyName || '') ||
    /berman/i.test(settings?.customDomain || '');

  const cleanWhatsapp = (settings?.generalWhatsapp || '50670255586').replace(/\D/g, '');
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/blog/${encodeURIComponent(post.slug)}` : '';

  const relatedProps = (post.relatedPropertyIds || [])
    .map((id) => properties.find((p) => String(p.id) === String(id) || String(p.ref) === String(id)))
    .filter((p): p is Property => Boolean(p));

  const otherPosts = allPosts.filter((p) => p.id !== post.id && p.status === 'PUBLISHED').slice(0, 3);

  const handleCopy = () => {
    trackArticleClick('share');
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const waShareUrl = `https://wa.me/?text=${encodeURIComponent(`${post.title}\n${shareUrl}`)}`;
  const waConsultUrl = `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
    `Hola ${settings?.agencyName || ''}, leí el artículo "${post.title}" en su blog y deseo asesoría personalizada.`
  )}`;

  const formattedDate = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString(isEn ? 'en-US' : 'es-CR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] pb-20">
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-[var(--bg-main)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 sm:px-6 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {isEn ? 'Back to Properties & Home' : 'Volver al Catálogo y Portada'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold flex items-center gap-1.5 hover:border-[var(--accent-primary)] transition cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Compartir'}
            </button>
            <a
              href={waShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackArticleClick('share')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-600/30 transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          </div>
        </div>
      </div>

      {/* Article Container */}
      <article
        ref={articleRef}
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (target?.closest('a, button')) {
            // Clics en enlaces internos del cuerpo del artículo
            if (target.closest('.blog-article-content')) {
              trackArticleClick('other');
            }
          }
        }}
        className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-8"
      >
        {/* Header */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold uppercase tracking-wider bg-[var(--badge-tag-bg)] text-[var(--accent-primary)] border border-[var(--border-subtle)]">
              <BookOpen className="w-3.5 h-3.5" />
              {post.category}
            </span>
            {post.readingTimeMin && (
              <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <Clock className="w-3.5 h-3.5" />
                {post.readingTimeMin} min {isEn ? 'read' : 'de lectura'}
              </span>
            )}
            {formattedDate && (
              <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <Calendar className="w-3.5 h-3.5" />
                {formattedDate}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold leading-tight tracking-tight text-[var(--text-primary)]">
            {post.title}
          </h1>

          {post.subtitle && (
            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">{post.subtitle}</p>
          )}

          <div className="text-xs text-[var(--text-secondary)]">
            {isEn ? 'Published by' : 'Publicado por'}{' '}
            <strong className="text-[var(--text-primary)]">{post.authorName || settings?.agencyName}</strong>
          </div>
        </header>

        {/* Featured Image */}
        {post.featuredImage && (
          <div className="rounded-2xl overflow-hidden border border-[var(--border-subtle)] shadow-lg bg-slate-900">
            <img
              src={post.featuredImage}
              alt={post.featuredImageAlt || post.title}
              className="w-full max-h-[460px] object-cover"
            />
          </div>
        )}

        {/* Body Content */}
        <div
          className="blog-article-content text-[15px] sm:text-base leading-relaxed text-[var(--text-primary)] space-y-4 [&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-bold [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:text-[var(--accent-primary)] [&_h3]:text-lg [&_h3]:font-bold [&_h3]:mt-6 [&_h3]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-2 [&_a]:text-[var(--accent-primary)] [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-[var(--accent-primary)] [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-[var(--text-secondary)] [&_img]:rounded-xl [&_img]:my-4"
          dangerouslySetInnerHTML={{ __html: post.contentHtml }}
        />

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-4 border-t border-[var(--border-subtle)]">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* CTA Banner (Agency + Berman Arquitectura anchor on Berman) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
          <div className="p-6 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)] flex items-center gap-1.5">
              <Building2 className="w-4 h-4" />
              {settings?.agencyName || 'Asesoría Inmobiliaria'}
            </div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {isEn ? 'Need personalized real estate advice?' : '¿Quieres asesoría personalizada para comprar o invertir?'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isEn
                ? 'Talk directly with our advisors for verified listings, title checks, and financing options.'
                : 'Conversemos directo por WhatsApp para filtrar propiedades verificadas, estudio registral y opciones bancarias.'}
            </p>
            <a
              href={waConsultUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackArticleClick('whatsapp')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-bold hover:opacity-90 transition"
            >
              <MessageCircle className="w-4 h-4" />
              {isEn ? 'Chat on WhatsApp' : 'Consultar por WhatsApp'}
            </a>
          </div>

          {isBermanBrand && (
            <div className="p-6 rounded-2xl border border-sky-500/35 bg-sky-950/20 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <Compass className="w-4 h-4" />
                Berman Arquitectura
              </div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {isEn ? 'Planning to build or remodel?' : '¿Evalúas un lote o proyecto arquitectónico?'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {isEn
                  ? 'Our sister architecture division evaluates zoning, lot feasibility, and bespoke architectural design.'
                  : 'Nuestra división hermana Berman Arquitectura evalúa uso de suelo, factibilidad constructiva y diseño a la medida.'}
              </p>
              <a
                href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                  `Hola Berman Arquitectura, leí "${post.title}" en bermanbienesraices.com y quiero evaluar un proyecto arquitectónico.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackArticleClick('cta')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition"
              >
                <MessageCircle className="w-4 h-4" />
                Consultar Berman Arquitectura
              </a>
            </div>
          )}
        </div>

        {/* Related Properties */}
        {relatedProps.length > 0 && (
          <section className="pt-6 border-t border-[var(--border-subtle)] space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {isEn ? 'Recommended Properties' : 'Propiedades Recomendadas en Nuestro Catálogo'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedProps.map((prop) => (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => {
                    trackArticleClick('property');
                    onSelectProperty(prop);
                  }}
                  className="text-left rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] transition cursor-pointer group"
                >
                  <div className="h-36 overflow-hidden bg-slate-900">
                    <img
                      src={prop.imageUrl}
                      alt={prop.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3.5 space-y-1">
                    <div className="text-[10px] font-bold uppercase text-[var(--accent-primary)]">
                      {prop.operation} • {prop.ref}
                    </div>
                    <div className="text-xs font-bold text-[var(--text-primary)] line-clamp-2">{prop.title}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {prop.location}
                    </div>
                    <div className="text-sm font-bold text-emerald-400 pt-1">
                      ${Number(prop.operation === 'ALQUILER' ? prop.rentPriceUsd || prop.priceUsd : prop.priceUsd || 0).toLocaleString()} USD
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* More Articles */}
        {otherPosts.length > 0 && (
          <section className="pt-6 border-t border-[var(--border-subtle)] space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {isEn ? 'More Real Estate Guides' : 'Más Guías del Blog'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {otherPosts.map((other) => (
                <button
                  key={other.id}
                  type="button"
                  onClick={() => {
                    trackArticleClick('related_post');
                    onSelectPost(other);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-left p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] transition cursor-pointer space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-[var(--accent-primary)]">{other.category}</div>
                    <div className="text-xs font-bold text-[var(--text-primary)] line-clamp-2">{other.title}</div>
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--accent-primary)] flex items-center gap-1 pt-2">
                    Leer artículo <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
};
