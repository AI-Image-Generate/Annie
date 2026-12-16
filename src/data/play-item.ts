import { findBook } from "../bible";
import { getLang, tr } from "../core";
import type { PlayItem } from "../verse-player";
import { loadCustom } from "./all-verses";
import { VERSES, placeOfVerse } from "./verses";
import type { Verse } from "./verses";

const recorded = new Set(VERSES.map((v) => v.id));

/** A verse as the audio player reads it; only built-in English and Chinese wording has a recording. */
export const playItem = (v: Verse): PlayItem => ({
  ref: v.ref,
  text: tr(v.text),
  audio: getLang() !== "bn" && recorded.has(v.id) && findBook(placeOfVerse(v.id)?.[0] ?? "") !== undefined
    ? `${getLang() === "zh" ? "verses-zh" : "verses"}/${v.id}`
    : null,
});

/** The Bible book code of a built-in or added verse. */
export const bookOfVerse = (id: string): string =>
  loadCustom().find((c) => c.id === id)?.book ?? placeOfVerse(id)?.[0] ?? "";
