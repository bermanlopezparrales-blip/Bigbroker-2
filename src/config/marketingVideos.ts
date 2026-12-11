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
    badge: 'Guion 2 · Demo Real bermanbienesraices.com · 16:9 & 9:16',
    title: 'Por qué unos corredores cierran 3x más: Catálogo SEO, Colegaje, Smart Matching, Redes y Copiloto IA',
    duration: '00:49',
    summary:
      'Grabación real en vivo de BigBroker (ejemplo real bermanbienesraices.com) con voz femenina latinoamericana (es-CO-SalomeNeural): propiedades reales con SEO, fichas en Modo Agencia y Colegaje, CRM Smart Matching, Publicador en Redes Sociales y Copiloto IA.',
    videoUrl: '/videos/guion2-demo-berman-v2.mp4',
    verticalVideoUrl: '/videos/guion2-demo-berman-v2-vertical.mp4',
    posterUrl: '/videos/guion2-demo-berman-v2-poster.jpg',
    playerType: 'mp4',
    highlights: [
      'Catálogo real con SEO + Fichas en Modo Agencia y Colegaje + calculadora bancaria',
      'CRM con Smart Matching automático + Publicador en Redes Sociales en segundos',
      'Copiloto IA (Gemini) redactando anuncios y respuestas comerciales por ti',
    ],
    ctaLabel: 'Explorar Demo Interactiva ahora',
    scriptHook:
      '¿Por qué algunos corredores cierran 3 veces más que tú teniendo exactamente las mismas propiedades?',
  },
  {
    id: 'demo-ai-bot',
    category: 'bot_ia',
    badge: 'Guion 3 · Bot WhatsApp 24/7 + Agenda IA · 16:9 & 9:16',
    title: 'Bot WhatsApp 24/7 dentro del CRM + Asistente IA agendando visitas automáticamente',
    duration: '00:49',
    summary:
      'Demostración real dentro del CRM de BigBroker con voz femenina latinoamericana (es-CO-SalomeNeural): atención nocturna 24/7 por WhatsApp, calificación de presupuesto con IA y agendamiento automático en el calendario del CRM.',
    videoUrl: '/videos/guion3-bot-agenda-v2.mp4',
    verticalVideoUrl: '/videos/guion3-bot-agenda-v2-vertical.mp4',
    posterUrl: '/videos/guion3-bot-agenda-v2-poster.jpg',
    playerType: 'mp4',
    highlights: [
      'Bot WhatsApp 24/7 operando dentro del CRM (ejemplo real de atención a las 10:00 PM)',
      'Asistente IA calificando presupuesto y mostrando propiedades de tu cartera',
      'Agenda automática de visitas confirmadas en el calendario del CRM',
    ],
    ctaLabel: 'Reservar Plan Pro con Bot 24/7',
    scriptHook:
      'Son las 10:00 PM y un comprador te escribe por una casa de $300,000. Si tardas 10 minutos, se va con otra agencia.',
  },
];
