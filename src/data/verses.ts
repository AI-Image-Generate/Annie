import { L } from "../core";
import type { Text } from "../core";
import { findBook, passageRef } from "../bible";
import { EXTRA_VERSE_ROWS } from "./extra-verse-text";

export interface Verse {
  readonly id: string;
  readonly ref: string;
  readonly text: Text;
  readonly thought: Text;
  readonly emoji: string;
  readonly hue: number;
  /** Picture file name when it differs from the id (verses the visitor added). */
  readonly picture?: string;
}

// English: Berean Standard Bible (BSB, public domain; https://berean.bible/terms.htm). Chinese: Chinese Union Version (public domain).
// Bengali wording is a draft awaiting review by a native reader.
const RAW_VERSES: readonly Verse[] = [
  {
    id: "ps118-24", ref: "Psalm 118:24", emoji: "🌅", hue: 35,
    text: L(
      "This is the day that the LORD has made; we will rejoice and be glad in it.",
      "这是耶和华所定的日子,我们在其中要欢喜快乐。",
      "এই দিন সদাপ্রভুর তৈরি; এসো, আমরা এতে আনন্দ ও উল্লাস করি।",
    ),
    thought: L("Every morning at the shore feels like a gift.", "海边的每个早晨都像礼物。", "সমুদ্রের ধারে প্রতিটি সকাল যেন উপহার।"),
  },
  {
    id: "ps23-1", ref: "Psalm 23:1", emoji: "🐑", hue: 130,
    text: L("The LORD is my shepherd; I shall not want.", "耶和华是我的牧者,我必不致缺乏。", "সদাপ্রভু আমার পালক, আমার অভাব হবে না।"),
    thought: L("A good shepherd knows exactly what we need.", "好牧人清楚知道我们需要什么。", "ভালো পালক ঠিক জানেন আমাদের কী দরকার।"),
  },
  {
    id: "josh1-9", ref: "Joshua 1:9", emoji: "🦁", hue: 25,
    text: L(
      "Have I not commanded you to be strong and courageous? Do not be afraid; do not be discouraged, for the LORD your God is with you wherever you go.",
      "你当刚强壮胆!不要惧怕,也不要惊慌,因为你无论往哪里去,耶和华你的神必与你同在。",
      "বলবান হও ও সাহস করো; ভয় পেয়ো না, হতাশ হোয়ো না, কারণ তুমি যেখানেই যাও, তোমার ঈশ্বর সদাপ্রভু তোমার সঙ্গে আছেন।",
    ),
    thought: L("Even the biggest waves cannot take God away.", "再大的浪也带不走神。", "সবচেয়ে বড় ঢেউও ঈশ্বরকে সরিয়ে নিতে পারে না।"),
  },
  {
    id: "ps107-29", ref: "Psalm 107:29", emoji: "⛵", hue: 205,
    text: L("He calmed the storm to a whisper, and the waves of the sea were hushed.", "他使狂风止息,波浪平静。", "তিনি ঝড়কে শান্ত করেন, ঢেউগুলো থেমে যায়।"),
    thought: L("When life feels stormy, sail with Jesus.", "生活起风浪时,与耶稣同行。", "জীবনে ঝড় এলে যীশুর সাথে পাল তোলো।"),
  },
  {
    id: "matt11-28", ref: "Matthew 11:28", emoji: "🛋️", hue: 280,
    text: L(
      "Come to Me, all you who are weary and burdened, and I will give you rest.",
      "凡劳苦担重担的人,可以到我这里来,我就使你们得安息。",
      "হে পরিশ্রান্ত ও ভারাক্রান্ত সকলে, আমার কাছে এসো; আমি তোমাদের বিশ্রাম দেব।",
    ),
    thought: L("Rest is not lazy. It is a gift.", "休息不是偷懒,而是恩赐。", "বিশ্রাম অলসতা নয়, এটি উপহার।"),
  },
  {
    id: "prov3-5", ref: "Proverbs 3:5", emoji: "🧭", hue: 170,
    text: L(
      "Trust in the LORD with all your heart, and lean not on your own understanding.",
      "你要专心仰赖耶和华,不可倚靠自己的聪明。",
      "তোমার সমস্ত হৃদয় দিয়ে সদাপ্রভুতে ভরসা রাখো, নিজের বুদ্ধির উপর নির্ভর কোরো না।",
    ),
    thought: L("A good sailor still checks the compass.", "好水手也要常看罗盘。", "ভালো নাবিকও কম্পাস দেখে নেয়।"),
  },
  {
    id: "luke6-31", ref: "Luke 6:31", emoji: "🤝", hue: 15,
    text: L(
      "Do to others as you would have them do to you.",
      "你们愿意人怎样待你们,你们也要怎样待人。",
      "তোমরা যেমন চাও লোকে তোমাদের প্রতি করুক, তোমরাও তাদের প্রতি তেমনই করো।",
    ),
    thought: L("A smile is the easiest way to start.", "微笑是最简单的开始。", "হাসিই শুরু করার সবচেয়ে সহজ উপায়।"),
  },
  {
    id: "1john4-19", ref: "1 John 4:19", emoji: "💛", hue: 50,
    text: L("We love because He first loved us.", "我们爱,因为神先爱我们。", "আমরা প্রেম করি, কারণ তিনিই প্রথমে আমাদের প্রেম করেছেন।"),
    thought: L("We can give love because we have received it.", "我们能付出爱,因为我们先得到了爱。", "আমরা ভালোবাসা দিতে পারি কারণ আমরা তা পেয়েছি।"),
  },
  {
    id: "ps139-14", ref: "Psalm 139:14", emoji: "🐚", hue: 320,
    text: L(
      "I praise You, for I am fearfully and wonderfully made.",
      "我要称谢你,因我受造,奇妙可畏。",
      "আমি তোমার প্রশংসা করি, কারণ আমি ভয়ঙ্কর ও আশ্চর্যভাবে সৃষ্ট।",
    ),
    thought: L("Every shell on the beach is different, and so are you.", "沙滩上每个贝壳都不同,你也是独一无二的。", "সৈকতের প্রতিটি ঝিনুক আলাদা, তুমিও তাই।"),
  },
  {
    id: "matt5-16", ref: "Matthew 5:16", emoji: "🔆", hue: 55,
    text: L(
      "In the same way, let your light shine before men, that they may see your good deeds and glorify your Father in heaven.",
      "你们的光也当这样照在人前,叫他们看见你们的好行为,便将荣耀归给你们在天上的父。",
      "তোমাদের আলো মানুষের সামনে এমনভাবে জ্বলুক, যেন তারা তোমাদের সৎকাজ দেখে স্বর্গের পিতার গৌরব করে।",
    ),
    thought: L("Be a lighthouse for someone today.", "今天,做别人的灯塔。", "আজ কারও জন্য আলোকবর্তিকা হও।"),
  },
];

/** Where each built-in verse is found: book code, chapter, first and last verse. */
const PLACES: Readonly<Record<string, readonly [string, number, number, number]>> = {
  "ps118-24": ["PSA", 118, 24, 24],
  "ps23-1": ["PSA", 23, 1, 1],
  "josh1-9": ["JOS", 1, 9, 9],
  "ps107-29": ["PSA", 107, 29, 29],
  "matt11-28": ["MAT", 11, 28, 28],
  "prov3-5": ["PRO", 3, 5, 5],
  "luke6-31": ["LUK", 6, 31, 31],
  "1john4-19": ["1JN", 4, 19, 19],
  "ps139-14": ["PSA", 139, 14, 14],
  "matt5-16": ["MAT", 5, 16, 16],
};

/** The verses, with each reference written in the language the visitor is using now. */
const originals: readonly Verse[] = RAW_VERSES.map((verse) => ({
  ...verse,
  get ref(): string {
    const place = PLACES[verse.id];
    const book = place === undefined ? undefined : findBook(place[0]);
    return place === undefined || book === undefined ? verse.id : passageRef(book, place[1], place[2], place[3]);
  },
}));

const illustrated: readonly Verse[] = EXTRA_VERSE_ROWS.map(([id, code, chapter, first, last, en, zh, bn]) => ({
  id,
  get ref(): string {
    const book = findBook(code);
    return book ? passageRef(book, chapter, first, last) : id;
  },
  text: L(en, zh, bn),
  thought: L("", "", ""),
  emoji: "📖",
  hue: (chapter * 37 + first * 11) % 360,
}));

/** Where a built-in verse is found (book code, chapter, first and last verse), whatever language the page is in. */
export function placeOfVerse(id: string): readonly [string, number, number, number] | undefined {
  const place = PLACES[id];
  if (place !== undefined) return place;
  const row = EXTRA_VERSE_ROWS.find((r) => r[0] === id);
  return row === undefined ? undefined : [row[1], row[2], row[3], row[4]];
}

const illustratedIds = new Set<string>(illustrated.map(({ id }) => id));
export const hiddenByDefault = (id: string): boolean => illustratedIds.has(id);
export const VERSES: readonly Verse[] = [...originals, ...illustrated];
