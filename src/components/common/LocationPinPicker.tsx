import React, { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Compass,
  Search,
  Navigation,
  ExternalLink,
  Copy,
  Check,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  AlertCircle,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Layers,
} from 'lucide-react';
import {
  detectTerritoryFromCoords,
  reverseGeocodeCoords,
} from '../../data/costaRicaGeography';

export interface LocationCoordinates {
  lat: number;
  lng: number;
  zoom?: number;
  address?: string;
  zone?: string;
  provincia?: string;
  canton?: string;
  distrito?: string;
  googleMapsUrl?: string;
  wazeUrl?: string;
}

interface LocationPinPickerProps {
  value?: LocationCoordinates;
  onChange: (coords: LocationCoordinates) => void;
  defaultLocationName?: string;
}

// Zonas frecuentes de Costa Rica para centrado rápido
const COSTA_RICA_PRESETS = [
  { name: 'Santa Ana / Pozos', lat: 9.9326, lng: -84.1826 },
  { name: 'Escazú / Jaboncillos', lat: 9.9248, lng: -84.1412 },
  { name: 'Ciudad Colón (Mora)', lat: 9.9151, lng: -84.2424 },
  { name: 'Rohrmoser / Sabana', lat: 9.9431, lng: -84.1082 },
  { name: 'Curridabat / Pinares', lat: 9.9142, lng: -84.0321 },
  { name: 'La Guácima / Alajuela', lat: 9.9712, lng: -84.2811 },
  { name: 'Heredia / Belén', lat: 9.9798, lng: -84.1793 },
  { name: 'Flamingo / Tamarindo', lat: 10.2993, lng: -85.8392 },
  { name: 'Jacó / Herradura', lat: 9.6150, lng: -84.6290 },
  { name: 'Manuel Antonio', lat: 9.3908, lng: -84.1491 },
];

// Pasos de micro-desplazamiento en grados (~11m, ~50m, ~200m)
const NUDGE_STEPS = {
  fine: 0.0001, // ~11 metros
  medium: 0.0005, // ~55 metros
  large: 0.002, // ~220 metros
};

// Custom SVG Pin Icon para Leaflet
const createPinDivIcon = () => {
  const pinHtml = `
    <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; cursor: grab; user-select: none;">
      <div style="position: absolute; width: 28px; height: 28px; border-radius: 50%; background: rgba(225, 29, 72, 0.3); animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
      <div style="position: relative; width: 32px; height: 32px; border-radius: 50% 50% 50% 0; background: linear-gradient(135deg, #f43f5e, #be123c); transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 14px rgba(0,0,0,0.6); border: 2.5px solid #ffffff;">
        <div style="transform: rotate(45deg); width: 8px; height: 8px; background: #ffffff; border-radius: 50%;"></div>
      </div>
    </div>
  `;

  return L.divIcon({
    className: 'custom-brokerflow-pin',
    html: pinHtml,
    iconSize: [36, 36],
    iconAnchor: [18, 34],
    popupAnchor: [0, -34],
  });
};

export const LocationPinPicker: React.FC<LocationPinPickerProps> = ({
  value,
  onChange,
  defaultLocationName = '',
}) => {
  const [lat, setLat] = useState<number>(value?.lat || 9.9326);
  const [lng, setLng] = useState<number>(value?.lng || -84.1826);
  const [zoom, setZoom] = useState<number>(value?.zoom || 16);
  const [address, setAddress] = useState<string>(value?.address || defaultLocationName || '');
  const [detectedZone, setDetectedZone] = useState<string>(value?.zone || '');
  const [detectedProvincia, setDetectedProvincia] = useState<string>(value?.provincia || '');
  const [detectedCanton, setDetectedCanton] = useState<string>(value?.canton || '');
  const [detectedDistrito, setDetectedDistrito] = useState<string>(value?.distrito || '');
  const [isDetecting, setIsDetecting] = useState(false);

  const [isGpsLoading, setIsGpsLoading] = useState(false);
  const [gpsSuccessMsg, setGpsSuccessMsg] = useState<string | null>(null);
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string | null>(null);

  // Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  // Map view layer: 'google_hybrid' | 'google_street' | 'osm'
  const [mapLayer, setMapLayer] = useState<'google_hybrid' | 'google_street' | 'osm'>('google_hybrid');
  const [nudgePrecision, setNudgePrecision] = useState<'fine' | 'medium' | 'large'>('fine');

  // Leaflet references
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const isInternalUpdateRef = useRef(false);

  // Dispatches coordinates and territory updates
  const handleLocationUpdate = useCallback(
    async (newLat: number, newLng: number, manualAddress?: string) => {
      const cleanLat = Number(newLat.toFixed(6));
      const cleanLng = Number(newLng.toFixed(6));

      setLat(cleanLat);
      setLng(cleanLng);

      // 1. Instant offline calculation from centroids
      const offline = detectTerritoryFromCoords(cleanLat, cleanLng);
      setDetectedZone(offline.zone);
      setDetectedProvincia(offline.provincia);
      setDetectedCanton(offline.canton);
      setDetectedDistrito(offline.distrito);

      const targetAddress = manualAddress !== undefined ? manualAddress : address || offline.suggestedLocation;
      if (manualAddress !== undefined) {
        setAddress(manualAddress);
      }

      const gmaps = `https://www.google.com/maps?q=${cleanLat},${cleanLng}`;
      const waze = `https://waze.com/ul?ll=${cleanLat},${cleanLng}&navigate=yes`;

      // Notificar de inmediato al formulario para actualizar la Zona Geográfica y Territorio
      onChange({
        lat: cleanLat,
        lng: cleanLng,
        zoom,
        address: targetAddress,
        zone: offline.zone,
        provincia: offline.provincia,
        canton: offline.canton,
        distrito: offline.distrito,
        googleMapsUrl: gmaps,
        wazeUrl: waze,
      });

      // 2. Refinamiento en segundo plano con Reverse Geocoder (si hay conexión disponible)
      setIsDetecting(true);
      try {
        const enriched = await reverseGeocodeCoords(cleanLat, cleanLng);
        setDetectedZone(enriched.zone);
        setDetectedProvincia(enriched.provincia);
        setDetectedCanton(enriched.canton);
        setDetectedDistrito(enriched.distrito);

        const finalAddress = manualAddress !== undefined ? manualAddress : enriched.address;
        setAddress(finalAddress);

        onChange({
          lat: cleanLat,
          lng: cleanLng,
          zoom,
          address: finalAddress,
          zone: enriched.zone,
          provincia: enriched.provincia,
          canton: enriched.canton,
          distrito: enriched.distrito,
          googleMapsUrl: gmaps,
          wazeUrl: waze,
        });
      } catch {
        // En caso de fallo de red, el cálculo offline ya quedó activo
      } finally {
        setIsDetecting(false);
      }
    },
    [address, onChange, zoom]
  );

  // Inicializar mapa de Leaflet
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Crear mapa
    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: zoom,
      zoomControl: false,
      attributionControl: false,
    });
    mapInstanceRef.current = map;

    // Capa de tiles inicial (Google Satelital Híbrido)
    const tileUrl =
      mapLayer === 'google_hybrid'
        ? 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'
        : mapLayer === 'google_street'
        ? 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tiles = L.tileLayer(tileUrl, {
      maxZoom: 20,
      subdomains: mapLayer === 'osm' ? ['a', 'b', 'c'] : ['mt0', 'mt1', 'mt2', 'mt3'],
    }).addTo(map);
    tileLayerRef.current = tiles;

    // Crear marcador arrastrable (Draggable PIN)
    const marker = L.marker([lat, lng], {
      icon: createPinDivIcon(),
      draggable: true,
      autoPan: true,
    }).addTo(map);
    markerRef.current = marker;

    // Evento: Al arrastrar el PIN en el mapa
    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      isInternalUpdateRef.current = true;
      handleLocationUpdate(pos.lat, pos.lng);
      setTimeout(() => {
        isInternalUpdateRef.current = false;
      }, 100);
    });

    // Evento: Al hacer clic en cualquier punto del mapa
    map.on('click', (e: L.LeafletMouseEvent) => {
      const clickLat = e.latlng.lat;
      const clickLng = e.latlng.lng;
      marker.setLatLng([clickLat, clickLng]);
      isInternalUpdateRef.current = true;
      handleLocationUpdate(clickLat, clickLng);
      setTimeout(() => {
        isInternalUpdateRef.current = false;
      }, 100);
    });

    // Evento: Al cambiar el zoom
    map.on('zoomend', () => {
      setZoom(map.getZoom());
    });

    // Forzar recalculo de dimensiones del mapa tras renderizado
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, []); // Mount once

  // Cambiar capa de tiles dinámicamente
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (tileLayerRef.current) {
      mapInstanceRef.current.removeLayer(tileLayerRef.current);
    }

    let url = 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';
    let subdomains: string[] | string = ['mt0', 'mt1', 'mt2', 'mt3'];

    if (mapLayer === 'google_street') {
      url = 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';
    } else if (mapLayer === 'osm') {
      url = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      subdomains = ['a', 'b', 'c'];
    }

    const newTiles = L.tileLayer(url, {
      maxZoom: 20,
      subdomains,
    }).addTo(mapInstanceRef.current);
    tileLayerRef.current = newTiles;
  }, [mapLayer]);

  // Sincronizar marcador si cambian las coordenadas externamente
  useEffect(() => {
    if (value?.lat && value?.lng && !isInternalUpdateRef.current) {
      setLat(value.lat);
      setLng(value.lng);
      if (value.address) setAddress(value.address);
      if (value.zone) setDetectedZone(value.zone);
      if (value.provincia) setDetectedProvincia(value.provincia);
      if (value.canton) setDetectedCanton(value.canton);
      if (value.distrito) setDetectedDistrito(value.distrito);

      if (markerRef.current) {
        markerRef.current.setLatLng([value.lat, value.lng]);
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.panTo([value.lat, value.lng]);
      }
    }
  }, [value]);

  // Mover el PIN con botones direccionales (Norte, Sur, Este, Oeste)
  const handleNudge = (direction: 'north' | 'south' | 'east' | 'west') => {
    const step = NUDGE_STEPS[nudgePrecision];
    let newLat = lat;
    let newLng = lng;

    if (direction === 'north') newLat += step;
    if (direction === 'south') newLat -= step;
    if (direction === 'east') newLng += step;
    if (direction === 'west') newLng -= step;

    newLat = Number(newLat.toFixed(6));
    newLng = Number(newLng.toFixed(6));

    if (markerRef.current) {
      markerRef.current.setLatLng([newLat, newLng]);
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo([newLat, newLng]);
    }

    handleLocationUpdate(newLat, newLng);
  };

  // Re-centrar mapa en el PIN
  const handleCenterOnPin = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 17);
    }
  };

  // Capturar ubicación mediante GPS del dispositivo
  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsErrorMsg('Tu dispositivo o navegador no soporta geolocalización GPS.');
      setTimeout(() => setGpsErrorMsg(null), 4000);
      return;
    }

    setIsGpsLoading(true);
    setGpsErrorMsg(null);
    setGpsSuccessMsg(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsGpsLoading(false);
        const currentLat = pos.coords.latitude;
        const currentLng = pos.coords.longitude;
        const accuracy = Math.round(pos.coords.accuracy);

        setGpsSuccessMsg(`¡Ubicación GPS capturada con éxito! (Precisión: ±${accuracy}m)`);
        setTimeout(() => setGpsSuccessMsg(null), 5000);

        if (markerRef.current) {
          markerRef.current.setLatLng([currentLat, currentLng]);
        }
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([currentLat, currentLng], 17);
        }

        handleLocationUpdate(currentLat, currentLng);
      },
      (err) => {
        setIsGpsLoading(false);
        let msg = 'No se pudo obtener la señal GPS.';
        if (err.code === 1) {
          msg = 'Permiso de ubicación denegado en el navegador. Por favor actívalo para usar GPS.';
        } else if (err.code === 2) {
          msg = 'Señal GPS no disponible temporalmente.';
        } else if (err.code === 3) {
          msg = 'Tiempo de espera de GPS agotado.';
        }
        setGpsErrorMsg(msg);
        setTimeout(() => setGpsErrorMsg(null), 5000);
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  };

  // Búsqueda gráfica por nombre de lugar
  const handleSearchLocation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setSearchResults([]);

    try {
      const q = encodeURIComponent(`${searchQuery.trim()}, Costa Rica`);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${q}&countrycodes=cr&limit=5`
      );
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
        if (data.length === 0) {
          const resFallback = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery.trim())}&limit=5`
          );
          if (resFallback.ok) {
            const dataFb = await resFallback.json();
            setSearchResults(dataFb);
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (res: { display_name: string; lat: string; lon: string }) => {
    const newLat = parseFloat(res.lat);
    const newLng = parseFloat(res.lon);
    const shortName = res.display_name.split(',').slice(0, 3).join(', ').trim();

    if (markerRef.current) {
      markerRef.current.setLatLng([newLat, newLng]);
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([newLat, newLng], 16);
    }

    handleLocationUpdate(newLat, newLng, shortName);
    setSearchResults([]);
    setSearchQuery('');
  };

  // Centrado rápido desde presets
  const handleSelectPreset = (preset: { name: string; lat: number; lng: number }) => {
    if (markerRef.current) {
      markerRef.current.setLatLng([preset.lat, preset.lng]);
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([preset.lat, preset.lng], 16);
    }
    handleLocationUpdate(preset.lat, preset.lng, preset.name);
  };

  // URLs de enlace directo
  const googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
  const wazeUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;

  const copyMapsLink = () => {
    navigator.clipboard.writeText(googleMapsUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="bg-[#050505] rounded-2xl border border-white/10 p-4 space-y-4">
      {/* Header con indicador de PIN */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <span>PIN de Ubicación & Mapa Interactivo</span>
              <span className="text-[10px] bg-rose-500/20 text-rose-300 px-1.5 py-0.2 rounded-full font-mono">
                Mueve el PIN libremente
              </span>
            </h4>
            <p className="text-[11px] text-white/50">
              Haz clic o arrastra el PIN sobre el mapa para recalcular automáticamente la Zona Geográfica y Territorio oficial.
            </p>
          </div>
        </div>

        {/* Botón GPS Teléfono */}
        <button
          type="button"
          onClick={handleCaptureGps}
          disabled={isGpsLoading}
          className="bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-bold px-3 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer shrink-0"
          title="Capturar coordenadas del GPS de tu teléfono o dispositivo actual"
        >
          <Navigation className={`w-3.5 h-3.5 ${isGpsLoading ? 'animate-spin' : ''}`} />
          <span>{isGpsLoading ? 'Obteniendo GPS...' : '📍 Guardar con GPS del Teléfono'}</span>
        </button>
      </div>

      {/* Alertas de GPS */}
      {gpsSuccessMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{gpsSuccessMsg}</span>
        </div>
      )}
      {gpsErrorMsg && (
        <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{gpsErrorMsg}</span>
        </div>
      )}

      {/* Barra de Notificación de Zona Detectada Automáticamente */}
      <div className="p-3 bg-gradient-to-r from-rose-950/30 via-neutral-900/40 to-neutral-950/60 border border-rose-500/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
            <Sparkles className={`w-4 h-4 ${isDetecting ? 'animate-spin text-amber-400' : ''}`} />
          </div>
          <div>
            <div className="text-[10px] text-white/50 uppercase tracking-wider font-mono flex items-center gap-1.5">
              <span>Zona Geográfica Detectada por el PIN:</span>
              {isDetecting && <span className="text-amber-400 font-semibold animate-pulse">Calculando...</span>}
            </div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span className="text-rose-300">{detectedZone || 'Costa Rica Central'}</span>
              <span className="text-white/30">•</span>
              <span className="text-white/70 text-[11px]">
                {detectedProvincia} &gt; {detectedCanton} &gt; {detectedDistrito}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono flex items-center gap-1">
            <Check className="w-3 h-3 text-emerald-400" />
            <span>Auto-sincronizado</span>
          </span>
        </div>
      </div>

      {/* Buscador de ubicación por texto */}
      <div className="space-y-2">
        <div className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSearchLocation();
                }
              }}
              placeholder="Buscar punto de referencia (ej. Hacienda Los Reyes, Guachipelín, Ciudad Colón)..."
              className="w-full pl-9 pr-3 py-2 bg-[#0A0A0A] border border-white/10 rounded-xl text-white text-xs outline-none focus:border-rose-500/60 placeholder:text-white/30"
            />
          </div>
          <button
            type="button"
            onClick={() => handleSearchLocation()}
            disabled={isSearching || !searchQuery.trim()}
            className="bg-white/10 hover:bg-white/20 text-white font-semibold px-3 py-2 rounded-xl text-xs transition cursor-pointer flex items-center gap-1 shrink-0"
          >
            {isSearching ? <RotateCcw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Buscar</span>
          </button>
        </div>

        {/* Resultados de búsqueda */}
        {searchResults.length > 0 && (
          <div className="bg-[#0A0A0A] border border-white/15 rounded-xl p-2 space-y-1 shadow-lg max-h-48 overflow-y-auto">
            <span className="text-[10px] text-white/50 px-2 font-mono">Resultados encontrados (haz clic para centrar PIN):</span>
            {searchResults.map((res, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSelectSearchResult(res)}
                className="w-full text-left p-2 rounded-lg hover:bg-white/10 text-xs text-white/90 flex items-start gap-2 transition cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                <span className="truncate">{res.display_name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Presets rápidos de Costa Rica */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10px] text-white/40 font-mono shrink-0">Centrar rápido:</span>
          {COSTA_RICA_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/15 text-white/70 hover:text-white border border-white/10 transition cursor-pointer"
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Contenedor del Mapa Interactivo con PIN */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-rose-400 flex items-center gap-1">
              <Compass className="w-3 h-3 text-rose-400" />
              Mapa Interactivo (Arrastra o haz clic en cualquier lugar):
            </span>
          </div>

          {/* Selector de capa de mapa */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMapLayer('google_hybrid')}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer ${
                mapLayer === 'google_hybrid'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  : 'text-white/40 hover:text-white'
              }`}
            >
              Google Satélite (Híbrido)
            </button>
            <button
              type="button"
              onClick={() => setMapLayer('google_street')}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer ${
                mapLayer === 'google_street'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  : 'text-white/40 hover:text-white'
              }`}
            >
              Google Calles
            </button>
            <button
              type="button"
              onClick={() => setMapLayer('osm')}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer ${
                mapLayer === 'osm'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  : 'text-white/40 hover:text-white'
              }`}
            >
              OpenStreetMap
            </button>
          </div>
        </div>

        {/* Marco de Mapa Leaflet */}
        <div className="relative w-full h-80 rounded-2xl overflow-hidden border border-white/15 bg-neutral-950 shadow-inner group">
          {/* Contenedor DOM para Leaflet */}
          <div ref={mapContainerRef} className="w-full h-full z-0 cursor-crosshair" />

          {/* Banner de instrucción interactiva */}
          <div className="absolute top-2 left-2 z-10 bg-[#0A0A0A]/90 backdrop-blur-md border border-white/15 rounded-xl px-2.5 py-1 text-[11px] text-white flex items-center gap-2 shadow-md">
            <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></div>
            <span className="font-mono font-bold text-rose-300">
              {lat.toFixed(6)}, {lng.toFixed(6)}
            </span>
            <span className="text-white/40 hidden sm:inline">|</span>
            <span className="text-[10px] text-white/60 hidden sm:inline">
              Arrastra el PIN o haz clic donde desees
            </span>
          </div>

          {/* Botones de control y zoom flotantes */}
          <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1.5 bg-[#0A0A0A]/90 backdrop-blur-md border border-white/15 p-1 rounded-xl shadow-lg">
            <button
              type="button"
              onClick={handleCenterOnPin}
              className="p-1.5 rounded-lg hover:bg-white/10 text-rose-400 hover:text-rose-300 transition cursor-pointer"
              title="Centrar vista en el PIN"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (mapInstanceRef.current) {
                  mapInstanceRef.current.zoomIn();
                }
              }}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
              title="Acercar zoom"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (mapInstanceRef.current) {
                  mapInstanceRef.current.zoomOut();
                }
              }}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
              title="Alejar zoom"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[10px] font-semibold flex items-center gap-1 transition"
              title="Abrir en pestaña de Google Maps"
            >
              <ExternalLink className="w-3 h-3 text-rose-400" />
              <span>Google Maps</span>
            </a>
          </div>

          {/* Panel de Micro-Ajuste Direccional flotante (Norte, Sur, Este, Oeste) */}
          <div className="absolute bottom-2 left-2 z-10 bg-[#0A0A0A]/90 backdrop-blur-md border border-white/15 p-1.5 rounded-xl shadow-lg flex items-center gap-1.5">
            <div className="flex flex-col items-center">
              <span className="text-[9px] text-white/40 font-mono uppercase mb-0.5">Micro-Ajuste PIN:</span>
              <div className="grid grid-cols-3 gap-0.5">
                <div></div>
                <button
                  type="button"
                  onClick={() => handleNudge('north')}
                  className="w-6 h-6 bg-white/5 hover:bg-rose-500/20 text-white hover:text-rose-300 border border-white/10 rounded flex items-center justify-center transition cursor-pointer"
                  title="Mover PIN hacia el Norte"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <div></div>

                <button
                  type="button"
                  onClick={() => handleNudge('west')}
                  className="w-6 h-6 bg-white/5 hover:bg-rose-500/20 text-white hover:text-rose-300 border border-white/10 rounded flex items-center justify-center transition cursor-pointer"
                  title="Mover PIN hacia el Oeste"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <div className="w-6 h-6 flex items-center justify-center text-rose-400">
                  <Crosshair className="w-2.5 h-2.5" />
                </div>
                <button
                  type="button"
                  onClick={() => handleNudge('east')}
                  className="w-6 h-6 bg-white/5 hover:bg-rose-500/20 text-white hover:text-rose-300 border border-white/10 rounded flex items-center justify-center transition cursor-pointer"
                  title="Mover PIN hacia el Este"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>

                <div></div>
                <button
                  type="button"
                  onClick={() => handleNudge('south')}
                  className="w-6 h-6 bg-white/5 hover:bg-rose-500/20 text-white hover:text-rose-300 border border-white/10 rounded flex items-center justify-center transition cursor-pointer"
                  title="Mover PIN hacia el Sur"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <div></div>
              </div>
            </div>

            {/* Selector de paso de desplazamiento */}
            <div className="flex flex-col gap-0.5 border-l border-white/10 pl-1.5">
              <span className="text-[8px] text-white/30 font-mono">Paso:</span>
              <button
                type="button"
                onClick={() => setNudgePrecision('fine')}
                className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                  nudgePrecision === 'fine' ? 'bg-rose-500 text-white font-bold' : 'text-white/40 hover:text-white'
                }`}
                title="Paso fino (~11 metros)"
              >
                10m
              </button>
              <button
                type="button"
                onClick={() => setNudgePrecision('medium')}
                className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                  nudgePrecision === 'medium' ? 'bg-rose-500 text-white font-bold' : 'text-white/40 hover:text-white'
                }`}
                title="Paso medio (~50 metros)"
              >
                50m
              </button>
              <button
                type="button"
                onClick={() => setNudgePrecision('large')}
                className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                  nudgePrecision === 'large' ? 'bg-rose-500 text-white font-bold' : 'text-white/40 hover:text-white'
                }`}
                title="Paso amplio (~200 metros)"
              >
                200m
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Controles de coordenadas manuales y enlaces */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
        <div>
          <label className="text-[10px] text-white/50 block mb-1 font-mono uppercase">Latitud (GPS):</label>
          <input
            type="number"
            step="0.000001"
            value={lat}
            onChange={(e) => {
              const val = parseFloat(e.target.value) || 0;
              if (markerRef.current) markerRef.current.setLatLng([val, lng]);
              if (mapInstanceRef.current) mapInstanceRef.current.panTo([val, lng]);
              handleLocationUpdate(val, lng);
            }}
            className="w-full px-3 py-1.5 bg-[#0A0A0A] border border-white/10 rounded-lg text-white font-mono text-xs outline-none focus:border-rose-500"
          />
        </div>
        <div>
          <label className="text-[10px] text-white/50 block mb-1 font-mono uppercase">Longitud (GPS):</label>
          <input
            type="number"
            step="0.000001"
            value={lng}
            onChange={(e) => {
              const val = parseFloat(e.target.value) || 0;
              if (markerRef.current) markerRef.current.setLatLng([lat, val]);
              if (mapInstanceRef.current) mapInstanceRef.current.panTo([lat, val]);
              handleLocationUpdate(lat, val);
            }}
            className="w-full px-3 py-1.5 bg-[#0A0A0A] border border-white/10 rounded-lg text-white font-mono text-xs outline-none focus:border-rose-500"
          />
        </div>
        <div>
          <label className="text-[10px] text-white/50 block mb-1 font-mono uppercase">Referencia / Dirección:</label>
          <input
            type="text"
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              handleLocationUpdate(lat, lng, e.target.value);
            }}
            placeholder="ej. Ciudad Colón, 300m norte del Parque"
            className="w-full px-3 py-1.5 bg-[#0A0A0A] border border-white/10 rounded-lg text-white text-xs outline-none focus:border-rose-500"
          />
        </div>
      </div>

      {/* Enlaces de navegación rápida */}
      <div className="p-3 bg-[#0A0A0A] rounded-xl border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/40 uppercase font-mono">Enlaces de navegación directa:</span>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1 underline underline-offset-2"
          >
            <MapPin className="w-3 h-3" />
            <span>Google Maps</span>
          </a>
          <span className="text-white/20">•</span>
          <a
            href={wazeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 underline underline-offset-2"
          >
            <Navigation className="w-3 h-3" />
            <span>Waze</span>
          </a>
        </div>

        <button
          type="button"
          onClick={copyMapsLink}
          className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-white/80 flex items-center gap-1 transition cursor-pointer border border-white/10"
        >
          {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-white/50" />}
          <span>{copiedLink ? '¡Enlace copiado!' : 'Copiar Enlace'}</span>
        </button>
      </div>
    </div>
  );
};
