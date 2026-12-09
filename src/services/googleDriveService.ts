/**
 * Google Drive API Client Service
 * Direct integration with Google Drive REST API v3
 */

export interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  webContentLink?: string;
  thumbnailLink?: string;
  iconLink?: string;
  size?: string;
  createdTime?: string;
  modifiedTime?: string;
}

const DRIVE_API_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

/**
 * List files from Google Drive
 */
export async function listGoogleDriveFiles(
  accessToken: string,
  options?: {
    pageSize?: number;
    searchQuery?: string;
    folderId?: string;
  }
): Promise<GoogleDriveFile[]> {
  const pageSize = options?.pageSize || 25;
  let q = 'trashed = false';

  if (options?.searchQuery) {
    q += ` and name contains '${options.searchQuery.replace(/'/g, "\\'")}'`;
  }
  if (options?.folderId) {
    q += ` and '${options.folderId}' in parents`;
  }

  const params = new URLSearchParams({
    pageSize: String(pageSize),
    fields: 'files(id, name, mimeType, webViewLink, webContentLink, thumbnailLink, iconLink, size, createdTime, modifiedTime)',
    orderBy: 'modifiedTime desc',
    q,
  });

  const response = await fetch(`${DRIVE_API_URL}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData?.error?.message || `Error (${response.status}) al consultar Google Drive`;
    throw new Error(message);
  }

  const data = await response.json();
  return data.files || [];
}

/**
 * Upload a document or image to Google Drive
 */
export async function uploadToGoogleDrive(
  accessToken: string,
  file: File,
  folderId?: string,
  onProgress?: (percent: number) => void
): Promise<GoogleDriveFile> {
  const metadata: Record<string, any> = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
  };

  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const reader = new FileReader();

  return new Promise((resolve, reject) => {
    reader.onerror = () => reject(new Error('Error al leer el archivo para subir a Drive'));
    reader.onload = async () => {
      try {
        const fileContent = reader.result as ArrayBuffer;

        const metadataPart = `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}`;
        const mediaPartHeader = `${delimiter}Content-Type: ${file.type || 'application/octet-stream'}\r\nContent-Transfer-Encoding: binary\r\n\r\n`;

        const encoder = new TextEncoder();
        const metadataBytes = encoder.encode(metadataPart);
        const mediaHeaderBytes = encoder.encode(mediaPartHeader);
        const closeBytes = encoder.encode(closeDelimiter);

        const totalLength =
          metadataBytes.byteLength +
          mediaHeaderBytes.byteLength +
          fileContent.byteLength +
          closeBytes.byteLength;

        const combinedBody = new Uint8Array(totalLength);
        let offset = 0;

        combinedBody.set(metadataBytes, offset);
        offset += metadataBytes.byteLength;

        combinedBody.set(mediaHeaderBytes, offset);
        offset += mediaHeaderBytes.byteLength;

        combinedBody.set(new Uint8Array(fileContent), offset);
        offset += fileContent.byteLength;

        combinedBody.set(closeBytes, offset);

        const response = await fetch(DRIVE_UPLOAD_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: combinedBody,
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData?.error?.message || `Error ${response.status} al subir archivo a Drive`);
        }

        const uploadedFile = await response.json();
        resolve(uploadedFile);
      } catch (err: any) {
        reject(err);
      }
    };

    reader.readAsArrayBuffer(file);
  });
}

/**
 * Create a designated folder in Google Drive (e.g. for a property dossier)
 */
export async function createGoogleDriveFolder(
  accessToken: string,
  folderName: string,
  parentFolderId?: string
): Promise<GoogleDriveFile> {
  const metadata: Record<string, any> = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };

  if (parentFolderId) {
    metadata.parents = [parentFolderId];
  }

  const response = await fetch(DRIVE_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || 'Error al crear carpeta en Google Drive');
  }

  return response.json();
}

/**
 * Delete a file or folder from Google Drive
 */
export async function deleteGoogleDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const response = await fetch(`${DRIVE_API_URL}/${fileId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok && response.status !== 204) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || 'Error al eliminar archivo de Google Drive');
  }
}

// ============================================================================
// Integración OAuth 2.0 Permanente vía Servidor (Sin popups · Sin Firebase)
// ============================================================================

export interface ServerGoogleDriveStatus {
  success: boolean;
  configured: boolean;
  connected: boolean;
  hasRefreshToken: boolean;
  clientId: string;
  clientIdMasked: string;
  hasClientSecret: boolean;
  redirectUri: string;
  connectedEmail?: string;
  connectedName?: string;
  connectedPicture?: string;
  connectedAt?: string;
  lastRefreshedAt?: string;
  lastError?: string | null;
}

export async function getServerDriveStatus(): Promise<ServerGoogleDriveStatus> {
  const res = await fetch('/api/google-drive/status', {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Error (${res.status}) al consultar estado de Google Drive.`);
  }
  return data as ServerGoogleDriveStatus;
}

export async function saveServerDriveConfig(params: {
  clientId: string;
  clientSecret?: string;
  redirectUriOverride?: string;
}): Promise<ServerGoogleDriveStatus> {
  const res = await fetch('/api/google-drive/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || 'No se pudieron guardar las credenciales OAuth de Google Drive.');
  }
  return data as ServerGoogleDriveStatus;
}

export async function disconnectServerDrive(): Promise<void> {
  const res = await fetch('/api/google-drive/disconnect', {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || 'No se pudo desconectar Google Drive.');
  }
}

export async function listServerDriveFiles(options?: {
  searchQuery?: string;
  folderId?: string;
  pageSize?: number;
}): Promise<GoogleDriveFile[]> {
  const params = new URLSearchParams();
  if (options?.searchQuery?.trim()) params.set('q', options.searchQuery.trim());
  if (options?.folderId?.trim()) params.set('folderId', options.folderId.trim());
  if (options?.pageSize) params.set('pageSize', String(options.pageSize));

  const qs = params.toString();
  const res = await fetch(`/api/google-drive/files${qs ? `?${qs}` : ''}`, {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Error (${res.status}) al listar archivos de Google Drive.`);
  }
  return Array.isArray(data.files) ? data.files : [];
}

export async function uploadFileToServerDrive(
  file: File,
  folderId?: string
): Promise<GoogleDriveFile> {
  const fileBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/google-drive/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      fileBase64,
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      folderId,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false || !data?.file) {
    throw new Error(data?.error || `Error (${res.status}) al subir el archivo a Google Drive.`);
  }
  return data.file as GoogleDriveFile;
}

export async function createServerDriveFolder(
  name: string,
  parentFolderId?: string
): Promise<GoogleDriveFile> {
  const res = await fetch('/api/google-drive/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ name, parentFolderId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false || !data?.folder) {
    throw new Error(data?.error || `Error (${res.status}) al crear la carpeta en Google Drive.`);
  }
  return data.folder as GoogleDriveFile;
}

export async function deleteServerDriveFile(fileId: string): Promise<void> {
  const res = await fetch(`/api/google-drive/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Error (${res.status}) al eliminar el archivo en Google Drive.`);
  }
}
