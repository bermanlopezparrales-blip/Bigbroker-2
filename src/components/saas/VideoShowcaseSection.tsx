import React, { useState } from 'react';
import {
  Play,
  Sparkles,
  CheckCircle2,
  Film,
  ArrowRight,
  Video,
  Clapperboard,
  Monitor,
  Smartphone,
  Download,
} from 'lucide-react';
import { MARKETING_VIDEOS, MarketingVideoItem } from '../../config/marketingVideos';
import { trackSaasEvent } from '../../services/saasAnalyticsTracker';

interface VideoShowcaseSectionProps {
  onOpenDemo: () => void;
  onScrollToFunnel: () => void;
}

export const VideoShowcaseSection: React.FC<VideoShowcaseSectionProps> = ({
  onOpenDemo,
  onScrollToFunnel,
}) => {
  const [activeVideo, setActiveVideo] = useState<MarketingVideoItem>(MARKETING_VIDEOS[0]);
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');

  const currentSrc =
    orientation === 'vertical' && activeVideo.verticalVideoUrl
      ? activeVideo.verticalVideoUrl
      : activeVideo.videoUrl;

  return (
    <section id="videos" className="py-20 px-4 sm:px-6 border-t border-slate-900 bg-slate-950/90">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Clapperboard className="w-3.5 h-3.5" /> Videos Promocionales IA · Horizontal 16:9 & Vertical 9:16
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-black text-white">
            Mira cómo BigBroker 2 transforma tu negocio en minutos
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-400">
            Reproduce los videos promocionales con voz femenina latinoamericana natural en formato web (16:9) o formato Reels/TikTok (9:16).
          </p>
        </div>

        {/* Selector de playlist */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Reproductor Principal */}
          <div className="lg:col-span-8 rounded-3xl border border-slate-800 bg-slate-900/70 overflow-hidden shadow-2xl">
            {/* Barra de cambio de formato Horizontal / Vertical + Descarga */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-slate-950/80">
              <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setOrientation('horizontal')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    orientation === 'horizontal'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" /> Horizontal 16:9 (Web / Ads)
                </button>
                {activeVideo.verticalVideoUrl && (
                  <button
                    type="button"
                    onClick={() => setOrientation('vertical')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      orientation === 'vertical'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" /> Vertical 9:16 (Reels / TikTok)
                  </button>
                )}
              </div>

              {currentSrc && (
                <a
                  href={currentSrc}
                  download
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" /> Descargar MP4
                </a>
              )}
            </div>

            <div className="relative bg-slate-950 flex items-center justify-center overflow-hidden">
              {currentSrc ? (
                activeVideo.playerType === 'iframe' ? (
                  <div className="w-full aspect-video">
                    <iframe
                      src={currentSrc}
                      title={activeVideo.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : orientation === 'vertical' ? (
                  <div className="w-full py-4 flex items-center justify-center bg-[radial-gradient(ellipse_at_center,_rgba(245,158,11,0.12),_rgba(2,6,23,1)_70%)]">
                    <video
                      key={`${activeVideo.id}-vertical`}
                      src={currentSrc}
                      poster={activeVideo.posterUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onPlay={() => trackSaasEvent('video_play', 'videos', `Play 9:16: ${activeVideo.id}`)}
                      className="h-[520px] sm:h-[580px] aspect-[9/16] rounded-2xl shadow-2xl border border-slate-800 bg-black object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-full aspect-video">
                    <video
                      key={`${activeVideo.id}-horizontal`}
                      src={currentSrc}
                      poster={activeVideo.posterUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onPlay={() => trackSaasEvent('video_play', 'videos', `Play 16:9: ${activeVideo.id}`)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )
              ) : (
                <div className="relative w-full aspect-video p-6 sm:p-10 flex flex-col justify-between bg-[radial-gradient(ellipse_at_top_right,_rgba(245,158,11,0.22),_rgba(15,23,42,0.96)_65%)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-1 text-xs font-bold text-amber-300">
                      <Sparkles className="w-3.5 h-3.5" /> {activeVideo.badge}
                    </span>
                    <span className="rounded-lg bg-slate-900/90 border border-slate-700 px-2.5 py-1 text-xs font-mono text-slate-300">
                      {activeVideo.duration}
                    </span>
                  </div>
                  <div className="my-auto text-center max-w-xl mx-auto">
                    <button
                      type="button"
                      onClick={onOpenDemo}
                      className="group mx-auto w-20 h-20 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-2xl shadow-amber-500/30 transition transform hover:scale-105 cursor-pointer"
                      aria-label="Abrir demo interactiva"
                    >
                      <Play className="w-9 h-9 fill-slate-950 ml-1" />
                    </button>
                    <p className="mt-5 text-lg sm:text-2xl font-extrabold text-white leading-snug">
                      “{activeVideo.scriptHook}”
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-t border-slate-800/80 pt-3">
                    <span className="inline-flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-amber-400" /> Producción IA
                    </span>
                    <span className="text-emerald-400 font-semibold">HD · Optimizado móvil</span>
                  </div>
                </div>
              )}
            </div>

            {/* Detalle y CTA debajo del video */}
            <div className="p-6 space-y-4">
              <div>
                <h3 className="text-xl font-extrabold text-white">{activeVideo.title}</h3>
                <p className="text-sm text-slate-400 mt-1">{activeVideo.summary}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {activeVideo.highlights.map((h, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300 flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{h}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onScrollToFunnel}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-5 py-2.5 text-sm transition cursor-pointer"
                >
                  {activeVideo.ctaLabel} <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-white font-semibold px-4 py-2.5 text-sm transition cursor-pointer"
                >
                  Probar el sistema en vivo
                </button>
              </div>
            </div>
          </div>

          {/* Lista de Videos */}
          <div className="lg:col-span-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1 flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-amber-400" /> Biblioteca Oficial ({MARKETING_VIDEOS.length} Guiones · 6 Videos)
            </div>
            {MARKETING_VIDEOS.map((item) => {
              const isSelected = item.id === activeVideo.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveVideo(item)}
                  className={`w-full text-left rounded-2xl p-4 border transition cursor-pointer ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500/10 shadow-lg shadow-amber-500/10'
                      : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-amber-400">{item.badge}</span>
                    <span className="text-[11px] font-mono text-slate-400">{item.duration}</span>
                  </div>
                  <div className="mt-1.5 font-bold text-sm text-white leading-snug">{item.title}</div>
                  <p className="mt-1 text-xs text-slate-400 line-clamp-2">{item.summary}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
