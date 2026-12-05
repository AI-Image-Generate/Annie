import { L } from "../core";
import type { Text } from "../core";

export interface Slide {
  readonly lines: Text;
  readonly seconds: number;
}
export interface Sequence {
  readonly id: string;
  readonly title: Text;
  readonly kind: Text;
  readonly emoji: string;
  readonly hue: number;
  readonly slides: readonly Slide[];
}

// Psalm 23 English: Berean Standard Bible (public domain). Both texts are public domain. Bengali wording is a draft awaiting native review.
export const SEQUENCES: readonly Sequence[] = [
  {
    id: "psalm23",
    title: L("Psalm 23", "诗篇23篇", "গীতসংহিতা ২৩"),
    kind: L("Bible reading", "圣经朗读", "বাইবেল পাঠ"),
    emoji: "🐑",
    hue: 130,
    slides: [
      { seconds: 7, lines: L("The LORD is my shepherd; I shall not want.", "耶和华是我的牧者,我必不致缺乏。", "সদাপ্রভু আমার পালক, আমার অভাব হবে না।") },
      { seconds: 9, lines: L("He makes me lie down in green pastures; He leads me beside quiet waters.", "他使我躺卧在青草地上,领我到可安歇的水边。", "তিনি আমাকে সবুজ চারণভূমিতে শুইয়ে দেন, শান্ত জলের ধারে নিয়ে যান।") },
      { seconds: 6, lines: L("He restores my soul; He guides me in the paths of righteousness for the sake of His name.", "他使我的灵魂苏醒。", "তিনি আমার প্রাণ সতেজ করেন।") },
      { seconds: 10, lines: L("Even though I walk through the valley of the shadow of death, I will fear no evil, for You are with me; Your rod and Your staff, they comfort me.", "我虽然行过死荫的幽谷,也不怕遭害,因为你与我同在。", "মৃত্যুছায়ার উপত্যকা দিয়ে হাঁটলেও আমি কোনো অমঙ্গলকে ভয় করব না, কারণ তুমি আমার সঙ্গে আছ।") },
      { seconds: 9, lines: L("Surely goodness and mercy will follow me all the days of my life, and I will dwell in the house of the LORD forever.", "我一生一世必有恩惠慈爱随着我。", "আমার জীবনের সব দিন মঙ্গল ও অটল প্রেম আমার পিছনে পিছনে আসবে।") },
    ],
  },
  {
    id: "jesus-loves-me",
    title: L("Jesus Loves Me", "耶稣爱我", "যীশু আমায় ভালোবাসেন"),
    kind: L("Children's song", "儿童诗歌", "শিশুদের গান"),
    emoji: "💛",
    hue: 50,
    slides: [
      { seconds: 7, lines: L("Jesus loves me! This I know, for the Bible tells me so.", "耶稣爱我,我知道,因为圣经告诉我。", "যীশু আমায় ভালোবাসেন! আমি জানি, কারণ বাইবেল আমাকে বলে।") },
      { seconds: 7, lines: L("Little ones to him belong; they are weak, but he is strong.", "小孩子都属于他;我们软弱,他却刚强。", "ছোটরা সবাই তাঁর; তারা দুর্বল, কিন্তু তিনি শক্তিমান।") },
      { seconds: 7, lines: L("Yes, Jesus loves me! Yes, Jesus loves me!", "是的,耶稣爱我!是的,耶稣爱我!", "হ্যাঁ, যীশু আমায় ভালোবাসেন! হ্যাঁ, যীশু আমায় ভালোবাসেন!") },
      { seconds: 7, lines: L("Yes, Jesus loves me! The Bible tells me so.", "是的,耶稣爱我!圣经告诉我。", "হ্যাঁ, যীশু আমায় ভালোবাসেন! বাইবেল আমাকে তা-ই বলে।") },
    ],
  },
];

export const slideImage = (seq: Sequence, index: number): string => `song-${seq.id}-${index + 1}`;
