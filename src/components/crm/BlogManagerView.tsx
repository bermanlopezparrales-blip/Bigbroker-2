import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Plus,
  Edit3,
  Trash2,
  Eye,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  Image as ImageIcon,
  Upload,
  Save,
  Send,
  ArrowLeft,
  Star,
  Globe,
  Building2,
  Loader2,
  Heading2,
  Heading3,
  Bold,
  List,
  ListOrdered,
  Link2,
  Quote,
  BarChart3,
} from 'lucide-react';
import { BlogPost, Property } from '../../types';
import { fetchSiteAnalyticsInsights } from '../../services/siteTelemetryClient';
import { BlogAnalyticsPanel } from './BlogAnalyticsPanel';

interface BlogManagerViewProps {
  properties: Property[];
  isHubSpotAvailable?: boolean;
  onShowToast?: (msg: string) => void;
}

const CATEGORIES = [
  'Guía de Inversión',
  'Arquitectura & Lotes',
  'Financiamiento & Legal',
  'Zonas & Mercado',
  'Consejos para Compradores',
  'Consejos para Propietarios',
  'Noticias Inmobiliarias',
];

async function compressFileToDataUrl(file: File, maxWidth = 1280, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas no disponible'));
        ctx.drawImage(img, 0, 0, w, h);
        const webp = canvas.toDataURL('image/webp', quality);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('No se pudo leer la imagen'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Error leyendo archivo'));
    reader.readAsDataURL(file);
  });
}

export const BlogManagerView: React.FC<BlogManagerViewProps> = ({
  properties,
  isHubSpotAvailable = false,
  onShowToast,
}) => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'articles' | 'analytics'>('articles');
  const [blogInsights, setBlogInsights] = useState<any>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadBlogInsights = async () => {
    setLoadingInsights(true);
    try {
      const data = await fetchSiteAnalyticsInsights();
      if (data?.blog) setBlogInsights(data.blog);
    } catch (_) {} finally {
      setLoadingInsights(false);
    }
  };

  // Editor state
  const [isEditing, setIsEditing] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiZone, setAiZone] = useState('Costa Rica');

  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [metaDescription, setMetaDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [featuredImage, setFeaturedImage] = useState('');
  const [featured, setFeatured] = useState(false);
  const [contentHtml, setContentHtml] = useState('');
  const [relatedPropertyIds, setRelatedPropertyIds] = useState<string[]>([]);
  const [syncToHubSpot, setSyncToHubSpot] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const featuredFileRef = useRef<HTMLInputElement | null>(null);
  const inlineFileRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    if (onShowToast) onShowToast(msg);
  };

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/blog/posts?includeDrafts=1');
      const data = await res.json();
      if (data?.success && Array.isArray(data.posts)) {
        setPosts(data.posts);
      }
    } catch (_) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
    loadBlogInsights();
  }, []);

  const openNewEditor = () => {
    setEditId(undefined);
    setTitle('');
    setSlug('');
    setSubtitle('');
    setCategory(CATEGORIES[0]);
    setMetaDescription('');
    setTagsText('');
    setFeaturedImage('');
    setFeatured(false);
    setContentHtml('<p>Escribe aquí la introducción de tu guía o artículo...</p>\n\n<h2>1. Primer punto clave</h2>\n<p>Desarrolla tus recomendaciones técnicas y prácticas para tus clientes.</p>');
    setRelatedPropertyIds([]);
    setSyncToHubSpot(isHubSpotAvailable);
    setPreviewMode(false);
    setIsEditing(true);
  };

  const openEditPost = (post: BlogPost) => {
    setEditId(post.id);
    setTitle(post.title || '');
    setSlug(post.slug || '');
    setSubtitle(post.subtitle || '');
    setCategory(post.category || CATEGORIES[0]);
    setMetaDescription(post.metaDescription || '');
    setTagsText((post.tags || []).join(', '));
    setFeaturedImage(post.featuredImage || '');
    setFeatured(Boolean(post.featured));
    setContentHtml(post.contentHtml || '');
    setRelatedPropertyIds(post.relatedPropertyIds || []);
    setSyncToHubSpot(false);
    setPreviewMode(false);
    setIsEditing(true);
  };

  const uploadCompressedBlogImage = async (file: File): Promise<string | null> => {
    setUploadingImg(true);
    try {
      const dataUrl = await compressFileToDataUrl(file);
      const res = await fetch('/api/upload/blog-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: dataUrl, name: file.name.replace(/\.[^.]+$/, '') }),
      });
      const data = await res.json();
      if (data?.success && data.url) {
        notify(`✅ Imagen optimizada (${data.sizeKb || 0} KB) subida con éxito.`);
        return data.url;
      }
      notify(data?.error || 'Error subiendo imagen.');
      return null;
    } catch (e: any) {
      notify(e?.message || 'Error procesando imagen.');
      return null;
    } finally {
      setUploadingImg(false);
    }
  };

  const handleFeaturedImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await uploadCompressedBlogImage(file);
    if (url) setFeaturedImage(url);
    e.target.value = '';
  };

  const handleInlineImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await uploadCompressedBlogImage(file);
    if (url) {
      insertSnippet(`\n<figure style="margin:20px 0;"><img src="${url}" alt="${title || 'Imagen del artículo'}" style="width:100%;border-radius:12px;" /></figure>\n`);
    }
    e.target.value = '';
  };

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContentHtml((prev) => `${prev}${snippet}`);
      return;
    }
    const start = el.selectionStart || contentHtml.length;
    const end = el.selectionEnd || contentHtml.length;
    const next = contentHtml.slice(0, start) + snippet + contentHtml.slice(end);
    setContentHtml(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 20);
  };

  const handleGenerateAiDraft = async () => {
    if (!aiTopic.trim()) {
      notify('Escribe un tema primero (ej: "Cómo comprar casa en condominio en Santa Ana").');
      return;
    }
    setAiBusy(true);
    try {
      const res = await fetch('/api/blog/ai-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: aiTopic.trim(), zone: aiZone.trim() || 'Costa Rica', category }),
      });
      const data = await res.json();
      if (data?.success && data.draft) {
        setTitle(data.draft.title || title);
        setSubtitle(data.draft.subtitle || '');
        setMetaDescription(data.draft.metaDescription || '');
        if (Array.isArray(data.draft.tags)) setTagsText(data.draft.tags.join(', '));
        setContentHtml(data.draft.contentHtml || contentHtml);
        notify('✨ Borrador SEO generado. Revísalo, agrega imágenes y publícalo.');
      } else {
        notify(data?.error || 'No se pudo generar el borrador.');
      }
    } catch (e: any) {
      notify(e?.message || 'Error generando borrador IA.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSavePost = async (targetStatus: 'DRAFT' | 'PUBLISHED') => {
    if (!title.trim()) {
      notify('El título del artículo es obligatorio.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/blog/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editId,
          title: title.trim(),
          slug: slug.trim() || undefined,
          subtitle: subtitle.trim() || undefined,
          category,
          metaDescription: metaDescription.trim(),
          tags: tagsText,
          featuredImage: featuredImage.trim(),
          featured,
          contentHtml,
          relatedPropertyIds,
          status: targetStatus,
          syncToHubSpot: targetStatus === 'PUBLISHED' && syncToHubSpot,
        }),
      });
      const data = await res.json();
      if (data?.success) {
        notify(
          targetStatus === 'PUBLISHED'
            ? '🚀 Artículo publicado en vivo en tu sitio web y sitemap SEO.'
            : '💾 Borrador guardado correctamente.'
        );
        await fetchPosts();
        setIsEditing(false);
      } else {
        notify(data?.error || 'Error guardando artículo.');
      }
    } catch (e: any) {
      notify(e?.message || 'Error de conexión al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePost = async (post: BlogPost) => {
    if (!window.confirm(`¿Eliminar permanentemente el artículo "${post.title}"?`)) return;
    try {
      const res = await fetch(`/api/blog/posts/${encodeURIComponent(post.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data?.success) {
        notify('🗑️ Artículo eliminado.');
        await fetchPosts();
      }
    } catch (_) {}
  };

  const copyPublicUrl = (post: BlogPost) => {
    const url = `${window.location.origin}/blog/${encodeURIComponent(post.slug)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(post.id);
    notify('🔗 Enlace copiado listo para compartir por WhatsApp o redes.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleRelatedProperty = (propId: string) => {
    setRelatedPropertyIds((prev) =>
      prev.includes(propId) ? prev.filter((id) => id !== propId) : prev.length < 3 ? [...prev, propId] : prev
    );
  };

  const filteredPosts = posts.filter((p) => (filterStatus === 'ALL' ? true : p.status === filterStatus));
  const publishedCount = posts.filter((p) => p.status === 'PUBLISHED').length;
  const totalViews = posts.reduce((acc, p) => acc + (Number(p.viewsCount) || 0), 0);

  if (isEditing) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {editId ? 'Editar Artículo del Blog' : 'Nuevo Artículo SEO'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Se publicará directamente en tu dominio propio bajo <code className="text-[var(--accent-primary)]">/blog/{slug || 'url-automatica'}</code>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode(!previewMode)}
              className="px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold flex items-center gap-1.5 hover:border-[var(--accent-primary)] transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              {previewMode ? 'Volver al Editor' : 'Vista Previa'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSavePost('DRAFT')}
              className="px-4 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Guardar Borrador
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSavePost('PUBLISHED')}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 transition cursor-pointer shadow"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Publicar en la Web
            </button>
          </div>
        </div>

        {/* Asistente IA para generar borrador rápido */}
        <div className="p-4 rounded-2xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/5 flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent-primary)] shrink-0">
            <Sparkles className="w-4 h-4" />
            Asistente Redactor IA:
          </div>
          <input
            type="text"
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder="Tema del artículo (ej: Cómo invertir en condominios en Escazú y Santa Ana)"
            className="flex-1 bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
          />
          <input
            type="text"
            value={aiZone}
            onChange={(e) => setAiZone(e.target.value)}
            placeholder="Zona (ej: Costa Rica)"
            className="w-full md:w-36 bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
          />
          <button
            type="button"
            disabled={aiBusy}
            onClick={handleGenerateAiDraft}
            className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50 transition cursor-pointer shrink-0"
          >
            {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Generar Borrador SEO
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Columna Principal: Contenido */}
          <div className="lg:col-span-8 space-y-4">
            <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                  Título del Artículo *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej: Guía para Comprar Casa en Condominio en Costa Rica"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-sm font-bold text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Subtítulo / Resumen corto
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Breve gancho de 1 línea para el lector"
                    className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Slug URL (opcional, se genera solo)
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="guia-comprar-casa-costa-rica"
                    className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
              </div>

              {/* Barra de herramientas del editor */}
              <div className="space-y-2 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Contenido del Artículo
                  </label>
                  {!previewMode && (
                    <div className="flex flex-wrap items-center gap-1">
                      <button type="button" onClick={() => insertSnippet('\n<h2>Subtítulo Principal</h2>\n')} className="p-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer" title="Título H2">
                        <Heading2 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => insertSnippet('\n<h3>Subtítulo Secundario</h3>\n')} className="p-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer" title="Título H3">
                        <Heading3 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => insertSnippet('<strong>texto destacado</strong>')} className="p-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer" title="Negrita">
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => insertSnippet('\n<ul>\n  <li>Punto clave 1</li>\n  <li>Punto clave 2</li>\n</ul>\n')} className="p-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer" title="Lista con viñetas">
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => insertSnippet('\n<ol>\n  <li>Paso 1</li>\n  <li>Paso 2</li>\n</ol>\n')} className="p-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer" title="Lista numerada">
                        <ListOrdered className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => insertSnippet('<a href="https://" target="_blank" rel="noopener noreferrer">Texto del enlace</a>')} className="p-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer" title="Insertar Enlace">
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => insertSnippet('\n<blockquote>Consejo clave de asesoría inmobiliaria...</blockquote>\n')} className="p-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer" title="Cita / Bloque destacado">
                        <Quote className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={uploadingImg}
                        onClick={() => inlineFileRef.current?.click()}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 text-[var(--accent-primary)] text-[11px] font-bold flex items-center gap-1 hover:bg-[var(--accent-primary)]/25 cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        + Imagen
                      </button>
                      <input ref={inlineFileRef} type="file" accept="image/*" className="hidden" onChange={handleInlineImageUpload} />
                    </div>
                  )}
                </div>

                {previewMode ? (
                  <div className="min-h-[340px] p-6 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] prose prose-invert max-w-none text-sm leading-relaxed space-y-3">
                    {featuredImage && (
                      <img src={featuredImage} alt={title} className="w-full h-56 object-cover rounded-xl mb-4" />
                    )}
                    <h1 className="text-xl font-bold text-[var(--text-primary)]">{title || 'Sin título'}</h1>
                    {subtitle && <p className="text-[var(--text-secondary)] italic">{subtitle}</p>}
                    <div dangerouslySetInnerHTML={{ __html: contentHtml }} />
                  </div>
                ) : (
                  <textarea
                    ref={textareaRef}
                    rows={15}
                    value={contentHtml}
                    onChange={(e) => setContentHtml(e.target.value)}
                    placeholder="Redacta tu artículo aquí (soporta HTML limpio: <p>, <h2>, <ul>, <li>, <img>)..."
                    className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl p-3.5 text-xs font-mono text-[var(--text-primary)] leading-relaxed outline-none focus:border-[var(--accent-primary)]"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Columna Derecha: Imagen Destacada, SEO y Propiedades Relacionadas */}
          <div className="lg:col-span-4 space-y-4">
            {/* Imagen Destacada */}
            <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                Imagen Destacada (Portada)
              </div>
              {featuredImage ? (
                <div className="relative rounded-xl overflow-hidden border border-[var(--border-subtle)]">
                  <img src={featuredImage} alt={title} className="w-full h-36 object-cover" />
                  <button
                    type="button"
                    onClick={() => setFeaturedImage('')}
                    className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-black/75 text-white text-[10px] font-bold hover:bg-rose-600 transition cursor-pointer"
                  >
                    Quitar
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => featuredFileRef.current?.click()}
                  className="h-32 rounded-xl border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--accent-primary)] flex flex-col items-center justify-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer transition"
                >
                  {uploadingImg ? <Loader2 className="w-5 h-5 animate-spin text-[var(--accent-primary)]" /> : <Upload className="w-5 h-5 text-[var(--accent-primary)]" />}
                  <span>Subir foto (se optimiza automáticamente)</span>
                </div>
              )}
              <input ref={featuredFileRef} type="file" accept="image/*" className="hidden" onChange={handleFeaturedImageUpload} />
              <input
                type="text"
                value={featuredImage}
                onChange={(e) => setFeaturedImage(e.target.value)}
                placeholder="O pegar URL de imagen (https://...)"
                className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            {/* Metadatos SEO */}
            <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
                Configuración SEO
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Categoría</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                  Meta Descripción Google ({metaDescription.length}/160)
                </label>
                <textarea
                  rows={3}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder="Resumen atractivo que aparecerá en Google y WhatsApp..."
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Etiquetas (separadas por coma)</label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Escazú, Lotes, Inversión, Costa Rica"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="rounded"
                />
                <Star className="w-3.5 h-3.5 text-amber-400" />
                Fijar como Artículo Destacado en portada
              </label>

              {isHubSpotAvailable && (
                <label className="flex items-center gap-2 text-xs text-orange-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={syncToHubSpot}
                    onChange={(e) => setSyncToHubSpot(e.target.checked)}
                    className="rounded"
                  />
                  Replicar también en HubSpot Blog al publicar
                </label>
              )}
            </div>

            {/* Propiedades Relacionadas (Gancho de Conversión) */}
            <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  Propiedades Relacionadas
                </span>
                <span className="text-[10px] text-[var(--accent-primary)]">{relatedPropertyIds.length}/3</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Se mostrarán como tarjetas interactivas al pie del artículo para convertir lectores en clientes.
              </p>
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {properties.slice(0, 30).map((p) => {
                  const selected = relatedPropertyIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleRelatedProperty(p.id)}
                      className={`w-full text-left px-2.5 py-2 rounded-xl border text-[11px] transition cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-main)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="truncate">[{p.ref}] {p.title}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & KPIs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--accent-primary)]" />
            Blog &amp; Artículos SEO (Dominio Propio)
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Redacta guías inmobiliarias con imágenes optimizadas, propiedades recomendadas e indexación automática en Google y Sitemap.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-[var(--bg-surface)] p-1 rounded-xl border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setViewMode('articles')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'articles'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Artículos ({posts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('analytics');
                loadBlogInsights();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'analytics'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Estadísticas & Gráficos
            </button>
          </div>
          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-bold hover:opacity-90 transition cursor-pointer shadow"
          >
            <Plus className="w-4 h-4" />
            Redactar Nuevo Artículo
          </button>
        </div>
      </div>

      {viewMode === 'analytics' ? (
        <BlogAnalyticsPanel
          blogData={blogInsights}
          loading={loadingInsights}
          onRefresh={loadBlogInsights}
        />
      ) : (
        <>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="text-[11px] text-[var(--text-secondary)] font-semibold">Artículos Publicados</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{publishedCount}</div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            {publishedCount > 0 ? 'Sección pública Blog activa en tu web' : 'Publica tu 1.er artículo para activar el Blog'}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="text-[11px] text-[var(--text-secondary)] font-semibold">Borradores</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{posts.length - publishedCount}</div>
          <div className="text-[11px] text-[var(--text-secondary)]">Privados hasta que decidas publicarlos</div>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="text-[11px] text-[var(--text-secondary)] font-semibold">Lecturas Acumuladas</div>
          <div className="text-2xl font-bold text-[var(--accent-primary)] mt-1">{totalViews}</div>
          <div className="text-[11px] text-[var(--text-secondary)]">Indexado en /sitemap.xml y OpenGraph</div>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2">
        {(['ALL', 'PUBLISHED', 'DRAFT'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              filterStatus === st
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] border-[var(--accent-primary)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            {st === 'ALL' ? `Todos (${posts.length})` : st === 'PUBLISHED' ? `Publicados (${publishedCount})` : `Borradores (${posts.length - publishedCount})`}
          </button>
        ))}
      </div>

      {/* Posts List */}
      {loading ? (
        <div className="py-12 text-center text-xs text-[var(--text-secondary)]">Cargando artículos...</div>
      ) : filteredPosts.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center space-y-3">
          <BookOpen className="w-8 h-8 text-[var(--accent-primary)] mx-auto opacity-70" />
          <div className="text-sm font-bold text-[var(--text-primary)]">Aún no hay artículos en esta vista</div>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            Crea tu primera guía inmobiliaria con imágenes y nuestro Asistente IA para activar automáticamente el Blog SEO en tu sitio web.
          </p>
          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear Primer Artículo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPosts.map((post) => (
            <div
              key={post.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col"
            >
              {post.featuredImage && (
                <div className="h-36 overflow-hidden relative bg-slate-900">
                  <img src={post.featuredImage} alt={post.title} className="w-full h-full object-cover" />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        post.status === 'PUBLISHED'
                          ? 'bg-emerald-500 text-black'
                          : 'bg-amber-500 text-black'
                      }`}
                    >
                      {post.status === 'PUBLISHED' ? 'Publicado' : 'Borrador'}
                    </span>
                    {post.featured && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37] text-black">
                        ★ Destacado
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--accent-primary)]">{post.category}</span>
                    <span>{post.viewsCount || 0} lecturas • {post.readingTimeMin || 5} min</span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)] line-clamp-2">{post.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{post.metaDescription || post.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => openEditPost(post)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs font-semibold hover:border-[var(--accent-primary)] flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  {post.status === 'PUBLISHED' && (
                    <>
                      <a
                        href={`/blog/${encodeURIComponent(post.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1 hover:bg-emerald-500/25"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Ver en Web
                      </a>
                      <button
                        type="button"
                        onClick={() => copyPublicUrl(post)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs font-semibold flex items-center gap-1 hover:border-[var(--accent-primary)] cursor-pointer"
                      >
                        {copiedId === post.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        Copiar Link
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeletePost(post)}
                    className="ml-auto p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                    title="Eliminar artículo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
        </>
      )}
    </div>
  );
};
