/**
 * Costa Rica Administrative Territorial Division (DTA)
 * Canonical dataset for 7 Provinces, official Cantons and Districts.
 * Strictly prevents cross-province mixing (e.g., Guanacaste mixed with San José cantons).
 */

export const COSTA_RICA_PROVINCIAS = [
  'San José',
  'Alajuela',
  'Cartago',
  'Heredia',
  'Guanacaste',
  'Puntarenas',
  'Limón',
] as const;

export type CostaRicaProvincia = (typeof COSTA_RICA_PROVINCIAS)[number];

export const COSTA_RICA_GEO: Record<string, Record<string, string[]>> = {
  'San José': {
    'Escazú': ['San Rafael', 'Jaboncillos', 'Guachipelín', 'Escazú Centro', 'San Antonio', 'Trejos Montealegre'],
    'Santa Ana': ['Pozos', 'Lindora', 'Santa Ana Centro', 'Piedades', 'Salitral', 'Brasil', 'Uruca'],
    'San José': ['Rohrmoser', 'Sabana', 'Pavas', 'Mata Redonda', 'Carmen', 'Paseo Colón', 'Merced', 'Hospital', 'Catedral', 'Zapote', 'San Francisco de Dos Ríos', 'Uruca', 'Hatillo', 'San Sebastián'],
    'Curridabat': ['Curridabat Centro', 'Granadilla', 'Sánchez', 'Pinares', 'Guayabos', 'Tirrases'],
    'Montes de Oca': ['San Pedro', 'Sabanilla', 'Mercedes', 'San Rafael', 'Barrio Dent', 'Los Yoses'],
    'Moravia': ['San Vicente', 'San Jerónimo', 'La Trinidad'],
    'Tibás': ['San Juan', 'Cinco Esquinas', 'Anselmo Llorente', 'León XIII', 'Colima'],
    'Goicoechea': ['Guadalupe', 'San Francisco', 'Calle Blancos', 'Mata de Plátano', 'Ipís', 'Rancho Redondo', 'Purral'],
    'Vázquez de Coronado': ['San Isidro', 'San Rafael', 'Dulce Nombre de Jesús', 'Patalillo', 'Cascajal'],
    'Mora': ['Ciudad Colón', 'Guácima', 'Piedras Negras', 'Picagres', 'Jaris', 'Quitirrisí'],
    'Puriscal': ['Santiago', 'Barbacoas', 'Mercedes Sur', 'Grifo Alto', 'San Rafael', 'Candelarita', 'Desamparaditos', 'San Antonio', 'Chires'],
    'Desamparados': ['Desamparados Centro', 'San Miguel', 'San Juan de Dios', 'San Rafael Arriba', 'San Antonio', 'Frailes', 'Patarrá', 'Gravilias', 'Los Guido'],
    'Alajuelita': ['Alajuelita Centro', 'San Josecito', 'San Antonio', 'Concepción', 'San Felipe'],
    'Aserrí': ['Aserrí Centro', 'Tarbaca', 'Vuelta de Jorco', 'San Gabriel', 'Legua', 'Monterrey', 'Salitrillos'],
    'Tarrazú': ['San Marcos', 'San Lorenzo', 'San Carlos'],
    'Dota': ['Santa María', 'Jardín', 'Copey'],
    'León Cortés Castro': ['San Pablo', 'San Andrés', 'Llano Bonito', 'San Isidro', 'Santa Cruz', 'San Antonio'],
    'Turrubares': ['San Pablo', 'San Pedro', 'San Juan de Mata', 'San Luis', 'Carara'],
    'Pérez Zeledón': ['San Isidro de El General', 'El General', 'Daniel Flores', 'Rivas', 'San Pedro', 'Platanares', 'Pejibaye', 'Cajón', 'Barú', 'Río Nuevo', 'Páramo', 'La Amistad'],
  },
  'Alajuela': {
    'Alajuela': ['Alajuela Centro', 'San José (El Coyol)', 'La Guácima', 'San Antonio', 'San Rafael', 'Río Segundo', 'Carrizal', 'Tambor', 'Garita', 'Turrúcares', 'Sabanilla', 'San Isidro', 'Desamparados'],
    'San Ramón': ['San Ramón Centro', 'Santiago', 'San Juan', 'Piedades Norte', 'Piedades Sur', 'San Rafael', 'San Isidro', 'Ángeles', 'Alfaro', 'Volio', 'Concepción', 'Zapotal', 'Peñas Blancas'],
    'Grecia': ['Grecia Centro', 'San Isidro', 'San José', 'San Roque', 'Tacares', 'Puente de Piedra', 'Bolívar'],
    'San Carlos': ['Ciudad Quesada', 'La Fortuna', 'Aguas Zarcas', 'Florencia', 'Venecia', 'Pital', 'La Tigra', 'La Palmera', 'Venado', 'Cutris', 'Monterrey', 'Pocosol'],
    'Atenas': ['Atenas Centro', 'Jesús', 'Mercedes', 'San Isidro', 'Concepción', 'San José', 'Santa Eulalia', 'Escobal'],
    'Naranjo': ['Naranjo Centro', 'San Miguel', 'San José', 'Cirrí Sur', 'San Jerónimo', 'San Juan', 'El Rosario', 'Palmitos'],
    'Palmares': ['Palmares Centro', 'Zaragoza', 'Buenos Aires', 'Santiago', 'Candelaria', 'Esquipulas', 'La Granja'],
    'Poás': ['San Pedro', 'San Juan', 'San Rafael', 'Carrillos', 'Sabana Redonda'],
    'Orotina': ['Orotina Centro', 'El Mastate', 'Hacienda Vieja', 'Coyolar', 'La Ceiba'],
    'Zarcero': ['Zarcero Centro', 'Laguna', 'Tapesco', 'Guadalupe', 'Palmira', 'Zapote', 'Brisas'],
    'Sarchí': ['Sarchí Norte', 'Sarchí Sur', 'Toro Amarillo', 'San Pedro', 'Rodríguez'],
    'Upala': ['Upala Centro', 'Aguas Claras', 'San José (Pizote)', 'Bijagua', 'Delicias', 'Dos Ríos', 'Yolillal', 'Canalete'],
    'Los Chiles': ['Los Chiles Centro', 'Caño Negro', 'El Amparo', 'San Jorge'],
    'Guatuso': ['San Rafael', 'Buenavista', 'Cote', 'Katira'],
    'Río Cuarto': ['Río Cuarto Centro', 'Santa Rita', 'Santa Isabel'],
    'San Mateo': ['San Mateo Centro', 'Desmonte', 'Jesús María', 'Labrador'],
  },
  'Cartago': {
    'Cartago': ['Cartago Centro', 'Oriental', 'Occidental', 'Carmen', 'San Nicolás (Taras)', 'San Francisco', 'Guadalupe', 'Corralillo', 'Tierra Blanca', 'Dulce Nombre', 'Llano Grande', 'Quebradilla'],
    'La Unión': ['Tres Ríos', 'San Diego', 'San Juan', 'San Rafael', 'Concepción', 'Dulce Nombre', 'San Ramón', 'Río Azul'],
    'Paraíso': ['Paraíso Centro', 'Santiago', 'Orosi', 'Cachí', 'Llanos de Santa Lucía', 'Birrisito'],
    'Turrialba': ['Turrialba Centro', 'La Suiza', 'Peralta', 'Santa Cruz', 'Santa Teresita', 'Pavones', 'Tuis', 'Tayutic', 'Santa Rosa', 'Tres Equis', 'La Isabel', 'Chirripó'],
    'Oreamuno': ['San Rafael', 'Cot', 'Potrero Cerrado', 'Cipreses', 'Santa Rosa'],
    'El Guarco': ['El Tejar', 'San Isidro', 'Tobosi', 'Patio de Agua'],
    'Alvarado': ['Pacayas', 'Cervantes', 'Capellades'],
    'Jiménez': ['Juan Viñas', 'Tucurrique', 'Pejibaye', 'La Victoria'],
  },
  'Heredia': {
    'Heredia': ['Heredia Centro', 'Mercedes', 'San Francisco', 'Ulloa', 'Varablanca'],
    'Belén': ['San Antonio', 'La Ribera', 'La Asunción'],
    'Santo Domingo': ['Santo Domingo Centro', 'San Vicente', 'San Miguel', 'Paracito', 'Santo Tomás', 'Santa Rosa', 'Tures', 'Pará'],
    'San Rafael': ['San Rafael Centro', 'San Josecito', 'Santiago', 'Ángeles', 'Concepción'],
    'San Isidro': ['San Isidro Centro', 'San José', 'Concepción', 'San Francisco'],
    'Barva': ['Barva Centro', 'San Pedro', 'San Pablo', 'San Roque', 'Santa Lucía', 'San José de la Montaña'],
    'Santa Bárbara': ['Santa Bárbara Centro', 'San Pedro', 'San Juan', 'Jesús', 'Santo Domingo', 'Purabá'],
    'Flores': ['San Joaquín', 'Barrantes', 'Llorente'],
    'San Pablo': ['San Pablo Centro', 'Rincón de Sabanilla'],
    'Sarapiquí': ['Puerto Viejo', 'La Virgen', 'Las Horquetas', 'Llanuras del Gaspar', 'Cureña'],
  },
  'Guanacaste': {
    'Santa Cruz': [
      'Cabo Velas (Flamingo, Brasilito, Conchal, Potrero)',
      'Tamarindo (Langosta, Hacienda Pinilla)',
      'Santa Cruz Centro',
      'Veintisiete de Abril',
      'Cartagena',
      'Bolsón',
      'Tempisque',
      'Cuajiniquil',
      'Diriá',
    ],
    'Liberia': ['Liberia Centro', 'Nacascolo (Península Papagayo)', 'Cañas Dulces', 'Mayorga', 'Curubandé'],
    'Nicoya': ['Nosara (Guiones, Pelada)', 'Sámara', 'Nicoya Centro', 'Mansión', 'San Antonio', 'Quebrada Honda', 'Belén de Nosarita'],
    'Carrillo': ['Sardinal (Playas del Coco, Playa Hermosa, Panamá)', 'Filadelfia', 'Palmira', 'Belén'],
    'Bagaces': ['Bagaces Centro', 'La Fortuna', 'Mogote', 'Río Naranjo'],
    'Cañas': ['Cañas Centro', 'Palmira', 'San Miguel', 'Bebedero', 'Porozó'],
    'Abangares': ['Las Juntas', 'Sierra', 'San Juan', 'Colorado'],
    'Tilarán': ['Tilarán Centro', 'Tronadora', 'Quebrada Grande', 'Santa Rosa', 'Líbano', 'Tierras Morenas', 'Arenal', 'Cabeceras'],
    'Nandayure': ['Carmona', 'Bejuco (Playa San Miguel, Coyote)', 'Santa Rita', 'Zapotal', 'San Pablo', 'Porvenir'],
    'La Cruz': ['La Cruz Centro', 'Santa Elena', 'Santa Cecilia', 'La Garita'],
    'Hojancha': ['Hojancha Centro', 'Puerto Carrillo', 'Monte Romo', 'Huacas', 'Matambú'],
  },
  'Puntarenas': {
    'Garabito': ['Jacó', 'Herradura (Los Sueños)', 'Tárcoles'],
    'Quepos': ['Manuel Antonio', 'Quepos Centro', 'Savegre', 'Naranjito'],
    'Puntarenas': ['Puntarenas Centro', 'Cóbano (Santa Teresa, Malpaís)', 'Montezuma', 'Paquera', 'Lepanto', 'Barranca', 'El Roble', 'Chacarita', 'Pitahaya', 'Chomes', 'Manzanillo', 'Guacimal', 'Chira', 'Acapulco', 'Arancibia'],
    'Osa': ['Bahía Ballena (Uvita, Dominicalito)', 'Puerto Cortés', 'Palmar', 'Sierpe', 'Bahía Drake', 'Piedras Blancas'],
    'Esparza': ['Espíritu Santo', 'San Juan Grande', 'Macacona', 'San Rafael', 'San Jerónimo', 'Caldera'],
    'Monteverde': ['Monteverde Centro', 'Santa Elena'],
    'Puerto Jiménez': ['Puerto Jiménez Centro'],
    'Golfito': ['Golfito Centro', 'Pavones', 'Guaycará'],
    'Parrita': ['Parrita Centro'],
    'Coto Brus': ['San Vito', 'Sabalito', 'Aguabuena', 'Limoncito', 'Pittier', 'Gutiérrez Braun'],
    'Corredores': ['Corredor', 'La Cuesta', 'Canoas', 'Laurel'],
    'Buenos Aires': ['Buenos Aires Centro', 'Volcán', 'Potrero Grande', 'Boruca', 'Pilas', 'Colinas', 'Chánguena', 'Biolley', 'Brunka'],
    'Montes de Oro': ['Miramar', 'La Unión', 'San Isidro'],
  },
  'Limón': {
    'Limón': ['Limón Centro', 'Valle La Estrella', 'Río Blanco', 'Matama'],
    'Pococí': ['Guápiles', 'Jiménez', 'Rita', 'Roxana', 'Cariari', 'Colorado', 'La Colonia'],
    'Siquirres': ['Siquirres Centro', 'Pacuarito', 'Florida', 'Germania', 'El Cairo', 'Alegría', 'Reventazón'],
    'Talamanca': ['Cahuita (Puerto Viejo, Cocles, Manzanillo)', 'Bratsi', 'Sixaola', 'Telire'],
    'Matina': ['Matina Centro', 'Batán', 'Carrandi'],
    'Guácimo': ['Guácimo Centro', 'Mercedes', 'Pocora', 'Río Jiménez', 'Duacarí'],
  },
};

/**
 * Returns list of cantons for a given province.
 */
export function getCantonesForProvincia(provincia: string): string[] {
  if (!provincia || !COSTA_RICA_GEO[provincia]) {
    return Object.keys(COSTA_RICA_GEO['San José']);
  }
  return Object.keys(COSTA_RICA_GEO[provincia]);
}

/**
 * Returns list of districts for a given province and canton.
 */
export function getDistritosForCanton(provincia: string, canton: string): string[] {
  if (!provincia || !COSTA_RICA_GEO[provincia]) {
    return ['Otro / Específico'];
  }
  const cantones = COSTA_RICA_GEO[provincia];
  if (!canton || !cantones[canton]) {
    const firstCanton = Object.keys(cantones)[0];
    return cantones[firstCanton] || ['Otro / Específico'];
  }
  return cantones[canton];
}

/**
 * Finds which province a canton belongs to.
 */
export function findProvinciaForCanton(canton: string): string | null {
  if (!canton) return null;
  const clean = canton.trim().toLowerCase();
  for (const [prov, cantones] of Object.entries(COSTA_RICA_GEO)) {
    for (const c of Object.keys(cantones)) {
      if (c.toLowerCase() === clean) return prov;
    }
  }
  return null;
}

/**
 * Reconciles and sanitizes province, canton and district,
 * completely preventing cross-provincial errors (e.g. Guanacaste + Santa Ana).
 */
export function sanitizePropertyGeography(
  inputProvincia?: string,
  inputCanton?: string,
  inputDistrito?: string
): { provincia: string; canton: string; distrito: string } {
  let provincia = inputProvincia?.trim() || 'San José';
  let canton = inputCanton?.trim() || '';
  let distrito = inputDistrito?.trim() || '';

  // Validar si la provincia existe
  if (!COSTA_RICA_GEO[provincia]) {
    // Si el cantón coincide con alguna provincia conocida, inferirla
    const inferred = findProvinciaForCanton(canton);
    provincia = inferred || 'San José';
  }

  const validCantones = COSTA_RICA_GEO[provincia];
  const cantonExistsInProv = canton && Object.prototype.hasOwnProperty.call(validCantones, canton);

  // Si el cantón no pertenece a la provincia:
  if (!cantonExistsInProv) {
    // Comprobar si el cantón pertenece a OTRA provincia
    const belongsToOtherProv = findProvinciaForCanton(canton);
    if (belongsToOtherProv) {
      // Si el cantón es muy representativo (ej: Santa Ana, Escazú, Santa Cruz), rectificar la provincia
      provincia = belongsToOtherProv;
    } else {
      // De lo contrario, asignar el primer cantón válido de la provincia seleccionada
      canton = Object.keys(validCantones)[0] || 'San José';
    }
  }

  // Validar distrito
  const validDistritos = COSTA_RICA_GEO[provincia][canton] || [];
  if (!distrito || (!validDistritos.includes(distrito) && !distrito.includes('/'))) {
    distrito = validDistritos[0] || 'Central';
  }

  return { provincia, canton, distrito };
}

/**
 * Centroids and reference coordinates for Costa Rican Cantons and key Districts.
 * Used for instant, zero-latency offline territory detection when moving the pin.
 */
export interface GeoCoordinateCentroid {
  provincia: CostaRicaProvincia;
  canton: string;
  distrito: string;
  lat: number;
  lng: number;
}

export const COSTA_RICA_CENTROIDS: GeoCoordinateCentroid[] = [
  // --- SAN JOSÉ ---
  { provincia: 'San José', canton: 'Santa Ana', distrito: 'Santa Ana Centro', lat: 9.9326, lng: -84.1826 },
  { provincia: 'San José', canton: 'Santa Ana', distrito: 'Pozos', lat: 9.9455, lng: -84.1868 },
  { provincia: 'San José', canton: 'Santa Ana', distrito: 'Lindora', lat: 9.9412, lng: -84.1955 },
  { provincia: 'San José', canton: 'Santa Ana', distrito: 'Piedades', lat: 9.9238, lng: -84.2144 },
  { provincia: 'San José', canton: 'Santa Ana', distrito: 'Brasil', lat: 9.9312, lng: -84.2285 },
  { provincia: 'San José', canton: 'Santa Ana', distrito: 'Salitral', lat: 9.9074, lng: -84.1843 },
  { provincia: 'San José', canton: 'Escazú', distrito: 'Escazú Centro', lat: 9.9192, lng: -84.1412 },
  { provincia: 'San José', canton: 'Escazú', distrito: 'San Rafael', lat: 9.9354, lng: -84.1352 },
  { provincia: 'San José', canton: 'Escazú', distrito: 'Guachipelín', lat: 9.9452, lng: -84.1554 },
  { provincia: 'San José', canton: 'Escazú', distrito: 'Jaboncillos', lat: 9.9205, lng: -84.1356 },
  { provincia: 'San José', canton: 'Mora', distrito: 'Ciudad Colón', lat: 9.9151, lng: -84.2424 },
  { provincia: 'San José', canton: 'Mora', distrito: 'Guácima', lat: 9.9021, lng: -84.2652 },
  { provincia: 'San José', canton: 'Mora', distrito: 'Piedras Negras', lat: 9.9084, lng: -84.3051 },
  { provincia: 'San José', canton: 'San José', distrito: 'Rohrmoser', lat: 9.9448, lng: -84.1162 },
  { provincia: 'San José', canton: 'San José', distrito: 'Sabana', lat: 9.9362, lng: -84.1021 },
  { provincia: 'San José', canton: 'San José', distrito: 'Pavas', lat: 9.9482, lng: -84.1315 },
  { provincia: 'San José', canton: 'San José', distrito: 'Carmen', lat: 9.9355, lng: -84.0754 },
  { provincia: 'San José', canton: 'San José', distrito: 'Mata Redonda', lat: 9.9314, lng: -84.0955 },
  { provincia: 'San José', canton: 'Curridabat', distrito: 'Curridabat Centro', lat: 9.9142, lng: -84.0321 },
  { provincia: 'San José', canton: 'Curridabat', distrito: 'Pinares', lat: 9.9185, lng: -84.0254 },
  { provincia: 'San José', canton: 'Curridabat', distrito: 'Guayabos', lat: 9.9241, lng: -84.0289 },
  { provincia: 'San José', canton: 'Curridabat', distrito: 'Granadilla', lat: 9.9298, lng: -84.0215 },
  { provincia: 'San José', canton: 'Montes de Oca', distrito: 'San Pedro', lat: 9.9338, lng: -84.0505 },
  { provincia: 'San José', canton: 'Montes de Oca', distrito: 'Sabanilla', lat: 9.9465, lng: -84.0384 },
  { provincia: 'San José', canton: 'Moravia', distrito: 'San Vicente', lat: 9.9610, lng: -84.0480 },
  { provincia: 'San José', canton: 'Tibás', distrito: 'San Juan', lat: 9.9540, lng: -84.0810 },
  { provincia: 'San José', canton: 'Goicoechea', distrito: 'Guadalupe', lat: 9.9440, lng: -84.0570 },
  { provincia: 'San José', canton: 'Vázquez de Coronado', distrito: 'San Isidro', lat: 9.9770, lng: -83.9980 },
  { provincia: 'San José', canton: 'Desamparados', distrito: 'Desamparados Centro', lat: 9.8980, lng: -84.0680 },
  { provincia: 'San José', canton: 'Alajuelita', distrito: 'Alajuelita Centro', lat: 9.8970, lng: -84.1030 },
  { provincia: 'San José', canton: 'Aserrí', distrito: 'Aserrí Centro', lat: 9.8660, lng: -84.0920 },
  { provincia: 'San José', canton: 'Puriscal', distrito: 'Santiago', lat: 9.8470, lng: -84.3140 },
  { provincia: 'San José', canton: 'Pérez Zeledón', distrito: 'San Isidro de El General', lat: 9.3730, lng: -83.7030 },
  { provincia: 'San José', canton: 'Tarrazú', distrito: 'San Marcos', lat: 9.6580, lng: -84.0270 },
  { provincia: 'San José', canton: 'Dota', distrito: 'Santa María', lat: 9.6540, lng: -83.9720 },
  { provincia: 'San José', canton: 'León Cortés Castro', distrito: 'San Pablo', lat: 9.6840, lng: -84.0440 },
  { provincia: 'San José', canton: 'Turrubares', distrito: 'San Pablo', lat: 9.8130, lng: -84.4710 },

  // --- ALAJUELA ---
  { provincia: 'Alajuela', canton: 'Alajuela', distrito: 'Alajuela Centro', lat: 10.0162, lng: -84.2140 },
  { provincia: 'Alajuela', canton: 'Alajuela', distrito: 'La Guácima', lat: 9.9712, lng: -84.2811 },
  { provincia: 'Alajuela', canton: 'Alajuela', distrito: 'San José (El Coyol)', lat: 10.0024, lng: -84.2541 },
  { provincia: 'Alajuela', canton: 'Alajuela', distrito: 'San Rafael', lat: 9.9782, lng: -84.2163 },
  { provincia: 'Alajuela', canton: 'Alajuela', distrito: 'Turrúcares', lat: 9.9624, lng: -84.3182 },
  { provincia: 'Alajuela', canton: 'San Ramón', distrito: 'San Ramón Centro', lat: 10.0870, lng: -84.4700 },
  { provincia: 'Alajuela', canton: 'Grecia', distrito: 'Grecia Centro', lat: 10.0730, lng: -84.3110 },
  { provincia: 'Alajuela', canton: 'San Carlos', distrito: 'Ciudad Quesada', lat: 10.3230, lng: -84.4270 },
  { provincia: 'Alajuela', canton: 'San Carlos', distrito: 'La Fortuna', lat: 10.4712, lng: -84.6453 },
  { provincia: 'Alajuela', canton: 'Atenas', distrito: 'Atenas Centro', lat: 9.9790, lng: -84.3810 },
  { provincia: 'Alajuela', canton: 'Naranjo', distrito: 'Naranjo Centro', lat: 10.0980, lng: -84.3790 },
  { provincia: 'Alajuela', canton: 'Palmares', distrito: 'Palmares Centro', lat: 10.0590, lng: -84.4330 },
  { provincia: 'Alajuela', canton: 'Poás', distrito: 'San Pedro', lat: 10.0760, lng: -84.2450 },
  { provincia: 'Alajuela', canton: 'Orotina', distrito: 'Orotina Centro', lat: 9.9130, lng: -84.5230 },
  { provincia: 'Alajuela', canton: 'Zarcero', distrito: 'Zarcero Centro', lat: 10.1870, lng: -84.3940 },
  { provincia: 'Alajuela', canton: 'Sarchí', distrito: 'Sarchí Norte', lat: 10.0880, lng: -84.3480 },
  { provincia: 'Alajuela', canton: 'Upala', distrito: 'Upala Centro', lat: 10.8980, lng: -85.0160 },
  { provincia: 'Alajuela', canton: 'Los Chiles', distrito: 'Los Chiles Centro', lat: 11.0330, lng: -84.7170 },
  { provincia: 'Alajuela', canton: 'Guatuso', distrito: 'San Rafael', lat: 10.6690, lng: -84.8270 },
  { provincia: 'Alajuela', canton: 'Río Cuarto', distrito: 'Río Cuarto Centro', lat: 10.3440, lng: -84.2150 },
  { provincia: 'Alajuela', canton: 'San Mateo', distrito: 'San Mateo Centro', lat: 9.9480, lng: -84.5320 },

  // --- HEREDIA ---
  { provincia: 'Heredia', canton: 'Heredia', distrito: 'Heredia Centro', lat: 9.9980, lng: -84.1160 },
  { provincia: 'Heredia', canton: 'Belén', distrito: 'San Antonio', lat: 9.9800, lng: -84.1790 },
  { provincia: 'Heredia', canton: 'Belén', distrito: 'La Asunción', lat: 9.9721, lng: -84.1685 },
  { provincia: 'Heredia', canton: 'Belén', distrito: 'La Ribera', lat: 9.9882, lng: -84.1856 },
  { provincia: 'Heredia', canton: 'Santo Domingo', distrito: 'Santo Domingo Centro', lat: 9.9810, lng: -84.0920 },
  { provincia: 'Heredia', canton: 'San Rafael', distrito: 'San Rafael Centro', lat: 10.0120, lng: -84.1010 },
  { provincia: 'Heredia', canton: 'San Isidro', distrito: 'San Isidro Centro', lat: 10.0170, lng: -84.0560 },
  { provincia: 'Heredia', canton: 'Barva', distrito: 'Barva Centro', lat: 10.0210, lng: -84.1250 },
  { provincia: 'Heredia', canton: 'Santa Bárbara', distrito: 'Santa Bárbara Centro', lat: 10.0400, lng: -84.1600 },
  { provincia: 'Heredia', canton: 'Flores', distrito: 'San Joaquín', lat: 10.0050, lng: -84.1530 },
  { provincia: 'Heredia', canton: 'San Pablo', distrito: 'San Pablo Centro', lat: 9.9940, lng: -84.0980 },
  { provincia: 'Heredia', canton: 'Sarapiquí', distrito: 'Puerto Viejo', lat: 10.4570, lng: -84.0160 },

  // --- CARTAGO ---
  { provincia: 'Cartago', canton: 'Cartago', distrito: 'Cartago Centro', lat: 9.8640, lng: -83.9200 },
  { provincia: 'Cartago', canton: 'La Unión', distrito: 'Tres Ríos', lat: 9.9070, lng: -83.9890 },
  { provincia: 'Cartago', canton: 'Paraíso', distrito: 'Paraíso Centro', lat: 9.8390, lng: -83.8680 },
  { provincia: 'Cartago', canton: 'Turrialba', distrito: 'Turrialba Centro', lat: 9.9050, lng: -83.6830 },
  { provincia: 'Cartago', canton: 'Oreamuno', distrito: 'San Rafael', lat: 9.8780, lng: -83.9050 },
  { provincia: 'Cartago', canton: 'El Guarco', distrito: 'El Tejar', lat: 9.8430, lng: -83.9310 },
  { provincia: 'Cartago', canton: 'Alvarado', distrito: 'Pacayas', lat: 9.9070, lng: -83.8210 },
  { provincia: 'Cartago', canton: 'Jiménez', distrito: 'Juan Viñas', lat: 9.8240, lng: -83.7320 },

  // --- GUANACASTE ---
  { provincia: 'Guanacaste', canton: 'Santa Cruz', distrito: 'Tamarindo (Langosta, Hacienda Pinilla)', lat: 10.2993, lng: -85.8392 },
  { provincia: 'Guanacaste', canton: 'Santa Cruz', distrito: 'Cabo Velas (Flamingo, Brasilito, Conchal, Potrero)', lat: 10.4382, lng: -85.7895 },
  { provincia: 'Guanacaste', canton: 'Santa Cruz', distrito: 'Santa Cruz Centro', lat: 10.2620, lng: -85.5850 },
  { provincia: 'Guanacaste', canton: 'Liberia', distrito: 'Liberia Centro', lat: 10.6340, lng: -85.4380 },
  { provincia: 'Guanacaste', canton: 'Liberia', distrito: 'Nacascolo (Península Papagayo)', lat: 10.6391, lng: -85.6652 },
  { provincia: 'Guanacaste', canton: 'Nicoya', distrito: 'Nosara (Guiones, Pelada)', lat: 9.9798, lng: -85.6702 },
  { provincia: 'Guanacaste', canton: 'Nicoya', distrito: 'Sámara', lat: 9.8821, lng: -85.5284 },
  { provincia: 'Guanacaste', canton: 'Nicoya', distrito: 'Nicoya Centro', lat: 10.1450, lng: -85.4520 },
  { provincia: 'Guanacaste', canton: 'Carrillo', distrito: 'Sardinal (Playas del Coco, Playa Hermosa, Panamá)', lat: 10.5532, lng: -85.6984 },
  { provincia: 'Guanacaste', canton: 'Carrillo', distrito: 'Filadelfia', lat: 10.4421, lng: -85.5512 },
  { provincia: 'Guanacaste', canton: 'Bagaces', distrito: 'Bagaces Centro', lat: 10.5280, lng: -85.2580 },
  { provincia: 'Guanacaste', canton: 'Cañas', distrito: 'Cañas Centro', lat: 10.4310, lng: -85.0970 },
  { provincia: 'Guanacaste', canton: 'Abangares', distrito: 'Las Juntas', lat: 10.2790, lng: -84.9570 },
  { provincia: 'Guanacaste', canton: 'Tilarán', distrito: 'Tilarán Centro', lat: 10.4700, lng: -84.9680 },
  { provincia: 'Guanacaste', canton: 'Nandayure', distrito: 'Carmona', lat: 9.9930, lng: -85.2530 },
  { provincia: 'Guanacaste', canton: 'La Cruz', distrito: 'La Cruz Centro', lat: 11.0740, lng: -85.6320 },
  { provincia: 'Guanacaste', canton: 'Hojancha', distrito: 'Hojancha Centro', lat: 10.0610, lng: -85.4190 },

  // --- PUNTARENAS ---
  { provincia: 'Puntarenas', canton: 'Garabito', distrito: 'Jacó', lat: 9.6150, lng: -84.6290 },
  { provincia: 'Puntarenas', canton: 'Garabito', distrito: 'Herradura (Los Sueños)', lat: 9.6482, lng: -84.6541 },
  { provincia: 'Puntarenas', canton: 'Garabito', distrito: 'Tárcoles', lat: 9.7712, lng: -84.6315 },
  { provincia: 'Puntarenas', canton: 'Quepos', distrito: 'Manuel Antonio', lat: 9.3908, lng: -84.1491 },
  { provincia: 'Puntarenas', canton: 'Quepos', distrito: 'Quepos Centro', lat: 9.4310, lng: -84.1620 },
  { provincia: 'Puntarenas', canton: 'Puntarenas', distrito: 'Puntarenas Centro', lat: 9.9770, lng: -84.8380 },
  { provincia: 'Puntarenas', canton: 'Puntarenas', distrito: 'Cóbano (Santa Teresa, Malpaís)', lat: 9.6582, lng: -85.1664 },
  { provincia: 'Puntarenas', canton: 'Puntarenas', distrito: 'Montezuma', lat: 9.6512, lng: -85.0682 },
  { provincia: 'Puntarenas', canton: 'Osa', distrito: 'Bahía Ballena (Uvita, Dominicalito)', lat: 9.1672, lng: -83.7461 },
  { provincia: 'Puntarenas', canton: 'Osa', distrito: 'Puerto Cortés', lat: 8.9612, lng: -83.5241 },
  { provincia: 'Puntarenas', canton: 'Esparza', distrito: 'Espíritu Santo', lat: 9.9940, lng: -84.6680 },
  { provincia: 'Puntarenas', canton: 'Monteverde', distrito: 'Monteverde Centro', lat: 10.3020, lng: -84.8250 },
  { provincia: 'Puntarenas', canton: 'Puerto Jiménez', distrito: 'Puerto Jiménez Centro', lat: 8.5360, lng: -83.3080 },
  { provincia: 'Puntarenas', canton: 'Golfito', distrito: 'Golfito Centro', lat: 8.6380, lng: -83.1660 },
  { provincia: 'Puntarenas', canton: 'Parrita', distrito: 'Parrita Centro', lat: 9.5210, lng: -84.3290 },
  { provincia: 'Puntarenas', canton: 'Coto Brus', distrito: 'San Vito', lat: 8.9030, lng: -82.9770 },
  { provincia: 'Puntarenas', canton: 'Corredores', distrito: 'Corredor', lat: 8.5370, lng: -82.8550 },
  { provincia: 'Puntarenas', canton: 'Buenos Aires', distrito: 'Buenos Aires Centro', lat: 9.1720, lng: -83.3340 },
  { provincia: 'Puntarenas', canton: 'Montes de Oro', distrito: 'Miramar', lat: 10.0920, lng: -84.7260 },

  // --- LIMÓN ---
  { provincia: 'Limón', canton: 'Limón', distrito: 'Limón Centro', lat: 9.9910, lng: -83.0360 },
  { provincia: 'Limón', canton: 'Pococí', distrito: 'Guápiles', lat: 10.2140, lng: -83.7840 },
  { provincia: 'Limón', canton: 'Siquirres', distrito: 'Siquirres Centro', lat: 10.0980, lng: -83.5080 },
  { provincia: 'Limón', canton: 'Talamanca', distrito: 'Cahuita (Puerto Viejo, Cocles, Manzanillo)', lat: 9.6570, lng: -82.7530 },
  { provincia: 'Limón', canton: 'Matina', distrito: 'Matina Centro', lat: 10.0830, lng: -83.2840 },
  { provincia: 'Limón', canton: 'Guácimo', distrito: 'Guácimo Centro', lat: 10.2140, lng: -83.6840 },
];

/**
 * Calculates Haversine distance in kilometers between two lat/lng coordinates.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Instantly identifies the nearest official Costa Rica territory from coordinates.
 * High-performance, offline, and completely immune to network failures.
 */
export function detectTerritoryFromCoords(
  lat: number,
  lng: number
): {
  provincia: CostaRicaProvincia;
  canton: string;
  distrito: string;
  zone: string;
  suggestedLocation: string;
  distanceKm: number;
} {
  let closest = COSTA_RICA_CENTROIDS[0];
  let minDistance = calculateHaversineDistanceKm(lat, lng, closest.lat, closest.lng);

  for (let i = 1; i < COSTA_RICA_CENTROIDS.length; i++) {
    const entry = COSTA_RICA_CENTROIDS[i];
    const dist = calculateHaversineDistanceKm(lat, lng, entry.lat, entry.lng);
    if (dist < minDistance) {
      minDistance = dist;
      closest = entry;
    }
  }

  // Format clean zone representation
  const cleanDistrict = closest.distrito.replace(/\s*\([^)]*\)/g, '').trim();
  const zone = `${closest.canton} / ${cleanDistrict}`;
  const suggestedLocation = `${cleanDistrict}, ${closest.canton}, ${closest.provincia}`;

  return {
    provincia: closest.provincia,
    canton: closest.canton,
    distrito: closest.distrito,
    zone,
    suggestedLocation,
    distanceKm: minDistance,
  };
}

/**
 * Full reverse geocoding combining offline centroids with Nominatim OSM geocoder.
 * Resolves exact address, official Costa Rican canton, district, and auto-generated zone.
 */
export async function reverseGeocodeCoords(
  lat: number,
  lng: number
): Promise<{
  provincia: string;
  canton: string;
  distrito: string;
  zone: string;
  address: string;
  source: 'nominatim' | 'centroid';
}> {
  const offline = detectTerritoryFromCoords(lat, lng);

  // If outside Costa Rica bounds, return offline fallback
  if (lat < 8.0 || lat > 11.4 || lng < -86.2 || lng > -82.4) {
    return {
      provincia: offline.provincia,
      canton: offline.canton,
      distrito: offline.distrito,
      zone: offline.zone,
      address: offline.suggestedLocation,
      source: 'centroid',
    };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      {
        signal: controller.signal,
        headers: { 'Accept-Language': 'es' },
      }
    );
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.address) {
        const addr = data.address;

        // 1. Detect county/canton
        const rawCounty = (addr.county || addr.city_district || addr.district || '')
          .replace(/^Cantón\s+(de\s+)?/i, '')
          .trim();

        // 2. Detect state/provincia
        const rawState = (addr.state || '')
          .replace(/^Provincia\s+(de\s+)?/i, '')
          .trim();

        // 3. Detect district / town / suburb / village
        const rawDistrict = (addr.suburb || addr.town || addr.village || addr.city || addr.neighbourhood || addr.hamlet || '')
          .replace(/\s*\([^)]*\)/g, '')
          .trim();

        // Match against official Costa Rica geography
        let matchedProv = COSTA_RICA_PROVINCIAS.find(
          (p) => rawState.toLowerCase().includes(p.toLowerCase())
        ) || offline.provincia;

        let matchedCanton = rawCounty;
        const provForCanton = findProvinciaForCanton(matchedCanton);
        if (provForCanton) {
          matchedProv = provForCanton as CostaRicaProvincia;
        } else {
          // Check if town/suburb matches a canton name
          for (const key of ['town', 'city', 'suburb', 'village', 'municipality'] as const) {
            const val = addr[key];
            if (val) {
              const testProv = findProvinciaForCanton(val);
              if (testProv) {
                matchedCanton = val;
                matchedProv = testProv as CostaRicaProvincia;
                break;
              }
            }
          }
        }

        // If still no valid canton, use offline centroid
        if (!matchedCanton || !findProvinciaForCanton(matchedCanton)) {
          matchedCanton = offline.canton;
          matchedProv = offline.provincia;
        }

        const sanitized = sanitizePropertyGeography(matchedProv, matchedCanton, rawDistrict || offline.distrito);

        // Build descriptive address
        const road = addr.road || addr.pedestrian || addr.amenity || '';
        const cleanDist = sanitized.distrito.replace(/\s*\([^)]*\)/g, '').trim();
        const addressParts = [road, cleanDist, sanitized.canton, sanitized.provincia].filter(Boolean);
        const resolvedAddress = addressParts.length > 0 ? addressParts.join(', ') : offline.suggestedLocation;
        const zone = `${sanitized.canton} / ${cleanDist}`;

        return {
          provincia: sanitized.provincia,
          canton: sanitized.canton,
          distrito: sanitized.distrito,
          zone,
          address: resolvedAddress,
          source: 'nominatim',
        };
      }
    }
  } catch {
    // Timeout or network error, fallback to offline centroid
  }

  return {
    provincia: offline.provincia,
    canton: offline.canton,
    distrito: offline.distrito,
    zone: offline.zone,
    address: offline.suggestedLocation,
    source: 'centroid',
  };
}
