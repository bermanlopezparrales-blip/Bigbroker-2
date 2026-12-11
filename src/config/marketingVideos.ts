export interface MarketingVideoItem {
  id: string;
  category: 'promo_ia' | 'demo_crm' | 'fichas_whatsapp' | 'bot_ia';
  badge: string;
  title: string;
  duration: string;
  summary: string;
  /** Pega aquí tu enlace de YouTube (embed), Vimeo, Loom o MP4 directo en Cloudflare R2 */
  videoUrl: string;
  /** Imagen miniatura opcional para reproductor MP4 */
  posterUrl?: string;
  /** Tipo de reproductor: 'iframe' para YouTube/Vimeo/Loom o 'mp4' para Cloudflare R2 */
  playerType: 'iframe' | 'mp4';
  highlights: string[];
  ctaLabel: string;
  scriptHook: string;
}

export const MARKETING_VIDEOS: MarketingVideoItem[] = [
  {
    id: 'ai-promo-main',
    category: 'promo_ia',
    badge: 'Video Promocional IA · 44s · EN VIVO',
    title: 'Guion 1: Cómo cerrar 3x más ventas inmobiliarias sin perder leads en WhatsApp',
    duration: '00:44',
    summary:
      'Video promocional oficial creado con Inteligencia Artificial (locución neuronal Costa Rica + escenas cinematográficas + subtítulos dinámicos), listo para la landing, Meta Ads y Reels.',
    videoUrl: '/videos/guion1-dolor-whatsapp.mp4',
    posterUrl: '/videos/guion1-poster.jpg',
    playerType: 'mp4',
    highlights: [
      'Catálogo propio con tu marca y SEO independiente (sin competir con otros corredores)',
      'Envío de fichas profesionales con calculadora hipotecaria en 2 clics por WhatsApp',
      'Instalación directa en PC, Mac, Android e iOS (PWA sin esperar tiendas)',
    ],
    ctaLabel: 'Quiero probar BigBroker 2 gratis',
    scriptHook:
      '¿Cuántas comisiones de $5,000+ has perdido este año por responder tarde o mandar fotos desordenadas por WhatsApp?',
  },
  {
    id: 'demo-crm-matching',
    category: 'demo_crm',
    badge: 'Demo Real de Uso · 2 min',
    title: 'Recorrido completo: CRM Multi-Agente, Smart Matching y Alertas',
    duration: '02:15',
    summary:
      'Mira cómo gestionas tu cartera de propiedades, filtras compradores calificados por presupuesto/zona y cruzas automáticamente qué propiedad encaja con cada cliente.',
    videoUrl: '',
    playerType: 'mp4',
    highlights: [
      'Directorio centralizado de clientes con historial, etapa y recordatorios',
      'Smart Matching automático entre requerimientos y propiedades activas',
      'Control de permisos por rol (Director Titular vs. Asesores del equipo)',
    ],
    ctaLabel: 'Explorar Demo Interactiva ahora',
    scriptHook:
      'En menos de 30 segundos encuentras qué cliente de tu base de datos puede comprar hoy la propiedad que acabas de captar.',
  },
  {
    id: 'demo-fichas-vcard',
    category: 'fichas_whatsapp',
    badge: 'Demo Real de Uso · 90s',
    title: 'Fichas Técnicas Pro, Tarjeta Digital vCard y Calculadora Bancaria',
    duration: '01:30',
    summary:
      'Aprende a compartir fichas limpias con modo marca propia o modo colegaje (white-label) listas para enviar a compradores y colegas sin exponer tus datos sensibles.',
    videoUrl: '',
    playerType: 'mp4',
    highlights: [
      'Modo Colegaje (sin marca) y Modo Agencia en 1 solo clic',
      'Calculadora hipotecaria integrada (USD / CRC) y gastos de cierre',
      'Tarjeta digital profesional con QR y descarga directa a contactos',
    ],
    ctaLabel: 'Ver planes y precios',
    scriptHook:
      'Deja de mandar 25 fotos sueltas y PDFs pesados: envía un enlace elegante que convierte curiosos en visitas agendadas.',
  },
  {
    id: 'demo-ai-bot',
    category: 'bot_ia',
    badge: 'Plan Pro & ProMaster · 2 min',
    title: 'Copiloto IA (Gemini) + Bot WhatsApp 24/7 calificando compradores',
    duration: '02:00',
    summary:
      'Descubre cómo la IA redacta descripciones persuasivas, genera estudios comparativos (CMA) y atiende consultas de WhatsApp incluso mientras duermes o estás en visita.',
    videoUrl: '',
    playerType: 'mp4',
    highlights: [
      'Redacción automática de anuncios, copies para redes y respuestas comerciales',
      'Bot WhatsApp 24/7 que pregunta zona, presupuesto y agenda visitas',
      'Control humano instantáneo para tomar la conversación cuando el lead está listo',
    ],
    ctaLabel: 'Reservar Plan Pro con Bot 24/7',
    scriptHook:
      'Un asistente inmobiliario con IA trabajando 24/7 por menos de lo que cuesta un café al día.',
  },
];
