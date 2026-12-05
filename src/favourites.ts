import { getSession, signedInEmail } from "./auth";
import { loadStored, parseStringArray, saveStored } from "./core";
import { knownVerseIds } from "./data/all-verses";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase-config";

const legacyKey = "annie.favourites";

interface SavedFavourites {
  readonly remote: readonly string[];
  readonly pending: Readonly<Record<string, boolean>>;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSaved(value: unknown): SavedFavourites | null {
  const verseIds = knownVerseIds();
  if (!record(value) || !record(value["pending"])) return null;
  const remote = parseStringArray(value["remote"]);
  if (remote === null) return null;
  const pending: Record<string, boolean> = {};
  for (const [id, present] of Object.entries(value["pending"])) {
    if (verseIds.has(id) && typeof present === "boolean") pending[id] = present;
  }
  return { remote: remote.filter((id) => verseIds.has(id)), pending };
}

const blank: SavedFavourites = { remote: [], pending: {} };
const byAccount = new Map<string, FavouriteStore>();

class FavouriteStore {
  private readonly key: string;
  private saved: SavedFavourites;
  private active: Promise<void> | undefined;
  private readonly listeners = new Set<() => void>();
  offline = false;

  constructor(private readonly email: string) {
    this.key = `annie.favourites.account.${email.toLowerCase()}`;
    this.saved = loadStored(this.key, parseSaved, blank);
    const legacy = loadStored(legacyKey, parseStringArray, []);
    const verseIds = knownVerseIds();
    if (legacy.length > 0) {
      const pending = { ...this.saved.pending };
      for (const id of legacy) {
        if (verseIds.has(id) && pending[id] === undefined) pending[id] = true;
      }
      this.update({ ...this.saved, pending });
      saveStored(legacyKey, []);
    }
  }

  has(id: string): boolean {
    return this.saved.pending[id] ?? this.saved.remote.includes(id);
  }

  toggle(id: string): void {
    this.update({ ...this.saved, pending: { ...this.saved.pending, [id]: !this.has(id) } });
    this.refresh();
  }

  listen(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  refresh = (): void => {
    if (this.active) return;
    this.active = this.sync().catch(() => {
      this.setOffline(true);
    }).finally(() => { this.active = undefined; });
  };

  private update(next: SavedFavourites): void {
    this.saved = next;
    saveStored(this.key, next);
    this.listeners.forEach((listener) => listener());
  }

  private setOffline(offline: boolean): void {
    if (this.offline === offline) return;
    this.offline = offline;
    this.listeners.forEach((listener) => listener());
  }

  private async sync(): Promise<void> {
    if (signedInEmail() !== this.email) return;
    const session = await getSession();
    if (session?.email !== this.email || signedInEmail() !== this.email) return;
    const verseIds = knownVerseIds();
    const endpoint = `${SUPABASE_URL}/rest/v1/verse_favourites`;
    const headers = {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${session.accessToken}`,
    };
    const response = await fetch(`${endpoint}?select=verse_id`, { headers });
    if (!response.ok) throw new Error("Favourites could not be read");
    const rows: unknown = await response.json();
    if (!Array.isArray(rows)) throw new Error("Invalid favourites response");
    const remote = new Set<string>();
    for (const row of rows) {
      if (record(row) && typeof row["verse_id"] === "string" && verseIds.has(row["verse_id"])) {
        remote.add(row["verse_id"]);
      }
    }
    this.update({ ...this.saved, remote: [...remote] });

    for (let entry = Object.entries(this.saved.pending)[0]; entry; entry = Object.entries(this.saved.pending)[0]) {
      if (signedInEmail() !== this.email) return;
      const [id, present] = entry;
      const changed = present
        ? await fetch(`${endpoint}?on_conflict=user_id,verse_id`, {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,missing=default,return=minimal" },
          body: JSON.stringify({ verse_id: id }),
        })
        : await fetch(`${endpoint}?verse_id=eq.${encodeURIComponent(id)}`, { method: "DELETE", headers });
      if (!changed.ok) throw new Error("Favourite could not be saved");
      if (present) remote.add(id);
      else remote.delete(id);
      const pending = { ...this.saved.pending };
      if (pending[id] === present) delete pending[id];
      this.update({ remote: [...remote], pending });
    }
    this.setOffline(false);
  }
}

export function accountFavourites(): FavouriteStore | null {
  const email = signedInEmail();
  if (email === null) return null;
  const previous = byAccount.get(email);
  if (previous !== undefined) return previous;
  const store = new FavouriteStore(email);
  byAccount.set(email, store);
  return store;
}
