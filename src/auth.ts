import { loadStored, saveStored } from "./core";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase-config";

/** Sign-in with Supabase Auth over its plain web API (no extra packages). */

export interface Session {
  readonly accessToken: string;
  readonly refreshToken: string;
  /** Seconds since 1970 when the access token stops working. */
  readonly expiresAt: number;
  readonly email: string;
}

export type FailCode = "bad_login" | "exists" | "weak" | "rate" | "not_confirmed" | "network" | "other";

export type AuthResult =
  | { readonly ok: true; readonly session: Session | null }
  | { readonly ok: false; readonly code: FailCode; readonly detail: string };

export const MIN_PASSWORD = 8;
const KEY = "annie.session";

const isRecord = (raw: unknown): raw is Record<string, unknown> => typeof raw === "object" && raw !== null && !Array.isArray(raw);

/** Validate what is read back from storage; anything unexpected means "signed out". */
function parseSession(raw: unknown): Session | null {
  if (!isRecord(raw)) return null;
  const accessToken = raw["accessToken"];
  const refreshToken = raw["refreshToken"];
  const expiresAt = raw["expiresAt"];
  const email = raw["email"];
  if (typeof accessToken !== "string" || typeof refreshToken !== "string" || typeof expiresAt !== "number" || typeof email !== "string") return null;
  return { accessToken, refreshToken, expiresAt, email };
}

/** Turn a Supabase token reply into a Session, or null when the reply holds no session. */
function sessionFromReply(raw: unknown, fallbackEmail: string): Session | null {
  if (!isRecord(raw)) return null;
  const accessToken = raw["access_token"];
  const refreshToken = raw["refresh_token"];
  const expiresIn = raw["expires_in"];
  if (typeof accessToken !== "string" || typeof refreshToken !== "string" || typeof expiresIn !== "number") return null;
  const user = raw["user"];
  const userEmail = isRecord(user) ? user["email"] : undefined;
  return {
    accessToken,
    refreshToken,
    expiresAt: Math.floor(Date.now() / 1000) + expiresIn,
    email: typeof userEmail === "string" ? userEmail : fallbackEmail,
  };
}

function field(raw: unknown, names: readonly string[]): string {
  if (!isRecord(raw)) return "";
  for (const name of names) {
    const value = raw[name];
    if (typeof value === "string") return value;
  }
  return "";
}

async function call(method: "POST" | "PUT" | "GET", path: string, body?: unknown, accessToken?: string): Promise<{ status: number; json: unknown }> {
  const headers: Record<string, string> = { apikey: SUPABASE_PUBLISHABLE_KEY };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (accessToken !== undefined) headers["Authorization"] = `Bearer ${accessToken}`;
  const init: RequestInit = { method, headers };
  if (body !== undefined) init.body = JSON.stringify(body);
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, init);
  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null; // an empty reply is normal for sign-out
  }
  return { status: response.status, json };
}

function failure(json: unknown): AuthResult {
  const code = field(json, ["error_code", "code"]);
  const detail = field(json, ["msg", "error_description", "message", "error"]);
  const lower = detail.toLowerCase();
  if (code === "invalid_credentials" || lower.includes("invalid login")) return { ok: false, code: "bad_login", detail };
  if (code === "email_not_confirmed") return { ok: false, code: "not_confirmed", detail };
  if (code === "user_already_exists" || lower.includes("already registered")) return { ok: false, code: "exists", detail };
  if (code === "weak_password" || (lower.includes("password") && (lower.includes("least") || lower.includes("weak")))) return { ok: false, code: "weak", detail };
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return { ok: false, code: "rate", detail };
  return { ok: false, code: "other", detail };
}

const okReply = (status: number): boolean => status >= 200 && status < 300;

export async function signUp(email: string, password: string): Promise<AuthResult> {
  try {
    const { status, json } = await call("POST", "signup", { email, password });
    if (!okReply(status)) return failure(json);
    const session = sessionFromReply(json, email);
    if (session !== null) saveStored(KEY, session);
    return { ok: true, session }; // null session means the project still wants email confirmation
  } catch {
    return { ok: false, code: "network", detail: "" };
  }
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  try {
    const { status, json } = await call("POST", "token?grant_type=password", { email, password });
    if (!okReply(status)) return failure(json);
    const session = sessionFromReply(json, email);
    if (session === null) return { ok: false, code: "other", detail: "" };
    saveStored(KEY, session);
    return { ok: true, session };
  } catch {
    return { ok: false, code: "network", detail: "" };
  }
}

export async function signOut(): Promise<void> {
  const session = loadStored<Session | null>(KEY, parseSession, null);
  try {
    localStorage.removeItem(KEY);
  } catch {
    // storage blocked: nothing to remove
  }
  if (session === null) return;
  try {
    await call("POST", "logout", {}, session.accessToken);
  } catch {
    // offline: the local sign-out already happened
  }
}

/** Ask Supabase to email a password-reset link that comes back to this site. */
export async function requestReset(email: string): Promise<AuthResult> {
  try {
    const back = encodeURIComponent(`${location.origin}${location.pathname}`);
    const { status, json } = await call("POST", `recover?redirect_to=${back}`, { email });
    return okReply(status) ? { ok: true, session: null } : failure(json);
  } catch {
    return { ok: false, code: "network", detail: "" };
  }
}

/** Save a new password for the signed-in (recovery) session. */
export async function setNewPassword(password: string): Promise<AuthResult> {
  const session = await getSession();
  if (session === null) return { ok: false, code: "other", detail: "" };
  try {
    const { status, json } = await call("PUT", "user", { password }, session.accessToken);
    return okReply(status) ? { ok: true, session } : failure(json);
  } catch {
    return { ok: false, code: "network", detail: "" };
  }
}

/**
 * A reset email returns to the site as `#access_token=...&type=recovery`. Take that over, store the
 * session, and put the address back to `#/`. "expired" means the link was bad or old.
 */
export async function consumeRecoveryLink(): Promise<"recovery" | "expired" | null> {
  const hash = location.hash;
  const isLink = hash.startsWith("#access_token=") || hash.startsWith("#error=");
  if (!isLink) return null;
  const params = new URLSearchParams(hash.slice(1));
  history.replaceState(null, "", `${location.pathname}${location.search}#/`);
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const expiresIn = Number(params.get("expires_in"));
  if (params.get("type") !== "recovery" || accessToken === null || refreshToken === null || !Number.isFinite(expiresIn)) return "expired";
  try {
    const { status, json } = await call("GET", "user", undefined, accessToken);
    const email = okReply(status) ? field(json, ["email"]) : "";
    if (email === "") return "expired";
    saveStored(KEY, { accessToken, refreshToken, expiresAt: Math.floor(Date.now() / 1000) + expiresIn, email } satisfies Session);
    return "recovery";
  } catch {
    return "expired";
  }
}

/** The current session, quietly renewed when it is about to run out. Null means signed out. */
export async function getSession(): Promise<Session | null> {
  const session = loadStored<Session | null>(KEY, parseSession, null);
  if (session === null) return null;
  if (session.expiresAt - 60 > Date.now() / 1000) return session;
  try {
    const { status, json } = await call("POST", "token?grant_type=refresh_token", { refresh_token: session.refreshToken });
    const renewed = okReply(status) ? sessionFromReply(json, session.email) : null;
    if (renewed === null) {
      await signOut();
      return null;
    }
    saveStored(KEY, renewed);
    return renewed;
  } catch {
    return session; // offline: keep the visitor signed in and try again later
  }
}

/** Instant, no-network check used to decide whether to show the sign-in page. */
export function signedInEmail(): string | null {
  return loadStored<Session | null>(KEY, parseSession, null)?.email ?? null;
}
