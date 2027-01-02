/**
 * Progress sync (U6). One `SyncProvider` interface with two adapters:
 *  - `local`: today's behaviour — progress stays in this browser (no network);
 *  - `supabase`: the learner's account; ON only when the build has VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY.
 *
 * Sync = pull → merge (store/merge.ts) → apply → push (whenever the result differs from the account copy).
 * Safety rules (U6 review):
 *  - The local data belongs to one account ("dp.sync.owner"). A DIFFERENT account signing in on this device
 *    never gets it merged in: the device switches to that account's progress (or starts fresh).
 *  - Each sync captures the session it started with; it stops if the learner signed out / switched meanwhile.
 *  - Changes made during a sync trigger one more sync; failures retry with backoff (30 s → 5 min).
 *  - Only a rejected session (400/401) signs out; server errors (5xx / 429) keep it. Sign-out is local.
 *  - Tabs share the session (localStorage + storage events), so refresh tokens aren't reused.
 *  - Never push over data from a newer app version. The class code is never uploaded.
 * The session lives on this device only ("dp.auth"), never in the exported progress file.
 */
import { create } from "zustand";
import { useApp } from "../../store";
import { mergeProgress } from "../../store/merge";
import { migrate } from "../../store/migrations";
import { defaultData, STORE_VERSION, type PersistedData } from "../../store/types";
import { capturedLink } from "./linkCapture";
import { createSupabase, jwtClaims, SupaError, type Enrolment, type Role, type Session, type SupabaseClient, type SupaErrorCode } from "./supabase";

export interface SyncProvider {
  id: "local" | "supabase";
  /** Pull the account copy (null = none yet). `newer` = saved by a newer app version (never overwrite it). */
  pull(): Promise<{ data: PersistedData; newer: boolean } | null>;
  /** Upload this copy. */
  push(data: PersistedData): Promise<void>;
}

export const localProvider: SyncProvider = { id: "local", pull: async () => null, push: async () => {} };

const URL_ = String(import.meta.env.VITE_SUPABASE_URL ?? "");
const KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? "");
/** Accounts exist only when the build was configured for Supabase. */
export const syncConfigured = !!URL_ && !!KEY;

const AUTH_KEY = "dp.auth";
const OWNER_KEY = "dp.sync.owner";
/** The learner chose "Continue without an account" on the start screen (this device only). */
const GATE_KEY = "dp.authGate";
/** "mfa": signed in with the password, still waiting for the authenticator code (nothing syncs until then). */
type Status = "off" | "signedOut" | "syncing" | "synced" | "offline" | "error" | "mfa";

const gateSkippedAtStart = (() => { try { return localStorage.getItem("dp.authGate") === "skipped"; } catch { return false; } })();

export const useSync = create<{ status: Status; email: string | null; lastSync: number | null; recovery: boolean; error: SupaErrorCode | "newer" | null; switched: boolean; gateSkipped: boolean; role: Role; factor: string | null }>(() => ({
  status: syncConfigured ? "signedOut" : "off", email: null, lastSync: null, recovery: false, error: null, switched: false, gateSkipped: gateSkippedAtStart, role: "user", factor: null,
}));

/** Start screen: "Continue without an account" (remembered on this device; Settings → Account & sync to sign in later). */
export function skipAuthGate() {
  try { localStorage.setItem(GATE_KEY, "skipped"); } catch { /* private mode: asked again next visit */ }
  useSync.setState({ gateSkipped: true });
}

let client: SupabaseClient | null = syncConfigured ? createSupabase({ url: URL_, anonKey: KEY }) : null;
let session: Session | null = null;

/** Tests: use another client (e.g. on a fake Supabase). */
export function setSyncClient(c: SupabaseClient | null) { client = c; }

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } },
};

function saveSession(s: Session | null) {
  session = s;
  ls.set(AUTH_KEY, s ? JSON.stringify(s) : null);
  useSync.setState(s ? { email: s.user.email } : { email: null, status: client ? "signedOut" : "off", role: "user", factor: null });
}

/** A valid session: re-read the shared copy first (another tab may have refreshed it), refresh if it expires soon. */
async function fresh(): Promise<Session | null> {
  if (!session || !client) return null;
  try { const shared = ls.get(AUTH_KEY); const s = shared ? (JSON.parse(shared) as Session) : null; if (s && s.user.id === session.user.id && s.expiresAt > session.expiresAt) session = s; } catch { /* ignore */ }
  if (session.expiresAt - Date.now() > 60_000) return session;
  try { saveSession(await client.refresh(session.refreshToken)); }
  catch (e) {
    // Only a rejected refresh token signs out; network / server / rate errors keep the session for later.
    if (e instanceof SupaError && (e.code === "invalid" || e.code === "auth")) saveSession(null);
    throw e;
  }
  return session;
}

/** The provider bound to ONE session (a sync never writes into an account that signed in meanwhile). */
export const supabaseProvider = (s: Session): SyncProvider => ({
  id: "supabase",
  async pull() {
    if (!client) return null;
    const r = await client.getProgress(s);
    return r ? { data: migrate(r.data, Math.min(r.version, STORE_VERSION)), newer: r.version > STORE_VERSION } : null;
  },
  async push(data) {
    if (!client) return;
    // the class code goes to the learner's OWN row (RLS: only they can read it), so signing in on a new device unlocks the class
    await client.putProgress(s, data, STORE_VERSION);
  },
});

const snapshot = (): PersistedData => {
  const a = useApp.getState();
  return { meta: a.meta, settings: a.settings, plan: a.plan, lessons: a.lessons, units: a.units, packs: a.packs, cards: a.cards, days: a.days, mistakes: a.mistakes, skills: a.skills, links: a.links, classCode: a.classCode };
};
/** Compare two copies ignoring what isn't synced (device id). */
const same = (a: PersistedData, b: PersistedData) => JSON.stringify({ ...a, meta: { ...a.meta, deviceId: "" } }) === JSON.stringify({ ...b, meta: { ...b.meta, deviceId: "" } });

let running: Promise<void> | null = null;
let pending = false;
let applying = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 30_000;

function scheduleRetry() {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => void syncNow(), retryDelay);
  retryDelay = Math.min(retryDelay * 2, 5 * 60_000);
}

/** Pull → merge → apply → push. One at a time; a call during a sync runs one more sync afterwards. */
export function syncNow(provider?: SyncProvider): Promise<void> {
  if (!session) return Promise.resolve();
  if (running) { pending = true; return running; }
  running = (async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) { useSync.setState({ status: "offline" }); return; }
    const asking = useSync.getState().status === "mfa"; // the code form stays on screen during a re-check
    if (!asking) useSync.setState({ status: "syncing", error: null });
    let token = "";
    try {
      const s = await fresh();
      if (!s) return;
      token = s.accessToken;
      const uid = s.user.id;
      const still = () => session?.user.id === uid; // stop if signed out / switched meanwhile
      // two-step login: with a verified factor, a password-only session may not touch the account's data
      const factor = (await client!.getFactors(s)).find((x) => x.status === "verified")?.id ?? null;
      if (!still()) return;
      useSync.setState({ factor });
      if (factor && jwtClaims(s.accessToken).aal !== "aal2") {
        const role = await client!.getRole(s).catch(() => null);
        if (still()) useSync.setState({ status: "mfa", ...(role ? { role } : {}) });
        return;
      }
      const p = provider ?? supabaseProvider(s);
      const remote = await p.pull();
      if (!still()) return;
      if (remote?.newer) { useSync.setState({ status: "error", error: "newer" }); return; } // never overwrite a newer app's data
      let merged = snapshot();
      if (remote) {
        merged = mergeProgress(merged, remote.data);
        applying = true;
        try { useApp.getState().applySync(merged); } finally { applying = false; }
        merged = snapshot();
      }
      if (!remote || !same(merged, remote.data)) await p.push(merged); // push whenever the account copy differs
      if (!still()) return;
      ls.set(OWNER_KEY, uid);
      // the role is only a label here (the database enforces it); a database without roles yet is fine
      const role = await client?.getRole(s).catch(() => null);
      if (!still()) return;
      if (role) useSync.setState({ role });
      retryDelay = 30_000;
      useSync.setState({ status: "synced", lastSync: Date.now() });
    } catch (e) {
      // the session changed under us (code entered, token renewed): this failure is about the old one, sync again
      if (token && session && session.accessToken !== token) { pending = true; return; }
      const code = e instanceof SupaError ? e.code : "other";
      if (code === "auth" && session) { saveSession(null); useSync.setState({ error: "auth" }); return; } // the account rejected us: sign in again
      if (asking && session) { scheduleRetry(); return; }
      useSync.setState({ status: code === "network" ? "offline" : session ? "error" : "signedOut", error: code });
      if (session) scheduleRetry();
    } finally {
      running = null;
      if (pending && session) { pending = false; void syncNow(); }
    }
  })();
  return running;
}

/**
 * After signing in as `user`: this device's progress is merged into the account ONLY if it belongs to that
 * account (or to nobody yet: the first sign-in uploads it). Another account's progress is replaced, never merged.
 */
async function adopt(s: Session) {
  const owner = ls.get(OWNER_KEY);
  if (owner && owner !== s.user.id) {
    const keep = useApp.getState().settings;
    useApp.getState().applySync({ ...defaultData(), settings: keep, classCode: null }); // another account's class code isn't kept either
    useSync.setState({ switched: true });
  } else useSync.setState({ switched: false });
  ls.set(OWNER_KEY, s.user.id);
  saveSession(s);
  await syncNow();
}

/* ── account actions (the Account page calls these) ── */
const redirectTo = () => (typeof location !== "undefined" ? location.origin + location.pathname : undefined);
const need = () => { if (!client) throw new SupaError("other", "not configured"); return client; };

export async function signIn(email: string, password: string) { await adopt(await need().signIn(email.trim(), password)); }
/** Returns true when the account still needs email confirmation (no session yet). */
export async function signUp(email: string, password: string): Promise<boolean> {
  const r = await need().signUp(email.trim(), password, redirectTo());
  if (r.session) await adopt(r.session);
  return r.needsConfirm;
}
export const sendMagicLink = (email: string) => need().magicLink(email.trim(), redirectTo());
export const sendPasswordReset = (email: string) => need().recover(email.trim(), redirectTo());
export async function setNewPassword(password: string) {
  const s = await fresh();
  if (!s) throw new SupaError("auth");
  await need().updatePassword(s, password);
  useSync.setState({ recovery: false });
}
/** Sign out this device. `removeLocal`: also remove the progress from this device (shared computers). */
export async function signOut(opts: { removeLocal?: boolean } = {}) {
  const s = session;
  clearTimeout(retryTimer);
  saveSession(null);
  useSync.setState({ status: client ? "signedOut" : "off", lastSync: null, switched: false });
  if (opts.removeLocal) {
    const keep = useApp.getState().settings;
    useApp.getState().applySync({ ...defaultData(), settings: keep });
    ls.set(OWNER_KEY, null);
  }
  if (s && client) await client.signOut(s);
}

/* ── two-step login ── */
async function signedIn(): Promise<Session> {
  const s = await fresh();
  if (!s) throw new SupaError("auth");
  return s;
}
/** Start setting up an authenticator app (a half-finished earlier setup is removed first). */
export async function startTwoStep(): Promise<Enrolment> {
  const s = await signedIn();
  for (const x of await need().getFactors(s)) if (x.status !== "verified") await need().removeFactor(s, x.id);
  return need().enrolFactor(s);
}
/** Enter a code: finishes the setup, or finishes signing in. */
export async function verifyCode(factorId: string, code: string) {
  const s = await signedIn();
  const next = await need().verifyFactor(s, factorId, code.replace(/\s/g, ""));
  if (session?.user.id !== s.user.id) return; // signed out / switched meanwhile
  saveSession(next);
  useSync.setState({ factor: factorId, status: "syncing" });
  await running; // a sync that started with the old session finishes first
  await syncNow();
}
export async function stopTwoStep(factorId: string) {
  const s = await signedIn();
  await need().removeFactor(s, factorId);
  const next = await need().refresh(s.refreshToken); // back to a normal session
  if (session?.user.id !== s.user.id) return; // signed out / switched meanwhile
  saveSession(next);
  useSync.setState({ factor: null });
  await syncNow();
}

/** Delete the account and its online progress (the database does it; this device keeps its own copy). */
export async function deleteAccount() {
  const s = await fresh();
  if (!s) throw new SupaError("auth");
  await need().deleteAccount(s);
  clearTimeout(retryTimer);
  saveSession(null);
  ls.set(OWNER_KEY, null);
  useSync.setState({ status: "signedOut", lastSync: null, switched: false, error: null });
}

/** Startup: restore the session, finish a link from an e-mail (confirm / magic link / reset), sync on changes. */
export function initSync(): void {
  if (!client) return;
  if (capturedLink) {
    useSync.setState({ recovery: capturedLink.type === "recovery", error: capturedLink.error ? "auth" : null });
    if (capturedLink.session) void adopt(capturedLink.session);
  } else {
    try { const raw = ls.get(AUTH_KEY); if (raw) saveSession(JSON.parse(raw) as Session); } catch { /* ignore */ }
    if (session) void syncNow();
  }
  // every change → sync a few seconds later (debounced)
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting = false;
  useApp.subscribe((st, prev) => {
    if (applying || !session || st.meta.updatedAt === prev.meta.updatedAt) return;
    clearTimeout(timer);
    waiting = true;
    timer = setTimeout(() => { waiting = false; void syncNow(); }, 2000);
  });
  // leaving / hiding the tab: don't let the last change wait for the next visit
  const flush = () => { if (waiting) { clearTimeout(timer); waiting = false; void syncNow(); } };
  window.addEventListener("pagehide", flush);
  // while the site is open: pick up what another device saved (every 3 minutes, only when visible)
  setInterval(() => { if (document.visibilityState === "visible" && session) void syncNow(); }, 3 * 60_000);
  window.addEventListener("online", () => void syncNow());
  // another tab signed in / out or refreshed the session
  window.addEventListener("storage", (e) => {
    if (e.key !== AUTH_KEY) return;
    try { const s = e.newValue ? (JSON.parse(e.newValue) as Session) : null; session = s; useSync.setState(s ? { email: s.user.email } : { email: null, status: "signedOut", role: "user", factor: null }); } catch { /* ignore */ }
  });
  let lastFocus = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { flush(); return; }
    if (Date.now() - lastFocus > 30_000) { lastFocus = Date.now(); void syncNow(); } // another device may have synced meanwhile
  });
}
