import { L } from "../core";
import type { Text } from "../core";

export interface StoryName {
  readonly id: string;
  readonly name: Text;
}
export interface Question {
  readonly id: string;
  readonly clue: Text;
  readonly answer: string;
  readonly emoji: string;
  readonly hue: number;
}

export const STORY_NAMES: readonly StoryName[] = [
  { id: "samaritan", name: L("The Good Samaritan", "好撒玛利亚人", "ভালো শমরীয়") },
  { id: "zacchaeus", name: L("Zacchaeus", "撒该", "জাক্কেয়") },
  { id: "storm", name: L("Jesus calms the storm", "耶稣平静风浪", "যীশু ঝড় থামান") },
  { id: "jonah", name: L("Jonah and the big fish", "约拿与大鱼", "যোনা ও বড় মাছ") },
  { id: "ark", name: L("Noah's Ark", "挪亚方舟", "নোহের জাহাজ") },
  { id: "loaves", name: L("Five loaves and two fish", "五饼二鱼", "পাঁচটি রুটি ও দুটি মাছ") },
];

export const QUESTIONS: readonly Question[] = [
  { id: "samaritan", answer: "samaritan", emoji: "🫶", hue: 30, clue: L("Annie bandages a hurt traveller and takes him to an inn.", "安妮为受伤的旅人包扎,并带他到客店。", "অ্যানি এক আহত পথিকের ক্ষত বেঁধে তাকে সরাইখানায় নিয়ে যায়।") },
  { id: "zacchaeus", answer: "zacchaeus", emoji: "🌳", hue: 110, clue: L("Annie helps a short man climb a tree to see Jesus.", "安妮帮一个矮个子爬上树去看耶稣。", "অ্যানি এক বেঁটে মানুষকে যীশুকে দেখতে গাছে উঠতে সাহায্য করে।") },
  { id: "storm", answer: "storm", emoji: "⛈️", hue: 220, clue: L("Annie holds on tight in a boat while waves crash, until Jesus says, “Peace, be still!”", "浪花拍打,安妮紧紧抓住小船,直到耶稣说:“住了吧!静了吧!”", "ঢেউ আছড়ে পড়ছে, অ্যানি নৌকায় শক্ত করে ধরে আছে, যতক্ষণ না যীশু বলেন, “শান্ত হও!”") },
  { id: "jonah", answer: "jonah", emoji: "🐋", hue: 200, clue: L("Annie sits inside a giant fish and prays.", "安妮坐在大鱼的肚子里祷告。", "অ্যানি এক বিশাল মাছের পেটে বসে প্রার্থনা করছে।") },
  { id: "ark", answer: "ark", emoji: "🌈", hue: 150, clue: L("Annie welcomes animals two by two onto a huge wooden boat.", "安妮迎接一对一对的动物登上巨大的木船。", "অ্যানি জোড়ায় জোড়ায় প্রাণীদের এক বিশাল কাঠের জাহাজে স্বাগত জানায়।") },
  { id: "loaves", answer: "loaves", emoji: "🍞", hue: 40, clue: L("Annie shares a boy's small lunch with a hungry crowd.", "安妮把男孩的小午餐分给饥饿的群众。", "অ্যানি এক ছেলের ছোট্ট দুপুরের খাবার ক্ষুধার্ত ভিড়ের সাথে ভাগ করে।") },
];

export const quizImage = (q: Question): string => `quiz-${q.id}`;
