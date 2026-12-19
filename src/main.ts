import "./style.css";
import { LANGS, USE_STAND_INS, getLang, h, setLang } from "./core";
import { u } from "./ui-text";
import type { UiKey } from "./ui-text";
import { validateStories, STORIES } from "./data/stories";
import { FEATURES, aboutView, homeView, whereView } from "./pages/home-where-about";
import { moviesView, dailyView, songsView, storiesView } from "./pages/stories-daily-songs";
import { scriptureMemoryView } from "./pages/scripture-memory";
import { cardsView, gamesView, jarView } from "./pages/games-cards-jar";
import { authPage } from "./pages/auth-page";
import type { AuthMode } from "./pages/auth-page";
import { consumeRecoveryLink, getSession, signOut, signedInEmail } from "./auth";
import { VERSION } from "./version";
import type { View } from "./view";

const VIEWS: Readonly<Record<string, View>> = {
  "": homeView,
  where: whereView,
  stories: storiesView,
  movies: moviesView,
  daily: dailyView,
  memory: scriptureMemoryView,
  games: gamesView,
  songs: songsView,
  cards: cardsView,
  jar: jarView,
  about: aboutView,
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
/** Every page link lives under "More" on a phone; the bottom panel keeps room for the play bar. */
const MOBILE_ROUTES = new Set<string>();

function mainNavigation(path: string): HTMLElement {
  const link = (item: NavItem, extraClass = ""): HTMLAnchorElement =>
    h(
      "a",
      {
        href: `#/${item.route}`,
        class: `nav-item${item.route === path ? " on" : ""}${extraClass}`,
        ...(item.route === path ? { "aria-current": "page" } : {}),
      },
      h("span", { "aria-hidden": "true" }, item.emoji),
      h("span", { class: item.route === "where" ? "nav-label nav-long-label" : "nav-label" }, u(item.label)),
      item.route === "where" && h("span", { class: "nav-label nav-short-label" }, u("nav_places")),
    );

  const moreButton = h(
    "summary",
    { class: `nav-item${NAV.some((item) => item.route === path && !MOBILE_ROUTES.has(path)) ? " on" : ""}` },
    h("span", { "aria-hidden": "true" }, "⋯"),
    h("span", { class: "nav-label" }, u("nav_more")),
  );
  const more = h("details", { class: "nav-more" }, moreButton,
    h("div", { class: "nav-more-links" }, ...NAV.filter((item) => !MOBILE_ROUTES.has(item.route)).map((item) => link(item))),
  );
  more.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a") !== null) more.open = false;
  });
  more.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !more.open) return;
    event.preventDefault();
    more.open = false;
    moreButton.focus();
  });
  more.addEventListener("focusout", (event) => {
    if (event.relatedTarget instanceof Node && !more.contains(event.relatedTarget)) more.open = false;
  });
  const toggle = h("button", { class: "nav-toggle", type: "button" });
  const showArrow = (): void => {
    const hidden = document.body.classList.contains("nav-hidden");
    toggle.textContent = hidden ? "▲" : "▼";
    toggle.setAttribute("aria-label", hidden ? "Show menu" : "Hide menu");
  };
  toggle.addEventListener("click", () => { document.body.classList.toggle("nav-hidden"); more.open = false; showArrow(); });
  showArrow();
  return h("nav", { class: "nav", "aria-label": "Main" },
    ...NAV.map((item) => link(item, MOBILE_ROUTES.has(item.route) ? " nav-primary" : " nav-desktop")),
    miniBar,
    more,
    toggle,
  );
}

import { miniBar } from "./mini-bar";

let cleanup: (() => void) | undefined;
/** Sign-in page state: which form is showing, and a message to show on it. */
let authMode: AuthMode = "signin";
let authNotice = "";
/** True after the visitor follows a reset-password email link, until they choose a new password. */
let recovering = false;

function parseRoute(): { path: string; param: string | undefined } {
  const parts = location.hash.replace(/^#\/?/, "").split("/");
  return { path: parts[0] ?? "", param: parts[1] };
}

function langSwitch(): HTMLElement {
  return h(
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
  );
}

function render(): void {
  cleanup?.();
  cleanup = undefined;
  const app = document.getElementById("app");
  if (app === null) throw new Error("Missing #app element");

  // The site opens only for signed-in visitors; everyone else sees the sign-in page.
  if (signedInEmail() === null || recovering) {
    app.replaceChildren(
      authPage({
        mode: recovering ? "recovery" : authMode,
        notice: authNotice,
        langs: langSwitch(),
        onModeChange: (mode) => {
          authMode = mode;
          authNotice = "";
        },
        onSignedIn: () => {
          recovering = false;
          authMode = "signin";
          authNotice = "";
          location.hash = "#/";
          render();
        },
      }),
    );
    return;
  }

  const { path, param } = parseRoute();
  const main = h("main", { class: "view", id: "view", tabindex: -1 });

  const header = h(
    "header",
    { class: "top" },
    h("a", { class: "brand", href: "#/" }, h("span", { "aria-hidden": "true" }, "🌊"), h("span", {}, u("siteName"))),
    h(
      "button",
      {
        class: "acct-link",
        type: "button",
        title: signedInEmail() ?? "",
        onclick: () => {
          void signOut().then(() => {
            authMode = "signin";
            authNotice = "";
            render();
          });
        },
      },
      `👤 ${u("auth_signout")}`,
    ),
    langSwitch(),
  );

  const nav = mainNavigation(path);

  const footer = h(
    "footer",
    { class: "foot" },
    h("p", {}, u("copyright")),
    h("p", {}, `${u("siteName")} · ${u("version")} ${VERSION} ♥`),
  );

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

// Start: take over a password-reset link if the visitor came from one, then draw the page.
void consumeRecoveryLink().then((link) => {
  if (link === "recovery") recovering = true;
  if (link === "expired") {
    authMode = "forgot";
    authNotice = u("auth_link_expired");
  }
  const wasSignedIn = signedInEmail() !== null;
  render();
  // Quietly renew the sign-in; if it can no longer be renewed, show the sign-in page.
  if (wasSignedIn) {
    void getSession().then((session) => {
      if (session === null) render();
    });
  }
});
