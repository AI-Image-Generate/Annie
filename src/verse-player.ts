// Plays a list of verses: the reference then the verse, each twice, then the next one.
import { L, getLang, h, tr } from "./core";
import type { Text } from "./core";
import { refreshBar, setBarSource } from "./mini-bar";
import type { BarSource } from "./mini-bar";

export interface PlayItem {
  readonly ref: string;
  readonly text: string;
  /** Recording under public/audio, without ".m4a", when one matches this wording (English and Chinese). */
  readonly audio: string | null;
}

const T = {
  play: L("Play audio", "播放语音", "অডিও চালান"),
  pause: L("Pause", "暂停", "থামান"),
  resume: L("Resume", "继续", "আবার চালান"),
  stop: L("Stop", "停止", "বন্ধ করুন"),
  none: L("There are no verses to play.", "没有可播放的经文。", "চালানোর মতো কোনো পদ নেই।"),
  failed: L("The audio could not be played.", "无法播放语音。", "অডিও চালানো যায়নি।"),
};

const REPEATS = 2;

/** A moment of silence, played inside the first tap so iPhone Safari lets later recordings start by themselves. */
const SILENCE = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

const DURATION = L("Duration", "时长", "সময়");
const DURATIONS: readonly (readonly [number, Text])[] = [
  ...[10, 20, 30, 40, 50].map((n) => [n, L(`${n} min`, `${n} 分钟`, `${n} মিনিট`)] as const),
  ...[1, 2, 3].map((n) => [n * 60, L(`${n} h`, `${n} 小时`, `${n} ঘণ্টা`)] as const),
];

/** The "Duration" drop-down both pages show beside the play button. */
export function durationPicker(current: number, choose: (minutes: number) => void): HTMLElement {
  const select = h("select", { onchange: () => choose(Number(select.value)) },
    ...DURATIONS.map(([minutes, label]) => h("option", { value: String(minutes), selected: minutes === current }, tr(label))));
  return h("label", {}, tr(DURATION), select);
}

export interface VersePlayer {
  /** Buttons and the line saying which verse is being read; keep it and re-attach it after a redraw. */
  readonly element: HTMLElement;
  readonly stop: () => void;
  /** If playing or paused, start again from the top of a freshly made plan, at once. */
  readonly restart: () => void;
  /** Stop for good, when the page is left. */
  readonly dispose: () => void;
}

export interface PlayPlan {
  readonly items: readonly PlayItem[];
  /** Keep going round the list until this long has passed. */
  readonly minutes: number;
}

export function versePlayer(plan: () => PlayPlan): VersePlayer {
  const audio = new Audio();
  let items: readonly PlayItem[] = [];
  let index = 0;
  let repeat = 0;
  let deadline = Infinity;
  let state: "stopped" | "playing" | "paused" = "stopped";
  /** Raised whenever the current reading is abandoned, so its late events are ignored. */
  let token = 0;
  /** What is reading the current verse. */
  let voice: "recording" | "speech" = "recording";
  /** The token of the recording that is actually sounding, to tell an outside pause from our own. */
  let sounding = -1;
  let pausedAt = 0;
  let total = 0;
  /** Held so the browser cannot discard it before it reports that it has finished. */
  let spoken: SpeechSynthesisUtterance | null = null;

  const status = h("p", { class: "note", role: "status" });
  const reading = h("p", { class: "reading" });
  const bar = h("div", { class: "row" });
  const main = h("button", { class: "btn primary", type: "button" });
  const end = h("button", { class: "btn", type: "button" }, `⏹ ${tr(T.stop)}`);

  const clockNow = (): number => (state === "paused" ? pausedAt : Date.now());
  const barSource: BarSource = {
    label: () => status.textContent ?? "",
    playing: () => state === "playing",
    toggle: () => main.click(),
    prev: () => jump(-1),
    next: () => jump(1),
    total: () => total,
    fraction: () => (total === 0 ? 0 : Math.min(1, Math.max(0, 1 - (deadline - clockNow()) / total))),
    remaining: () => Math.max(0, deadline - clockNow()),
    seek: (f) => { deadline = clockNow() + (1 - f) * total; },
  };

  const buttons = (): void => {
    main.textContent = state === "playing" ? `⏸ ${tr(T.pause)}` : state === "paused" ? `▶ ${tr(T.resume)}` : `▶ ${tr(T.play)}`;
    end.hidden = state === "stopped";
    refreshBar();
  };

  const silence = (): void => {
    token += 1;
    audio.pause();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  };

  /** Pause, keeping the time left and, for a recording, the place in the verse. */
  const pause = (): void => {
    state = "paused";
    pausedAt = Date.now();
    if (voice === "recording") audio.pause();
    else silence();
    buttons();
  };

  /** Count the time spent paused out of the chosen duration. */
  const unpause = (): void => {
    if (state === "paused") deadline += Date.now() - pausedAt;
    state = "playing";
    buttons();
  };

  const refused = (error: unknown, mine: number): void => {
    // Only a browser refusing to start counts; a missing recording is handled by onerror.
    if (error instanceof DOMException && error.name === "NotAllowedError" && mine === token) pause();
  };

  const stop = (message = ""): void => {
    setBarSource(null);
    silence();
    state = "stopped";
    status.textContent = message;
    reading.textContent = "";
    buttons();
  };

  const advance = (): void => {
    repeat = 0;
    index += 1;
    if (Date.now() >= deadline) { stop(); return; }
    index %= items.length;
    read();
  };

  /** Go to the verse before or after this one, at once. */
  function jump(by: number): void {
    if (state === "stopped") return;
    unpause();
    repeat = 0;
    index = (index + by + items.length) % items.length;
    read();
  }

  const finished = (): void => {
    repeat += 1;
    if (repeat < REPEATS) read();
    else advance();
  };

  /** The phone's own voice, for wording without a recording. */
  const speak = (item: PlayItem): void => {
    if (!("speechSynthesis" in window)) { stop(tr(T.failed)); return; }
    voice = "speech";
    const mine = token;
    const lang = getLang();
    const utterance = new SpeechSynthesisUtterance(`${item.ref}. ${item.text}`);
    utterance.lang = lang === "zh" ? "zh-CN" : lang === "bn" ? "bn-BD" : "en-GB";
    utterance.rate = 0.85;
    utterance.onend = () => { if (mine === token) window.setTimeout(() => { if (mine === token) finished(); }, 800); };
    utterance.onerror = () => { if (mine === token) stop(tr(T.failed)); };
    spoken = utterance;
    window.speechSynthesis.speak(spoken);
  };

  function read(): void {
    const item = items[index];
    if (item === undefined) { stop(); return; }
    silence();
    const mine = token;
    status.textContent = `${item.ref} (${repeat + 1}/${REPEATS})`;
    reading.textContent = item.text;
    if (state === "playing") bar.scrollIntoView({ block: "start", behavior: "smooth" });
    if (item.audio === null) { speak(item); return; }
    voice = "recording";
    audio.src = `audio/${item.audio}.m4a`;
    audio.onended = () => { if (mine === token) finished(); };
    audio.onerror = () => { if (mine === token) speak(item); };
    audio.play().catch((error: unknown) => refused(error, mine));
  }

  audio.addEventListener("playing", () => { sounding = token; });
  // A call, unplugged headphones or the lock-screen control paused it.
  audio.addEventListener("pause", () => {
    if (state === "playing" && sounding === token && audio.paused && !audio.ended) pause();
  });
  // A locked phone can silence its own voice without saying so; offer Resume on return.
  const returned = (): void => {
    if (!main.isConnected) return;
    if (document.visibilityState === "visible" && state === "playing" && voice === "speech" && !window.speechSynthesis.speaking) pause();
  };
  document.addEventListener("visibilitychange", returned);

  main.addEventListener("click", () => {
    if (state === "playing") { pause(); return; }
    if (state === "stopped") {
      const next = plan();
      items = next.items;
      if (items.length === 0) { stop(tr(T.none)); return; }
      index = 0;
      repeat = 0;
      total = next.minutes * 60_000;
      deadline = Date.now() + total;
      // iPhone Safari only allows what a tap has started, so start both readers now.
      if ("speechSynthesis" in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
      if (items[0]?.audio === null) {
        audio.src = SILENCE;
        void audio.play().catch(() => undefined);
      }
      state = "playing";
      setBarSource(barSource);
      buttons();
      read();
      return;
    }
    unpause();
    if (voice === "recording" && !audio.ended) {
      const mine = token;
      audio.play().catch((error: unknown) => refused(error, mine));
    } else read();
  });
  end.addEventListener("click", () => stop());
  bar.append(main, end);
  buttons();

  return {
    element: h("div", { class: "verse-player" }, bar, status, reading),
    stop: () => stop(),
    restart: () => {
      if (state === "stopped") return;
      const next = plan();
      if (next.items.length === 0) { stop(tr(T.none)); return; }
      items = next.items;
      index = 0;
      repeat = 0;
      total = next.minutes * 60_000;
      deadline = Date.now() + total;
      state = "playing";
      buttons();
      read();
    },
    dispose: () => { document.removeEventListener("visibilitychange", returned); stop(); },
  };
}
