export interface NetworkCountryOption {
  code: string;
  name: string;
  nameEn: string;
  flag: string;
  currency: string;
  regionGroup: 'CENTROAMERICA' | 'NORTEAMERICA' | 'SUDAMERICA' | 'CARIBE' | 'EUROPA';
}

export const NETWORK_COUNTRIES: NetworkCountryOption[] = [
  { code: 'CR', name: 'Costa Rica', nameEn: 'Costa Rica', flag: '🇨🇷', currency: 'CRC', regionGroup: 'CENTROAMERICA' },
  { code: 'US', name: 'Estados Unidos', nameEn: 'United States', flag: '🇺🇸', currency: 'USD', regionGroup: 'NORTEAMERICA' },
  { code: 'PA', name: 'Panamá', nameEn: 'Panama', flag: '🇵🇦', currency: 'USD', regionGroup: 'CENTROAMERICA' },
  { code: 'MX', name: 'México', nameEn: 'Mexico', flag: '🇲🇽', currency: 'MXN', regionGroup: 'NORTEAMERICA' },
  { code: 'CO', name: 'Colombia', nameEn: 'Colombia', flag: '🇨🇴', currency: 'COP', regionGroup: 'SUDAMERICA' },
  { code: 'DO', name: 'República Dominicana', nameEn: 'Dominican Republic', flag: '🇩🇴', currency: 'DOP', regionGroup: 'CARIBE' },
  { code: 'GT', name: 'Guatemala', nameEn: 'Guatemala', flag: '🇬🇹', currency: 'GTQ', regionGroup: 'CENTROAMERICA' },
  { code: 'SV', name: 'El Salvador', nameEn: 'El Salvador', flag: '🇸🇻', currency: 'USD', regionGroup: 'CENTROAMERICA' },
  { code: 'HN', name: 'Honduras', nameEn: 'Honduras', flag: '🇭🇳', currency: 'HNL', regionGroup: 'CENTROAMERICA' },
  { code: 'NI', name: 'Nicaragua', nameEn: 'Nicaragua', flag: '🇳🇮', currency: 'NIO', regionGroup: 'CENTROAMERICA' },
  { code: 'PR', name: 'Puerto Rico', nameEn: 'Puerto Rico', flag: '🇵🇷', currency: 'USD', regionGroup: 'CARIBE' },
  { code: 'CL', name: 'Chile', nameEn: 'Chile', flag: '🇨🇱', currency: 'CLP', regionGroup: 'SUDAMERICA' },
  { code: 'PE', name: 'Perú', nameEn: 'Peru', flag: '🇵🇪', currency: 'PEN', regionGroup: 'SUDAMERICA' },
  { code: 'EC', name: 'Ecuador', nameEn: 'Ecuador', flag: '🇪🇨', currency: 'USD', regionGroup: 'SUDAMERICA' },
  { code: 'AR', name: 'Argentina', nameEn: 'Argentina', flag: '🇦🇷', currency: 'ARS', regionGroup: 'SUDAMERICA' },
  { code: 'UY', name: 'Uruguay', nameEn: 'Uruguay', flag: '🇺🇾', currency: 'UYU', regionGroup: 'SUDAMERICA' },
  { code: 'PY', name: 'Paraguay', nameEn: 'Paraguay', flag: '🇵🇾', currency: 'PYG', regionGroup: 'SUDAMERICA' },
  { code: 'BR', name: 'Brasil', nameEn: 'Brazil', flag: '🇧🇷', currency: 'BRL', regionGroup: 'SUDAMERICA' },
  { code: 'ES', name: 'España', nameEn: 'Spain', flag: '🇪🇸', currency: 'EUR', regionGroup: 'EUROPA' },
];

export function getNetworkCountryByCode(code?: string | null): NetworkCountryOption {
  const clean = String(code || 'CR').toUpperCase().trim();
  return (
    NETWORK_COUNTRIES.find((c) => c.code === clean) ||
    NETWORK_COUNTRIES[0]
  );
}
