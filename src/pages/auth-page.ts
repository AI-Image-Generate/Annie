import { h, pic, tr } from "../core";
import { MIN_PASSWORD, requestReset, setNewPassword, signIn, signUp } from "../auth";
import type { AuthResult, FailCode } from "../auth";
import { VERSES } from "../data/verses";
import { u } from "../ui-text";
import type { UiKey } from "../ui-text";

export type AuthMode = "signin" | "signup" | "forgot" | "recovery";

export interface AuthPageOptions {
  readonly mode: AuthMode;
  readonly notice: string;
  /** The language buttons, built by the caller so they match the rest of the site. */
  readonly langs: HTMLElement;
  readonly onModeChange: (mode: AuthMode) => void;
  readonly onSignedIn: () => void;
}

const HEADING: Readonly<Record<AuthMode, UiKey>> = { signin: "auth_h_signin", signup: "auth_h_signup", forgot: "auth_h_forgot", recovery: "auth_h_recovery" };
const INTRO: Readonly<Record<AuthMode, UiKey>> = { signin: "auth_i_signin", signup: "auth_i_signup", forgot: "auth_i_forgot", recovery: "auth_i_recovery" };
const BUTTON: Readonly<Record<AuthMode, UiKey>> = { signin: "auth_btn_signin", signup: "auth_btn_signup", forgot: "auth_btn_forgot", recovery: "auth_btn_recovery" };
const FAIL: Readonly<Record<FailCode, UiKey>> = {
  bad_login: "auth_err_bad",
  exists: "auth_err_exists",
  weak: "auth_err_weak",
  rate: "auth_err_rate",
  not_confirmed: "auth_err_not_confirmed",
  network: "auth_err_network",
  other: "auth_err_other",
};

/** The full-page sign-in shown to visitors who are not signed in (same shape as the Bible Songs gate). */
export function authPage(options: AuthPageOptions): HTMLElement {
  let mode = options.mode;
  let busy = false;
  let notice = options.notice;
  let error = "";
  let email = "";
  const verse = VERSES.find((v) => v.id === "ps118-24");

  const card = h("div", { class: "auth-card" });

  const failText = (result: AuthResult): string => (result.ok ? "" : u(FAIL[result.code]));

  const go = (next: AuthMode, message = ""): void => {
    mode = next;
    notice = message;
    error = "";
    options.onModeChange(next);
    draw();
  };

  const submit = async (password: string): Promise<void> => {
    error = "";
    notice = "";
    if ((mode === "signup" || mode === "recovery") && password.length < MIN_PASSWORD) {
      error = u("auth_err_weak");
      draw();
      return;
    }
    busy = true;
    draw();
    let result: AuthResult;
    if (mode === "signin") result = await signIn(email, password);
    else if (mode === "signup") result = await signUp(email, password);
    else if (mode === "forgot") result = await requestReset(email);
    else result = await setNewPassword(password);
    busy = false;
    if (!result.ok) {
      error = failText(result);
      draw();
      return;
    }
    if (mode === "forgot") {
      go("signin", u("auth_ok_reset_sent"));
      return;
    }
    if (result.session === null) {
      go("signin", u("auth_ok_need_confirm")); // the project still wants email confirmation
      return;
    }
    options.onSignedIn();
  };

  function draw(): void {
    const emailInput = h("input", { type: "email", name: "email", autocomplete: "email", required: true, maxlength: 254, placeholder: u("auth_email"), "aria-label": u("auth_email"), value: email });
    emailInput.addEventListener("input", () => {
      email = emailInput.value.trim();
    });
    const passwordInput = h("input", {
      type: "password",
      name: "password",
      autocomplete: mode === "signin" ? "current-password" : "new-password",
      required: true,
      minlength: mode === "signin" ? 1 : MIN_PASSWORD,
      maxlength: 72,
      placeholder: u(mode === "recovery" ? "auth_new_password" : "auth_password"),
      "aria-label": u(mode === "recovery" ? "auth_new_password" : "auth_password"),
    });
    const reveal = h("button", { class: "auth-link auth-reveal", type: "button", "aria-label": u("auth_show") }, u("auth_show"));
    reveal.addEventListener("click", () => {
      const hidden = passwordInput.type === "password";
      passwordInput.type = hidden ? "text" : "password";
      reveal.textContent = hidden ? u("auth_hide") : u("auth_show");
    });
    const form = h(
      "form",
      {
        class: "auth-form",
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (!busy) void submit(passwordInput.value);
        },
      },
      mode !== "recovery" && h("label", { class: "auth-field" }, h("span", { "aria-hidden": "true" }, "✉"), emailInput),
      mode !== "forgot" && h("label", { class: "auth-field" }, h("span", { "aria-hidden": "true" }, "🔒"), passwordInput, reveal),
      mode === "signin" && h("button", { class: "auth-link auth-forgot", type: "button", disabled: busy, onclick: () => go("forgot") }, u("auth_forgot_link")),
      error !== "" && h("p", { class: "auth-error", role: "alert" }, error),
      notice !== "" && h("p", { class: "auth-notice", role: "status" }, notice),
      h("button", { class: "btn primary auth-submit", type: "submit", disabled: busy }, busy ? u("auth_working") : u(BUTTON[mode])),
    );

    const switcher =
      mode === "signin"
        ? h("p", { class: "auth-switch" }, `${u("auth_to_signup")} `, h("button", { class: "auth-link", type: "button", disabled: busy, onclick: () => go("signup") }, u("auth_to_signup_btn")))
        : mode === "signup"
          ? h("p", { class: "auth-switch" }, `${u("auth_to_signin")} `, h("button", { class: "auth-link", type: "button", disabled: busy, onclick: () => go("signin") }, u("auth_to_signin_btn")))
          : h("p", { class: "auth-switch" }, h("button", { class: "auth-link", type: "button", disabled: busy, onclick: () => go("signin") }, u("auth_back")));

    card.replaceChildren(
      h("a", { class: "auth-mobile-brand", href: "#/" }, h("span", { "aria-hidden": "true" }, "🌊"), h("span", {}, u("siteName"))),
      h("span", { class: "auth-kicker" }, u("auth_kicker")),
      h("h2", {}, u(HEADING[mode])),
      h("p", { class: "auth-intro" }, u(INTRO[mode])),
      form,
      switcher,
      h("p", { class: "note" }, u("auth_privacy")),
    );
  }

  draw();

  return h(
    "main",
    { class: "auth-page" },
    h(
      "section",
      { class: "auth-story" },
      h("a", { class: "auth-brand", href: "#/" }, h("span", { "aria-hidden": "true" }, "🌊"), h("span", {}, u("siteName"))),
      h("div", { class: "auth-art" }, pic("annie-hero", "", { emoji: "🌞", hue: 195 })),
      h(
        "div",
        { class: "auth-story-content" },
        h("span", { class: "auth-kicker" }, u("auth_kicker")),
        h("h1", {}, u("auth_story_title")),
        h("p", { class: "auth-story-body" }, u("auth_story_body")),
      ),
      verse !== undefined && h("p", { class: "auth-verse" }, `“${tr(verse.text)}”`, h("span", {}, verse.ref)),
    ),
    h("section", { class: "auth-form-side" }, h("div", { class: "auth-langs" }, options.langs), card),
  );
}
