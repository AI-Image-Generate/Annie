import { L, h, getLang, tr } from "./core";
import type { Lang, Text } from "./core";
import { chapterVerses, findBook, versionForLang } from "./bible";
import type { Book } from "./bible";
import { placeOfVerse } from "./data/verses";
import type { VerseNote } from "./data/verse-notes";

const T = {
  expand: L("Expand on Verse", "展开经文", "পদটি আরও জানুন"),
  windowLabel: L(
    "Scripture. Scroll to read before and after the verse.",
    "经文。上下滚动可阅读前后经文。",
    "শাস্ত্রপাঠ। পদের আগে ও পরে পড়তে স্ক্রল করুন।",
  ),
  explained: L("Verse Explained", "经文解说", "পদের ব্যাখ্যা"),
  applied: L("Verse Applied", "经文应用", "পদের প্রয়োগ"),
  windowFailed: L(
    "The Bible text could not be loaded.",
    "无法加载经文。",
    "বাইবেলের পাঠ লোড করা যায়নি।",
  ),
} as const satisfies Record<string, Text>;

/** A passage of the Bible: a book, a chapter and the verses from..to that were tested. */
export interface Passage {
  readonly book: Book;
  readonly chapter: number;
  readonly from: number;
  readonly to: number;
}

/** The passage of a built-in verse, found by its id so it works in every language. Null if the verse is not built in. */
export function passageOfVerse(id: string): Passage | null {
  const place = placeOfVerse(id);
  const book = place === undefined ? undefined : findBook(place[0]);
  return place === undefined || book === undefined ? null : { book, chapter: place[1], from: place[2], to: place[3] };
}

/** The passage of a verse the visitor added, from its saved book, chapter and verses. */
export function passageOfCustom(c: { readonly book: string; readonly chapter: number; readonly from: number; readonly to: number }): Passage | null {
  const book = findBook(c.book);
  return book === undefined ? null : { book, chapter: c.chapter, from: c.from, to: c.to };
}

type Notes = Readonly<Record<string, VerseNote>>;

const loaded: Partial<Record<Lang, Notes>> = {};
const loading: Partial<Record<Lang, Promise<Notes | null>>> = {};

/** Each language's text is its own file, fetched once, the first time that language needs it. */
function importNotes(lang: Lang): Promise<{ readonly VERSE_NOTES: Notes }> {
  switch (lang) {
    case "zh": return import("./data/verse-notes-zh");
    case "bn": return import("./data/verse-notes-bn");
    default: return import("./data/verse-notes");
  }
}

function loadNotes(lang: Lang): Promise<Notes | null> {
  let found = loading[lang];
  if (found === undefined) {
    found = importNotes(lang)
      .then((module) => (loaded[lang] = module.VERSE_NOTES))
      .catch(() => {
        delete loading[lang];
        return null;
      });
    loading[lang] = found;
  }
  return found;
}

/**
 * The Scripture window: the whole chapter in a box about three verses tall that can be scrolled,
 * opened at the verse that was tested, which is highlighted.
 */
export function scriptureWindow(passage: Passage): HTMLElement {
  const box = h("div", {
    class: "verse-window",
    role: "region",
    tabindex: 0,
    "aria-label": tr(T.windowLabel),
  });
  void chapterVerses(versionForLang(getLang()), passage.book.code, passage.chapter).then((verses) => {
    if (verses === null) {
      box.append(h("p", { class: "note" }, tr(T.windowFailed)));
      return;
    }
    let first: HTMLElement | undefined;
    verses.forEach((text, index) => {
      if (text === "") return;
      const number = index + 1;
      const tested = number >= passage.from && number <= passage.to;
      const line = h("p", { class: tested ? "verse-line tested" : "verse-line" }, h("sup", { class: "verse-number" }, String(number)), ` ${text}`);
      if (tested) first ??= line;
      box.append(line);
    });
    window.requestAnimationFrame(() => {
      if (first !== undefined) box.scrollTop = Math.max(0, first.offsetTop - 8);
    });
  });
  return box;
}

/**
 * The Verse Explained and Verse Applied sections for a built-in verse. Verses the visitor added have no
 * written text, so nothing is shown for them. `level` is the heading size to use on the page.
 */
export function noteSections(verseId: string, level: "h3" | "h4"): HTMLElement {
  const lang = getLang();
  const wrap = h("div", { class: level === "h3" ? "verse-notes boxed" : "verse-notes" });
  const fill = (notes: Notes | null): void => {
    const note = notes?.[verseId];
    if (note === undefined) return;
    const language = lang === "zh" ? "zh-Hans" : lang;
    wrap.replaceChildren(
      h("section", { class: "verse-note" }, h(level, {}, tr(T.explained)), h("p", { lang: language }, note.explained)),
      h("section", { class: "verse-note" }, h(level, {}, tr(T.applied)), h("p", { lang: language }, note.applied)),
    );
  };
  const ready = loaded[lang];
  if (ready !== undefined) fill(ready);
  else void loadNotes(lang).then(fill);
  return wrap;
}

/**
 * Expand on Verse: a button that opens the Scripture window followed by Verse Explained and Verse Applied.
 * Shown only after the answer has been revealed, so it never gives the verse away early.
 */
export function expandOnVerse(passage: Passage | null, verseId: string, open: boolean, onToggle: () => void): HTMLElement | null {
  if (passage === null) return null;
  return h("section", { class: "card expand-verse" },
    h("button", { class: "btn", type: "button", "aria-expanded": String(open), onclick: onToggle }, `${open ? "▾" : "▸"} ${tr(T.expand)}`),
    open ? h("div", { class: "expand-body" }, scriptureWindow(passage), noteSections(verseId, "h4")) : null,
  );
}
