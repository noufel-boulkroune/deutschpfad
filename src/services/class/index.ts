/**
 * Class materials (videos + teacher's notes). PRIVATE content.
 *
 * - class-private.js  sets window.CLASS (owner's copy only, never published)
 * - class-locked.js   sets window.CLASS_LOCKED (AES-GCM encrypted, safe to publish)
 *
 * Both are optional classic scripts next to index.html, loaded on demand. Which units have
 * materials is known at build time (__CLASS_UNITS__), so the 1.26 MB encrypted file is only
 * downloaded when a learner has a saved class code or tries one.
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
}

const UNITS: string[] = typeof __CLASS_UNITS__ === "undefined" ? [] : __CLASS_UNITS__;
export const useClass = create<ClassState>(() => ({ ready: false, data: null, lockedUnits: UNITS }));

let lockedLoad: Promise<void> | null = null;
/** Fetch the encrypted class file once (only when a code is saved or tried). */
const loadLocked = () => (lockedLoad ??= loadScript("class-locked.js"));

const loadScript = (src: string) =>
  new Promise<void>((resolve) => {
    const s = document.createElement("script");
    s.src = import.meta.env.BASE_URL + src;
    s.onload = () => resolve();
    s.onerror = () => resolve();
    document.head.appendChild(s);
  });

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function decrypt(locked: Locked, code: string): Promise<ClassData | null> {
  if (!crypto?.subtle) return null;
  try {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(code.trim()), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(locked.salt), iterations: locked.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(locked.iv) }, key, b64(locked.data));
    return JSON.parse(new TextDecoder().decode(plain)) as ClassData;
  } catch {
    return null;
  }
}

let started: Promise<void> | null = null;

/** Load the owner's private file (dev / private build), else unlock the encrypted file with a saved code. */
export function initClass(savedCode: string | null): Promise<void> {
  return (started ??= (async () => {
    // The private file exists only in dev and in `npm run build:private`; don't ask for it (404) on the public site.
    if (import.meta.env.DEV || import.meta.env.VITE_PRIVATE) await loadScript("class-private.js");
    if (window.CLASS) { useClass.setState({ ready: true, data: window.CLASS }); return; }
    useClass.setState({ ready: true });
    if (!savedCode) return; // nothing to unlock: don't download the encrypted file
    await loadLocked();
    const locked = window.CLASS_LOCKED;
    if (locked?.units) useClass.setState({ lockedUnits: locked.units });
    if (locked) {
      const data = await decrypt(locked, savedCode);
      if (data) useClass.setState({ data });
    }
  })());
}

/** Try a class code. True if it unlocked the materials. */
export async function unlockClass(code: string): Promise<boolean> {
  await loadLocked();
  const locked = window.CLASS_LOCKED;
  if (!locked) return false;
  const data = await decrypt(locked, code);
  if (data) useClass.setState({ data });
  return !!data;
}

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
