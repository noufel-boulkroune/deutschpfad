/**
 * Class materials (videos + teacher's notes). PRIVATE content.
 *
 * - class-private.js  sets window.CLASS (owner's copy only, never published)
 * - class-locked.js   sets window.CLASS_LOCKED (AES-GCM encrypted, safe to publish)
 *
 * Both are optional classic scripts next to index.html, loaded on demand. Which units have
 * materials is known at build time (__CLASS_UNITS__), so the 1.26 MB encrypted file is only
 * downloaded when a learner has a saved class code or tries one. It is loaded as
 * class-locked.js?v=<lock id> (__CLASS_LOCK_ID__): a re-lock changes the URL, so the service worker
 * never serves an old copy; a saved code that no longer opens it is forgotten ("enter the new code").
 */
import { create } from "zustand";

export interface ClassNote { title: string; html: string }
export interface ClassData { videos: Record<string, string>; notes: Record<string, ClassNote[]> }
interface Locked { salt: string; iv: string; iter: number; units: string[]; data: string }

declare global {
  interface Window { CLASS?: ClassData; CLASS_LOCKED?: Locked }
}

interface ClassState {
  ready: boolean;
  data: ClassData | null;
  lockedUnits: string[];
  /** The saved code no longer opens the class file (it was re-locked with a new code): ask again. */
  stale: boolean;
}

const UNITS: string[] = typeof __CLASS_UNITS__ === "undefined" ? [] : __CLASS_UNITS__;
/** Changes whenever the file is re-locked (its salt, not secret): a new URL, so no device keeps using an old copy. */
const LOCK_ID: string = typeof __CLASS_LOCK_ID__ === "undefined" ? "" : __CLASS_LOCK_ID__;
export const useClass = create<ClassState>(() => ({ ready: false, data: null, lockedUnits: UNITS, stale: false }));

let lockedLoad: Promise<boolean> | null = null;
/** Fetch the encrypted class file once (only when a code is saved or tried). A failed load can be retried. */
const loadLocked = () => {
  lockedLoad ??= loadScript(`class-locked.js${LOCK_ID ? `?v=${encodeURIComponent(LOCK_ID)}` : ""}`).then((ok) => {
    if (!ok || !window.CLASS_LOCKED) lockedLoad = null;
    return ok && !!window.CLASS_LOCKED;
  });
  return lockedLoad;
};

const loadScript = (src: string) =>
  new Promise<boolean>((resolve) => {
    const s = document.createElement("script");
    s.src = import.meta.env.BASE_URL + src;
    s.onload = () => resolve(true);
    s.onerror = () => { s.remove(); resolve(false); };
    document.head.appendChild(s);
  });

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function decrypt(locked: Locked, code: string): Promise<ClassData | null> {
  try {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(locked.salt), iterations: locked.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(locked.iv) }, key, b64(locked.data));
    return JSON.parse(new TextDecoder().decode(plain)) as ClassData;
  } catch {
    return null;
  }
}

/**
 * What a learner may have typed: as typed (trimmed), and with the first letter lower-cased — phone
 * keyboards capitalise the first letter, which made the right code look "wrong". Pure, tested.
 */
export function codeVariants(input: string): string[] {
  const c = input.trim(); // like tools/lock_class.mjs (trim only)
  if (!c) return [];
  const lower = c.charAt(0).toLowerCase() + c.slice(1);
  return [...new Set([c, lower])];
}

export type UnlockResult = { ok: true; code: string } | { ok: false; reason: "wrong" | "missing" | "crypto" };

async function open(input: string): Promise<UnlockResult> {
  if (!globalThis.crypto?.subtle) return { ok: false, reason: "crypto" }; // needs https (GitHub Pages is) and a modern browser
  if (!(await loadLocked())) return { ok: false, reason: "missing" };
  const locked = window.CLASS_LOCKED!;
  if (locked.units) useClass.setState({ lockedUnits: locked.units });
  for (const code of codeVariants(input)) {
    const data = await decrypt(locked, code);
    if (data) { useClass.setState({ data, stale: false }); return { ok: true, code }; }
  }
  return { ok: false, reason: "wrong" };
}

let started: Promise<void> | null = null;

/**
 * Load the owner's private file (dev / private build), else unlock the encrypted file with the code saved
 * on this device. `onStale` runs when that code no longer opens the file (re-locked): it is forgotten.
 */
export function initClass(savedCode: string | null, onStale: () => void = () => {}): Promise<void> {
  return (started ??= (async () => {
    // The private file exists only in dev and in `npm run build:private`; don't ask for it (404) on the public site.
    if (import.meta.env.DEV || import.meta.env.VITE_PRIVATE) await loadScript("class-private.js");
    if (window.CLASS) { useClass.setState({ ready: true, data: window.CLASS }); return; }
    useClass.setState({ ready: true });
    if (!savedCode) return; // nothing to unlock: don't download the encrypted file
    const r = await open(savedCode);
    // forget the code only if it really no longer opens the file (never on a network error), and not if
    // the learner meanwhile unlocked with another code
    if (!r.ok && r.reason === "wrong" && !useClass.getState().data) { useClass.setState({ stale: true }); onStale(); }
    // offline at start: keep the code and try again once the connection is back
    if (!r.ok && r.reason === "missing") window.addEventListener("online", () => void open(savedCode), { once: true });
  })());
}

/** Try a class code. On success the code that worked is returned (save it on this device). */
export const unlockClass = (code: string): Promise<UnlockResult> => open(code);

/** "Forget class code" (Me → Class): locked again on this device until the code is entered again. */
export const forgetClass = () => useClass.setState({ data: window.CLASS ?? null, stale: false });

export const hasClassMaterials = (s: ClassState, unitId: string) =>
  s.data ? !!(s.data.videos[unitId] || s.data.notes[unitId]?.length) : s.lockedUnits.includes(unitId);

/**
 * Awesome Screenshot share link → embeddable player URL.
 * https://www.awesomescreenshot.com/video/<id>?key=<key> → …/embed?id=<id>&shareKey=<key>
 * Other links are returned as null (shown as "open in new tab" only).
 */
export function embedUrl(share: string): string | null {
  const m = share.match(/awesomescreenshot\.com\/video\/(\d+)\?key=([a-f0-9]+)/i);
  return m ? `https://www.awesomescreenshot.com/embed?id=${m[1]}&shareKey=${m[2]}` : null;
}
