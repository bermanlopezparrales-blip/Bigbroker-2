import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  Building,
  Sparkles,
  Users,
  Bell,
  Calendar,
  Bot,
  MessageSquare,
  MessageCircle,
  Mail,
  BarChart2,
  Share2,
  ShieldCheck,
  HardDrive,
  Calculator,
  Palette,
  Globe,
  Plus,
  ChevronRight,
  ChevronDown,
  Search,
  X,
  LayoutGrid,
  CheckCircle2,
  Activity,
  Layers,
  Target,
  FolderKanban,
  Check,
  Handshake,
  Archive,
  FileText,
} from 'lucide-react';

export type CrmTabId =
  | 'resumen'
  | 'muro_novedades'
  | 'captaciones'
  | 'captaciones_inactivas'
  | 'solicitudes'
  | 'directorio'
  | 'whatsapp_inbox'
  | 'laboratorio_ia'
  | 'alertas'
  | 'calendario'
  | 'meta'
  | 'embudos'
  | 'fichas'
  | 'leads'
  | 'metricas'
  | 'drive'
  | 'marca'
  | 'dominio'
  | 'usuarios_seguridad'
  | 'cma'
  | 'ia_copilot'
  | 'marketing_studio'
  | 'leads_meta'
  | 'activity_log'
  | 'requerimientos_terceros'
  | 'correo'
  | 'blog_seo';

interface SubModuleItem {
  id: CrmTabId | 'modal_meta';
  label: string;
  shortLabel?: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeColor?: string;
  badgeLive?: boolean;
  domId?: string;
  description: string;
  keywords: string[];
  isAction?: boolean;
}

export type SubModuleCategory = 'propiedades' | 'clientes' | 'cierres' | 'agencia';

interface SubModuleGroup {
  groupName: string;
  groupCategory: SubModuleCategory;
  items: SubModuleItem[];
}

interface CrmSidebarNavProps {
  activeTab: CrmTabId;
  onSelectTab: (tab: CrmTabId) => void;
  onOpenMetaIntegration: () => void;
  onOpenNewCaptation?: () => void;
  propertiesCount?: number;
  inactivePropertiesCount?: number;
  requestsCount?: number;
  clientsCount?: number;
  isTitular?: boolean;
}

export const CrmSidebarNav: React.FC<CrmSidebarNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenMetaIntegration,
  onOpenNewCaptation,
  propertiesCount = 0,
  inactivePropertiesCount = 0,
  requestsCount = 0,
  clientsCount = 0,
  isTitular = true,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  // Mode: 'solo_activa' (show only the classification being worked on) OR 'todas' (show all classified submodules)
  const [viewScope, setViewScope] = useState<'solo_activa' | 'todas'>('solo_activa');
  // Selected category window: 'auto' (tracks current activeTab) or explicitly selected category
  const [selectedCategory, setSelectedCategory] = useState<'auto' | SubModuleCategory>('auto');
  // Dropdown window state
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  // En celulares (< 1024px) colapsamos la lista de herramientas por defecto para que el corredor vea su módulo activo de inmediato
  const [isMobileMenuExpanded, setIsMobileMenuExpanded] = useState(false);

  const groups: SubModuleGroup[] = useMemo(() => {
    const allGroups: SubModuleGroup[] = [
      {
        groupName: '1. Operación & Captaciones',
        groupCategory: 'propiedades',
        items: [
          {
            id: 'resumen',
            label: 'Resumen Ejecutivo',
            shortLabel: 'Resumen',
            icon: BarChart3,
            description: 'Balance de comisiones, gráficos y estado general',
            keywords: ['resumen', 'inicio', 'balance', 'kpi', 'metricas', 'graficos', 'general', 'comisiones'],
          },
          {
            id: 'muro_novedades',
            label: 'Muro & Novedades',
            shortLabel: 'Muro & Red',
            icon: MessageSquare,
            badge: 'RED',
            badgeColor: 'bg-emerald-500/20 text-[#00FF88] border border-emerald-500/40',
            domId: 'crm-tab-muro-novedades-btn',
            description: 'Muros (General, Residencial, Industrial, Comercial, Lotes, Alquileres) y Novedades por día/hora/corredor',
            keywords: ['muro', 'novedades', 'comunicados', 'solicitudes', 'residencial', 'industrial', 'comercial', 'lotes', 'alquileres', 'red', 'negocios', 'colaboracion'],
          },
          {
            id: 'captaciones',
            label: 'Captaciones Activas',
            shortLabel: 'Propiedades',
            icon: Building,
            badge: propertiesCount,
            badgeColor: 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40',
            description: 'Ver catálogo de casas, lotes, fotos y fichas técnicas',
            keywords: ['propiedades', 'casas', 'lotes', 'fotos', 'inventario', 'captaciones', 'terrenos', 'inmuebles', 'precios'],
          },
          {
            id: 'captaciones_inactivas',
            label: 'Captaciones Inactivas',
            shortLabel: 'Inactivas',
            icon: Archive,
            badge: inactivePropertiesCount,
            badgeColor: 'bg-zinc-700/40 text-zinc-300 border border-zinc-600/40',
            description: 'Inmuebles fuera de catálogo o alquilados (restaurar o depurar)',
            keywords: ['inactivas', 'papelera', 'archivo', 'alquiladas', 'vendidas', 'restaurar', 'basurero'],
          },
          {
            id: 'solicitudes',
            label: 'Solicitudes de Venta',
            shortLabel: 'Solicitudes',
            icon: Sparkles,
            badge: requestsCount,
            badgeColor: 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
            description: 'Dueños de inmuebles que solicitan vender con nosotros',
            keywords: ['solicitudes', 'vender', 'propietarios', 'duenos', 'ofertas', 'captar', 'nuevos'],
          },
        ],
      },
      {
        groupName: '2. Clientes & Comunicación',
        groupCategory: 'clientes',
        items: [
          {
            id: 'directorio',
            label: 'Directorio de Clientes',
            shortLabel: 'Directorio',
            icon: Users,
            badge: clientsCount,
            badgeColor: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
            description: 'Lista de compradores registrados, teléfonos y notas',
            keywords: ['clientes', 'directorio', 'contactos', 'compradores', 'telefonos', 'whatsapp', 'inversionistas'],
          },
          {
            id: 'whatsapp_inbox',
            label: 'Bandeja WhatsApp (3 Columnas)',
            shortLabel: 'Bandeja WhatsApp',
            icon: MessageCircle,
            badge: 'VOCERO',
            badgeColor: 'bg-emerald-500/20 text-[#00FF88] border border-emerald-500/40',
            description: 'Bandeja en 3 Columnas: Chats en vivo, Hilo con Handoff IA y Ficha de Contacto',
            keywords: ['whatsapp', 'chats', '3 columnas', 'vocero', 'inbox', 'mensajes', 'handoff', 'ia', 'caliente', 'frio', 'contactos'],
          },
          {
            id: 'laboratorio_ia',
            label: 'Entrenamiento & Lab IA',
            shortLabel: 'Entrenamiento IA',
            icon: Sparkles,
            badge: 'EN VIVO',
            badgeColor: 'bg-emerald-500/20 text-[#00FF88] border border-emerald-500/40',
            description: 'Entrena libremente al bot en vivo, enséñale respuestas naturales y consulta la base de conocimiento',
            keywords: ['entrenamiento', 'laboratorio', 'evaluacion', 'autoevaluacion', 'pruebas', 'sandbox', 'juez', 'score', 'bot', 'ia', 'vocero', 'aprender', 'reglas', 'conocimiento'],
          },
          {
            id: 'alertas',
            label: 'Alertas Automáticas',
            shortLabel: 'Alertas',
            icon: Bell,
            badge: 'AUTO',
            badgeColor: 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40',
            description: 'Avisos automáticos de propiedades para clientes afines',
            keywords: ['alertas', 'matching', 'notificaciones', 'avisos', 'automatico', 'cruces'],
          },
          {
            id: 'calendario',
            label: 'Calendario & Citas',
            shortLabel: 'Calendario',
            icon: Calendar,
            badge: 'CITAS',
            badgeColor: 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
            description: 'Agenda de visitas presenciales a inmuebles y reuniones',
            keywords: ['calendario', 'citas', 'visitas', 'agenda', 'reuniones', 'fechas', 'horarios', 'meet'],
          },
          {
            id: 'ia_copilot',
            label: 'Copiloto AI (Gemini)',
            shortLabel: 'Copiloto AI',
            icon: Bot,
            badge: 'ASISTENTE',
            badgeColor: 'bg-[#D4AF37] text-slate-950 font-bold',
            description: 'Asistente inteligente para redactar fichas y dudas',
            keywords: ['ia', 'copiloto', 'gemini', 'inteligencia', 'asistente', 'redactar', 'mensajes', 'chat'],
          },
          {
            id: 'marketing_studio',
            label: 'Marketing & Redes IA',
            shortLabel: 'Marketing IA',
            icon: Sparkles,
            badge: 'NUEVO',
            badgeColor: 'bg-gradient-to-r from-pink-500/20 to-purple-500/20 text-pink-300 border border-pink-500/30',
            description: 'Estudio de marketing para TikTok, Reels, carruseles y anuncios con logo, asesor y QR',
            keywords: ['marketing', 'redes', 'tiktok', 'reels', 'instagram', 'facebook', 'shorts', 'youtube', 'carrusel', 'portadas', 'publicidad', 'teleprompter'],
          },
          {
            id: 'leads_meta',
            label: 'Leads Meta & Redes',
            shortLabel: 'Leads Redes',
            icon: MessageSquare,
            badge: 'ADS',
            badgeColor: 'bg-red-500/20 text-red-400 border border-red-500/30',
            description: 'Prospectos que escriben desde Facebook e Instagram',
            keywords: ['facebook', 'instagram', 'anuncios', 'meta', 'ads', 'leads', 'redes', 'campañas'],
          },
          {
            id: 'activity_log',
            label: 'Activity Log (Supabase)',
            shortLabel: 'Activity Log',
            icon: Activity,
            badge: 'LIVE',
            badgeColor: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
            description: 'Bitácora de interacciones, notas y estados (mensajes_conversacion)',
            keywords: ['actividad', 'activity', 'log', 'bitacora', 'supabase', 'mensajes', 'conversacion', 'historial', 'notas', 'interacciones', 'estados', 'timeline'],
          },
          {
            id: 'correo',
            label: 'Correo Gmail',
            shortLabel: 'Correo Gmail',
            icon: Mail,
            badge: 'GMAIL',
            badgeColor: 'bg-red-500/20 text-red-300 border border-red-500/30',
            domId: 'crm-tab-correo-btn',
            description: 'Envío oficial de fichas de propiedades y dossieres CMA desde tu cuenta Gmail',
            keywords: ['correo', 'email', 'gmail', 'enviar', 'ficha', 'dossier', 'plantilla', 'mensajes'],
          },
          {
            id: 'modal_meta',
            label: 'Enlace WhatsApp & ASD',
            shortLabel: 'Enlace WA & ASD',
            icon: MessageCircle,
            badgeLive: true,
            isAction: true,
            description: 'Conectar número telefónico de WhatsApp de la agencia y motor ASD',
            keywords: ['whatsapp', 'asd', 'chat', 'conexion', 'enlace', 'telefono', 'configurar'],
          },
        ],
      },
      {
        groupName: '3. Pipeline & Cierres',
        groupCategory: 'cierres',
        items: [
          {
            id: 'embudos',
            label: 'Embudos de Venta',
            shortLabel: 'Embudos',
            icon: BarChart2,
            description: 'Seguimiento por etapas: Primer contacto hasta Cierre',
            keywords: ['embudo', 'kanban', 'fases', 'etapas', 'ventas', 'cierres', 'seguimiento', 'pipeline'],
          },
          {
            id: 'fichas',
            label: 'Red MLS & Comisiones',
            shortLabel: 'Red MLS',
            icon: Share2,
            description: 'Propiedades compartidas con otros colegas corredores (50/50)',
            keywords: ['mls', 'comisiones', 'corredores', 'colegas', 'compartir', 'split', 'red'],
          },
          {
            id: 'leads',
            label: 'Mesa Bancaria & Docs',
            shortLabel: 'Mesa Bancaria',
            icon: ShieldCheck,
            description: 'Revisión de créditos hipotecarios, SUGEF y papeles',
            keywords: ['banco', 'creditos', 'hipotecas', 'sugef', 'documentos', 'abogado', 'legal', 'financiamiento'],
          },
          {
            id: 'drive',
            label: 'Google Drive & Nube',
            shortLabel: 'Google Drive',
            icon: HardDrive,
            badgeColor: 'bg-emerald-500/20 text-emerald-400',
            description: 'Carpetas digitales de planos, escrituras y contratos',
            keywords: ['drive', 'nube', 'archivos', 'planos', 'escrituras', 'expedientes', 'carpetas', 'pdf', 'documentos'],
          },
          {
            id: 'metricas',
            label: 'Métricas & Tráfico',
            shortLabel: 'Métricas',
            icon: BarChart3,
            badgeLive: true,
            description: 'Reporte de cuántas personas visitan la página y propiedades',
            keywords: ['visitas', 'estadisticas', 'graficos', 'vistas', 'analiticas', 'rendimiento', 'metricas'],
          },
          {
            id: 'requerimientos_terceros',
            label: 'Colegas & Terceros (Comisión)',
            shortLabel: 'Colegas & Terceros',
            icon: Handshake,
            badge: 'COMISIÓN %',
            badgeColor: 'bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/40',
            description: 'Corredores colegas buscando inmuebles conseguidos con terceros y % de comisión pactado',
            keywords: ['colegas', 'terceros', 'comision', 'corredores', 'busqueda', 'conseguir', 'porcentaje', 'alianza', 'split'],
          },
        ],
      },
      {
        groupName: '4. Agencia & Herramientas',
        groupCategory: 'agencia',
        items: [
          {
            id: 'cma',
            label: 'CMA • Fijación Precios',
            shortLabel: 'CMA Precios',
            icon: Calculator,
            badge: 'AVALÚO',
            badgeColor: 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40',
            domId: 'crm-tab-cma-btn',
            description: 'Calculadora de precio por metro cuadrado y avalúo sugerido',
            keywords: ['avaluo', 'precio', 'metros', 'valor', 'calculadora', 'mercado', 'estimacion', 'cma'],
          },
          {
            id: 'marca',
            label: 'Identidad, Marca & Partners',
            shortLabel: 'Marca & Partners',
            icon: Palette,
            badge: 'CONFIG',
            badgeColor: 'bg-purple-500/20 text-purple-300 border border-purple-500/30',
            domId: 'crm-tab-marca-btn',
            description: 'Logotipo, partners del portal público, agentes y colores',
            keywords: ['logo', 'colores', 'marca', 'agencia', 'nombre', 'perfil', 'foto', 'agentes', 'partner', 'aliados', 'socios', 'alianzas'],
          },
          {
            id: 'usuarios_seguridad',
            label: 'Usuarios, Accesos & Emergencia',
            shortLabel: 'Usuarios & PIN',
            icon: ShieldCheck,
            badge: 'TITULAR',
            badgeColor: 'bg-amber-500/20 text-amber-300 border border-amber-500/40',
            domId: 'crm-tab-usuarios-seguridad-btn',
            description: 'Crear asesores, contraseñas personalizadas, delegar Asesor Titular y código PIN de emergencia',
            keywords: ['usuarios', 'seguridad', 'contrasena', 'password', 'pin', 'emergencia', 'titular', 'delegar', 'accesos', 'gmail', 'permisos'],
          },
          {
            id: 'dominio',
            label: 'Dominio Propio',
            shortLabel: 'Dominio',
            icon: Globe,
            badge: 'WEB',
            badgeColor: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
            domId: 'crm-tab-dominio-btn',
            description: 'Dirección web personalizada www de la inmobiliaria',
            keywords: ['dominio', 'web', 'dns', 'enlace', 'pagina', 'internet', 'url'],
          },
          {
            id: 'blog_seo',
            label: 'Blog & Artículos SEO',
            shortLabel: 'Blog SEO',
            icon: FileText,
            badge: 'SEO',
            badgeColor: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40',
            domId: 'crm-tab-blog-seo-btn',
            description: 'Redacta guías inmobiliarias con fotos optimizadas, IA y posicionamiento en tu dominio',
            keywords: ['blog', 'articulos', 'guias', 'seo', 'contenido', 'publicaciones', 'google'],
          },
        ],
      },
    ];
    if (isTitular) return allGroups;
    const titularOnlyIds = new Set<string>([
      'marca',
      'dominio',
      'blog_seo',
      'usuarios_seguridad',
      'ia_copilot',
      'laboratorio_ia',
      'modal_meta',
      'solicitudes',
      'leads_meta',
      'activity_log',
    ]);
    return allGroups
      .map((g) => ({
        ...g,
        items: g.items.filter((item) => !titularOnlyIds.has(item.id)),
      }))
      .filter((g) => g.items.length > 0);
  }, [propertiesCount, inactivePropertiesCount, requestsCount, clientsCount, isTitular]);

  // Group to which the currently activeTab belongs (the classification in which the user is working)
  const activeGroup = useMemo(() => {
    for (const g of groups) {
      if (g.items.some((i) => i.id === activeTab)) {
        return g;
      }
    }
    return groups[0];
  }, [groups, activeTab]);

  // Active submodule item
  const activeItem = useMemo(() => {
    for (const g of groups) {
      const match = g.items.find((i) => i.id === activeTab);
      if (match) return match;
    }
    return groups[0].items[0];
  }, [groups, activeTab]);

  // Effective category when viewing single classification window
  const effectiveCategory: SubModuleCategory =
    selectedCategory === 'auto' ? activeGroup.groupCategory : selectedCategory;

  const currentGroupObj =
    groups.find((g) => g.groupCategory === effectiveCategory) || activeGroup;

  // Filter groups according to viewScope, effectiveCategory, and searchTerm
  const displayedGroups = useMemo(() => {
    let result = groups;

    if (viewScope === 'solo_activa') {
      result = result.filter((g) => g.groupCategory === effectiveCategory);
    }

    if (!searchTerm.trim()) return result;

    const term = searchTerm.toLowerCase().trim();
    return result
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(term) ||
            item.shortLabel?.toLowerCase().includes(term) ||
            item.description.toLowerCase().includes(term) ||
            group.groupName.toLowerCase().includes(term) ||
            item.keywords.some((k) => k.includes(term))
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, viewScope, effectiveCategory, searchTerm]);

  const allItemsCount = useMemo(
    () => groups.reduce((acc, g) => acc + g.items.length, 0),
    [groups]
  );

  const handleItemClick = (item: SubModuleItem) => {
    if (item.isAction && item.id === 'modal_meta') {
      onOpenMetaIntegration();
    } else if (item.id !== 'modal_meta') {
      onSelectTab(item.id as CrmTabId);
    }
    setIsMobileMenuExpanded(false);
  };

  const categoryShortLabels: Record<SubModuleCategory, string> = {
    propiedades: '1. Operación',
    clientes: '2. Clientes',
    cierres: '3. Cierres',
    agencia: '4. Agencia',
  };

  return (
    <aside className="w-full lg:w-80 xl:w-90 shrink-0 mb-6 lg:mb-0">
      <div
        className="rounded-2xl border p-3.5 sm:p-4 shadow-sm space-y-4 h-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* ====================================================================
            1. CABECERA: Módulo de Gestión de Herramientas
           ==================================================================== */}
        <div className="space-y-3 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--badge-tag-bg)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-primary)',
                }}
              >
                <LayoutGrid className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold tracking-wide uppercase truncate" style={{ color: 'var(--text-primary)' }}>
                  Módulo de Gestión de Herramientas
                </h3>
                <p className="text-[11px] font-semibold truncate" style={{ color: 'var(--text-secondary)' }}>
                  {viewScope === 'solo_activa'
                    ? `Ventana: ${currentGroupObj.groupName}`
                    : `Todas las clasificaciones (${allItemsCount} herramientas)`}
                </p>
              </div>
            </div>
            <span
              className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0 border"
              style={{
                backgroundColor: 'var(--badge-tag-bg)',
                color: 'var(--accent-primary)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              BROKERFLOW CRM
            </span>
          </div>

          {/* Barra Compacta para Celulares / Tablets (< 1024px): Muestra el módulo activo y botón para desplegar/ocultar menú */}
          <div className="lg:hidden pt-1">
            <button
              type="button"
              onClick={() => setIsMobileMenuExpanded((prev) => !prev)}
              className="w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between border transition cursor-pointer shadow-sm active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--accent-primary)',
                color: 'var(--text-primary)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <activeItem.icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <div className="text-left min-w-0">
                  <span className="text-[9px] uppercase tracking-wider block font-mono" style={{ color: 'var(--accent-primary)' }}>
                    Módulo Activo (Toca para cambiar)
                  </span>
                  <span className="text-xs font-bold truncate block" style={{ color: 'var(--text-primary)' }}>
                    {activeItem.label}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="text-[10px] px-2 py-0.5 rounded-full font-semibold border"
                  style={{
                    backgroundColor: 'var(--badge-tag-bg)',
                    color: 'var(--accent-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {isMobileMenuExpanded ? 'Ocultar Menú' : 'Cambiar Módulo'}
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${isMobileMenuExpanded ? 'rotate-180' : ''}`}
                  style={{ color: 'var(--accent-primary)' }}
                />
              </div>
            </button>
          </div>

          {/* Botón Principal: Registrar Nueva Propiedad (colocado DEBAJO del selector de módulo para una navegación intuitiva y limpia) */}
          {onOpenNewCaptation && (
            <button
              type="button"
              data-active="true"
              onClick={onOpenNewCaptation}
              className="w-full font-bold text-xs py-2.5 px-3 rounded-xl shadow-md flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer hover:opacity-90 border"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
                borderColor: 'var(--accent-primary)',
              }}
            >
              <Plus className="w-4 h-4 stroke-[2.5]" style={{ color: 'var(--accent-contrast)' }} />
              <span className="font-bold" style={{ color: 'var(--accent-contrast)' }}>+ Registrar Nueva Propiedad</span>
            </button>
          )}

          <div className={`${isMobileMenuExpanded ? 'block' : 'hidden'} lg:block space-y-3`}>

          {/* ====================================================================
              2. CAPACIDAD / BOTÓN FINO: Alternar entre Todos los Submódulos
                 Clasificados o Solo la Clasificación en Trabajo
             ==================================================================== */}
          <div className="pt-1">
            {viewScope === 'solo_activa' ? (
              <button
                type="button"
                onClick={() => setViewScope('todas')}
                className="w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-between border transition cursor-pointer shadow-sm active:scale-[0.99] group hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-surface-raised)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title="Mostrar todas las clasificaciones de submódulos"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Layers className="w-3.5 h-3.5 shrink-0 group-hover:scale-110 transition-transform" style={{ color: 'var(--accent-primary)' }} />
                  <span className="truncate">Mostrar todos los submódulos clasificados</span>
                </div>
                <span
                  className="text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 border"
                  style={{
                    backgroundColor: 'var(--badge-tag-bg)',
                    color: 'var(--accent-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  Ver todos (17)
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setViewScope('solo_activa');
                  setSelectedCategory('auto');
                }}
                className="w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-between border transition cursor-pointer shadow-sm active:scale-[0.99] group hover:opacity-90"
                style={{
                  backgroundColor: 'var(--badge-tag-bg)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-primary)',
                }}
                title="Mostrar solo la clasificación del submódulo en el que se está trabajando"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Target className="w-3.5 h-3.5 shrink-0 group-hover:scale-110 transition-transform" style={{ color: 'var(--accent-primary)' }} />
                  <div className="min-w-0 text-left">
                    <span className="truncate block font-bold" style={{ color: 'var(--accent-primary)' }}>Solo la clasificación en trabajo</span>
                    <span className="text-[10px] truncate block font-normal" style={{ color: 'var(--text-secondary)' }}>
                      {activeGroup.groupName}
                    </span>
                  </div>
                </div>
                <span
                  className="text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 border font-bold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  Enfocar
                </span>
              </button>
            )}
          </div>

          {/* ====================================================================
              3. VENTANA DESPLEGABLE: Selector desplegable para saltar o cambiar
                 de clasificación sin barras de desplazamiento ni cintas
             ==================================================================== */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className="w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-between border transition cursor-pointer shadow-xs hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-expanded={isDropdownOpen}
              aria-label="Abrir ventana desplegable de clasificación"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FolderKanban className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <span className="text-[11px] shrink-0" style={{ color: 'var(--text-secondary)' }}>Clasificación:</span>
                <span className="font-bold text-[11px] truncate" style={{ color: 'var(--text-primary)' }}>
                  {viewScope === 'todas'
                    ? 'Todos los Submódulos (17)'
                    : currentGroupObj.groupName}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 shrink-0 ${
                  isDropdownOpen ? 'rotate-180' : ''
                }`}
                style={{ color: 'var(--text-primary)' }}
              />
            </button>

            {/* Ventana Desplegable Flotante */}
            {isDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
                  onClick={() => setIsDropdownOpen(false)}
                />
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl p-2 shadow-2xl space-y-1 border"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="px-2 py-1 flex items-center justify-between border-b pb-1 mb-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                      Ventana Desplegable de Clasificación
                    </span>
                    <span className="text-[9px] font-mono" style={{ color: 'var(--text-secondary)' }}>Sin desplazamientos</span>
                  </div>

                  {/* Opción A: Mostrar todos los submódulos clasificados */}
                  <button
                    type="button"
                    onClick={() => {
                      setViewScope('todas');
                      setIsDropdownOpen(false);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition cursor-pointer border"
                    style={{
                      backgroundColor: viewScope === 'todas' ? 'var(--accent-primary)' : 'var(--bg-surface-raised)',
                      borderColor: viewScope === 'todas' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      color: viewScope === 'todas' ? 'var(--accent-contrast)' : 'var(--text-primary)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: viewScope === 'todas' ? 'var(--accent-contrast)' : 'var(--accent-primary)' }} />
                      <div className="truncate">
                        <p className="font-semibold leading-tight" style={{ color: viewScope === 'todas' ? 'var(--accent-contrast)' : 'var(--text-primary)' }}>
                          Mostrar todos los submódulos clasificados
                        </p>
                        <p className="text-[10px]" style={{ color: viewScope === 'todas' ? 'var(--accent-contrast)' : 'var(--text-secondary)' }}>
                          Ver las 4 clasificaciones completas
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded font-bold"
                      style={{
                        backgroundColor: viewScope === 'todas' ? 'rgba(255,255,255,0.2)' : 'var(--badge-tag-bg)',
                        color: viewScope === 'todas' ? 'var(--accent-contrast)' : 'var(--accent-primary)',
                      }}
                    >
                      17
                    </span>
                  </button>

                  {/* Opciones individuales por clasificación */}
                  {groups.map((g) => {
                    const isSelected =
                      viewScope === 'solo_activa' && effectiveCategory === g.groupCategory;
                    const isWorkingOnThis = activeGroup.groupCategory === g.groupCategory;

                    return (
                      <button
                        key={g.groupCategory}
                        type="button"
                        onClick={() => {
                          setViewScope('solo_activa');
                          setSelectedCategory(g.groupCategory);
                          setIsDropdownOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition cursor-pointer border"
                        style={{
                          backgroundColor: isSelected ? 'var(--accent-primary)' : isWorkingOnThis ? 'var(--badge-tag-bg)' : 'var(--bg-surface-raised)',
                          borderColor: isSelected ? 'var(--accent-primary)' : isWorkingOnThis ? 'var(--accent-primary)' : 'var(--border-subtle)',
                          color: isSelected ? 'var(--accent-contrast)' : 'var(--text-primary)',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: isSelected ? 'var(--accent-contrast)' : isWorkingOnThis ? 'var(--accent-primary)' : 'var(--border-subtle)',
                            }}
                          />
                          <div className="truncate">
                            <p className="font-semibold leading-tight" style={{ color: isSelected ? 'var(--accent-contrast)' : 'var(--text-primary)' }}>
                              {g.groupName}
                            </p>
                            {isWorkingOnThis ? (
                              <span className="text-[9px] flex items-center gap-1 font-mono font-bold" style={{ color: isSelected ? 'var(--accent-contrast)' : 'var(--accent-primary)' }}>
                                ● Submódulo en uso aquí ({activeItem.shortLabel || activeItem.label})
                              </span>
                            ) : (
                              <span className="text-[10px]" style={{ color: isSelected ? 'var(--accent-contrast)' : 'var(--text-secondary)' }}>
                                {g.items.length} herramientas disponibles
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded font-bold"
                          style={{
                            backgroundColor: isSelected ? 'rgba(255,255,255,0.2)' : 'var(--badge-tag-bg)',
                            color: isSelected ? 'var(--accent-contrast)' : 'var(--accent-primary)',
                          }}
                        >
                          {g.items.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* ====================================================================
              4. BOTONES FINOS: Cambio de ventana entre clasificación de submódulos
                 (Cero barras de desplazamiento, cero cintas)
             ==================================================================== */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <span className="w-1 h-2 rounded-full" style={{ backgroundColor: 'var(--accent-primary)' }}></span>
                Cambio de Ventana
              </span>
              <span className="text-[10px] font-mono font-medium" style={{ color: 'var(--accent-primary)' }}>
                {viewScope === 'solo_activa' ? 'Ventana individual' : 'Todas las ventanas'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              <button
                type="button"
                data-active={viewScope === 'todas' ? 'true' : 'false'}
                onClick={() => {
                  setViewScope('todas');
                  setSelectedCategory('auto');
                }}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition text-center cursor-pointer border flex flex-col items-center justify-center ${
                  viewScope === 'todas'
                    ? 'filter-tab-active font-bold shadow-sm'
                    : 'filter-tab-inactive hover:opacity-85'
                }`}
                style={{
                  backgroundColor: viewScope === 'todas' ? 'var(--accent-primary)' : 'var(--bg-surface-raised)',
                  borderColor: viewScope === 'todas' ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: viewScope === 'todas' ? 'var(--accent-contrast)' : 'var(--text-primary)',
                }}
                title="Ver todas las clasificaciones de submódulos"
              >
                <span className={viewScope === 'todas' ? 'font-bold' : ''} style={{ color: viewScope === 'todas' ? 'var(--accent-contrast)' : 'var(--text-primary)' }}>Todas</span>
                <span
                  className="text-[9px] font-mono"
                  style={{ color: viewScope === 'todas' ? 'var(--accent-contrast)' : 'var(--text-secondary)' }}
                >
                  (17)
                </span>
              </button>

              {groups.map((g) => {
                const isSelected =
                  viewScope === 'solo_activa' && effectiveCategory === g.groupCategory;
                const isWorkingOnThis = activeGroup.groupCategory === g.groupCategory;

                return (
                  <button
                    key={g.groupCategory}
                    type="button"
                    data-active={isSelected ? 'true' : 'false'}
                    onClick={() => {
                      setViewScope('solo_activa');
                      setSelectedCategory(g.groupCategory);
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition text-center cursor-pointer border relative flex flex-col items-center justify-center ${
                      isSelected
                        ? 'filter-tab-active font-bold shadow-sm'
                        : 'filter-tab-inactive hover:opacity-85'
                    }`}
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-primary)' : isWorkingOnThis ? 'var(--badge-tag-bg)' : 'var(--bg-surface-raised)',
                      borderColor: isSelected ? 'var(--accent-primary)' : isWorkingOnThis ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      color: isSelected ? 'var(--accent-contrast)' : 'var(--text-primary)',
                    }}
                    title={`Cambiar ventana a ${g.groupName}`}
                  >
                    <div className="flex items-center gap-1">
                      {isWorkingOnThis && !isSelected && (
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--accent-primary)' }}
                          title="Submódulo en uso"
                        />
                      )}
                      <span className="truncate" style={{ color: isSelected ? 'var(--accent-contrast)' : 'var(--text-primary)' }}>
                        {categoryShortLabels[g.groupCategory] || g.groupName}
                      </span>
                    </div>
                    <span
                      className="text-[9px] font-mono"
                      style={{ color: isSelected ? 'var(--accent-contrast)' : 'var(--text-secondary)' }}
                    >
                      ({g.items.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ====================================================================
              5. BUSCADOR RÁPIDO DE HERRAMIENTAS
             ==================================================================== */}
          <div className="relative pt-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-secondary)' }} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar herramienta (ej: fotos, clientes, avalúo...)"
              className="w-full rounded-xl pl-8 pr-8 py-2 text-xs focus:outline-none transition shadow-xs border"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer hover:opacity-80"
                style={{ color: 'var(--text-secondary)' }}
                title="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          </div>
        </div>

        <div className={`${isMobileMenuExpanded ? 'block' : 'hidden'} lg:block space-y-4`}>
        {/* ====================================================================
            6. SUBMÓDULO ABIERTO ACTUALMENTE (Badge informativo rápido)
           ==================================================================== */}
        <div
          className="flex items-center justify-between gap-2 p-2 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-surface-raised)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center font-bold shrink-0 shadow-sm"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              <activeItem.icon className="w-3.5 h-3.5" style={{ color: 'var(--accent-contrast)' }} />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] uppercase font-bold tracking-wider block" style={{ color: 'var(--accent-primary)' }}>
                Submódulo en Trabajo
              </span>
              <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>{activeItem.label}</p>
            </div>
          </div>
          <span
            className="text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1 border"
            style={{
              backgroundColor: 'var(--badge-tag-bg)',
              color: 'var(--accent-primary)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: 'var(--accent-primary)' }}></span>
            Activo
          </span>
        </div>

        {/* ====================================================================
            7. LISTA DE SUBMÓDULOS CLASIFICADOS (Sin barras de desplazamiento
               ni opciones tipo cinta, con botones finos)
           ==================================================================== */}
        <div className="space-y-4">
          {displayedGroups.map((group, groupIdx) => (
            <div key={groupIdx} className="space-y-1.5">
              {/* Encabezado fino de la categoría */}
              <div className="px-2 pb-1 flex items-center justify-between border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent-primary)' }}></span>
                  {group.groupName}
                </span>
                <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                  {group.items.length} submódulos
                </span>
              </div>

              {/* Botones finos de los submódulos */}
              <div className="space-y-1.5 pt-0.5">
                {group.items.map((item) => {
                  const isActive = activeTab === item.id;
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      id={item.domId}
                      data-active={isActive ? 'true' : 'false'}
                      onClick={() => handleItemClick(item)}
                      title={item.description}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-3 transition-all group cursor-pointer border ${
                        isActive
                          ? 'filter-tab-active font-bold shadow-md'
                          : 'filter-tab-inactive hover:opacity-85'
                      }`}
                      style={{
                        backgroundColor: isActive
                          ? 'var(--accent-primary)'
                          : item.isAction
                          ? 'var(--badge-tag-bg)'
                          : 'var(--bg-surface)',
                        borderColor: isActive
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                        color: isActive
                          ? 'var(--accent-contrast)'
                          : 'var(--text-primary)',
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Icono con contenedor fino */}
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                          style={{
                            backgroundColor: isActive
                              ? 'rgba(255,255,255,0.2)'
                              : 'var(--bg-surface-raised)',
                            color: isActive
                              ? 'var(--accent-contrast)'
                              : 'var(--accent-primary)',
                          }}
                        >
                          <Icon
                            className="w-3.5 h-3.5"
                            style={{
                              color: isActive
                                ? 'var(--accent-contrast)'
                                : 'var(--accent-primary)',
                            }}
                          />
                        </div>

                        {/* Texto del submódulo */}
                        <div className="flex flex-col min-w-0">
                          <span
                            className="text-[12px] font-semibold truncate leading-tight"
                            style={{
                              color: isActive
                                ? 'var(--accent-contrast)'
                                : 'var(--text-primary)',
                              fontWeight: isActive ? 700 : 600,
                            }}
                          >
                            {item.label}
                          </span>
                          <span
                            className="text-[10px] truncate leading-tight mt-0.5"
                            style={{
                              color: isActive
                                ? 'var(--accent-contrast)'
                                : 'var(--text-secondary)',
                              opacity: isActive ? 0.9 : 1,
                            }}
                          >
                            {item.description}
                          </span>
                        </div>
                      </div>

                      {/* Insignias y marcador activo */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.badge !== undefined && (
                          <span
                            className="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold leading-none border"
                            style={{
                              backgroundColor: isActive
                                ? 'rgba(255,255,255,0.25)'
                                : 'var(--badge-tag-bg)',
                              color: isActive
                                ? 'var(--accent-contrast)'
                                : 'var(--accent-primary)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          >
                            {item.badge}
                          </span>
                        )}
                        {item.badgeLive && (
                          <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--accent-primary)' }}></span>
                        )}
                        {isActive ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-contrast)' }} />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 transition-colors shrink-0" style={{ color: 'var(--text-secondary)' }} />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {displayedGroups.length === 0 && (
            <div
              className="p-4 text-center rounded-xl text-xs space-y-1.5 border"
              style={{
                backgroundColor: 'var(--bg-surface-raised)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <p>No se encontraron herramientas con esa palabra.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setViewScope('todas');
                }}
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                Limpiar búsqueda y mostrar todos los submódulos
              </button>
            </div>
          )}
        </div>

        {/* Pie informativo */}
        <div className="pt-2 border-t text-center" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
            {viewScope === 'solo_activa'
              ? `Mostrando únicamente la clasificación: ${currentGroupObj.groupName}`
              : 'Mostrando todas las clasificaciones de submódulos sin desplazamientos'}
          </p>
        </div>
        </div>
      </div>
    </aside>
  );
};
