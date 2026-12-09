export type CloudDbProvider = "none" | "supabase" | "firestore";

export interface CloudDbStatus {
  provider: CloudDbProvider;
  configured: boolean;
  instanceKey: string;
}

function getInstanceKey(): string {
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

export function getCloudDbStatus(hasSupabaseClient: boolean): CloudDbStatus {
  const explicit = String(process.env.CLOUD_DB_PROVIDER || "").toLowerCase().trim();
  const hasFirestore = Boolean(process.env.FIRESTORE_PROJECT_ID);
  const instanceKey = getInstanceKey();

  if (explicit === "none") {
    return { provider: "none", configured: false, instanceKey };
  }
  if (explicit === "supabase" || (!explicit && hasSupabaseClient && process.env.CLOUD_DB_SYNC_ENABLED === "true")) {
    return { provider: "supabase", configured: hasSupabaseClient, instanceKey };
  }
  if (explicit === "firestore" || (!explicit && hasFirestore)) {
    return { provider: "firestore", configured: hasFirestore, instanceKey };
  }
  return { provider: "none", configured: false, instanceKey };
}

async function getGcpAccessToken(): Promise<string | null> {
  if (process.env.GCP_ACCESS_TOKEN) {
    return process.env.GCP_ACCESS_TOKEN.trim();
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

const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Sincroniza un snapshot JSON por instancia y colección hacia Cloud DB con debounce (3s)
 * para proteger cuotas gratuitas (ej. 20,000 escrituras/día en Firestore).
 */
export function scheduleCloudStateSync(params: {
  collectionKey: string;
  payload: any;
  supabaseClient?: any;
  debounceMs?: number;
}): void {
  const status = getCloudDbStatus(Boolean(params.supabaseClient));
  if (!status.configured || status.provider === "none") return;

  const timerKey = `${status.instanceKey}:${params.collectionKey}`;
  const prev = debounceTimers.get(timerKey);
  if (prev) clearTimeout(prev);

  const timer = setTimeout(() => {
    debounceTimers.delete(timerKey);
    pushCloudStateNow({
      collectionKey: params.collectionKey,
      payload: params.payload,
      supabaseClient: params.supabaseClient,
    }).catch((err) => {
      console.warn(`[CloudDB] Error sincronizando ${timerKey}:`, err?.message || err);
    });
  }, params.debounceMs ?? 3000);

  debounceTimers.set(timerKey, timer);
}

export async function pushCloudStateNow(params: {
  collectionKey: string;
  payload: any;
  supabaseClient?: any;
}): Promise<boolean> {
  const status = getCloudDbStatus(Boolean(params.supabaseClient));
  if (!status.configured || status.provider === "none") return false;

  const docId = `${status.instanceKey}__${params.collectionKey}`;
  const updatedAt = new Date().toISOString();

  if (status.provider === "supabase" && params.supabaseClient) {
    const table = String(process.env.SUPABASE_STATE_TABLE || "brokerflow_state").trim();
    const { error } = await params.supabaseClient.from(table).upsert(
      {
        id: docId,
        instance_id: status.instanceKey,
        collection_key: params.collectionKey,
        payload: params.payload,
        updated_at: updatedAt,
      },
      { onConflict: "id" }
    );
    if (error) {
      console.warn(`[CloudDB:supabase] Error upsert ${docId}:`, error.message);
      return false;
    }
    return true;
  }

  if (status.provider === "firestore") {
    const projectId = String(process.env.FIRESTORE_PROJECT_ID || "").trim();
    const databaseId = String(process.env.FIRESTORE_DATABASE_ID || "(default)").trim();
    const collection = String(process.env.FIRESTORE_STATE_COLLECTION || "brokerflow_state").trim();
    const token = await getGcpAccessToken();
    const apiKey = String(process.env.FIREBASE_API_KEY || "").trim();

    const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
    const url = token ? baseUrl : apiKey ? `${baseUrl}?key=${encodeURIComponent(apiKey)}` : baseUrl;

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const serialized = JSON.stringify(params.payload);
    // Protección estricta del límite de 1 MB por documento en Firestore (900 KB máximo seguro)
    if (Buffer.byteLength(serialized, "utf8") > 900 * 1024) {
      console.warn(`[CloudDB:firestore] Payload ${docId} excede 900KB; se omite snapshot monolítico para proteger cuota.`);
      return false;
    }

    const resp = await fetch(url, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        fields: {
          instanceId: { stringValue: status.instanceKey },
          collectionKey: { stringValue: params.collectionKey },
          payloadJson: { stringValue: serialized },
          updatedAt: { stringValue: updatedAt },
        },
      }),
    });

    if (!resp.ok) {
      const txt = await resp.text().catch(() => "");
      console.warn(`[CloudDB:firestore] Error PATCH ${docId} (${resp.status}): ${txt.slice(0, 180)}`);
      return false;
    }
    return true;
  }

  return false;
}

export async function pullCloudStateNow<T = any>(params: {
  collectionKey: string;
  supabaseClient?: any;
}): Promise<T | null> {
  const status = getCloudDbStatus(Boolean(params.supabaseClient));
  if (!status.configured || status.provider === "none") return null;

  const docId = `${status.instanceKey}__${params.collectionKey}`;

  try {
    if (status.provider === "supabase" && params.supabaseClient) {
      const table = String(process.env.SUPABASE_STATE_TABLE || "brokerflow_state").trim();
      const { data, error } = await params.supabaseClient
        .from(table)
        .select("payload")
        .eq("id", docId)
        .maybeSingle();
      if (error || !data) return null;
      return data.payload as T;
    }

    if (status.provider === "firestore") {
      const projectId = String(process.env.FIRESTORE_PROJECT_ID || "").trim();
      const databaseId = String(process.env.FIRESTORE_DATABASE_ID || "(default)").trim();
      const collection = String(process.env.FIRESTORE_STATE_COLLECTION || "brokerflow_state").trim();
      const token = await getGcpAccessToken();
      const apiKey = String(process.env.FIREBASE_API_KEY || "").trim();

      const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
      const url = token ? baseUrl : apiKey ? `${baseUrl}?key=${encodeURIComponent(apiKey)}` : baseUrl;

      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const resp = await fetch(url, { headers });
      if (!resp.ok) return null;
      const doc: any = await resp.json();
      const rawJson = doc?.fields?.payloadJson?.stringValue;
      if (!rawJson) return null;
      return JSON.parse(rawJson) as T;
    }
  } catch (err: any) {
    console.warn(`[CloudDB] Error leyendo ${docId}:`, err?.message || err);
  }

  return null;
}
