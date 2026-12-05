import { fill, getLang, h, loadStored, parseStringArray, pic, saveStored, tr } from "../core";
import type { Child } from "../core";
import { u } from "../ui-text";
import { STORIES } from "../data/stories";
import type { Story } from "../data/stories";
import { VERSES, verseOfDay } from "../data/verses";
import type { Verse } from "../data/verses";
import { SEQUENCES, slideImage } from "../data/songs";
import type { Sequence } from "../data/songs";
import type { View } from "../view";

// ---------- Choose-your-path stories ----------

export const storiesView: View = (root, param) => {
  const story = STORIES.find((s) => s.id === param);
  if (story === undefined) {
    root.append(
      h("h2", {}, u("nav_stories")),
      h("p", { class: "lead" }, u("stories_intro")),
      h(
        "div",
        { class: "story-list" },
        ...STORIES.map((s) =>
          h(
            "a",
            { class: "card story-card", href: `#/stories/${s.id}`, style: `--hue:${s.hue}` },
            h("span", { class: "tile-emoji", "aria-hidden": "true" }, s.emoji),
            h("strong", {}, tr(s.title)),
            h("span", {}, tr(s.blurb)),
            h("small", {}, s.ref),
          ),
        ),
      ),
    );
    return undefined;
  }
  playStory(root, story);
  return undefined;
};

function playStory(root: HTMLElement, story: Story): void {
  let sceneId = story.start;
  let step = 1;

  const draw = (): void => {
    const scene = story.scenes.find((s) => s.id === sceneId);
    if (scene === undefined) return;
    const ended = scene.choices.length === 0;
    const kids: Child[] = [
      h("a", { class: "back", href: "#/stories" }, `← ${u("nav_stories")}`),
      h("h2", {}, tr(story.title)),
      h(
        "div",
        { class: "story-stage" },
        h("figure", { class: "stage" }, pic(`story-${story.id}-${scene.id}`, tr(scene.text), { emoji: story.emoji, hue: story.hue })),
        h(
          "div",
          { class: "card story-text" },
          h("small", {}, ended ? "★" : `${u("step")} ${step}`),
          h("p", { class: "story-line" }, tr(scene.text)),
          scene.lesson !== undefined && h("div", { class: "lesson" }, h("strong", {}, u("lesson")), h("p", {}, tr(scene.lesson))),
          ...scene.choices.map((c) =>
            h(
              "button",
              {
                class: "btn choice",
                type: "button",
                onclick: () => {
                  sceneId = c.to;
                  step += 1;
                  draw();
                  root.scrollIntoView({ behavior: "smooth", block: "start" });
                },
              },
              tr(c.label),
            ),
          ),
          ended &&
            h(
              "div",
              { class: "row" },
              h(
                "button",
                {
                  class: "btn primary",
                  type: "button",
                  onclick: () => {
                    sceneId = story.start;
                    step = 1;
                    draw();
                  },
                },
                `↺ ${u("play_again")}`,
              ),
              h("a", { class: "btn", href: "#/stories" }, u("other_story")),
            ),
        ),
      ),
    ];
    fill(root, kids);
  };
  draw();
}

// ---------- Daily verse ----------

const FAV_KEY = "annie.favourites";

export const dailyView: View = (root) => {
  let favourites = new Set(loadStored<string[]>(FAV_KEY, parseStringArray, []));
  let shown: Verse = verseOfDay(new Date());
  let message = "";

  const draw = (): void => {
    const isFav = favourites.has(shown.id);
    const kids: Child[] = [
      h("h2", {}, u("nav_daily")),
      h(
        "div",
        { class: "daily" },
        h("figure", { class: "stage" }, pic(`verse-${shown.id}`, shown.ref, shown)),
        h(
          "div",
          { class: "card verse-card" },
          h("small", {}, shown.id === verseOfDay(new Date()).id ? u("verse_today") : shown.ref),
          h("blockquote", {}, tr(shown.text)),
          h("cite", {}, shown.ref),
          h("p", { class: "thought" }, `🌟 ${tr(shown.thought)}`),
          h(
            "div",
            { class: "row" },
            h(
              "button",
              {
                class: `btn${isFav ? " on" : ""}`,
                type: "button",
                onclick: () => {
                  favourites = new Set(favourites);
                  if (isFav) favourites.delete(shown.id);
                  else favourites.add(shown.id);
                  saveStored(FAV_KEY, [...favourites]);
                  draw();
                },
              },
              isFav ? `♥ ${u("favourited")}` : `♡ ${u("favourite")}`,
            ),
            h(
              "button",
              {
                class: "btn",
                type: "button",
                onclick: () => {
                  void share(shown).then((m) => {
                    message = m;
                    draw();
                  });
                },
              },
              `↗ ${u("share")}`,
            ),
          ),
          h("p", { class: "status", role: "status" }, message),
        ),
      ),
      h("h3", {}, u("archive")),
      h(
        "div",
        { class: "archive" },
        ...VERSES.map((v) =>
          h(
            "button",
            {
              class: `mini${v.id === shown.id ? " on" : ""}`,
              type: "button",
              style: `--hue:${v.hue}`,
              onclick: () => {
                shown = v;
                message = "";
                draw();
              },
            },
            h("span", { "aria-hidden": "true" }, favourites.has(v.id) ? "♥" : v.emoji),
            h("small", {}, v.ref),
          ),
        ),
      ),
    ];
    fill(root, kids);
  };
  draw();
  return undefined;
};

async function share(verse: Verse): Promise<string> {
  const text = `“${tr(verse.text)}” — ${verse.ref}`;
  try {
    if (typeof navigator.share === "function") {
      await navigator.share({ title: u("siteName"), text });
      return "";
    }
    await navigator.clipboard.writeText(text);
    return u("copied");
  } catch {
    return ""; // the visitor cancelled sharing
  }
}

// ---------- Songs and readings ----------

export const songsView: View = (root, param) => {
  const seq = SEQUENCES.find((s) => s.id === param);
  if (seq === undefined) {
    root.append(
      h("h2", {}, u("nav_songs")),
      h(
        "div",
        { class: "story-list" },
        ...SEQUENCES.map((s) =>
          h(
            "a",
            { class: "card story-card", href: `#/songs/${s.id}`, style: `--hue:${s.hue}` },
            h("span", { class: "tile-emoji", "aria-hidden": "true" }, s.emoji),
            h("strong", {}, tr(s.title)),
            h("span", {}, tr(s.kind)),
          ),
        ),
      ),
    );
    return undefined;
  }
  return player(root, seq);
};

function player(root: HTMLElement, seq: Sequence): () => void {
  let index = 0;
  let elapsed = 0;
  let playing = false;
  let audio: HTMLAudioElement | undefined;
  // undefined = not known yet, true = a recording is playing, false = no recording: read the words aloud
  let recording: boolean | undefined;
  const TICK = 100;

  const stopVoice = (): void => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  };
  const speak = (text: string): void => {
    if (!("speechSynthesis" in window) || recording === true) return;
    stopVoice();
    const lang = getLang();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === "zh" ? "zh-CN" : lang === "bn" ? "bn-BD" : "en-GB";
    utterance.rate = 0.85;
    window.speechSynthesis.speak(utterance);
  };

  const stage = h("figure", { class: "stage" });
  const line = h("p", { class: "story-line" });
  const bar = h("div", { class: "bar-fill" });
  const toggle = h("button", { class: "btn primary", type: "button" });

  const show = (): void => {
    const slide = seq.slides[index];
    if (slide === undefined) return;
    stage.replaceChildren(pic(slideImage(seq, index), tr(slide.lines), seq));
    line.textContent = tr(slide.lines);
    toggle.textContent = playing ? `⏸ ${u("pause")}` : `▶ ${u("play")}`;
    if (playing) speak(tr(slide.lines));
  };

  const total = seq.slides.reduce((sum, s) => sum + s.seconds, 0);
  const secondsBefore = (i: number): number => seq.slides.slice(0, i).reduce((sum, s) => sum + s.seconds, 0);

  const timer = window.setInterval(() => {
    if (!playing) return;
    elapsed += TICK / 1000;
    const slide = seq.slides[index];
    if (slide === undefined) return;
    if (elapsed >= slide.seconds) {
      elapsed = 0;
      if (index + 1 >= seq.slides.length) {
        playing = false;
        audio?.pause();
        stopVoice();
      } else {
        index += 1;
      }
      show();
    }
    bar.style.width = `${((secondsBefore(index) + elapsed) / total) * 100}%`;
  }, TICK);

  const ensureAudio = (): HTMLAudioElement => {
    if (audio === undefined) {
      audio = new Audio(`${import.meta.env.BASE_URL}audio/${seq.id}.mp3`);
      audio.addEventListener("playing", () => {
        recording = true;
        stopVoice();
      });
      audio.addEventListener("error", () => {
        audio = undefined; // no recording yet: the words are read aloud instead
        recording = false;
      });
    }
    return audio;
  };

  toggle.addEventListener("click", () => {
    playing = !playing;
    if (playing && index === seq.slides.length - 1 && elapsed === 0 && bar.style.width === "100%") {
      index = 0;
    }
    if (playing) void ensureAudio().play().catch(() => undefined);
    else {
      audio?.pause();
      stopVoice();
    }
    show();
  });

  const restart = h("button", {
    class: "btn",
    type: "button",
    onclick: () => {
      index = 0;
      elapsed = 0;
      bar.style.width = "0%";
      if (audio !== undefined) audio.currentTime = 0;
      stopVoice();
      show();
    },
  }, `↺ ${u("restart")}`);

  root.append(
    h("a", { class: "back", href: "#/songs" }, `← ${u("nav_songs")}`),
    h("h2", {}, tr(seq.title)),
    h("div", { class: "story-stage" }, stage, h("div", { class: "card story-text" }, line, h("div", { class: "bar" }, bar), h("div", { class: "row" }, toggle, restart))),
  );
  show();
  return () => {
    window.clearInterval(timer);
    audio?.pause();
    stopVoice();
  };
}
