import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const TABLE_NAME = 'huta_collections';
const DEFAULT_BUCKET = 'huta-media';

let cachedClient: SupabaseClient | null = null;
let cachedConfigSig = '';
let hydratingFromSupabase = false;

const pendingPayloads = new Map<string, unknown>();
const activeFlushes = new Map<string, Promise<void>>();
let supabaseErrorLogged = false;

function getSupabaseEnv(): { url: string; key: string; bucket: string } {
  const rawUrl = (process.env.SUPABASE_URL || '').trim();
  const rawKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const rawBucket = (process.env.SUPABASE_STORAGE_BUCKET || DEFAULT_BUCKET).trim() || DEFAULT_BUCKET;

  const isValidUrl =
    (rawUrl.startsWith('https://') || rawUrl.startsWith('http://')) &&
    !rawUrl.includes('MY_SUPABASE_URL') &&
    rawUrl !== 'Secret value';

  const isValidKey =
    rawKey.length > 20 &&
    !rawKey.includes('MY_SUPABASE') &&
    rawKey !== 'Secret value';

  return {
    url: isValidUrl ? rawUrl : '',
    key: isValidKey ? rawKey : '',
    bucket: rawBucket.replace(/[^a-zA-Z0-9._-]/g, '') || DEFAULT_BUCKET,
  };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseEnv();
  return Boolean(url && key);
}

export function getSupabaseBucket(): string {
  return getSupabaseEnv().bucket;
}

export function setSupabaseHydrating(active: boolean): void {
  hydratingFromSupabase = active;
}

function getSupabaseClient(): SupabaseClient | null {
  const { url, key } = getSupabaseEnv();
  if (!url || !key) return null;
  const sig = `${url}|${key.slice(0, 8)}`;
  if (!cachedClient || cachedConfigSig !== sig) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedConfigSig = sig;
  }
  return cachedClient;
}

function logSupabaseNotice(context: string, err: unknown): void {
  if (supabaseErrorLogged) return;
  supabaseErrorLogged = true;
  const msg = err instanceof Error ? err.message : String(err);
  console.warn(`[Supabase] ${context} fallback to local storage:`, msg);
}

async function flushCollectionKey(key: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    pendingPayloads.delete(key);
    return;
  }

  while (pendingPayloads.has(key)) {
    const payload = pendingPayloads.get(key);
    pendingPayloads.delete(key);
    try {
      const { error } = await client.from(TABLE_NAME).upsert(
        {
          collection_key: key,
          payload,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'collection_key' }
      );
      if (error) {
        logSupabaseNotice(`save(${key})`, error.message);
      }
    } catch (err) {
      logSupabaseNotice(`save(${key})`, err);
    }
  }
}

export function persistCollectionToSupabase(key: string, payload: unknown): void {
  if (hydratingFromSupabase || !isSupabaseConfigured()) return;
  pendingPayloads.set(key, payload);
  if (activeFlushes.has(key)) return;

  const task = flushCollectionKey(key).finally(() => {
    activeFlushes.delete(key);
    if (pendingPayloads.has(key)) {
      persistCollectionToSupabase(key, pendingPayloads.get(key));
    }
  });
  activeFlushes.set(key, task);
}

export async function loadAllCollectionsFromSupabase(
  timeoutMs = 5000
): Promise<Map<string, unknown> | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const queryPromise = client.from(TABLE_NAME).select('collection_key, payload');
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Supabase startup fetch timeout')), timeoutMs);
    });
    const { data, error } = await Promise.race([queryPromise, timeoutPromise]);
    if (error) {
      logSupabaseNotice('startup load', error.message);
      return null;
    }

    const map = new Map<string, unknown>();
    if (Array.isArray(data)) {
      for (const row of data) {
        if (row && typeof row.collection_key === 'string') {
          map.set(row.collection_key, row.payload);
        }
      }
    }
    return map;
  } catch (err) {
    logSupabaseNotice('startup load', err);
    return null;
  }
}

export async function uploadMediaToSupabase(
  buffer: Buffer,
  folder: 'images' | 'videos',
  fileName: string,
  contentType: string
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!safeName) return null;
  const objectPath = `${folder}/${safeName}`;
  const bucket = getSupabaseBucket();

  try {
    const { error } = await client.storage.from(bucket).upload(objectPath, buffer, {
      contentType,
      cacheControl: '31536000',
      upsert: true,
    });
    if (error) {
      logSupabaseNotice(`storage upload (${bucket}/${objectPath})`, error.message);
      return null;
    }
    const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
    return data?.publicUrl || null;
  } catch (err) {
    logSupabaseNotice(`storage upload (${bucket}/${objectPath})`, err);
    return null;
  }
}
