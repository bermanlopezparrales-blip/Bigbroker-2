export type TrackingChannel = 'WHATSAPP' | 'WHATSAPP_VIRAL' | 'WEB_ORGANICO' | 'EMAIL';

export type TrackingStatus = 'PENDIENTE' | 'ABIERTO' | 'LEAD_CALIENTE' | 'ATENDIDO';

export type TrackingActionTaken = 'NINGUNA' | 'AGENDADA' | 'CONTACTADA' | 'DESCARTADA';

export type ActionUrgency = 'URGENTE' | 'ALTA' | 'MEDIA' | 'BAJA';

export interface TrackingLocationInfo {
  country: string;
  countryCode: string;
  region: string;
  city: string;
  ip?: string;
}

export interface PropertyShareRecord {
  id: string;
  channel: TrackingChannel;
  propertyId: string;
  propertyRef: string;
  propertyTitle: string;
  propertyPrice?: number;
  propertyImage?: string;
  clientId?: string;
  clientNombre?: string;
  clientTelefono?: string;
  clientEmail?: string;
  asesor?: string;
  advisorEmail?: string;
  timestamp: string; // ISO string
  trackingToken: string;
  opensCount: number;
  firstOpenedAt?: string;
  lastOpenedAt?: string;
  totalDurationSeconds: number;
  photosViewed: number;
  interactedWithGallery: boolean;
  downloadedPdf: boolean;
  interestScore: number; // 0 a 100
  status: TrackingStatus;
  actionTaken: TrackingActionTaken;
  actionNotes?: string;
  actionDate?: string;
  appointmentId?: string;
  location?: TrackingLocationInfo;
  sectionsViewed?: string[];
  clickedCtas?: string[];
  interactionEvents?: Array<{ type: string; label: string; at: string }>;
}

export interface NextBestActionItem {
  shareId: string;
  clientId?: string;
  clientNombre: string;
  clientTelefono?: string;
  clientEmail?: string;
  propertyId: string;
  propertyRef: string;
  propertyTitle: string;
  propertyPrice?: number;
  channel: TrackingChannel;
  totalDurationSeconds: number;
  photosViewed: number;
  opensCount: number;
  timestamp?: string;
  lastOpenedAt?: string;
  interestScore: number;
  urgency: ActionUrgency;
  diagnosis: string;
  recommendedAction: string;
  suggestedWhatsAppMessage: string;
  location?: TrackingLocationInfo;
  sectionsViewed?: string[];
  clickedCtas?: string[];
  interactionEvents?: Array<{ type: string; label: string; at: string }>;
  calendarPreFill: {
    title: string;
    clientName: string;
    clientPhone?: string;
    propertyRef: string;
    propertyTitle: string;
    location?: string;
    notes: string;
  };
}

export interface PropertyRankingItem {
  propertyId: string;
  propertyRef: string;
  propertyTitle: string;
  propertyPrice?: number;
  propertyImage?: string;
  totalShares: number;
  whatsappShares: number;
  organicVisits: number;
  emailShares: number;
  uniqueOpens: number;
  openRatePct: number;
  avgDurationSeconds: number;
  hotLeadsCount: number;
  sharesList: PropertyShareRecord[];
}

export interface GeographicStatItem {
  name: string;
  count: number;
  pct: number;
}

export interface GeographicSegmentation {
  topCountries: GeographicStatItem[];
  topCantonesCR: GeographicStatItem[];
}

export interface TrackingAnalyticsResponse {
  kpis: {
    totalWhatsApp: number;
    totalOrganic: number;
    totalEmail: number;
    totalShares: number;
    totalOpens: number;
    openRatePct: number;
    avgDurationSeconds: number;
    hotLeadsCount: number;
  };
  rankingProperties: PropertyRankingItem[];
  priorityRadar: NextBestActionItem[];
  recentShares: PropertyShareRecord[];
  geographicStats?: GeographicSegmentation;
  digestSchedule: {
    morningHour: string;
    afternoonHour: string;
    lastMorningSent?: string;
    lastAfternoonSent?: string;
  };
}
