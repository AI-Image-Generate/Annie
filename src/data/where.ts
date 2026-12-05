import { L } from "../core";
import type { Art, Text } from "../core";

export interface Option {
  readonly id: string;
  readonly name: Text;
  readonly phrase: Text;
  readonly emoji: string;
  readonly hue: number;
}

export const PLACES: readonly Option[] = [
  { id: "beach", emoji: "🏖️", hue: 195, name: L("Beach", "海滩", "সৈকত"), phrase: L("at the beach", "在海滩", "সমুদ্রসৈকতে") },
  { id: "sea", emoji: "🌊", hue: 210, name: L("In the sea", "大海里", "সাগরে"), phrase: L("swimming in the sea", "在海里游泳", "সাগরে সাঁতার কাটছে") },
  { id: "yacht", emoji: "⛵", hue: 220, name: L("Yacht", "游艇", "ইয়ট"), phrase: L("on a yacht", "在游艇上", "ইয়টে") },
  { id: "park", emoji: "🌳", hue: 120, name: L("Park", "公园", "পার্ক"), phrase: L("in the park", "在公园里", "পার্কে") },
  { id: "church", emoji: "⛪", hue: 40, name: L("Church", "教会", "গির্জা"), phrase: L("at church", "在教会", "গির্জায়") },
];

export const OUTFITS: readonly Option[] = [
  { id: "casual", emoji: "👕", hue: 170, name: L("Casual", "休闲装", "সাধারণ"), phrase: L("in casual clothes", "穿着休闲装", "সাধারণ পোশাকে") },
  { id: "dress", emoji: "👗", hue: 330, name: L("Summer dress", "夏日连衣裙", "গ্রীষ্মের পোশাক"), phrase: L("in a summer dress", "穿着夏日连衣裙", "গ্রীষ্মের পোশাকে") },
  { id: "swim", emoji: "🩱", hue: 190, name: L("Swimwear", "泳衣", "সাঁতারের পোশাক"), phrase: L("in swimwear", "穿着泳衣", "সাঁতারের পোশাকে") },
];

export const WEATHERS: readonly Option[] = [
  { id: "sunny", emoji: "☀️", hue: 45, name: L("Sunny", "晴天", "রোদেলা"), phrase: L("It's a sunny day!", "天气晴朗!", "আজ রোদেলা দিন!") },
  { id: "cloudy", emoji: "☁️", hue: 215, name: L("Cloudy", "多云", "মেঘলা"), phrase: L("It's cloudy, but she is still smiling.", "天空多云,但她依然微笑。", "আকাশ মেঘলা, তবুও সে হাসছে।") },
  { id: "rainy", emoji: "🌧️", hue: 230, name: L("Rainy", "下雨", "বৃষ্টি"), phrase: L("It's raining. Splash!", "下雨了,啪嗒!", "বৃষ্টি পড়ছে, ছপ ছপ!") },
];

const SWIM_PLACES: readonly string[] = ["beach", "sea", "yacht"];

/** Swimwear only at the water; the sea only in swimwear. */
export function isAllowed(placeId: string, outfitId: string): boolean {
  if (outfitId === "swim") return SWIM_PLACES.includes(placeId);
  return placeId !== "sea";
}

export const whereImage = (placeId: string, outfitId: string, weatherId: string): string =>
  `where-${placeId}-${outfitId}-${weatherId}`;

export function whereArt(placeId: string): Art {
  const place = PLACES.find((p) => p.id === placeId);
  return { emoji: place?.emoji ?? "🌞", hue: place?.hue ?? 200 };
}

export function whereCaption(place: Option, outfit: Option, weather: Option): Text {
  const pick = (lang: "en" | "zh" | "bn"): string => {
    if (lang === "en") return `Annie is ${place.phrase.en}, ${outfit.phrase.en}. ${weather.phrase.en}`;
    if (lang === "zh") return `安妮${place.phrase.zh},${outfit.phrase.zh}。${weather.phrase.zh}`;
    return `অ্যানি ${place.phrase.bn}, ${outfit.phrase.bn}। ${weather.phrase.bn}`;
  };
  return { en: pick("en"), zh: pick("zh"), bn: pick("bn") };
}

/** Every valid combination, used for the picture list and the memory game. */
export function allCombos(): readonly { place: string; outfit: string; weather: string }[] {
  const out: { place: string; outfit: string; weather: string }[] = [];
  for (const p of PLACES)
    for (const o of OUTFITS)
      for (const w of WEATHERS) if (isAllowed(p.id, o.id)) out.push({ place: p.id, outfit: o.id, weather: w.id });
  return out;
}
