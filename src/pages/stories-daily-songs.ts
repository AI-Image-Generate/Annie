import { L, fill, getLang, h, pic, tr } from "../core";
import type { Child, Text } from "../core";
import { closestPicture } from "../data/closest-picture";
import { allSceneIds } from "../data/scenes";
import { u } from "../ui-text";
import { STORIES } from "../data/stories";
import type { Story } from "../data/stories";
import { bookName, findBook, localizedRef } from "../bible";
import { durationPicker, versePlayer } from "../verse-player";
import { bookOfVerse, playItem } from "../data/play-item";
import { unhideVerse } from "../memory-sync";
import { allVerses, completeCustom, inBibleOrder, verseOfDay } from "../data/all-verses";
import type { Verse } from "../data/verses";
import { SEQUENCES, slideImage } from "../data/songs";
import type { Sequence } from "../data/songs";
import { accountFavourites } from "../favourites";
import type { View } from "../view";
import { noteSections } from "../verse-notes";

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
            pic(`story-${s.id}-${s.start}`, tr(s.title), { emoji: s.emoji, hue: s.hue }, "story-cover"),
            h("strong", {}, `${s.emoji} ${tr(s.title)}`),
            h("span", {}, tr(s.blurb)),
            h("small", {}, localizedRef(s.ref)),
          ),
        ),
      ),
    );
    return undefined;
  }
  playStory(root, story);
  return undefined;
};

/** A verse picture that suits how this story ended, for the card maker. */
function storyCardPicture(story: Story, scene: { readonly text: Text; readonly lesson?: Text }): string {
  const found = closestPicture(`${scene.lesson?.en ?? ""} ${scene.text.en}`, story.ref);
  return allSceneIds().includes(found) ? found : "ps118-24";
}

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
              h("a", { class: "btn", href: `#/cards/${storyCardPicture(story, scene)}` }, `💌 ${u("story_card")}`),
            ),
        ),
      ),
    ];
    fill(root, kids);
  };
  draw();
}

// ---------- Daily verse ----------

const START_FROM = L("Start from book", "从哪卷书开始", "কোন পুস্তক থেকে শুরু");

export const dailyView: View = (root) => {
  const favourites = accountFavourites();
  let shown: Verse = verseOfDay(new Date());
  let message = "";
  let archiveOpen = false;
  let mounted = true;
  let playMinutes = 10;
  let playBook = "";
  const player = versePlayer(() => {
    const list = inBibleOrder(allVerses());
    const from = Math.max(0, list.findIndex((v) => bookOfVerse(v.id) === playBook));
    return { items: [...list.slice(from), ...list.slice(0, from)].map(playItem), minutes: playMinutes };
  });

  const draw = (): void => {
    if (!mounted) return;
    const isFav = favourites?.has(shown.id) ?? false;
    const verses = inBibleOrder(allVerses());
    const saved = verses.filter((verse) => favourites?.has(verse.id));
    const selectVerse = (verse: Verse): void => {
      shown = verse;
      message = "";
      draw();
      root.querySelector<HTMLElement>(".verse-card cite")?.focus();
    };
    const listed = [...new Set(verses.map((v) => bookOfVerse(v.id)))];
    if (!listed.includes(playBook)) playBook = listed[0] ?? "";
    const length = durationPicker(playMinutes, (minutes) => { playMinutes = minutes; player.stop(); });
    const start = h("select", { onchange: () => { playBook = start.value; player.restart(); } },
      ...listed.map((code) => {
        const book = findBook(code);
        return h("option", { value: code, selected: code === playBook }, book ? bookName(book) : code);
      }));
    const playControls = h("div", { class: "play-controls" },
      h("div", { class: "row" },
        length,
        h("label", {}, tr(START_FROM), start)),
      player.element);
    /** The full list stays closed until clicked, and stays open while a verse is picked from it. */
    const archiveList = (list: HTMLElement): HTMLElement => {
      const details = h("details", { class: "card editable-table", open: archiveOpen },
        h("summary", {}, `${u("archive")} (${verses.length})`), playControls, list);
      details.addEventListener("toggle", () => { if (details.isConnected) archiveOpen = details.open; });
      return details;
    };
    const kids: Child[] = [
      h("h2", {}, u("nav_daily")),
      h(
        "div",
        { class: "daily" },
        h("figure", { class: "stage" }, pic(shown.picture ?? shown.id, shown.ref, shown)),
        h(
          "div",
          { class: "card verse-card" },
          h("small", {}, shown.id === verseOfDay(new Date()).id ? u("verse_today") : shown.ref),
          h("blockquote", {}, tr(shown.text)),
          h("cite", { tabindex: -1 }, shown.ref),
          tr(shown.thought) === "" ? null : h("p", { class: "thought" }, `🌟 ${tr(shown.thought)}`),
          h(
            "div",
            { class: "row" },
            h(
              "button",
              {
                class: `btn${isFav ? " on" : ""}`,
                type: "button",
                disabled: favourites === null,
                "aria-pressed": String(isFav),
                onclick: () => {
                  favourites?.toggle(shown.id);
                  if (favourites?.has(shown.id) === true) unhideVerse(shown.id);
                },
              },
              isFav ? `♥ ${u("favourited")}` : `♡ ${u("save_favourite")}`,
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
            h("a", { class: "btn", href: `#/memory/${shown.id}` }, u("nav_memory")),
          ),
          h("p", { class: "status", role: "status" }, message),
          favourites?.offline === true && h("p", { class: "note", role: "status" }, u("favourites_waiting")),
        ),
      ),
      noteSections(shown.id, "h3"),
      h("section", { "aria-labelledby": "saved-verses" },
        h("h3", { id: "saved-verses" }, u("saved_verses")),
        saved.length === 0
          ? h("p", { class: "note" }, u("saved_verses_empty"))
          : h("div", { class: "archive" }, ...saved.map((verse) =>
              h("button", { class: "mini", type: "button", onclick: () => selectVerse(verse) },
                h("span", { "aria-hidden": "true" }, "♥"), h("small", {}, verse.ref)))),
        h("a", { class: "btn", href: "#/memory" }, u("review_favourites")),
      ),
      archiveList(
        h(
          "div",
          { class: "archive" },

          ...verses.map((v) =>
            h(
              "button",
              {
                class: `mini${v.id === shown.id ? " on" : ""}`,
                type: "button",
                style: `--hue:${v.hue}`,
                onclick: () => selectVerse(v),
              },
              h("span", { "aria-hidden": "true" }, favourites?.has(v.id) ? "♥" : v.emoji),
              h("small", {}, v.ref),
            ),
          ),
        ),
      ),
    ];
    fill(root, kids);
  };
  draw();
  void completeCustom().then((changed) => { if (changed) draw(); });
  const stop = favourites?.listen(draw);
  const refresh = (): void => favourites?.refresh();
  window.addEventListener("online", refresh);
  window.addEventListener("focus", refresh);
  refresh();
  return () => {
    mounted = false;
    player.dispose();
    stop?.();
    window.removeEventListener("online", refresh);
    window.removeEventListener("focus", refresh);
  };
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

interface Hymn {
  readonly title: string;
  readonly pictures: readonly { readonly image: string; readonly alt: string }[];
  readonly cues: readonly { readonly seconds: number; readonly picture: number }[];
  readonly lyrics: readonly { readonly seconds: number; readonly lines: readonly [string, string] }[];
}

// Cue points are specific to the recordings in public/audio. Times mark sung phrases.
const ENGLISH_HYMNS: Readonly<Record<string, Hymn>> = {
  psalm23: {
    title: "The Lord’s My Shepherd (Psalm 23 hymn)",
    pictures: [
      { image: "song-psalm23-1", alt: "Annie sits among sheep in a green meadow." },
      { image: "song-psalm23-2", alt: "Annie rests beside quiet water." },
      { image: "song-psalm23-3", alt: "Annie walks along a sunny path." },
      { image: "song-psalm23-4", alt: "Annie carries a lantern through a dark valley." },
      { image: "story-zacchaeus-end_good", alt: "Annie and friends share a meal around a table." },
      { image: "song-psalm23-5", alt: "Annie opens the door of a welcoming home." },
    ],
    cues: [
      { seconds: 0, picture: 0 },
      { seconds: 36, picture: 1 },
      { seconds: 44, picture: 2 },
      { seconds: 72, picture: 3 },
      { seconds: 102, picture: 4 },
      { seconds: 126, picture: 5 },
    ],
    lyrics: [
      { seconds: 16, lines: ["The Lord’s my shepherd, I’ll not want.", "He makes me down to lie"] },
      { seconds: 30, lines: ["In pastures green; he leadeth me", "The quiet waters by."] },
      { seconds: 44, lines: ["My soul he doth restore again,", "And me to walk doth make"] },
      { seconds: 58, lines: ["Within the paths of righteousness,", "E’en for his own name’s sake."] },
      { seconds: 72, lines: ["Yea, though I walk in death’s dark vale,", "Yet will I fear none ill;"] },
      { seconds: 86, lines: ["For thou art with me, and thy rod", "And staff me comfort still."] },
      { seconds: 102, lines: ["My table thou hast furnished", "In presence of my foes;"] },
      { seconds: 115, lines: ["My head thou dost with oil anoint,", "And my cup overflows."] },
      { seconds: 129, lines: ["Goodness and mercy all my life", "Shall surely follow me;"] },
      { seconds: 144, lines: ["And in God’s house forevermore", "My dwelling place shall be."] },
    ],
  },
  "jesus-loves-me": {
    title: "Jesus Loves Me",
    pictures: [
      { image: "song-jesus-loves-me-1", alt: "Annie holds an open Bible." },
      { image: "song-jesus-loves-me-2", alt: "Annie holds hands with smiling children." },
      { image: "song-jesus-loves-me-3", alt: "Annie dances with her arms open." },
      { image: "song-jesus-loves-me-4", alt: "Annie hugs the Bible to her chest." },
    ],
    cues: [
      { seconds: 0, picture: 0 },
      { seconds: 19, picture: 1 },
      { seconds: 29, picture: 2 },
      { seconds: 42, picture: 3 },
      { seconds: 48, picture: 0 },
      { seconds: 67, picture: 2 },
      { seconds: 80, picture: 3 },
    ],
    lyrics: [
      { seconds: 10, lines: ["Jesus loves me! This I know,", "For the Bible tells me so."] },
      { seconds: 19, lines: ["Little ones to him belong;", "They are weak, but he is strong."] },
      { seconds: 29, lines: ["Yes, Jesus loves me!", "Yes, Jesus loves me!"] },
      { seconds: 38.5, lines: ["Yes, Jesus loves me!", "The Bible tells me so."] },
      { seconds: 48, lines: ["Jesus loves me! He who died,", "Heaven’s gate to open wide;"] },
      { seconds: 57, lines: ["He will wash away my sin,", "Let his little child come in."] },
      { seconds: 67, lines: ["Yes, Jesus loves me!", "Yes, Jesus loves me!"] },
      { seconds: 76.5, lines: ["Yes, Jesus loves me!", "The Bible tells me so."] },
    ],
  },
};

export const songsView: View = (root, param) => {
  const english = getLang() === "en";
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
            h("strong", {}, (english ? ENGLISH_HYMNS[s.id]?.title : undefined) ?? tr(s.title)),
            h("span", {}, english && ENGLISH_HYMNS[s.id] !== undefined ? "Sung recording" : tr(s.kind)),
          ),
        ),
      ),
    );
    return undefined;
  }
  const hymn = english ? ENGLISH_HYMNS[seq.id] : undefined;
  if (hymn !== undefined) return recordingPlayer(root, seq, hymn);
  return player(root, seq);
};

function recordingPlayer(root: HTMLElement, seq: Sequence, hymn: Hymn): () => void {
  const listeners = new AbortController();
  const events = { signal: listeners.signal };
  const audio = h("audio", {
    class: "hymn-audio",
    controls: true,
    preload: "metadata",
    src: `${import.meta.env.BASE_URL}audio/${seq.id}.mp3`,
    "aria-label": hymn.title,
  });
  const stage = h("figure", { class: "stage" });
  const pictures = hymn.pictures.map(({ image, alt }) => {
    const picture = pic(image, alt, seq);
    picture.loading = "eager";
    return picture;
  });
  const firstLine = h("span", {});
  const secondLine = h("span", {});
  const lyrics = h("p", { class: "hymn-lyrics", lang: "en" }, firstLine, secondLine);
  let activeLyric: Hymn["lyrics"][number] | undefined;
  const syncPresentation = (): void => {
    let index = 0;
    for (const cue of hymn.cues) {
      if (audio.currentTime < cue.seconds) break;
      index = cue.picture;
    }
    const picture = pictures[index];
    if (picture !== undefined && stage.firstElementChild !== picture) stage.replaceChildren(picture);
    let lyric: Hymn["lyrics"][number] | undefined;
    for (const cue of hymn.lyrics) {
      if (audio.currentTime < cue.seconds) break;
      lyric = cue;
    }
    if (lyric !== activeLyric) {
      activeLyric = lyric;
      firstLine.textContent = lyric?.lines[0] ?? "";
      secondLine.textContent = lyric?.lines[1] ?? "";
    }
  };
  audio.addEventListener("timeupdate", syncPresentation, events);
  audio.addEventListener("seeked", syncPresentation, events);
  const status = h("p", { class: "status", role: "status" });
  audio.addEventListener("error", () => {
    status.textContent = "The recording couldn’t load. Please reload the page to try again.";
  }, events);
  root.append(
    h("a", { class: "back", href: "#/songs" }, `← ${u("nav_songs")}`),
    h("h2", {}, hymn.title),
    h("div", { class: "story-stage" }, stage, h("div", { class: "card story-text" },
      audio,
      lyrics,
      status,
      h("p", {}, "Public-domain recording from ",
        h("a", { href: "https://www.fulllifeinchrist.org/hymns" }, "St. Peter Lutheran Church’s Hymns For Life"),
        "."),
    )),
  );
  syncPresentation();
  return () => {
    listeners.abort();
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  };
}

function player(root: HTMLElement, seq: Sequence): () => void {
  let index = 0;
  let elapsed = 0;
  let playing = false;
  const TICK = 100;

  const stopVoice = (): void => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  };
  const speak = (text: string): void => {
    if (!("speechSynthesis" in window)) return;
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
        stopVoice();
      } else {
        index += 1;
      }
      show();
    }
    bar.style.width = `${((secondsBefore(index) + elapsed) / total) * 100}%`;
  }, TICK);

  toggle.addEventListener("click", () => {
    playing = !playing;
    if (playing && index === seq.slides.length - 1 && elapsed === 0 && bar.style.width === "100%") {
      index = 0;
    }
    if (!playing) stopVoice();
    show();
  });

  const restart = h("button", {
    class: "btn",
    type: "button",
    onclick: () => {
      index = 0;
      elapsed = 0;
      bar.style.width = "0%";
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
    stopVoice();
  };
}

const MOVIES = [
  { file: "good-samaritan", story: "samaritan", description: "samaritan_movie" },
] as const;

// The movie file itself was re-made 1.2x faster, so normal speed is 1.
const MOVIE_SPEEDS = [1, 1.2, 1.5, 2] as const;
const DEFAULT_MOVIE_SPEED = 1;

export const moviesView: View = (root) => {
  root.append(h("h2", {}, u("nav_movies")));
  const players = MOVIES.map((movie) => {
    const title = tr(STORIES.find((story) => story.id === movie.story)!.title);
    const video = h("video", {
      controls: true, playsinline: true, preload: "metadata",
      poster: `./${movie.file}-poster.jpg`, "aria-label": title,
    }, h("source", { src: `./${movie.file}.mp4?v=0.1.68`, type: "video/mp4" }));
    const play = h("button", {
      class: "btn", type: "button", "aria-label": `${u("play")} ${title}`,
      onclick: () => { video.focus(); void video.play().catch(() => video.focus()); },
    }, u("play"));
    video.onplaying = () => { play.hidden = true; };
    video.onpause = () => { play.hidden = false; };
    const current = h("span", {});
    const items = MOVIE_SPEEDS.map((speed) => {
      const item = h("button", {
        type: "button",
        onclick: () => { setSpeed(speed); menu.open = false; },
      }, `${speed}×`);
      return { speed, item };
    });
    const menu = h("details", { class: "speed-menu" },
      h("summary", { "aria-label": u("movie_speed"), title: u("movie_speed") }, "⚙ ", current),
      h("div", { role: "group", "aria-label": u("movie_speed") }, ...items.map((entry) => entry.item)));
    function setSpeed(speed: number): void {
      // defaultPlaybackRate survives the source loading; playbackRate changes it now.
      video.defaultPlaybackRate = speed;
      video.playbackRate = speed;
      current.textContent = `${speed}×`;
      for (const entry of items) {
        entry.item.classList.toggle("on", entry.speed === speed);
        entry.item.setAttribute("aria-pressed", String(entry.speed === speed));
      }
    }
    setSpeed(DEFAULT_MOVIE_SPEED);
    // Keep the label right when the speed is changed from the browser's own video menu.
    video.onratechange = () => { current.textContent = `${video.playbackRate}×`; };
    root.append(h("article", { class: "card story-card movie-card" },
      h("div", { class: "movie-frame" }, video, menu), h("strong", {}, title), h("span", {}, u(movie.description)), play));
    return video;
  });
  return () => players.forEach((player) => player.pause());
};
