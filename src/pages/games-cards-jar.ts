import { fill, getLang, h, loadPicture, loadStored, pic, pick, saveStored, shuffle, tr } from "../core";
import type { Art, Child } from "../core";
import { u } from "../ui-text";
import { QUESTIONS, STORY_NAMES, quizImage } from "../data/quiz";
import { VERSES } from "../data/verses";
import type { Verse } from "../data/verses";
import { allVerses } from "../data/all-verses";
import { SCENE_THEMES, allSceneIds, verseById } from "../data/scenes";
import { JAR_KEY, noteChange, onMemoryReplaced, syncMemory } from "../memory-sync";
import { allCombos, whereArt, whereImage } from "../data/where";
import type { View } from "../view";

/** Eight favourite pictures used by the memory game and the card maker. */
const HERO_SET: readonly { readonly place: string; readonly outfit: string; readonly weather: string }[] = [
  { place: "beach", outfit: "dress", weather: "sunny" },
  { place: "beach", outfit: "swim", weather: "sunny" },
  { place: "sea", outfit: "swim", weather: "sunny" },
  { place: "yacht", outfit: "casual", weather: "sunny" },
  { place: "yacht", outfit: "swim", weather: "cloudy" },
  { place: "park", outfit: "dress", weather: "sunny" },
  { place: "church", outfit: "dress", weather: "sunny" },
  { place: "beach", outfit: "casual", weather: "rainy" },
];

// ---------- Games ----------

export const gamesView: View = (root, param) => {
  const game = param === "memory" ? "memory" : param === "finish" ? "finish" : "quiz";
  root.append(
    h("h2", {}, u("nav_games")),
    h(
      "div",
      { class: "tabs" },
      h("a", { class: `tab${game === "quiz" ? " on" : ""}`, href: "#/games/quiz" }, `❓ ${u("quiz")}`),
      h("a", { class: `tab${game === "finish" ? " on" : ""}`, href: "#/games/finish" }, `✏️ ${u("finish_game")}`),
      h("a", { class: `tab${game === "memory" ? " on" : ""}`, href: "#/games/memory" }, `🃏 ${u("memory")}`),
    ),
  );
  const holder = h("div", {});
  root.append(holder);
  return game === "quiz" ? quiz(holder) : game === "finish" ? finishVerse(holder) : memory(holder);
};

function quiz(root: HTMLElement): undefined {
  let order = shuffle(QUESTIONS);
  let n = 0;
  let score = 0;
  let answered: string | undefined;

  const draw = (): void => {
    const q = order[n];
    if (q === undefined) {
      root.replaceChildren(
        h(
          "div",
          { class: "card center" },
          h("h3", {}, `${u("well_done")} ${u("score")}: ${score}/${order.length}`),
          h("button", { class: "btn primary", type: "button", onclick: () => { order = shuffle(QUESTIONS); n = 0; score = 0; answered = undefined; draw(); } }, `↺ ${u("play_again")}`),
        ),
      );
      return;
    }
    const wrong = shuffle(STORY_NAMES.filter((s) => s.id !== q.answer)).slice(0, 3);
    const right = STORY_NAMES.find((s) => s.id === q.answer);
    if (right === undefined) return;
    const options = shuffle([right, ...wrong]);
    const kids: Child[] = [
      h("p", { class: "status" }, `${u("score")}: ${score} · ${n + 1}/${order.length}`),
      h("div", { class: "story-stage" },
        h("figure", { class: "stage" }, pic(quizImage(q), tr(q.clue), q)),
        h("div", { class: "card story-text" },
          h("p", { class: "story-line" }, tr(q.clue)),
          ...options.map((o) =>
            h("button", {
              class: `btn choice${answered !== undefined && o.id === q.answer ? " right" : ""}${answered === o.id && o.id !== q.answer ? " wrong" : ""}`,
              type: "button",
              disabled: answered !== undefined,
              onclick: () => {
                answered = o.id;
                if (o.id === q.answer) score += 1;
                draw();
              },
            }, tr(o.name)),
          ),
          answered !== undefined && h("p", { class: "status", role: "status" }, answered === q.answer ? `🎉 ${u("correct")}` : `${u("wrong")} ${tr(right.name)}`),
          answered !== undefined && h("button", { class: "btn primary", type: "button", onclick: () => { n += 1; answered = undefined; draw(); } }, `${u("next")} →`),
        ),
      ),
    ];
    fill(root, kids);
  };
  draw();
  return undefined;
}

interface MemoryCard {
  readonly key: number;
  readonly image: string;
  readonly art: Art;
}

type MemorySet = "look" | "scenes" | "mix";
const MEMORY_SIZES: readonly number[] = [6, 8, 12];

const sceneArt: Art = { emoji: "🌞", hue: 200 };

function memoryImages(set: MemorySet, pairs: number): { image: string; art: Art }[] {
  const looks = shuffle(allCombos()).map((c) => ({ image: whereImage(c.place, c.outfit, c.weather), art: whereArt(c.place) }));
  const scenes = shuffle(allSceneIds()).map((image) => ({ image, art: sceneArt }));
  if (set === "look") return looks.slice(0, pairs);
  if (set === "scenes") return scenes.slice(0, pairs);
  const half = Math.ceil(pairs / 2);
  return shuffle([...looks.slice(0, half), ...scenes.slice(0, pairs - half)]);
}

function memory(root: HTMLElement): () => void {
  const timers: number[] = [];
  let set: MemorySet = "mix";
  let pairs = 8;
  let deck: MemoryCard[] = [];
  const open = new Set<number>();
  const matched = new Set<number>();
  let moves = 0;
  let locked = false;
  let best = 0;

  const clear = (): void => {
    timers.forEach((t) => window.clearTimeout(t));
    timers.length = 0;
  };

  const start = (): void => {
    clear();
    deck = shuffle(memoryImages(set, pairs).flatMap((c) => [c, c])).map((c, key) => ({ key, ...c }));
    open.clear();
    matched.clear();
    moves = 0;
    locked = false;
    best = loadBest();
    draw();
  };

  const bestKey = (): string => `annie.memory.best.${set}.${pairs}`;
  const loadBest = (): number => loadStored(bestKey(), (raw) => (typeof raw === "number" && Number.isFinite(raw) ? raw : null), 0);

  const options = (): Child =>
    h(
      "div",
      { class: "card controls memory-options" },
      h("h3", {}, u("memory_pictures")),
      h("div", { class: "chips" }, ...(["look", "scenes", "mix"] as const).map((s) =>
        h("button", { class: `chip${set === s ? " on" : ""}`, type: "button", "aria-pressed": String(set === s), onclick: () => { set = s; start(); } },
          u(s === "look" ? "where_mode_look" : s === "scenes" ? "where_mode_scenes" : "memory_mix")))),
      h("h3", {}, u("memory_size")),
      h("div", { class: "chips" }, ...MEMORY_SIZES.map((n) =>
        h("button", { class: `chip${pairs === n ? " on" : ""}`, type: "button", "aria-pressed": String(pairs === n), onclick: () => { pairs = n; start(); } }, `${n} ${u("memory_pairs")}`))),
      h("button", { class: "btn primary", type: "button", onclick: start }, `↺ ${u("play_again")}`),
    );

  const draw = (): void => {
    const done = deck.length > 0 && matched.size === deck.length;
    fill(root, [
      options(),
      h("p", { class: "status" }, `${u("moves")}: ${moves}${best > 0 ? ` · ${u("memory_best")}: ${best}` : ""}`),
      h("div", { class: `memory${pairs === 12 ? " memory-six" : ""}` },
        ...deck.map((c) => {
          const faceUp = open.has(c.key) || matched.has(c.key);
          return h("button", {
            class: `flip${faceUp ? " up" : ""}`,
            type: "button",
            disabled: faceUp || locked,
            "aria-label": faceUp ? c.image : "?",
            onclick: () => turn(c),
          }, faceUp ? pic(c.image, c.image, c.art) : h("span", { "aria-hidden": "true" }, "🐚"));
        }),
      ),
      done && h("div", { class: "card center" }, h("h3", {}, `${u("well_done")} ${u("moves")}: ${moves}`), h("button", { class: "btn primary", type: "button", onclick: start }, `↺ ${u("play_again")}`)),
    ]);
  };

  const turn = (card: MemoryCard): void => {
    open.add(card.key);
    if (open.size < 2) {
      draw();
      return;
    }
    moves += 1;
    const [a, b] = [...open].map((k) => deck.find((d) => d.key === k));
    if (a !== undefined && b !== undefined && a.image === b.image) {
      matched.add(a.key);
      matched.add(b.key);
      open.clear();
      if (matched.size === deck.length && (best === 0 || moves < best)) {
        best = moves;
        saveStored(bestKey(), moves);
      }
      draw();
      return;
    }
    locked = true;
    draw();
    timers.push(
      window.setTimeout(() => {
        open.clear();
        locked = false;
        draw();
      }, 900),
    );
  };

  start();
  return clear;
}

// ---------- Finish the verse ----------

interface Blank {
  readonly before: string;
  readonly after: string;
  readonly word: string;
}

const WORD = /[\p{L}\p{M}]+/gu;
const chineseWords = new Intl.Segmenter("zh", { granularity: "word" });

function wordsOf(text: string, zh: boolean): { word: string; index: number }[] {
  const out: { word: string; index: number }[] = [];
  if (zh) {
    for (const { segment, index, isWordLike } of chineseWords.segment(text)) {
      if (isWordLike && /^\p{Script=Han}{2,}$/u.test(segment)) out.push({ word: segment, index });
    }
    return out;
  }
  for (const m of text.matchAll(WORD)) {
    if ([...m[0]].length < 4) continue;
    out.push({ word: m[0], index: m.index });
  }
  return out;
}

function makeBlank(text: string, zh: boolean): Blank | undefined {
  const words = wordsOf(text, zh);
  const chosen = pick(words);
  if (chosen === undefined) return undefined;
  return { before: text.slice(0, chosen.index), after: text.slice(chosen.index + chosen.word.length), word: chosen.word };
}

function finishVerse(root: HTMLElement): undefined {
  let score = 0;
  let round = 0;
  let answered: string | undefined;
  let verse: Verse | undefined;
  let blank: Blank | undefined;
  let options: string[] = [];

  const next = (): void => {
    const zh = getLang() === "zh";
    for (let tries = 0; tries < 20; tries += 1) {
      verse = pick(VERSES);
      if (verse === undefined) continue;
      blank = makeBlank(tr(verse.text).replace(/^[“"‘']+|[”"’']+$/gu, ""), zh);
      if (blank !== undefined) break;
    }
    if (verse === undefined || blank === undefined) return;
    const right = blank.word;
    const others = new Map<string, string>();
    for (const v of shuffle(VERSES)) {
      for (const w of wordsOf(tr(v.text), zh)) {
        const key = w.word.normalize("NFC").toLowerCase();
        if (key !== right.normalize("NFC").toLowerCase()) others.set(key, w.word);
      }
      if (others.size > 60) break;
    }
    const distractors = shuffle([...others.values()]);
    const sameSize = distractors.filter((w) => Math.abs([...w].length - [...right].length) <= 2);
    options = shuffle([right, ...(sameSize.length >= 3 ? sameSize : distractors).slice(0, 3)]);
    answered = undefined;
    draw();
  };

  const draw = (): void => {
    if (verse === undefined || blank === undefined) return;
    const b = blank;
    const v = verse;
    fill(root, [
      h("p", { class: "status" }, `${u("score")}: ${score} · ${round}`),
      h("div", { class: "story-stage" },
        h("figure", { class: "stage" }, pic(v.picture ?? v.id, v.ref, { emoji: v.emoji, hue: v.hue })),
        h("div", { class: "card story-text" },
          h("small", {}, u("finish_prompt")),
          h("p", { class: "story-line" }, `“${b.before}`, h("strong", { class: "blank" }, answered === undefined ? "_____" : b.word), `${b.after}”`),
          h("small", {}, answered === undefined ? "" : v.ref),
          ...options.map((o) =>
            h("button", {
              class: `btn choice${answered !== undefined && o === b.word ? " right" : ""}${answered === o && o !== b.word ? " wrong" : ""}`,
              type: "button",
              disabled: answered !== undefined,
              onclick: () => {
                answered = o;
                round += 1;
                if (o === b.word) score += 1;
                draw();
              },
            }, o),
          ),
          answered !== undefined && h("p", { class: "status", role: "status" }, answered === b.word ? `🎉 ${u("correct")}` : `${u("wrong")} ${b.word}`),
          answered !== undefined && h("button", { class: "btn primary", type: "button", onclick: next }, `${u("next")} →`),
        ),
      ),
    ]);
  };

  next();
  return undefined;
}

// ---------- Card maker ----------

const CARD_W = 1080;
const CARD_H = 1350;

interface Palette {
  readonly id: string;
  readonly swatch: string;
  readonly top: string;
  readonly bottom: string;
  readonly ref: string;
}

const PALETTES: readonly Palette[] = [
  { id: "sea", swatch: "#0b7285", top: "#0b7285", bottom: "#0a4d63", ref: "#ffe08a" },
  { id: "rose", swatch: "#b8356b", top: "#b8356b", bottom: "#7a1f48", ref: "#ffe9b0" },
  { id: "leaf", swatch: "#2f8f4e", top: "#2f8f4e", bottom: "#1d5e33", ref: "#fff0a8" },
  { id: "night", swatch: "#3a3f8f", top: "#3a3f8f", bottom: "#1f2257", ref: "#ffd98a" },
  { id: "sun", swatch: "#d9822b", top: "#d9822b", bottom: "#9a5314", ref: "#fff6c9" },
];

type CardSource = "look" | "scenes";

const LOOK_NAMES: readonly string[] = HERO_SET.map((c) => whereImage(c.place, c.outfit, c.weather));

export const cardsView: View = (root, param) => {
  const verses = allVerses();
  const startScene = param !== undefined && allSceneIds().includes(param) ? param : undefined;
  let source: CardSource = startScene === undefined ? "look" : "scenes";
  let picture = startScene ?? LOOK_NAMES[0] ?? "";
  let theme = "all";
  let verseIndex = Math.max(0, verses.findIndex((v) => v.id === startScene));
  let palette = PALETTES[0] as Palette;
  let message = "";
  let error = "";
  const canvas = h("canvas", { width: CARD_W, height: CARD_H, class: "card-canvas" });

  const artFor = (name: string): Art => {
    const hero = HERO_SET.find((c) => whereImage(c.place, c.outfit, c.weather) === name);
    return hero === undefined ? { emoji: "🌞", hue: 200 } : whereArt(hero.place);
  };

  const paint = async (): Promise<void> => {
    const ctx = canvas.getContext("2d");
    const verse = verses[verseIndex];
    if (ctx === null || verse === undefined) return;
    const img = await loadPicture(picture, artFor(picture));
    ctx.fillStyle = palette.top;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    const photoH = 860;
    const scale = Math.max(CARD_W / img.width, photoH / img.height);
    const w = img.width * scale;
    const hh = img.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, CARD_W, photoH);
    ctx.clip();
    ctx.drawImage(img, (CARD_W - w) / 2, (photoH - hh) / 2, w, hh);
    ctx.restore();
    const grad = ctx.createLinearGradient(0, photoH - 80, 0, CARD_H);
    grad.addColorStop(0, palette.top);
    grad.addColorStop(1, palette.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, photoH, CARD_W, CARD_H - photoH);
    const font = '"Segoe UI","Noto Sans SC","Noto Sans Bengali","Nirmala UI",sans-serif';
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = `600 40px ${font}`;
    let y = photoH + 70;
    const lines = wrap(ctx, `“${tr(verse.text)}”`, CARD_W - 140);
    const fits = lines.length > 5 ? 5 : lines.length;
    for (const line of lines.slice(0, fits)) {
      ctx.fillText(line, CARD_W / 2, y);
      y += 52;
    }
    ctx.font = `500 32px ${font}`;
    ctx.fillStyle = palette.ref;
    ctx.fillText(verse.ref, CARD_W / 2, y + 10);
    if (message !== "") {
      ctx.fillStyle = "#ffffff";
      ctx.font = `500 34px ${font}`;
      let my = y + 70;
      for (const line of wrap(ctx, message, CARD_W - 160).slice(0, 2)) {
        ctx.fillText(line, CARD_W / 2, my);
        my += 44;
      }
    }
    ctx.font = `400 24px ${font}`;
    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.fillText(u("siteName"), CARD_W / 2, CARD_H - 30);
  };

  const refresh = (): void => {
    void paint();
  };

  const download = (): void => {
    try {
      canvas.toBlob((blob) => {
        if (blob === null) {
          error = u("card_error");
          draw();
          return;
        }
        const a = h("a", { href: URL.createObjectURL(blob), download: "annie-card.png" });
        a.click();
        URL.revokeObjectURL(a.href);
      }, "image/png");
    } catch {
      error = u("card_error");
      draw();
    }
  };

  const choose = (name: string): void => {
    picture = name;
    const match = verses.findIndex((v) => v.id === name);
    if (match >= 0) verseIndex = match;
    draw();
  };

  const sceneIds = (): readonly string[] => (theme === "all" ? allSceneIds() : (SCENE_THEMES.find((t) => t.id === theme)?.ids ?? []));
  const names = (): readonly string[] => (source === "look" ? LOOK_NAMES : sceneIds());

  const draw = (): void => {
    const sourceTab = (s: CardSource): Child =>
      h("button", { class: `chip${source === s ? " on" : ""}`, type: "button", "aria-pressed": String(source === s), onclick: () => { source = s; const first = names()[0]; if (first !== undefined) choose(first); else draw(); } },
        u(s === "look" ? "where_mode_look" : "where_mode_scenes"));
    root.replaceChildren(
      h("h2", {}, u("nav_cards")),
      h("div", { class: "cards-grid" },
        h("div", { class: "card controls" },
          h("h3", {}, u("card_picture")),
          h("div", { class: "chips" }, sourceTab("look"), sourceTab("scenes")),
          source === "scenes" && h("div", { class: "chips card-themes" },
            h("button", { class: `chip${theme === "all" ? " on" : ""}`, type: "button", onclick: () => { theme = "all"; draw(); } }, `🌈 ${u("scene_all")}`),
            ...SCENE_THEMES.map((t) => h("button", { class: `chip${theme === t.id ? " on" : ""}`, type: "button", onclick: () => { theme = t.id; draw(); } }, `${t.emoji} ${tr(t.name)}`))),
          h("div", { class: "thumbs scene-thumbs card-thumbs" },
            ...names().map((name) => h("button", {
              class: `thumb${name === picture ? " on" : ""}`,
              type: "button",
              "aria-label": verseById(name)?.ref ?? name,
              onclick: () => choose(name),
            }, pic(name, "", artFor(name))))),
          h("h3", {}, u("card_verse")),
          h("select", { onchange: (e: Event) => { verseIndex = Number((e.target as HTMLSelectElement).value); refresh(); } },
            ...verses.map((v, i) => h("option", { value: String(i), ...(i === verseIndex ? { selected: true } : {}) }, `${v.ref}`))),
          h("h3", {}, u("card_colour")),
          h("div", { class: "chips" }, ...PALETTES.map((p) => h("button", {
            class: `swatch${p.id === palette.id ? " on" : ""}`,
            type: "button",
            style: `background:${p.swatch}`,
            "aria-label": p.id,
            "aria-pressed": String(p.id === palette.id),
            onclick: () => { palette = p; draw(); },
          }))),
          h("h3", {}, u("card_message")),
          h("input", { type: "text", maxlength: 80, value: message, placeholder: "…", oninput: (e: Event) => { message = (e.target as HTMLInputElement).value; refresh(); } }),
          h("button", { class: "btn primary", type: "button", onclick: download }, `⬇ ${u("download")}`),
          error !== "" && h("p", { class: "status", role: "alert" }, error),
        ),
        h("div", { class: "card-preview" }, canvas),
      ),
    );
    refresh();
  };
  draw();
  return undefined;
};

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  // Chinese has no spaces, so break on characters when needed.
  const tokens = /\s/.test(text) ? text.split(/(\s+)/) : [...text];
  const lines: string[] = [];
  let line = "";
  for (const token of tokens) {
    const test = line + token;
    if (ctx.measureText(test).width > maxWidth && line !== "") {
      lines.push(line.trim());
      line = token;
    } else {
      line = test;
    }
  }
  if (line.trim() !== "") lines.push(line.trim());
  return lines;
}

// ---------- Thank-you jar ----------

const MAX_NOTES = 100;
const MAX_NOTE_LENGTH = 140;

interface JarNote {
  readonly text: string;
  readonly createdAt: string | null;
}

function parseJarNotes(raw: unknown): JarNote[] | null {
  if (!Array.isArray(raw)) return null;
  const notes: JarNote[] = [];
  for (const entry of raw) {
    if (typeof entry === "string") {
      notes.push({ text: entry, createdAt: null });
    } else if (entry !== null && typeof entry === "object" && "text" in entry && typeof entry.text === "string") {
      const timestamp = "createdAt" in entry ? entry.createdAt : null;
      const time = typeof timestamp === "string" ? Date.parse(timestamp) : NaN;
      notes.push({ text: entry.text, createdAt: Number.isFinite(time) ? new Date(time).toISOString() : null });
    }
    if (notes.length === MAX_NOTES) break;
  }
  return notes;
}

export const jarView: View = (root) => {
  let notes = loadStored(JAR_KEY, parseJarNotes, []);
  const dateTime = new Intl.DateTimeFormat(getLang(), { dateStyle: "medium", timeStyle: "short" });
  const stamp = (note: JarNote): HTMLElement => note.createdAt
    ? h("time", { class: "note jar-stamp", datetime: note.createdAt }, dateTime.format(new Date(note.createdAt)))
    : h("small", { class: "note jar-stamp" }, u("jar_date_unknown"));
  let pulled: number | undefined;
  let editIndex: number | undefined;
  let draft = "";
  let tableOpen = false;
  let message = "";
  const input = h("input", {
    type: "text", maxlength: MAX_NOTE_LENGTH, placeholder: u("jar_hint"), "aria-label": u("jar_hint"),
  });

  const add = (): void => {
    const text = input.value.trim().slice(0, MAX_NOTE_LENGTH);
    if (!text) return;
    notes = [{ text, createdAt: new Date().toISOString() }, ...notes].slice(0, MAX_NOTES);
    if (pulled !== undefined) pulled = pulled + 1 < notes.length ? pulled + 1 : undefined;
    if (editIndex !== undefined) editIndex = editIndex + 1 < notes.length ? editIndex + 1 : undefined;
    saveStored(JAR_KEY, notes);
    noteChange();
    input.value = "";
    message = "";
    draw();
    input.focus();
  };

  const draw = (): void => {
    const pulledNote = pulled === undefined ? undefined : notes[pulled];
    const summary = h("summary", {}, u("jar_manage"));
    const rows = notes.map((note, index) => {
      const editing = editIndex === index;
      const field = h("textarea", { rows: 2, maxlength: MAX_NOTE_LENGTH, "aria-label": u("jar_entry") });
      field.value = draft;
      field.addEventListener("input", () => { draft = field.value; });
      const editButton = h("button", {
        class: "btn jar-icon", type: "button", "data-edit-note": String(index),
        "aria-label": u("jar_edit"), title: u("jar_edit"), onclick: () => {
          editIndex = index;
          draft = note.text;
          message = "";
          draw();
          root.querySelector("textarea")?.focus();
        },
      }, h("span", { "aria-hidden": "true" }, "✎"));
      const finish = (save: boolean): void => {
        if (save) {
          const text = draft.trim().slice(0, MAX_NOTE_LENGTH);
          if (!text) { field.focus(); return; }
          notes[index] = { ...note, text };
          saveStored(JAR_KEY, notes);
          noteChange();
          message = u("jar_saved");
        }
        editIndex = undefined;
        draft = "";
        draw();
        root.querySelector<HTMLButtonElement>(`[data-edit-note="${index}"]`)?.focus();
      };
      return h("tr", {},
        h("td", {}, editing ? field : note.text, stamp(note)),
        h("td", { class: "jar-actions" },
          editing
            ? h("button", { class: "btn primary", type: "button", onclick: () => finish(true) }, u("jar_save"))
            : editButton,
          editing
            ? h("button", { class: "btn", type: "button", onclick: () => finish(false) }, u("jar_cancel"))
            : h("button", {
                class: "btn jar-icon", type: "button", "aria-label": u("remove"), title: u("remove"),
                onclick: () => {
                notes.splice(index, 1);
                if (pulled === index) pulled = undefined;
                else if (pulled !== undefined && pulled > index) pulled -= 1;
                if (editIndex !== undefined && editIndex > index) editIndex -= 1;
                saveStored(JAR_KEY, notes);
                noteChange();
                message = u("jar_removed");
                draw();
                (root.querySelector<HTMLButtonElement>(`[data-edit-note="${index}"]`) ?? root.querySelector("summary"))?.focus();
              } }, h("span", { "aria-hidden": "true" }, "×")),
        ),
      );
    });
    const details = h("details", { class: "card editable-table jar-table", open: tableOpen }, summary,
      notes.length === 0 ? h("p", {}, u("jar_empty")) : h("div", { class: "editable-table-scroll" },
        h("table", { "aria-label": u("jar_manage") },
          h("thead", {}, h("tr", {},
            h("th", { scope: "col" }, u("jar_entry")),
            h("th", { scope: "col" }, u("jar_actions")),
          )),
          h("tbody", {}, ...rows),
        ),
      ),
      h("p", { class: "note", role: "status" }, message),
    );
    details.addEventListener("toggle", () => { if (details.isConnected) tableOpen = details.open; });

    root.replaceChildren(
      h("h2", {}, u("nav_jar")),
      h("form", {
        class: "card jar-form",
        onsubmit: (event: Event) => { event.preventDefault(); add(); },
      }, input,
        h("div", { class: "row" },
          h("button", { class: "btn primary", type: "submit" }, `🫙 ${u("jar_add")}`),
          h("button", {
            class: "btn", type: "button", disabled: notes.length === 0,
            onclick: () => {
              pulled = Math.floor(Math.random() * notes.length);
              draw();
              root.querySelector<HTMLElement>(".pulled")?.focus();
            },
          }, `🎲 ${u("jar_pull")}`),
        ),
        h("p", { class: "note" }, u("jar_note")),
        pulledNote ? h("p", { class: "pulled", role: "status", tabindex: -1 }, `💛 ${pulledNote.text}`, stamp(pulledNote)) : null,
      ),
      details,
    );
  };
  draw();
  const refresh = (): void => { void syncMemory(); };
  const stopSync = onMemoryReplaced(() => {
    notes = loadStored(JAR_KEY, parseJarNotes, []);
    pulled = undefined;
    if (editIndex === undefined) draw();
  });
  window.addEventListener("focus", refresh);
  window.addEventListener("online", refresh);
  refresh();
  return () => {
    stopSync();
    window.removeEventListener("focus", refresh);
    window.removeEventListener("online", refresh);
  };
};
