import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  HardDrive,
  Link,
  Image as ImageIcon,
  Check,
  Smartphone,
  AlertCircle,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import { convertGoogleDriveUrl } from '../../services/agencySettingsService';
import { BRAND_ASSETS } from '../../data/initialData';
import { compressImageFile, validateImageFile } from '../../utils/imageCompressor';

interface ImagePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectImage: (imageUrl: string) => void;
  currentImageUrl?: string;
  title?: string;
  recommendedAspect?: 'square' | 'wide' | 'avatar' | 'any';
}

export const ImagePickerModal: React.FC<ImagePickerModalProps> = ({
  isOpen,
  onClose,
  onSelectImage,
  currentImageUrl = '',
  title = 'Cargar Imagen',
  recommendedAspect = 'any',
}) => {
  const [activeTab, setActiveTab] = useState<'device' | 'gdrive' | 'url' | 'presets'>('device');
  const [previewUrl, setPreviewUrl] = useState<string>(currentImageUrl);
  const [driveInput, setDriveInput] = useState<string>('');
  const [driveFileId, setDriveFileId] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Process file from phone camera, photo roll or desktop file explorer
  const processImageFile = async (file: File) => {
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setErrorMessage(validation.error || 'El archivo no es una imagen válida.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.82,
      });

      // Intentar subir directamente al almacenamiento persistente SSD del servidor con timeout estricto de 3.5s
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const uploadRes = await fetch('/api/upload/logo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: compressed.dataUrl, name: file.name }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          if (uploadData.success && uploadData.url) {
            setPreviewUrl(uploadData.url);
            setIsProcessing(false);
            return;
          }
        }
      } catch (uploadErr) {
        console.warn('[ImagePicker] Subida directa al servidor falló o timeout, usando versión comprimida directa:', uploadErr);
      }

      setPreviewUrl(compressed.dataUrl);
    } catch (err: any) {
      console.warn('Error al procesar la imagen:', err);
      setErrorMessage(err?.message || 'No se pudo procesar la imagen del dispositivo.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleDriveUrlChange = (val: string) => {
    setDriveInput(val);
    setErrorMessage(null);
    const { directUrl, fileId } = convertGoogleDriveUrl(val);
    setDriveFileId(fileId);
    if (directUrl) {
      setPreviewUrl(directUrl);
    }
  };

  const handleConfirm = () => {
    if (!previewUrl) {
      setErrorMessage('Por favor seleccione o cargue una imagen antes de confirmar.');
      return;
    }
    onSelectImage(previewUrl);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#0D0D0D] border border-white/15 rounded-2xl w-full max-w-xl overflow-hidden shadow-[0_25px_60px_rgba(0,0,0,0.95)] flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#080808]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif-luxury text-base font-medium text-white">{title}</h3>
              <p className="text-[10px] text-white/50 font-light">
                Dispositivo, rollo fotográfico, Google Drive o enlace web
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Source Navigation Tabs */}
        <div className="p-2 border-b border-white/10 bg-[#050505] grid grid-cols-4 gap-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('device')}
            className={`py-2 px-2 rounded-lg font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'device'
                ? 'bg-[#D4AF37] text-black font-semibold shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Dispositivo</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gdrive')}
            className={`py-2 px-2 rounded-lg font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'gdrive'
                ? 'bg-[#D4AF37] text-black font-semibold shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span className="truncate">Google Drive</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`py-2 px-2 rounded-lg font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'url'
                ? 'bg-[#D4AF37] text-black font-semibold shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Link className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Enlace URL</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('presets')}
            className={`py-2 px-2 rounded-lg font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'presets'
                ? 'bg-[#D4AF37] text-black font-semibold shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Recursos</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
          {errorMessage && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* TAB 1: Rollo fotográfico / Archivos / Teléfono / PC */}
          {activeTab === 'device' && (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 rounded-2xl border-2 border-dashed transition cursor-pointer flex flex-col items-center justify-center text-center gap-2.5 ${
                  isDragOver
                    ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-white'
                    : 'border-white/20 hover:border-[#D4AF37]/60 bg-[#070707] text-white/70'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileInputChange}
                  accept="image/*"
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[#D4AF37]">
                  {isProcessing ? (
                    <RefreshCw className="w-6 h-6 animate-spin" />
                  ) : (
                    <Upload className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <p className="font-semibold text-white text-sm">
                    {isProcessing ? 'Procesando imagen...' : 'Elegir del Rollo o Explorador'}
                  </p>
                  <p className="text-[11px] text-white/50 mt-0.5">
                    Haga clic para abrir cámara/fotos en móvil o arrastre su archivo en computadora
                  </p>
                </div>
                <span className="text-[10px] text-[#D4AF37] bg-[#D4AF37]/10 px-2.5 py-1 rounded-full border border-[#D4AF37]/25 font-mono">
                  Soporta JPG, PNG, WEBP, SVG • Auto-optimización
                </span>
              </div>
            </div>
          )}

          {/* TAB 2: Google Drive */}
          {activeTab === 'gdrive' && (
            <div className="space-y-3">
              <div className="bg-[#050505] p-3.5 rounded-xl border border-white/10 space-y-2">
                <label className="text-white font-medium block">
                  Pegar enlace de Google Drive
                </label>
                <div className="flex items-center gap-2 bg-[#0A0A0A] p-2 rounded-lg border border-white/10">
                  <HardDrive className="w-4 h-4 text-blue-400 shrink-0" />
                  <input
                    type="text"
                    value={driveInput}
                    onChange={(e) => handleDriveUrlChange(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full bg-transparent text-white text-xs outline-none font-mono"
                  />
                </div>
                <p className="text-[10px] text-white/50 leading-relaxed font-light">
                  📌 <strong className="text-white/80">Instrucciones:</strong> En Google Drive, dé clic derecho sobre la foto, seleccione <strong className="text-[#D4AF37]">Compartir</strong> y asegúrese de que el acceso esté en <strong className="text-emerald-400">"Cualquier persona con el enlace"</strong>. La aplicación convertirá el enlace automáticamente en un visualizador web directo.
                </p>
                {driveFileId && (
                  <div className="text-[10px] text-emerald-400 flex items-center gap-1.5 font-mono">
                    <Check className="w-3.5 h-3.5" />
                    <span>ID de archivo Drive detectado: {driveFileId}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Enlace Web Directo */}
          {activeTab === 'url' && (
            <div className="space-y-3">
              <div className="bg-[#050505] p-3.5 rounded-xl border border-white/10 space-y-2">
                <label className="text-white font-medium block">
                  URL de imagen directa (HTTPS)
                </label>
                <div className="flex items-center gap-2 bg-[#0A0A0A] p-2 rounded-lg border border-white/10">
                  <Link className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      setPreviewUrl(e.target.value);
                    }}
                    placeholder="https://ejemplo.com/mi-imagen.png"
                    className="w-full bg-transparent text-white text-xs outline-none font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Recursos Preexistentes */}
          {activeTab === 'presets' && (
            <div className="space-y-2.5">
              <p className="text-white/60 text-[11px]">
                Seleccione un recurso predeterminado:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {[
                  { label: 'Logo Principal', url: BRAND_ASSETS.logoHeader, type: 'logo' },
                  { label: 'Logo Monograma CRM', url: BRAND_ASSETS.logoSmallCrm, type: 'logo' },
                  { label: 'Avatar Asesor Principal', url: BRAND_ASSETS.avatarMain, type: 'avatar' },
                  { label: 'Avatar Asesora', url: BRAND_ASSETS.avatarLiseth, type: 'avatar' },
                ].map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPreviewUrl(item.url)}
                    className={`p-2 rounded-xl border text-left flex flex-col items-center gap-2 transition cursor-pointer ${
                      previewUrl === item.url
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                        : 'border-white/10 bg-[#070707] hover:border-white/20'
                    }`}
                  >
                    <div className="w-14 h-14 rounded-lg bg-black/50 border border-white/10 flex items-center justify-center overflow-hidden p-1">
                      <img
                        src={item.url}
                        alt={item.label}
                        className="max-h-full max-w-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <span className="text-[10px] text-white/80 font-medium text-center truncate w-full">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live Preview Box */}
          {previewUrl && (
            <div className="p-3 bg-[#050505] rounded-xl border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-white/60">
                <span>Vista Previa de la Imagen:</span>
                <button
                  type="button"
                  onClick={() => setPreviewUrl('')}
                  className="text-rose-400 hover:underline cursor-pointer"
                >
                  Limpiar
                </button>
              </div>

              <div className="w-full max-h-48 bg-black/60 rounded-lg border border-white/10 p-2 flex items-center justify-center overflow-hidden">
                <img
                  src={previewUrl}
                  alt="Vista previa"
                  className={`max-h-44 object-contain ${
                    recommendedAspect === 'avatar' ? 'w-24 h-24 rounded-full border-2 border-[#D4AF37]' : ''
                  }`}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    setErrorMessage('No se pudo cargar la imagen desde el enlace. Verifique que sea público.');
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/10 bg-[#080808] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 text-xs font-medium border border-white/10 transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={!previewUrl || isProcessing}
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Aplicar Imagen</span>
          </button>
        </div>
      </div>
    </div>
  );
};
