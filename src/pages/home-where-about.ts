import { fill, h, pic, shuffle, pick, tr } from "../core";
import type { Child } from "../core";
import { u } from "../ui-text";
import type { UiKey } from "../ui-text";
import { verseOfDay } from "../data/all-verses";
import { OUTFITS, PLACES, WEATHERS, allCombos, isAllowed, whereArt, whereCaption, whereImage } from "../data/where";
import type { Option } from "../data/where";
import { VERSION } from "../version";
import type { View } from "../view";

export interface Feature {
  readonly route: string;
  readonly nav: UiKey;
  readonly emoji: string;
  readonly hue: number;
  readonly blurb: UiKey;
}

export const FEATURES: readonly Feature[] = [
  { route: "where", nav: "nav_where", emoji: "🏖️", hue: 195, blurb: "blurb_where" },
  { route: "stories", nav: "nav_stories", emoji: "📖", hue: 30, blurb: "blurb_stories" },
  { route: "daily", nav: "nav_daily", emoji: "🌅", hue: 45, blurb: "blurb_daily" },
  { route: "memory", nav: "nav_memory", emoji: "🧠", hue: 205, blurb: "blurb_memory" },
  { route: "games", nav: "nav_games", emoji: "🎮", hue: 270, blurb: "blurb_games" },
  { route: "songs", nav: "nav_songs", emoji: "🎶", hue: 140, blurb: "blurb_songs" },
  { route: "cards", nav: "nav_cards", emoji: "💌", hue: 330, blurb: "blurb_cards" },
  { route: "jar", nav: "nav_jar", emoji: "🫙", hue: 170, blurb: "blurb_jar" },
];

export const homeView: View = (root) => {
  const verse = verseOfDay(new Date());
  root.append(
    h(
      "section",
      { class: "hero" },
      h("div", { class: "hero-text" }, h("h1", {}, u("hello")), h("p", {}, u("hello_sub")), h("a", { class: "btn primary", href: "#/where" }, u("nav_where"))),
      h("div", { class: "hero-art" }, pic("annie-hero", "Annie", { emoji: "🌞", hue: 195 })),
    ),
    h(
      "a",
      { class: "card verse-teaser", href: "#/daily" },
      h("small", {}, u("verse_today")),
      h("blockquote", {}, tr(verse.text)),
      h("cite", {}, verse.ref),
    ),
    h(
      "section",
      { class: "tiles" },
      ...FEATURES.map((f) =>
        h(
          "a",
          { class: "tile", href: `#/${f.route}`, style: `--hue:${f.hue}` },
          h("span", { class: "tile-emoji", "aria-hidden": "true" }, f.emoji),
          h("strong", {}, u(f.nav)),
          h("span", {}, u(f.blurb)),
        ),
      ),
    ),
  );
  return undefined;
};

// ---------- Where is she today? ----------

export const whereView: View = (root) => {
  let place = "beach";
  let outfit = "dress";
  let weather = "sunny";

  const chips = (title: string, options: readonly Option[], current: string, blocked: (id: string) => boolean, choose: (id: string) => void): HTMLElement =>
    h(
      "div",
      { class: "chip-group" },
      h("h3", {}, title),
      h(
        "div",
        { class: "chips" },
        ...options.map((o) =>
          h(
            "button",
            {
              class: `chip${o.id === current ? " on" : ""}`,
              type: "button",
              disabled: blocked(o.id),
              "aria-pressed": String(o.id === current),
              onclick: () => choose(o.id),
            },
            h("span", { "aria-hidden": "true" }, o.emoji),
            " ",
            tr(o.name),
          ),
        ),
      ),
    );

  const draw = (): void => {
    const p = PLACES.find((x) => x.id === place);
    const o = OUTFITS.find((x) => x.id === outfit);
    const w = WEATHERS.find((x) => x.id === weather);
    if (p === undefined || o === undefined || w === undefined) return;
    const caption = tr(whereCaption(p, o, w));
    const kids: Child[] = [
      h("h2", {}, u("nav_where")),
      h(
        "div",
        { class: "where-grid" },
        h("figure", { class: "stage" }, pic(whereImage(place, outfit, weather), caption, whereArt(place)), h("figcaption", {}, caption)),
        h(
          "div",
          { class: "controls card" },
          chips(u("place"), PLACES, place, (id) => !isAllowed(id, outfit), (id) => {
            place = id;
            draw();
          }),
          chips(u("outfit"), OUTFITS, outfit, (id) => !isAllowed(place, id), (id) => {
            outfit = id;
            draw();
          }),
          chips(u("weather"), WEATHERS, weather, () => false, (id) => {
            weather = id;
            draw();
          }),
          h(
            "button",
            {
              class: "btn primary",
              type: "button",
              onclick: () => {
                const c = pick(shuffle(allCombos()));
                if (c === undefined) return;
                place = c.place;
                outfit = c.outfit;
                weather = c.weather;
                draw();
              },
            },
            "🎲 ",
            u("surprise"),
          ),
        ),
      ),
    ];
    fill(root, kids);
  };
  draw();
  return undefined;
};

// ---------- About ----------

export const aboutView: View = (root) => {
  const facts: readonly string[] = ["🎂 25", "😄 Cheerful · 开朗 · হাসিখুশি", "🏖️ 🏊 ⛵"];
  root.append(
    h(
      "section",
      { class: "about" },
      h("div", { class: "about-art" }, pic("annie-portrait", "Annie", { emoji: "😊", hue: 200 })),
      h(
        "div",
        { class: "about-text" },
        h("h2", {}, u("about_title")),
        h("p", {}, u("about_body")),
        h("div", { class: "facts" }, ...facts.map((f) => h("span", { class: "fact" }, f))),
        h("p", { class: "note" }, u("about_ai")),
        h("p", { class: "note" }, u("about_text")),
        h("p", { class: "note" }, `${u("version")} ${VERSION}`),
      ),
    ),
  );
  return undefined;
};
