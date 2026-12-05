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

export type AuthResult =
  | { readonly ok: true; readonly session: Session | null }
  | { readonly ok: false; readonly code: "bad_login" | "exists" | "weak" | "network" | "other"; readonly detail: string };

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

function errorText(raw: unknown): string {
  if (!isRecord(raw)) return "";
  for (const field of ["msg", "error_description", "message", "error"]) {
    const value = raw[field];
    if (typeof value === "string") return value;
  }
  return "";
}

async function call(path: string, body: unknown, accessToken?: string): Promise<{ status: number; json: unknown }> {
  const headers: Record<string, string> = { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" };
  if (accessToken !== undefined) headers["Authorization"] = `Bearer ${accessToken}`;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null; // an empty reply is normal for sign-out
  }
  return { status: response.status, json };
}

function failure(status: number, json: unknown): AuthResult {
  const detail = errorText(json);
  const lower = detail.toLowerCase();
  if (lower.includes("invalid login") || lower.includes("invalid credentials")) return { ok: false, code: "bad_login", detail };
  if (lower.includes("already registered") || lower.includes("already been registered")) return { ok: false, code: "exists", detail };
  if (lower.includes("password") && (lower.includes("least") || lower.includes("weak") || lower.includes("short"))) return { ok: false, code: "weak", detail };
  return { ok: false, code: status === 0 ? "network" : "other", detail };
}

export async function signUp(email: string, password: string): Promise<AuthResult> {
  try {
    const { status, json } = await call("signup", { email, password });
    if (status < 200 || status >= 300) return failure(status, json);
    const session = sessionFromReply(json, email);
    if (session !== null) saveStored(KEY, session);
    return { ok: true, session }; // null session means the project still wants email confirmation
  } catch {
    return { ok: false, code: "network", detail: "" };
  }
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  try {
    const { status, json } = await call("token?grant_type=password", { email, password });
    if (status < 200 || status >= 300) return failure(status, json);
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
    await call("logout", {}, session.accessToken);
  } catch {
    // offline: the local sign-out already happened
  }
}

/** The current session, quietly renewed when it is about to run out. Null means signed out. */
export async function getSession(): Promise<Session | null> {
  const session = loadStored<Session | null>(KEY, parseSession, null);
  if (session === null) return null;
  if (session.expiresAt - 60 > Date.now() / 1000) return session;
  try {
    const { status, json } = await call("token?grant_type=refresh_token", { refresh_token: session.refreshToken });
    const renewed = status >= 200 && status < 300 ? sessionFromReply(json, session.email) : null;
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

/** Instant, no-network check used to label the header button. */
export function signedInEmail(): string | null {
  return loadStored<Session | null>(KEY, parseSession, null)?.email ?? null;
}
