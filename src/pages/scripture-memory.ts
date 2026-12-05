import { L, LANGS, getLang, h, pic, loadStored, saveStored, tr } from "../core";
import type { Lang, Text } from "../core";
import { VERSES } from "../data/verses";
import type { Verse } from "../data/verses";
import type { View } from "../view";
import { accountFavourites } from "../favourites";

const STORE_KEY = "annie.scripture-memory.v1";
const MAX_TEXT = 600;
const MAX_LABEL = 40;
const T = {
  title: L("Scripture memory", "背经文", "বাইবেলের পদ মুখস্থ"),

  intro: L("Recall the verse from its picture and reference, then show the answer and rate yourself.", "看图片和经文出处回想经文，然后显示答案并给自己评分。", "ছবি ও পদের সূত্র দেখে মনে করুন, তারপর উত্তর দেখে নিজেকে মূল্যায়ন করুন।"),
  choose: L("Choose a verse", "选择经文", "পদ বেছে নিন"),
  deck: L("Deck", "卡组", "কার্ডের সেট"),
  allDeck: L("All verses", "全部经文", "সব পদ"),
  favouriteDeck: L("Favourites", "收藏经文", "প্রিয় পদ"),
  emptyDeck: L("Save verses on the Daily Verse page to add them to this deck.", "在每日经文页面收藏经文，即可添加到此卡组。", "এই সেটে যোগ করতে দৈনিক পদ পৃষ্ঠায় পদ সংরক্ষণ করুন।"),
  daily: L("Daily Verse", "每日经文", "দৈনিক পদ"),
  editDeck: L("Edit deck", "编辑卡组", "কার্ডের সেট সম্পাদনা করুন"),
  reference: L("Verse", "经文出处", "পদ"),
  actions: L("Actions", "操作", "কাজ"),
  show: L("Show answer", "显示答案", "উত্তর দেখুন"),
  grade: L("How well did you remember?", "您记得怎么样？", "কতটা মনে ছিল?"),
  again: L("Again", "重来", "আবার"),
  hard: L("Hard", "困难", "কঠিন"),
  good: L("Good", "良好", "ভালো"),
  easy: L("Easy", "容易", "সহজ"),
  due: L("Due for review: {n}", "待复习：{n}", "পর্যালোচনার জন্য বাকি: {n}"),
  done: L("All caught up. Choose a verse to practise early.", "已完成复习。您可以选择一节经文提前练习。", "সব পর্যালোচনা শেষ। চাইলে আগেই একটি পদ অনুশীলন করুন।"),
  next: L("Next review: {date}", "下次复习：{date}", "পরবর্তী পর্যালোচনা: {date}"),
  review: L("Review due cards", "复习到期的卡片", "বাকি কার্ড পর্যালোচনা করুন"),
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
  privacy: L("Custom wording and review schedules are saved in this browser.", "自定义经文和复习计划保存在此浏览器中。", "নিজের লেখা ও পর্যালোচনার সময়সূচি এই ব্রাউজারে সংরক্ষিত থাকে।"),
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


const REVIEW_KEY = "annie.scripture-memory.reviews.v1";
const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const MAX_INTERVAL = 365 * DAY;
const RATINGS = ["again", "hard", "good", "easy"] as const;
type Rating = typeof RATINGS[number];
interface Review {
  readonly due: number;
  readonly interval: number;
}
type Reviews = Record<string, Review>;

function parseReviews(raw: unknown): Reviews | null {
  if (!isRecord(raw)) return null;
  const reviews: Reviews = {};
  for (const verse of VERSES) {
    for (const lang of LANGS) {
      const key = editKey(verse.id, lang.id);
      const value = raw[key];
      if (!isRecord(value)) continue;
      const { due, interval } = value;
      if (typeof due === "number" && Number.isFinite(due) && due >= 0 &&
          due <= 8.64e15 && typeof interval === "number" &&
          Number.isFinite(interval) && interval >= MINUTE && interval <= MAX_INTERVAL) {
        reviews[key] = { due, interval };
      }
    }
  }
  return reviews;
}

function nextInterval(rating: Rating, previous: number): number {
  if (rating === "again") return 10 * MINUTE;
  const days = previous / DAY;
  const { minimum, factor } = {
    hard: { minimum: 1, factor: 1.2 },
    good: { minimum: 3, factor: 2 },
    easy: { minimum: 7, factor: 3 },
  }[rating];
  return Math.min(MAX_INTERVAL, Math.max(minimum, Math.ceil(days * factor)) * DAY);
}



export const scriptureMemoryView: View = (root, param) => {
  const lang = getLang();
  const favourites = accountFavourites();
  let favouriteDeck = param === "favourites";
  let tableOpen = false;
  let edits: Edits = loadStored(STORE_KEY, parseEdits, {});
  let reviews: Reviews = loadStored(REVIEW_KEY, parseReviews, {});
  const keyOf = (verse: Verse): string => editKey(verse.id, lang);
  const cards = (): readonly Verse[] =>
    favouriteDeck ? VERSES.filter((verse) => favourites?.has(verse.id)) : VERSES;
  const dueCards = (): Verse[] => {
    const now = Date.now();
    const due = (verse: Verse): number => reviews[keyOf(verse)]?.due ?? 0;
    return cards().filter((verse) => due(verse) <= now).sort((a, b) => due(a) - due(b));
  };
  let verse = VERSES.find((v) => v.id === param) ?? dueCards()[0];
  let revealed = false;
  let editing = false;
  let message = "";
  const drafts = new Map<string, Edit>();
  const tableNotices = new Map<string, string>();
  const locale = lang === "zh" ? "zh-Hans" : lang;
  const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const minutes = new Intl.NumberFormat(locale, { style: "unit", unit: "minute", unitDisplay: "short" });
  const days = new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "short" });

  function choose(next: Verse | undefined, focus = false): void {
    verse = next;
    revealed = false;
    editing = false;
    tableOpen = false;
    message = "";
    draw(focus ? "prompt" : undefined);
  }

  function saveWording(card: Verse, wording: string, label: string): void {
    const key = keyOf(card);
    const standard = tr(card.text);
    const text = wording.trim() === standard.trim() ? "" : wording.trim();
    const name = label.trim();
    const oldText = edits[key]?.text || standard;
    const next = { ...edits };
    if (text === "" && name === "") delete next[key];
    else next[key] = { text, label: name };
    edits = next;
    drafts.delete(key);
    saveStored(STORE_KEY, edits);
    if ((text || standard) !== oldText && reviews[key]) {
      delete reviews[key];
      saveStored(REVIEW_KEY, reviews);
    }
  }

  function deckTable(): HTMLElement {
    const table = h("table", { "aria-label": tr(T.editDeck) },
      h("thead", {}, h("tr", {}, ...[T.reference, T.editWording, T.editLabel, T.favouriteDeck, T.actions]
        .map((label) => h("th", { scope: "col" }, tr(label))))),
      h("tbody", {}, ...cards().map((card) => {
        const key = keyOf(card);
        const current = edits[key];
        const draft = drafts.get(key);
        const wording = h("textarea", { rows: 2, maxlength: MAX_TEXT, "aria-label": `${tr(T.editWording)} · ${card.ref}` });
        wording.value = draft?.text ?? (current?.text || tr(card.text));
        const label = h("input", { type: "text", maxlength: MAX_LABEL, "aria-label": `${tr(T.editLabel)} · ${card.ref}` });
        label.value = draft?.label ?? current?.label ?? "";
        const remember = (): void => { drafts.set(key, { text: wording.value, label: label.value }); };
        wording.addEventListener("input", remember);
        label.addEventListener("input", remember);
        const status = h("span", { role: "status", class: "note" }, tableNotices.get(key) ?? "");
        const updateRow = (notice: string, action: string): void => {
          tableNotices.set(key, notice);
          tableOpen = true;
          draw();
          root.querySelector<HTMLElement>(`[data-deck-action="${action}-${card.id}"]`)?.focus();
        };
        const reset = h("button", { type: "button", class: "btn", "data-deck-action": `reset-${card.id}`, onclick: () => {
          saveWording(card, "", "");
          updateRow(tr(T.restored), "reset");
        } }, tr(T.restore));
        return h("tr", {},
          h("th", { scope: "row" }, card.ref),
          h("td", {}, wording),
          h("td", {}, label),
          h("td", {}, h("input", {
            type: "checkbox",
            checked: favourites?.has(card.id) ?? false,
            disabled: favourites === null,
            "aria-label": `${tr(T.favouriteDeck)} · ${card.ref}`,
            onchange: () => favourites?.toggle(card.id),
          })),
          h("td", {},
            h("button", { type: "button", class: "btn", "data-deck-action": `save-${card.id}`, onclick: () => {
              saveWording(card, wording.value, label.value);
              updateRow(tr(T.saved), "save");
            } }, tr(T.save)),
            reset, status),
        );
      })),
    );
    const details = h("details", { class: "card editable-table memory-deck", open: tableOpen },
      h("summary", {}, tr(T.editDeck)), h("div", { class: "editable-table-scroll" }, table));
    details.addEventListener("toggle", () => { if (details.isConnected) tableOpen = details.open; });
    return details;
  }

  function draw(focus?: "prompt" | "answer" | "edit"): void {
    const due = dueCards();
    if (favouriteDeck && verse && !favourites?.has(verse.id)) {
      verse = due[0] ?? cards()[0];
      revealed = false;
    }
    const picker = h("select", {
      "aria-label": tr(T.choose),
      onchange: () => {
        choose(VERSES.find((v) => v.id === picker.value));
        root.querySelector("select")?.focus();
      },
    },
    h("option", { value: "", disabled: true, selected: !verse }, tr(T.choose)),
    ...cards().map((v) => h("option", { value: v.id, selected: v.id === verse?.id }, v.ref)));
    const deck = h("select", { "aria-label": tr(T.deck), onchange: () => {
      favouriteDeck = deck.value === "favourites";
      choose(dueCards()[0] ?? cards()[0]);
      root.querySelector("select")?.focus();
    } },
    h("option", { value: "all", selected: !favouriteDeck }, tr(T.allDeck)),
    h("option", { value: "favourites", selected: favouriteDeck }, tr(T.favouriteDeck)));

    const section = h("section", { class: "memory-review" });
    root.replaceChildren(
      h("h2", {}, tr(T.title)),
      h("p", { class: "lead" }, tr(T.intro)),
      h("div", { class: "row memory-toolbar" },
        h("label", {}, tr(T.deck), deck),
        h("label", {}, tr(T.choose), picker),
        h("span", { class: "note" }, tr(T.due).replace("{n}", String(due.length))),
        due.length > 0 && verse?.id !== due[0]?.id
          ? h("button", { class: "btn", type: "button", onclick: () => choose(dueCards()[0], true) }, tr(T.review))
          : null,
      ),
      section,
      deckTable(),
      h("p", { class: "note" }, tr(T.privacy)),
    );

    const current = verse;
    if (!current) {
      const empty = cards().length === 0;
      const nextDue = Math.min(...cards().map((v) => reviews[keyOf(v)]?.due ?? Infinity));
      const done = h("p", { class: "card", tabindex: -1 }, empty ? tr(T.emptyDeck) : tr(T.done),
        empty ? h("small", {}, h("a", { href: "#/daily" }, tr(T.daily))) : null,
        Number.isFinite(nextDue) ? h("small", {}, tr(T.next).replace("{date}", formatDate.format(nextDue))) : null);
      section.append(done);
      if (focus === "prompt") done.focus();
      return;
    }

    const key = keyOf(current);
    const edit = edits[key];
    const text = edit?.text || tr(current.text);
    const version = edit?.label || (edit?.text ? tr(T.yourVersion) : tr(T.defaultVersion));
    const review = reviews[key];
    const heading = h("h3", { tabindex: -1 }, current.ref);
    const answer = h("blockquote", { lang: locale, tabindex: -1 }, text);
    const show = h("button", {
      class: "btn primary", type: "button",
      onclick: () => { revealed = true; tableOpen = false; draw("answer"); },
    }, tr(T.show));
    const ratingButtons = RATINGS.map((rating) => {
      const interval = nextInterval(rating, review?.interval ?? 0);
      const delay = interval < DAY ? minutes.format(interval / MINUTE) : days.format(interval / DAY);
      return h("button", {
        class: rating === "good" ? "btn primary" : "btn", type: "button",
        onclick: () => {
          reviews = { ...reviews, [key]: { due: Date.now() + interval, interval } };
          saveStored(REVIEW_KEY, reviews);
          choose(dueCards()[0], true);
        },
      }, tr(T[rating]), h("small", {}, delay));
    });
    section.append(h("div", { class: "daily" },
      h("figure", { class: "stage" }, pic(current.id, current.ref, current)),
      h("div", { class: "card verse-card" },
        heading,
        revealed ? answer : null,
        h("p", { class: "note" }, version),
        review && review.due > Date.now()
          ? h("p", { class: "note" }, tr(T.next).replace("{date}", formatDate.format(review.due)))
          : null,
        revealed
          ? h("div", {}, h("p", {}, tr(T.grade)), h("div", { class: "row memory-ratings" }, ...ratingButtons))
          : show,
        h("div", { class: "row" },
          h("button", {
            class: "btn", type: "button", "aria-expanded": String(editing),
            onclick: () => { editing = !editing; message = ""; draw(editing ? "edit" : "prompt"); },
          }, tr(T.edit))),
        message ? h("p", { class: "note", role: "status" }, message) : null,
      ),
    ));

    if (editing) {
      const wording = h("textarea", { rows: 4, maxlength: MAX_TEXT });
      wording.value = text;
      const label = h("input", { type: "text", maxlength: MAX_LABEL, placeholder: tr(T.labelHint) });
      label.value = edit?.label ?? "";
      const save = (nextText: string, nextLabel: string, notice: string): void => {
        saveWording(current, nextText, nextLabel);
        editing = false;
        revealed = false;
        message = notice;
        draw("prompt");
      };
      section.append(h("form", {
        class: "card memory-editor",
        onsubmit: (event: Event) => {
          event.preventDefault();
          const value = wording.value.trim();
          save(value === tr(current.text).trim() ? "" : value, label.value.trim(), tr(T.saved));
        },
      },
      h("label", {}, tr(T.editWording), wording),
      h("label", {}, tr(T.editLabel), label),
      h("p", { class: "note" }, tr(T.editScope)),
      h("div", { class: "row" },
        h("button", { class: "btn primary", type: "submit" }, tr(T.save)),
        h("button", { class: "btn", type: "button", disabled: !edit,
          onclick: () => save("", "", tr(T.restored)) }, tr(T.restore)),
        h("button", { class: "btn", type: "button",
          onclick: () => { editing = false; draw("prompt"); } }, tr(T.cancel)),
      )));
      if (focus === "edit") wording.focus();
    }
    if (focus === "prompt") heading.focus();
    if (focus === "answer") answer.focus();
  }

  draw();
  let previous = VERSES.filter((card) => favourites?.has(card.id)).map((card) => card.id).join(",");
  const stop = favourites?.listen(() => {
    const current = VERSES.filter((card) => favourites.has(card.id)).map((card) => card.id).join(",");
    if (current === previous) return;
    previous = current;
    if (editing) return;
    if (favouriteDeck && !verse) {
      verse = dueCards()[0] ?? cards()[0];
    }
    draw();
  });
  const refresh = (): void => favourites?.refresh();
  window.addEventListener("focus", refresh);
  window.addEventListener("online", refresh);
  refresh();
  return () => {
    stop?.();
    window.removeEventListener("focus", refresh);
    window.removeEventListener("online", refresh);
  };
};
