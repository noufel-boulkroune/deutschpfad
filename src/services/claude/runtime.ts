/**
 * Bridge to the Claude artifacts runtime. Only present in the owner's private
 * Claude-hosted copy. On the public site window.claude is undefined and every
 * feature that needs it stays hidden.
 */
export interface SampleMessage { role: "user" | "assistant"; content: string }
export type SampleFn = (msgs: SampleMessage[], opts?: { cache?: boolean; onText?: (e: { text: string }) => void }) => Promise<{ text: string }>;

export interface Dictation {
  start(): Promise<void>;
  stop(): Promise<void>;
  onPartial(f: (e: { text: string }) => void): (() => void) | void;
  onFinal(f: (e: { text: string }) => void): (() => void) | void;
  onState(f: (e: { state: string }) => void): (() => void) | void;
}

declare global {
  interface Window {
    claude?: { use(name: string): Promise<unknown> };
  }
}

export const inClaude = () => typeof window !== "undefined" && typeof window.claude?.use === "function";

let samplePromise: Promise<SampleFn | null> | null = null;
let dictPromise: Promise<Dictation | null> | null = null;

export const getSample = () => (samplePromise ??= inClaude() ? window.claude!.use("sample").then((x) => x as SampleFn).catch(() => null) : Promise.resolve(null));
export const getDictation = () => (dictPromise ??= inClaude() ? window.claude!.use("dictation").then((x) => x as Dictation).catch(() => null) : Promise.resolve(null));
