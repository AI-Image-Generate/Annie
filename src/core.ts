// Shared building blocks: languages, a tiny DOM helper, validated storage, pictures.

export type Lang = "en" | "zh" | "bn";
export type Text = Readonly<Record<Lang, string>>;
export const LANGS: readonly { readonly id: Lang; readonly label: string }[] = [
  { id: "en", label: "English" },
  { id: "zh", label: "中文" },
  { id: "bn", label: "বাংলা" },
];

/** Build a three-language text. */
export const L = (en: string, zh: string, bn: string): Text => ({ en, zh, bn });

// ---------- validated storage ----------

function isLang(value: unknown): value is Lang {
  return value === "en" || value === "zh" || value === "bn";
}

export function parseStringArray(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== "string") return null;
    out.push(item);
  }
  return out;
}

export function loadStored<T>(key: string, parse: (raw: unknown) => T | null, fallback: T): T {
  try {
    const text = localStorage.getItem(key);
    if (text === null) return fallback;
    return parse(JSON.parse(text) as unknown) ?? fallback;
  } catch {
    return fallback; // storage blocked or data corrupt: start fresh
  }
}

export function saveStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable (private mode): the site still works, just without memory
  }
}

// ---------- language state ----------

function detectLang(): Lang {
  const nav = navigator.language.toLowerCase();
  if (nav.startsWith("zh")) return "zh";
  if (nav.startsWith("bn")) return "bn";
  return "en";
}

let currentLang: Lang = loadStored<Lang>("annie.lang", (r) => (isLang(r) ? r : null), detectLang());

export const getLang = (): Lang => currentLang;
export function setLang(lang: Lang): void {
  currentLang = lang;
  saveStored("annie.lang", lang);
  document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang;
}
export const tr = (text: Text): string => text[currentLang];

// ---------- DOM helper ----------

export type Child = Node | string | number | false | null;
export type Attrs = Readonly<Record<string, string | number | boolean | ((e: Event) => void)>>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...kids: readonly Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === "function") {
      el.addEventListener(key.startsWith("on") ? key.slice(2) : key, value);
    } else if (typeof value === "boolean") {
      if (value) el.setAttribute(key, "");
    } else {
      el.setAttribute(key, String(value));
    }
  }
  for (const kid of kids) {
    if (kid === false || kid === null) continue;
    el.append(typeof kid === "number" ? String(kid) : kid);
  }
  return el;
}

/** Replace an element's contents, skipping `false`/`null` placeholders. */
export function fill(el: HTMLElement, kids: readonly Child[]): void {
  const nodes: (Node | string)[] = [];
  for (const kid of kids) {
    if (kid === false || kid === null) continue;
    nodes.push(typeof kid === "number" ? String(kid) : kid);
  }
  el.replaceChildren(...nodes);
}

// ---------- pictures with friendly placeholders ----------

export interface Art {
  readonly emoji: string;
  readonly hue: number;
}

const escapeXml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function placeholder(label: string, art: Art): string {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'>` +
    `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>` +
    `<stop offset='0' stop-color='hsl(${art.hue},85%,84%)'/>` +
    `<stop offset='1' stop-color='hsl(${art.hue + 40},75%,62%)'/></linearGradient></defs>` +
    `<rect width='800' height='600' fill='url(#g)'/>` +
    `<text x='400' y='330' font-size='190' text-anchor='middle'>${art.emoji}</text>` +
    `<text x='400' y='470' font-size='30' font-family='sans-serif' text-anchor='middle' fill='white'>${escapeXml(label)}</text>` +
    `<text x='400' y='520' font-size='22' font-family='sans-serif' text-anchor='middle' fill='white' opacity='.8'>picture coming soon</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export function pictureUrl(name: string): string {
  return `${import.meta.env.BASE_URL}images/${name}.jpg`;
}

/** An <img> that shows images/<name>.jpg, or a coloured placeholder until that file exists. */
export function pic(name: string, alt: string, art: Art, className = ""): HTMLImageElement {
  const img = h("img", { alt, loading: "lazy", decoding: "async", class: className });
  const fallbacks = fallbackChain(name, art);
  img.addEventListener("error", () => {
    const next = fallbacks.shift();
    if (next !== undefined) img.src = next;
  });
  img.src = pictureUrl(name);
  return img;
}

/** Load a picture (or its stand-in or placeholder) for drawing on a canvas. */
export function loadPicture(name: string, art: Art): Promise<HTMLImageElement> {
  const queue = [pictureUrl(name), ...fallbackChain(name, art)];
  return new Promise((resolve) => {
    const attempt = (): void => {
      const url = queue.shift();
      if (url === undefined) return;
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = attempt;
      img.src = url;
    };
    attempt();
  });
}

/**
 * While the real pictures are still being made, borrow one of Annie's 20 training
 * pictures (chosen steadily from the name) before falling back to a coloured card.
 * Set to false once every picture in the picture list exists.
 */
export const USE_STAND_INS = false;
const STAND_IN_COUNT = 20;

function fallbackChain(name: string, art: Art): string[] {
  const chain: string[] = [];
  if (USE_STAND_INS) {
    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    const n = (hash % STAND_IN_COUNT) + 1;
    chain.push(`${import.meta.env.BASE_URL}images/stand-in/${String(n).padStart(2, "0")}.jpg`);
  }
  chain.push(placeholder(name, art));
  return chain;
}

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = copy[i];
    const b = copy[j];
    if (a === undefined || b === undefined) continue;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}

export function pick<T>(items: readonly T[]): T | undefined {
  return items[Math.floor(Math.random() * items.length)];
}
