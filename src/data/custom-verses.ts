import { findBook } from "../bible";
import type { Lang } from "../core";
import { CLOSEST_PICTURE_NAMES } from "./closest-picture";

/** A verse (or run of verses) the visitor added to Scripture Memory. Kept in this browser and synced with the account. */
export interface CustomVerse {
  readonly id: string;
  readonly book: string;
  readonly chapter: number;
  readonly from: number;
  readonly to: number;
  /** Wording and version label in each language; "" means not loaded yet. */
  readonly texts: Readonly<Record<Lang, string>>;
  readonly labels: Readonly<Record<Lang, string>>;
  readonly picture: string;
}

export const DEFAULT_LABELS: Readonly<Record<Lang, string>> = { en: "BSB", zh: "CUV", bn: "OBCV" };

const LANG_IDS: readonly Lang[] = ["en", "zh", "bn"];

/** Read one wording or label per language; an older single `fallback` fills English only. */
function perLang(raw: unknown, fallback: unknown, max: number, defaults: Readonly<Record<Lang, string>> | null): Record<Lang, string> | null {
  const out: Record<Lang, string> = { en: "", zh: "", bn: "" };
  if (isRecord(raw)) {
    for (const id of LANG_IDS) {
      const value = raw[id];
      if (typeof value === "string") out[id] = value.trim().slice(0, max);
    }
    return out;
  }
  if (typeof fallback !== "string") return null;
  out.en = fallback.trim().slice(0, max);
  if (defaults) { out.zh = defaults.zh; out.bn = defaults.bn; }
  return out;
}

export const CUSTOM_KEY = "annie.scripture-memory.custom.v1";
export const HIDDEN_KEY = "annie.scripture-memory.hidden.v1";
export const MAX_CUSTOM = 200;
export const MAX_PASSAGE = 30;
export const MAX_CUSTOM_TEXT = 2000;
export const MAX_CUSTOM_LABEL = 40;

export const customId = (book: string, chapter: number, from: number, to: number): string =>
  `c-${book.toLowerCase()}-${chapter}-${from}-${to}`;

const isRecord = (raw: unknown): raw is Record<string, unknown> => typeof raw === "object" && raw !== null && !Array.isArray(raw);

/** Keep only well-formed verses that point at a real passage; drop duplicates. */
export function parseCustom(raw: unknown): readonly CustomVerse[] | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const out: CustomVerse[] = [];
  for (const item of raw as unknown[]) {
    if (!isRecord(item)) continue;
    const { book, chapter, from, to, picture } = item;
    if (typeof book !== "string" || typeof chapter !== "number" || typeof from !== "number" || typeof to !== "number") continue;
    if (typeof picture !== "string") continue;
    const texts = perLang(item["texts"], item["text"], MAX_CUSTOM_TEXT, null);
    const labels = perLang(item["labels"], item["label"], MAX_CUSTOM_LABEL, DEFAULT_LABELS);
    if (texts === null || labels === null) continue;
    const found = findBook(book);
    const count = found?.verses[chapter - 1];
    if (found === undefined || count === undefined) continue;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > count || to - from >= MAX_PASSAGE) continue;
    const id = customId(book, chapter, from, to);
    if (seen.has(id) || LANG_IDS.every((l) => texts[l] === "") || out.length >= MAX_CUSTOM) continue;
    seen.add(id);
    out.push({
      id, book, chapter, from, to,
      texts, labels,
      picture: CLOSEST_PICTURE_NAMES.includes(picture) ? picture : "ps118-24",
    });
  }
  return out;
}

/** Ids of verses the visitor has hidden from the practice deck. */
export function parseHidden(raw: unknown): ReadonlySet<string> | null {
  if (!Array.isArray(raw)) return null;
  return new Set((raw as unknown[]).filter((id): id is string => typeof id === "string" && id.length <= 60).slice(0, 1000));
}
