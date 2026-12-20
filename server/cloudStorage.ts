import crypto from "crypto";
import fs from "fs";
import path from "path";

export type CloudStorageProvider = "local" | "r2" | "s3" | "supabase" | "gcs";

export interface CloudStorageStatus {
  provider: CloudStorageProvider;
  configured: boolean;
  bucket?: string;
  publicBaseUrl?: string;
}

export interface CloudFileEntry {
  name: string;
  url: string;
  sizeKb: number;
  createdAt: string;
  isImage: boolean;
  isPdf: boolean;
  storage: CloudStorageProvider;
}

function getInstancePrefix(): string {
  const raw =
    process.env.INSTANCE_ID ||
    process.env.CLIENT_NAME ||
    `port-${process.env.PORT || "3000"}`;
  return String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "default";
}

export function getCloudStorageStatus(): CloudStorageStatus {
  const explicit = String(process.env.CLOUD_STORAGE_PROVIDER || "").toLowerCase().trim();
  if (explicit === "local" || String(process.env.STORAGE_MODE || "").toLowerCase().trim() === "local") {
    return { provider: "local", configured: true };
  }

  const hasR2OrS3 = Boolean(
    process.env.CLOUD_STORAGE_BUCKET &&
    process.env.CLOUD_STORAGE_ENDPOINT &&
    process.env.CLOUD_STORAGE_ACCESS_KEY_ID &&
    process.env.CLOUD_STORAGE_SECRET_ACCESS_KEY
  );
  const hasSupabase = Boolean(
    (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY) &&
    process.env.SUPABASE_STORAGE_BUCKET
  );
  const hasGcs = Boolean(process.env.GCS_BUCKET);

  if (explicit === "r2" || explicit === "s3" || (!explicit && hasR2OrS3)) {
    if (hasR2OrS3) {
      return {
        provider: explicit === "s3" ? "s3" : "r2",
        configured: true,
        bucket: process.env.CLOUD_STORAGE_BUCKET,
        publicBaseUrl: process.env.CLOUD_STORAGE_PUBLIC_URL || "",
      };
    }
  }

  if (explicit === "supabase" || (!explicit && hasSupabase)) {
    if (hasSupabase) {
      return {
        provider: "supabase",
        configured: true,
        bucket: process.env.SUPABASE_STORAGE_BUCKET,
        publicBaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
      };
    }
  }

  if (explicit === "gcs" || (!explicit && hasGcs)) {
    if (hasGcs) {
      return {
        provider: "gcs",
        configured: true,
        bucket: process.env.GCS_BUCKET,
        publicBaseUrl: process.env.GCS_PUBLIC_URL || `https://storage.googleapis.com/${process.env.GCS_BUCKET}`,
      };
    }
  }

  return { provider: "local", configured: false };
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function encodeS3Path(objectKey: string): string {
  return objectKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

/**
 * Firma AWS Signature v4 ligera sin dependencias externas (compatible con Cloudflare R2 y S3).
 */
async function signedS3Request(
  method: "PUT" | "DELETE" | "GET",
  objectKey: string,
  body?: Buffer,
  contentType?: string,
  queryParams?: Record<string, string>
): Promise<Response> {
  const endpointRaw = String(process.env.CLOUD_STORAGE_ENDPOINT || "").replace(/\/+$/, "");
  const bucket = String(process.env.CLOUD_STORAGE_BUCKET || "").trim();
  const accessKeyId = String(process.env.CLOUD_STORAGE_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(process.env.CLOUD_STORAGE_SECRET_ACCESS_KEY || "").trim();
  const region = String(process.env.CLOUD_STORAGE_REGION || "auto").trim();

  const endpointUrl = new URL(endpointRaw);
  const host = endpointUrl.host;
  const pathPrefix = endpointUrl.pathname.replace(/\/+$/, "");
  const canonicalUri = objectKey
    ? `${pathPrefix}/${encodeURIComponent(bucket)}/${encodeS3Path(objectKey)}`
    : `${pathPrefix}/${encodeURIComponent(bucket)}`;

  const queryEntries = Object.entries(queryParams || {}).sort(([a], [b]) => a.localeCompare(b));
  const canonicalQuerystring = queryEntries
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body || Buffer.alloc(0));

  const headersToSign: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) {
    headersToSign["content-type"] = contentType;
  }

  const sortedHeaderKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headersToSign[k]}\n`).join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuerystring,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const algorithm = "AWS4-HMAC-SHA256";
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    algorithm,
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  const authorization = `${algorithm} Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const targetUrl = `${endpointUrl.origin}${canonicalUri}${canonicalQuerystring ? `?${canonicalQuerystring}` : ""}`;
  const fetchHeaders: Record<string, string> = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: authorization,
  };
  if (contentType) {
    fetchHeaders["Content-Type"] = contentType;
  }

  return fetch(targetUrl, {
    method,
    headers: fetchHeaders,
    body: body ? new Uint8Array(body) : undefined,
  });
}

async function getGcpMetadataAccessToken(): Promise<string | null> {
  if (process.env.GCS_ACCESS_TOKEN) {
    return process.env.GCS_ACCESS_TOKEN.trim();
  }
  try {
    const resp = await fetch(
      "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
      { headers: { "Metadata-Flavor": "Google" } }
    );
    if (!resp.ok) return null;
    const data: any = await resp.json();
    return data?.access_token || null;
  } catch {
    return null;
  }
}

export function inferMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".gif") return "image/gif";
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".webm") return "video/webm";
  if (ext === ".mov") return "video/quicktime";
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return "application/octet-stream";
}

/**
 * Sube un archivo al almacenamiento en nube configurado (R2/S3, Supabase o GCS).
 * Retorna la URL pública o `null` si el proveedor es local o falla (permitiendo fallback seguro a disco).
 */
export async function uploadBufferToCloudStorage(params: {
  category: "logos" | "properties" | "videos" | "documents";
  filename: string;
  buffer: Buffer;
  contentType?: string;
  supabaseClient?: any;
}): Promise<{ url: string; provider: CloudStorageProvider; objectKey: string } | null> {
  const status = getCloudStorageStatus();
  if (!status.configured || status.provider === "local") {
    return null;
  }

  const prefix = getInstancePrefix();
  const safeName = path.basename(params.filename);
  const objectKey = `${prefix}/${params.category}/${safeName}`;
  const mimeType = params.contentType || inferMimeType(safeName);

  try {
    if (status.provider === "r2" || status.provider === "s3") {
      const resp = await signedS3Request("PUT", objectKey, params.buffer, mimeType);
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => "");
        console.warn(`[CloudStorage:${status.provider}] Error PUT ${objectKey} (${resp.status}): ${errTxt.slice(0, 200)}`);
        return null;
      }
      const publicBase = String(process.env.CLOUD_STORAGE_PUBLIC_URL || "").replace(/\/+$/, "");
      const endpointBase = String(process.env.CLOUD_STORAGE_ENDPOINT || "").replace(/\/+$/, "");
      const url = publicBase
        ? `${publicBase}/${objectKey}`
        : `${endpointBase}/${status.bucket}/${objectKey}`;
      return { url, provider: status.provider, objectKey };
    }

    if (status.provider === "supabase" && params.supabaseClient) {
      const bucket = String(process.env.SUPABASE_STORAGE_BUCKET || "brokerflow-media").trim();
      const { error } = await params.supabaseClient.storage
        .from(bucket)
        .upload(objectKey, params.buffer, {
          contentType: mimeType,
          cacheControl: "31536000",
          upsert: true,
        });
      if (error) {
        console.warn(`[CloudStorage:supabase] Error subiendo ${objectKey}:`, error.message);
        return null;
      }
      const { data: pubData } = params.supabaseClient.storage.from(bucket).getPublicUrl(objectKey);
      if (pubData?.publicUrl) {
        return { url: pubData.publicUrl, provider: "supabase", objectKey };
      }
      return null;
    }

    if (status.provider === "gcs") {
      const token = await getGcpMetadataAccessToken();
      if (!token) {
        console.warn("[CloudStorage:gcs] Sin token GCP Metadata/ADC disponible.");
        return null;
      }
      const bucket = String(process.env.GCS_BUCKET || "").trim();
      const uploadUrl = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucket)}/o?uploadType=media&name=${encodeURIComponent(objectKey)}`;
      const resp = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": mimeType,
          "Cache-Control": "public, max-age=31536000",
        },
        body: new Uint8Array(params.buffer),
      });
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => "");
        console.warn(`[CloudStorage:gcs] Error subiendo ${objectKey} (${resp.status}): ${errTxt.slice(0, 200)}`);
        return null;
      }
      const publicBase = String(process.env.GCS_PUBLIC_URL || `https://storage.googleapis.com/${bucket}`).replace(/\/+$/, "");
      return { url: `${publicBase}/${objectKey}`, provider: "gcs", objectKey };
    }
  } catch (err: any) {
    console.warn(`[CloudStorage:${status.provider}] Excepción subiendo ${objectKey}:`, err?.message || err);
  }

  return null;
}

export async function listCloudDocuments(supabaseClient?: any): Promise<CloudFileEntry[] | null> {
  const status = getCloudStorageStatus();
  if (!status.configured || status.provider === "local") return null;

  const prefix = `${getInstancePrefix()}/documents/`;

  try {
    if (status.provider === "supabase" && supabaseClient) {
      const bucket = String(process.env.SUPABASE_STORAGE_BUCKET || "brokerflow-media").trim();
      const folder = `${getInstancePrefix()}/documents`;
      const { data, error } = await supabaseClient.storage.from(bucket).list(folder, {
        limit: 200,
        sortBy: { column: "created_at", order: "desc" },
      });
      if (error || !Array.isArray(data)) return null;
      return data
        .filter((f: any) => f?.name && !f.name.startsWith("."))
        .map((f: any) => {
          const objectKey = `${folder}/${f.name}`;
          const { data: pubData } = supabaseClient.storage.from(bucket).getPublicUrl(objectKey);
          const sizeBytes = Number(f?.metadata?.size || 0);
          return {
            name: f.name,
            url: pubData?.publicUrl || "",
            sizeKb: Math.round(sizeBytes / 1024),
            createdAt: f.created_at || f.updated_at || new Date().toISOString(),
            isImage: /\.(jpg|jpeg|png|webp|gif)$/i.test(f.name),
            isPdf: /\.pdf$/i.test(f.name),
            storage: "supabase" as const,
          };
        });
    }

    if (status.provider === "gcs") {
      const token = await getGcpMetadataAccessToken();
      if (!token) return null;
      const bucket = String(process.env.GCS_BUCKET || "").trim();
      const listUrl = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o?prefix=${encodeURIComponent(prefix)}&maxResults=200`;
      const resp = await fetch(listUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return null;
      const json: any = await resp.json();
      const items = Array.isArray(json.items) ? json.items : [];
      const publicBase = String(process.env.GCS_PUBLIC_URL || `https://storage.googleapis.com/${bucket}`).replace(/\/+$/, "");
      return items
        .map((item: any) => {
          const fn = path.basename(String(item.name || ""));
          return {
            name: fn,
            url: `${publicBase}/${item.name}`,
            sizeKb: Math.round(Number(item.size || 0) / 1024),
            createdAt: item.timeCreated || item.updated || new Date().toISOString(),
            isImage: /\.(jpg|jpeg|png|webp|gif)$/i.test(fn),
            isPdf: /\.pdf$/i.test(fn),
            storage: "gcs" as const,
          };
        })
        .sort((a: CloudFileEntry, b: CloudFileEntry) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    if (status.provider === "r2" || status.provider === "s3") {
      const resp = await signedS3Request("GET", "", undefined, undefined, {
        "list-type": "2",
        prefix,
        "max-keys": "200",
      });
      if (!resp.ok) return null;
      const xml = await resp.text();
      const entries: CloudFileEntry[] = [];
      const contentsRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
      let m: RegExpExecArray | null;
      const publicBase = String(process.env.CLOUD_STORAGE_PUBLIC_URL || "").replace(/\/+$/, "");
      const endpointBase = String(process.env.CLOUD_STORAGE_ENDPOINT || "").replace(/\/+$/, "");
      while ((m = contentsRegex.exec(xml)) !== null) {
        const block = m[1];
        const keyMatch = block.match(/<Key>([^<]+)<\/Key>/);
        const sizeMatch = block.match(/<Size>(\d+)<\/Size>/);
        const dateMatch = block.match(/<LastModified>([^<]+)<\/LastModified>/);
        if (!keyMatch) continue;
        const key = keyMatch[1];
        const fn = path.basename(key);
        if (!fn || fn.startsWith(".")) continue;
        const url = publicBase ? `${publicBase}/${key}` : `${endpointBase}/${status.bucket}/${key}`;
        entries.push({
          name: fn,
          url,
          sizeKb: Math.round(Number(sizeMatch?.[1] || 0) / 1024),
          createdAt: dateMatch?.[1] || new Date().toISOString(),
          isImage: /\.(jpg|jpeg|png|webp|gif)$/i.test(fn),
          isPdf: /\.pdf$/i.test(fn),
          storage: status.provider,
        });
      }
      return entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
  } catch (err: any) {
    console.warn(`[CloudStorage:${status.provider}] Error listando documentos:`, err?.message || err);
  }
  return null;
}

export async function deleteFromCloudStorage(
  category: "logos" | "properties" | "videos" | "documents",
  filename: string,
  supabaseClient?: any
): Promise<boolean> {
  const status = getCloudStorageStatus();
  if (!status.configured || status.provider === "local") return false;

  const objectKey = `${getInstancePrefix()}/${category}/${path.basename(filename)}`;

  try {
    if (status.provider === "r2" || status.provider === "s3") {
      const resp = await signedS3Request("DELETE", objectKey);
      return resp.ok || resp.status === 204 || resp.status === 404;
    }
    if (status.provider === "supabase" && supabaseClient) {
      const bucket = String(process.env.SUPABASE_STORAGE_BUCKET || "brokerflow-media").trim();
      const { error } = await supabaseClient.storage.from(bucket).remove([objectKey]);
      return !error;
    }
    if (status.provider === "gcs") {
      const token = await getGcpMetadataAccessToken();
      if (!token) return false;
      const bucket = String(process.env.GCS_BUCKET || "").trim();
      const resp = await fetch(
        `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o/${encodeURIComponent(objectKey)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      return resp.ok || resp.status === 404;
    }
  } catch (err: any) {
    console.warn(`[CloudStorage:${status.provider}] Error eliminando ${objectKey}:`, err?.message || err);
  }
  return false;
}

export function getDirectorySizeStats(dirPath: string): { files: number; totalMb: number } {
  let files = 0;
  let bytes = 0;
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        files += 1;
        try {
          bytes += fs.statSync(full).size;
        } catch {}
      }
    }
  };
  walk(dirPath);
  return { files, totalMb: Math.round((bytes / (1024 * 1024)) * 100) / 100 };
}
