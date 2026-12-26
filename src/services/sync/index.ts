/**
 * Progress sync (U6). One `SyncProvider` interface with two adapters:
 *  - `local`: today's behaviour — progress stays in this browser (no network);
 *  - `supabase`: the learner's account; ON only when the build has VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY.
 * Sync = pull → merge (store/merge.ts) → apply → push. Offline or failed: marked dirty and retried when
 * back online, when the tab is shown again, or on the next change. The session lives on this device only
 * (localStorage "dp.auth"), never in the exported progress file.
 */
import { create } from "zustand";
import { useApp } from "../../store";
import { mergeProgress } from "../../store/merge";
import { migrate } from "../../store/migrations";
import { STORE_VERSION, type PersistedData } from "../../store/types";
import { createSupabase, sessionFromHash, SupaError, type Session, type SupabaseClient, type SupaErrorCode } from "./supabase";

export interface SyncProvider {
  id: "local" | "supabase";
  /** Pull the account copy (null = none yet / not signed in). */
  pull(): Promise<{ data: PersistedData } | null>;
  /** Upload this copy. */
  push(data: PersistedData): Promise<void>;
}

export const localProvider: SyncProvider = { id: "local", pull: async () => null, push: async () => {} };

const URL_ = String(import.meta.env.VITE_SUPABASE_URL ?? "");
const KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? "");
/** Accounts exist only when the build was configured for Supabase. */
export const syncConfigured = !!URL_ && !!KEY;

const AUTH_KEY = "dp.auth";
const DIRTY_KEY = "dp.sync.dirty";
type Status = "off" | "signedOut" | "syncing" | "synced" | "offline" | "error";

export const useSync = create<{ status: Status; email: string | null; lastSync: number | null; recovery: boolean; error: SupaErrorCode | null }>(() => ({
  status: syncConfigured ? "signedOut" : "off", email: null, lastSync: null, recovery: false, error: null,
}));

let client: SupabaseClient | null = syncConfigured ? createSupabase({ url: URL_, anonKey: KEY }) : null;
let session: Session | null = null;

/** Tests: use another client (e.g. on a fake Supabase). */
export function setSyncClient(c: SupabaseClient | null) { client = c; }

function saveSession(s: Session | null) {
  session = s;
  try { if (s) localStorage.setItem(AUTH_KEY, JSON.stringify(s)); else localStorage.removeItem(AUTH_KEY); } catch { /* private mode */ }
  useSync.setState(s ? { email: s.user.email } : { email: null, status: client ? "signedOut" : "off" });
}

async function fresh(): Promise<Session | null> {
  if (!session || !client) return null;
  if (session.expiresAt - Date.now() > 60_000) return session;
  try { saveSession(await client.refresh(session.refreshToken)); } catch (e) { if (e instanceof SupaError && e.code !== "network") saveSession(null); throw e; }
  return session;
}

export const supabaseProvider = (): SyncProvider => ({
  id: "supabase",
  async pull() {
    const s = await fresh();
    if (!s || !client) return null;
    const r = await client.getProgress(s);
    return r ? { data: migrate(r.data, r.version) } : null;
  },
  async push(data) {
    const s = await fresh();
    if (!s || !client) return;
    await client.putProgress(s, data, STORE_VERSION);
  },
});

const snapshot = (): PersistedData => {
  const a = useApp.getState();
  return { meta: a.meta, settings: a.settings, plan: a.plan, lessons: a.lessons, units: a.units, packs: a.packs, cards: a.cards, days: a.days, mistakes: a.mistakes, skills: a.skills, links: a.links, classCode: a.classCode };
};

let running: Promise<void> | null = null;
let applying = false;
let lastPushed = "";

/** Pull → merge → apply → push. Safe to call any time (one at a time). */
export function syncNow(provider: SyncProvider = supabaseProvider()): Promise<void> {
  if (!session) return Promise.resolve();
  if (running) return running;
  running = (async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) { markDirty(); useSync.setState({ status: "offline" }); return; }
    useSync.setState({ status: "syncing", error: null });
    try {
      const remote = await provider.pull();
      let merged = snapshot();
      if (remote) {
        merged = mergeProgress(merged, remote.data);
        applying = true;
        try { useApp.getState().applySync(merged); } finally { applying = false; }
        merged = snapshot();
      }
      const body = JSON.stringify({ ...merged, meta: { ...merged.meta, deviceId: "" } });
      if (body !== lastPushed) { await provider.push(merged); lastPushed = body; }
      clearDirty();
      useSync.setState({ status: "synced", lastSync: Date.now() });
    } catch (e) {
      markDirty();
      const code = e instanceof SupaError ? e.code : "other";
      useSync.setState({ status: code === "network" ? "offline" : session ? "error" : "signedOut", error: code });
    } finally { running = null; }
  })();
  return running;
}

const markDirty = () => { try { localStorage.setItem(DIRTY_KEY, "1"); } catch { /* ignore */ } };
const clearDirty = () => { try { localStorage.removeItem(DIRTY_KEY); } catch { /* ignore */ } };

/* ── account actions (the Account page calls these) ── */
const redirectTo = () => (typeof location !== "undefined" ? location.origin + location.pathname : undefined);
const need = () => { if (!client) throw new SupaError("other", "not configured"); return client; };

export async function signIn(email: string, password: string) { saveSession(await need().signIn(email.trim(), password)); await syncNow(); }
/** Returns true when the account still needs email confirmation (no session yet). */
export async function signUp(email: string, password: string): Promise<boolean> {
  const r = await need().signUp(email.trim(), password, redirectTo());
  if (r.session) { saveSession(r.session); await syncNow(); }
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
/** Sign out: the account copy stays on the server; this device keeps its local progress. */
export async function signOut() {
  const s = session;
  saveSession(null);
  lastPushed = "";
  useSync.setState({ status: client ? "signedOut" : "off", lastSync: null });
  if (s && client) await client.signOut(s);
}

/** Startup: restore the session, finish a link from an email (confirm / magic link / reset), and sync on changes. */
export function initSync(): void {
  if (!client) return;
  // 1. a link from an email: "#access_token=…&type=signup|magiclink|recovery"
  const fromLink = typeof location !== "undefined" ? sessionFromHash(location.hash) : null;
  if (fromLink) {
    if (fromLink.session) saveSession(fromLink.session);
    useSync.setState({ recovery: fromLink.type === "recovery", error: fromLink.error ? "auth" : null });
    history.replaceState(null, "", location.pathname + location.search + "#/account");
  } else {
    try { const raw = localStorage.getItem(AUTH_KEY); if (raw) saveSession(JSON.parse(raw) as Session); } catch { /* ignore */ }
  }
  if (session) void syncNow();
  // 2. every change → sync a few seconds later (debounced); offline → when back online
  let timer: ReturnType<typeof setTimeout> | undefined;
  useApp.subscribe((s, prev) => {
    if (applying || !session || s.meta.updatedAt === prev.meta.updatedAt) return;
    markDirty();
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 3000);
  });
  window.addEventListener("online", () => void syncNow());
  let lastFocus = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - lastFocus > 30_000) { lastFocus = Date.now(); void syncNow(); } // another device may have synced meanwhile
  });
}
