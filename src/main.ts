import "./style.css";
import { LANGS, USE_STAND_INS, getLang, h, setLang } from "./core";
import { u } from "./ui-text";
import type { UiKey } from "./ui-text";
import { validateStories, STORIES } from "./data/stories";
import { FEATURES, aboutView, homeView, whereView } from "./pages/home-where-about";
import { dailyView, songsView, storiesView } from "./pages/stories-daily-songs";
import { cardsView, gamesView, jarView } from "./pages/games-cards-jar";
import { accountView } from "./pages/account";
import { signedInEmail } from "./auth";
import { VERSION } from "./version";
import type { View } from "./view";

const VIEWS: Readonly<Record<string, View>> = {
  "": homeView,
  where: whereView,
  stories: storiesView,
  daily: dailyView,
  games: gamesView,
  songs: songsView,
  cards: cardsView,
  jar: jarView,
  about: aboutView,
  account: accountView,
};

interface NavItem {
  readonly route: string;
  readonly label: UiKey;
  readonly emoji: string;
}
const NAV: readonly NavItem[] = [
  { route: "", label: "nav_home", emoji: "🏠" },
  ...FEATURES.map((f) => ({ route: f.route, label: f.nav, emoji: f.emoji })),
  { route: "about", label: "nav_about", emoji: "😊" },
];

let cleanup: (() => void) | undefined;

function parseRoute(): { path: string; param: string | undefined } {
  const parts = location.hash.replace(/^#\/?/, "").split("/");
  return { path: parts[0] ?? "", param: parts[1] };
}

function render(): void {
  cleanup?.();
  cleanup = undefined;
  const app = document.getElementById("app");
  if (app === null) throw new Error("Missing #app element");
  const { path, param } = parseRoute();
  const main = h("main", { class: "view", id: "view", tabindex: -1 });

  const header = h(
    "header",
    { class: "top" },
    h("a", { class: "brand", href: "#/" }, h("span", { "aria-hidden": "true" }, "🌊"), h("span", {}, u("siteName"))),
    h("a", { class: "acct-link", href: "#/account" }, `👤 ${signedInEmail() === null ? u("acct_head_in") : u("acct_head_out")}`),
    h(
      "div",
      { class: "langs", role: "group", "aria-label": "Language" },
      ...LANGS.map((l) =>
        h(
          "button",
          {
            type: "button",
            class: `lang${l.id === getLang() ? " on" : ""}`,
            "aria-pressed": String(l.id === getLang()),
            onclick: () => {
              setLang(l.id);
              render();
            },
          },
          l.label,
        ),
      ),
    ),
  );

  const nav = h(
    "nav",
    { class: "nav", "aria-label": "Main" },
    ...NAV.map((n) =>
      h("a", { href: `#/${n.route}`, class: `nav-item${n.route === path ? " on" : ""}`, ...(n.route === path ? { "aria-current": "page" } : {}) }, h("span", { "aria-hidden": "true" }, n.emoji), h("span", { class: "nav-label" }, u(n.label))),
    ),
  );

  const footer = h("footer", { class: "foot" }, `${u("siteName")} · ${u("version")} ${VERSION} ♥`);

  const banner = USE_STAND_INS ? h("p", { class: "preview-banner", role: "note" }, u("preview_note")) : null;
  app.replaceChildren(header, nav, ...(banner === null ? [] : [banner]), main, footer);
  const view = VIEWS[path] ?? homeView;
  cleanup = view(main, param);
}

const problems = validateStories(STORIES);
if (problems.length > 0) console.error("Story data problems:", problems);

setLang(getLang());
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo({ top: 0 });
});
render();
