/** Existing Annie pictures, each with words that make it a good match for a verse. */
interface Candidate {
  readonly picture: string;
  readonly words: readonly string[];
}

const CANDIDATES: readonly Candidate[] = [
  { picture: "ps118-24", words: ["day", "morning", "rejoice", "glad", "joy", "sun", "dawn", "praise", "sing", "thanks"] },
  { picture: "ps23-1", words: ["shepherd", "sheep", "lamb", "pasture", "waters", "valley", "rod", "staff", "lack", "want", "guide"] },
  { picture: "josh1-9", words: ["strong", "courageous", "courage", "afraid", "fear", "discouraged", "brave", "dismayed", "terrified"] },
  { picture: "ps107-29", words: ["storm", "waves", "wind", "calm", "hushed", "stilled", "sea", "ocean", "ship", "boat", "sail"] },
  { picture: "matt11-28", words: ["rest", "weary", "burdened", "tired", "labor", "heavy", "peace", "refuge", "comfort"] },
  { picture: "prov3-5", words: ["trust", "understanding", "paths", "straight", "wisdom", "wise", "direct", "acknowledge", "heart", "way"] },
  { picture: "luke6-31", words: ["others", "neighbor", "kind", "forgive", "mercy", "mercies", "give", "enemies", "treat", "share", "friend"] },
  { picture: "1john4-19", words: ["love", "loved", "loves", "beloved", "compassion", "dear"] },
  { picture: "ps139-14", words: ["made", "created", "wonderfully", "knit", "formed", "womb", "works", "known", "fearfully", "image"] },
  { picture: "matt5-16", words: ["light", "shine", "lamp", "salt", "deeds", "works", "hill", "glorify", "bushel"] },
  { picture: "quiz-ark", words: ["noah", "ark", "flood", "rainbow", "covenant", "animals", "rain", "promise", "dove"] },
  { picture: "quiz-jonah", words: ["jonah", "fish", "nineveh", "repent", "repented", "swallowed"] },
  { picture: "quiz-loaves", words: ["bread", "loaves", "fish", "hungry", "hunger", "feed", "manna", "food", "eat", "eaten", "satisfied", "thousand"] },
  { picture: "quiz-samaritan", words: ["samaritan", "robbers", "wounded", "inn", "innkeeper", "road", "passed"] },
  { picture: "quiz-storm", words: ["disciples", "galilee", "boat", "storm", "waves", "perish", "master", "rebuked"] },
  { picture: "quiz-zacchaeus", words: ["zacchaeus", "tax", "sycamore", "tree", "salvation", "lost", "climb", "seek", "sought"] },
  { picture: "song-jesus-loves-me-1", words: ["children", "child", "little", "kingdom", "bless", "blessed", "babes", "young"] },
  { picture: "where-church-dress-sunny", words: ["church", "worship", "temple", "assembly", "pray", "prayer", "gather", "house", "altar", "sanctuary", "congregation", "praise"] },
  { picture: "where-park-casual-sunny", words: ["garden", "field", "flowers", "flower", "trees", "tree", "grass", "lilies", "birds", "earth", "creation", "seed", "sower", "harvest", "fruit", "vine"] },
  { picture: "where-beach-casual-sunny", words: ["shore", "sand", "beach", "fishermen", "net", "nets", "tide", "coast"] },
  { picture: "where-sea-swim-sunny", words: ["sea", "waters", "water", "deep", "river", "baptized", "swim", "ocean"] },
  { picture: "where-yacht-casual-sunny", words: ["ship", "ships", "sail", "voyage", "boat", "harbor", "anchor", "journey", "travel"] },
];

/** Calm, general pictures used when no word matches at all. */
const GENERAL = ["ps118-24", "ps23-1", "matt5-16", "1john4-19", "ps139-14", "matt11-28"] as const;

export const CLOSEST_PICTURE_NAMES: readonly string[] = [...new Set([...CANDIDATES.map((c) => c.picture), ...GENERAL])];

const tokens = (text: string): string[] => text.toLowerCase().match(/[a-z]+/g) ?? [];

/** The existing picture whose words best match the English wording (and reference) of a verse. */
export function closestPicture(englishText: string, ref: string): string {
  const counts = new Map<string, number>();
  for (const word of tokens(englishText)) counts.set(word, (counts.get(word) ?? 0) + 1);
  for (const word of tokens(ref)) counts.set(word, (counts.get(word) ?? 0) + 1);
  let best = "";
  let bestScore = 0;
  for (const candidate of CANDIDATES) {
    let score = 0;
    for (const word of candidate.words) score += counts.get(word) ?? 0;
    if (score > bestScore) {
      best = candidate.picture;
      bestScore = score;
    }
  }
  if (bestScore > 0) return best;
  let hash = 0;
  for (const ch of ref) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return GENERAL[hash % GENERAL.length] ?? "ps118-24";
}
