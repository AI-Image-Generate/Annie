import { getLang } from "./core";
import type { Lang } from "./core";
import { BOOK_ROWS } from "./data/bible-books";

/** The three Bible texts bundled with the site, each split into one file per book. */
export const BIBLE_VERSIONS = [
  { id: "bsb", lang: "en", name: "Berean Standard Bible (BSB)" },
  { id: "cuv", lang: "zh", name: "Chinese Union Version (CUV)" },
  { id: "obcv", lang: "bn", name: "Open Bengali Contemporary Version (OBCV)" },
] as const;
export type BibleVersionId = typeof BIBLE_VERSIONS[number]["id"];

export interface Book {
  readonly code: string;
  readonly names: Readonly<Record<Lang, string>>;
  /** Number of verses in each chapter (index 0 is chapter 1). */
  readonly verses: readonly number[];
}

export const BOOKS: readonly Book[] = BOOK_ROWS.map(([code, en, zh, bn, verses]) => ({
  code,
  names: { en, zh, bn },
  verses,
}));

export const findBook = (code: string): Book | undefined => BOOKS.find((book) => book.code === code);

export const bookName = (book: Book, lang: Lang = getLang()): string => book.names[lang];

/** For example "John 3:16" or "Psalm 23:1-3", with the book name in the chosen language. */
export function passageRef(book: Book, chapter: number, from: number, to: number, lang: Lang = getLang()): string {
  return `${bookName(book, lang)} ${chapter}:${from}${to > from ? `-${to}` : ""}`;
}

type Chapters = readonly (readonly string[])[];
const cache = new Map<string, Promise<Chapters | null>>();

function parseChapters(raw: unknown): Chapters | null {
  if (!Array.isArray(raw)) return null;
  const chapters: string[][] = [];
  for (const chapter of raw as unknown[]) {
    if (!Array.isArray(chapter)) return null;
    const verses: string[] = [];
    for (const verse of chapter as unknown[]) {
      if (typeof verse !== "string") return null;
      verses.push(verse);
    }
    chapters.push(verses);
  }
  return chapters;
}

/** Fetch (once) and validate one book of one version. Resolves to null if it cannot be read. */
function loadBook(version: BibleVersionId, code: string): Promise<Chapters | null> {
  const key = `${version}/${code}`;
  let found = cache.get(key);
  if (found === undefined) {
    found = fetch(`${import.meta.env.BASE_URL}bible/${version}/${code}.json`)
      .then((response) => (response.ok ? response.json() : null))
      .then((raw: unknown) => parseChapters(raw))
      .catch(() => null);
    cache.set(key, found);
    void found.then((result) => { if (result === null) cache.delete(key); });
  }
  return found;
}

/** The wording of verses `from`..`to` of a chapter, or null if the text could not be loaded. */
export async function passageText(
  version: BibleVersionId,
  code: string,
  chapter: number,
  from: number,
  to: number,
): Promise<string | null> {
  const chapters = await loadBook(version, code);
  const verses = chapters?.[chapter - 1];
  if (verses === undefined) return null;
  const joiner = version === "cuv" ? "" : " ";
  const parts = verses.slice(from - 1, to).filter((verse) => verse !== "");
  return parts.length === 0 ? null : parts.join(joiner);
}

export const versionForLang = (lang: Lang): BibleVersionId =>
  BIBLE_VERSIONS.find((version) => version.lang === lang)?.id ?? "bsb";
