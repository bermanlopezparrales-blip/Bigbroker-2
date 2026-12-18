import fs from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { WallPost } from "../types";

const TABLE_NAME = "bigbroker_network_wall_posts";

let cachedClient: SupabaseClient | null | undefined = undefined;
let supabaseBrokenUntil = 0;

function getSharedLocalFilePath(): string {
  if (process.env.NETWORK_LOCAL_SHARED_FILE) {
    return path.resolve(process.env.NETWORK_LOCAL_SHARED_FILE);
  }
  const cwd = process.cwd();
  const parent = path.dirname(cwd);
  // Si corremos dentro de .../instances/<inst>, el padre común es .../instances/_shared_network/
  const dir = path.join(parent, "_shared_network");
  return path.join(dir, "network_wall_posts.json");
}

function getNetworkSupabaseClient(): SupabaseClient | null {
  if (Date.now() < supabaseBrokenUntil) return null;
  if (cachedClient !== undefined) return cachedClient;

  const url = String(
    process.env.NETWORK_SUPABASE_URL || process.env.SUPABASE_URL || ""
  ).trim();
  const key = String(
    process.env.NETWORK_SUPABASE_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      ""
  ).trim();

  if (!url || !key || !url.startsWith("http")) {
    cachedClient = null;
    return null;
  }

  try {
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return cachedClient;
  } catch (e) {
    console.warn("[NetworkHub] No se pudo inicializar cliente Supabase:", e);
    cachedClient = null;
    return null;
  }
}

function readLocalSharedPosts(): WallPost[] {
  const filePath = getSharedLocalFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn("[NetworkHub] Error leyendo bus compartido local:", e);
  }
  return [];
}

function writeLocalSharedPosts(posts: WallPost[]) {
  const filePath = getSharedLocalFilePath();
  const dir = path.dirname(filePath);
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(posts.slice(0, 500), null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch (e) {
    console.warn("[NetworkHub] Error escribiendo bus compartido local:", e);
  }
}

export function isNetworkEnabledForInstance(): boolean {
  const raw = String(process.env.NETWORK_ENABLED ?? "true").toLowerCase().trim();
  return raw !== "false" && raw !== "0" && raw !== "off";
}

export function getNetworkHubMode(): "supabase" | "local_shared" {
  return getNetworkSupabaseClient() ? "supabase" : "local_shared";
}

export async function listNetworkPosts(): Promise<WallPost[]> {
  const sb = getNetworkSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from(TABLE_NAME)
        .select("payload")
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) {
        console.warn("[NetworkHub] Supabase fallback a bus local:", error.message);
        supabaseBrokenUntil = Date.now() + 60000;
      } else if (Array.isArray(data)) {
        return data
          .map((row: any) => row?.payload as WallPost)
          .filter((p): p is WallPost => Boolean(p && p.id));
      }
    } catch (e: any) {
      console.warn("[NetworkHub] Excepción Supabase, fallback a bus local:", e?.message);
      supabaseBrokenUntil = Date.now() + 60000;
    }
  }
  return readLocalSharedPosts();
}

export async function getNetworkPostById(postId: string): Promise<WallPost | null> {
  const sb = getNetworkSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from(TABLE_NAME)
        .select("payload")
        .eq("id", postId)
        .maybeSingle();
      if (!error && data?.payload) return data.payload as WallPost;
      if (error) supabaseBrokenUntil = Date.now() + 60000;
    } catch {
      supabaseBrokenUntil = Date.now() + 60000;
    }
  }
  const list = readLocalSharedPosts();
  return list.find((p) => p.id === postId) || null;
}

export async function upsertNetworkPost(post: WallPost): Promise<WallPost> {
  const sb = getNetworkSupabaseClient();
  if (sb) {
    try {
      const row = {
        id: post.id,
        channel: post.channel,
        post_type: post.postType,
        status: post.status,
        pinned: Boolean(post.pinned),
        country_code: post.countryCode || "CR",
        country_name: post.countryName || "Costa Rica",
        origin_instance_key: post.originInstanceKey || "unknown",
        origin_agency_name: post.originAgencyName || "Agencia",
        origin_domain: post.originDomain || "",
        origin_port: post.originPort || null,
        author_id: post.authorId,
        author_email: post.authorEmail,
        author_name: post.authorName,
        payload: post,
        created_at: post.createdAt || new Date().toISOString(),
        updated_at: post.updatedAt || new Date().toISOString(),
      };
      const { error } = await sb.from(TABLE_NAME).upsert(row, { onConflict: "id" });
      if (!error) return post;
      console.warn("[NetworkHub] Error upsert Supabase, fallback a bus local:", error.message);
      supabaseBrokenUntil = Date.now() + 60000;
    } catch (e: any) {
      console.warn("[NetworkHub] Excepción upsert Supabase:", e?.message);
      supabaseBrokenUntil = Date.now() + 60000;
    }
  }

  const list = readLocalSharedPosts();
  const idx = list.findIndex((p) => p.id === post.id);
  if (idx >= 0) list[idx] = post;
  else list.unshift(post);
  writeLocalSharedPosts(list);
  return post;
}

export async function deleteNetworkPost(postId: string): Promise<boolean> {
  const sb = getNetworkSupabaseClient();
  if (sb) {
    try {
      const { error } = await sb.from(TABLE_NAME).delete().eq("id", postId);
      if (!error) return true;
      supabaseBrokenUntil = Date.now() + 60000;
    } catch {
      supabaseBrokenUntil = Date.now() + 60000;
    }
  }
  const list = readLocalSharedPosts();
  const next = list.filter((p) => p.id !== postId);
  if (next.length !== list.length) {
    writeLocalSharedPosts(next);
    return true;
  }
  return false;
}
