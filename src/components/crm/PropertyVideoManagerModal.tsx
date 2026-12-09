import React, { useState, useRef, useEffect } from 'react';
import {
  Video,
  Upload,
  Youtube,
  Smartphone,
  FolderOpen,
  Check,
  X,
  Play,
  Trash2,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { Property } from '../../types';
import {
  extractYouTubeId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnail,
  isYouTubeUrl,
  detectVideoType,
  uploadVideoFile,
  savePropertyVideo,
} from '../../services/propertyMediaService';

interface PropertyVideoManagerModalProps {
  isOpen: boolean;
  property: Property | null;
  onClose: () => void;
  onSave: (updatedProperty: Property) => void;
}

export const PropertyVideoManagerModal: React.FC<PropertyVideoManagerModalProps> = ({
  isOpen,
  property,
  onClose,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState<'pc' | 'library' | 'youtube'>(
    property?.videoUrl && isYouTubeUrl(property.videoUrl) ? 'youtube' : 'pc'
  );

  // Form states
  const [currentVideoUrl, setCurrentVideoUrl] = useState<string>(property?.videoUrl || '');
  const [videoTitle, setVideoTitle] = useState<string>(property?.videoTitle || 'Recorrido Virtual Oficial');
  const [youtubeInput, setYoutubeInput] = useState<string>(
    property?.videoUrl && isYouTubeUrl(property.videoUrl) ? property.videoUrl : ''
  );

  // Upload states
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const pcInputRef = useRef<HTMLInputElement>(null);
  const libraryInputRef = useRef<HTMLInputElement>(null);

  // Reset or sync on property change
  useEffect(() => {
    if (property) {
      setCurrentVideoUrl(property.videoUrl || '');
      setVideoTitle(property.videoTitle || 'Recorrido Virtual Oficial');
      if (property.videoUrl && isYouTubeUrl(property.videoUrl)) {
        setYoutubeInput(property.videoUrl);
        setActiveTab('youtube');
      } else if (property.videoUrl) {
        setYoutubeInput('');
        setActiveTab('pc');
      }
      setErrorMsg(null);
      setSuccessMsg(null);
      setSelectedFile(null);
      setUploadProgress(0);
    }
  }, [property, isOpen]);

  // YouTube live analysis
  const detectedYtId = extractYouTubeId(youtubeInput);
  const isValidYt = Boolean(detectedYtId);

  // Handle local video file upload (from PC or mobile library)
  const handleFileProcess = async (file: File) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSelectedFile(file);

    try {
      setIsUploading(true);
      setUploadProgress(0);

      const result = await uploadVideoFile(file, (pct) => {
        setUploadProgress(pct);
      });

      setCurrentVideoUrl(result.url);
      setSuccessMsg(`✓ Video subido exitosamente (${file.name})`);
    } catch (err: any) {
      console.error('Error al subir video:', err);
      setErrorMsg(err?.message || 'Error al procesar el archivo de video');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      handleFileProcess(file);
    }
  };

  const handleApplyYouTube = () => {
    if (!isValidYt) {
      setErrorMsg('Por favor ingrese un enlace de YouTube válido (ej. https://www.youtube.com/watch?v=... o https://youtu.be/...)');
      return;
    }
    const cleanUrl = `https://www.youtube.com/watch?v=${detectedYtId}`;
    setCurrentVideoUrl(cleanUrl);
    setSuccessMsg('✓ Video de YouTube vinculado exitosamente.');
    setErrorMsg(null);
  };

  const handleRemoveVideo = () => {
    setCurrentVideoUrl('');
    setYoutubeInput('');
    setSelectedFile(null);
    setSuccessMsg('Video removido. Guarde para confirmar.');
  };

  const handleSaveAndConfirm = () => {
    if (!property) return;
    let finalVideoUrl = currentVideoUrl;
    if (activeTab === 'youtube' && youtubeInput.trim()) {
      const ytId = extractYouTubeId(youtubeInput.trim());
      if (ytId) {
        finalVideoUrl = `https://www.youtube.com/watch?v=${ytId}`;
      }
    }
    const finalType = finalVideoUrl ? detectVideoType(finalVideoUrl) : undefined;
    const updated = savePropertyVideo(property, finalVideoUrl, finalType, videoTitle);
    onSave(updated);
    onClose();
  };

  const isCurrentYouTube = isYouTubeUrl(currentVideoUrl);
  const currentYtId = extractYouTubeId(currentVideoUrl);

  if (!isOpen || !property) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      <div className="bg-[#0A0A0A] rounded-2xl w-full max-w-2xl max-h-[92vh] shadow-2xl border border-white/10 text-white flex flex-col overflow-hidden animate-in fade-in duration-200">
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#121212] via-[#0A0A0A] to-[#121212] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold bg-[#D4AF37] text-black px-1.5 py-0.5 rounded shrink-0">
                  {property.ref}
                </span>
                <h3 className="font-serif-luxury text-base sm:text-lg font-normal text-white truncate">
                  Video Tour & Multimedia
                </h3>
              </div>
              <p className="text-[11px] text-white/50 truncate max-w-xs sm:max-w-md">
                {property.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-white/40 hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-2 sm:p-2.5 border-b border-white/10 bg-[#050505] shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('pc');
              setErrorMsg(null);
            }}
            className={`py-2 px-3 text-xs font-semibold flex items-center justify-center gap-2 rounded-xl transition cursor-pointer border ${activeTab === 'pc' ? 'bg-[#D4AF37] text-black border-[#D4AF37] font-bold shadow-sm' : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'}`}
          >
            <FolderOpen className="w-4 h-4" />
            <span>1. Desde Computadora</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('library');
              setErrorMsg(null);
            }}
            className={`py-2 px-3 text-xs font-semibold flex items-center justify-center gap-2 rounded-xl transition cursor-pointer border ${activeTab === 'library' ? 'bg-[#D4AF37] text-black border-[#D4AF37] font-bold shadow-sm' : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'}`}
          >
            <Smartphone className="w-4 h-4" />
            <span>2. Librería de Fotos / Rollo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('youtube');
              setErrorMsg(null);
            }}
            className={`py-2 px-3 text-xs font-semibold flex items-center justify-center gap-2 rounded-xl transition cursor-pointer border ${activeTab === 'youtube' ? 'bg-[#D4AF37] text-black border-[#D4AF37] font-bold shadow-sm' : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'}`}
          >
            <Youtube className="w-4 h-4 text-rose-500" />
            <span>3. Link de YouTube</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs">
          {/* Notifications */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: DESDE LA COMPUTADORA */}
          {activeTab === 'pc' && (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                onClick={() => pcInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition cursor-pointer flex flex-col items-center justify-center gap-2.5 ${
                  isDragOver
                    ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                    : 'border-white/15 bg-white/[0.02] hover:border-white/30 hover:bg-white/[0.04]'
                }`}
              >
                <input
                  type="file"
                  ref={pcInputRef}
                  accept="video/mp4,video/webm,video/quicktime,video/m4v,video/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileProcess(e.target.files[0]);
                    }
                  }}
                />
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#D4AF37]">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    Arrastra tu video aquí o haz clic para examinar
                  </h4>
                  <p className="text-[11px] text-white/50 mt-1">
                    Archivos admitidos: MP4, WebM, MOV, M4V (Hasta 150 MB)
                  </p>
                </div>
                <button
                  type="button"
                  className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium text-xs transition cursor-pointer mt-1"
                >
                  Examinar archivos en PC
                </button>
              </div>

              {/* Upload Progress Bar */}
              {isUploading && (
                <div className="p-3.5 rounded-xl bg-neutral-900 border border-white/10 space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/80 flex items-center gap-1.5 font-medium">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                      Subiendo video al servidor seguro...
                    </span>
                    <span className="font-mono font-bold text-[#D4AF37]">{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-[#D4AF37] to-[#00FF88] h-full transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DESDE LIBRERÍA DE FOTOS / DISPOSITIVO MÓVIL */}
          {activeTab === 'library' && (
            <div className="space-y-3">
              <div
                onClick={() => libraryInputRef.current?.click()}
                className="border-2 border-dashed border-white/15 bg-white/[0.02] hover:border-[#D4AF37]/50 hover:bg-[#D4AF37]/5 rounded-2xl p-6 text-center transition cursor-pointer flex flex-col items-center justify-center gap-2.5"
              >
                <input
                  type="file"
                  ref={libraryInputRef}
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileProcess(e.target.files[0]);
                    }
                  }}
                />
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-cyan-400">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    Abrir Librería de Fotos y Videos
                  </h4>
                  <p className="text-[11px] text-white/50 mt-1 max-w-sm mx-auto">
                    Seleccione un video previamente grabado en la galería de su teléfono, tableta o carrete multimedia.
                  </p>
                </div>
                <button
                  type="button"
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer shadow-md mt-1"
                >
                  Abrir Galería del Dispositivo
                </button>
              </div>

              {isUploading && (
                <div className="p-3.5 rounded-xl bg-neutral-900 border border-white/10 space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/80 flex items-center gap-1.5 font-medium">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                      Cargando desde librería...
                    </span>
                    <span className="font-mono font-bold text-[#D4AF37]">{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-[#D4AF37] h-full transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LINK DE YOUTUBE */}
          {activeTab === 'youtube' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 space-y-3">
                <div className="flex items-center gap-2">
                  <Youtube className="w-4 h-4 text-rose-500" />
                  <label className="font-semibold text-white text-xs">
                    Pegar Enlace o Link de YouTube
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={youtubeInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setYoutubeInput(val);
                      setErrorMsg(null);
                      const id = extractYouTubeId(val);
                      if (id) {
                        setCurrentVideoUrl(`https://www.youtube.com/watch?v=${id}`);
                        setSuccessMsg('✓ Video de YouTube detectado correctamente y listo.');
                      }
                    }}
                    placeholder="Ej. https://www.youtube.com/watch?v=ABC123xyz o https://youtu.be/..."
                    className="flex-1 bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyYouTube}
                    disabled={!isValidYt}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-xs rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Vincular Video</span>
                  </button>
                </div>

                {/* Live validation feedback */}
                {youtubeInput && (
                  <div className="text-[11px] pt-1">
                    {isValidYt ? (
                      <span className="text-emerald-400 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        ID de YouTube detectado correctamente: <strong className="font-mono">{detectedYtId}</strong>
                      </span>
                    ) : (
                      <span className="text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        No se detecta un ID de video válido. Verifique el enlace.
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Título opcional del video tour */}
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
              Título / Etiqueta del Video Tour
            </label>
            <input
              type="text"
              value={videoTitle}
              onChange={(e) => setVideoTitle(e.target.value)}
              placeholder="Ej. Recorrido Virtual 4K, Tour Exclusivo, Video con Dron"
              className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {/* PREVISUALIZADOR DEL VIDEO ACTIVO */}
          {currentVideoUrl ? (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Play className="w-3.5 h-3.5 text-[#00FF88]" />
                  <span className="font-semibold text-white text-xs">
                    Previsualización en Vivo del Video
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-white/10 text-white/80 border border-white/15">
                    {isCurrentYouTube ? 'YouTube Embed' : 'Archivo Local MP4'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleRemoveVideo}
                  className="text-rose-400 hover:text-rose-300 flex items-center gap-1 text-[11px] cursor-pointer hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Quitar video</span>
                </button>
              </div>

              {/* Video Player Box */}
              <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/15 shadow-inner">
                {isCurrentYouTube && currentYtId ? (
                  <iframe
                    src={getYouTubeEmbedUrl(currentYtId, true)}
                    title="Video Tour YouTube"
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={currentVideoUrl}
                    controls
                    autoPlay
                    muted
                    playsInline
                    loop
                    className="w-full h-full object-contain bg-black"
                  >
                    Tu navegador no soporta reproducción directa de video.
                  </video>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-white/[0.02] border border-dashed border-white/10 text-center text-white/50 text-xs">
              Esta propiedad aún no tiene un video tour asignado. Seleccione una opción arriba para agregar uno.
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 sm:p-4 border-t border-white/10 bg-[#050505] flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-white/50 truncate hidden sm:block">
            {currentVideoUrl ? '✓ El video aparecerá en el carrusel principal' : 'Sin video seleccionado'}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-white/70 hover:text-white hover:bg-white/5 text-xs font-semibold transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveAndConfirm}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-lg transition cursor-pointer flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Guardar y Enlazar al Carrusel</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
