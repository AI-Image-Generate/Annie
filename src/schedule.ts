/**
 * Scripture Memory review timing, following Anki's default (SM-2 style) scheduler:
 * learning steps of 1 and 10 minutes, graduating to 1 day (Easy: 4 days), starting ease
 * 2.5, Hard x1.2, Good x ease, Easy x ease x 1.3, ease -0.20 on Again / -0.15 on Hard /
 * +0.15 on Easy (never below 1.3), and a 10-minute relearning step after Again.
 * Anki's random fuzz and overdue bonus are left out so the buttons always show the exact delay.
 */
export const MINUTE = 60_000;
export const DAY = 1440 * MINUTE;
export const MAX_INTERVAL = 365 * DAY;
export const RATINGS = ["again", "hard", "good", "easy"] as const;
export type Rating = typeof RATINGS[number];

/** One verse's saved review. Only `due` and `interval` exist on older saves; those restart as new verses. */
export interface Review {
  /** When the verse is next due (ms since 1970). */
  readonly due: number;
  /** The current delay in ms: the learning step while learning, the review gap once graduated. */
  readonly interval: number;
  /** Ease factor (Anki default 2.5). Missing on older saves. */
  readonly ease?: number;
  /** Index of the learning step the verse is on; missing once it is a graduated review. */
  readonly learn?: number;
  /** True when relearning after Again on a graduated verse. */
  readonly relearn?: boolean;
  /** Review gap (ms) to return to when relearning is finished. */
  readonly resume?: number;
}

export const START_EASE = 2.5;
export const MIN_EASE = 1.3;
const MAX_EASE = 10;
const LEARN_STEPS = [1 * MINUTE, 10 * MINUTE];
const RELEARN_STEPS = [10 * MINUTE];
const GRADUATING = 1 * DAY;
const EASY_INTERVAL = 4 * DAY;
const EASY_BONUS = 1.3;
const HARD_FACTOR = 1.2;
const EASE_AGAIN = 0.2;
const EASE_HARD = 0.15;
const EASE_EASY = 0.15;

const capped = (ms: number): number => Math.min(MAX_INTERVAL, ms);
const clampEase = (ease: number): number => Math.min(MAX_EASE, Math.max(MIN_EASE, ease));

/** Optional fields are valid only in the shapes this scheduler writes. */
export function validReview(value: Record<string, unknown>): Review | null {
  const { due, interval, ease, learn, relearn, resume } = value;
  if (typeof due !== "number" || !Number.isFinite(due) || due < 0 || due > 8.64e15) return null;
  if (typeof interval !== "number" || !Number.isFinite(interval) || interval < MINUTE || interval > MAX_INTERVAL) return null;
  if (ease === undefined) return { due, interval }; // older save: restarts as a new verse
  if (typeof ease !== "number" || !Number.isFinite(ease) || ease < MIN_EASE || ease > MAX_EASE) return null;
  if (learn === undefined) return { due, interval, ease };
  if (typeof learn !== "number" || !Number.isInteger(learn) || learn < 0 || learn >= LEARN_STEPS.length) return null;
  if (relearn !== true) return { due, interval, ease, learn };
  if (typeof resume !== "number" || !Number.isFinite(resume) || resume < DAY || resume > MAX_INTERVAL) return null;
  return { due, interval, ease, learn, relearn: true, resume };
}

/** Older saves had no ease: make them due within a day so they restart as new verses. */
export function restartOlder(review: Review, now: number): Review {
  return review.ease === undefined && review.due > now + DAY ? { ...review, due: now + DAY } : review;
}

function learning(
  rating: Rating, step: number, relearn: boolean, ease: number, resume: number, now: number,
): Review {
  const steps = relearn ? RELEARN_STEPS : LEARN_STEPS;
  const at = (index: number, delay: number): Review =>
    relearn ? { due: now + delay, interval: delay, ease, learn: index, relearn: true, resume }
      : { due: now + delay, interval: delay, ease, learn: index };
  const graduate = (gap: number): Review => {
    const interval = capped(gap);
    return { due: now + interval, interval, ease };
  };
  switch (rating) {
    case "again": return at(0, steps[0] ?? MINUTE);
    case "hard": {
      const delay = step === 0 && steps.length > 1
        ? ((steps[0] ?? MINUTE) + (steps[1] ?? MINUTE)) / 2
        : (steps[step] ?? MINUTE) * 1.5;
      return at(step, delay);
    }
    case "good": {
      const next = steps[step + 1];
      return next === undefined ? graduate(relearn ? resume : GRADUATING) : at(step + 1, next);
    }
    case "easy": return graduate(relearn ? resume + DAY : EASY_INTERVAL);
  }
}

/** The review a verse gets when `previous` (or nothing, for a new verse) is rated at `now`. */
export function schedule(rating: Rating, previous: Review | undefined, now: number): Review {
  if (previous === undefined || previous.ease === undefined) {
    return learning(rating, 0, false, START_EASE, 0, now);
  }
  const ease = previous.ease;
  if (previous.learn !== undefined) {
    return learning(rating, previous.learn, previous.relearn === true, ease, previous.resume ?? GRADUATING, now);
  }
  const days = Math.max(1, Math.round(previous.interval / DAY));
  if (rating === "again") {
    const delay = RELEARN_STEPS[0] ?? 10 * MINUTE;
    return { due: now + delay, interval: delay, ease: clampEase(ease - EASE_AGAIN), learn: 0, relearn: true, resume: DAY };
  }
  const hard = Math.max(days + 1, Math.round(days * HARD_FACTOR));
  const good = Math.max(hard + 1, Math.round(days * ease));
  const easy = Math.max(good + 1, Math.round(days * ease * EASY_BONUS));
  const chosen = rating === "hard" ? hard : rating === "good" ? good : easy;
  const nextEase = rating === "hard" ? ease - EASE_HARD : rating === "easy" ? ease + EASE_EASY : ease;
  const interval = capped(chosen * DAY);
  return { due: now + interval, interval, ease: clampEase(nextEase) };
}
