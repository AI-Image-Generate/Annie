import { L, LANGS, getLang, h, pic, loadStored, saveStored, tr } from "../core";
import type { Lang, Text } from "../core";
import { VERSES, hiddenByDefault } from "../data/verses";
import type { Verse } from "../data/verses";
import type { View } from "../view";
import { durationPicker, versePlayer } from "../verse-player";
import type { PlayItem } from "../verse-player";
import { playItem } from "../data/play-item";
import { accountFavourites } from "../favourites";
import { EDITS_KEY, REVIEWS_KEY, noteChange, onMemoryReplaced, setVerseHidden, syncMemory, verseIsHidden } from "../memory-sync";
import { BIBLE_VERSIONS, BOOKS, bookName, findBook, passageRef, passageText, versionForLang } from "../bible";
import type { BibleVersionId } from "../bible";
import { completeCustom, customToVerse, inBibleOrder, loadCustom } from "../data/all-verses";
import { DAY, MINUTE, RATINGS, restartOlder, schedule, validReview } from "../schedule";
import { expandOnVerse, passageOfCustom, passageOfVerse } from "../verse-notes";
import type { Review } from "../schedule";
import { closestPicture } from "../data/closest-picture";
import {
  CUSTOM_KEY, DEFAULT_LABELS, HIDDEN_KEY, MAX_CUSTOM, MAX_CUSTOM_LABEL, MAX_CUSTOM_TEXT, MAX_PASSAGE,
  customId, parseCustom, parseHidden,
} from "../data/custom-verses";
import type { CustomVerse } from "../data/custom-verses";

const STORE_KEY = EDITS_KEY;
const MAX_TEXT = MAX_CUSTOM_TEXT;

/** A verse as the deck shows it: a built-in verse or one the visitor added. */
interface Card extends Verse {
  readonly picture: string;
  readonly version: Text;
  readonly custom: boolean;
}
const MAX_LABEL = 40;
const NEW_BATCH = 10;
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
  saved: L("Saved.", "已保存。", "সংরক্ষিত হয়েছে।"),
  restored: L("Default wording restored.", "已恢复默认经文。", "ডিফল্ট শব্দ ফিরিয়ে আনা হয়েছে।"),
  defaultVersion: L("Default: Berean Standard Bible", "默认:和合本(CUV)", "ডিফল্ট: খসড়া অনুবাদ (পর্যালোচনা বাকি)"),
  illustratedVersion: L("Berean Standard Bible (BSB)", "和合本 (CUV)", "Open Bengali Contemporary Version (OBCV)"),
  yourVersion: L("Your wording", "您的经文用字", "আপনার শব্দ"),
  privacy: L("Custom wording, added and hidden verses and review schedules are saved in your account and sync across your devices.", "自定义经文、添加和隐藏的经文以及复习计划保存在您的账户中，并在您的各设备间同步。", "নিজের লেখা, যোগ করা ও লুকানো পদ এবং পর্যালোচনার সময়সূচি আপনার অ্যাকাউন্টে সংরক্ষিত থাকে এবং সব ডিভাইসে সিঙ্ক হয়।"),
  addTen: L("Add 10 new verses", "添加10节新经文", "১০টি নতুন পদ যোগ করুন"),
  addedNew: L("New verses added: {n}.", "已添加新经文：{n} 节。", "নতুন পদ যোগ করা হয়েছে: {n}টি।"),
  addedLast: L(
    "Added the last {n} hidden verses. There are no more hidden verses.",
    "已添加最后 {n} 节隐藏经文。没有更多隐藏经文了。",
    "শেষ {n}টি লুকানো পদ যোগ করা হয়েছে। আর কোনো লুকানো পদ নেই।",
  ),
  noneHidden: L(
    "There are no more hidden verses. You can type in a new verse below, under Edit deck, Add verses.",
    "没有更多隐藏经文了。您可以在下方“编辑卡组”的“添加经文”中输入新经文。",
    "আর কোনো লুকানো পদ নেই। নিচে \"কার্ডের সেট সম্পাদনা করুন\"-এর \"পদ যোগ করুন\" অংশে নতুন পদ লিখতে পারেন।",
  ),
  playSet: L("Verses to play", "播放哪些经文", "কোন পদ চালাবেন"),
  playAll: L("All verses", "全部经文", "সব পদ"),
  addVerses: L("Add verses", "添加经文", "পদ যোগ করুন"),
  book: L("Bible book", "圣经书卷", "বাইবেলের পুস্তক"),
  chapter: L("Chapter", "章", "অধ্যায়"),
  fromVerse: L("From verse", "起始节", "শুরুর পদ"),
  toVerse: L("To verse", "结束节", "শেষ পদ"),
  fillFrom: L("Fill the wording from", "经文用字取自", "শব্দ নেওয়া হবে"),
  loading: L("Loading the wording…", "正在载入经文…", "পদ লোড হচ্ছে…"),
  loadFailed: L("The wording could not be loaded. Type or paste it instead.", "无法载入经文,请自行输入或粘贴。", "পদ লোড করা যায়নি। নিজে লিখুন বা পেস্ট করুন।"),
  addHint: L(
    "Choose a passage, check or change the wording and version, then save.",
    "选择经文,检查或修改经文用字和译本,然后保存。",
    "অংশটি বেছে নিন, শব্দ ও সংস্করণ দেখে নিন বা বদলান, তারপর সংরক্ষণ করুন।",
  ),
  addSave: L("Save verse", "保存经文", "পদ সংরক্ষণ করুন"),
  added: L("Added to your deck.", "已添加到您的卡组。", "আপনার সেটে যোগ হয়েছে।"),
  already: L("That passage is already in your deck.", "该经文已在您的卡组中。", "এই অংশটি আপনার সেটে আগেই আছে।"),
  tooMany: L("Your deck is full. Hide or edit an existing verse instead.", "卡组已满。请隐藏或修改现有经文。", "আপনার সেট ভরে গেছে। আগের পদ লুকান বা বদলান।"),
  tooLong: L("Choose at most 30 verses at a time.", "一次最多选择30节经文。", "একবারে সর্বোচ্চ ৩০টি পদ বেছে নিন।"),
  noWording: L("Please fill in the verse wording.", "请填写经文用字。", "অনুগ্রহ করে পদের শব্দ লিখুন।"),
  hide: L("Hide", "隐藏", "লুকান"),
  unhide: L("Unhide", "取消隐藏", "দেখান"),
  shownList: L("Unhidden verses", "未隐藏的经文", "দেখানো পদ"),
  hiddenList: L("Hidden verses", "已隐藏的经文", "লুকানো পদ"),
  hiddenNote: L("Hidden: not tested", "已隐藏:不会测试", "লুকানো: পরীক্ষায় আসবে না"),
  hidden: L("Hidden from the deck.", "已从卡组隐藏。", "সেট থেকে লুকানো হয়েছে।"),
  shown: L("Back in the deck.", "已放回卡组。", "সেটে ফিরিয়ে আনা হয়েছে।"),
  yourVerse: L("Your own verse", "您添加的经文", "আপনার যোগ করা পদ"),
  credits: L(
    "Texts: Berean Standard Bible (public domain), Chinese Union Version (public domain), and Open Bengali Contemporary Version, © Biblica, Inc., CC BY-SA 4.0 (original at open.bible; reformatted for this site).",
    "经文来源:Berean Standard Bible(公有领域)、和合本(公有领域)、Open Bengali Contemporary Version(© Biblica, Inc.,CC BY-SA 4.0,原文见 open.bible;已为本网站重新排版)。",
    "পদের উৎস: Berean Standard Bible (পাবলিক ডোমেইন), চীনা ইউনিয়ন সংস্করণ (পাবলিক ডোমেইন) এবং Open Bengali Contemporary Version, © Biblica, Inc., CC BY-SA 4.0 (মূল open.bible-এ; এই সাইটের জন্য নতুন বিন্যাসে)।",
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
function parseEdits(raw: unknown, ids: ReadonlySet<string>): Edits | null {
  if (!isRecord(raw)) return null;
  const out: Record<string, Edit> = {};
  for (const [key, value] of Object.entries(raw)) {
    const parts = key.split("|");
    const verseId = parts[0];
    const lang = parts[1];
    if (parts.length !== 2 || verseId === undefined || lang === undefined) continue;
    if (!ids.has(verseId) || !LANGS.some((l) => l.id === lang)) continue;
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


const REVIEW_KEY = REVIEWS_KEY;
type Reviews = Record<string, Review>;

function parseReviews(raw: unknown, ids: ReadonlySet<string>): Reviews | null {
  if (!isRecord(raw)) return null;
  const reviews: Reviews = {};
  const now = Date.now();
  for (const id of ids) {
    for (const lang of LANGS) {
      const key = editKey(id, lang.id);
      const value = raw[key];
      if (!isRecord(value)) continue;
      const review = validReview(value);
      if (review) reviews[key] = restartOlder(review, now);
    }
  }
  return reviews;
}

export const scriptureMemoryView: View = (root, param) => {
  const lang = getLang();
  const favourites = accountFavourites();
  let tableOpen = false;
  let custom: readonly CustomVerse[] = loadStored(CUSTOM_KEY, parseCustom, []);
  let hidden: ReadonlySet<string> = loadStored(HIDDEN_KEY, parseHidden, new Set<string>());
  const knownIds = (): Set<string> => new Set([...VERSES.map((v) => v.id), ...custom.map((c) => c.id)]);
  let edits: Edits = loadStored(STORE_KEY, (raw) => parseEdits(raw, knownIds()), {});
  let reviews: Reviews = loadStored(REVIEW_KEY, (raw) => parseReviews(raw, knownIds()), {});
  const keyOf = (verse: Verse): string => editKey(verse.id, lang);
  const builtIn = (v: Verse): Card => ({
    ...v, picture: v.id, version: hiddenByDefault(v.id) ? T.illustratedVersion : T.defaultVersion, custom: false,
  });
  const customCard = (c: CustomVerse): Card => ({
    ...customToVerse(c, lang),
    picture: c.picture,
    version: L(c.labels.en || tr(T.yourVerse), c.labels.zh || tr(T.yourVerse), c.labels.bn || tr(T.yourVerse)),
    custom: true,
  });
  /** Every verse in the chosen deck, including hidden ones (the table lists them all). */
  const deckAll = (): readonly Card[] => {
    return [...VERSES.map(builtIn), ...custom.map(customCard)];
  };
  const savedIds = (): string => [...VERSES, ...custom].filter((card) => favourites?.has(card.id)).map((card) => card.id).join(",");
  /** A favourite is never hidden. */
  const isHidden = (id: string): boolean => verseIsHidden(hidden, id) && !(favourites?.has(id) ?? false);
  /** The verses that are tested: the deck without hidden verses. */
  const cards = (): readonly Card[] => deckAll().filter((card) => !isHidden(card.id));
  const dueCards = (): Card[] => {
    const now = Date.now();
    const due = (verse: Verse): number => reviews[keyOf(verse)]?.due ?? 0;
    return cards().filter((verse) => due(verse) <= now).sort((a, b) => due(a) - due(b));
  };
  let verse: Card | undefined = cards().find((v) => v.id === param) ?? dueCards()[0] ?? cards()[0];
  let revealed = false;
  let editing = false;
  let message = "";
  /** Result of Add 10 new verses, kept until the next verse is chosen. */
  let notice = "";
  /** True when Add 10 new verses found nothing left, so the Add verses panel repeats the notice. */
  let noneLeft = false;
  /** Whether Expand on Verse is open for the verse on screen; it closes whenever another verse is chosen. */
  let expandOpen = false;
  const drafts = new Map<string, Edit>();
  const tableNotices = new Map<string, string>();
  const locale = lang === "zh" ? "zh-Hans" : lang;
  const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const minutes = new Intl.NumberFormat(locale, { style: "unit", unit: "minute", unitDisplay: "short" });
  const days = new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "short" });

  let playEverything = false;
  let playMinutes = 10;
  const player = versePlayer(() => ({
    items: inBibleOrder(playEverything ? deckAll() : cards()).map((card): PlayItem => {
      const edited = edits[keyOf(card)]?.text ?? "";
      return edited === "" && !card.custom ? playItem(card) : { ref: card.ref, text: edited || tr(card.text), audio: null };
    }),
    minutes: playMinutes,
  }));

  function choose(next: Card | undefined, focus = false): void {
    verse = next;
    revealed = false;
    editing = false;
    tableOpen = false;
    message = "";
    notice = "";
    noneLeft = false;
    expandOpen = false;
    draw(focus ? "prompt" : undefined);
  }

  /** Unhide the next hidden verses (up to ten, in deck order) and start on them. */
  function addNewVerses(): void {
    const batch = deckAll().filter((card) => isHidden(card.id)).slice(0, NEW_BATCH);
    if (batch.length === 0) {
      notice = tr(T.noneHidden);
      noneLeft = true;
      tableOpen = true;
      draw();
      const panel = root.querySelector<HTMLElement>(".memory-add");
      panel?.scrollIntoView({ block: "start" });
      panel?.querySelector<HTMLElement>("select")?.focus({ preventScroll: true });
      return;
    }
    for (const card of batch) hidden = setVerseHidden(card.id, false);
    notice = tr(batch.length < NEW_BATCH ? T.addedLast : T.addedNew).replace("{n}", String(batch.length));
    noneLeft = false;
    verse = dueCards()[0] ?? cards()[0];
    revealed = false;
    editing = false;
    tableOpen = false;
    message = "";
    expandOpen = false;
    draw("prompt");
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
    noteChange();
    if ((text || standard) !== oldText && reviews[key]) {
      delete reviews[key];
      saveStored(REVIEW_KEY, reviews);
      noteChange();
    }
  }

  // State of the "Add verses" panel; kept here so it survives the page being redrawn.
  let addBook = "JHN";
  let addChapter = 3;
  let addFrom = 16;
  let addTo = 16;
  let addVersion: BibleVersionId = versionForLang(lang);
  let addWording = "";
  let addLabel = DEFAULT_LABELS[lang];
  let addMessage = "";
  let fillToken = 0;
  const clamp = (n: number, low: number, high: number): number => Math.min(Math.max(n, low), Math.max(low, high));

  function addPanel(): HTMLElement {
    const options = (from: number, to: number, current: number): HTMLElement[] =>
      Array.from({ length: Math.max(0, to - from + 1) }, (_, i) =>
        h("option", { value: String(from + i), selected: from + i === current }, String(from + i)));
    const book = h("select", { "aria-label": tr(T.book) },
      ...BOOKS.map((b) => h("option", { value: b.code, selected: b.code === addBook }, bookName(b, lang))));
    const chapter = h("select", { "aria-label": tr(T.chapter) });
    const fromSelect = h("select", { "aria-label": tr(T.fromVerse) });
    const toSelect = h("select", { "aria-label": tr(T.toVerse) });
    const versionSelect = h("select", { "aria-label": tr(T.fillFrom) },
      ...BIBLE_VERSIONS.map((v) => h("option", { value: v.id, selected: v.id === addVersion }, tr(v.name))));
    const wording = h("textarea", { rows: 3, maxlength: MAX_TEXT, "aria-label": tr(T.editWording) });
    const label = h("input", { type: "text", maxlength: MAX_CUSTOM_LABEL, "aria-label": tr(T.editLabel) });
    const status = h("p", { class: "note", role: "status" }, addMessage);
    wording.value = addWording;
    label.value = addLabel;

    const syncLists = (): void => {
      const chapters = findBook(addBook)?.verses ?? [];
      addChapter = clamp(addChapter, 1, chapters.length);
      const count = chapters[addChapter - 1] ?? 1;
      addFrom = clamp(addFrom, 1, count);
      const last = Math.min(count, addFrom + MAX_PASSAGE - 1);
      addTo = clamp(addTo, addFrom, last);
      chapter.replaceChildren(...options(1, chapters.length, addChapter));
      fromSelect.replaceChildren(...options(1, count, addFrom));
      toSelect.replaceChildren(...options(addFrom, last, addTo));
    };
    const fill = (): void => {
      const token = ++fillToken;
      addLabel = addVersion.toUpperCase();
      label.value = addLabel;
      addWording = "";
      wording.value = "";
      addMessage = tr(T.loading);
      status.textContent = addMessage;
      void passageText(addVersion, addBook, addChapter, addFrom, addTo).then((text) => {
        if (token !== fillToken) return;
        addWording = text ?? "";
        addMessage = text === null ? tr(T.loadFailed) : "";
        if (wording.isConnected) {
          wording.value = addWording;
          status.textContent = addMessage;
        }
      });
    };
    const changed = (): void => { syncLists(); fill(); };
    book.addEventListener("change", () => { addBook = book.value; addChapter = 1; addFrom = 1; addTo = 1; changed(); });
    chapter.addEventListener("change", () => { addChapter = Number(chapter.value); addFrom = 1; addTo = 1; changed(); });
    fromSelect.addEventListener("change", () => { addFrom = Number(fromSelect.value); addTo = addFrom; changed(); });
    toSelect.addEventListener("change", () => { addTo = Number(toSelect.value); changed(); });
    versionSelect.addEventListener("change", () => {
      const next = BIBLE_VERSIONS.find((v) => v.id === versionSelect.value);
      if (next) addVersion = next.id;
      fill();
    });
    wording.addEventListener("input", () => { addWording = wording.value; });
    label.addEventListener("input", () => { addLabel = label.value; });
    syncLists();
    if (addWording === "" && addMessage === "") fill();

    const save = h("button", { class: "btn primary", type: "button", onclick: () => {
      const text = wording.value.trim();
      const found = findBook(addBook);
      const id = customId(addBook, addChapter, addFrom, addTo);
      const problem = found === undefined || text === "" ? T.noWording
        : custom.some((c) => c.id === id) ? T.already
        : custom.length >= MAX_CUSTOM ? T.tooMany
        : addTo - addFrom >= MAX_PASSAGE ? T.tooLong : null;
      if (found === undefined || problem !== null) {
        addMessage = tr(problem ?? T.noWording);
        status.textContent = addMessage;
        return;
      }
      const [book0, chapter0, from0, to0, label0] = [addBook, addChapter, addFrom, addTo, label.value.trim()];
      void (async () => {
        const texts = { en: "", zh: "", bn: "" };
        const labels = { ...DEFAULT_LABELS };
        for (const version of BIBLE_VERSIONS) {
          if (version.id === addVersion) {
            texts[version.lang] = text.slice(0, MAX_TEXT);
            labels[version.lang] = label0.slice(0, MAX_CUSTOM_LABEL);
          } else {
            texts[version.lang] = (await passageText(version.id, book0, chapter0, from0, to0)) ?? "";
          }
        }
        const picture = closestPicture(texts.en || text, passageRef(found, chapter0, from0, to0, "en"));
        const record: CustomVerse = { id, book: book0, chapter: chapter0, from: from0, to: to0, texts, labels, picture };
        custom = [...custom, record];
        saveStored(CUSTOM_KEY, custom);
        noteChange();
        verse ??= dueCards()[0];
        addMessage = tr(T.added);
        tableOpen = true;
        draw();
      })();
    } }, tr(T.addSave));

    return h("div", { class: "memory-editor memory-add" },
      h("h3", {}, tr(T.addVerses)),
      noneLeft ? h("p", { class: "note" }, notice) : null,
      h("p", { class: "note" }, tr(T.addHint)),
      h("div", { class: "row" },
        h("label", {}, tr(T.book), book),
        h("label", {}, tr(T.chapter), chapter),
        h("label", {}, tr(T.fromVerse), fromSelect),
        h("label", {}, tr(T.toVerse), toSelect)),
      h("label", {}, tr(T.fillFrom), versionSelect),
      h("label", {}, tr(T.editWording), wording),
      h("label", {}, tr(T.editLabel), label),
      h("div", { class: "row" }, save),
      status,
      h("p", { class: "note" }, tr(T.credits)),
    );
  }
  function deckTable(): HTMLElement {
    const tableOf = (list: readonly Card[], title: string): HTMLElement => h("table", { "aria-label": title },
      h("thead", {}, h("tr", {}, ...[T.reference, T.editWording, T.editLabel, T.favouriteDeck, T.actions]
        .map((label) => h("th", { scope: "col" }, tr(label))))),
      h("tbody", {}, ...list.map((card) => {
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
        const rowHidden = isHidden(card.id);
        const toggleHidden = h("button", { type: "button", class: "btn", disabled: favourites?.has(card.id) ?? false, "data-deck-action": `hide-${card.id}`, onclick: () => {
          hidden = setVerseHidden(card.id, !rowHidden);
          if (verse?.id === card.id && !rowHidden) {
            verse = dueCards()[0] ?? cards()[0];
            revealed = false;
          }
          updateRow(rowHidden ? tr(T.shown) : tr(T.hidden), "hide");
        } }, rowHidden ? tr(T.unhide) : tr(T.hide));
        return h("tr", { class: rowHidden ? "memory-hidden" : "" },
          h("th", { scope: "row" }, card.ref, rowHidden ? h("small", { class: "note" }, ` ${tr(T.hiddenNote)}`) : null),
          h("td", {}, wording),
          h("td", {}, label),
          h("td", {}, h("input", {
            type: "checkbox",
            checked: favourites?.has(card.id) ?? false,
            disabled: favourites === null,
            "aria-label": `${tr(T.favouriteDeck)} · ${card.ref}`,
            onchange: () => {
              favourites?.toggle(card.id);
              if (favourites?.has(card.id)) hidden = setVerseHidden(card.id, false);
            },
          })),
          h("td", {},
            h("button", { type: "button", class: "btn", "data-deck-action": `save-${card.id}`, onclick: () => {
              saveWording(card, wording.value, label.value);
              updateRow(tr(T.saved), "save");
            } }, tr(T.save)),
            reset, toggleHidden, status),
        );
      })),
    );
    const ordered = inBibleOrder(deckAll());
    const section = (title: string, list: readonly Card[]): readonly HTMLElement[] => [
      h("h3", {}, `${title} (${list.length})`),
      h("div", { class: "editable-table-scroll" }, tableOf(list, title)),
    ];
    const details = h("details", { class: "card editable-table memory-deck", open: tableOpen },
      h("summary", {}, tr(T.editDeck)), addPanel(),
      ...section(tr(T.shownList), ordered.filter((card) => !isHidden(card.id))),
      ...section(tr(T.hiddenList), ordered.filter((card) => isHidden(card.id))));
    details.addEventListener("toggle", () => { if (details.isConnected) tableOpen = details.open; });
    return details;
  }

  function draw(focus?: "prompt" | "answer" | "edit"): void {
    const due = dueCards();
    if (verse && isHidden(verse.id)) {
      verse = due[0] ?? cards()[0];
      revealed = false;
    }
    const picker = h("select", {
      "aria-label": tr(T.choose),
      onchange: () => {
        choose(cards().find((v) => v.id === picker.value));
        root.querySelector("select")?.focus();
      },
    },
    h("option", { value: "", disabled: true, selected: !verse }, tr(T.choose)),
    ...cards().map((v) => h("option", { value: v.id, selected: v.id === verse?.id }, v.ref)));

    const section = h("section", { class: "memory-review" });
    const expand = verse !== undefined && revealed
      ? expandOnVerse(
        verse.custom ? passageOfCustom(custom.find((c) => c.id === verse?.id) ?? { book: "", chapter: 0, from: 0, to: 0 }) : passageOfVerse(verse.id),
        verse.id,
        expandOpen,
        () => { expandOpen = !expandOpen; draw(); },
      )
      : null;
    const playSet = h("select", { onchange: () => { playEverything = playSet.value === "all"; player.stop(); } },
      h("option", { value: "shown", selected: !playEverything }, tr(T.shownList)),
      h("option", { value: "all", selected: playEverything }, tr(T.playAll)));
    root.replaceChildren(
      h("div", { class: "row memory-title" }, h("h2", {}, tr(T.title)),
        h("label", {}, tr(T.playSet), playSet),
        durationPicker(playMinutes, (minutes) => { playMinutes = minutes; player.stop(); }),
        player.element),
      h("p", { class: "lead" }, tr(T.intro)),
      h("div", { class: "row memory-toolbar" },
        h("label", {}, tr(T.choose), picker),
        h("span", { class: "note" }, tr(T.due).replace("{n}", String(due.length))),
        due.length > 0 && verse?.id !== due[0]?.id
          ? h("button", { class: "btn", type: "button", onclick: () => choose(dueCards()[0], true) }, tr(T.review))
          : null,
        verse === undefined
          ? h("button", { class: "btn primary", type: "button", onclick: addNewVerses }, tr(T.addTen))
          : null,
      ),
      ...(notice ? [h("p", { class: "note", role: "status" }, notice)] : []),
      section,
      ...(expand === null ? [] : [expand]),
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
    const version = edit?.label || (edit?.text ? tr(T.yourVersion) : tr(current.version));
    const review = reviews[key];
    const heading = h("h3", { tabindex: -1 }, current.ref);
    const answer = h("blockquote", { lang: locale, tabindex: -1 }, text);
    const show = h("button", {
      class: "btn primary", type: "button",
      onclick: () => { revealed = true; tableOpen = false; draw("answer"); },
    }, tr(T.show));
    const ratingButtons = RATINGS.map((rating) => {
      const { interval } = schedule(rating, review, Date.now());
      const delay = interval < DAY ? minutes.format(Math.round(interval / MINUTE)) : days.format(Math.round(interval / DAY));
      return h("button", {
        class: rating === "good" ? "btn primary" : "btn", type: "button",
        onclick: () => {
          reviews = { ...reviews, [key]: schedule(rating, review, Date.now()) };
          saveStored(REVIEW_KEY, reviews);
          noteChange();
          choose(dueCards()[0], true);
        },
      }, tr(T[rating]), h("small", {}, delay));
    });
    section.append(h("div", { class: "daily" },
      h("figure", { class: "stage" }, pic(current.picture, current.ref, current)),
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
  void completeCustom().then((changed) => {
    if (!changed) return;
    custom = loadCustom();
    if (!editing) draw();
  });
  let previous = savedIds();
  const stop = favourites?.listen(() => {
    const current = savedIds();
    if (current === previous) return;
    previous = current;
    if (editing) return;
    if (!verse) verse = dueCards()[0] ?? cards()[0];
    draw();
  });
  const refresh = (): void => {
    favourites?.refresh();
    void syncMemory();
  };
  const stopSync = onMemoryReplaced(() => {
    custom = loadStored(CUSTOM_KEY, parseCustom, []);
    hidden = loadStored(HIDDEN_KEY, parseHidden, new Set<string>());
    edits = loadStored(STORE_KEY, (raw) => parseEdits(raw, knownIds()), {});
    reviews = loadStored(REVIEW_KEY, (raw) => parseReviews(raw, knownIds()), {});
    if (verse !== undefined && !cards().some((card) => card.id === verse?.id)) verse = dueCards()[0] ?? cards()[0];
    if (!editing) draw();
  });
  window.addEventListener("focus", refresh);
  window.addEventListener("online", refresh);
  refresh();
  return () => {
    player.dispose();
    stop?.();
    stopSync();
    window.removeEventListener("focus", refresh);
    window.removeEventListener("online", refresh);
  };
};
