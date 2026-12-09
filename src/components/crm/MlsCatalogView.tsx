import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Share2,
  Building,
  CheckCircle2,
  Copy,
  ExternalLink,
  DollarSign,
  TrendingUp,
  Search,
  Users,
  Tag,
  Filter,
  LayoutGrid,
  List,
  MapPin,
  BedDouble,
  Bath,
  Maximize2,
  Send,
  Sparkles,
  ShieldCheck,
  ChevronDown,
  Eye,
  Check,
  Bell,
  Clock,
  Trash2,
  Lock,
  Globe,
  Handshake,
} from 'lucide-react';
import { Property, PropertyOperation } from '../../types';
import { COSTA_RICA_GEO, COSTA_RICA_PROVINCIAS, getCantonesForProvincia, getDistritosForCanton } from '../../data/costaRicaGeography';
import {
  PropertyOriginCategory,
  isPropertyColegaje,
  getPropertyOriginCategory,
  getOriginCategoryDisplayInfo,
  isPropertyRefOrIdMatch,
  matchPropertyGeneralQuery,
  matchPropertyApproxPrice,
} from '../../utils/propertyCommercialScheme';
import { SocialMediaPublisherModal } from './SocialMediaPublisherModal';
import { PropertySmartShareModal } from './PropertySmartShareModal';
import { getLocalClients } from '../../services/clientDirectory';
import { isPropertyNew24h, getHoursSinceCreation } from '../../services/propertiesService';
import { generateWhatsAppShareData, downloadPropertyHtmlFile } from '../../utils/propertyHtmlGenerator';
import { openWhatsAppUrl } from '../../utils/phoneUtils';
import { recordPropertyShare } from '../../services/propertyTrackingService';
import { useExchangeRate, resolvePropertyDualPrices } from '../../services/currency';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import { canEditProperty } from '../../utils/crmPermissions';
import { getActiveAdvisor } from '../../services/agencySettingsService';
import {
  resolvePropertyCommercialModality,
  doesPropertyAcceptFinancing,
  getCommercialModalityMeta,
} from '../../utils/costaRicaClosingCosts';

interface MlsCatalogViewProps {
  properties: Property[];
  onSelectPropertyDetail?: (property: Property) => void;
  onShareWhatsApp?: (property: Property, isWhiteLabel: boolean) => void;
  onDeleteProperty?: (property: Property) => void;
}

// Catálogo de Provincias de Costa Rica
const PROVINCIAS_CR = ['Todas', ...COSTA_RICA_PROVINCIAS];

export type MlsModalidadFilter =
  | 'TODAS'
  | 'DIRECTAS'
  | 'COLEGAJE_MOSTRAR'
  | 'COLEGAJE_NO_MOSTRAR'
  | 'COLEGAJE_TODAS'
  | 'VENTA'
  | 'COMPRA_FINANCIAMIENTO'
  | 'COMPRA_FONDOS_PROPIOS'
  | 'ALQUILER'
  | 'ALQUILER_OPCION_COMPRA';

export const MlsCatalogView: React.FC<MlsCatalogViewProps> = ({
  properties = [],
  onSelectPropertyDetail,
  onShareWhatsApp,
  onDeleteProperty,
}) => {
  const { settings } = useAgencySettings();
  const { user } = useAuth();
  const activeAdvisor = useMemo(() => getActiveAdvisor(user, settings), [user, settings]);
  const agencyName = settings?.agencyName || 'Agencia Inmobiliaria';
  const agencyShortName = settings?.shortName || settings?.agencyName || 'Agencia';
  const agencyPhone = activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586';

  const safeProperties = useMemo(() => (Array.isArray(properties) ? properties : []), [properties]);

  // Filtros
  const [searchId, setSearchId] = useState('');
  const [searchAdvisor, setSearchAdvisor] = useState('');
  const [searchPrice, setSearchPrice] = useState('');
  const [selectedProvincia, setSelectedProvincia] = useState('Todas');
  const [selectedCanton, setSelectedCanton] = useState('Todos');
  const [selectedDistrito, setSelectedDistrito] = useState('Todos');
  const [selectedType, setSelectedType] = useState('Todas');
  const [selectedModalidad, setSelectedModalidad] = useState<MlsModalidadFilter>('TODAS');

  // Alternador de Vista (Ficha vs Lista)
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');

  // Modo de Moneda: Bi-Moneda (por defecto), Solo USD o Solo CRC
  const [displayCurrencyMode, setDisplayCurrencyMode] = useState<'BI_MONEDA' | 'USD' | 'CRC'>('BI_MONEDA');
  const { rate: liveBacRate } = useExchangeRate();
  const exchangeRate = Math.round(liveBacRate || 455);

  // Copiado al portapapeles
  const [copiedPropId, setCopiedPropId] = useState<string | null>(null);
  const [publishingProperty, setPublishingProperty] = useState<Property | null>(null);
  const [smartShareProperty, setSmartShareProperty] = useState<Property | null>(null);
  const [publishingRecipientPhone, setPublishingRecipientPhone] = useState<string>('');
  const [cardPhoneMap, setCardPhoneMap] = useState<Record<string, string>>({});
  const [filterOnlyNew24h, setFilterOnlyNew24h] = useState<boolean>(false);
  const lastShareTsRef = useRef<number>(0);

  // Cantidad de propiedades agregadas en las últimas 24 horas
  const new24hCount = useMemo(() => {
    return safeProperties.filter(isPropertyNew24h).length;
  }, [safeProperties]);

  // Extraer cantones disponibles según propiedades y provincia seleccionada
  const availableCantones = useMemo(() => {
    if (selectedProvincia !== 'Todas') {
      const official = getCantonesForProvincia(selectedProvincia);
      // Agregar cantones adicionales que existan en las propiedades de esa provincia
      const customSet = new Set<string>();
      safeProperties.forEach((p) => {
        if (p.provincia === selectedProvincia && p.canton && !official.includes(p.canton)) {
          customSet.add(p.canton);
        }
      });
      return ['Todos', ...official, ...Array.from(customSet)];
    }
    // Si están seleccionadas todas las provincias, listar cantones presentes en el catálogo
    const set = new Set<string>();
    safeProperties.forEach((p) => {
      if (p.canton) set.add(p.canton);
    });
    const defaultList = ['Escazú', 'Santa Ana', 'San José', 'Santa Cruz', 'Liberia', 'Nicoya', 'Alajuela', 'Heredia', 'Garabito', 'Quepos'];
    defaultList.forEach(c => set.add(c));
    return ['Todos', ...Array.from(set)];
  }, [safeProperties, selectedProvincia]);

  // Extraer distritos disponibles según cantón seleccionado
  const availableDistritos = useMemo(() => {
    if (selectedProvincia !== 'Todas' && selectedCanton !== 'Todos') {
      const official = getDistritosForCanton(selectedProvincia, selectedCanton);
      const customSet = new Set<string>();
      safeProperties.forEach((p) => {
        if (p.canton === selectedCanton && p.distrito && !official.includes(p.distrito)) {
          customSet.add(p.distrito);
        }
      });
      return ['Todos', ...official, ...Array.from(customSet)];
    }
    if (selectedCanton !== 'Todos') {
      const set = new Set<string>();
      safeProperties.forEach((p) => {
        if (p.canton === selectedCanton && p.distrito) {
          set.add(p.distrito);
        }
      });
      return ['Todos', ...Array.from(set)];
    }
    return ['Todos'];
  }, [safeProperties, selectedProvincia, selectedCanton]);

  // Extraer tipos de propiedades existentes
  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    safeProperties.forEach((p) => {
      set.add(p.category);
    });
    return ['Todas', ...Array.from(set)];
  }, [safeProperties]);

  // Clasificar propiedades en Directas de Berman Bienes Raíces vs Colegaje (Mostrar vs No Mostrar)
  const directasProperties = useMemo(() => {
    return safeProperties.filter((p) => getPropertyOriginCategory(p) === 'DIRECTA_AGENCIA');
  }, [safeProperties]);

  const colegajeMostrarProperties = useMemo(() => {
    return safeProperties.filter((p) => getPropertyOriginCategory(p) === 'COLEGAJE_MOSTRAR');
  }, [safeProperties]);

  const colegajeNoMostrarProperties = useMemo(() => {
    return safeProperties.filter((p) => getPropertyOriginCategory(p) === 'COLEGAJE_NO_MOSTRAR');
  }, [safeProperties]);

  const todasColegajeProperties = useMemo(() => {
    return safeProperties.filter((p) => isPropertyColegaje(p));
  }, [safeProperties]);

  const mlsSharedProperties = todasColegajeProperties;

  // Métricas financieras globales
  const totalVolumeUsd = useMemo(() => {
    return safeProperties.reduce((acc, p) => acc + (p.operation === 'VENTA' ? p.priceUsd : 0), 0);
  }, [safeProperties]);

  const directasVolumeUsd = useMemo(() => {
    return directasProperties.reduce((acc, p) => acc + (p.operation === 'VENTA' ? p.priceUsd : 0), 0);
  }, [directasProperties]);

  const mlsVolumeUsd = useMemo(() => {
    return todasColegajeProperties.reduce((acc, p) => acc + (p.operation === 'VENTA' ? p.priceUsd : 0), 0);
  }, [todasColegajeProperties]);

  // Comisiones en curso: 5% sobre directas + 2.5% sobre colegaje compartido
  const estimatedCommissionsUsd = useMemo(() => {
    const directComm = directasProperties.reduce((acc, p) => {
      const price = p.operation === 'VENTA' ? p.priceUsd : (p.rentPriceUsd || 0) * 12;
      return acc + price * 0.05;
    }, 0);
    const mlsComm = todasColegajeProperties.reduce((acc, p) => {
      const price = p.operation === 'VENTA' ? p.priceUsd : (p.rentPriceUsd || 0) * 12;
      return acc + price * 0.025;
    }, 0);
    return Math.round(directComm + mlsComm);
  }, [directasProperties, todasColegajeProperties]);

  const estimatedCommissionsCrc = Math.round(estimatedCommissionsUsd * (liveBacRate || 455));
  const directasVolumeCrc = Math.round(directasVolumeUsd * (liveBacRate || 455));
  const mlsVolumeCrc = Math.round(mlsVolumeUsd * (liveBacRate || 455));

  // Filtrado de propiedades
  const filteredProperties = useMemo(() => {
    return safeProperties.filter((p) => {
      // Filtro especial: solo nuevas en las últimas 24 horas
      if (filterOnlyNew24h && !isPropertyNew24h(p)) {
        return false;
      }

      // Modalidad y Clasificación Comercial: Directas vs Colegaje vs 4 Modalidades de Compra/Alquiler
      const mod = resolvePropertyCommercialModality(p);
      const acceptsFin = doesPropertyAcceptFinancing(p);
      if (selectedModalidad === 'DIRECTAS') {
        if (getPropertyOriginCategory(p) !== 'DIRECTA_AGENCIA') return false;
      } else if (selectedModalidad === 'COLEGAJE_MOSTRAR') {
        if (getPropertyOriginCategory(p) !== 'COLEGAJE_MOSTRAR') return false;
      } else if (selectedModalidad === 'COLEGAJE_NO_MOSTRAR') {
        if (getPropertyOriginCategory(p) !== 'COLEGAJE_NO_MOSTRAR') return false;
      } else if (selectedModalidad === 'COLEGAJE_TODAS') {
        if (!isPropertyColegaje(p)) return false;
      } else if (selectedModalidad === 'VENTA') {
        if (mod === 'ALQUILER') return false;
      } else if (selectedModalidad === 'COMPRA_FINANCIAMIENTO') {
        if (mod !== 'COMPRA_FINANCIAMIENTO' && !(mod === 'ALQUILER_OPCION_COMPRA' && acceptsFin)) return false;
      } else if (selectedModalidad === 'COMPRA_FONDOS_PROPIOS') {
        if (mod !== 'COMPRA_FONDOS_PROPIOS' && !(mod === 'ALQUILER_OPCION_COMPRA' && !acceptsFin)) return false;
      } else if (selectedModalidad === 'ALQUILER') {
        if (mod !== 'ALQUILER' && mod !== 'ALQUILER_OPCION_COMPRA') return false;
      } else if (selectedModalidad === 'ALQUILER_OPCION_COMPRA') {
        if (mod !== 'ALQUILER_OPCION_COMPRA') return false;
      }

      // Tipo de propiedad (resiliente para Bodegas y variantes)
      if (selectedType !== 'Todas') {
        if (selectedType === 'Bodegas industriales') {
          const isBodega = p.category === 'Bodegas industriales' || (p.category || '').toLowerCase().includes('bodega') || (p.title || '').toLowerCase().includes('bodega');
          if (!isBodega) return false;
        } else if (p.category !== selectedType) {
          return false;
        }
      }

      const normalizeGeo = (s: string) =>
        (s || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .trim();

      // 1. Filtro inteligente multicriterio por ID, Referencia, Título, Categoría o Ubicación
      const rawId = (searchId || '').trim();
      if (rawId) {
        if (!matchPropertyGeneralQuery(p, rawId)) {
          return false;
        }
      } else {
        // Filtros de Ubicación Geográfica (solo aplican si no se busca un ID específico)
        // Filtro Estricto de Provincia (sin contaminaciones cruzadas)
        if (selectedProvincia !== 'Todas') {
          const pProv = (p.provincia || '').toLowerCase();
          const pLoc = (p.location || '').toLowerCase();
          const target = selectedProvincia.toLowerCase();
          if (pProv) {
            if (!pProv.includes(target)) return false;
          } else {
            if (!pLoc.includes(target)) return false;
          }
        }

        // Filtro de Cantón
        if (selectedCanton !== 'Todos') {
          const pCanton = (p.canton || '').toLowerCase();
          const pLoc = (p.location || '').toLowerCase();
          const target = selectedCanton.toLowerCase();
          if (pCanton) {
            if (!pCanton.includes(target)) return false;
          } else {
            if (!pLoc.includes(target)) return false;
          }
        }

        // Filtro de Distrito
        if (selectedDistrito !== 'Todos') {
          const pDist = (p.distrito || '').toLowerCase();
          const pLoc = (p.location || '').toLowerCase();
          const target = selectedDistrito.toLowerCase();
          if (pDist) {
            if (!pDist.includes(target)) return false;
          } else {
            if (!pLoc.includes(target)) return false;
          }
        }
      }

      // 2. Filtro estricto por Asesor / Colega que comparte o Tercerizado — INDEPENDIENTE DE LA UBICACIÓN
      const rawAdvisor = (searchAdvisor || '').trim();
      if (rawAdvisor) {
        const normalizeStr = (s: string) =>
          (s || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');

        const term = normalizeStr(rawAdvisor);

        const advisor = normalizeStr(p.advisorName || p.asesorNombre || '');
        const broker = normalizeStr(p.exclusiveBroker || '');
        const tercero = normalizeStr(`${p.nombreTercero || ''} ${p.empresaTercero || ''}`);
        const owner = normalizeStr(`${p.ownerName || ''} ${p.contactName || ''}`);
        const sharedBrokers = (p.corredoresCompartidos || [])
          .map((c) => normalizeStr(`${c.nombre || ''} ${c.empresa || ''}`))
          .join(' ');
        const comisionAsesor = normalizeStr(p.comisionCompartida?.asesor || '');
        const comisionTercero = normalizeStr(`${p.comisionCompartida?.nombreTercero || ''} ${p.comisionCompartida?.empresaTercero || ''}`);

        const advisorPool = `${advisor} ${broker} ${tercero} ${owner} ${sharedBrokers} ${comisionAsesor} ${comisionTercero}`;

        if (!advisorPool.includes(term)) {
          return false;
        }
      }

      // 3. Filtro por Monto / Rango en Dólares o Colones (ej. entre 100M y 150M colones, 200k - 350k usd)
      const rawPrice = (searchPrice || '').trim();
      if (rawPrice) {
        if (!matchPropertyApproxPrice(p, rawPrice, exchangeRate)) {
          return false;
        }
      }

      return true;
    });
  }, [
    safeProperties,
    selectedModalidad,
    selectedType,
    selectedProvincia,
    selectedCanton,
    selectedDistrito,
    searchId,
    searchAdvisor,
    searchPrice,
    filterOnlyNew24h,
    exchangeRate,
  ]);

  // Helper para abrir WhatsApp en Android / iOS / PC sin bloqueo de popups
  const openWaUrlMobileSafe = (waUrl: string) => {
    openWhatsAppUrl(waUrl);
  };

  // Generador de Ficha WhatsApp Marca Blanca (Para compartir con colegas MLS)
  const handleShareWhiteLabel = (property: Property, customPhone?: string) => {
    const now = Date.now();
    if (now - lastShareTsRef.current < 1200) return;
    lastShareTsRef.current = now;

    const rawPhone = customPhone !== undefined ? customPhone : (cardPhoneMap[property.id] || '');
    const digits = rawPhone.replace(/\D/g, '');
    const normalizedPhone = digits.length === 8 ? `506${digits}` : digits.length > 8 ? digits : undefined;
    const finalToken = `trk_mls_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const { waUrl } = generateWhatsAppShareData(property, 'whitelabel', normalizedPhone, {
      customDomain: settings?.customDomain,
      trackingToken: finalToken,
    });
    openWaUrlMobileSafe(waUrl);

    // Registrar share en telemetría de BrokerFlow
    recordPropertyShare({
      channel: 'WHATSAPP',
      property,
      clientTelefono: normalizedPhone,
      trackingToken: finalToken,
      asesor: activeAdvisor.name,
      advisorEmail: activeAdvisor.email,
    }).catch(() => {});
  };

  // Generador de Ficha Oficial de la Agencia con Telemetría & Directorio (Mensaje único con portada OpenGraph)
  const handleShareOfficialAgency = (property: Property, customPhone?: string) => {
    const now = Date.now();
    if (now - lastShareTsRef.current < 1200) return;
    lastShareTsRef.current = now;

    const rawPhone = customPhone !== undefined ? customPhone : (cardPhoneMap[property.id] || '');
    const digits = rawPhone.replace(/\D/g, '');
    const normalizedPhone = digits.length === 8 ? `506${digits}` : digits.length > 8 ? digits : undefined;

    // Buscar si el teléfono coincide con un contacto en el Directorio
    const localClients = getLocalClients();
    const matchedClient = normalizedPhone
      ? localClients.find((c) => (c.telefono || '').replace(/\D/g, '').slice(-8) === normalizedPhone.slice(-8))
      : undefined;

    const finalClientName = matchedClient?.nombre || (normalizedPhone ? `Prospecto (${normalizedPhone})` : 'Prospecto Web / WhatsApp');
    const finalToken = `trk_wa_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const { waUrl } = generateWhatsAppShareData(property, 'branded', normalizedPhone, {
      agencyName,
      advisorName: activeAdvisor.name,
      advisorPhone: activeAdvisor.phoneWhatsapp,
      advisorRole: activeAdvisor.role,
      customDomain: settings?.customDomain,
      recipientName: matchedClient?.nombre,
      clientId: matchedClient?.id,
      trackingToken: finalToken,
    });
    openWaUrlMobileSafe(waUrl);

    // Registrar share en telemetría de BrokerFlow con el nombre del cliente y teléfono
    recordPropertyShare({
      channel: 'WHATSAPP',
      property,
      clientId: matchedClient?.id,
      clientNombre: finalClientName,
      clientTelefono: normalizedPhone,
      trackingToken: finalToken,
      asesor: activeAdvisor.name,
      advisorEmail: activeAdvisor.email,
    }).catch(() => {});
  };

  // Copiar Ficha al Portapapeles con Formato Bi-Moneda Completo
  const handleCopyFiche = (property: Property) => {
    const isRental = property.operation === 'ALQUILER';
    const isHybrid = property.operation === 'VENTA / ALQUILER';
    const { saleUsd, saleCrc, rentUsd, rentCrc } = resolvePropertyDualPrices(property, liveBacRate);

    let priceLine = `💰 Precio Venta: $${saleUsd.toLocaleString()} USD (≈ ₡${saleCrc.toLocaleString()} CRC)`;
    if (isRental) {
      priceLine = `💵 Canon Alquiler: $${rentUsd.toLocaleString()} USD / mes (≈ ₡${rentCrc.toLocaleString()} CRC / mes)`;
    } else if (isHybrid) {
      priceLine = `💰 Venta: $${saleUsd.toLocaleString()} USD (≈ ₡${saleCrc.toLocaleString()} CRC) | 💵 Alquiler: $${rentUsd.toLocaleString()} USD / mes (≈ ₡${rentCrc.toLocaleString()} CRC / mes)`;
    }
    const text = `${property.title} - Ref ${property.ref}\n${priceLine}\n📍 Ubicación: ${property.location}\n👤 Contacto: ${agencyName} (${agencyPhone})`;
    navigator.clipboard.writeText(text);
    setCopiedPropId(property.id);
    setTimeout(() => setCopiedPropId(null), 2000);
  };

  return (
    <section className="space-y-4" id="mls-catalog-view">
      {/* 
        CUADROS DE RESUMEN (Requisito Clave):
        Ajustados con grid responsive para que calcen 100% en teléfonos sin salirse ni cortarse,
        alineados a otros cuadros del CRM.
      */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-full">
        {/* Card 1: Comisiones en Curso */}
        <div className="bg-[var(--bg-surface)] rounded-xl p-3 sm:p-4 border border-[var(--border-subtle)] shadow-sm flex flex-col justify-between min-w-0 w-full overflow-hidden">
          <div className="flex items-center justify-between gap-1 pb-2 border-b border-[var(--border-subtle)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent-primary)] flex items-center gap-1.5 truncate">
              <TrendingUp className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              <span className="truncate">Comisiones en Curso</span>
            </span>
            <span className="text-[9px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-mono shrink-0">
              Proyección Activa
            </span>
          </div>

          <div className="py-2">
            <div className="flex items-baseline gap-1.5 truncate">
              <span className="font-serif-luxury text-lg sm:text-2xl font-bold text-[var(--text-primary)] font-mono truncate">
                ${estimatedCommissionsUsd.toLocaleString()}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] shrink-0">USD</span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-mono text-emerald-600 dark:text-[#00FF88] truncate mt-0.5">
              ₡{estimatedCommissionsCrc.toLocaleString()} CRC aprox.
            </p>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] text-[var(--text-secondary)] gap-1">
            <span className="truncate">5% Directas + 2.5% MLS</span>
            <span className="text-[var(--text-primary)] font-semibold shrink-0">{properties.length} props</span>
          </div>
        </div>

        {/* Card 2: Captaciones Directas */}
        <div className="bg-[var(--bg-surface)] rounded-xl p-3 sm:p-4 border border-[var(--border-subtle)] shadow-sm flex flex-col justify-between min-w-0 w-full overflow-hidden">
          <div className="flex items-center justify-between gap-1 pb-2 border-b border-[var(--border-subtle)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent-primary)] flex items-center gap-1.5 truncate">
              <Building className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              <span className="truncate">Directas {agencyShortName}</span>
            </span>
            <span className="text-[9px] bg-[var(--badge-tag-bg)] text-[var(--accent-primary)] px-1.5 py-0.2 rounded font-bold font-mono shrink-0 border border-[var(--border-subtle)]">
              5% Comisión Neta
            </span>
          </div>

          <div className="py-2">
            <div className="flex items-baseline gap-1.5 truncate">
              <span className="font-serif-luxury text-lg sm:text-2xl font-bold text-[var(--accent-primary)] font-mono truncate">
                {directasProperties.length}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] shrink-0">inmuebles directos</span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-mono text-[var(--text-secondary)] truncate mt-0.5">
              ${directasVolumeUsd.toLocaleString()} USD <span className="text-[#00FF88]/80">(≈ ₡{(directasVolumeCrc / 1000000).toFixed(1)}M CRC)</span>
            </p>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] text-[var(--text-secondary)] gap-1">
            <span className="truncate">Captación Directa</span>
            <span className="text-[var(--accent-primary)] font-semibold shrink-0">100% Exclusivas</span>
          </div>
        </div>

        {/* Card 3: MLS Compartidas */}
        <div className="bg-[var(--bg-surface)] rounded-xl p-3 sm:p-4 border border-[var(--border-subtle)] shadow-sm flex flex-col justify-between min-w-0 w-full overflow-hidden">
          <div className="flex items-center justify-between gap-1 pb-2 border-b border-[var(--border-subtle)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5 truncate">
              <Share2 className="w-3.5 h-3.5 text-blue-500" />
              <span className="truncate">MLS Compartidas</span>
            </span>
            <span className="text-[9px] bg-blue-500/15 text-blue-600 dark:text-blue-300 px-1.5 py-0.2 rounded font-bold font-mono shrink-0 border border-blue-500/30">
              2.5% Split Co-Broker
            </span>
          </div>

          <div className="py-2">
            <div className="flex items-baseline gap-1.5 truncate">
              <span className="font-serif-luxury text-lg sm:text-2xl font-bold text-blue-600 dark:text-blue-300 font-mono truncate">
                {mlsSharedProperties.length}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] shrink-0">propiedades red</span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-mono text-[var(--text-secondary)] truncate mt-0.5">
              ${mlsVolumeUsd.toLocaleString()} USD <span className="text-blue-400/80">(≈ ₡{(mlsVolumeCrc / 1000000).toFixed(1)}M CRC)</span>
            </p>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] text-[var(--text-secondary)] gap-1">
            <span className="truncate">Corredores Aliados</span>
            <span className="text-blue-400 font-semibold shrink-0">Alianza 50/50</span>
          </div>
        </div>
      </div>

      {/* 
        PANEL DE FILTROS MLS (Provincia, Cantón, Distrito, Tipo, Modalidad y Búsqueda)
      */}
      <div className="bg-[var(--bg-surface)] rounded-xl p-3.5 sm:p-4 border border-[var(--border-subtle)] space-y-3 shadow-sm">
        {/* Banner de Notificación de Propiedades Nuevas (<24h) */}
        {new24hCount > 0 && (
          <div className="bg-[var(--bg-surface-raised)] border border-emerald-500/40 rounded-xl p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-300">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <span>{new24hCount} {new24hCount === 1 ? 'Inmueble nuevo agregado' : 'Inmuebles nuevos agregados'}</span>
                  </h4>
                  <span className="bg-emerald-500 text-black font-extrabold text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                    Últimas 24h
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Resaltadas con distintivo esmeralda y borde luminoso para atención prioritaria de clientes y colegas MLS.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => setFilterOnlyNew24h(!filterOnlyNew24h)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  filterOnlyNew24h
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{filterOnlyNew24h ? 'Ver todo el catálogo' : 'Filtrar solo nuevas (<24h)'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Search Bars: Separados por ID y por Asesores/Tercerizados & View Toggle */}
        <div className="flex flex-col lg:flex-row gap-2.5 lg:items-center justify-between">
          <div className="flex flex-col sm:flex-row items-center gap-2 flex-1">
            {/* 1. Búsqueda por ID / Código */}
            <div className="relative flex-1 w-full">
              <Tag className="w-3.5 h-3.5 text-[#D4AF37] absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Buscar por Ref, Bodega, Casa, Zona..."
                className="w-full pl-9 pr-8 py-2 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-xs font-mono outline-none focus:border-[#D4AF37] transition"
              />
              {searchId && (
                <button
                  type="button"
                  onClick={() => setSearchId('')}
                  className="absolute right-2.5 top-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs cursor-pointer p-0.5"
                  title="Limpiar búsqueda por ID"
                >
                  ✕
                </button>
              )}
            </div>

            {/* 2. Búsqueda por Asesor que Comparte o Tercerizado */}
            <div className="relative flex-1 w-full">
              <Users className="w-3.5 h-3.5 text-blue-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchAdvisor}
                onChange={(e) => setSearchAdvisor(e.target.value)}
                placeholder="Asesor / Colega (ej. KW, Mario)..."
                className="w-full pl-9 pr-8 py-2 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-xs outline-none focus:border-blue-400 transition"
              />
              {searchAdvisor && (
                <button
                  type="button"
                  onClick={() => setSearchAdvisor('')}
                  className="absolute right-2.5 top-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs cursor-pointer p-0.5"
                  title="Limpiar búsqueda por Asesor"
                >
                  ✕
                </button>
              )}
            </div>

            {/* 3. Búsqueda por Monto / Rango en Dólares o Colones */}
            <div className="relative flex-1 w-full">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchPrice}
                onChange={(e) => setSearchPrice(e.target.value)}
                placeholder="Monto o rango ($ / ₡, ej: 100M - 150M)..."
                title="Ejemplos: entre 100.000.000 y 150.000.000 colones, 150k - 250k usd, 100M a 150M, $1,500"
                className="w-full pl-9 pr-8 py-2 bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-xs font-mono outline-none focus:border-emerald-400 transition"
              />
              {searchPrice && (
                <button
                  type="button"
                  onClick={() => setSearchPrice('')}
                  className="absolute right-2.5 top-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs cursor-pointer p-0.5"
                  title="Limpiar búsqueda por Monto"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Controles de Moneda Bi-Moneda y Alternador de Vistas */}
          <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
            {/* Selector de Entorno Bi-Moneda */}
            <div className="flex items-center gap-1 bg-[var(--bg-surface-raised)] p-1 rounded-xl border border-[var(--border-subtle)]">
              <span
                className="text-[10px] font-bold text-[#D4AF37] px-1.5 hidden md:flex items-center gap-1 font-mono"
                title="Tipo de Cambio oficial BCCR de referencia"
              >
                <span>TC: ₡{exchangeRate}</span>
              </span>
              <button
                type="button"
                onClick={() => setDisplayCurrencyMode('BI_MONEDA')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                  displayCurrencyMode === 'BI_MONEDA'
                    ? 'bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/40 shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Modo Bi-Moneda: Muestra tanto Dólares ($) como Colones (₡)"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Bi-Moneda ($/₡)</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayCurrencyMode('USD')}
                className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  displayCurrencyMode === 'USD'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Ver sólo en Dólares (USD $)"
              >
                <span>USD ($)</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayCurrencyMode('CRC')}
                className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  displayCurrencyMode === 'CRC'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Ver sólo en Colones (CRC ₡)"
              >
                <span>CRC (₡)</span>
              </button>
            </div>

            {/* Toggle Vista Ficha vs Vista Lista */}
            <div className="flex items-center gap-1 bg-[var(--bg-surface-raised)] p-1 rounded-xl border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'cards'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Vista Ficha</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'list'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Vista Listas</span>
              </button>
            </div>
          </div>
        </div>

        {/* Modalidad Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mr-1">
            Modalidad:
          </span>
          {(
            [
              { id: 'TODAS', label: `Todas (${properties.length})` },
              { id: 'DIRECTAS', label: `Directas ${agencyShortName} (${directasProperties.length})` },
              { id: 'COLEGAJE_TODAS', label: `MLS Compartidas (${mlsSharedProperties.length})` },
              { id: 'COMPRA_FINANCIAMIENTO', label: '🏦 Financiamiento' },
              { id: 'COMPRA_FONDOS_PROPIOS', label: '💵 Fondos Propios' },
              { id: 'ALQUILER', label: '🔑 Alquileres' },
              { id: 'ALQUILER_OPCION_COMPRA', label: '🤝 Alquiler + Opción Compra' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedModalidad(m.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                selectedModalidad === m.id
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-bold shadow-xs'
                  : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
              }`}
            >
              {m.label}
            </button>
          ))}

          {/* Filtro Rápido: Notificación 24 Horas */}
          <button
            type="button"
            onClick={() => setFilterOnlyNew24h(!filterOnlyNew24h)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
              filterOnlyNew24h
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
            }`}
          >
            <Sparkles className="w-3 h-3 text-emerald-500" />
            <span>Nuevas 24h ({new24hCount})</span>
            {new24hCount > 0 && !filterOnlyNew24h && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
            )}
          </button>
        </div>

        {/* Filtros Geográficos y Tipo en Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
          {/* Provincia */}
          <div>
            <label className="text-[10px] text-[var(--text-secondary)] block mb-1">Provincia:</label>
            <div className="relative">
              <select
                value={selectedProvincia}
                onChange={(e) => {
                  setSelectedProvincia(e.target.value);
                  setSelectedCanton('Todos');
                  setSelectedDistrito('Todos');
                }}
                className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-[var(--text-primary)] text-xs outline-none focus:border-[var(--accent-primary)] appearance-none pr-7 cursor-pointer"
              >
                {PROVINCIAS_CR.map((p) => (
                  <option key={p} value={p} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                    {p}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[var(--text-secondary)] absolute right-2 top-2.5 pointer-events-none" />
            </div>
          </div>

          {/* Cantón */}
          <div>
            <label className="text-[10px] text-[var(--text-secondary)] block mb-1">Cantón:</label>
            <div className="relative">
              <select
                value={selectedCanton}
                onChange={(e) => {
                  setSelectedCanton(e.target.value);
                  setSelectedDistrito('Todos');
                }}
                className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-[var(--text-primary)] text-xs outline-none focus:border-[var(--accent-primary)] appearance-none pr-7 cursor-pointer"
              >
                {availableCantones.map((c) => (
                  <option key={c} value={c} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[var(--text-secondary)] absolute right-2 top-2.5 pointer-events-none" />
            </div>
          </div>

          {/* Distrito */}
          <div>
            <label className="text-[10px] text-[var(--text-secondary)] block mb-1">Distrito:</label>
            <div className="relative">
              <select
                value={selectedDistrito}
                onChange={(e) => setSelectedDistrito(e.target.value)}
                className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-[var(--text-primary)] text-xs outline-none focus:border-[var(--accent-primary)] appearance-none pr-7 cursor-pointer"
              >
                {availableDistritos.map((d) => (
                  <option key={d} value={d} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                    {d}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[var(--text-secondary)] absolute right-2 top-2.5 pointer-events-none" />
            </div>
          </div>

          {/* Tipo de Propiedad */}
          <div>
            <label className="text-[10px] text-[var(--text-secondary)] block mb-1">Tipo de Propiedad:</label>
            <div className="relative">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-[var(--text-primary)] text-xs outline-none focus:border-[var(--accent-primary)] appearance-none pr-7 cursor-pointer"
              >
                {availableTypes.map((t) => (
                  <option key={t} value={t} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[var(--text-secondary)] absolute right-2 top-2.5 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Resumen de Resultados & Reset */}
        <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] pt-1">
          <span>
            Mostrando <strong className="text-[var(--text-primary)]">{filteredProperties.length}</strong> de {properties.length} propiedades en catálogo
          </span>
          {(selectedProvincia !== 'Todas' ||
            selectedCanton !== 'Todos' ||
            selectedDistrito !== 'Todos' ||
            selectedType !== 'Todas' ||
            selectedModalidad !== 'TODAS' ||
            searchId || searchAdvisor || searchPrice) && (
            <button
              type="button"
              onClick={() => {
                setSelectedProvincia('Todas');
                setSelectedCanton('Todos');
                setSelectedDistrito('Todos');
                setSelectedType('Todas');
                setSelectedModalidad('TODAS');
                setSearchId('');
                setSearchAdvisor('');
                setSearchPrice('');
              }}
              className="text-[#D4AF37] hover:underline cursor-pointer"
            >
              Restablecer filtros
            </button>
          )}
        </div>
      </div>

      {/* 
        RENDERIZADO SEGÚN VISTA (VISTA FICHA VS VISTA LISTA)
      */}
      {filteredProperties.length === 0 ? (
        <div className="text-center py-12 bg-[#0A0A0A] rounded-xl border border-white/10 text-white/40 space-y-2">
          <Building className="w-10 h-10 mx-auto text-white/20" />
          <p className="text-sm font-semibold">No hay propiedades que coincidan con estos filtros.</p>
          <p className="text-xs">Pruebe ajustando la provincia, cantón o modalidad seleccionada.</p>
        </div>
      ) : viewMode === 'cards' ? (
        /* VISTA COMO FICHA - Adaptada a PC/Portátil (lg:grid-cols-3) y Móvil/Tablet */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5">
          {filteredProperties.map((prop) => {
            const isDirect = !prop.isSharedMls && !prop.exclusiveBroker;
            const isRental = prop.operation === 'ALQUILER';
            const { saleUsd, saleCrc, rentUsd, rentCrc } = resolvePropertyDualPrices(prop, liveBacRate);
            const usdPrice = isRental ? rentUsd : saleUsd;
            const crcPrice = isRental ? rentCrc : saleCrc;
            const isNew = isPropertyNew24h(prop);
            const hoursAgo = getHoursSinceCreation(prop);

            return (
              <div
                key={prop.id}
                className={`bg-[var(--bg-surface)] rounded-xl border overflow-hidden shadow-sm transition flex flex-col justify-between relative ${
                  isNew
                    ? 'border-emerald-500/60 ring-1 ring-emerald-500/40 shadow-sm'
                    : 'border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {/* Header Card con Imagen y Badges */}
                <div className="relative h-44 sm:h-48 overflow-hidden bg-black/40">
                  <img
                    src={prop.imageUrl}
                    alt={prop.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />

                  {/* Badges superiores con Notificación Destacada 24 Horas */}
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 items-center">
                    <span className="px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[#D4AF37] font-mono text-[10px] font-bold border border-[#D4AF37]/30">
                      {prop.ref}
                    </span>

                    {/* Badge Visual 24h */}
                    {isNew && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-black font-extrabold text-[10px] tracking-wide flex items-center gap-1 shadow-[0_0_12px_rgba(16,185,129,0.7)] animate-pulse">
                        <Sparkles className="w-3 h-3 text-black" />
                        NUEVA &lt;24h
                      </span>
                    )}

                    {(() => {
                      const originCategory = getPropertyOriginCategory(prop);
                      const originInfo = getOriginCategoryDisplayInfo(originCategory, agencyShortName);
                      return (
                        <span
                          className={`px-2 py-0.5 rounded-full backdrop-blur-md text-[10px] font-bold border shadow-sm ${originInfo.badgeClasses}`}
                        >
                          {originInfo.badgeText}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="absolute top-2.5 right-2.5">
                    {(() => {
                      const modMeta = getCommercialModalityMeta(
                        resolvePropertyCommercialModality(prop),
                        false,
                        doesPropertyAcceptFinancing(prop)
                      );
                      return (
                        <span className={`px-2 py-0.5 rounded-full backdrop-blur-md font-mono text-[10px] font-semibold ${modMeta.badgeClasses}`}>
                          {modMeta.shortLabel}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Título y Precio sobre el degradé */}
                  <div className="absolute bottom-2.5 left-3 right-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-semibold block">
                      {prop.category}
                    </span>
                    <h4 className="font-serif-luxury text-base font-semibold text-white leading-tight truncate">
                      {prop.title}
                    </h4>
                  </div>
                </div>

                {/* Specs & Ubicación */}
                <div className="p-3.5 space-y-2.5 text-xs flex-1">
                  {/* Banner Exclusivo de Clasificación Directa vs Colegaje */}
                  {(() => {
                    const originCategory = getPropertyOriginCategory(prop);
                    const brokerName = prop.propietario?.nombreCorredorColega || prop.corredoresCompartidos?.[0]?.nombre;
                    const brokerCompany = prop.propietario?.empresaCorredorColega || prop.corredoresCompartidos?.[0]?.empresa;

                    if (originCategory === 'COLEGAJE_NO_MOSTRAR') {
                      return (
                        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300 space-y-0.5">
                          <div className="flex items-center justify-between font-bold">
                            <span className="flex items-center gap-1 text-rose-400">
                              <Lock className="w-3 h-3 shrink-0" />
                              🔒 Colegaje Privado • Solo CRM
                            </span>
                            <span className="text-[9px] bg-rose-950/80 text-rose-300 px-1.5 py-0.2 rounded border border-rose-500/30">
                              No Mostrar Web
                            </span>
                          </div>
                          <p className="text-[9px] text-rose-200/70 leading-tight">
                            {prop.restriccionPublicacionNotas || 'Exclusiva de colega externo. Oculta en web pública; permitida para compartir directo a clientes propios.'}
                          </p>
                          {brokerName && (
                            <div className="text-[9px] text-rose-300/90 font-mono pt-0.5 border-t border-rose-500/20">
                              Corredor Colega: <span className="font-semibold text-rose-200">{brokerName}</span> {brokerCompany ? `(${brokerCompany})` : ''}
                            </div>
                          )}
                        </div>
                      );
                    }

                    if (originCategory === 'COLEGAJE_MOSTRAR') {
                      return (
                        <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-300 space-y-0.5">
                          <div className="flex items-center justify-between font-bold">
                            <span className="flex items-center gap-1 text-emerald-400">
                              <Globe className="w-3 h-3 shrink-0" />
                              🤝 Colegaje Compartido • Permitida Mostrar
                            </span>
                            <span className="text-[9px] bg-emerald-950/80 text-emerald-300 px-1.5 py-0.2 rounded border border-emerald-500/30">
                              Mostrar Web
                            </span>
                          </div>
                          {brokerName && (
                            <div className="text-[9px] text-emerald-300/90 font-mono">
                              Colega Asociado: <span className="font-semibold text-emerald-200">{brokerName}</span> {brokerCompany ? `(${brokerCompany})` : ''} • Split 50/50
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div className="px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[10px] text-amber-300 flex items-center justify-between">
                        <span className="flex items-center gap-1 font-semibold text-amber-400">
                          <Building className="w-3 h-3 shrink-0" />
                          ⭐ Directa {agencyShortName}
                        </span>
                        <span className="text-[9px] bg-amber-950/60 text-amber-300 px-1.5 py-0.2 rounded border border-amber-500/30">
                          100% Exclusiva
                        </span>
                      </div>
                    );
                  })()}
                  {/* Alerta de Registro Reciente */}
                  {isNew && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-600 dark:text-emerald-300 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
                      <Clock className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span>
                        {hoursAgo !== null
                          ? hoursAgo === 0
                            ? 'Ingresada hace menos de 1 hora al CRM'
                            : `Ingresada hace ${hoursAgo} horas al CRM`
                          : 'Ingresada en las últimas 24 horas al CRM'}
                      </span>
                    </div>
                  )}

                  {/* Fila de Ubicación y Precios Bi-Moneda */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[var(--text-secondary)] min-w-0 pt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="truncate">{prop.location}</span>
                    </div>

                    <div className="text-right shrink-0">
                      {displayCurrencyMode === 'CRC' ? (
                        <>
                          <div className="font-serif-luxury text-base font-bold text-[#00FF88] font-mono leading-tight">
                            ₡{crcPrice.toLocaleString()} <span className="text-[10px] text-emerald-400 font-sans">CRC</span>
                          </div>
                          <div className="text-[10px] text-[var(--text-secondary)] font-mono">
                            ≈ ${usdPrice.toLocaleString()} USD {isRental ? '/ mes' : ''}
                          </div>
                        </>
                      ) : displayCurrencyMode === 'USD' ? (
                        <>
                          <div className="font-serif-luxury text-base font-bold text-[var(--text-primary)] font-mono leading-tight">
                            ${usdPrice.toLocaleString()} <span className="text-[10px] text-[var(--text-secondary)] font-sans">USD</span>
                          </div>
                          <div className="text-[10px] text-[#00FF88] font-mono">
                            ≈ ₡{crcPrice.toLocaleString()} CRC {isRental ? '/ mes' : ''}
                          </div>
                        </>
                      ) : (
                        /* Modo BI_MONEDA por defecto: Dólares y Colones claramente visibles */
                        <>
                          <div className="font-serif-luxury text-base font-bold text-[var(--text-primary)] font-mono leading-tight flex items-center justify-end gap-1">
                            <span>${usdPrice.toLocaleString()}</span>
                            <span className="text-[10px] font-sans text-white/50">USD</span>
                            {isRental && <span className="text-[9px] font-sans text-emerald-400">/ mes</span>}
                          </div>
                          <div className="text-[11px] font-mono text-[#00FF88] font-semibold flex items-center justify-end gap-1">
                            <span>₡{crcPrice.toLocaleString()}</span>
                            <span className="text-[9px] font-sans text-emerald-400/80">CRC</span>
                            {isRental && <span className="text-[9px] font-sans text-white/40">/ mes</span>}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Specs Grid */}
                  <div className="grid grid-cols-3 gap-1.5 py-2 border-y border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                    {prop.constructionM2 && (
                      <div className="flex items-center gap-1">
                        <Maximize2 className="w-3 h-3 text-[var(--accent-primary)]" />
                        <span>{prop.constructionM2} m² const.</span>
                      </div>
                    )}
                    {prop.lotM2 && (
                      <div className="flex items-center gap-1">
                        <Maximize2 className="w-3 h-3 text-cyan-500" />
                        <span>{prop.lotM2} m² lote</span>
                      </div>
                    )}
                    {prop.bedrooms && (
                      <div className="flex items-center gap-1">
                        <BedDouble className="w-3 h-3 text-emerald-500" />
                        <span>{prop.bedrooms} Hab</span>
                      </div>
                    )}
                  </div>

                  {/* Propietario / Broker info confidencial */}
                  <div className="text-[10px] text-[var(--text-secondary)] bg-[var(--bg-surface-raised)] p-2 rounded-lg border border-[var(--border-subtle)]">
                    {prop.ownerName && (
                      <p>
                        👤 <strong>Propietario:</strong> {prop.ownerName} ({prop.ownerContact || 'Confidencial'})
                      </p>
                    )}
                    {prop.exclusiveBroker && (
                      <p className="text-blue-500">
                        🤝 <strong>Broker Colaborador:</strong> {prop.exclusiveBroker}
                      </p>
                    )}
                  </div>
                </div>

                {/* Botones de Acción y Compartir Fichas (Optimizado para Celulares Android / Tablets y PC) */}
                <div className="p-3 bg-[var(--bg-surface-raised)] border-t border-[var(--border-subtle)] space-y-2.5">
                  {/* Barra Rápida de Número WhatsApp directo en la tarjeta */}
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1 min-w-0">
                      <span className="absolute inset-y-0 left-2.5 flex items-center pointer-events-none text-[10px] font-mono text-emerald-400 font-bold">
                        +506
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={cardPhoneMap[prop.id] || ''}
                        onChange={(e) =>
                          setCardPhoneMap((prev) => ({
                            ...prev,
                            [prop.id]: e.target.value,
                          }))
                        }
                        placeholder="Tel. WhatsApp (ej: 8888-8888)"
                        className="w-full pl-10 pr-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 focus:border-[#25D366] focus:outline-none text-xs text-white font-mono placeholder:text-white/35"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const typedPhone = (cardPhoneMap[prop.id] || '').trim();
                        if (typedPhone) {
                          handleShareOfficialAgency(prop, typedPhone);
                        } else {
                          setSmartShareProperty(prop);
                        }
                      }}
                      title="Enviar Ficha Oficial con portada web por WhatsApp"
                      className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] active:scale-95 text-black font-extrabold text-[11px] transition cursor-pointer flex items-center gap-1 shrink-0 shadow-sm"
                    >
                      <Send className="w-3 h-3" />
                      <span>Enviar WA</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 w-full sm:w-auto">
                      {/* Ficha Marca Blanca MLS */}
                      <button
                        type="button"
                        onClick={() => handleShareWhiteLabel(prop)}
                        title="Compartir Ficha Marca Blanca sin datos de contacto a Colega MLS"
                        className="px-2 py-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-[11px] font-semibold transition cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Share2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">Ficha MLS</span>
                      </button>

                      {/* Ficha Oficial de la Agencia con Selección de Contacto */}
                      <button
                        type="button"
                        onClick={() => {
                          const typedPhone = (cardPhoneMap[prop.id] || '').trim();
                          if (typedPhone) {
                            handleShareOfficialAgency(prop, typedPhone);
                          } else {
                            setSmartShareProperty(prop);
                          }
                        }}
                        title={`Compartir Ficha Oficial ${agencyName} a Cliente`}
                        className="px-2 py-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/30 text-[11px] font-semibold transition cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Send className="w-3 h-3 shrink-0" />
                        <span className="truncate">Ficha Oficial</span>
                      </button>

                      {/* Compartir Automático en Redes (Facebook, Instagram, WhatsApp) */}
                      <button
                        type="button"
                        onClick={() => {
                          setPublishingRecipientPhone(cardPhoneMap[prop.id] || '');
                          setPublishingProperty(prop);
                        }}
                        title="Compartir en Facebook (Carrusel + Descripción), Instagram y WhatsApp con fotos sueltas"
                        className="px-2 py-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-gradient-to-r from-emerald-500/20 via-blue-500/20 to-pink-500/20 hover:from-emerald-500/30 hover:to-pink-500/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold transition cursor-pointer flex items-center justify-center gap-1 shadow-sm"
                      >
                        <Sparkles className="w-3 h-3 text-[#00FF88] shrink-0" />
                        <span className="truncate">Redes / Fotos</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 w-full sm:w-auto pt-1 sm:pt-0 border-t sm:border-t-0 border-white/5">
                      {/* Copiar */}
                      <button
                        type="button"
                        onClick={() => handleCopyFiche(prop)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
                        title="Copiar resumen"
                      >
                        {copiedPropId === prop.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {/* Eliminar Captación */}
                      {onDeleteProperty && canEditProperty(user, prop, settings) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`¿Está seguro de eliminar la propiedad "${prop.title}" (${prop.ref})?`)) {
                              onDeleteProperty(prop);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 border border-rose-500/20 transition cursor-pointer"
                          title={`Eliminar captación ${prop.ref}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Detalle */}
                      {onSelectPropertyDetail && (
                        <button
                          type="button"
                          onClick={() => onSelectPropertyDetail(prop)}
                          className="flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition cursor-pointer flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Ver Detalle</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* VISTA POR LISTAS (Tabular Structured Row View) */
        <div className="bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[var(--text-primary)]">
              <thead className="bg-[var(--bg-surface-raised)] text-[10px] uppercase font-bold tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="p-3">Ref & Inmueble</th>
                  <th className="p-3">Ubicación (Cantón / Zona)</th>
                  <th className="p-3">Tipo</th>
                  <th className="p-3">Precio (USD / Colones)</th>
                  <th className="p-3">Modalidad & Comisión</th>
                  <th className="p-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredProperties.map((prop) => {
                  const isDirect = !prop.isSharedMls && !prop.exclusiveBroker;
                  const isRental = prop.operation === 'ALQUILER';
                  const { saleUsd, saleCrc, rentUsd, rentCrc } = resolvePropertyDualPrices(prop, liveBacRate);
                  const usdPrice = isRental ? rentUsd : saleUsd;
                  const crcPrice = isRental ? rentCrc : saleCrc;
                  const isNew = isPropertyNew24h(prop);
                  const hoursAgo = getHoursSinceCreation(prop);

                  return (
                    <tr
                      key={prop.id}
                      className={`transition ${
                        isNew
                          ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-l-2 border-emerald-500'
                          : 'hover:bg-[var(--bg-surface-raised)]'
                      }`}
                    >
                      {/* Ref & Thumb */}
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={prop.imageUrl}
                            alt={prop.title}
                            className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[var(--border-subtle)]"
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] text-[#D4AF37] font-bold block">
                                {prop.ref}
                              </span>
                              {isNew && (
                                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-black font-extrabold text-[9px] flex items-center gap-1 animate-pulse shadow-xs">
                                  <Sparkles className="w-2.5 h-2.5 text-black" />
                                  NUEVA &lt;24h
                                </span>
                              )}
                            </div>
                            <span className="font-semibold text-[var(--text-primary)] truncate block max-w-[180px]">
                              {prop.title}
                            </span>
                            {isNew && (
                              <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-mono block">
                                {hoursAgo !== null ? `Ingresada hace ${hoursAgo}h` : 'Ingresada <24h'}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Ubicación */}
                      <td className="p-3 text-[var(--text-secondary)]">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#D4AF37] shrink-0" />
                          <span className="truncate max-w-[160px]">{prop.location}</span>
                        </div>
                      </td>

                      {/* Tipo */}
                      <td className="p-3">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
                          {prop.category}
                        </span>
                      </td>

                      {/* Precio Bi-Moneda */}
                      <td className="p-3">
                        {displayCurrencyMode === 'CRC' ? (
                          <>
                            <span className="font-mono font-bold text-[#00FF88] text-xs block">
                              ₡{crcPrice.toLocaleString()} CRC {isRental ? '/ mes' : ''}
                            </span>
                            <span className="font-mono text-[10px] text-[var(--text-secondary)] block">
                              ≈ ${usdPrice.toLocaleString()} USD
                            </span>
                          </>
                        ) : displayCurrencyMode === 'USD' ? (
                          <>
                            <span className="font-mono font-bold text-[var(--text-primary)] text-xs block">
                              ${usdPrice.toLocaleString()} USD {isRental ? '/ mes' : ''}
                            </span>
                            <span className="font-mono text-[10px] text-[#00FF88] block">
                              ≈ ₡{crcPrice.toLocaleString()} CRC
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="font-mono font-bold text-[var(--text-primary)] text-xs block">
                              ${usdPrice.toLocaleString()} USD {isRental ? '/ mes' : ''}
                            </span>
                            <span className="font-mono text-[10px] text-[#00FF88] font-semibold block">
                              ₡{crcPrice.toLocaleString()} CRC {isRental ? '/ mes' : ''}
                            </span>
                          </>
                        )}
                        <span className="text-[9px] text-[var(--text-muted)] block mt-0.5">
                          {prop.operation}
                        </span>
                      </td>

                      {/* Modalidad & Comisión */}
                      <td className="p-3">
                        {(() => {
                        const originCategory = getPropertyOriginCategory(prop);
                        const originInfo = getOriginCategoryDisplayInfo(originCategory, agencyShortName);
                        return (
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold border inline-block ${originInfo.pillClasses}`}
                          >
                            {originInfo.badgeText}
                          </span>
                        );
                      })()}
                      </td>

                      {/* Acciones */}
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleShareWhiteLabel(prop)}
                            title="Ficha Marca Blanca MLS"
                            className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 dark:text-blue-300 transition cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSmartShareProperty(prop)}
                            title={`Compartir Ficha Oficial ${agencyName} a Cliente`}
                            className="p-1.5 rounded-lg bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#D4AF37] transition cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPublishingProperty(prop)}
                            title="Compartir automáticamente en Redes (Facebook, Instagram, WhatsApp) con fotos y descripción completa"
                            className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-[#00FF88] transition cursor-pointer border border-emerald-500/30"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                          {onDeleteProperty && canEditProperty(user, prop, settings) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`¿Está seguro de eliminar la propiedad "${prop.title}" (${prop.ref})?`)) {
                                  onDeleteProperty(prop);
                                }
                              }}
                              title={`Eliminar captación ${prop.ref}`}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 hover:text-rose-600 transition cursor-pointer border border-rose-500/20"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onSelectPropertyDetail && (
                            <button
                              type="button"
                              onClick={() => onSelectPropertyDetail(prop)}
                              title="Ver Ficha Completa"
                              className="p-1.5 rounded-lg bg-[var(--bg-surface-raised)] hover:opacity-80 text-[var(--text-primary)] border border-[var(--border-subtle)] transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Envío Inteligente con Directorio Integrado */}
      {smartShareProperty && (
        <PropertySmartShareModal
          isOpen={!!smartShareProperty}
          property={smartShareProperty}
          clients={getLocalClients()}
          onClose={() => setSmartShareProperty(null)}
        />
      )}

      {/* Modal de Publicación en Redes Sociales (Instagram, Facebook & WhatsApp) */}
      {publishingProperty && (
        <SocialMediaPublisherModal
          isOpen={!!publishingProperty}
          property={publishingProperty}
          initialRecipientPhone={publishingRecipientPhone}
          onClose={() => {
            setPublishingProperty(null);
            setPublishingRecipientPhone('');
          }}
        />
      )}
    </section>
  );
};
