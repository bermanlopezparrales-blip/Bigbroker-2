export interface MarketingVideoItem {
  id: string;
  category: 'promo_ia' | 'demo_crm' | 'fichas_whatsapp' | 'bot_ia';
  badge: string;
  title: string;
  duration: string;
  summary: string;
  /** Video Horizontal 16:9 (Landing, YouTube, Facebook Ads) */
  videoUrl: string;
  /** Video Vertical 9:16 (Instagram Reels, TikTok, Meta Stories) */
  verticalVideoUrl?: string;
  /** Imagen miniatura opcional para reproductor MP4 */
  posterUrl?: string;
  /** Tipo de reproductor: 'iframe' para YouTube/Vimeo/Loom o 'mp4' para MP4 directo */
  playerType: 'iframe' | 'mp4';
  highlights: string[];
  ctaLabel: string;
  scriptHook: string;
}

export const MARKETING_VIDEOS: MarketingVideoItem[] = [
  {
    id: 'ai-promo-main',
    category: 'promo_ia',
    badge: 'Guion 1 · Promo IA · 16:9 & 9:16',
    title: 'Dolor de WhatsApp: Cómo cerrar 3x más ventas sin perder clientes',
    duration: '00:46',
    summary:
      'Anuncio oficial con voz femenina latinoamericana natural, movimiento cinematográfico estabilizado y subtítulos dinámicos. Disponible en formato Horizontal (16:9) y Vertical (9:16) para Meta Ads y Reels.',
    videoUrl: '/videos/guion1-dolor-whatsapp.mp4',
    verticalVideoUrl: '/videos/guion1-dolor-whatsapp-vertical.mp4',
    posterUrl: '/videos/guion1-dolor-whatsapp-poster.jpg',
    playerType: 'mp4',
    highlights: [
      'Catálogo propio con tu marca y SEO independiente (sin competir con otros corredores)',
      'Envío de fichas profesionales con calculadora hipotecaria en 2 clics por WhatsApp',
      'Instalación directa en PC, Mac, Android e iOS (PWA sin esperar tiendas)',
    ],
    ctaLabel: 'Quiero probar BigBroker 2 gratis',
    scriptHook:
      '¿Todavía mandas 20 fotos sueltas por WhatsApp? Estás perdiendo clientes todos los días.',
  },
  {
    id: 'demo-crm-matching',
    category: 'demo_crm',
    badge: 'Guion 2 · Grabación Real de Pantalla + Voz IA · 16:9 & 9:16',
    title: 'Demo "El Efecto Wow": Recorrido real de BigBroker 2 en 39 segundos',
    duration: '00:39',
    summary:
      'Grabación real en vivo de la interfaz de BigBroker 2 (Escritorio 16:9 y Móvil 9:16) narrada con voz femenina latinoamericana: catálogo con SEO, fichas pro, calculadora ROI y planes.',
    videoUrl: '/videos/guion2-demo-crm.mp4',
    verticalVideoUrl: '/videos/guion2-demo-crm-vertical.mp4',
    posterUrl: '/videos/guion2-demo-crm-poster.jpg',
    playerType: 'mp4',
    highlights: [
      'Catálogo web propio con SEO + Fichas en Modo Agencia y Colegaje',
      'Smart Matching automático entre requerimientos y propiedades activas',
      'Copiloto IA redactando anuncios y respuestas comerciales en segundos',
    ],
    ctaLabel: 'Explorar Demo Interactiva ahora',
    scriptHook:
      'Mira cómo un corredor independiente proyecta la imagen de una agencia internacional en menos de 60 segundos.',
  },
  {
    id: 'demo-ai-bot',
    category: 'bot_ia',
    badge: 'Guion 3 · Plan Pro Bot 24/7 · 16:9 & 9:16',
    title: 'Bot WhatsApp 24/7 con IA calificando compradores mientras duermes',
    duration: '00:38',
    summary:
      'Video comercial enfocado en agencias y corredores que reciben consultas nocturnas: el asistente IA califica presupuesto, muestra cartera y deja visitas agendadas.',
    videoUrl: '/videos/guion3-bot-whatsapp.mp4',
    verticalVideoUrl: '/videos/guion3-bot-whatsapp-vertical.mp4',
    posterUrl: '/videos/guion3-bot-whatsapp-poster.jpg',
    playerType: 'mp4',
    highlights: [
      'Respuesta instantánea 24/7 en WhatsApp incluso a las 10:00 PM',
      'Calificación automática de presupuesto y muestra propiedades de tu cartera',
      'Despierta con el cliente perfilado y la visita lista para cerrar',
    ],
    ctaLabel: 'Reservar Plan Pro con Bot 24/7',
    scriptHook:
      '¿Qué pasa cuando un comprador te escribe a las 10 de la noche por una casa de $250,000?',
  },
];
