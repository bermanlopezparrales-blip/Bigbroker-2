import { Property } from '../types';

export const DEFAULT_SEO = {
  title: 'Berman Bienes Raíces | Propiedades en Escazú, Guanacaste y Costa Rica',
  titleEn: 'Berman Real Estate | Luxury Homes in Escazu, Guanacaste & Costa Rica',
  description:
    'Berman Bienes Raíces - Especialistas en residencias de lujo, condominios y propiedades exclusivas en Escazú, Santa Ana, Guanacaste y Costa Rica. Asesoría integral legal, bancaria y técnica.',
  descriptionEn:
    'Berman Real Estate - Specialists in luxury homes, gated communities, and high-yield properties in Escazú, Santa Ana, Guanacaste, and Costa Rica. Turnkey legal and banking guidance for US & international buyers.',
  siteName: 'Berman Bienes Raíces',
  image: '/icon-512.png',
};

/**
 * Normaliza y formatea texto para URLs y slugs amigables para SEO
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Quitar tildes
    .replace(/[^a-z0-9]+/g, '-') // Reemplazar caracteres especiales por guión
    .replace(/^-+|-+$/g, ''); // Quitar guiones al inicio o fin
}

/**
 * Genera un slug SEO amigable para una propiedad
 * Ejemplo: /propiedad/venta-casa-lujo-jaboncillos-escazu-bbr101
 */
export function generatePropertySlug(property: Property): string {
  const operacion = slugify(property.operation || 'venta');
  const categoria = slugify(property.category || 'propiedad');
  const zona = slugify(property.canton || property.distrito || property.zone || 'costa-rica');
  const ref = slugify(property.ref || property.id);
  return `${operacion}-${categoria}-${zona}-${ref}`;
}

/**
 * Actualiza dinámicamente las etiquetas de cabecera (Meta Title, Description, OG, Twitter y Canonical)
 */
export function updatePageSeo(options: {
  title: string;
  description: string;
  image?: string;
  url?: string;
  type?: string;
}) {
  if (typeof document === 'undefined') return;

  // 1. Title
  document.title = options.title;

  // 2. Meta Description
  let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (!metaDesc) {
    metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    document.head.appendChild(metaDesc);
  }
  metaDesc.content = options.description;

  // 3. OpenGraph tags
  const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
  if (ogTitle) ogTitle.content = options.title;

  const ogDesc = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
  if (ogDesc) ogDesc.content = options.description;

  if (options.image) {
    const ogImg = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
    if (ogImg) ogImg.content = options.image;

    const twImg = document.querySelector<HTMLMetaElement>('meta[name="twitter:image"]');
    if (twImg) twImg.content = options.image;
  }

  if (options.url) {
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = options.url;
  }

  // 4. Twitter Cards
  const twTitle = document.querySelector<HTMLMetaElement>('meta[name="twitter:title"]');
  if (twTitle) twTitle.content = options.title;

  const twDesc = document.querySelector<HTMLMetaElement>('meta[name="twitter:description"]');
  if (twDesc) twDesc.content = options.description;
}

/**
 * Inyecta microdatos Schema.org estructurados (JSON-LD) para que Google y motores IA indexen la propiedad
 */
export function injectPropertySchema(property: Property, isEn = false) {
  if (typeof document === 'undefined') return;

  const scriptId = 'bf-property-dynamic-schema';
  let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = scriptId;
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }

  const priceValue = property.priceUsd || property.priceCrc || 0;
  const priceCurrency = property.priceUsd ? 'USD' : 'CRC';
  const formattedPrice = property.priceUsd
    ? `$${Number(property.priceUsd).toLocaleString('en-US')}`
    : `₡${Number(property.priceCrc).toLocaleString('es-CR')}`;

  const locationText = [property.distrito, property.canton, property.provincia || 'Costa Rica']
    .filter(Boolean)
    .join(', ');

  const titleText = isEn && property.titleEn ? property.titleEn : property.title;
  const descText = property.description || `${titleText} en ${locationText}. Exclusiva propiedad gestionada por Berman Bienes Raíces.`;

  const schemaData = {
    '@context': 'https://schema.org',
    '@type': 'SingleFamilyResidence',
    '@id': `${window.location.origin}/#property-${property.id}`,
    name: titleText,
    description: descText,
    image: property.imageUrl ? [property.imageUrl] : undefined,
    numberOfBedrooms: property.bedrooms || undefined,
    numberOfBathroomsTotal: property.bathrooms || undefined,
    floorSize: property.constructionM2
      ? {
          '@type': 'QuantitativeValue',
          value: property.constructionM2,
          unitCode: 'MTK',
        }
      : undefined,
    address: {
      '@type': 'PostalAddress',
      addressLocality: property.canton || property.location || 'Escazú',
      addressRegion: property.provincia || 'San José',
      addressCountry: 'CR',
    },
    geo:
      property.lat && property.lng
        ? {
            '@type': 'GeoCoordinates',
            latitude: property.lat,
            longitude: property.lng,
          }
        : undefined,
    offers: {
      '@type': 'Offer',
      price: priceValue,
      priceCurrency: priceCurrency,
      priceValidUntil: '2027-12-31',
      availability:
        property.status === 'SOLD'
          ? 'https://schema.org/SoldOut'
          : 'https://schema.org/InStock',
      seller: {
        '@type': ['RealEstateAgent', 'LocalBusiness'],
        name: 'Berman Bienes Raíces',
        url: window.location.origin,
        telephone: '+506 7025-5586',
        email: 'bermanlopezparrales@gmail.com',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Contiguo a servicentro Nicoya',
          addressLocality: 'Nicoya',
          addressRegion: 'Guanacaste',
          postalCode: '50201',
          addressCountry: 'CR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 10.1683281,
          longitude: -85.4511061,
        },
      },
    },
  };

  scriptEl.textContent = JSON.stringify(schemaData, null, 2);

  // Actualizar también los metas de la página
  const pageTitle = `${titleText} | ${formattedPrice} | Berman Bienes Raíces`;
  const pageDesc = `${titleText} en ${locationText}. ${
    property.bedrooms ? property.bedrooms + ' hab, ' : ''
  }${property.bathrooms ? property.bathrooms + ' baños, ' : ''}${
    property.constructionM2 ? property.constructionM2 + ' m² const. ' : ''
  }Asesoría legal, peritaje certificado y financiamiento bancario en Costa Rica.`;

  updatePageSeo({
    title: pageTitle,
    description: pageDesc,
    image: property.imageUrl,
    url: `${window.location.origin}?prop=${property.id}`,
    type: 'article',
  });
}

/**
 * Restaura el SEO general del sitio web
 */
export function resetDefaultSeo(isEn = false) {
  if (typeof document === 'undefined') return;

  const scriptEl = document.getElementById('bf-property-dynamic-schema');
  if (scriptEl) {
    scriptEl.remove();
  }

  updatePageSeo({
    title: isEn ? DEFAULT_SEO.titleEn : DEFAULT_SEO.title,
    description: isEn ? DEFAULT_SEO.descriptionEn : DEFAULT_SEO.description,
    image: `${window.location.origin}${DEFAULT_SEO.image}`,
    url: window.location.origin,
    type: 'website',
  });
}
