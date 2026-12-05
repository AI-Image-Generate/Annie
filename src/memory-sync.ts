import { getSession, signedInEmail } from "./auth";
import { loadStored, saveStored } from "./core";
import { CUSTOM_KEY, HIDDEN_KEY } from "./data/custom-verses";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase-config";

/** Browser storage keys for everything Scripture Memory remembers. */
export const EDITS_KEY = "annie.scripture-memory.v1";
export const REVIEWS_KEY = "annie.scripture-memory.reviews.v1";
const META_KEY = "annie.scripture-memory.sync.v1";
const MAX_BYTES = 500_000;
const PUSH_DELAY = 1500;

const isRecord = (raw: unknown): raw is Record<string, unknown> => typeof raw === "object" && raw !== null && !Array.isArray(raw);

/** Everything that is synced: wording edits, review schedules, added verses and hidden verses. */
interface Snapshot {
  readonly edits: Record<string, unknown>;
  readonly reviews: Record<string, unknown>;
  readonly custom: unknown[];
  readonly hidden: unknown[];
}

interface Meta {
  readonly email: string;
  readonly savedAt: number;
}

function parseMeta(raw: unknown): Meta | null {
  if (!isRecord(raw)) return null;
  const { email, savedAt } = raw;
  return typeof email === "string" && typeof savedAt === "number" && Number.isFinite(savedAt) ? { email, savedAt } : null;
}

function parseSnapshot(raw: unknown): Snapshot | null {
  if (!isRecord(raw)) return null;
  const { edits, reviews, custom, hidden } = raw;
  if (!isRecord(edits) || !isRecord(reviews) || !Array.isArray(custom) || !Array.isArray(hidden)) return null;
  return { edits, reviews, custom: custom as unknown[], hidden: hidden as unknown[] };
}

function readLocal(): Snapshot {
  const read = <T>(key: string, check: (raw: unknown) => T | null, fallback: T): T => loadStored(key, check, fallback);
  return {
    edits: read(EDITS_KEY, (raw) => (isRecord(raw) ? raw : null), {}),
    reviews: read(REVIEWS_KEY, (raw) => (isRecord(raw) ? raw : null), {}),
    custom: read(CUSTOM_KEY, (raw) => (Array.isArray(raw) ? (raw as unknown[]) : null), []),
    hidden: read(HIDDEN_KEY, (raw) => (Array.isArray(raw) ? (raw as unknown[]) : null), []),
  };
}

function writeLocal(snapshot: Snapshot): void {
  saveStored(EDITS_KEY, snapshot.edits);
  saveStored(REVIEWS_KEY, snapshot.reviews);
  saveStored(CUSTOM_KEY, snapshot.custom);
  saveStored(HIDDEN_KEY, snapshot.hidden);
}

const isEmpty = (s: Snapshot): boolean =>
  Object.keys(s.edits).length === 0 && Object.keys(s.reviews).length === 0 && s.custom.length === 0 && s.hidden.length === 0;

const loadMeta = (): Meta | null => loadStored(META_KEY, parseMeta, null);

const listeners = new Set<() => void>();
let timer: number | undefined;
let running: Promise<boolean> | undefined;

/** Call after any change to the four stored items; the change is sent to the account shortly after. */
export function noteChange(): void {
  const email = signedInEmail();
  if (email === null) return;
  saveStored(META_KEY, { email, savedAt: Date.now() });
  window.clearTimeout(timer);
  timer = window.setTimeout(() => { void syncMemory(); }, PUSH_DELAY);
}

/** Put a verse back in the practice deck (used when it becomes a favourite). */
export function unhideVerse(id: string): void {
  const hidden = loadStored(HIDDEN_KEY, (raw) => (Array.isArray(raw) ? (raw as unknown[]) : null), []);
  if (!hidden.includes(id)) return;
  saveStored(HIDDEN_KEY, hidden.filter((entry) => entry !== id));
  noteChange();
}

/** Be told when newer data from the account has replaced this browser's copy. */
export function onMemoryReplaced(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/**
 * Bring this browser and the account up to date: the newer copy wins.
 * Resolves true when the account's copy replaced this browser's.
 */
export function syncMemory(): Promise<boolean> {
  running ??= run().catch(() => false).finally(() => { running = undefined; });
  return running;
}

async function run(): Promise<boolean> {
  const email = signedInEmail();
  if (email === null) return false;
  const session = await getSession();
  if (session?.email !== email || signedInEmail() !== email) return false;
  const endpoint = `${SUPABASE_URL}/rest/v1/scripture_memory_sync`;
  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${session.accessToken}` };

  const response = await fetch(`${endpoint}?select=data,saved_at`, { headers });
  if (!response.ok) return false;
  const rows: unknown = await response.json();
  const row = Array.isArray(rows) && isRecord(rows[0]) ? rows[0] : undefined;
  const remote = row === undefined ? null : parseSnapshot(row["data"]);
  const remoteTime = row !== undefined && typeof row["saved_at"] === "number" ? row["saved_at"] : 0;

  let meta = loadMeta();
  if (meta !== null && meta.email !== email) {
    // This browser's copy belongs to someone else who used it before.
    writeLocal({ edits: {}, reviews: {}, custom: [], hidden: [] });
    meta = null;
  }
  const local = readLocal();
  const localTime = meta?.savedAt ?? (isEmpty(local) ? 0 : 1);

  if (remote !== null && remoteTime > localTime) {
    writeLocal(remote);
    saveStored(META_KEY, { email, savedAt: remoteTime });
    listeners.forEach((listener) => listener());
    return true;
  }
  if (localTime > remoteTime && !(isEmpty(local) && remote === null)) {
    if (JSON.stringify(local).length > MAX_BYTES) return false;
    const savedAt = meta?.savedAt ?? Date.now();
    const sent = await fetch(`${endpoint}?on_conflict=user_id`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ data: local, saved_at: savedAt }),
    });
    if (sent.ok) saveStored(META_KEY, { email, savedAt });
  }
  return false;
}
