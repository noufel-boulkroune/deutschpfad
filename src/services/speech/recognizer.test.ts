/**
 * Microphone timing with fake timers and a fake browser recogniser, for both profiles:
 * reading (German on screen) is quicker, recall (from memory) keeps the generous values.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ListenProfile } from "../../domain/listening";

/** A fake webkitSpeechRecognition: the test pushes results; stop() ends the session like a browser. */
class FakeRec {
  static last: FakeRec | null = null;
  static stoppedAt: number | null = null;
  lang = ""; interimResults = false; maxAlternatives = 1; continuous = false;
  onresult: ((e: { results: unknown; resultIndex?: number }) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  private finals: string[] = [];
  constructor() { FakeRec.last = this; }
  start() {}
  stop() { FakeRec.stoppedAt ??= Date.now(); setTimeout(() => this.onend?.(), 0); }
  abort() { this.stop(); }
  say(text: string) {
    this.finals.push(text);
    const results = this.finals.map((t) => Object.assign([{ transcript: t }], { isFinal: true }));
    this.onresult?.({ results, resultIndex: this.finals.length - 1 });
  }
}

let listenGerman: typeof import("./recognizer").listenGerman;
const T0 = Date.UTC(2026, 11, 19, 10);

beforeEach(async () => {
  vi.useFakeTimers({ now: T0 });
  (globalThis as unknown as { window: unknown }).window = { webkitSpeechRecognition: FakeRec };
  FakeRec.last = null; FakeRec.stoppedAt = null;
  ({ listenGerman } = await import("./recognizer"));
});
afterEach(() => { vi.useRealTimers(); delete (globalThis as unknown as { window?: unknown }).window; });

/** Start a turn for a 3-word sentence; `script` = [ms after start, words said]. Returns ms until the mic stopped. */
async function turn(profile: ListenProfile, script: [number, string][], expectedWords = 3) {
  const h = listenGerman({ expectedWords, profile });
  const rec = FakeRec.last!;
  for (const [at, text] of script) {
    await vi.advanceTimersByTimeAsync(at - (Date.now() - T0));
    rec.say(text);
  }
  await vi.advanceTimersByTimeAsync(60_000);
  await h.result.catch(() => {});
  return FakeRec.stoppedAt! - T0;
}

describe.each([
  ["reading", { start: 6000, short: 2500, done: 1200, max3: 7000 + 3 * 900 }],
  ["recall", { start: 8000, short: 4000, done: 1600, max3: 9000 + 3 * 1500 }],
] as const)("%s profile", (profile, t) => {
  it(`waits ${t.start / 1000} s for the first sound`, async () => {
    expect(await turn(profile, [])).toBe(t.start);
  });
  it(`stops ${t.done / 1000} s after all expected words`, async () => {
    expect(await turn(profile, [[1000, "Hallo ich heiße"]])).toBe(1000 + t.done);
  });
  it(`waits ${t.short / 1000} s while words are still missing`, async () => {
    expect(await turn(profile, [[1000, "Hallo"]])).toBe(1000 + t.short);
  });
  it("a pause shorter than that doesn't cut the learner off", async () => {
    const pause = t.short - 400;
    expect(await turn(profile, [[1000, "Hallo"], [1000 + pause, "ich heiße"]])).toBe(1000 + pause + t.done);
  });
  it("never listens longer than the hard maximum", async () => {
    // someone keeps talking without ever finishing the sentence
    const script: [number, string][] = Array.from({ length: 40 }, (_, i) => [500 + i * 800, "äh"]);
    expect(await turn(profile, script, 3)).toBe(t.max3);
  });
});

it("the tap-to-stop button still ends a turn at once", async () => {
  const h = listenGerman({ expectedWords: 3, profile: "recall" });
  await vi.advanceTimersByTimeAsync(700);
  h.stop();
  expect(FakeRec.stoppedAt! - T0).toBe(700);
});
