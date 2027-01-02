import { describe, expect, it } from "vitest";
import { FakeSupabase } from "./fakeSupabase";
import { createSupabase, jwtClaims, sessionFromHash, supabaseBase, SupaError } from "./supabase";

const setup = (opts: { confirmEmail?: boolean } = {}) => {
  const fake = new FakeSupabase({ ...opts, anonKey: "anon" });
  return { fake, sb: createSupabase({ url: "https://x.supabase.test", anonKey: "anon", fetch: fake.fetch }) };
};
const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return e instanceof SupaError ? e.code : "other"; } };

describe("Supabase client (fake backend)", () => {
  it("sign up (no confirmation) → session; sign in; wrong password; duplicate; weak password", async () => {
    const { sb } = setup();
    const r = await sb.signUp("nawfel@example.com", "geheim123");
    expect(r.needsConfirm).toBe(false);
    expect(r.session?.user.email).toBe("nawfel@example.com");
    expect((await sb.signIn("nawfel@example.com", "geheim123")).user.id).toBe(r.session!.user.id);
    expect(await code(sb.signIn("nawfel@example.com", "falsch"))).toBe("invalid");
    expect(await code(sb.signUp("nawfel@example.com", "geheim123"))).toBe("exists");
    expect(await code(sb.signUp("neu@example.com", "123"))).toBe("weak");
  });
  it("with email confirmation: no session until confirmed, sign-in says so", async () => {
    const { sb, fake } = setup({ confirmEmail: true });
    expect((await sb.signUp("a@example.com", "geheim123")).needsConfirm).toBe(true);
    expect(fake.sent).toEqual([{ kind: "confirm", email: "a@example.com" }]);
    expect(await code(sb.signIn("a@example.com", "geheim123"))).toBe("confirm");
  });
  it("progress row: none at first, then saved; refresh token works; password reset + magic link are sent", async () => {
    const { sb, fake } = setup();
    const s = (await sb.signUp("b@example.com", "geheim123")).session!;
    expect(await sb.getProgress(s)).toBeNull();
    await sb.putProgress(s, { lessons: { "a11-02": { done: true } } }, 8);
    expect((await sb.getProgress(s))?.data).toEqual({ lessons: { "a11-02": { done: true } } });
    const s2 = await sb.refresh(s.refreshToken);
    expect(s2.user.id).toBe(s.user.id);
    await sb.recover("b@example.com");
    await sb.magicLink("b@example.com");
    expect(fake.sent.map((x) => x.kind)).toEqual(["recover", "magic"]);
    await sb.updatePassword(s2, "neuesPasswort1");
    expect((await sb.signIn("b@example.com", "neuesPasswort1")).user.id).toBe(s.user.id);
  });
  it("row level security: a learner can't read or write someone else's row", async () => {
    const { sb } = setup();
    const a = (await sb.signUp("a@example.com", "geheim123")).session!;
    const b = (await sb.signUp("b@example.com", "geheim123")).session!;
    await sb.putProgress(a, { mine: "a" }, 8);
    expect(await sb.getProgress({ ...b, user: { ...b.user, id: a.user.id } })).toBeNull(); // asking for A's id with B's token
    expect(await code(sb.putProgress({ ...b, user: { ...b.user, id: a.user.id } }, { evil: true }, 8))).toBe("auth");
  });
  it("two-step login: enrol, then the password alone can't reach the progress", async () => {
    const { sb } = setup();
    const a = (await sb.signUp("a@example.com", "geheim123")).session!;
    await sb.putProgress(a, { mine: 1 }, 8);
    const e = await sb.enrolFactor(a);
    expect(e.qr.startsWith("data:image/svg+xml")).toBe(true);
    expect(await code(sb.verifyFactor(a, e.id, "000000"))).toBe("invalid");
    const strong = await sb.verifyFactor(a, e.id, FakeSupabase.CODE);
    expect(jwtClaims(strong.accessToken).aal).toBe("aal2");
    expect(jwtClaims((await sb.refresh(strong.refreshToken)).accessToken).aal).toBe("aal2");
    const weak = await sb.signIn("a@example.com", "geheim123");
    expect((await sb.getFactors(weak)).map((f) => f.status)).toEqual(["verified"]);
    expect(await sb.getProgress(weak)).toBeNull();
    expect(await code(sb.putProgress(weak, { evil: true }, 8))).toBe("auth");
    expect(await sb.getProgress(strong)).not.toBeNull();
  });
  it("network errors are reported as such", async () => {
    const sb = createSupabase({ url: "https://x", anonKey: "k", fetch: () => Promise.reject(new TypeError("offline")) });
    expect(await code(sb.signIn("a@b.c", "x"))).toBe("network");
  });
});

describe("links from emails", () => {
  it("parses the session (and type) from the redirect hash", () => {
    const tok = `x.${btoa(JSON.stringify({ sub: "u1", email: "m@x.de" })).replace(/=+$/, "")}.y`;
    const r = sessionFromHash(`#access_token=${tok}&refresh_token=r1&expires_in=3600&type=recovery`)!;
    expect(r.type).toBe("recovery");
    expect(r.session?.user).toEqual({ id: "u1", email: "m@x.de" });
    expect(sessionFromHash("#/course")).toBeNull();
    expect(sessionFromHash("#error=access_denied&error_description=Link+expired")?.error).toBe("Link expired");
    expect(jwtClaims("garbage")).toEqual({});
  });
});

it("accepts the project URL with an API path; the key never goes in Authorization", async () => {
  expect(supabaseBase("https://abcd.supabase.co/rest/v1/")).toBe("https://abcd.supabase.co");
  expect(supabaseBase("https://abcd.supabase.co")).toBe("https://abcd.supabase.co");
  const seen: { url: string; headers: Record<string, string> }[] = [];
  const sb = createSupabase({ url: "https://abcd.supabase.co/rest/v1/", anonKey: "sb_publishable_x", fetch: async (u, init) => { seen.push({ url: String(u), headers: init?.headers as Record<string, string> }); return new Response("{}", { status: 400 }); } });
  await sb.signIn("a@b.c", "x").catch(() => {});
  expect(seen[0].url).toBe("https://abcd.supabase.co/auth/v1/token?grant_type=password");
  expect(seen[0].headers.apikey).toBe("sb_publishable_x");
  expect(seen[0].headers.Authorization).toBeUndefined();
});

describe("roles and account deletion", () => {
  it("reads the role and deletes only the signed-in account", async () => {
    const fake = new FakeSupabase();
    const c = createSupabase({ url: "https://x.supabase.co", anonKey: "k", fetch: fake.fetch });
    const { session } = await c.signUp("a@example.com", "secret1");
    expect(await c.getRole(session!)).toBe("user");
    fake.roles.set(session!.user.id, "super_admin");
    expect(await c.getRole(session!)).toBe("super_admin");
    await c.signUp("b@example.com", "secret1");
    await c.deleteAccount(session!);
    expect([...fake.users.keys()]).toEqual(["b@example.com"]);
  });
});
