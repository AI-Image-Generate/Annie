import { getSession, signedInEmail } from "./auth";
import { loadStored, saveStored } from "./core";
import { CUSTOM_KEY, HIDDEN_KEY, parseHidden } from "./data/custom-verses";
import { hiddenByDefault } from "./data/verses";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase-config";
import { mergeBoth, mergeReviews, sameData } from "./sync-merge";
import type { Parts } from "./sync-merge";

/** Browser storage keys for everything Scripture Memory remembers. */
export const EDITS_KEY = "annie.scripture-memory.v1";
export const REVIEWS_KEY = "annie.scripture-memory.reviews.v1";
export const JAR_KEY = "annie.jar";
const META_KEY = "annie.scripture-memory.sync.v1";
const MAX_BYTES = 500_000;
const PUSH_DELAY = 1500;

const isRecord = (raw: unknown): raw is Record<string, unknown> => typeof raw === "object" && raw !== null && !Array.isArray(raw);

/** Everything that is synced: Scripture Memory data (wording edits, reviews, added and hidden verses) and the Thank-you Jar notes. */
interface Snapshot {
  readonly edits: Record<string, unknown>;
  readonly reviews: Record<string, unknown>;
  readonly custom: unknown[];
  readonly hidden: unknown[];
  readonly jar: unknown[];
}

/** What the account holds; `jar` is absent in copies saved before the jar was synced. */
interface Remote extends Omit<Snapshot, "jar"> {
  readonly jar?: unknown[];
}

interface Meta {
  readonly email: string;
  /** When this browser's copy last changed. */
  readonly savedAt: number;
  /** The account's save time when this browser last agreed with it; changes after this are unsynced. */
  readonly base?: number;
}

function parseMeta(raw: unknown): Meta | null {
  if (!isRecord(raw)) return null;
  const { email, savedAt, base } = raw;
  if (typeof email !== "string" || typeof savedAt !== "number" || !Number.isFinite(savedAt)) return null;
  return typeof base === "number" && Number.isFinite(base) ? { email, savedAt, base } : { email, savedAt };
}

function parseSnapshot(raw: unknown): Remote | null {
  if (!isRecord(raw)) return null;
  const { edits, reviews, custom, hidden } = raw;
  if (!isRecord(edits) || !isRecord(reviews) || !Array.isArray(custom) || !Array.isArray(hidden)) return null;
  const jar = raw["jar"];
  const base = { edits, reviews, custom: custom as unknown[], hidden: hidden as unknown[] };
  return Array.isArray(jar) ? { ...base, jar: jar as unknown[] } : base;
}

function readLocal(): Snapshot {
  const read = <T>(key: string, check: (raw: unknown) => T | null, fallback: T): T => loadStored(key, check, fallback);
  return {
    edits: read(EDITS_KEY, (raw) => (isRecord(raw) ? raw : null), {}),
    reviews: read(REVIEWS_KEY, (raw) => (isRecord(raw) ? raw : null), {}),
    custom: read(CUSTOM_KEY, (raw) => (Array.isArray(raw) ? (raw as unknown[]) : null), []),
    hidden: read(HIDDEN_KEY, (raw) => (Array.isArray(raw) ? (raw as unknown[]) : null), []),
    jar: read(JAR_KEY, (raw) => (Array.isArray(raw) ? (raw as unknown[]) : null), []),
  };
}

function writeLocal(snapshot: Remote): void {
  saveStored(EDITS_KEY, snapshot.edits);
  saveStored(REVIEWS_KEY, snapshot.reviews);
  saveStored(CUSTOM_KEY, snapshot.custom);
  saveStored(HIDDEN_KEY, snapshot.hidden);
  if (snapshot.jar !== undefined) saveStored(JAR_KEY, snapshot.jar);
}

const isEmpty = (s: Snapshot): boolean =>
  Object.keys(s.edits).length === 0 && Object.keys(s.reviews).length === 0 && s.custom.length === 0 && s.hidden.length === 0 && s.jar.length === 0;

const loadMeta = (): Meta | null => loadStored(META_KEY, parseMeta, null);

const listeners = new Set<() => void>();
let timer: number | undefined;
let running: Promise<boolean> | undefined;

/** Call after any change to the four stored items; the change is sent to the account shortly after. */
export function noteChange(): void {
  const email = signedInEmail();
  if (email === null) return;
  const meta = loadMeta();
  const base = meta?.email === email ? meta.base : undefined;
  saveStored(META_KEY, base === undefined ? { email, savedAt: Date.now() } : { email, savedAt: Date.now(), base });
  window.clearTimeout(timer);
  timer = window.setTimeout(() => { void syncMemory(); }, PUSH_DELAY);
}

// For new illustrated verses the default is hidden. Only explicit user choices
// are saved, so opening the deck before account sync cannot reset an unhidden verse.
export function verseIsHidden(hidden: ReadonlySet<string>, id: string): boolean {
  return hiddenByDefault(id) ? !hidden.has(`show:${id}`) : hidden.has(id);
}

export function setVerseHidden(id: string, hide: boolean): ReadonlySet<string> {
  const saved = loadStored(HIDDEN_KEY, parseHidden, new Set<string>());
  if (verseIsHidden(saved, id) === hide) return saved;
  const next = new Set(saved);
  const initiallyHidden = hiddenByDefault(id);
  const key = initiallyHidden ? `show:${id}` : id;
  if (hide === initiallyHidden) next.delete(key);
  else next.add(key);
  saveStored(HIDDEN_KEY, [...next]);
  noteChange();
  return next;
}

/** Put a verse back in the practice deck when it becomes a favourite. */
export function unhideVerse(id: string): void {
  setVerseHidden(id, false);
}

/** Be told when newer data from the account has replaced this browser's copy. */
export function onMemoryReplaced(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/**
 * Bring this browser and the account up to date. Each verse's review keeps whichever copy was
 * reviewed last, and when both sides changed the rest is combined instead of one overwriting the other.
 * Resolves true when this browser's copy changed because of the account.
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
    writeLocal({ edits: {}, reviews: {}, custom: [], hidden: [], jar: [] });
    meta = null;
  }
  const local = readLocal();
  const localTime = meta?.savedAt ?? (isEmpty(local) ? 0 : 1);
  const base = meta?.base ?? 0;

  if (remote === null) {
    if (!isEmpty(local)) await pushNow(endpoint, headers, email, local, meta?.savedAt ?? Date.now());
    return false;
  }

  // What changed since this browser last agreed with the account?
  const localChanged = localTime > base && !isEmpty(local);
  const remoteNewer = remoteTime > base || isEmpty(local);
  if (!localChanged && !remoteNewer) return false;

  const localParts: Parts = { edits: local.edits, reviews: local.reviews, custom: local.custom, hidden: local.hidden };
  const remoteParts: Parts = { edits: remote.edits, reviews: remote.reviews, custom: remote.custom, hidden: remote.hidden };
  let parts: Parts;
  let jar: unknown[];
  if (!localChanged) {
    // Only the account changed: take its copy, but never lose a review made later here.
    parts = { ...remoteParts, reviews: mergeReviews(remote.reviews, local.reviews) };
    jar = remote.jar ?? local.jar;
  } else if (!remoteNewer) {
    // Only this browser changed: keep it, and keep any later review the account has.
    parts = { ...localParts, reviews: mergeReviews(local.reviews, remote.reviews) };
    jar = local.jar;
  } else {
    // Both changed (for example two devices): combine them per verse instead of letting one overwrite the other.
    const localIsNewer = localTime >= remoteTime;
    parts = localIsNewer ? mergeBoth(localParts, remoteParts) : mergeBoth(remoteParts, localParts);
    jar = localIsNewer ? local.jar : (remote.jar ?? local.jar);
  }
  const merged: Snapshot = { ...parts, jar };

  const changedHere = !sameData(merged, local);
  const changedThere = !sameData(merged, { ...remote, jar: remote.jar ?? [] });
  if (changedHere) {
    writeLocal(merged);
    listeners.forEach((listener) => listener());
  }
  if (changedThere) {
    const savedAt = Math.max(Date.now(), remoteTime + 1);
    await pushNow(endpoint, headers, email, merged, savedAt);
  } else {
    saveStored(META_KEY, { email, savedAt: remoteTime, base: remoteTime });
  }
  return changedHere;
}

async function pushNow(endpoint: string, headers: Record<string, string>, email: string, local: Snapshot, savedAt: number): Promise<void> {
  if (JSON.stringify(local).length > MAX_BYTES) return;
  const sent = await fetch(`${endpoint}?on_conflict=user_id`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ data: local, saved_at: savedAt }),
  });
  if (sent.ok) saveStored(META_KEY, { email, savedAt, base: savedAt });
}
