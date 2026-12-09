import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Play,
  Youtube,
  Image as ImageIcon,
} from 'lucide-react';
import { getYouTubeEmbedUrl, extractYouTubeId, isYouTubeUrl } from '../../services/propertyMediaService';

export interface LightboxMediaItem {
  url: string;
  title?: string;
  type?: 'photo' | 'video';
  videoType?: string;
  youtubeId?: string;
  thumbnailUrl?: string;
}

interface ImageLightboxModalProps {
  isOpen: boolean;
  items: LightboxMediaItem[];
  currentIndex: number;
  onClose: () => void;
  onIndexChange?: (newIndex: number) => void;
  title?: string;
  subtitle?: string;
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  isOpen,
  items,
  currentIndex,
  onClose,
  onIndexChange,
  title,
  subtitle,
}) => {
  const [activeIdx, setActiveIdx] = useState<number>(currentIndex);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [panPosition, setPanPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    setActiveIdx(currentIndex);
    setZoomLevel(1);
    setPanPosition({ x: 0, y: 0 });
  }, [currentIndex, isOpen]);

  const handlePrev = useCallback(() => {
    if (items.length <= 1) return;
    const newIdx = activeIdx > 0 ? activeIdx - 1 : items.length - 1;
    setActiveIdx(newIdx);
    setZoomLevel(1);
    setPanPosition({ x: 0, y: 0 });
    onIndexChange?.(newIdx);
  }, [activeIdx, items.length, onIndexChange]);

  const handleNext = useCallback(() => {
    if (items.length <= 1) return;
    const newIdx = activeIdx < items.length - 1 ? activeIdx + 1 : 0;
    setActiveIdx(newIdx);
    setZoomLevel(1);
    setPanPosition({ x: 0, y: 0 });
    onIndexChange?.(newIdx);
  }, [activeIdx, items.length, onIndexChange]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === '+' || e.key === '=') {
        setZoomLevel((z) => Math.min(3.5, z + 0.3));
      } else if (e.key === '-') {
        setZoomLevel((z) => Math.max(1, z - 0.3));
      } else if (e.key === '0') {
        setZoomLevel(1);
        setPanPosition({ x: 0, y: 0 });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleNext, handlePrev, onClose]);

  // Prevent body scrolling when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen || items.length === 0) return null;

  const currentItem = items[Math.min(activeIdx, items.length - 1)];
  const isVideo = currentItem?.type === 'video';

  const handleZoomIn = () => {
    setZoomLevel((z) => Math.min(3.5, Number((z + 0.4).toFixed(1))));
  };

  const handleZoomOut = () => {
    const next = Math.max(1, Number((zoomLevel - 0.4).toFixed(1)));
    setZoomLevel(next);
    if (next === 1) {
      setPanPosition({ x: 0, y: 0 });
    }
  };

  const handleResetZoom = () => {
    setZoomLevel(1);
    setPanPosition({ x: 0, y: 0 });
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // Mouse drag pan when zoomed in
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoomLevel <= 1) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX - panPosition.x, y: e.clientY - panPosition.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || zoomLevel <= 1) return;
    setPanPosition({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-black/95 backdrop-blur-xl animate-in fade-in duration-200 select-none overflow-hidden"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* Top Bar: Title, Counter & Controls */}
      <div className="relative z-20 flex items-center justify-between px-3 sm:px-6 py-3 bg-gradient-to-b from-black/90 via-black/60 to-transparent">
        <div className="flex items-center gap-3 min-w-0 pr-2">
          <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
            {isVideo ? <Play className="w-4 h-4 fill-[#D4AF37]" /> : <ImageIcon className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-white truncate max-w-xs sm:max-w-md md:max-w-xl">
              {title || currentItem.title || 'Visor de Fotografías'}
            </h3>
            <p className="text-[10px] sm:text-[11px] text-white/50 truncate">
              {subtitle ? `${subtitle} • ` : ''}
              {isVideo ? 'Video Tour' : `Fotografía ${activeIdx + 1} de ${items.length}`} (Vista Completa 100%)
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isVideo && (
            <>
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoomLevel <= 1}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white flex items-center justify-center transition cursor-pointer"
                title="Alejar Zoom (-)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <span className="text-[11px] font-mono text-white/70 min-w-10 text-center hidden sm:inline-block">
                {Math.round(zoomLevel * 100)}%
              </span>

              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoomLevel >= 3.5}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white flex items-center justify-center transition cursor-pointer"
                title="Acercar Zoom (+)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              {zoomLevel > 1 && (
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-semibold flex items-center gap-1 transition cursor-pointer"
                  title="Restablecer tamaño original (0)"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span className="hidden sm:inline">100%</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer hidden sm:flex"
            title="Pantalla Completa"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-rose-600/80 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg transition cursor-pointer ml-1"
            title="Cerrar visor (Escape)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Center Stage */}
      <div
        className="relative flex-1 flex items-center justify-center p-2 sm:p-6 overflow-hidden cursor-default"
        onMouseDown={handleMouseDown}
      >
        {/* Soft Ambient Glow Backdrop */}
        <div
          className="absolute inset-0 bg-cover bg-center filter blur-3xl opacity-20 scale-125 pointer-events-none transition-all duration-700"
          style={{ backgroundImage: `url(${currentItem.url})` }}
        />

        {isVideo ? (
          <div className="relative z-10 w-full max-w-5xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl border border-white/15">
            {(() => {
              const isYt = currentItem.videoType === 'youtube' || Boolean(currentItem.youtubeId) || isYouTubeUrl(currentItem.url);
              const ytId = currentItem.youtubeId || extractYouTubeId(currentItem.url);

              if (isYt && ytId) {
                return (
                  <div className="w-full h-full relative">
                    <iframe
                      src={getYouTubeEmbedUrl(ytId, true)}
                      title="Video Tour"
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                    <a
                      href={`https://www.youtube.com/watch?v=${ytId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-3 right-3 z-30 px-3 py-1.5 bg-black/85 hover:bg-rose-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 border border-white/20 shadow-xl transition cursor-pointer"
                    >
                      <Youtube className="w-4 h-4 text-red-500 fill-current" />
                      <span>Abrir en YouTube</span>
                    </a>
                  </div>
                );
              }

              return (
                <video
                  src={currentItem.url}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain bg-black"
                >
                  Tu navegador no soporta reproducción directa de video.
                </video>
              );
            })()}
          </div>
        ) : (
          <div
            className="relative z-10 max-w-full max-h-full flex items-center justify-center"
            style={{
              cursor: zoomLevel > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in',
            }}
            onClick={(e) => {
              if (zoomLevel === 1) {
                e.stopPropagation();
                handleZoomIn();
              }
            }}
          >
            <img
              src={currentItem.url}
              alt={currentItem.title || title || 'Foto de propiedad'}
              className="max-w-[95vw] max-h-[82vh] object-contain transition-transform duration-150 rounded-lg shadow-2xl"
              style={{
                transform: `scale(${zoomLevel}) translate(${panPosition.x / zoomLevel}px, ${panPosition.y / zoomLevel}px)`,
                userSelect: 'none',
                pointerEvents: isDragging ? 'none' : 'auto',
              }}
              draggable={false}
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80';
              }}
            />
          </div>
        )}

        {/* Previous Button */}
        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/75 hover:bg-black text-white hover:text-[#D4AF37] border border-white/20 flex items-center justify-center shadow-2xl backdrop-blur-md transition cursor-pointer"
            title="Elemento anterior (Flecha Izquierda)"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        {/* Next Button */}
        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/75 hover:bg-black text-white hover:text-[#D4AF37] border border-white/20 flex items-center justify-center shadow-2xl backdrop-blur-md transition cursor-pointer"
            title="Elemento siguiente (Flecha Derecha)"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Bottom Bar: Thumbnail Navigation */}
      {items.length > 1 && (
        <div className="relative z-20 px-3 sm:px-6 py-2.5 bg-gradient-to-t from-black/95 via-black/80 to-transparent flex items-center justify-center">
          <div className="flex items-center gap-2 overflow-x-auto max-w-4xl py-1 px-2 scrollbar-none">
            {items.map((item, idx) => {
              const isItemVideo = item.type === 'video';
              const isSelected = idx === activeIdx;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setActiveIdx(idx);
                    setZoomLevel(1);
                    setPanPosition({ x: 0, y: 0 });
                    onIndexChange?.(idx);
                  }}
                  className={`relative shrink-0 w-14 h-11 sm:w-16 sm:h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    isSelected
                      ? isItemVideo
                        ? 'border-rose-500 scale-105 shadow-[0_0_12px_rgba(244,63,94,0.6)]'
                        : 'border-[#D4AF37] scale-105 shadow-[0_0_12px_rgba(212,175,55,0.6)]'
                      : 'border-white/20 opacity-60 hover:opacity-100 hover:border-white/50'
                  }`}
                >
                  <img
                    src={item.thumbnailUrl || item.url}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=300&q=80';
                    }}
                  />
                  {isItemVideo && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Play className="w-3 h-3 fill-rose-500 text-rose-500" />
                    </div>
                  )}
                  <span className="absolute bottom-0.5 right-1 text-[8px] font-mono font-bold bg-black/80 text-white px-1 rounded">
                    #{idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
