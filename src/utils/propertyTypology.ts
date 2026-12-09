import { Property } from '../types';

export interface PropertyTypologyAnalysis {
  isLot: boolean;
  hasStructureOnLot: boolean;
  isPureLot: boolean;
  isApartment: boolean;
  isCondo: boolean;
  isTower: boolean;
  isIndependentHouse: boolean;
  styleLabel: string;
  styleLabelEn: string;
  parkingCount: number;
  showParking: boolean;
  showCondoFee: boolean;
  cuotaCondominalUsd: number;
  cuotaCondominalCrc: number;
}

/**
 * Analiza la tipología de una propiedad según su categoría, título, descripción y estilo configurado.
 * Discierne con precisión entre:
 * - Lote puro (sin estructuras, sin cuartos, sin autos innecesarios).
 * - Lote con estructuras (quintas, fincas con casa de peón o rancho).
 * - Casa en condominio.
 * - Casa independiente (fuera de condominio, sin cuota condominal).
 * - Apartamento en condominio / torre (en venta o alquiler).
 */
export function analyzePropertyTypology(
  property: Property,
  exchangeRate: number = 455
): PropertyTypologyAnalysis {
  const cat = (property.category || '').toLowerCase();
  const title = (property.title || '').toLowerCase();
  const desc = (property.description || '').toLowerCase();
  const style = (property.propertyTypeStyle || '').toUpperCase();

  const isCategoryLot = cat.includes('lote') || cat.includes('terreno');
  const constM2 = Number(property.constructionM2) || 0;
  
  // Si explícitamente se marcó con estructuras o si un lote tiene más de 20m² de construcción
  const hasExplicitStructure =
    property.hasStructureOnLot === true ||
    style === 'LOTE_CON_ESTRUCTURAS' ||
    (isCategoryLot && constM2 > 20);

  const isPureLot = isCategoryLot && !hasExplicitStructure;
  const isLotWithStructure = isCategoryLot && hasExplicitStructure;
  const isLot = isCategoryLot;

  // Torre / Apartamento
  const isTower =
    style === 'TORRE' ||
    cat.includes('apartamento') ||
    cat.includes('penthouse') ||
    title.includes('en torre') ||
    title.includes('apartamento') ||
    desc.includes('en torre');

  const isApartment = cat.includes('apartamento') || cat.includes('penthouse') || isTower;

  // Condominio
  const isExplicitCondo =
    style === 'CONDOMINIO' ||
    cat.includes('condominio') ||
    title.includes('condominio') ||
    title.includes('residencial privado') ||
    desc.includes('en condominio');

  const isExplicitOutCondo =
    style === 'FUERA_DE_CONDOMINIO' ||
    title.includes('independiente') ||
    desc.includes('casa independiente') ||
    desc.includes('fuera de condominio');

  let isCondo = false;
  if (isExplicitOutCondo) {
    isCondo = false;
  } else if (isExplicitCondo || isTower) {
    isCondo = true;
  }

  const isIndependentHouse = !isLot && !isApartment && !isCondo;

  // Número de parqueos / autos
  let parkingCount = 0;
  if (property.parking !== undefined && property.parking !== null && property.parking !== '') {
    parkingCount = Number(property.parking) || 0;
  } else {
    // Si no está explícito en el campo parking, buscar en descripción
    const match = desc.match(/(\d+)\s*(?:parqueos|parqueo|estacionamientos|estacionamiento|cocheras|cochera|garaje|garajes|autos|vehículos|vehiculos)/i);
    if (match) {
      parkingCount = parseInt(match[1], 10);
    } else if (!isPureLot) {
      // Valor por defecto razonable para casas / apartamentos
      parkingCount = isApartment ? 1 : 2;
    }
  }

  // En lote puro NO se muestran estacionamientos ni habitaciones
  const showParking = !isPureLot && (parkingCount > 0 || !isLot);

  // Cuota Condominal (HOA):
  // Solo se muestra en compra/venta para propiedades EN CONDOMINIO o TORRE.
  // NO se muestra en alquileres (la cuota ya está incluida en el canon o la paga el arrendador).
  // NO se muestra en casas independientes ni en lotes independientes.
  const isRental = property.operation === 'ALQUILER';
  let showCondoFee = false;
  let cuotaUsd = property.cuotaCondominalUsd || 0;
  let cuotaCrc = property.cuotaCondominalCrc || 0;

  if (isCondo && !isRental) {
    showCondoFee = true;
    if (!cuotaUsd && !cuotaCrc) {
      // Buscar en descripción si hay mención ej: "cuota: $150" o "cuota de ₡75.000"
      const matchUsd = desc.match(/(?:cuota|mantenimiento|condominal)[^$0-9]{0,20}\$\s*(\d+(?:[.,]\d+)?)/i);
      const matchCrc = desc.match(/(?:cuota|mantenimiento|condominal)[^₡0-9]{0,20}₡\s*(\d+(?:[.,]\d+)?)/i);
      if (matchUsd) {
        cuotaUsd = parseFloat(matchUsd[1].replace(',', ''));
      } else if (matchCrc) {
        cuotaCrc = parseFloat(matchCrc[1].replace('.', ''));
      } else {
        // Estimación estándar por defecto si es condominio sin cuota fijada
        cuotaUsd = isTower ? 180 : 120;
      }
    }
    if (cuotaUsd > 0 && !cuotaCrc) {
      cuotaCrc = Math.round(cuotaUsd * exchangeRate);
    } else if (cuotaCrc > 0 && !cuotaUsd) {
      cuotaUsd = Math.round(cuotaCrc / exchangeRate);
    }
  }

  // Estilo textual (Etiqueta descriptiva)
  let styleLabel = 'Casa Independiente';
  let styleLabelEn = 'Single Family House';

  if (isPureLot) {
    if (isCondo) {
      styleLabel = 'Lote en Condominio';
      styleLabelEn = 'Gated Community Lot';
    } else {
      styleLabel = 'Lote Independiente';
      styleLabelEn = 'Independent Land / Lot';
    }
  } else if (isLotWithStructure) {
    styleLabel = isCondo ? 'Lote con Estructuras en Condominio' : 'Lote / Finca con Estructuras';
    styleLabelEn = isCondo ? 'Lot with Structures in Condominium' : 'Land / Lot with Built Structures';
  } else if (isTower) {
    styleLabel = 'Apartamento en Torre';
    styleLabelEn = 'Tower Apartment / Condominium';
  } else if (isApartment) {
    styleLabel = 'Apartamento en Condominio';
    styleLabelEn = 'Condominium Apartment';
  } else if (isCondo) {
    styleLabel = 'Casa en Condominio';
    styleLabelEn = 'Gated Community House';
  } else {
    styleLabel = 'Casa Independiente';
    styleLabelEn = 'Independent Private House';
  }

  return {
    isLot,
    hasStructureOnLot: isLotWithStructure,
    isPureLot,
    isApartment,
    isCondo,
    isTower,
    isIndependentHouse,
    styleLabel,
    styleLabelEn,
    parkingCount,
    showParking,
    showCondoFee,
    cuotaCondominalUsd: cuotaUsd,
    cuotaCondominalCrc: cuotaCrc,
  };
}
