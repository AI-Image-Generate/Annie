import { L, getLang, loadStored } from "../core";
import type { Lang } from "../core";
import { findBook, passageRef } from "../bible";
import { CUSTOM_KEY, parseCustom } from "./custom-verses";
import type { CustomVerse } from "./custom-verses";
import { VERSES } from "./verses";
import type { Verse } from "./verses";

/** The verses the visitor added in Scripture Memory (stored in this browser). */
export const loadCustom = (): readonly CustomVerse[] => loadStored(CUSTOM_KEY, parseCustom, []);

/** Turn an added verse into the same shape as a built-in verse. */
export function customToVerse(c: CustomVerse, lang: Lang = getLang()): Verse {
  const book = findBook(c.book);
  return {
    id: c.id,
    ref: book ? passageRef(book, c.chapter, c.from, c.to, lang) : c.id,
    text: L(c.text, c.text, c.text),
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
