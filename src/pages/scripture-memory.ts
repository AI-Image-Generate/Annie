import { L, LANGS, getLang, h, loadStored, saveStored, tr } from "../core";
import type { Child, Lang, Text } from "../core";
import { VERSES } from "../data/verses";
import type { Verse } from "../data/verses";
import type { View } from "../view";

/**
 * Scripture memory: study a verse, hide it, type what you remember, and check it.
 *
 * Privacy: only the visitor's own verse wording and version label are kept, in this browser's local storage.
 * What is typed to practise is never stored or sent anywhere; it disappears when the page changes.
 */

const STORE_KEY = "annie.scripture-memory.v1";
const MAX_TEXT = 600;
const MAX_LABEL = 40;
/** At or above this share of matching characters the answer counts as "very close". */
const CLOSE = 0.9;

const T = {
  title: L("Scripture memory", "背经文", "বাইবেলের পদ মুখস্থ"),
  intro: L(
    "Pick a verse, read it, hide it, then type what you remember.",
    "选一节经文,读一读,隐藏起来,然后默写您记得的内容。",
    "একটি পদ বেছে নিন, পড়ুন, লুকান, তারপর যা মনে আছে লিখুন।",
  ),
  choose: L("Choose a verse", "选择经文", "পদ বেছে নিন"),
  hide: L("Hide the verse", "隐藏经文", "পদটি লুকান"),
  show: L("Show the verse", "显示经文", "পদটি দেখান"),
  hiddenNote: L("The verse is hidden. Type what you remember.", "经文已隐藏。请默写您记得的内容。", "পদটি লুকানো আছে। যা মনে আছে লিখুন।"),
  typeLabel: L("Type what you remember", "默写您记得的内容", "যা মনে আছে লিখুন"),
  check: L("Check", "检查", "যাচাই করুন"),
  clear: L("Clear", "清除", "মুছুন"),
  tolerance: L(
    "Capital letters, punctuation and spaces do not matter.",
    "大小写、标点和空格都不影响结果。",
    "বড় হাতের অক্ষর, যতিচিহ্ন ও ফাঁকা জায়গা বিবেচ্য নয়।",
  ),
  empty: L("Type something first.", "请先输入内容。", "আগে কিছু লিখুন।"),
  match: L("Your answer matches!", "您的答案正确！", "আপনার উত্তর মিলেছে!"),
  close: L(
    "Very close ({n}% match). Look again and fix the small differences.",
    "非常接近(吻合 {n}%)。再看一看,改正小差别。",
    "খুব কাছাকাছি ({n}% মিল)। আবার দেখে ছোট পার্থক্যগুলো ঠিক করুন।",
  ),
  different: L(
    "Not quite yet ({n}% match). Read the verse again and try once more.",
    "还差一点(吻合 {n}%)。再读一遍经文,再试一次。",
    "এখনও পুরোপুরি নয় ({n}% মিল)। পদটি আবার পড়ে আরেকবার চেষ্টা করুন।",
  ),
  edit: L("Edit wording or version", "修改经文用字或译本", "শব্দ বা সংস্করণ বদলান"),
  editWording: L("Verse wording", "经文用字", "পদের শব্দ"),
  editLabel: L("Bible version (optional)", "圣经译本(可选)", "বাইবেলের সংস্করণ (ঐচ্ছিক)"),
  labelHint: L("for example NIV", "例如 和合本", "যেমন NIV"),
  editScope: L(
    "Your changes are only for the language you are using now.",
    "您的修改只适用于当前使用的语言。",
    "আপনার পরিবর্তন শুধু এখন ব্যবহৃত ভাষার জন্য।",
  ),
  save: L("Save", "保存", "সংরক্ষণ করুন"),
  cancel: L("Cancel", "取消", "বাতিল"),
  restore: L("Restore default", "恢复默认", "ডিফল্টে ফিরুন"),
  saved: L("Saved on this device.", "已保存在本设备上。", "এই ডিভাইসে সংরক্ষিত হয়েছে।"),
  restored: L("Default wording restored.", "已恢复默认经文。", "ডিফল্ট শব্দ ফিরিয়ে আনা হয়েছে।"),
  defaultVersion: L("Default: Berean Standard Bible", "默认:和合本(CUV)", "ডিফল্ট: খসড়া অনুবাদ (পর্যালোচনা বাকি)"),
  yourVersion: L("Your wording", "您的经文用字", "আপনার শব্দ"),
  privacy: L(
    "Your edits stay on this device only. What you type to practise is never saved or sent.",
    "您的修改只保存在本设备上。您为练习输入的内容不会被保存或发送。",
    "আপনার পরিবর্তন শুধু এই ডিভাইসে থাকে। অনুশীলনে যা লেখেন তা কখনও সংরক্ষিত বা পাঠানো হয় না।",
  ),
} as const satisfies Record<string, Text>;

// ---------- stored edits (validated) ----------

/** One saved edit. An empty `text` means "use the default wording"; `label` may be empty. */
interface Edit {
  readonly text: string;
  readonly label: string;
}
type Edits = Readonly<Record<string, Edit>>;

const editKey = (verseId: string, lang: Lang): string => `${verseId}|${lang}`;

const isRecord = (raw: unknown): raw is Record<string, unknown> => typeof raw === "object" && raw !== null && !Array.isArray(raw);

/** Keep only well-formed edits for verses and languages that exist; trim and cap lengths. */
function parseEdits(raw: unknown): Edits | null {
  if (!isRecord(raw)) return null;
  const out: Record<string, Edit> = {};
  for (const [key, value] of Object.entries(raw)) {
    const parts = key.split("|");
    const verseId = parts[0];
    const lang = parts[1];
    if (parts.length !== 2 || verseId === undefined || lang === undefined) continue;
    if (!VERSES.some((v) => v.id === verseId) || !LANGS.some((l) => l.id === lang)) continue;
    if (!isRecord(value)) continue;
    const text = value["text"];
    const label = value["label"];
    if (typeof text !== "string" || typeof label !== "string") continue;
    const clean: Edit = { text: text.trim().slice(0, MAX_TEXT), label: label.trim().slice(0, MAX_LABEL) };
    if (clean.text === "" && clean.label === "") continue;
    out[key] = clean;
  }
  return out;
}

// ---------- checking what was typed ----------

/** Letters, digits and combining marks only: no case, punctuation, symbols, spaces or invisible format characters. */
export function foldForCompare(input: string): string {
  return input.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{S}\p{Z}\p{Cc}\p{Cf}\s]/gu, "");
}

/** Edit distance between two strings, counted in whole characters (not UTF-16 halves). */
function distance(a: readonly string[], b: readonly string[]): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const current: number[] = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current.push(Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, (previous[j - 1] ?? 0) + cost));
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

export type Verdict = "empty" | "match" | "close" | "different";

/** Compare what was typed with the verse. `percent` is the share of matching characters after folding. */
export function checkRecollection(typed: string, verseText: string): { verdict: Verdict; percent: number } {
  const a = foldForCompare(typed);
  const b = foldForCompare(verseText);
  if (a === "") return { verdict: "empty", percent: 0 };
  if (a === b) return { verdict: "match", percent: 100 };
  const left = Array.from(a);
  const right = Array.from(b);
  const longest = Math.max(left.length, right.length);
  const similarity = longest === 0 ? 0 : 1 - distance(left, right) / longest;
  const percent = Math.max(0, Math.min(99, Math.floor(similarity * 100))); // never show 100% unless it is an exact match
  return { verdict: similarity >= CLOSE ? "close" : "different", percent };
}

// ---------- the page ----------

const BOX = "width:100%;margin-top:10px;font:inherit;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--card);color:var(--ink);";
const TONE: Readonly<Record<Verdict, string>> = {
  empty: "background:#fff3cd;color:#5c4400;border:1px solid #f0d98a;",
  match: "background:#c9f2d3;color:#11421f;border:1px solid #4caf6a;",
  close: "background:#e3f4f7;color:#0a4d63;border:1px solid #bfe3ea;",
  different: "background:#ffd5d5;color:#5c1111;border:1px solid #e06060;",
};

export const scriptureMemoryView: View = (root, param) => {
  let edits: Edits = loadStored<Edits>(STORE_KEY, parseEdits, {});
  let verse: Verse = VERSES.find((v) => v.id === param) ?? VERSES[0] ?? fallbackVerse();
  let hidden = false;
  let typed = "";
  let outcome: { verdict: Verdict; percent: number } | undefined;
  let editing = false;
  let message = "";

  const lang = (): Lang => getLang();
  const current = (): Edit | undefined => edits[editKey(verse.id, lang())];
  const effectiveText = (): string => {
    const own = current()?.text ?? "";
    return own !== "" ? own : tr(verse.text);
  };
  const effectiveLabel = (): string => {
    const own = current()?.label ?? "";
    if (own !== "") return own;
    return current()?.text ? tr(T.yourVersion) : tr(T.defaultVersion);
  };

  const store = (next: Edits): void => {
    edits = next;
    saveStored(STORE_KEY, edits);
  };

  const saveEdit = (text: string, label: string): void => {
    const key = editKey(verse.id, lang());
    const cleanText = text.trim().slice(0, MAX_TEXT);
    const cleanLabel = label.trim().slice(0, MAX_LABEL);
    const next: Record<string, Edit> = { ...edits };
    const sameAsDefault = cleanText === tr(verse.text).trim();
    const keptText = sameAsDefault ? "" : cleanText;
    if (keptText === "" && cleanLabel === "") delete next[key];
    else next[key] = { text: keptText, label: cleanLabel };
    store(next);
    message = tr(T.saved);
    editing = false;
    outcome = undefined;
    draw();
  };

  const restoreDefault = (): void => {
    const next: Record<string, Edit> = { ...edits };
    delete next[editKey(verse.id, lang())];
    store(next);
    message = tr(T.restored);
    editing = false;
    outcome = undefined;
    draw();
  };

  const verdictText = (result: { verdict: Verdict; percent: number }): string => {
    if (result.verdict === "empty") return tr(T.empty);
    if (result.verdict === "match") return tr(T.match);
    const template = result.verdict === "close" ? tr(T.close) : tr(T.different);
    return template.replace("{n}", String(result.percent));
  };

  function draw(): void {
    const picker = h(
      "select",
      {
        "aria-label": tr(T.choose),
        onchange: (e: Event) => {
          const target = e.target;
          if (!(target instanceof HTMLSelectElement)) return;
          verse = VERSES.find((v) => v.id === target.value) ?? verse;
          hidden = false;
          typed = "";
          outcome = undefined;
          editing = false;
          message = "";
          draw();
        },
      },
      ...VERSES.map((v) => h("option", { value: v.id, ...(v.id === verse.id ? { selected: true } : {}) }, v.ref)),
    );

    const answer = h("textarea", {
      rows: 4,
      maxlength: MAX_TEXT,
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: "false",
      placeholder: tr(T.typeLabel),
      "aria-label": tr(T.typeLabel),
      style: BOX,
    });
    answer.value = typed;
    answer.addEventListener("input", () => {
      typed = answer.value;
    });

    const kids: Child[] = [
      h("h2", {}, tr(T.title)),
      h("p", { class: "lead" }, tr(T.intro)),
      h("div", { class: "card" },
        h("label", {}, h("strong", {}, tr(T.choose)), picker),
        h("blockquote", { lang: lang() === "zh" ? "zh-Hans" : lang() }, hidden ? tr(T.hiddenNote) : effectiveText()),
        h("cite", {}, `${verse.ref} · ${effectiveLabel()}`),
        h("div", { class: "row" },
          h("button", {
            class: "btn",
            type: "button",
            onclick: () => {
              hidden = !hidden;
              draw();
            },
          }, hidden ? `👁 ${tr(T.show)}` : `🙈 ${tr(T.hide)}`),
          h("button", {
            class: "btn",
            type: "button",
            onclick: () => {
              editing = !editing;
              message = "";
              draw();
            },
          }, `✏️ ${tr(T.edit)}`))),
      h("div", { class: "card" },
        h("label", {}, h("strong", {}, tr(T.typeLabel)), answer),
        h("p", { class: "note" }, tr(T.tolerance)),
        h("div", { class: "row" },
          h("button", {
            class: "btn primary",
            type: "button",
            onclick: () => {
              outcome = checkRecollection(typed, effectiveText());
              if (outcome.verdict !== "empty") hidden = false; // reveal the verse so they can compare
              draw();
            },
          }, `✅ ${tr(T.check)}`),
          h("button", {
            class: "btn",
            type: "button",
            onclick: () => {
              typed = "";
              outcome = undefined;
              draw();
            },
          }, tr(T.clear))),
        outcome !== undefined && h("p", { role: "status", style: `${TONE[outcome.verdict]}margin:14px 0 0;padding:12px 14px;border-radius:12px;` }, verdictText(outcome))),
    ];

    if (editing) {
      const wording = h("textarea", { rows: 4, maxlength: MAX_TEXT, autocomplete: "off", spellcheck: "false", "aria-label": tr(T.editWording), style: BOX });
      wording.value = effectiveText();
      const label = h("input", { type: "text", maxlength: MAX_LABEL, autocomplete: "off", placeholder: tr(T.labelHint), "aria-label": tr(T.editLabel) });
      label.value = current()?.label ?? "";
      kids.push(
        h("div", { class: "card" },
          h("label", {}, h("strong", {}, tr(T.editWording)), wording),
          h("label", {}, h("strong", {}, tr(T.editLabel)), label),
          h("p", { class: "note" }, tr(T.editScope)),
          h("div", { class: "row" },
            h("button", { class: "btn primary", type: "button", onclick: () => saveEdit(wording.value, label.value) }, tr(T.save)),
            h("button", { class: "btn", type: "button", disabled: current() === undefined, onclick: restoreDefault }, tr(T.restore)),
            h("button", { class: "btn", type: "button", onclick: () => { editing = false; draw(); } }, tr(T.cancel)))),
      );
    }

    if (message !== "") kids.push(h("p", { class: "note", role: "status" }, message));
    kids.push(h("p", { class: "note" }, `🔒 ${tr(T.privacy)}`));

    root.replaceChildren(...kids.filter((k): k is Node => k instanceof Node));
  }

  draw();
  return () => {
    typed = ""; // practice text is never kept
    outcome = undefined;
  };
};

/** Only reached if the verse list were ever empty; keeps the page from crashing. */
function fallbackVerse(): Verse {
  return { id: "none", ref: "", text: L("", "", ""), thought: L("", "", ""), emoji: "📖", hue: 200 };
}
