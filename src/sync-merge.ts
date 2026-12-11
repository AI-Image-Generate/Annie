/**
 * Pure merge rules for Scripture Memory account sync, kept free of the browser so they can be tested.
 *
 * Why this exists: the account used to hold one snapshot and "the newest save wins" for all of it.
 * A browser with older review timings that made any small change (for example adding ten verses)
 * then looked newest and overwrote every review timing in the account. Now each verse's review is
 * merged on its own, keeping whichever copy was reviewed last, so one device can no longer undo another.
 */

export type Dict = Record<string, unknown>;

const isRecord = (raw: unknown): raw is Dict => typeof raw === "object" && raw !== null && !Array.isArray(raw);

/** When a saved review was made: its due time minus the delay it chose. */
export function reviewedAt(value: unknown): number {
  if (!isRecord(value)) return Number.NEGATIVE_INFINITY;
  const { due, interval } = value;
  if (typeof due !== "number" || typeof interval !== "number" || !Number.isFinite(due) || !Number.isFinite(interval)) {
    return Number.NEGATIVE_INFINITY;
  }
  return due - interval;
}

/** Per verse, keep the review made most recently. A tie keeps `preferred`. */
export function mergeReviews(preferred: Dict, other: Dict): Dict {
  const merged: Dict = { ...other };
  for (const [key, value] of Object.entries(preferred)) {
    const theirs = other[key];
    merged[key] = theirs === undefined || reviewedAt(value) >= reviewedAt(theirs) ? value : theirs;
  }
  return merged;
}

/** Hidden-verse markers: keep every marker either side holds, so unhiding verses on one device is never lost. */
export function mergeHidden(a: readonly unknown[], b: readonly unknown[]): unknown[] {
  return [...new Set([...a, ...b])];
}

/** Added verses: keep every verse either side holds, by id; `preferred` wins when both have the same id. */
export function mergeCustom(preferred: readonly unknown[], other: readonly unknown[]): unknown[] {
  const idOf = (item: unknown): string | undefined => (isRecord(item) && typeof item["id"] === "string" ? item["id"] : undefined);
  const seen = new Set(preferred.map(idOf).filter((id): id is string => id !== undefined));
  const extra = other.filter((item) => {
    const id = idOf(item);
    return id === undefined || !seen.has(id);
  });
  return [...preferred, ...extra];
}

/** Wording edits: per verse, `preferred` wins. */
export function mergeEdits(preferred: Dict, other: Dict): Dict {
  return { ...other, ...preferred };
}

export interface Parts {
  readonly edits: Dict;
  readonly reviews: Dict;
  readonly custom: unknown[];
  readonly hidden: unknown[];
}

/** Combine two copies that both changed since they last agreed. `newer` is the one saved later. */
export function mergeBoth(newer: Parts, older: Parts): Parts {
  return {
    edits: mergeEdits(newer.edits, older.edits),
    reviews: mergeReviews(newer.reviews, older.reviews),
    custom: mergeCustom(newer.custom, older.custom),
    hidden: mergeHidden(newer.hidden, older.hidden),
  };
}

/** The same value written with object keys in sorted order, so equal data compares equal. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** True when two values hold the same data. */
export const sameData = (a: unknown, b: unknown): boolean => stable(a) === stable(b);
