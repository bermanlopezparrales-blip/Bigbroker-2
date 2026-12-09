/**
 * Utilidad de optimización y compresión de imágenes en el cliente (Browser Canvas).
 * Reduce imágenes de cámaras de celular (5MB - 25MB) a un formato JPEG ligero (~60KB - 120KB)
 * con excelente fidelidad visual, evitando saturar el almacenamiento local o causar desbordamientos de memoria.
 */

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.1 - 1.0
  maxFileSizeBytes?: number;
}

const DEFAULT_MAX_WIDTH = 1280;
const DEFAULT_MAX_HEIGHT = 960;
const DEFAULT_QUALITY = 0.78;
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

const SUPPORTED_IMAGE_EXTENSIONS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'svg',
  'bmp',
  'avif',
  'heic',
  'heif',
];

/**
 * Valida un archivo antes de procesarlo, verificando formato, extensión y tamaño seguro.
 */
export function validateImageFile(file: File): { valid: boolean; error?: string; isHeic?: boolean } {
  if (!file) {
    return { valid: false, error: 'No se recibió ningún archivo.' };
  }

  // 1. Validar tamaño máximo
  if (file.size && file.size > MAX_FILE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `El archivo "${file.name}" supera el tamaño máximo permitido (${sizeMb} MB de 25 MB máximo). Por favor use una imagen más liviana.`,
    };
  }

  // 2. Extraer extensión
  const nameParts = file.name ? file.name.split('.') : [];
  const ext = nameParts.length > 1 ? nameParts.pop()?.toLowerCase() || '' : '';

  const isHeic =
    ext === 'heic' ||
    ext === 'heif' ||
    file.type === 'image/heic' ||
    file.type === 'image/heif';

  // 3. Validar tipo MIME y/o extensión
  const isMimeImage = file.type ? file.type.startsWith('image/') : false;
  const isExtSupported = SUPPORTED_IMAGE_EXTENSIONS.includes(ext);

  // Si no tiene MIME de imagen ni extensión permitida (ej: PDF, EXE, MP4)
  if (!isMimeImage && !isExtSupported) {
    return {
      valid: false,
      error: `El archivo "${file.name || 'desconocido'}" no es un formato de imagen compatible. Formatos admitidos: JPG, PNG, WEBP, GIF, SVG, BMP.`,
    };
  }

  return { valid: true, isHeic };
}

/**
 * Comprime un archivo File o Blob a una cadena Data URL (JPEG) optimizada.
 * Utiliza URL.createObjectURL para evitar duplicar grandes buffers en la memoria JS.
 */
export async function compressImageFile(
  file: File | Blob,
  options: CompressOptions = {}
): Promise<{ dataUrl: string; originalSize: number; compressedSize: number; width?: number; height?: number }> {
  const {
    maxWidth = DEFAULT_MAX_WIDTH,
    maxHeight = DEFAULT_MAX_HEIGHT,
    quality = DEFAULT_QUALITY,
  } = options;

  const originalSize = file.size || 0;

  // Si es un File, validar tipo y extensión
  if (file instanceof File) {
    const validation = validateImageFile(file);
    if (!validation.valid) {
      throw new Error(validation.error || 'Archivo de imagen no válido.');
    }
  }

  // Si es SVG, no pasa por canvas para preservar vectores
  if (file.type === 'image/svg+xml') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = (e.target?.result as string) || '';
        resolve({
          dataUrl: result,
          originalSize,
          compressedSize: result.length,
        });
      };
      reader.onerror = () => reject(new Error('Error al leer el archivo vectorial SVG.'));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    let objectUrl: string | null = null;
    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      // Fallback a FileReader si URL.createObjectURL falla
    }

    let timerId: any = null;
    const cleanup = () => {
      if (timerId) clearTimeout(timerId);
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore
        }
      }
    };

    timerId = setTimeout(() => {
      cleanup();
      // Si la carga de la imagen se queda colgada más de 9 segundos, leer directamente con FileReader
      try {
        const fallbackReader = new FileReader();
        fallbackReader.onload = () => {
          const res = (fallbackReader.result as string) || '';
          resolve({ dataUrl: res, originalSize, compressedSize: res.length });
        };
        fallbackReader.onerror = () => reject(new Error('Tiempo de espera agotado al procesar la imagen.'));
        fallbackReader.readAsDataURL(file);
      } catch (errFallback) {
        reject(new Error('Tiempo de espera agotado al comprimir imagen.'));
      }
    }, 9000);

    const img = new Image();

    img.onerror = () => {
      cleanup();
      const fileName = (file as File).name || 'seleccionada';
      const isHeic = fileName.toLowerCase().endsWith('.heic') || (file.type && file.type.includes('heic'));
      if (isHeic) {
        reject(
          new Error(
            `El navegador no puede decodificar directamente fotos en formato HEIC de Apple ("${fileName}"). Por favor, en tu iPhone ve a Ajustes > Cámara > Formatos y elige "El más compatible" (JPG), o exporta la foto a JPG/PNG.`
          )
        );
      } else {
        reject(new Error(`No se pudo procesar la imagen "${fileName}". Compruebe que el archivo no esté dañado.`));
      }
    };

    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width || 800;
        let height = img.naturalHeight || img.height || 600;

        // Calcular relación de aspecto
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) {
          // Fallback seguro si no hay contexto 2d
          if (objectUrl) {
            const reader = new FileReader();
            reader.onload = () => {
              cleanup();
              const res = (reader.result as string) || '';
              resolve({ dataUrl: res, originalSize, compressedSize: res.length });
            };
            reader.readAsDataURL(file);
            return;
          }
        }

        // Renderizado de alta fidelidad
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          cleanup();

          resolve({
            dataUrl: compressedDataUrl,
            originalSize,
            compressedSize: compressedDataUrl.length,
            width,
            height,
          });
        }
      } catch (canvasErr: any) {
        cleanup();
        reject(new Error('Error al comprimir en canvas: ' + (canvasErr?.message || 'Error')));
      }
    };

    if (objectUrl) {
      img.src = objectUrl;
    } else {
      // Fallback a FileReader
      const reader = new FileReader();
      reader.onload = () => {
        img.src = reader.result as string;
      };
      reader.onerror = () => reject(new Error('Error al leer el archivo con FileReader.'));
      reader.readAsDataURL(file);
    }
  });
}

/**
 * Valida si una cadena es una URL válida (http, https, data URI o blob URI)
 */
export function isValidImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:')
  );
}
