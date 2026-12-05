import { h } from "../core";
import { getSession, signIn, signOut, signUp } from "../auth";
import type { AuthResult } from "../auth";
import { u } from "../ui-text";
import type { View } from "../view";

export const accountView: View = (root) => {
  let alive = true;
  const message = h("p", { class: "note", role: "status", "aria-live": "polite" });
  const say = (text: string): void => {
    message.textContent = text;
  };

  const explain = (result: AuthResult): string => {
    if (result.ok) return "";
    switch (result.code) {
      case "bad_login": return u("acct_err_bad");
      case "exists": return u("acct_err_exists");
      case "weak": return u("acct_err_weak");
      case "network": return u("acct_err_network");
      default: return u("acct_err_other");
    }
  };

  const drawSignedIn = (email: string): void => {
    root.replaceChildren(
      h("h2", {}, u("acct_title")),
      h("div", { class: "card" },
        h("p", { class: "lead" }, `${u("acct_signed_as")} ${email}`),
        h("div", { class: "row" },
          h("button", {
            class: "btn",
            type: "button",
            onclick: () => {
              void signOut().then(() => {
                if (alive) drawSignedOut(u("acct_signed_out"));
              });
            },
          }, u("acct_signout"))),
        message),
    );
  };

  const drawSignedOut = (notice: string): void => {
    const email = h("input", { type: "email", name: "email", autocomplete: "email", required: true, maxlength: 254, "aria-label": u("acct_email"), placeholder: u("acct_email") });
    const password = h("input", { type: "password", name: "password", autocomplete: "current-password", required: true, minlength: 6, maxlength: 72, "aria-label": u("acct_password"), placeholder: u("acct_password") });
    const signInBtn = h("button", { class: "btn primary", type: "submit" }, u("acct_signin"));
    const createBtn = h("button", { class: "btn", type: "button" }, u("acct_create"));

    const busy = (on: boolean): void => {
      signInBtn.disabled = on;
      createBtn.disabled = on;
      if (on) say(u("acct_working"));
    };

    const finish = (result: AuthResult, created: boolean): void => {
      if (!alive) return;
      busy(false);
      if (!result.ok) {
        say(explain(result));
        return;
      }
      if (result.session === null) {
        say(created ? u("acct_need_confirm") : u("acct_err_other"));
        return;
      }
      drawSignedIn(result.session.email);
      say(created ? u("acct_created") : "");
    };

    const form = h("form", { class: "card jar-form", onsubmit: (e: Event) => {
      e.preventDefault();
      busy(true);
      void signIn(email.value.trim(), password.value).then((r) => finish(r, false));
    } },
    h("h3", {}, u("acct_signin")),
    email,
    password,
    h("p", { class: "note" }, u("acct_hint")),
    h("div", { class: "row" }, signInBtn, createBtn),
    message);

    createBtn.addEventListener("click", () => {
      if (!form.reportValidity()) return;
      busy(true);
      void signUp(email.value.trim(), password.value).then((r) => finish(r, true));
    });

    root.replaceChildren(h("h2", {}, u("acct_title")), form, h("p", { class: "note" }, u("acct_privacy")));
    say(notice);
  };

  say("");
  void getSession().then((session) => {
    if (!alive) return;
    if (session === null) drawSignedOut("");
    else drawSignedIn(session.email);
  });

  return () => {
    alive = false;
  };
};
