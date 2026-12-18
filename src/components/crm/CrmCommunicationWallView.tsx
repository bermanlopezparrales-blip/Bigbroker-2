import React, { useEffect, useMemo, useState } from 'react';
import {
  MessageSquare,
  Bell,
  Plus,
  Search,
  Pin,
  Trash2,
  Send,
  Building2,
  Home,
  Factory,
  Store,
  Trees,
  KeyRound,
  Megaphone,
  Briefcase,
  MapPin,
  Filter,
  RefreshCw,
  ExternalLink,
  Share2,
  Clock,
  Calendar,
  User,
  Link2,
  X,
  MessageCircle,
  Globe,
  Star,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  Property,
  WallScope,
  WallChannelId,
  WallPost,
  WallPostStatus,
  WallPostType,
  WallPropertyAttachment,
  AgencyNewsItem,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';
import { isTitularUser } from '../../utils/crmPermissions';
import { generateWhatsAppShareData } from '../../utils/propertyHtmlGenerator';
import { buildWhatsAppUrl } from '../../utils/phoneUtils';
import { NETWORK_COUNTRIES, getNetworkCountryByCode } from '../../utils/networkCountries';

interface DecoratedWallComment {
  id: string;
  authorId: string;
  authorEmail: string;
  authorName: string;
  authorPhone?: string;
  authorPhotoUrl?: string;
  authorRole?: 'TITULAR' | 'ASESOR';
  originInstanceKey?: string;
  originAgencyName?: string;
  countryCode?: string;
  content: string;
  attachedProperty?: WallPropertyAttachment;
  externalLink?: string;
  createdAt: string;
  canModerate?: boolean;
}

interface DecoratedWallPost extends Omit<WallPost, 'comments'> {
  canModerate?: boolean;
  canPin?: boolean;
  comments: DecoratedWallComment[];
}

interface WallMeta {
  instanceKey: string;
  agencyName: string;
  countryCode: string;
  countryName: string;
  networkEnabled: boolean;
  hubMode: 'supabase' | 'local_shared';
}

interface CrmCommunicationWallViewProps {
  properties: Property[];
  onOpenPropertyInCrm?: (propertyId: string) => void;
  onPropertyNewsToggled?: (propertyId: string, visible: boolean) => void;
  onNotify?: (msg: string) => void;
}

const CHANNELS: {
  id: WallChannelId;
  label: string;
  short: string;
  icon: React.ElementType;
  accent: string;
}[] = [
  { id: 'GENERAL', label: 'Muro General', short: 'General', icon: MessageSquare, accent: 'text-[#D4AF37]' },
  { id: 'RESIDENCIAL', label: 'Residencial', short: 'Residencial', icon: Home, accent: 'text-emerald-400' },
  { id: 'INDUSTRIAL', label: 'Industrial', short: 'Industrial', icon: Factory, accent: 'text-amber-400' },
  { id: 'COMERCIAL', label: 'Comercial', short: 'Comercial', icon: Store, accent: 'text-sky-400' },
  { id: 'LOTES', label: 'Lotes & Terrenos', short: 'Lotes', icon: Trees, accent: 'text-lime-400' },
  { id: 'ALQUILERES', label: 'Alquileres', short: 'Alquileres', icon: KeyRound, accent: 'text-purple-400' },
];

const POST_TYPES: { id: WallPostType; label: string; badge: string; icon: React.ElementType }[] = [
  { id: 'SOLICITUD', label: 'Solicitud de Propiedad', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/35', icon: Search },
  { id: 'PROPIEDAD', label: 'Compartir Propiedad', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', icon: Building2 },
  { id: 'COMUNICADO', label: 'Comunicado', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/35', icon: Megaphone },
  { id: 'PROCESO_NEGOCIO', label: 'Proceso / Negocio', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/35', icon: Briefcase },
];

const PROPERTY_TYPE_OPTIONS = [
  'Casa',
  'Apartamento',
  'Lote',
  'Bodega / Industrial',
  'Local Comercial',
  'Oficina',
  'Edificio Comercial',
  'Finca',
];

function formatDateTime(iso: string): { dayLabel: string; dayKey: string; timeLabel: string } {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { dayLabel: 'Reciente', dayKey: '0000-00-00', timeLabel: '' };
  const now = new Date();
  const toKey = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  const dayKey = toKey(d);
  const todayKey = toKey(now);
  const yesterday = new Date(now.getTime() - 86400000);
  const yesterdayKey = toKey(yesterday);

  let dayLabel = d.toLocaleDateString('es-CR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
  dayLabel = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
  if (dayKey === todayKey) dayLabel = `Hoy • ${d.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' })}`;
  else if (dayKey === yesterdayKey) dayLabel = `Ayer • ${d.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' })}`;

  const timeLabel = d.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' });
  return { dayLabel, dayKey, timeLabel };
}

function formatPriceShort(att?: WallPropertyAttachment): string {
  if (!att) return '';
  if (att.operation === 'ALQUILER' && att.rentPriceUsd) {
    return `$${Number(att.rentPriceUsd).toLocaleString()} /mes`;
  }
  if (att.currencyPrimary === 'CRC' && att.priceCrc) {
    return `₡${Number(att.priceCrc).toLocaleString()}`;
  }
  if (att.priceUsd && att.priceUsd > 0) {
    return `$${Number(att.priceUsd).toLocaleString()} USD`;
  }
  return 'Consultar precio';
}

export const CrmCommunicationWallView: React.FC<CrmCommunicationWallViewProps> = ({
  properties,
  onOpenPropertyInCrm,
  onPropertyNewsToggled,
  onNotify,
}) => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = useMemo(() => getActiveAdvisor(user, settings), [user, settings]);
  const isTitular = useMemo(() => isTitularUser(user, settings), [user, settings]);

  // Alcance del muro: Interno (mi agencia) vs Red Internacional (todas las agencias/países)
  const [wallScope, setWallScope] = useState<WallScope>('INTERNO');
  const [activeView, setActiveView] = useState<WallChannelId | 'NOVEDADES'>('GENERAL');

  const [meta, setMeta] = useState<WallMeta>({
    instanceKey: '',
    agencyName: settings?.agencyName || 'Mi Agencia',
    countryCode: 'CR',
    countryName: 'Costa Rica',
    networkEnabled: true,
    hubMode: 'local_shared',
  });
  const [posts, setPosts] = useState<DecoratedWallPost[]>([]);
  const [channelCounts, setChannelCounts] = useState<Record<string, number>>({});
  const [news, setNews] = useState<AgencyNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Curaduría de Novedades (Exclusivo Asesor Maestro)
  const [curateNewsOpen, setCurateNewsOpen] = useState(false);
  const [curateSearch, setCurateSearch] = useState('');
  const [togglingPropId, setTogglingPropId] = useState<string | null>(null);
  const [localNewsVisibilityMap, setLocalNewsVisibilityMap] = useState<Record<string, boolean>>({});

  // Filtros del Muro
  const [searchText, setSearchText] = useState('');
  const [filterCountry, setFilterCountry] = useState<string>('ALL');
  const [filterAgency, setFilterAgency] = useState<string>('todas');
  const [filterAdvisor, setFilterAdvisor] = useState('todos');
  const [filterZone, setFilterZone] = useState('');
  const [filterPropertyType, setFilterPropertyType] = useState('todos');
  const [filterPostType, setFilterPostType] = useState<'ALL' | WallPostType>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | WallPostStatus>('ALL');

  // Filtros de Novedades (100% privadas por instancia)
  const [newsKindFilter, setNewsKindFilter] = useState<'ALL' | 'PROPIEDAD_NUEVA' | 'COMUNICADO'>('ALL');
  const [newsAdvisorFilter, setNewsAdvisorFilter] = useState('todos');
  const [newsDaysFilter, setNewsDaysFilter] = useState<number>(30);

  // Compositor de nueva publicación
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftScope, setDraftScope] = useState<WallScope>('INTERNO');
  const [draftChannel, setDraftChannel] = useState<WallChannelId>('GENERAL');
  const [draftPostType, setDraftPostType] = useState<WallPostType>('SOLICITUD');
  const [draftCountryCode, setDraftCountryCode] = useState<string>('CR');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftZone, setDraftZone] = useState('');
  const [draftPropType, setDraftPropType] = useState('');
  const [draftOperation, setDraftOperation] = useState<'VENTA' | 'ALQUILER' | 'AMBAS'>('VENTA');
  const [draftBudget, setDraftBudget] = useState('');
  const [draftExternalLink, setDraftExternalLink] = useState('');
  const [draftAttachedPropId, setDraftAttachedPropId] = useState('');
  const [draftPinned, setDraftPinned] = useState(false);

  // Comentarios por publicación
  const [commentTextByPost, setCommentTextByPost] = useState<Record<string, string>>({});
  const [commentPropByPost, setCommentPropByPost] = useState<Record<string, string>>({});
  const [commentLinkByPost, setCommentLinkByPost] = useState<Record<string, string>>({});
  const [openCommentExtras, setOpenCommentExtras] = useState<Record<string, boolean>>({});
  const [sendingCommentFor, setSendingCommentFor] = useState<string | null>(null);

  const notify = (msg: string) => {
    if (onNotify) onNotify(msg);
  };

  useEffect(() => {
    const map: Record<string, boolean> = {};
    properties.forEach((p) => {
      if (p?.id) map[p.id] = Boolean(p.mostrarEnNovedades);
    });
    setLocalNewsVisibilityMap(map);
  }, [properties]);

  const agencyFilterOptions = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => {
      if (p.originAgencyName) set.add(p.originAgencyName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [posts]);

  const advisorFilterOptions = useMemo(() => {
    const names = new Set<string>();
    if (wallScope === 'INTERNO') {
      (settings?.agents || []).forEach((a) => {
        if (a?.name) names.add(a.name.trim());
      });
    }
    posts.forEach((p) => {
      if (p.authorName) names.add(p.authorName.trim());
    });
    news.forEach((n) => {
      if (n.advisorName) names.add(n.advisorName.trim());
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [settings?.agents, posts, news, wallScope]);

  const fetchAll = async (targetScope: WallScope = wallScope) => {
    setLoading(true);
    try {
      const [metaRes, postsRes, newsRes] = await Promise.all([
        fetch('/api/wall/meta'),
        fetch(`/api/wall/posts?scope=${encodeURIComponent(targetScope)}`),
        fetch('/api/news'),
      ]);
      if (metaRes.ok) {
        const md = await metaRes.json();
        if (md.success) {
          setMeta({
            instanceKey: md.instanceKey || '',
            agencyName: md.agencyName || settings?.agencyName || 'Mi Agencia',
            countryCode: md.countryCode || 'CR',
            countryName: md.countryName || 'Costa Rica',
            networkEnabled: md.networkEnabled !== false,
            hubMode: md.hubMode === 'supabase' ? 'supabase' : 'local_shared',
          });
        }
      }
      if (postsRes.ok) {
        const d = await postsRes.json();
        if (d.success) {
          setPosts(Array.isArray(d.posts) ? d.posts : []);
          setChannelCounts(d.channelCounts || {});
        }
      }
      if (newsRes.ok) {
        const d = await newsRes.json();
        if (d.success) {
          setNews(Array.isArray(d.news) ? d.news : []);
        }
      }
    } catch (err) {
      console.warn('Error cargando Muro y Novedades:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll(wallScope);
    const timer = setInterval(() => fetchAll(wallScope), 20000);
    return () => clearInterval(timer);
  }, [wallScope]);

  const handleOpenComposer = (defaultType?: WallPostType) => {
    const ch: WallChannelId = activeView === 'NOVEDADES' ? 'GENERAL' : activeView;
    setDraftScope(wallScope);
    setDraftChannel(ch);
    setDraftCountryCode(meta.countryCode || 'CR');
    if (defaultType) setDraftPostType(defaultType);
    else if (ch === 'ALQUILERES') {
      setDraftPostType('SOLICITUD');
      setDraftOperation('ALQUILER');
    } else if (ch === 'GENERAL' && wallScope === 'INTERNO') {
      setDraftPostType('COMUNICADO');
    } else {
      setDraftPostType('SOLICITUD');
    }
    setComposerOpen(true);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftContent.trim() && !draftTitle.trim() && !draftAttachedPropId && !draftExternalLink.trim()) {
      notify('Escriba un mensaje o adjunte una propiedad para publicar.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/wall/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: draftScope,
          channel: draftChannel,
          postType: draftPostType,
          countryCode: draftCountryCode,
          title: draftTitle.trim(),
          content: draftContent.trim(),
          zone: draftZone.trim(),
          propertyType: draftPropType,
          operation: draftOperation,
          budgetText: draftBudget.trim(),
          externalLink: draftExternalLink.trim(),
          attachedPropertyId: draftAttachedPropId || undefined,
          pinned: isTitular ? draftPinned : false,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data?.error || 'No se pudo publicar en el muro.');
        return;
      }
      setDraftTitle('');
      setDraftContent('');
      setDraftZone('');
      setDraftPropType('');
      setDraftBudget('');
      setDraftExternalLink('');
      setDraftAttachedPropId('');
      setDraftPinned(false);
      setComposerOpen(false);
      if (wallScope !== draftScope) setWallScope(draftScope);
      if (activeView !== draftChannel && activeView !== 'NOVEDADES') setActiveView(draftChannel);
      notify(
        draftScope === 'RED_AGENCIAS'
          ? '🌐 Publicación compartida en la Red Internacional de Agencias.'
          : draftPostType === 'COMUNICADO'
          ? '📢 Comunicado interno publicado en el Muro y en Novedades de tu agencia.'
          : '✅ Publicación creada en el Muro Interno de tu agencia.'
      );
      await fetchAll(draftScope);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComment = async (postId: string) => {
    const content = (commentTextByPost[postId] || '').trim();
    const attachedPropertyId = commentPropByPost[postId] || '';
    const externalLink = (commentLinkByPost[postId] || '').trim();
    if (!content && !attachedPropertyId && !externalLink) return;

    setSendingCommentFor(postId);
    try {
      const res = await fetch(`/api/wall/posts/${encodeURIComponent(postId)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: wallScope,
          content,
          attachedPropertyId: attachedPropertyId || undefined,
          externalLink,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data?.error || 'No se pudo agregar el comentario.');
        return;
      }
      setCommentTextByPost((p) => ({ ...p, [postId]: '' }));
      setCommentPropByPost((p) => ({ ...p, [postId]: '' }));
      setCommentLinkByPost((p) => ({ ...p, [postId]: '' }));
      setOpenCommentExtras((p) => ({ ...p, [postId]: false }));
      setPosts((prev) => prev.map((p) => (p.id === postId ? data.post : p)));
    } finally {
      setSendingCommentFor(null);
    }
  };

  const handleChangeStatus = async (post: DecoratedWallPost, status: WallPostStatus) => {
    const res = await fetch(`/api/wall/posts/${encodeURIComponent(post.id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: post.scope || wallScope, status }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      notify(data?.error || 'No tiene permisos para cambiar el estado.');
      return;
    }
    setPosts((prev) => prev.map((p) => (p.id === post.id ? data.post : p)));
    notify(`Estado actualizado a ${status.replace('_', ' ')}.`);
  };

  const handleTogglePin = async (post: DecoratedWallPost) => {
    const res = await fetch(`/api/wall/posts/${encodeURIComponent(post.id)}/pin`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: post.scope || wallScope, pinned: !post.pinned }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      notify(data?.error || 'Solo el Asesor Titular puede fijar publicaciones.');
      return;
    }
    await fetchAll(wallScope);
    notify(data.post?.pinned ? '📌 Publicación fijada arriba del muro.' : 'Publicación desfijada.');
  };

  const handleDeletePost = async (post: DecoratedWallPost) => {
    if (!window.confirm('¿Desea eliminar esta publicación del muro?')) return;
    const sc = post.scope || wallScope;
    const res = await fetch(
      `/api/wall/posts/${encodeURIComponent(post.id)}?scope=${encodeURIComponent(sc)}`,
      { method: 'DELETE' }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      notify(data?.error || 'Solo el autor o el Asesor Titular pueden eliminar esta publicación.');
      return;
    }
    notify('Publicación eliminada.');
    await fetchAll(wallScope);
  };

  const handleDeleteComment = async (post: DecoratedWallPost, commentId: string) => {
    if (!window.confirm('¿Eliminar este comentario?')) return;
    const sc = post.scope || wallScope;
    const res = await fetch(
      `/api/wall/posts/${encodeURIComponent(post.id)}/comments/${encodeURIComponent(commentId)}?scope=${encodeURIComponent(sc)}`,
      { method: 'DELETE' }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      notify(data?.error || 'Solo el autor o el Asesor Titular pueden eliminar este comentario.');
      return;
    }
    setPosts((prev) => prev.map((p) => (p.id === post.id ? data.post : p)));
  };

  const handleTogglePropertyInNews = async (prop: Property, visible: boolean) => {
    setTogglingPropId(prop.id);
    try {
      const res = await fetch(`/api/properties/${encodeURIComponent(prop.id)}/toggle-news`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visible }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data?.error || 'Solo el Asesor Maestro puede administrar Novedades.');
        return;
      }
      setLocalNewsVisibilityMap((prev) => ({ ...prev, [prop.id]: visible }));
      if (onPropertyNewsToggled) onPropertyNewsToggled(prop.id, visible);
      notify(
        visible
          ? `⭐ ${prop.ref || prop.title} ahora se muestra en Novedades de tu agencia.`
          : `${prop.ref || prop.title} ocultada de Novedades.`
      );
      await fetchAll(wallScope);
    } finally {
      setTogglingPropId(null);
    }
  };

  const handleSharePropertyWithMyContact = (att: WallPropertyAttachment) => {
    const fullProp = properties.find((p) => String(p.id) === String(att.propertyId));
    const propPayload: Property =
      fullProp ||
      ({
        id: att.propertyId,
        ref: att.ref || att.propertyId,
        title: att.title,
        location: att.location || 'Costa Rica',
        category: (att.category as any) || 'Casa',
        operation: (att.operation as any) || 'VENTA',
        priceUsd: att.priceUsd || 0,
        priceCrc: att.priceCrc,
        rentPriceUsd: att.rentPriceUsd,
        currencyPrimary: att.currencyPrimary || 'USD',
        imageUrl: att.imageUrl || '',
      } as Property);

    const share = generateWhatsAppShareData(propPayload, 'branded', undefined, {
      agencyName: settings?.agencyName,
      advisorId: activeAdvisor.id,
      advisorName: activeAdvisor.name,
      advisorPhone: activeAdvisor.phoneWhatsapp || activeAdvisor.phone,
      customDomain: settings?.customDomain,
    });
    if (share.waUrl) {
      window.open(share.waUrl, '_blank', 'noopener,noreferrer');
      notify(`📲 Ficha ${att.ref || att.title} lista en WhatsApp con tu contacto (${activeAdvisor.name}).`);
    }
  };

  const filteredPosts = useMemo(() => {
    const q = searchText.toLowerCase().trim();
    const z = filterZone.toLowerCase().trim();
    return posts.filter((p) => {
      if (activeView !== 'NOVEDADES' && p.channel !== activeView) return false;
      if (wallScope === 'RED_AGENCIAS' && filterCountry !== 'ALL') {
        if (String(p.countryCode || 'CR').toUpperCase() !== filterCountry) return false;
      }
      if (wallScope === 'RED_AGENCIAS' && filterAgency !== 'todas') {
        if (String(p.originAgencyName || '').toLowerCase().trim() !== filterAgency.toLowerCase().trim()) return false;
      }
      if (filterAdvisor !== 'todos' && p.authorName.toLowerCase().trim() !== filterAdvisor.toLowerCase().trim()) {
        return false;
      }
      if (z) {
        const hayZ = `${p.zone || ''} ${p.title || ''} ${p.content || ''} ${p.attachedProperty?.location || ''}`.toLowerCase();
        if (!hayZ.includes(z)) return false;
      }
      if (filterPropertyType !== 'todos') {
        const hayT = `${p.propertyType || ''} ${p.attachedProperty?.category || ''} ${p.title || ''}`.toLowerCase();
        if (!hayT.includes(filterPropertyType.toLowerCase())) return false;
      }
      if (filterPostType !== 'ALL' && p.postType !== filterPostType) return false;
      if (filterStatus !== 'ALL' && p.status !== filterStatus) return false;
      if (q) {
        const commentsText = (p.comments || []).map((c) => `${c.authorName} ${c.content}`).join(' ');
        const hay = `${p.title || ''} ${p.content || ''} ${p.zone || ''} ${p.propertyType || ''} ${p.budgetText || ''} ${p.authorName} ${p.originAgencyName || ''} ${p.countryName || ''} ${p.attachedProperty?.ref || ''} ${p.attachedProperty?.title || ''} ${commentsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    posts,
    activeView,
    wallScope,
    filterCountry,
    filterAgency,
    filterAdvisor,
    filterZone,
    filterPropertyType,
    filterPostType,
    filterStatus,
    searchText,
  ]);

  const filteredNews = useMemo(() => {
    const cutoff = newsDaysFilter > 0 ? Date.now() - newsDaysFilter * 86400000 : 0;
    return news.filter((n) => {
      if (newsKindFilter !== 'ALL' && n.kind !== newsKindFilter) return false;
      if (newsAdvisorFilter !== 'todos' && n.advisorName.toLowerCase().trim() !== newsAdvisorFilter.toLowerCase().trim()) {
        return false;
      }
      if (cutoff > 0 && new Date(n.createdAt).getTime() < cutoff) return false;
      return true;
    });
  }, [news, newsKindFilter, newsAdvisorFilter, newsDaysFilter]);

  const groupedNewsByDay = useMemo(() => {
    const groups: { dayKey: string; dayLabel: string; items: AgencyNewsItem[] }[] = [];
    const map = new Map<string, { dayKey: string; dayLabel: string; items: AgencyNewsItem[] }>();
    for (const item of filteredNews) {
      const { dayKey, dayLabel } = formatDateTime(item.createdAt);
      let g = map.get(dayKey);
      if (!g) {
        g = { dayKey, dayLabel, items: [] };
        map.set(dayKey, g);
        groups.push(g);
      }
      g.items.push(item);
    }
    return groups;
  }, [filteredNews]);

  const curatableProperties = useMemo(() => {
    const q = curateSearch.toLowerCase().trim();
    return properties.filter((p) => {
      if (!p?.id) return false;
      if (!q) return true;
      const hay = `${p.ref || ''} ${p.title || ''} ${p.location || ''} ${p.asesorNombre || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [properties, curateSearch]);

  const renderAttachedPropertyCard = (att: WallPropertyAttachment, compact = false, authorPhone?: string) => {
    const isExternalAgency =
      Boolean(att.originInstanceKey) && Boolean(meta.instanceKey) && att.originInstanceKey !== meta.instanceKey;

    return (
      <div
        className={`rounded-xl border overflow-hidden flex ${compact ? 'flex-col sm:flex-row' : 'flex-col sm:flex-row'} gap-3 p-2.5`}
        style={{
          backgroundColor: 'var(--bg-main)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {att.imageUrl && (
          <div
            className={`${compact ? 'w-full sm:w-24 h-28 sm:h-20' : 'w-full sm:w-32 h-32 sm:h-24'} rounded-lg overflow-hidden bg-black/30 shrink-0 flex items-center justify-center`}
          >
            <img src={att.imageUrl} alt={att.title} className="w-full h-full object-contain" />
          </div>
        )}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {att.ref && (
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/30">
                  {att.ref}
                </span>
              )}
              {att.category && (
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {att.category}
                </span>
              )}
              {isExternalAgency && att.originAgencyName && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 font-semibold">
                  🏢 {att.originAgencyName}
                </span>
              )}
              <span className="text-xs font-bold text-emerald-400 ml-auto">{formatPriceShort(att)}</span>
            </div>
            <div className="text-xs font-bold mt-1 line-clamp-1" style={{ color: 'var(--text-primary)' }}>
              {att.title}
            </div>
            {att.location && (
              <div className="text-[11px] flex items-center gap-1 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                <MapPin className="w-3 h-3 text-[#D4AF37] shrink-0" />
                <span className="truncate">{att.location}</span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {isExternalAgency ? (
              <>
                {att.publicShareUrl && (
                  <a
                    href={att.publicShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-600 hover:bg-sky-500 text-white transition"
                    title="Abrir ficha de colegaje sin marca de la agencia origen"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Ver Ficha Colegaje
                  </a>
                )}
                {authorPhone && (
                  <a
                    href={buildWhatsAppUrl(
                      authorPhone,
                      `Hola ${att.advisorName || 'Colega'}, soy ${activeAdvisor.name} de ${meta.agencyName}. Vi tu propiedad ${att.ref || att.title} en la Red de Agencias y me gustaría coordinar co-corretaje.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition"
                  >
                    <MessageCircle className="w-3 h-3" />
                    Coordinar Co-Corretaje
                  </a>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSharePropertyWithMyContact(att)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer transition"
                  title="Enviar ficha oficial por WhatsApp mostrando TU nombre y teléfono"
                >
                  <Share2 className="w-3 h-3" />
                  Compartir con mi contacto
                </button>
                {onOpenPropertyInCrm && (
                  <button
                    type="button"
                    onClick={() => onOpenPropertyInCrm(att.propertyId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer hover:opacity-85 transition"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <ExternalLink className="w-3 h-3" />
                    Ver Ficha CRM
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderNewsPanel = (isFullPage: boolean) => (
    <div
      className="rounded-2xl border p-4 space-y-3.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Novedades de {meta.agencyName}
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Privado de tu instancia • Propiedades destacadas por el Asesor Maestro
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {isTitular && (
            <button
              type="button"
              onClick={() => setCurateNewsOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 cursor-pointer transition"
              title="Elegir qué propiedades de tu agencia se muestran en Novedades"
            >
              <SlidersHorizontal className="w-3 h-3" />
              {curateNewsOpen ? 'Cerrar Gestión' : 'Gestionar'}
            </button>
          )}
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold">
            {filteredNews.length}
          </span>
        </div>
      </div>

      {/* Panel de Curaduría de Novedades (EXCLUSIVO Asesor Maestro) */}
      {isTitular && curateNewsOpen && (
        <div
          className="rounded-xl p-3 border space-y-2.5"
          style={{ backgroundColor: 'var(--bg-main)', borderColor: 'rgba(245,158,11,0.4)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
              <Star className="w-3.5 h-3.5" />
              Seleccionar Propiedades Visibles en Novedades
            </span>
          </div>
          <input
            type="text"
            value={curateSearch}
            onChange={(e) => setCurateSearch(e.target.value)}
            placeholder="Buscar propiedad por REF, título o zona..."
            className="w-full px-2.5 py-1.5 rounded-lg text-xs border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {curatableProperties.slice(0, 40).map((p) => {
              const isVisible = Boolean(localNewsVisibilityMap[p.id]);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg border text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                      {p.ref ? `[${p.ref}] ` : ''}
                      {p.title}
                    </div>
                    <div className="text-[10px] truncate" style={{ color: 'var(--text-secondary)' }}>
                      {p.location} • {p.asesorNombre || 'Sin asesor'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingPropId === p.id}
                    onClick={() => handleTogglePropertyInNews(p, !isVisible)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border shrink-0 cursor-pointer transition ${
                      isVisible
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-rose-500/20 hover:text-rose-300'
                        : 'bg-white/5 text-white/70 border-white/15 hover:bg-amber-500/20 hover:text-amber-300'
                    }`}
                  >
                    {togglingPropId === p.id ? '...' : isVisible ? '✓ Visible' : 'Oculta'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filtros de Novedades */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          value={newsKindFilter}
          onChange={(e) => setNewsKindFilter(e.target.value as any)}
          className="px-2.5 py-1.5 rounded-xl text-xs border"
          style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
        >
          <option value="ALL">Todo (Props + Comunicados)</option>
          <option value="PROPIEDAD_NUEVA">Solo Propiedades</option>
          <option value="COMUNICADO">Solo Comunicados</option>
        </select>

        <select
          value={newsAdvisorFilter}
          onChange={(e) => setNewsAdvisorFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl text-xs border"
          style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
        >
          <option value="todos">Corredor: Todos</option>
          {advisorFilterOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <select
          value={newsDaysFilter}
          onChange={(e) => setNewsDaysFilter(Number(e.target.value))}
          className="px-2.5 py-1.5 rounded-xl text-xs border"
          style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
        >
          <option value={1}>Últimas 24 horas</option>
          <option value={7}>Últimos 7 días</option>
          <option value={30}>Últimos 30 días</option>
          <option value={0}>Todo el historial</option>
        </select>
      </div>

      {/* Feed Cronológico Agrupado por Día */}
      <div className={`space-y-4 ${isFullPage ? '' : 'max-h-[760px] overflow-y-auto pr-1'}`}>
        {groupedNewsByDay.length === 0 ? (
          <div className="py-10 text-center text-xs space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
            <div>No hay novedades publicadas para este filtro.</div>
            {isTitular && (
              <div className="text-[11px] text-amber-400/90">
                Usa <strong>Gestionar</strong> arriba o el botón <strong>Mostrar en Novedades</strong> en Captaciones Activas para destacar propiedades aquí.
              </div>
            )}
          </div>
        ) : (
          groupedNewsByDay.map((group) => (
            <div key={group.dayKey} className="space-y-2.5">
              <div className="flex items-center gap-2 sticky top-0 py-1 z-10" style={{ backgroundColor: 'var(--bg-surface)' }}>
                <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  {group.dayLabel}
                </span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              <div className="space-y-2.5">
                {group.items.map((item) => {
                  const { timeLabel } = formatDateTime(item.createdAt);
                  const isCom = item.kind === 'COMUNICADO';
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl p-3 border space-y-2 transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: isCom ? 'rgba(245,158,11,0.4)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] border ${
                            isCom
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                          }`}
                        >
                          {isCom ? <Megaphone className="w-3 h-3" /> : <Star className="w-3 h-3" />}
                          {isCom ? 'COMUNICADO' : 'PROPIEDAD NOVEDAD'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          <Clock className="w-3 h-3 opacity-70" />
                          {timeLabel}
                        </span>
                      </div>

                      <div className="text-xs font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                        {item.title}
                      </div>

                      {item.summary && (
                        <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: 'var(--text-secondary)' }}>
                          {item.summary}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
                        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--text-primary)' }}>
                          <User className="w-3 h-3 text-[#D4AF37]" />
                          {item.advisorName}
                        </span>
                        {isCom && item.channel && (
                          <button
                            type="button"
                            onClick={() => {
                              setWallScope('INTERNO');
                              setActiveView(item.channel!);
                            }}
                            className="text-[10px] font-bold text-amber-400 hover:underline cursor-pointer"
                          >
                            Ir a {item.channel} →
                          </button>
                        )}
                      </div>

                      {item.property && renderAttachedPropertyCard(item.property, true)}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-5 pb-10">
      {/* Cabecera Principal con Selector de Alcance: Mi Agencia vs Red Internacional */}
      <div
        className="rounded-2xl p-4 sm:p-5 border shadow-sm space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                Muro de Comunicación &amp; Red de Agencias
              </h2>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  wallScope === 'RED_AGENCIAS'
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                    : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                }`}
              >
                {wallScope === 'RED_AGENCIAS' ? '🌎 RED INTERNACIONAL LATAM & EE. UU.' : `🏢 INTERNO • ${meta.agencyName.toUpperCase()}`}
              </span>
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              {wallScope === 'RED_AGENCIAS'
                ? 'Conecta solicitudes y co-corretaje entre agencias de la red sin exponer tu CRM, clientes ni propietarios. Solo se comparte lo que publicas voluntariamente aquí.'
                : 'Espacio privado para los asesores de tu agencia. Las propiedades en Novedades se muestran únicamente cuando el Asesor Maestro decide destacarlas.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => fetchAll(wallScope)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            <button
              type="button"
              onClick={() => handleOpenComposer('COMUNICADO')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 cursor-pointer transition"
            >
              <Megaphone className="w-3.5 h-3.5" />
              + Comunicado
            </button>
            <button
              type="button"
              onClick={() => handleOpenComposer('SOLICITUD')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#E5C158] text-black shadow-md cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              Nueva Publicación
            </button>
          </div>
        </div>

        {/* Switch de Alcance: Mi Agencia (Interno) vs Red Internacional de Agencias */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setWallScope('INTERNO');
              if (activeView === 'NOVEDADES') setActiveView('GENERAL');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
              wallScope === 'INTERNO'
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                : 'hover:opacity-90'
            }`}
            style={
              wallScope !== 'INTERNO'
                ? { backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }
                : undefined
            }
          >
            <Building2 className="w-4 h-4" />
            <span>Mi Agencia ({meta.agencyName})</span>
          </button>

          {meta.networkEnabled && (
            <button
              type="button"
              onClick={() => {
                setWallScope('RED_AGENCIAS');
                if (activeView === 'NOVEDADES') setActiveView('GENERAL');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                wallScope === 'RED_AGENCIAS'
                  ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                  : 'hover:opacity-90'
              }`}
              style={
                wallScope !== 'RED_AGENCIAS'
                  ? { backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }
                  : undefined
              }
            >
              <Globe className="w-4 h-4" />
              <span>Red Internacional de Agencias (LATAM &amp; EE. UU.)</span>
            </button>
          )}
        </div>

        {/* Pestañas de los 6 Muros + Novedades */}
        <div className="flex items-center gap-2 flex-wrap pt-1">
          {CHANNELS.map((ch) => {
            const Icon = ch.icon;
            const isActive = activeView === ch.id;
            const count = channelCounts[ch.id] || 0;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setActiveView(ch.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                  isActive
                    ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow-sm'
                    : 'hover:opacity-90'
                }`}
                style={
                  !isActive
                    ? {
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }
                    : undefined
                }
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-black' : ch.accent}`} />
                <span>{ch.short}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-black/20 text-black' : 'bg-white/10'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setActiveView('NOVEDADES')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
              activeView === 'NOVEDADES'
                ? 'bg-amber-500 text-black border-amber-500 shadow-sm'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/35 hover:bg-amber-500/20'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Novedades (Mi Agencia)</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                activeView === 'NOVEDADES' ? 'bg-black/20 text-black' : 'bg-amber-500/25 text-amber-200'
              }`}
            >
              {news.length}
            </span>
          </button>
        </div>
      </div>

      {/* Modal / Panel Compositor de Publicación */}
      {composerOpen && (
        <form
          onSubmit={handleCreatePost}
          className="rounded-2xl p-5 border shadow-lg space-y-4 animate-in fade-in"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'rgba(212,175,55,0.45)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              Publicar en el Muro
            </h3>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Destino / Alcance *
              </label>
              <select
                value={draftScope}
                onChange={(e) => setDraftScope(e.target.value as WallScope)}
                className="w-full px-3 py-2 rounded-xl text-xs border font-semibold"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <option value="INTERNO">🏢 Solo Mi Agencia</option>
                {meta.networkEnabled && <option value="RED_AGENCIAS">🌎 Red Internacional de Agencias</option>}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Muro / Canal *
              </label>
              <select
                value={draftChannel}
                onChange={(e) => setDraftChannel(e.target.value as WallChannelId)}
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Tipo de Publicación *
              </label>
              <select
                value={draftPostType}
                onChange={(e) => setDraftPostType(e.target.value as WallPostType)}
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {POST_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                País
              </label>
              <select
                value={draftCountryCode}
                onChange={(e) => setDraftCountryCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {NETWORK_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Tipo de Propiedad
              </label>
              <select
                value={draftPropType}
                onChange={(e) => setDraftPropType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <option value="">-- Opcional --</option>
                {PROPERTY_TYPE_OPTIONS.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Zona / Estado / Provincia
              </label>
              <input
                type="text"
                value={draftZone}
                onChange={(e) => setDraftZone(e.target.value)}
                placeholder="Ej: Escazú, Miami FL, CDMX..."
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Título / Asunto
              </label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Ej: Busco bodega 1,000 m² o casa 3 hab..."
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Presupuesto (Ref. USD)
              </label>
              <input
                type="text"
                value={draftBudget}
                onChange={(e) => setDraftBudget(e.target.value)}
                placeholder="Ej: Hasta $380,000 USD"
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
              Detalle de la solicitud, proceso, negocio o comunicado *
            </label>
            <textarea
              rows={3}
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder="Describa características requeridas, condiciones de co-corretaje o comunicado..."
              className="w-full px-3 py-2 rounded-xl text-xs border resize-y"
              style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Adjuntar Propiedad del CRM (Solo ficha comercial, sin propietario)
              </label>
              <select
                value={draftAttachedPropId}
                onChange={(e) => setDraftAttachedPropId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <option value="">-- Ninguna propiedad adjunta --</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.ref || p.id}] {p.title} — {p.location} (${Number(p.priceUsd || 0).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Enlace Externo de Propiedad / Documento (Opcional)
              </label>
              <input
                type="url"
                value={draftExternalLink}
                onChange={(e) => setDraftExternalLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl text-xs border"
                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 flex-wrap">
              {isTitular && (
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer text-amber-300 font-semibold">
                  <input
                    type="checkbox"
                    checked={draftPinned}
                    onChange={(e) => setDraftPinned(e.target.checked)}
                    className="rounded"
                  />
                  <Pin className="w-3.5 h-3.5" />
                  Fijar arriba del muro
                </label>
              )}
              {draftScope === 'RED_AGENCIAS' && (
                <span className="text-[11px] text-sky-300">
                  🌎 Se publicará en la Red Internacional de Agencias con tu nombre, firma y país.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#E5C158] text-black cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Publicando...' : 'Publicar Ahora'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Vista Completa de Novedades OR Vista Muro + Panel Lateral de Novedades */}
      {activeView === 'NOVEDADES' ? (
        renderNewsPanel(true)
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
          {/* Columna Izquierda (2/3): Filtros + Feed del Muro Activo */}
          <div className="xl:col-span-2 space-y-4">
            {/* Barra de Filtros */}
            <div
              className="rounded-2xl p-3.5 border space-y-2.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                  <Filter className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Filtros ({filteredPosts.length} publicaciones)
                </span>
                <div className="flex items-center gap-2">
                  {wallScope === 'RED_AGENCIAS' && (
                    <button
                      type="button"
                      onClick={() =>
                        setFilterCountry((prev) => (prev === meta.countryCode ? 'ALL' : meta.countryCode))
                      }
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border cursor-pointer transition ${
                        filterCountry === meta.countryCode
                          ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                          : 'bg-white/5 text-white/70 border-white/15'
                      }`}
                    >
                      {getNetworkCountryByCode(meta.countryCode).flag} Solo {meta.countryName}
                    </button>
                  )}
                  {(searchText ||
                    filterCountry !== 'ALL' ||
                    filterAgency !== 'todas' ||
                    filterAdvisor !== 'todos' ||
                    filterZone ||
                    filterPropertyType !== 'todos' ||
                    filterPostType !== 'ALL' ||
                    filterStatus !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchText('');
                        setFilterCountry('ALL');
                        setFilterAgency('todas');
                        setFilterAdvisor('todos');
                        setFilterZone('');
                        setFilterPropertyType('todos');
                        setFilterPostType('ALL');
                        setFilterStatus('ALL');
                      }}
                      className="text-[11px] font-semibold text-amber-400 hover:underline cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Buscar texto, REF, presupuesto..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs border"
                    style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  />
                </div>

                {wallScope === 'RED_AGENCIAS' && (
                  <select
                    value={filterCountry}
                    onChange={(e) => setFilterCountry(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl text-xs border"
                    style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    <option value="ALL">🌎 País: Todos (LATAM &amp; EE. UU.)</option>
                    {NETWORK_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                )}

                {wallScope === 'RED_AGENCIAS' && (
                  <select
                    value={filterAgency}
                    onChange={(e) => setFilterAgency(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl text-xs border"
                    style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    <option value="todas">🏢 Agencia: Todas</option>
                    {agencyFilterOptions.map((ag) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  value={filterAdvisor}
                  onChange={(e) => setFilterAdvisor(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl text-xs border"
                  style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <option value="todos">Corredor: Todos</option>
                  {advisorFilterOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={filterZone}
                  onChange={(e) => setFilterZone(e.target.value)}
                  placeholder="Filtrar por zona (Escazú, Miami...)"
                  className="px-3 py-1.5 rounded-xl text-xs border"
                  style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />

                <select
                  value={filterPropertyType}
                  onChange={(e) => setFilterPropertyType(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl text-xs border"
                  style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <option value="todos">Tipo Propiedad: Todos</option>
                  {PROPERTY_TYPE_OPTIONS.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>

                <select
                  value={filterPostType}
                  onChange={(e) => setFilterPostType(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-xl text-xs border"
                  style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <option value="ALL">Categoría: Todas</option>
                  {POST_TYPES.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.label}
                    </option>
                  ))}
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-xl text-xs border"
                  style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <option value="ALL">Estado: Todos</option>
                  <option value="ACTIVA">🟢 Activas</option>
                  <option value="EN_NEGOCIACION">🟡 En Negociación</option>
                  <option value="RESUELTA">✅ Resueltas</option>
                </select>
              </div>
            </div>

            {/* Lista de Publicaciones */}
            {loading && posts.length === 0 ? (
              <div
                className="rounded-2xl p-10 text-center text-xs border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                Cargando publicaciones del muro...
              </div>
            ) : filteredPosts.length === 0 ? (
              <div
                className="rounded-2xl p-10 text-center border space-y-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                {wallScope === 'RED_AGENCIAS' ? (
                  <Globe className="w-8 h-8 mx-auto text-sky-400 opacity-80" />
                ) : (
                  <MessageSquare className="w-8 h-8 mx-auto text-[#D4AF37] opacity-70" />
                )}
                <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Aún no hay publicaciones en este muro
                </div>
                <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
                  {wallScope === 'RED_AGENCIAS'
                    ? 'Publica una solicitud de propiedad o comparte una captación con las demás agencias de la Red Internacional.'
                    : 'Sé el primero en publicar una solicitud, compartir una propiedad del inventario o dejar un comunicado para tu equipo.'}
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenComposer()}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#D4AF37] hover:bg-[#E5C158] text-black cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Crear Primera Publicación
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((post) => {
                  const ptMeta = POST_TYPES.find((t) => t.id === post.postType) || POST_TYPES[0];
                  const PtIcon = ptMeta.icon;
                  const { dayLabel, timeLabel } = formatDateTime(post.createdAt);
                  const countryMeta = getNetworkCountryByCode(post.countryCode);
                  const canManage = Boolean(post.canModerate);
                  const canPinThis = Boolean(post.canPin);

                  return (
                    <article
                      key={post.id}
                      className="rounded-2xl p-4 sm:p-5 border shadow-sm space-y-3.5"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: post.pinned ? 'rgba(212,175,55,0.6)' : 'var(--border-subtle)',
                      }}
                    >
                      {/* Cabecera de Tarjeta */}
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 overflow-hidden flex items-center justify-center shrink-0 text-xs font-bold text-[#D4AF37]">
                            {post.authorPhotoUrl ? (
                              <img src={post.authorPhotoUrl} alt={post.authorName} className="w-full h-full object-cover" />
                            ) : (
                              post.authorName.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                {post.authorName}
                              </span>
                              {wallScope === 'RED_AGENCIAS' && post.originAgencyName && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 font-semibold">
                                  🏢 {post.originAgencyName}
                                </span>
                              )}
                              {wallScope === 'RED_AGENCIAS' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10" style={{ color: 'var(--text-secondary)' }}>
                                  {countryMeta.flag} {countryMeta.name}
                                </span>
                              )}
                              {post.pinned && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40 font-bold">
                                  <Pin className="w-2.5 h-2.5" /> FIJADO
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                              <span>{dayLabel}</span>
                              <span>•</span>
                              <span className="font-mono">{timeLabel}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${ptMeta.badge}`}>
                            <PtIcon className="w-3 h-3" />
                            {ptMeta.label}
                          </span>

                          {canManage ? (
                            <select
                              value={post.status}
                              onChange={(e) => handleChangeStatus(post, e.target.value as WallPostStatus)}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer"
                              style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                            >
                              <option value="ACTIVA">🟢 Activa</option>
                              <option value="EN_NEGOCIACION">🟡 En Negociación</option>
                              <option value="RESUELTA">✅ Resuelta</option>
                            </select>
                          ) : (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                post.status === 'RESUELTA'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : post.status === 'EN_NEGOCIACION'
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                              }`}
                            >
                              {post.status === 'RESUELTA'
                                ? '✅ Resuelta'
                                : post.status === 'EN_NEGOCIACION'
                                ? '🟡 En Negociación'
                                : '🟢 Activa'}
                            </span>
                          )}

                          {canPinThis && (
                            <button
                              type="button"
                              onClick={() => handleTogglePin(post)}
                              title={post.pinned ? 'Desfijar publicación' : 'Fijar publicación'}
                              className={`p-1.5 rounded-lg border cursor-pointer transition ${
                                post.pinned
                                  ? 'bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/40'
                                  : 'hover:bg-white/10'
                              }`}
                              style={!post.pinned ? { borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' } : undefined}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {canManage && (
                            <button
                              type="button"
                              onClick={() => handleDeletePost(post)}
                              title="Eliminar publicación"
                              className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Metadatos de Solicitud */}
                      {(post.zone || post.propertyType || post.budgetText) && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          {post.propertyType && (
                            <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 font-semibold" style={{ color: 'var(--text-primary)' }}>
                              🏠 {post.propertyType}
                            </span>
                          )}
                          {post.zone && (
                            <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10" style={{ color: 'var(--text-secondary)' }}>
                              📍 {post.zone}
                            </span>
                          )}
                          {post.budgetText && (
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-semibold">
                              💰 {post.budgetText}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Contenido */}
                      <div className="space-y-1.5">
                        {post.title && (
                          <h4 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                            {post.title}
                          </h4>
                        )}
                        {post.content && (
                          <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                            {post.content}
                          </p>
                        )}
                      </div>

                      {/* Enlace Externo */}
                      {post.externalLink && (
                        <a
                          href={post.externalLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:underline break-all"
                        >
                          <Link2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{post.externalLink}</span>
                        </a>
                      )}

                      {/* Propiedad del CRM adjunta */}
                      {post.attachedProperty && renderAttachedPropertyCard(post.attachedProperty, false, post.authorPhone)}

                      {/* Barra de Acciones Rápidas */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-[11px]">
                        <span style={{ color: 'var(--text-secondary)' }}>
                          💬 {(post.comments || []).length} comentario{(post.comments || []).length === 1 ? '' : 's'}
                        </span>

                        {post.authorPhone && (
                          <a
                            href={buildWhatsAppUrl(
                              post.authorPhone,
                              `Hola ${post.authorName}, soy ${activeAdvisor.name} de ${meta.agencyName}. Te escribo respecto a tu publicación en el Muro (${post.title || post.channel}).`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-semibold transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Coordinar por WhatsApp con {post.authorName.split(' ')[0]}
                          </a>
                        )}
                      </div>

                      {/* Hilo de Comentarios */}
                      {(post.comments || []).length > 0 && (
                        <div className="space-y-2.5 pl-3 border-l-2 border-[#D4AF37]/30">
                          {post.comments.map((cmt) => {
                            const cTime = formatDateTime(cmt.createdAt);
                            return (
                              <div
                                key={cmt.id}
                                className="rounded-xl p-3 border space-y-2"
                                style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)' }}
                              >
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                                      {cmt.authorName}
                                    </span>
                                    {wallScope === 'RED_AGENCIAS' && cmt.originAgencyName && (
                                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-300 border border-sky-500/25">
                                        {cmt.originAgencyName}
                                      </span>
                                    )}
                                    <span style={{ color: 'var(--text-secondary)' }}>
                                      • {cTime.dayLabel} {cTime.timeLabel}
                                    </span>
                                  </div>
                                  {cmt.canModerate && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(post, cmt.id)}
                                      className="text-rose-400 hover:text-rose-300 cursor-pointer p-0.5"
                                      title="Eliminar comentario"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                                {cmt.content && (
                                  <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                                    {cmt.content}
                                  </p>
                                )}
                                {cmt.externalLink && (
                                  <a
                                    href={cmt.externalLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline break-all"
                                  >
                                    <Link2 className="w-3 h-3 shrink-0" />
                                    {cmt.externalLink}
                                  </a>
                                )}
                                {cmt.attachedProperty && renderAttachedPropertyCard(cmt.attachedProperty, true, cmt.authorPhone)}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Caja de Nuevo Comentario */}
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={commentTextByPost[post.id] || ''}
                            onChange={(e) =>
                              setCommentTextByPost((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleAddComment(post.id);
                              }
                            }}
                            placeholder="Escribe un comentario, ofrece una propiedad o coordina el negocio..."
                            className="flex-1 px-3 py-2 rounded-xl text-xs border"
                            style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setOpenCommentExtras((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                            }
                            title="Adjuntar propiedad del CRM o enlace en tu respuesta"
                            className={`p-2 rounded-xl border cursor-pointer transition ${
                              openCommentExtras[post.id] || commentPropByPost[post.id]
                                ? 'bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/40'
                                : 'hover:opacity-80'
                            }`}
                            style={
                              !(openCommentExtras[post.id] || commentPropByPost[post.id])
                                ? { backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
                                : undefined
                            }
                          >
                            <Building2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={sendingCommentFor === post.id}
                            onClick={() => handleAddComment(post.id)}
                            className="px-3 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Enviar
                          </button>
                        </div>

                        {openCommentExtras[post.id] && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            <select
                              value={commentPropByPost[post.id] || ''}
                              onChange={(e) =>
                                setCommentPropByPost((prev) => ({ ...prev, [post.id]: e.target.value }))
                              }
                              className="px-2.5 py-1.5 rounded-xl text-xs border"
                              style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                            >
                              <option value="">-- Adjuntar propiedad del CRM --</option>
                              {properties.map((p) => (
                                <option key={p.id} value={p.id}>
                                  [{p.ref || p.id}] {p.title} — ${Number(p.priceUsd || 0).toLocaleString()}
                                </option>
                              ))}
                            </select>
                            <input
                              type="url"
                              value={commentLinkByPost[post.id] || ''}
                              onChange={(e) =>
                                setCommentLinkByPost((prev) => ({ ...prev, [post.id]: e.target.value }))
                              }
                              placeholder="O pegar enlace externo (https://...)"
                              className="px-2.5 py-1.5 rounded-xl text-xs border"
                              style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                            />
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Columna Derecha (1/3 en Desktop): Novedades Privadas de la Instancia */}
          <div className="xl:col-span-1">{renderNewsPanel(false)}</div>
        </div>
      )}
    </div>
  );
};
