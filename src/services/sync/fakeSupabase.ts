/**
 * An in-memory fake of the Supabase endpoints the app uses (auth + the progress table with its
 * row-level-security rule). Used by unit tests (as `fetch`) and by Playwright (page.route). Never
 * imported by the app.
 */
export interface FakeRequest { method: string; url: string; headers: Record<string, string>; body?: string }
export interface FakeResponse { status: number; body: unknown }

const b64url = (s: string) => btoa(unescapeSafe(s)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function unescapeSafe(s: string) { return Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""); }

export class FakeSupabase {
  users = new Map<string, { id: string; password: string; confirmed: boolean }>();
  rows = new Map<string, { data: unknown; version: number; updated_at: string }>();
  refresh = new Map<string, string>(); // refresh token → email
  private strong = new Set<string>(); // refresh tokens of aal2 sessions
  roles = new Map<string, string>(); // user id → role (default "user")
  factors = new Map<string, { id: string; factor_type: "totp"; status: "unverified" | "verified" }[]>(); // user id →
  /** The code the fake authenticator app shows. */
  static CODE = "123456";
  sent: { kind: "confirm" | "magic" | "recover"; email: string }[] = [];
  constructor(public opts: { confirmEmail?: boolean; anonKey?: string } = {}) {}

  private token(email: string, aal: "aal1" | "aal2" = "aal1") {
    const u = this.users.get(email)!;
    const access = `${b64url('{"alg":"none"}')}.${b64url(JSON.stringify({ sub: u.id, email, aal, exp: Math.floor(Date.now() / 1000) + 3600 }))}.sig`;
    const refresh = `r-${Math.random().toString(36).slice(2)}`;
    this.refresh.set(refresh, email);
    return { access_token: access, refresh_token: refresh, expires_in: 3600, token_type: "bearer", user: { id: u.id, email } };
  }
  private renew(email: string, old: string) {
    const strong = this.strong.delete(old);
    const next = this.token(email, strong ? "aal2" : "aal1");
    if (strong) this.strong.add(next.refresh_token);
    return next;
  }
  private who(h: Record<string, string>): { id: string; email: string; aal: string } | null {
    const auth = (h.authorization ?? h.Authorization ?? "").replace(/^Bearer /, "");
    try {
      const p = JSON.parse(atob(auth.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      return p.sub ? { id: p.sub, email: p.email, aal: p.aal ?? "aal1" } : null;
    } catch { return null; }
  }

  handle(req: FakeRequest): FakeResponse {
    const u = new URL(req.url);
    const body = req.body ? JSON.parse(req.body) : {};
    const key = req.headers.apikey ?? req.headers.Apikey;
    if (this.opts.anonKey && key !== this.opts.anonKey) return { status: 401, body: { message: "Invalid API key" } };
    const path = u.pathname;
    if (path === "/auth/v1/signup" && req.method === "POST") {
      if (this.users.has(body.email)) return { status: 422, body: { error_code: "user_already_exists", msg: "User already registered" } };
      if (String(body.password ?? "").length < 6) return { status: 422, body: { error_code: "weak_password", msg: "Password should be at least 6 characters." } };
      this.users.set(body.email, { id: crypto.randomUUID(), password: body.password, confirmed: !this.opts.confirmEmail });
      if (this.opts.confirmEmail) { this.sent.push({ kind: "confirm", email: body.email }); return { status: 200, body: { id: this.users.get(body.email)!.id, email: body.email } }; }
      return { status: 200, body: this.token(body.email) };
    }
    if (path === "/auth/v1/token" && req.method === "POST") {
      const grant = u.searchParams.get("grant_type");
      if (grant === "password") {
        const user = this.users.get(body.email);
        if (!user || user.password !== body.password) return { status: 400, body: { error_code: "invalid_credentials", msg: "Invalid login credentials" } };
        if (!user.confirmed) return { status: 400, body: { error_code: "email_not_confirmed", msg: "Email not confirmed" } };
        return { status: 200, body: this.token(body.email) };
      }
      if (grant === "refresh_token") {
        const email = this.refresh.get(body.refresh_token);
        if (!email) return { status: 400, body: { msg: "Invalid Refresh Token" } };
        this.refresh.delete(body.refresh_token);
        return { status: 200, body: this.renew(email, body.refresh_token) };
      }
    }
    if (path === "/auth/v1/otp" && req.method === "POST") { this.sent.push({ kind: "magic", email: body.email }); return { status: 200, body: {} }; }
    if (path === "/auth/v1/recover" && req.method === "POST") { this.sent.push({ kind: "recover", email: body.email }); return { status: 200, body: {} }; }
    if (path === "/auth/v1/logout") return { status: 204, body: null };
    if (path === "/auth/v1/user" && req.method === "GET") {
      const me = this.who(req.headers);
      if (!me) return { status: 401, body: { msg: "not signed in" } };
      return { status: 200, body: { id: me.id, email: me.email, factors: this.factors.get(me.id) ?? [] } };
    }
    if (path.startsWith("/auth/v1/factors")) {
      const me = this.who(req.headers);
      if (!me) return { status: 401, body: { msg: "not signed in" } };
      const list = this.factors.get(me.id) ?? [];
      const [id, action] = path.slice("/auth/v1/factors/".length).split("/");
      if (path === "/auth/v1/factors") {
        const f = { id: crypto.randomUUID(), factor_type: "totp" as const, status: "unverified" as const };
        this.factors.set(me.id, [...list, f]);
        return { status: 200, body: { id: f.id, type: "totp", totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>', secret: "FAKESECRET", uri: "otpauth://totp/DeutschPfad?secret=FAKESECRET" } } };
      }
      const f = list.find((x) => x.id === id);
      if (!f) return { status: 404, body: { msg: "factor not found" } };
      if (req.method === "DELETE") {
        if (f.status === "verified" && me.aal !== "aal2") return { status: 422, body: { error_code: "insufficient_aal", msg: "AAL2 required" } };
        this.factors.set(me.id, list.filter((x) => x !== f));
        return { status: 200, body: { id } };
      }
      if (action === "challenge") return { status: 200, body: { id: "challenge-1" } };
      if (action === "verify") {
        if (body.code !== FakeSupabase.CODE) return { status: 422, body: { error_code: "mfa_verification_failed", msg: "Invalid TOTP code entered" } };
        f.status = "verified";
        const next = this.token(me.email, "aal2");
        this.strong.add(next.refresh_token);
        return { status: 200, body: next };
      }
    }
    if (path === "/auth/v1/user" && req.method === "PUT") {
      const me = this.who(req.headers);
      if (!me) return { status: 401, body: { msg: "not signed in" } };
      this.users.get(me.email)!.password = body.password;
      return { status: 200, body: { id: me.id, email: me.email } };
    }
    if (path === "/rest/v1/profiles" || path === "/rest/v1/rpc/delete_my_account") {
      const me = this.who(req.headers);
      if (!me) return { status: 401, body: { message: "JWT required" } };
      if (path === "/rest/v1/profiles") return { status: 200, body: [{ role: this.roles.get(me.id) ?? "user" }] };
      this.users.delete(me.email); this.rows.delete(me.id); this.roles.delete(me.id);
      return { status: 204, body: null };
    }
    if (path === "/rest/v1/progress") {
      const me = this.who(req.headers);
      if (!me) return { status: 401, body: { message: "JWT required" } };
      const weak = me.aal !== "aal2" && (this.factors.get(me.id) ?? []).some((x) => x.status === "verified");
      if (weak) return req.method === "GET" ? { status: 200, body: [] } : { status: 403, body: { message: "new row violates row-level security policy" } };
      if (req.method === "GET") {
        const want = (u.searchParams.get("user_id") ?? "").replace(/^eq\./, "");
        const row = want === me.id ? this.rows.get(me.id) : undefined; // RLS: only your own row
        return { status: 200, body: row ? [row] : [] };
      }
      if (req.method === "POST") {
        if (body.user_id !== me.id) return { status: 403, body: { message: "new row violates row-level security policy" } };
        this.rows.set(me.id, { data: body.data, version: body.version, updated_at: new Date().toISOString() });
        return { status: 201, body: null };
      }
    }
    return { status: 404, body: { message: `fake: ${req.method} ${path}` } };
  }

  /** As a fetch implementation (unit tests). */
  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]));
    const r = this.handle({ method: init?.method ?? "GET", url: String(input), headers, body: init?.body as string | undefined });
    return new Response(r.body == null ? null : JSON.stringify(r.body), { status: r.status, headers: { "Content-Type": "application/json" } });
  };
}
