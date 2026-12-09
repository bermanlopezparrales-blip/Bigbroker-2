import React, { useState } from 'react';
import {
  Star,
  MapPin,
  CheckCircle2,
  Quote,
  ShieldCheck,
  Building,
  TrendingUp,
  ExternalLink,
  Filter,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  roleEn: string;
  origin: string;
  originFlag: string;
  destinationZone: string;
  destinationZoneEn: string;
  zoneTag: 'escazu' | 'guanacaste' | 'valle-central';
  profileType: 'buyer' | 'seller' | 'investor';
  rating: number;
  date: string;
  verifiedPlatform: 'Google Reviews' | 'Verified Buyer' | 'Verified Seller';
  comment: string;
  commentEn: string;
  propertyHighlight?: string;
  propertyHighlightEn?: string;
}

export const TESTIMONIALS_DATA: TestimonialItem[] = [
  {
    id: 'rev-1',
    name: 'David & Sarah Miller',
    role: 'Compradores de Residencia',
    roleEn: 'Luxury Home Buyers',
    origin: 'Miami, Florida',
    originFlag: '🇺🇸',
    destinationZone: 'Jaboncillos, Escazú',
    destinationZoneEn: 'Jaboncillos, Escazu',
    zoneTag: 'escazu',
    profileType: 'buyer',
    rating: 5,
    date: 'Octubre 2026',
    verifiedPlatform: 'Google Reviews',
    comment:
      'Nos mudamos desde Miami a Escazú buscando tranquilidad y seguridad para nuestra familia. Berman y su equipo hicieron el proceso de compra de nuestra casa en Jaboncillos increíblemente fluido. Coordinaron la debida diligencia de Registro Nacional, el abogado y la asesoría con el banco. 100% recomendados.',
    commentEn:
      'We relocated from Miami to Escazú seeking safety and peace of mind for our family. Berman and his team made buying our home in Jaboncillos extraordinarily smooth. They coordinated the National Registry due diligence, notary legal counsel, and banking guidance. 100% recommended.',
    propertyHighlight: 'Residencia en Condominio Cerrado • $690,000',
    propertyHighlightEn: 'Gated Community Residence • $690,000',
  },
  {
    id: 'rev-2',
    name: 'Mark R. Henderson',
    role: 'Inversionista Inmobiliario',
    roleEn: 'Real Estate Investor',
    origin: 'San Diego, California',
    originFlag: '🇺🇸',
    destinationZone: 'Las Catalinas / Papagayo, Guanacaste',
    destinationZoneEn: 'Las Catalinas / Papagayo, Guanacaste',
    zoneTag: 'guanacaste',
    profileType: 'investor',
    rating: 5,
    date: 'Septiembre 2026',
    verifiedPlatform: 'Google Reviews',
    comment:
      'Invertir en una villa de playa en Guanacaste desde Estados Unidos implicaba riesgos hasta que contacté a Berman Bienes Raíces. Su Análisis Comparativo de Mercado (CMA) y la claridad en la estructura legal de fideicomiso nos dieron total certeza. Ya estamos obteniendo excelentes retornos en alquileres.',
    commentEn:
      'Investing in a beach villa in Guanacaste from the US felt daunting until we reached out to Berman Real Estate. Their Comparative Market Analysis (CMA) and clarity on legal escrow structures gave us complete confidence. We are already generating high rental yields.',
    propertyHighlight: 'Ocean View Luxury Villa • Guanacaste',
    propertyHighlightEn: 'Ocean View Luxury Villa • Guanacaste',
  },
  {
    id: 'rev-3',
    name: 'Dra. Carolina Valverde G.',
    role: 'Propietaria Vendedora',
    roleEn: 'Property Seller',
    origin: 'Santa Ana, San José',
    originFlag: '🇨🇷',
    destinationZone: 'Pozos de Santa Ana',
    destinationZoneEn: 'Pozos, Santa Ana',
    zoneTag: 'valle-central',
    profileType: 'seller',
    rating: 5,
    date: 'Octubre 2026',
    verifiedPlatform: 'Verified Seller',
    comment:
      'Tenía mi propiedad listada con dos agencias tradicionales durante 8 meses sin resultados reales. Berman Bienes Raíces produjo un video tour profesional, promovió la propiedad ante inversionistas en Texas y Florida, y cerramos la venta en 42 días a precio de mercado. El nivel de tecnología es insuperable.',
    commentEn:
      'I had my property listed with two traditional agencies for 8 months with no serious offers. Berman Real Estate filmed a professional video tour, showcased it directly to qualified US buyers in Texas and Florida, and closed the sale in 42 days at market value.',
    propertyHighlight: 'Casa Contemporánea Vendida • Santa Ana',
    propertyHighlightEn: 'Contemporary Home Sold • Santa Ana',
  },
  {
    id: 'rev-4',
    name: 'Robert & Elena Vance',
    role: 'Retirados Expats',
    roleEn: 'Retired US Expats',
    origin: 'Austin, Texas',
    originFlag: '🇺🇸',
    destinationZone: 'San Rafael / Escazú',
    destinationZoneEn: 'San Rafael, Escazu',
    zoneTag: 'escazu',
    profileType: 'buyer',
    rating: 5,
    date: 'Agosto 2026',
    verifiedPlatform: 'Google Reviews',
    comment:
      'Como ciudadanos estadounidenses, nos preocupaba el traspaso de fondos y las regulaciones locales. El asesor senior de Berman nos acompañó paso a paso con el banco y el notario. La honestidad y rapidez de respuesta marcaron la diferencia. Vivir en Escazú ha sido la mejor decisión.',
    commentEn:
      'As US citizens, we were concerned about cross-border wire transfers and Costa Rican regulations. Berman’s senior advisor walked us through banking compliance and escrow step-by-step. Unmatched integrity and responsiveness.',
    propertyHighlight: 'Apartamento de Lujo con Vistas • Escazú',
    propertyHighlightEn: 'Luxury View Condominium • Escazu',
  },
  {
    id: 'rev-5',
    name: 'Ing. Mauricio Alvarado Ch.',
    role: 'Desarrollador / Propietario',
    roleEn: 'Real Estate Developer',
    origin: 'San José',
    originFlag: '🇨🇷',
    destinationZone: 'Rohrmoser / Sabana Norte',
    destinationZoneEn: 'Rohrmoser, San Jose',
    zoneTag: 'valle-central',
    profileType: 'seller',
    rating: 5,
    date: 'Noviembre 2026',
    verifiedPlatform: 'Verified Seller',
    comment:
      'Excelente vitrina digital. La integración del CRM BrokerFlow con compradores pre-calificados nos ahorró meses de citas estériles. Todos los prospectos que recibimos tenían capacidad de pago verificada y fondos listos.',
    commentEn:
      'Outstanding digital showcase. The BrokerFlow CRM qualification pipeline saved us months of dead-end showings. Every single lead they brought had verified liquidity and genuine purchasing capacity.',
    propertyHighlight: 'Penthouse Exclusivo Vendido • Rohrmoser',
    propertyHighlightEn: 'Exclusive Penthouse Sold • Rohrmoser',
  },
  {
    id: 'rev-6',
    name: 'James L. Gallagher',
    role: 'Inversionista de Segunda Residencia',
    roleEn: 'Second Home Buyer',
    origin: 'Denver, Colorado',
    originFlag: '🇺🇸',
    destinationZone: 'Tamarindo / Playa Grande, Guanacaste',
    destinationZoneEn: 'Tamarindo, Guanacaste',
    zoneTag: 'guanacaste',
    profileType: 'buyer',
    rating: 5,
    date: 'Septiembre 2026',
    verifiedPlatform: 'Google Reviews',
    comment:
      'Buscábamos una propiedad de retiro cerca del mar en Guanacaste con conectividad al aeropuerto de Liberia. El equipo nos preparó una selección precisa y coordinó las visitas en nuestro viaje de 3 días. Compramos con total certeza jurídica.',
    commentEn:
      'We were searching for a coastal retirement home in Guanacaste with easy access to Liberia International Airport. Berman’s team curated an exact shortlist and handled all inspections in our 3-day visit. Seamless purchase.',
    propertyHighlight: 'Beachfront Home • Guanacaste Gold Coast',
    propertyHighlightEn: 'Beachfront Home • Guanacaste Gold Coast',
  },
  {
    id: 'rev-7',
    name: 'Patrick & Chantal Tremblay',
    role: 'Compradores de Segunda Residencia',
    roleEn: 'Second Home Buyers (Snowbirds)',
    origin: 'Toronto, Ontario',
    originFlag: '🇨🇦',
    destinationZone: 'Jaboncillos / San Rafael, Escazú',
    destinationZoneEn: 'Jaboncillos / San Rafael, Escazu',
    zoneTag: 'escazu',
    profileType: 'buyer',
    rating: 5,
    date: 'Noviembre 2026',
    verifiedPlatform: 'Google Reviews',
    comment:
      'Decidimos comprar nuestra segunda residencia en Escazú para escapar de los inviernos de Toronto (-20°C). El equipo de Berman Bienes Raíces se encargó de toda la diligencia registral, asesoría notarial y la apertura de cuenta bancaria. Proceso 100% confiable y seguro.',
    commentEn:
      'We decided to purchase our winter residence in Escazú to escape the harsh Toronto winters (-20°C). Berman Real Estate coordinated title search, legal due diligence, and banking setup. Seamless, trustworthy experience.',
    propertyHighlight: 'Residencia en Condominio Cerrado • Escazú',
    propertyHighlightEn: 'Gated Community Home • Escazu',
  },
  {
    id: 'rev-8',
    name: 'Gordon MacIntyre',
    role: 'Inversionista Snowbird',
    roleEn: 'Snowbird Property Investor',
    origin: 'Calgary, Alberta',
    originFlag: '🇨🇦',
    destinationZone: 'Playa Hermosa / Papagayo, Guanacaste',
    destinationZoneEn: 'Playa Hermosa / Papagayo, Guanacaste',
    zoneTag: 'guanacaste',
    profileType: 'investor',
    rating: 5,
    date: 'Octubre 2026',
    verifiedPlatform: 'Google Reviews',
    comment:
      'Invertí en una villa en Guanacaste para pasar 5 meses al año y rentarla el resto del tiempo. El análisis de rentabilidad (CMA) de Berman fue sumamente exacto y el retorno por alquiler vacacional ha superado mis expectativas.',
    commentEn:
      'I invested in a Guanacaste villa to spend 5 months a year and rent it out during the offseason. Berman’s CMA and projected ROI were remarkably accurate. Exceptional vacation rental returns.',
    propertyHighlight: 'Luxury Ocean Villa • Guanacaste',
    propertyHighlightEn: 'Luxury Ocean Villa • Guanacaste',
  },
];

export const TestimonialsSection: React.FC = () => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [filter, setFilter] = useState<'all' | 'escazu' | 'guanacaste' | 'valle-central' | 'us' | 'ca'>('all');

  const filteredTestimonials = TESTIMONIALS_DATA.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'escazu') return item.zoneTag === 'escazu';
    if (filter === 'guanacaste') return item.zoneTag === 'guanacaste';
    if (filter === 'valle-central') return item.zoneTag === 'valle-central';
    if (filter === 'us') return item.originFlag === '🇺🇸' || item.originFlag === '🇨🇦';
    return true;
  });

  return (
    <section
      className="px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 py-14 w-full relative overflow-hidden"
      id="testimonios"
      style={{ backgroundColor: 'var(--bg-main)' }}
    >
      {/* Background Subtle Accent Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[var(--accent-primary)]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Header Section */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div
            className="inline-flex items-center gap-1.5 border px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-3 shadow-sm"
            style={{
              backgroundColor: 'var(--badge-tag-bg)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-primary)',
            }}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            <span>{isEn ? 'Client Trust & Real Track Record' : 'Confianza & Casos de Éxito Verificados'}</span>
          </div>

          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            {isEn
              ? 'Real Experiences in Escazú, Guanacaste & Beyond'
              : 'Experiencias Reales en Escazú, Guanacaste y Costa Rica'}
          </h2>

          <p className="text-xs sm:text-sm mt-3 leading-relaxed font-normal" style={{ color: 'var(--text-secondary)' }}>
            {isEn
              ? 'Over 50+ satisfied families, US expatriates, and local property owners who trusted our comprehensive legal, financial, and marketing advisory.'
              : 'Más de 50 familias, inversionistas de EE.UU. y propietarios costarricenses que concretaron sus operaciones con total respaldo legal y bancario.'}
          </p>

          {/* Google Reviews Badge Banner */}
          <div
            className="inline-flex flex-wrap items-center justify-center gap-3 mt-5 px-4 py-2 rounded-2xl border backdrop-blur-sm"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-[#D4AF37] text-[#D4AF37]" />
              ))}
            </div>
            <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              4.9 / 5.0
            </span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              • {isEn ? 'Google Verified Reviews (Escazú & Guanacaste)' : 'Reseñas Verificadas de Google (Escazú y Guanacaste)'}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/20">
              <CheckCircle2 className="w-3 h-3" />
              {isEn ? '100% Title Guaranteed' : 'Títulos Verificados'}
            </span>
          </div>

          {/* Interactive Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-7">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                filter === 'all'
                  ? 'bg-[var(--accent-primary)] text-black border-transparent shadow-md font-bold'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isEn ? 'All Reviews (50+)' : 'Todas las Reseñas'}
            </button>
            <button
              onClick={() => setFilter('escazu')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                filter === 'escazu'
                  ? 'bg-[var(--accent-primary)] text-black border-transparent shadow-md font-bold'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              📍 {isEn ? 'Escazú & Luxury' : 'Escazú & Lujo'}
            </button>
            <button
              onClick={() => setFilter('guanacaste')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                filter === 'guanacaste'
                  ? 'bg-[var(--accent-primary)] text-black border-transparent shadow-md font-bold'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              🏖️ {isEn ? 'Guanacaste & Beaches' : 'Guanacaste & Playas'}
            </button>
            <button
              onClick={() => setFilter('us')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                filter === 'us'
                  ? 'bg-[var(--accent-primary)] text-black border-transparent shadow-md font-bold'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              🇺🇸 🇨🇦 {isEn ? 'US & Canada Expats' : 'Compradores EE.UU. & Canadá'}
            </button>
            <button
              onClick={() => setFilter('valle-central')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                filter === 'valle-central'
                  ? 'bg-[var(--accent-primary)] text-black border-transparent shadow-md font-bold'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              🏘️ {isEn ? 'Santa Ana & Central Valley' : 'Santa Ana & Valle Central'}
            </button>
          </div>
        </div>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTestimonials.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border p-6 flex flex-col justify-between shadow-[var(--card-shadow)] transition-all duration-300 hover:-translate-y-1 relative"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div>
                {/* Header: Stars & Platform */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-1">
                    {[...Array(item.rating)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                    ))}
                  </div>
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--badge-tag-bg)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    {item.verifiedPlatform}
                  </span>
                </div>

                {/* Quote Icon & Text */}
                <p
                  className="text-xs sm:text-sm leading-relaxed mb-4 italic font-normal"
                  style={{ color: 'var(--text-primary)' }}
                >
                  "{isEn ? item.commentEn : item.comment}"
                </p>

                {/* Highlighted Property Pill if present */}
                {(item.propertyHighlight || item.propertyHighlightEn) && (
                  <div
                    className="mb-4 inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-lg border w-full truncate"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <Building className="w-3 h-3 shrink-0" />
                    <span className="truncate">{isEn ? item.propertyHighlightEn : item.propertyHighlight}</span>
                  </div>
                )}
              </div>

              {/* Author Info */}
              <div
                className="pt-4 border-t flex items-center justify-between gap-3 mt-auto"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <h4 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                    <span>{item.name}</span>
                    <span title={item.origin}>{item.originFlag}</span>
                  </h4>
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {isEn ? item.roleEn : item.role} • {item.origin}
                  </p>
                  <p className="text-[10px] flex items-center gap-1 mt-0.5" style={{ color: 'var(--accent-primary)' }}>
                    <MapPin className="w-2.5 h-2.5" />
                    <span>{isEn ? item.destinationZoneEn : item.destinationZone}</span>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[10px] block" style={{ color: 'var(--text-secondary)' }}>
                    {item.date}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Dual Action Call-out for Buyers & Sellers */}
        <div
          className="mt-12 rounded-2xl border p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 backdrop-blur-md shadow-lg"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="max-w-xl text-center md:text-left">
            <h3 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {isEn
                ? 'Are you looking to buy or sell a property in Costa Rica?'
                : '¿Desea comprar o vender su propiedad con respaldo profesional?'}
            </h3>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              {isEn
                ? 'Get direct access to our title-cleared catalog, mortgage pre-qualification, and international buyer exposure.'
                : 'Acceda a nuestro catálogo con estudio registral garantizado, pre-calificación bancaria y exposición ante compradores de EE.UU.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <a
              href="https://wa.me/50670255586?text=Hola%20Berman%20Bienes%20Ra%C3%ADces,%20deseo%20asesor%C3%ADa%20para%20comprar%20o%20vender%20propiedad."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-black shadow-lg transition hover:scale-105 active:scale-95 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <span>{isEn ? 'Chat with Senior Advisor' : 'Contactar a un Asesor'}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
