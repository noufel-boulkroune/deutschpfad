/**
 * The learner's own AI API keys.
 * - Default: kept for this browser session only (sessionStorage): gone when the tab closes.
 * - Opt-in "Remember on this device": localStorage, until the learner deletes it.
 * - Sent ONLY to that provider (services/ai/providers.ts, enforced by the CSP connect-src).
 * - Never logged, never exported (progress export doesn't include it), never committed.
 */
import { create } from "zustand";
import type { AiProviderId } from "../../domain/aiModels";

const SESSION = (p: AiProviderId) => `deutschpfad.ai.session.${p}`;
const DEVICE = (p: AiProviderId) => `deutschpfad.ai.key.${p}`;

const read = (s: Storage | undefined, k: string) => { try { return s?.getItem(k) || null; } catch { return null; } };
const write = (s: Storage | undefined, k: string, v: string | null) => { try { if (v == null) s?.removeItem(k); else s?.setItem(k, v); } catch { /* storage blocked */ } };
const session = () => (typeof sessionStorage === "undefined" ? undefined : sessionStorage);
const device = () => (typeof localStorage === "undefined" ? undefined : localStorage);

export type KeyPlace = "session" | "device" | null;

function placeOf(p: AiProviderId): KeyPlace {
  if (read(device(), DEVICE(p))) return "device";
  if (read(session(), SESSION(p))) return "session";
  return null;
}
const places = () => ({ claude: placeOf("claude"), openai: placeOf("openai"), gemini: placeOf("gemini") });

/** Where each provider's key is kept (for the UI; never the key itself). */
export const useAiKeys = create<{ places: Record<AiProviderId, KeyPlace> }>(() => ({ places: places() }));

export function getKey(p: AiProviderId): string | null {
  return read(device(), DEVICE(p)) ?? read(session(), SESSION(p));
}

export function saveKey(p: AiProviderId, key: string, remember: boolean): void {
  const k = key.trim();
  write(session(), SESSION(p), remember ? null : k);
  write(device(), DEVICE(p), remember ? k : null);
  useAiKeys.setState({ places: places() });
}

export function deleteKey(p: AiProviderId): void {
  write(session(), SESSION(p), null);
  write(device(), DEVICE(p), null);
  useAiKeys.setState({ places: places() });
}
