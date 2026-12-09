import { Property, PropertyVideoItem } from '../types';

/**
 * SERVICIO CENTRALIZADO DE MULTIMEDIA Y VIDEO TOURS (BROKERFLOW)
 * Soporta videos locales (desde PC/Archivos), librería de fotos/cámara móvil,
 * y enlaces de YouTube para visualización en carruseles interactivos.
 */

export interface CarouselMediaItem {
  id: string;
  type: 'image' | 'video';
  url: string;
  videoType?: 'youtube' | 'local_upload' | 'file';
  youtubeId?: string;
  title?: string;
  thumbnailUrl: string;
}

/**
 * Extrae el ID único de 11 caracteres de cualquier URL o enlace de YouTube
 * Soporta: watch?v=, youtu.be/, /embed/, /shorts/, /live/, URLs móviles, etc.
 */
export function extractYouTubeId(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('data:') || url.startsWith('blob:')) return null;
  const trimmed = url.trim();

  // Si ya es un ID de 11 caracteres alfanuméricos
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  const patterns = [
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/i,
    /youtube\.com\/.*[?&]v=([\w-]{11})/i,
    /youtu\.be\/([\w-]{11})/i,
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

/**
 * Determina si una URL pertenece a YouTube
 */
export function isYouTubeUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('data:') || url.startsWith('blob:')) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    extractYouTubeId(url) !== null
  );
}

/**
 * Genera la URL para iframe embed seguro de YouTube
 * NOTA CRÍTICA: Los navegadores modernos exigen mute=1 para permitir reproducción automática (autoplay)
 */
export function getYouTubeEmbedUrl(urlOrId: string, autoplay: boolean = true): string {
  const id = extractYouTubeId(urlOrId) || urlOrId;
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
  });
  if (autoplay) {
    params.set('autoplay', '1');
    params.set('mute', '1');
  }
  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}

/**
 * Obtiene la miniatura (thumbnail) de un video de YouTube
 */
export function getYouTubeThumbnail(urlOrId: string, quality: 'hq' | 'mq' | 'maxres' = 'hq'): string {
  const id = extractYouTubeId(urlOrId);
  if (!id) {
    return 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';
  }
  if (quality === 'maxres') {
    return `https://img.youtube.com/vi/${id}/maxresdefault.jpg`;
  }
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

/**
 * Detecta el tipo de video según la URL
 */
export function detectVideoType(url: string): 'youtube' | 'local_upload' | 'file' {
  if (isYouTubeUrl(url)) return 'youtube';
  const lower = url.toLowerCase();
  if (
    lower.startsWith('/api/uploads/videos/') ||
    lower.startsWith('data:video/') ||
    lower.startsWith('blob:') ||
    lower.endsWith('.mp4') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.m4v')
  ) {
    return 'local_upload';
  }
  return 'file';
}

/**
 * Sube un archivo de video local al servidor mediante streaming binario con reporte de porcentaje (%)
 */
export function uploadVideoFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ url: string; filename: string }> {
  return new Promise((resolve, reject) => {
    // Validar tipo de archivo
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|avi|mkv)$/i.test(file.name);
    if (!isVideo) {
      reject(new Error('El archivo seleccionado no es un video reconocido (.mp4, .webm, .mov, etc.)'));
      return;
    }

    // Límite de tamaño: 150MB para streaming directo
    const MAX_SIZE_BYTES = 150 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      reject(new Error('El video excede el límite máximo de 150MB. Considere comprimirlo o enlazarlo vía YouTube.'));
      return;
    }

    const xhr = new XMLHttpRequest();
    const endpoint = `/api/upload/property-video-binary?filename=${encodeURIComponent(file.name)}`;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          if (res?.url) {
            resolve({ url: res.url, filename: res.filename || file.name });
            return;
          }
        } catch {
          // ignore
        }
        resolve({ url: `/api/uploads/videos/${file.name}`, filename: file.name });
      } else {
        // Fallback: Si el endpoint binario falló, intentar fallback a base64 si el archivo es menor a 35MB
        if (file.size <= 35 * 1024 * 1024) {
          uploadVideoBase64Fallback(file)
            .then(resolve)
            .catch(() => reject(new Error(`Error al subir video (código ${xhr.status})`)));
        } else {
          reject(new Error(`Error del servidor al recibir el video: ${xhr.statusText || xhr.status}`));
        }
      }
    };

    xhr.onerror = () => {
      // Fallback
      if (file.size <= 35 * 1024 * 1024) {
        uploadVideoBase64Fallback(file)
          .then(resolve)
          .catch(reject);
      } else {
        reject(new Error('Error de conexión de red al subir el video.'));
      }
    };

    xhr.open('POST', endpoint, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.send(file);
  });
}

/**
 * Fallback a lectura base64 y POST a /api/upload/property-video
 */
function uploadVideoBase64Fallback(file: File): Promise<{ url: string; filename: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = reader.result as string;
        const res = await fetch('/api/upload/property-video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ video: base64Data, name: file.name }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.url) {
            resolve({ url: data.url, filename: data.filename || file.name });
            return;
          }
        }
        // Si no pudo subir, retornar un objectURL local temporal para no bloquear al usuario
        const blobUrl = URL.createObjectURL(file);
        resolve({ url: blobUrl, filename: file.name });
      } catch (err) {
        const blobUrl = URL.createObjectURL(file);
        resolve({ url: blobUrl, filename: file.name });
      }
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de video'));
    reader.readAsDataURL(file);
  });
}

/**
 * Construye la lista unificada de elementos multimedia (fotos y videos)
 * para alimentar cualquier carrusel de la propiedad.
 * Si la propiedad tiene video tour, lo ubica en la posición #0 (primer elemento)
 * para que corra y se aprecie de inmediato en el visor.
 * También detecta y convierte automáticamente cualquier enlace de YouTube que
 * haya sido pegado en el campo de foto principal o galería.
 */
export function getUnifiedMediaItems(property: Property | null | undefined): CarouselMediaItem[] {
  if (!property) return [];

  const fallbackPhoto = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';
  const videoItems: CarouselMediaItem[] = [];

  // 1. Extraer y sanear fotografías: separar links de YouTube si fueron pegados en fotos
  const rawMain = property.imageUrl?.trim() || '';
  const rawGallery = (Array.isArray(property.galleryImages) ? property.galleryImages : [])
    .map((img) => (typeof img === 'string' ? img.trim() : ''))
    .filter(Boolean);

  const rawCandidatePhotos = Array.from(new Set([rawMain, ...rawGallery].filter(Boolean)));
  const cleanPhotos: string[] = [];
  const youtubeLinksFoundInPhotos: string[] = [];

  for (const url of rawCandidatePhotos) {
    if (isYouTubeUrl(url)) {
      youtubeLinksFoundInPhotos.push(url);
    } else {
      cleanPhotos.push(url);
    }
  }

  // 2. Extraer videos explícitos configurados
  if (Array.isArray(property.videos) && property.videos.length > 0) {
    for (const v of property.videos) {
      if (!v?.url) continue;
      const type = v.type || detectVideoType(v.url);
      const ytId = type === 'youtube' ? extractYouTubeId(v.url) || undefined : undefined;
      const thumb =
        v.thumbnailUrl ||
        (ytId ? getYouTubeThumbnail(ytId) : cleanPhotos[0] || fallbackPhoto);

      videoItems.push({
        id: v.id || `vid-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        type: 'video',
        url: v.url,
        videoType: type,
        youtubeId: ytId,
        title: v.title || 'Recorrido Virtual en Video',
        thumbnailUrl: thumb,
      });
    }
  }

  // Chequear campo legacy/directo `videoUrl`
  if (property.videoUrl && property.videoUrl.trim()) {
    const vUrl = property.videoUrl.trim();
    const alreadyExists = videoItems.some((v) => v.url === vUrl);
    if (!alreadyExists) {
      const type = property.videoType || detectVideoType(vUrl);
      const ytId = type === 'youtube' ? extractYouTubeId(vUrl) || undefined : undefined;
      const thumb = ytId ? getYouTubeThumbnail(ytId) : cleanPhotos[0] || fallbackPhoto;

      videoItems.unshift({
        id: `vid-primary-${property.id || 'current'}`,
        type: 'video',
        url: vUrl,
        videoType: type,
        youtubeId: ytId,
        title: property.videoTitle || 'Video Tour del Inmueble',
        thumbnailUrl: thumb,
      });
    }
  }

  // Si se pegó un link de YouTube en el campo de foto principal o galería, agregarlo automáticamente a videos
  for (const ytUrl of youtubeLinksFoundInPhotos) {
    const alreadyExists = videoItems.some((v) => v.url === ytUrl);
    if (!alreadyExists) {
      const ytId = extractYouTubeId(ytUrl) || undefined;
      const thumb = ytId ? getYouTubeThumbnail(ytId) : fallbackPhoto;
      videoItems.push({
        id: `vid-detected-${Date.now()}`,
        type: 'video',
        url: ytUrl,
        videoType: 'youtube',
        youtubeId: ytId,
        title: 'Video Tour Detectado',
        thumbnailUrl: thumb,
      });
      // Añadir la miniatura oficial de YouTube como foto para que la galería fotográfica esté completa
      if (ytId) {
        cleanPhotos.unshift(getYouTubeThumbnail(ytId, 'hq'));
      }
    }
  }

  // 3. Ensamblar en orden de máxima visibilidad e impacto:
  // Si la propiedad tiene video tour, SE COLOCA EN LA PRIMERA POSICIÓN (#0)
  // para que corra inmediatamente al abrir la captación sin obligar al usuario a buscarlo.
  const items: CarouselMediaItem[] = [];

  if (videoItems.length > 0) {
    // 1º: Videos tours corriendo
    for (const vid of videoItems) {
      items.push(vid);
    }
    // 2º: Fotos de la propiedad
    for (let i = 0; i < cleanPhotos.length; i++) {
      items.push({
        id: `img-${i}`,
        type: 'image',
        url: cleanPhotos[i],
        title: i === 0 ? 'Foto de Portada' : `Fotografía ${i + 1}`,
        thumbnailUrl: cleanPhotos[i],
      });
    }
  } else if (cleanPhotos.length > 0) {
    for (let i = 0; i < cleanPhotos.length; i++) {
      items.push({
        id: `img-${i}`,
        type: 'image',
        url: cleanPhotos[i],
        title: i === 0 ? 'Foto Principal' : `Fotografía ${i + 1}`,
        thumbnailUrl: cleanPhotos[i],
      });
    }
  } else {
    items.push({
      id: 'img-fallback',
      type: 'image',
      url: fallbackPhoto,
      title: 'Foto Principal',
      thumbnailUrl: fallbackPhoto,
    });
  }

  return items;
}

/**
 * Guarda o actualiza el video de una propiedad
 */
export function savePropertyVideo(
  property: Property,
  videoUrl: string,
  videoType?: 'youtube' | 'local_upload' | 'file',
  title?: string
): Property {
  const trimmed = (videoUrl || '').trim();
  const detectedType = videoType || (trimmed ? detectVideoType(trimmed) : 'youtube');

  if (!trimmed) {
    return {
      ...property,
      videoUrl: undefined,
      videoType: undefined,
      videoTitle: undefined,
      videos: [],
    };
  }

  const thumb =
    detectedType === 'youtube'
      ? getYouTubeThumbnail(trimmed)
      : property.imageUrl || undefined;

  const newVideoItem: PropertyVideoItem = {
    id: `vid-${Date.now()}`,
    url: trimmed,
    type: detectedType,
    title: title || 'Video Tour Oficial',
    thumbnailUrl: thumb,
    addedAt: new Date().toISOString(),
  };

  const cleanImageUrl =
    !property.imageUrl || isYouTubeUrl(property.imageUrl)
      ? thumb || property.imageUrl
      : property.imageUrl;

  return {
    ...property,
    imageUrl: cleanImageUrl,
    videoUrl: trimmed,
    videoType: detectedType,
    videoTitle: title || property.videoTitle || 'Video Tour Oficial',
    videos: [newVideoItem],
  };
}
