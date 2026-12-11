import { L, getLang } from "./core";
import type { Lang } from "./core";
import { BOOK_ROWS } from "./data/bible-books";

/** The three Bible texts bundled with the site, each split into one file per book. */
export const BIBLE_VERSIONS = [
  { id: "bsb", lang: "en", name: L("Berean Standard Bible (BSB)", "英文 Berean Standard Bible (BSB)", "ইংরেজি Berean Standard Bible (BSB)") },
  { id: "cuv", lang: "zh", name: L("Chinese Union Version (CUV)", "中文和合本 (CUV)", "চীনা ইউনিয়ন সংস্করণ (CUV)") },
  { id: "obcv", lang: "bn", name: L("Open Bengali Contemporary Version (OBCV)", "孟加拉文 Open Bengali Contemporary Version (OBCV)", "Open Bengali Contemporary Version (OBCV)") },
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
  const name = lang === "en" && book.code === "PSA" ? "Psalm" : bookName(book, lang);
  return `${name} ${chapter}:${from}${to > from ? `-${to}` : ""}`;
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

/** Every verse of one chapter (index 0 is verse 1; a verse missing from this translation is ""), or null if it could not be loaded. */
export async function chapterVerses(version: BibleVersionId, code: string, chapter: number): Promise<readonly string[] | null> {
  const chapters = await loadBook(version, code);
  return chapters?.[chapter - 1] ?? null;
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

/** Turn an English reference such as "Luke 10:25–37" into the same reference in the visitor's language. */
export function localizedRef(english: string, lang: Lang = getLang()): string {
  const match = /^(.+?) ([0-9]+):([0-9]+)(?:[–-]([0-9]+))?$/.exec(english);
  const book = BOOKS.find((b) => b.names.en === match?.[1]);
  if (match === null || book === undefined) return english;
  const from = Number(match[3]);
  return passageRef(book, Number(match[2]), from, match[4] === undefined ? from : Number(match[4]), lang);
}

export const versionForLang = (lang: Lang): BibleVersionId =>
  BIBLE_VERSIONS.find((version) => version.lang === lang)?.id ?? "bsb";
