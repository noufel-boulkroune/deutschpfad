/**
 * A small Supabase client (U6): email + password auth (GoTrue), magic link, password reset, and the
 * learner's ONE progress row (PostgREST, protected by row level security: supabase/migrations/0001).
 * Hand-written on fetch (no SDK): the app's hash routes would clash with the SDK's URL handling, and
 * it keeps the bundle small and the tests simple (fetch is injectable → a fake Supabase in tests).
 */

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** ms since epoch */
  expiresAt: number;
  user: { id: string; email: string };
}

/** Roles live in the database (supabase/migrations/0002); the app only reads its own. */
export type Role = "user" | "admin" | "super_admin";

/** An authenticator-app factor (two-step login). */
export interface Factor { id: string; factor_type: string; status: string }
export interface Enrolment { id: string; qr: string; secret: string; uri: string }

export interface RemoteProgress { data: unknown; version: number; updatedAt: string }

export type SupaErrorCode = "invalid" | "exists" | "weak" | "confirm" | "rate" | "auth" | "network" | "other";
export class SupaError extends Error {
  constructor(public code: SupaErrorCode, message: string = code) { super(message); }
}

export interface SupabaseConfig { url: string; anonKey: string; fetch?: typeof fetch }

/** "https://x.supabase.co/rest/v1/" → "https://x.supabase.co" (the base the auth and REST paths hang off). */
export const supabaseBase = (url: string) => url.trim().replace(/\/+$/, "").replace(/\/(rest|auth)\/v1$/, "");

/** JWT payload (no verification needed client-side: the server checks every request). */
export function jwtClaims(token: string): { sub?: string; email?: string; exp?: number; aal?: string } {
  try {
    const part = token.split(".")[1] ?? "";
    const bin = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch { return {}; }
}

function toSession(j: { access_token?: string; refresh_token?: string; expires_in?: number; expires_at?: number; user?: { id: string; email?: string } }): Session | null {
  if (!j.access_token || !j.refresh_token) return null;
  const c = jwtClaims(j.access_token);
  const expiresAt = j.expires_at ? j.expires_at * 1000 : Date.now() + (j.expires_in ?? 3600) * 1000;
  return { accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt, user: { id: j.user?.id ?? c.sub ?? "", email: j.user?.email ?? c.email ?? "" } };
}

/**
 * After a confirmation / magic-link / password-reset link, Supabase redirects to the site with
 * "#access_token=…&refresh_token=…&type=…" (or "#error=…"). Returns what the link carried, or null.
 */
export function sessionFromHash(hash: string): { session: Session | null; type: string | null; error: string | null } | null {
  const h = hash.replace(/^#/, "");
  if (!/(^|&)(access_token|error)=/.test(h)) return null;
  const p = new URLSearchParams(h);
  if (p.get("error")) return { session: null, type: p.get("type"), error: p.get("error_description") ?? p.get("error") };
  return {
    session: toSession({ access_token: p.get("access_token") ?? undefined, refresh_token: p.get("refresh_token") ?? undefined, expires_in: Number(p.get("expires_in") ?? 3600), expires_at: p.get("expires_at") ? Number(p.get("expires_at")) : undefined }),
    type: p.get("type"),
    error: null,
  };
}

/** Map GoTrue / PostgREST error replies to our codes (the UI shows a friendly message per code). */
function errorCode(status: number, body: { error_code?: string; code?: string; msg?: string; error_description?: string; message?: string }): SupaErrorCode {
  const text = `${body.error_code ?? body.code ?? ""} ${body.msg ?? body.error_description ?? body.message ?? ""}`.toLowerCase();
  if (status === 429 || /rate.?limit|too many/.test(text)) return "rate";
  if (text.includes("not confirmed") || text.includes("email_not_confirmed")) return "confirm";
  if (text.includes("already") || text.includes("user_already_exists")) return "exists";
  if (text.includes("weak") || text.includes("password should")) return "weak";
  if (text.includes("invalid") || status === 400) return "invalid";
  if (status === 401 || status === 403) return "auth";
  return "other";
}

export function createSupabase(cfg: SupabaseConfig) {
  // Accept the project URL with or without an API path ("…supabase.co/rest/v1/" is a common copy-paste).
  const base = supabaseBase(cfg.url);
  const f = cfg.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  // The key goes in `apikey`; Authorization carries only a signed-in learner's token (new "sb_publishable_…" keys
  // are rejected as a Bearer token, and the legacy anon key doesn't need it there either).
  const headers = (token?: string): Record<string, string> => ({ apikey: cfg.anonKey, ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json" });

  async function call<T>(path: string, init: RequestInit & { token?: string }): Promise<T> {
    let res: Response;
    try { res = await f(base + path, { ...init, headers: { ...headers(init.token), ...(init.headers as Record<string, string> | undefined) } }); }
    catch { throw new SupaError("network"); }
    const text = await res.text();
    const body = text ? (() => { try { return JSON.parse(text); } catch { return {}; } })() : {};
    if (!res.ok) throw new SupaError(errorCode(res.status, body), body.msg ?? body.message ?? body.error_description ?? `HTTP ${res.status}`);
    return body as T;
  }
  const redirect = (to?: string) => (to ? `?redirect_to=${encodeURIComponent(to)}` : "");

  return {
    /** Sign up. With "Confirm email" on (Supabase default) there is no session yet: the learner confirms by email first. */
    async signUp(email: string, password: string, redirectTo?: string): Promise<{ session: Session | null; needsConfirm: boolean }> {
      const j = await call<Parameters<typeof toSession>[0]>(`/auth/v1/signup${redirect(redirectTo)}`, { method: "POST", body: JSON.stringify({ email, password }) });
      const session = toSession(j);
      return { session, needsConfirm: !session };
    },
    async signIn(email: string, password: string): Promise<Session> {
      const s = toSession(await call(`/auth/v1/token?grant_type=password`, { method: "POST", body: JSON.stringify({ email, password }) }));
      if (!s) throw new SupaError("other");
      return s;
    },
    async refresh(refreshToken: string): Promise<Session> {
      const s = toSession(await call(`/auth/v1/token?grant_type=refresh_token`, { method: "POST", body: JSON.stringify({ refresh_token: refreshToken }) }));
      if (!s) throw new SupaError("auth");
      return s;
    },
    magicLink: (email: string, redirectTo?: string) => call<unknown>(`/auth/v1/otp${redirect(redirectTo)}`, { method: "POST", body: JSON.stringify({ email, create_user: true }) }).then(() => undefined),
    recover: (email: string, redirectTo?: string) => call<unknown>(`/auth/v1/recover${redirect(redirectTo)}`, { method: "POST", body: JSON.stringify({ email }) }).then(() => undefined),
    updatePassword: (s: Session, password: string) => call<unknown>(`/auth/v1/user`, { method: "PUT", token: s.accessToken, body: JSON.stringify({ password }) }).then(() => undefined),
    /** Sign out THIS device only (scope=local): the learner's other devices stay signed in. */
    signOut: (s: Session) => call<unknown>(`/auth/v1/logout?scope=local`, { method: "POST", token: s.accessToken }).then(() => undefined).catch(() => undefined),

    /** Two-step login (TOTP). The database enforces it (migration 0003); these calls only drive the screens. */
    async getFactors(s: Session): Promise<Factor[]> {
      const u = await call<{ factors?: Factor[] }>(`/auth/v1/user`, { method: "GET", token: s.accessToken });
      return (u.factors ?? []).filter((x) => x.factor_type === "totp");
    },
    async enrolFactor(s: Session): Promise<Enrolment> {
      const j = await call<{ id: string; totp: { qr_code: string; secret: string; uri: string } }>(`/auth/v1/factors`, { method: "POST", token: s.accessToken, body: JSON.stringify({ factor_type: "totp", friendly_name: "DeutschPfad", issuer: "DeutschPfad" }) });
      const qr = j.totp.qr_code;
      return { id: j.id, qr: qr.startsWith("data:") ? qr : `data:image/svg+xml;utf-8,${encodeURIComponent(qr)}`, secret: j.totp.secret, uri: j.totp.uri };
    },
    /** Check a 6-digit code; a right one returns the stronger session (aal2). */
    async verifyFactor(s: Session, factorId: string, code: string): Promise<Session> {
      const path = `/auth/v1/factors/${encodeURIComponent(factorId)}`;
      const c = await call<{ id: string }>(`${path}/challenge`, { method: "POST", token: s.accessToken, body: "{}" });
      const next = toSession(await call(`${path}/verify`, { method: "POST", token: s.accessToken, body: JSON.stringify({ challenge_id: c.id, code }) }));
      if (!next) throw new SupaError("other");
      return next;
    },
    removeFactor: (s: Session, factorId: string) => call<unknown>(`/auth/v1/factors/${encodeURIComponent(factorId)}`, { method: "DELETE", token: s.accessToken }).then(() => undefined),

    async getRole(s: Session): Promise<Role> {
      const rows = await call<{ role: Role }[]>(`/rest/v1/profiles?select=role&user_id=eq.${encodeURIComponent(s.user.id)}`, { method: "GET", token: s.accessToken });
      return rows[0]?.role ?? "user";
    },
    deleteAccount: (s: Session) => call<unknown>(`/rest/v1/rpc/delete_my_account`, { method: "POST", token: s.accessToken, body: "{}" }).then(() => undefined),

    /** The learner's progress row (RLS returns only their own), or null if there is none yet. */
    async getProgress(s: Session): Promise<RemoteProgress | null> {
      const rows = await call<{ data: unknown; version: number; updated_at: string }[]>(`/rest/v1/progress?select=data,version,updated_at&user_id=eq.${encodeURIComponent(s.user.id)}`, { method: "GET", token: s.accessToken });
      const r = rows[0];
      return r ? { data: r.data, version: r.version, updatedAt: r.updated_at } : null;
    },
    /** Upload the whole progress document (upsert on user_id). */
    putProgress: (s: Session, data: unknown, version: number) =>
      call<unknown>(`/rest/v1/progress?on_conflict=user_id`, { method: "POST", token: s.accessToken, headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: s.user.id, version, data }) }).then(() => undefined),
  };
}

export type SupabaseClient = ReturnType<typeof createSupabase>;
