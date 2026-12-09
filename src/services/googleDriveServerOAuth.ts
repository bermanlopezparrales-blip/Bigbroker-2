import type { Express, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const GOOGLE_DRIVE_OAUTH_FILE = path.join(process.cwd(), 'cached_google_drive_oauth.json');
const DRIVE_API_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_FILES_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const GOOGLE_OAUTH_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';

const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
].join(' ');

const PRODUCTION_HTTPS_DOMAINS = new Set([
  'bermanbienesraices.com',
  'www.bermanbienesraices.com',
  'terraviacr.org',
  'www.terraviacr.org',
  'prosperidadinmobiliaria.com',
  'www.prosperidadinmobiliaria.com',
]);

export interface GoogleDriveOAuthStorage {
  clientId: string;
  clientSecret: string;
  redirectUriOverride?: string;
  refreshToken?: string;
  accessToken?: string;
  accessTokenExpiresAt?: number;
  connectedEmail?: string;
  connectedName?: string;
  connectedPicture?: string;
  connectedAt?: string;
  lastRefreshedAt?: string;
  lastError?: string | null;
}

export interface SafeGoogleDriveStatus {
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

const STATE_TTL_MS = 15 * 60 * 1000;
const pendingStates = new Map<string, { createdAt: number; redirectUri: string; returnTab: string }>();

function pruneExpiredStates(): void {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (now - entry.createdAt > STATE_TTL_MS) {
      pendingStates.delete(key);
    }
  }
}

export function loadDriveOAuthConfig(): GoogleDriveOAuthStorage {
  let stored: Partial<GoogleDriveOAuthStorage> = {};
  try {
    if (fs.existsSync(GOOGLE_DRIVE_OAUTH_FILE)) {
      const raw = fs.readFileSync(GOOGLE_DRIVE_OAUTH_FILE, 'utf8');
      if (raw.trim()) {
        stored = JSON.parse(raw);
      }
    }
  } catch (err) {
    console.warn('[GoogleDriveOAuth] No se pudo leer cached_google_drive_oauth.json:', err);
  }

  const envClientId = String(
    process.env.GOOGLE_DRIVE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || ''
  ).trim();
  const envClientSecret = String(
    process.env.GOOGLE_DRIVE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || ''
  ).trim();

  return {
    clientId: String(stored.clientId || envClientId || '').trim(),
    clientSecret: String(stored.clientSecret || envClientSecret || '').trim(),
    redirectUriOverride: stored.redirectUriOverride ? String(stored.redirectUriOverride).trim() : '',
    refreshToken: stored.refreshToken ? String(stored.refreshToken).trim() : undefined,
    accessToken: stored.accessToken ? String(stored.accessToken).trim() : undefined,
    accessTokenExpiresAt:
      typeof stored.accessTokenExpiresAt === 'number' ? stored.accessTokenExpiresAt : undefined,
    connectedEmail: stored.connectedEmail ? String(stored.connectedEmail) : undefined,
    connectedName: stored.connectedName ? String(stored.connectedName) : undefined,
    connectedPicture: stored.connectedPicture ? String(stored.connectedPicture) : undefined,
    connectedAt: stored.connectedAt ? String(stored.connectedAt) : undefined,
    lastRefreshedAt: stored.lastRefreshedAt ? String(stored.lastRefreshedAt) : undefined,
    lastError: stored.lastError ?? null,
  };
}

export function saveDriveOAuthConfig(data: GoogleDriveOAuthStorage): void {
  const tmpFile = `${GOOGLE_DRIVE_OAUTH_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, GOOGLE_DRIVE_OAUTH_FILE);
  try {
    fs.chmodSync(GOOGLE_DRIVE_OAUTH_FILE, 0o600);
  } catch {
    // Ignorar en sistemas de archivos que no soportan POSIX chmod
  }
}

export function resolvePublicOrigin(req: Request): string {
  const rawForwardedProto = req.headers['x-forwarded-proto'];
  const protoFirst = Array.isArray(rawForwardedProto)
    ? rawForwardedProto[0]
    : String(rawForwardedProto || '')
        .split(',')[0]
        .trim();

  const rawForwardedHost = req.headers['x-forwarded-host'];
  const host = (
    Array.isArray(rawForwardedHost)
      ? rawForwardedHost[0]
      : String(rawForwardedHost || '')
          .split(',')[0]
          .trim()
  ) || String(req.get('host') || 'localhost:3000').trim();

  const hostWithoutPort = host.split(':')[0].toLowerCase();
  const isProdHttps = PRODUCTION_HTTPS_DOMAINS.has(hostWithoutPort);
  const proto = protoFirst
    ? protoFirst.toLowerCase()
    : isProdHttps || req.secure
    ? 'https'
    : req.protocol || 'http';

  return `${proto}://${host}`;
}

function resolveRedirectUri(req: Request, config: GoogleDriveOAuthStorage): string {
  if (config.redirectUriOverride && config.redirectUriOverride.trim()) {
    return config.redirectUriOverride.trim();
  }
  return `${resolvePublicOrigin(req)}/api/google-drive/oauth/callback`;
}

function maskClientId(clientId: string): string {
  if (!clientId) return '';
  if (clientId.length <= 24) return clientId;
  return `${clientId.slice(0, 8)}•••${clientId.slice(-26)}`;
}

function buildSafeDriveStatus(config: GoogleDriveOAuthStorage, req: Request): SafeGoogleDriveStatus {
  const configured = Boolean(config.clientId && config.clientSecret);
  const hasRefreshToken = Boolean(config.refreshToken);
  return {
    success: true,
    configured,
    connected: configured && hasRefreshToken,
    hasRefreshToken,
    clientId: config.clientId,
    clientIdMasked: maskClientId(config.clientId),
    hasClientSecret: Boolean(config.clientSecret),
    redirectUri: resolveRedirectUri(req, config),
    connectedEmail: config.connectedEmail,
    connectedName: config.connectedName,
    connectedPicture: config.connectedPicture,
    connectedAt: config.connectedAt,
    lastRefreshedAt: config.lastRefreshedAt,
    lastError: config.lastError ?? null,
  };
}

export async function getValidDriveAccessToken(forceRefresh = false): Promise<string> {
  const config = loadDriveOAuthConfig();
  if (!config.clientId || !config.clientSecret) {
    throw new Error('Credenciales OAuth de Google Drive no configuradas.');
  }
  if (!config.refreshToken) {
    throw new Error('Google Drive no está conectado aún. Conecta tu cuenta para obtener acceso permanente.');
  }

  if (
    !forceRefresh &&
    config.accessToken &&
    config.accessTokenExpiresAt &&
    config.accessTokenExpiresAt > Date.now() + 90_000
  ) {
    return config.accessToken;
  }

  const formBody = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    refresh_token: config.refreshToken,
    grant_type: 'refresh_token',
  });

  const tokenRes = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody.toString(),
  });

  const tokenData: any = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData?.access_token) {
    const oauthErr = String(tokenData?.error || '');
    if (oauthErr === 'invalid_grant') {
      const expiredMessage = 'La autorización de Google Drive fue revocada o expiró. Vuelve a conectar tu cuenta.';
      saveDriveOAuthConfig({
        ...config,
        accessToken: undefined,
        accessTokenExpiresAt: undefined,
        refreshToken: undefined,
        lastError: expiredMessage,
      });
      throw new Error(expiredMessage);
    }

    const detail = tokenData?.error_description || tokenData?.error || `HTTP ${tokenRes.status}`;
    const errMsg = `No se pudo renovar el token de Google Drive: ${detail}`;
    saveDriveOAuthConfig({ ...config, lastError: errMsg });
    throw new Error(errMsg);
  }

  const expiresInSec = Number(tokenData.expires_in || 3600);
  const nowIso = new Date().toISOString();
  const updated: GoogleDriveOAuthStorage = {
    ...config,
    accessToken: String(tokenData.access_token),
    accessTokenExpiresAt: Date.now() + expiresInSec * 1000,
    refreshToken: tokenData.refresh_token ? String(tokenData.refresh_token) : config.refreshToken,
    lastRefreshedAt: nowIso,
    lastError: null,
  };
  saveDriveOAuthConfig(updated);
  return updated.accessToken!;
}

export async function driveApiFetch(url: string, init: RequestInit = {}): Promise<globalThis.Response> {
  const token = await getValidDriveAccessToken(false);
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);

  let res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    const freshToken = await getValidDriveAccessToken(true);
    const retryHeaders = new Headers(init.headers || {});
    retryHeaders.set('Authorization', `Bearer ${freshToken}`);
    res = await fetch(url, { ...init, headers: retryHeaders });
  }
  return res;
}

export function registerGoogleDriveOAuthRoutes(app: Express): void {
  // Estado seguro de conexión y configuración OAuth (sin exponer secretos ni tokens)
  app.get('/api/google-drive/status', (req: Request, res: Response) => {
    try {
      const config = loadDriveOAuthConfig();
      return res.json(buildSafeDriveStatus(config, req));
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Error al consultar estado de Google Drive.' });
    }
  });

  // Guardar credenciales OAuth 2.0 Web de Google Cloud por instancia
  app.post('/api/google-drive/config', (req: Request, res: Response) => {
    try {
      const existing = loadDriveOAuthConfig();
      const rawClientId = String(req.body?.clientId ?? '').trim();
      const rawClientSecret = String(req.body?.clientSecret ?? '').trim();
      const rawRedirectOverride = req.body?.redirectUriOverride !== undefined
        ? String(req.body.redirectUriOverride || '').trim()
        : existing.redirectUriOverride || '';

      if (!rawClientId || !rawClientId.endsWith('.apps.googleusercontent.com')) {
        return res.status(400).json({
          success: false,
          error: 'El Client ID debe ser válido y terminar en ".apps.googleusercontent.com".',
        });
      }

      const finalSecret = rawClientSecret || existing.clientSecret;
      if (!finalSecret) {
        return res.status(400).json({
          success: false,
          error: 'El Client Secret de Google Cloud es obligatorio en la configuración inicial.',
        });
      }

      const clientChanged = Boolean(existing.clientId && existing.clientId !== rawClientId);
      const updated: GoogleDriveOAuthStorage = {
        ...existing,
        clientId: rawClientId,
        clientSecret: finalSecret,
        redirectUriOverride: rawRedirectOverride,
        lastError: null,
        ...(clientChanged
          ? {
              refreshToken: undefined,
              accessToken: undefined,
              accessTokenExpiresAt: undefined,
              connectedEmail: undefined,
              connectedName: undefined,
              connectedPicture: undefined,
              connectedAt: undefined,
              lastRefreshedAt: undefined,
            }
          : {}),
      };

      saveDriveOAuthConfig(updated);
      return res.json(buildSafeDriveStatus(updated, req));
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'No se pudieron guardar las credenciales de Google Drive.',
      });
    }
  });

  // Inicio de flujo OAuth 2.0 de página completa (sin popups, sin Firebase)
  app.get('/api/google-drive/oauth/start', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    const config = loadDriveOAuthConfig();

    if (!config.clientId || !config.clientSecret) {
      return res.redirect(302, `${origin}/?view=crm&crm_tab=drive&drive_error=missing_credentials`);
    }

    pruneExpiredStates();
    const state = crypto.randomBytes(24).toString('hex');
    const redirectUri = resolveRedirectUri(req, config);
    const returnTab = String(req.query.returnTab || 'drive');

    pendingStates.set(state, {
      createdAt: Date.now(),
      redirectUri,
      returnTab,
    });

    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: DRIVE_SCOPES,
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: 'consent',
      state,
    });

    return res.redirect(302, `${GOOGLE_OAUTH_AUTH_URL}?${params.toString()}`);
  });

  // Callback OAuth 2.0: intercambia authorization code por access_token + refresh_token permanente
  app.get('/api/google-drive/oauth/callback', async (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    pruneExpiredStates();

    if (req.query.error) {
      const errCode = encodeURIComponent(String(req.query.error));
      return res.redirect(302, `${origin}/?view=crm&crm_tab=drive&drive_error=${errCode}`);
    }

    const code = String(req.query.code || '').trim();
    const state = String(req.query.state || '').trim();
    const stateEntry = state ? pendingStates.get(state) : undefined;
    if (state) pendingStates.delete(state);

    if (!code || !stateEntry) {
      return res.redirect(302, `${origin}/?view=crm&crm_tab=drive&drive_error=invalid_state`);
    }

    const returnTab = encodeURIComponent(stateEntry.returnTab || 'drive');

    try {
      const config = loadDriveOAuthConfig();
      if (!config.clientId || !config.clientSecret) {
        return res.redirect(302, `${origin}/?view=crm&crm_tab=${returnTab}&drive_error=missing_credentials`);
      }

      const tokenBody = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: stateEntry.redirectUri,
      });

      const tokenRes = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenBody.toString(),
      });

      const tokenData: any = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData?.access_token) {
        const msg = encodeURIComponent(String(tokenData?.error_description || tokenData?.error || 'token_exchange_failed'));
        saveDriveOAuthConfig({ ...config, lastError: decodeURIComponent(msg) });
        return res.redirect(302, `${origin}/?view=crm&crm_tab=${returnTab}&drive_error=${msg}`);
      }

      const finalRefreshToken = tokenData.refresh_token ? String(tokenData.refresh_token) : config.refreshToken;
      if (!finalRefreshToken) {
        return res.redirect(302, `${origin}/?view=crm&crm_tab=${returnTab}&drive_error=no_refresh_token`);
      }

      let connectedEmail = config.connectedEmail;
      let connectedName = config.connectedName;
      let connectedPicture = config.connectedPicture;
      try {
        const userRes = await fetch(GOOGLE_USERINFO_URL, {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (userRes.ok) {
          const profile: any = await userRes.json();
          if (profile?.email) connectedEmail = String(profile.email);
          if (profile?.name) connectedName = String(profile.name);
          if (profile?.picture) connectedPicture = String(profile.picture);
        }
      } catch {
        // Perfil de usuario es informativo, no bloquea conexión Drive
      }

      const expiresInSec = Number(tokenData.expires_in || 3600);
      const nowIso = new Date().toISOString();
      saveDriveOAuthConfig({
        ...config,
        refreshToken: finalRefreshToken,
        accessToken: String(tokenData.access_token),
        accessTokenExpiresAt: Date.now() + expiresInSec * 1000,
        connectedEmail,
        connectedName,
        connectedPicture,
        connectedAt: nowIso,
        lastRefreshedAt: nowIso,
        lastError: null,
      });

      return res.redirect(302, `${origin}/?view=crm&crm_tab=${returnTab}&drive_connected=1`);
    } catch (err: any) {
      const msg = encodeURIComponent(String(err?.message || 'callback_error'));
      return res.redirect(302, `${origin}/?view=crm&crm_tab=${returnTab}&drive_error=${msg}`);
    }
  });

  // Desconectar cuenta Google Drive (mantiene Client ID y Secret para reconexión en 1 clic)
  app.post('/api/google-drive/disconnect', async (_req: Request, res: Response) => {
    try {
      const config = loadDriveOAuthConfig();
      const tokenToRevoke = config.refreshToken || config.accessToken;
      if (tokenToRevoke) {
        try {
          await fetch(`${GOOGLE_OAUTH_REVOKE_URL}?token=${encodeURIComponent(tokenToRevoke)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          });
        } catch {
          // Best effort
        }
      }

      saveDriveOAuthConfig({
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        redirectUriOverride: config.redirectUriOverride || '',
        refreshToken: undefined,
        accessToken: undefined,
        accessTokenExpiresAt: undefined,
        connectedEmail: undefined,
        connectedName: undefined,
        connectedPicture: undefined,
        connectedAt: undefined,
        lastRefreshedAt: undefined,
        lastError: null,
      });

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Error al desconectar Google Drive.' });
    }
  });

  // Listar archivos y carpetas en Google Drive (vía backend con token auto-renovado)
  app.get('/api/google-drive/files', async (req: Request, res: Response) => {
    try {
      const rawQ = String(req.query.q || '').trim();
      const rawFolderId = String(req.query.folderId || '').trim();
      const parsedSize = Number(req.query.pageSize || 40);
      const pageSize = Number.isFinite(parsedSize) ? Math.min(100, Math.max(1, Math.floor(parsedSize))) : 40;

      const queryParts = ['trashed = false'];
      if (rawQ) {
        queryParts.push(`name contains '${rawQ.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
      }
      if (rawFolderId && /^(root|[a-zA-Z0-9_-]{3,120})$/.test(rawFolderId)) {
        queryParts.push(`'${rawFolderId}' in parents`);
      }

      const params = new URLSearchParams({
        pageSize: String(pageSize),
        orderBy: 'folder,modifiedTime desc',
        fields: 'files(id, name, mimeType, webViewLink, webContentLink, thumbnailLink, iconLink, size, createdTime, modifiedTime)',
        q: queryParts.join(' and '),
      });

      const driveRes = await driveApiFetch(`${DRIVE_API_FILES_URL}?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });

      const data: any = await driveRes.json().catch(() => ({}));
      if (!driveRes.ok) {
        return res.status(driveRes.status).json({
          success: false,
          error: data?.error?.message || `Error (${driveRes.status}) al consultar Google Drive.`,
        });
      }

      return res.json({ success: true, files: Array.isArray(data.files) ? data.files : [] });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Error al obtener archivos de Google Drive.',
      });
    }
  });

  // Subir archivo binario a Google Drive mediante multipart/related seguro
  app.post('/api/google-drive/upload', async (req: Request, res: Response) => {
    try {
      const { fileBase64, name, mimeType, folderId } = req.body || {};
      const cleanName = String(name || '').trim();
      const rawBase64 = String(fileBase64 || '').trim();

      if (!cleanName || !rawBase64) {
        return res.status(400).json({
          success: false,
          error: 'Se requieren nombre y contenido del archivo para subir a Google Drive.',
        });
      }

      const base64Payload = rawBase64.includes(';base64,') ? rawBase64.split(';base64,')[1] : rawBase64;
      const fileBuffer = Buffer.from(base64Payload, 'base64');
      if (!fileBuffer.length) {
        return res.status(400).json({ success: false, error: 'El archivo recibido está vacío.' });
      }

      const finalMimeType = String(mimeType || 'application/octet-stream').trim();
      const metadata: Record<string, any> = {
        name: cleanName,
        mimeType: finalMimeType,
      };
      if (folderId && /^[a-zA-Z0-9_-]{3,120}$/.test(String(folderId).trim())) {
        metadata.parents = [String(folderId).trim()];
      }

      const boundary = `bf_drive_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
      const headerPart =
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: ${finalMimeType}\r\n\r\n`;
      const closePart = `\r\n--${boundary}--`;

      const combinedBody = Buffer.concat([
        Buffer.from(headerPart, 'utf8'),
        fileBuffer,
        Buffer.from(closePart, 'utf8'),
      ]);

      const fields = encodeURIComponent(
        'id, name, mimeType, webViewLink, webContentLink, thumbnailLink, iconLink, size, createdTime, modifiedTime'
      );
      const uploadRes = await driveApiFetch(
        `${DRIVE_UPLOAD_FILES_URL}?uploadType=multipart&fields=${fields}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: combinedBody,
        }
      );

      const data: any = await uploadRes.json().catch(() => ({}));
      if (!uploadRes.ok) {
        return res.status(uploadRes.status).json({
          success: false,
          error: data?.error?.message || `Error (${uploadRes.status}) al subir archivo a Google Drive.`,
        });
      }

      return res.json({ success: true, file: data });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Error al subir archivo a Google Drive.',
      });
    }
  });

  // Crear carpeta de expediente en Google Drive
  app.post('/api/google-drive/folders', async (req: Request, res: Response) => {
    try {
      const folderName = String(req.body?.name || '').trim();
      const parentFolderId = String(req.body?.parentFolderId || '').trim();
      if (!folderName) {
        return res.status(400).json({ success: false, error: 'El nombre de la carpeta es obligatorio.' });
      }

      const metadata: Record<string, any> = {
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
      };
      if (parentFolderId && /^[a-zA-Z0-9_-]{3,120}$/.test(parentFolderId)) {
        metadata.parents = [parentFolderId];
      }

      const fields = encodeURIComponent('id, name, mimeType, webViewLink, createdTime, modifiedTime');
      const folderRes = await driveApiFetch(`${DRIVE_API_FILES_URL}?fields=${fields}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(metadata),
      });

      const data: any = await folderRes.json().catch(() => ({}));
      if (!folderRes.ok) {
        return res.status(folderRes.status).json({
          success: false,
          error: data?.error?.message || `Error (${folderRes.status}) al crear carpeta en Google Drive.`,
        });
      }

      return res.json({ success: true, folder: data });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Error al crear carpeta en Google Drive.',
      });
    }
  });

  // Eliminar archivo o carpeta en Google Drive
  app.delete('/api/google-drive/files/:fileId', async (req: Request, res: Response) => {
    try {
      const fileId = String(req.params.fileId || '').trim();
      if (!/^[a-zA-Z0-9_-]{5,120}$/.test(fileId)) {
        return res.status(400).json({ success: false, error: 'Identificador de archivo de Google Drive inválido.' });
      }

      const delRes = await driveApiFetch(`${DRIVE_API_FILES_URL}/${encodeURIComponent(fileId)}`, {
        method: 'DELETE',
      });

      if (!delRes.ok && delRes.status !== 204) {
        const data: any = await delRes.json().catch(() => ({}));
        return res.status(delRes.status).json({
          success: false,
          error: data?.error?.message || `Error (${delRes.status}) al eliminar de Google Drive.`,
        });
      }

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Error al eliminar archivo de Google Drive.',
      });
    }
  });
}
