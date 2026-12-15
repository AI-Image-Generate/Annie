import { L } from "../core";
import type { Text } from "../core";
import { VERSES } from "./verses";
import type { Verse } from "./verses";

export interface SceneTheme {
  readonly id: string;
  readonly emoji: string;
  readonly hue: number;
  readonly name: Text;
  /** Caption start: "Annie is ..." */
  readonly phrase: Text;
  readonly ids: readonly string[];
}

/** Themes for the verse pictures. A picture belongs to the first theme that lists it; the rest go to "play". */
const THEMES: readonly SceneTheme[] = [
  {
    id: "garden", emoji: "🌸", hue: 120, name: L("Gardens & flowers", "花园和鲜花", "বাগান ও ফুল"),
    phrase: L("Annie is among the flowers and trees.", "安妮在花草树木之间。", "অ্যানি ফুল আর গাছের মাঝে।"),
    ids: ["rom12-2", "ps37-4", "prov22-6", "eph4-32", "1cor13-4", "1cor13-13", "gal5-22", "gal6-9", "phil4-8", "phil1-6", "rom15-13", "ps1-3", "prov4-23", "prov11-25", "isa43-19", "matt6-26", "matt7-7", "john15-5", "2cor5-17", "2cor12-9", "heb4-16", "ps107-1", "ps91-1", "eccl3-1", "ps16-11", "ps100-1", "ps150-6", "ps9-1", "col3-15", "rev21-4", "ps145-18", "matt5-8", "1john3-18", "1sam16-7", "1chr16-34", "ps40-1", "ps146-2", "isa55-6", "isa58-11", "ps92-1", "eccl3-11", "gen1-31", "ps65-11", "sng2-12", "matt6-28", "ps33-5", "ps36-9", "ps89-1", "ps112-4", "hab3-18", "ps62-5", "ps4-7", "ps52-8", "ps85-12", "ps126-5", "isa40-8", "ps92-4", "ps103-2", "ps116-1", "ps67-6", "ps141-3", "lam3-25", "ps26-3", "ps51-12", "ps116-5", "prov11-2", "john11-25", "mic7-18", "ps5-1", "ps103-8", "prov8-17", "isa35-1"],
  },
  {
    id: "hills", emoji: "⛰️", hue: 150, name: L("Hills & paths", "山丘和小路", "পাহাড় ও পথ"),
    phrase: L("Annie is out on a hill or path.", "安妮在山丘或小路上。", "অ্যানি পাহাড় বা পথে।"),
    ids: ["phil4-13", "jer29-11", "prov3-6", "isa40-31", "matt6-33", "ps121-1", "ps32-8", "ps55-22", "prov18-10", "matt19-26", "john14-27", "1tim4-12", "ps143-8", "jas4-8", "john3-16", "isa41-10", "1cor10-13", "ps119-105", "john8-12", "prov31-25", "zeph3-17", "john14-6", "heb12-1", "eccl4-9", "isa12-2", "isa54-10", "gen28-15", "deut31-8", "2sam22-31", "ps16-8", "ps25-4", "ps63-1", "isa30-21", "acts1-8", "ps92-12", "ps96-12", "ps102-25", "ps121-3", "ps121-2", "isa55-12", "ps18-30", "ps48-14", "ps117-2", "ps61-2", "ps118-14", "isa26-4", "ps25-5", "ps31-3", "ps43-3", "ps143-10", "ps90-2", "ps18-1", "ps48-1", "ps63-8", "ps18-46", "ps25-10", "ps28-8", "ps37-23", "isa40-29", "isa52-7"],
  },
  {
    id: "water", emoji: "🌊", hue: 205, name: L("Sea, lakes & rain", "大海、湖泊和雨", "সাগর, হ্রদ ও বৃষ্টি"),
    phrase: L("Annie is by the water.", "安妮在水边。", "অ্যানি পানির ধারে।"),
    ids: ["matt28-20", "ps46-1", "ps27-1", "2tim1-7", "heb11-1", "col3-23", "rom12-12", "ps18-2", "ps30-5", "ps51-10", "ps56-3", "isa26-3", "isa43-2", "2cor5-7", "phil3-14", "exod14-14", "john16-33", "ps46-10", "ps34-8", "ps28-7", "ps62-1", "nah1-7", "1john1-9", "matt7-24", "2cor4-18", "exod15-2", "ps29-11", "ps31-24", "ps73-26", "jer17-7", "john4-14", "isa25-1", "isa49-13", "matt5-14", "ps46-4", "ps71-5", "ps72-6", "ps107-9", "ps23-2", "hos6-3", "mic7-7", "ps37-7", "mat11-28", "ps138-7", "ps139-9", "ps42-11", "prov14-29", "heb13-8", "ps94-18", "ps96-11", "ps97-1", "ps98-8", "isa12-3", "hab2-14"],
  },
  {
    id: "sky", emoji: "🌟", hue: 250, name: L("Sun, stars & sky", "太阳、星星和天空", "সূর্য, তারা ও আকাশ"),
    phrase: L("Annie is looking at the sky.", "安妮在仰望天空。", "অ্যানি আকাশের দিকে তাকিয়ে।"),
    ids: ["rom8-38", "ps19-1", "gen1-1", "lam3-22", "jas1-17", "ps103-1", "ps91-11", "eph3-20", "ps118-1", "luke1-37", "john1-5", "col3-2", "num6-24", "job19-25", "ps8-1", "ps36-5", "ps84-11", "ps130-5", "gen9-13", "ps5-3", "ps24-1", "ps20-4", "ps113-3", "isa60-1", "lam3-23", "ps8-3", "ps34-5", "ps57-8", "ps147-4", "ps65-8", "ps3-3", "ps42-8", "ps66-5", "ps90-14", "ps97-11", "ps148-3", "ps63-3", "ps108-4", "ps40-5", "ps57-10", "ps19-14", "ps115-1", "ps148-13", "ps8-9", "ps86-12", "ps145-3", "prov4-18", "isa33-2", "mark10-27", "2cor4-16", "1pet2-9", "neh9-6", "ps29-2", "ps67-1", "ps72-18", "ps21-13", "ps27-8", "ps59-17", "ps63-4", "ps68-4", "ps89-15", "ps92-2", "ps104-1", "ps134-1", "luke2-10"],
  },
  {
    id: "home", emoji: "🏡", hue: 25, name: L("Cosy at home", "温馨的家", "আরামদায়ক ঘর"),
    phrase: L("Annie is somewhere warm and cosy.", "安妮在温暖舒适的地方。", "অ্যানি উষ্ণ, আরামদায়ক জায়গায়।"),
    ids: ["rom8-28", "jas1-5", "col3-17", "phil4-6", "ps4-8", "ps34-18", "ps90-12", "matt6-34", "2tim3-16", "1pet4-8", "matt6-21", "john6-35", "1cor16-14", "ps34-4", "rom15-7", "josh24-15", "ps27-14", "ps33-4", "ps138-8", "matt18-20", "mark11-24", "phil4-19", "exod33-14", "ps133-1", "ps37-5", "jer33-3", "eph2-10", "ps119-103", "col3-16", "ps28-6", "ps95-6", "ps75-1", "ps94-19", "ps121-8", "prov16-3", "ps16-9", "ps32-7", "ps100-4", "ps112-1", "ps21-6", "ps55-17", "ps119-11", "ps122-1", "ps127-1", "prov3-24", "ps9-9", "ps31-14", "ps33-20", "ps86-11", "ps119-18", "ps119-114", "prov2-6", "prov3-3", "prov19-21", "prov30-5", "isa64-8", "2tim2-15", "1john3-1", "rev3-20", "ps65-4", "ps4-1", "ps9-10", "ps40-8", "ps57-1", "ps84-1", "ps19-7", "ps19-8", "ps27-4", "ps77-11", "rom15-4"],
  },
  {
    id: "animals", emoji: "🕊️", hue: 55, name: L("Animal friends", "动物朋友", "প্রাণীবন্ধু"),
    phrase: L("Annie is with her animal friends.", "安妮和她的动物朋友在一起。", "অ্যানি তার প্রাণীবন্ধুদের সাথে।"),
    ids: ["ps147-3", "prov15-1", "prov17-17", "matt5-9", "mic6-8", "hab3-19", "deut31-6", "heb13-5", "john10-11", "jas1-19", "prov18-24", "ps42-1", "ps104-24", "luke6-36", "john10-27", "ps50-11", "ps63-7", "ps84-3", "ps104-12", "ps111-2", "ps91-4", "ps145-9", "ps36-7", "ps17-8", "ps145-8", "mal4-2"],
  },
  {
    id: "giving", emoji: "🎁", hue: 340, name: L("Love & giving", "爱与分享", "ভালোবাসা ও দান"),
    phrase: L("Annie is sharing love and kindness.", "安妮在分享爱和善意。", "অ্যানি ভালোবাসা ও দয়া ভাগ করছে।"),
    ids: ["eph2-8", "rom5-8", "rom6-23", "john13-34", "2cor9-7", "matt7-12", "acts20-35", "prov12-25", "mark10-14", "prov19-17", "john15-12", "phil2-4", "prov3-27", "prov27-17", "jer31-3", "matt6-14", "rom12-10", "gal6-2", "ps105-1", "ps127-3", "prov16-24", "rom12-15", "1thess5-11", "heb13-16", "1john4-7", "ps68-19", "col3-12", "1john4-16", "ps136-1", "isa30-18", "ps50-14", "ps100-2", "ps138-1", "prov10-12", "prov22-1", "1cor10-31", "eph4-2", "ps68-5", "prov31-30", "ps26-7", "ps31-19"],
  },
];

const PLAY: SceneTheme = {
  id: "play", emoji: "🎈", hue: 300, name: L("Joy & play", "快乐和玩耍", "আনন্দ ও খেলা"),
  phrase: L("Annie is happy and having fun.", "安妮很开心,玩得很快乐。", "অ্যানি খুশি আর মজা করছে।"),
  ids: [],
};

const ALL_ILLUSTRATED: readonly Verse[] = VERSES;

/** Verse pictures grouped by theme (only ids that belong to a built-in verse). */
export const SCENE_THEMES: readonly SceneTheme[] = (() => {
  const known = new Set(ALL_ILLUSTRATED.map((v) => v.id));
  const taken = new Set<string>();
  const themes = THEMES.map((t) => {
    const ids = t.ids.filter((id) => known.has(id) && !taken.has(id));
    ids.forEach((id) => taken.add(id));
    return { ...t, ids };
  });
  const rest = ALL_ILLUSTRATED.map((v) => v.id).filter((id) => !taken.has(id));
  return [...themes, { ...PLAY, ids: rest }].filter((t) => t.ids.length > 0);
})();

export const themeOf = (id: string): SceneTheme | undefined => SCENE_THEMES.find((t) => t.ids.includes(id));

export const verseById = (id: string): Verse | undefined => ALL_ILLUSTRATED.find((v) => v.id === id);

export const allSceneIds = (): readonly string[] => SCENE_THEMES.flatMap((t) => t.ids);
