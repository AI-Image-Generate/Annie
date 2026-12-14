import { L, getLang, loadStored, saveStored } from "../core";
import type { Lang } from "../core";
import { BIBLE_VERSIONS, BOOKS, findBook, passageRef, passageText } from "../bible";
import { noteChange } from "../memory-sync";
import { CUSTOM_KEY, parseCustom } from "./custom-verses";
import type { CustomVerse } from "./custom-verses";
import { VERSES, placeOfVerse } from "./verses";
import type { Verse } from "./verses";

/** The verses the visitor added in Scripture Memory (stored in this browser). */
export const loadCustom = (): readonly CustomVerse[] => loadStored(CUSTOM_KEY, parseCustom, []);

/** Turn an added verse into the same shape as a built-in verse. */
export function customToVerse(c: CustomVerse, lang: Lang = getLang()): Verse {
  const book = findBook(c.book);
  return {
    id: c.id,
    ref: book ? passageRef(book, c.chapter, c.from, c.to, lang) : c.id,
    text: L(c.texts.en || c.texts.zh || c.texts.bn, c.texts.zh || c.texts.en || c.texts.bn, c.texts.bn || c.texts.en || c.texts.zh),
    thought: L("", "", ""),
    emoji: "📖",
    hue: (c.chapter * 37 + c.from * 11) % 360,
    picture: c.picture,
  };
}

/** Built-in verses followed by the visitor's own, as every verse page should show them. */
export const allVerses = (lang: Lang = getLang()): readonly Verse[] => [
  ...VERSES,
  ...loadCustom().map((c) => customToVerse(c, lang)),
];

/** Ids that may be saved as favourites. */
export const knownVerseIds = (): Set<string> => new Set(allVerses().map((v) => v.id));

/** The verse for a given calendar day (changes at local midnight). */
export function verseOfDay(date: Date): Verse {
  const list = allVerses();
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const verse = list[((day % list.length) + list.length) % list.length];
  if (verse === undefined) throw new Error("No verses available");
  return verse;
}

/** Fill in any language an added verse is missing (for example verses saved before all three were kept). */
export async function completeCustom(): Promise<boolean> {
  const list = loadCustom();
  let changed = false;
  const next: CustomVerse[] = [];
  for (const c of list) {
    const texts = { ...c.texts };
    for (const version of BIBLE_VERSIONS) {
      if (texts[version.lang] !== "") continue;
      const found = await passageText(version.id, c.book, c.chapter, c.from, c.to);
      if (found !== null) { texts[version.lang] = found; changed = true; }
    }
    next.push({ ...c, texts });
  }
  if (changed) {
    saveStored(CUSTOM_KEY, next);
    noteChange();
  }
  return changed;
}

/** A copy of the list in the order the verses appear in the Bible: book, then chapter, then first verse. */
export function inBibleOrder<T extends { readonly id: string }>(list: readonly T[]): T[] {
  const custom = loadCustom();
  const position = (id: string): number => {
    const own = custom.find((c) => c.id === id);
    const place = own ? [own.book, own.chapter, own.from] as const : placeOfVerse(id);
    if (place === undefined) return Number.MAX_SAFE_INTEGER;
    const [code, chapter, from] = place;
    return BOOKS.findIndex((book) => book.code === code) * 1_000_000 + chapter * 1_000 + from;
  };
  return [...list].sort((a, b) => position(a.id) - position(b.id));
}
