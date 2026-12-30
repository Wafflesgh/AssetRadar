/**
 * store.ts — Server-side key/value storage for data that must survive Cloud Run restarts:
 * synced user data, the server AI forward-test log, alerts state, push subscriptions and daily
 * morning briefs. Uses Supabase (Postgres via its REST API, one table `assetradar_kv`) when
 * SUPABASE_URL and SUPABASE_SECRET_KEY (or the legacy SUPABASE_SERVICE_ROLE_KEY) are set, Google Firestore when
 * FIRESTORE_PROJECT is set (Cloud Run service account, no key); otherwise an in-memory map that is lost
 * on restart. The key never leaves the server and is never logged.
 */
import { gunzipSync, gzipSync } from 'node:zlib';
import { supabaseHeaders, supabaseKey } from '../src/utils/hosting.ts';

export interface KvStore {
  provider: 'supabase' | 'firestore' | 'memory';
  /** False for the in-memory fallback (data is lost when the server restarts or sleeps). */
  persistent: boolean;
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  /** Keys that start with `prefix`. */
  keys(prefix: string): Promise<string[]>;
  remove(key: string): Promise<void>;
}

export const KV_TABLE = 'assetradar_kv';

class MemoryStore implements KvStore {
  provider = 'memory' as const;
  persistent = false;
  private data = new Map<string, string>();

  async get<T>(key: string): Promise<T | null> {
    const raw = this.data.get(key);
    return raw === undefined ? null : (JSON.parse(raw) as T);
  }

  async set(key: string, value: unknown): Promise<void> {
    this.data.set(key, JSON.stringify(value));
  }

  async keys(prefix: string): Promise<string[]> {
    return [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
  }

  async remove(key: string): Promise<void> {
    this.data.delete(key);
  }
}

class SupabaseStore implements KvStore {
  provider = 'supabase' as const;
  persistent = true;
  private base: string;
  private key: string;

  constructor(url: string, serviceKey: string) {
    this.base = `${url.replace(/\/+$/, '')}/rest/v1/${KV_TABLE}`;
    this.key = serviceKey;
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { ...supabaseHeaders(this.key), 'Content-Type': 'application/json', ...extra };
  }

  private async call(url: string, init: RequestInit): Promise<Response> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (!res.ok) {
        // The body may echo the request; only the status is reported
        throw new Error(`Database HTTP ${res.status}`);
      }
      return res;
    } finally {
      clearTimeout(timer);
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const res = await this.call(`${this.base}?key=eq.${encodeURIComponent(key)}&select=value`, { headers: this.headers() });
    const rows = (await res.json()) as Array<{ value: T }>;
    return rows[0]?.value ?? null;
  }

  async set(key: string, value: unknown): Promise<void> {
    await this.call(this.base, {
      method: 'POST',
      headers: this.headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify([{ key, value, updated_at: new Date().toISOString() }]),
    });
  }

  async keys(prefix: string): Promise<string[]> {
    const pattern = `${prefix.replace(/[*%_\\]/g, '')}*`;
    const pageSize = 1000;
    const keys: string[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const res = await this.call(`${this.base}?key=like.${encodeURIComponent(pattern)}&select=key&order=key.asc`, {
        headers: this.headers({ Range: `${offset}-${offset + pageSize - 1}` }),
      });
      const rows = (await res.json()) as Array<{ key: string }>;
      keys.push(...rows.map((r) => r.key));
      if (rows.length < pageSize) return keys;
    }
  }

  async remove(key: string): Promise<void> {
    await this.call(`${this.base}?key=eq.${encodeURIComponent(key)}`, { method: 'DELETE', headers: this.headers({ Prefer: 'return=minimal' }) });
  }
}

/** Firestore keeps a value in one string field; a document holds at most 1 MiB, so long values are split. */
export const FIRESTORE_CHUNK_CHARS = 300_000; // ≤ 900 KB even if every char takes 3 UTF-8 bytes
const METADATA = 'http://metadata.google.internal/computeMetadata/v1';

/**
 * Firestore (Native mode, `(default)` database) through its REST API, signed in as the Cloud Run
 * service account from the metadata server: no package and no key file. Collection `kv` holds
 * {k: key, v: JSON, n: chunk count}; values over one chunk go to `kvc/<id>~<i>`.
 * Only works on Google Cloud (Cloud Run); locally the metadata server is missing.
 */
class FirestoreStore implements KvStore {
  provider = 'firestore' as const;
  persistent = true;
  private project: string;
  private token: { value: string; until: number } | null = null;

  constructor(project: string) {
    this.project = project;
  }

  private get docs(): string {
    return `https://firestore.googleapis.com/v1/projects/${this.project}/databases/(default)/documents`;
  }

  private async auth(): Promise<string> {
    if (this.token && this.token.until > Date.now()) return this.token.value;
    const res = await fetch(`${METADATA}/instance/service-accounts/default/token`, { headers: { 'Metadata-Flavor': 'Google' } });
    if (!res.ok) throw new Error(`Database token HTTP ${res.status}`);
    const body = (await res.json()) as { access_token: string; expires_in: number };
    this.token = { value: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 };
    return this.token.value;
  }

  private async call(url: string, init: RequestInit = {}, allow404 = false): Promise<Response | null> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      const headers = { Authorization: `Bearer ${await this.auth()}`, 'Content-Type': 'application/json' };
      const res = await fetch(url, { ...init, headers, signal: ctrl.signal });
      if (allow404 && res.status === 404) return null;
      if (!res.ok) throw new Error(`Database HTTP ${res.status}`);
      return res;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Document id: the key with every reserved character (/, %, …) escaped, so prefixes still match. */
  private url(collection: string, id: string): string {
    return `${this.docs}/${collection}/${encodeURIComponent(encodeURIComponent(id))}`;
  }

  private async readDoc(key: string): Promise<{ v: string; n: number } | null> {
    const res = await this.call(this.url('kv', key), {}, true);
    if (!res) return null;
    const f = ((await res.json()) as { fields?: Record<string, { stringValue?: string; integerValue?: string }> }).fields ?? {};
    return { v: f.v?.stringValue ?? '', n: Number(f.n?.integerValue ?? 0) };
  }

  async get<T>(key: string): Promise<T | null> {
    const doc = await this.readDoc(key);
    if (!doc) return null;
    let json = doc.v;
    for (let i = 0; i < doc.n; i++) {
      const res = await this.call(this.url('kvc', `${key}~${i}`), {}, true);
      if (!res) return null; // a half-written value counts as missing
      json += ((await res.json()) as { fields?: { v?: { stringValue?: string } } }).fields?.v?.stringValue ?? '';
    }
    return json ? (JSON.parse(json) as T) : null;
  }

  async set(key: string, value: unknown): Promise<void> {
    const json = JSON.stringify(value) ?? 'null';
    const parts: string[] = [];
    for (let i = FIRESTORE_CHUNK_CHARS; i < json.length; i += FIRESTORE_CHUNK_CHARS) parts.push(json.slice(i, i + FIRESTORE_CHUNK_CHARS));
    // Chunks first, then the main document: a reader never sees a count that points at missing chunks
    for (let i = 0; i < parts.length; i++) {
      await this.call(this.url('kvc', `${key}~${i}`), { method: 'PATCH', body: JSON.stringify({ fields: { v: { stringValue: parts[i] } } }) });
    }
    const fields = { k: { stringValue: key }, v: { stringValue: json.slice(0, FIRESTORE_CHUNK_CHARS) }, n: { integerValue: String(parts.length) } };
    await this.call(this.url('kv', key), { method: 'PATCH', body: JSON.stringify({ fields }) });
  }

  async keys(prefix: string): Promise<string[]> {
    const range = (op: string, s: string) => ({ fieldFilter: { field: { fieldPath: 'k' }, op, value: { stringValue: s } } });
    const structuredQuery = {
      from: [{ collectionId: 'kv' }],
      select: { fields: [{ fieldPath: 'k' }] },
      where: { compositeFilter: { op: 'AND', filters: [range('GREATER_THAN_OR_EQUAL', prefix), range('LESS_THAN', `${prefix}\uffff`)] } },
      orderBy: [{ field: { fieldPath: 'k' } }],
    };
    const res = await this.call(`${this.docs}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery }) });
    const rows = (await res!.json()) as Array<{ document?: { fields?: { k?: { stringValue?: string } } } }>;
    return rows.map((r) => r.document?.fields?.k?.stringValue).filter((k): k is string => typeof k === 'string');
  }

  async remove(key: string): Promise<void> {
    const doc = await this.readDoc(key);
    if (!doc) return;
    await this.call(this.url('kv', key), { method: 'DELETE' });
    for (let i = 0; i < doc.n; i++) await this.call(this.url('kvc', `${key}~${i}`), { method: 'DELETE' }, true);
  }
}

/** Supabase when configured, then Firestore when FIRESTORE_PROJECT is set (Cloud Run), otherwise memory. */
export function createStore(env: NodeJS.ProcessEnv = process.env): KvStore {
  const url = env.SUPABASE_URL?.trim();
  const key = supabaseKey(env);
  if (url && key && /^https:\/\//.test(url)) return new SupabaseStore(url, key);
  const project = env.FIRESTORE_PROJECT?.trim();
  if (project && /^[a-z][a-z0-9-]{4,29}$/.test(project)) return new FirestoreStore(project);
  return new MemoryStore();
}

/**
 * Large values (scan data, computed rankings) are stored gzip-compressed as {gz: base64}, which
 * cuts the database egress several times; values saved plain are still read.
 */
export async function getPacked<T>(store: KvStore, key: string): Promise<T | null> {
  return unpack<T>(await store.get<unknown>(key));
}

export async function setPacked(store: KvStore, key: string, value: unknown): Promise<void> {
  await store.set(key, pack(value));
}

export function pack(value: unknown): { gz: string } {
  return { gz: gzipSync(Buffer.from(JSON.stringify(value), 'utf8')).toString('base64') };
}

export function unpack<T>(raw: unknown): T | null {
  if (raw && typeof raw === 'object' && typeof (raw as { gz?: unknown }).gz === 'string') {
    return JSON.parse(gunzipSync(Buffer.from((raw as { gz: string }).gz, 'base64')).toString('utf8')) as T;
  }
  return (raw ?? null) as T | null;
}

/** Runs async jobs one at a time per key (read-modify-write of one stored document). */
export class KeyedMutex {
  private chains = new Map<string, Promise<unknown>>();

  run<T>(key: string, job: () => Promise<T>): Promise<T> {
    const prev = this.chains.get(key) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(job);
    this.chains.set(key, next);
    next.finally(() => {
      if (this.chains.get(key) === next) this.chains.delete(key);
    }).catch(() => undefined);
    return next;
  }
}
