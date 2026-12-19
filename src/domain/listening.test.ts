import { describe, expect, it } from "vitest";
import {
  applyResults, buildAlternatives, chunksOf, dedupeCumulative, emptyTranscript, endSession,
  LISTEN_PROFILES, LISTEN_TIMING, mapListenError, maxListenMs, MAX_RESTARTS, shouldRestart, transcriptText, waitMs,
} from "./listening";

const fin = (...alts: string[]) => ({ alts, isFinal: true });
const tmp = (t: string) => ({ alts: [t], isFinal: false });

describe("applyResults", () => {
  it("only reads results from resultIndex on and rebuilds the interim text", () => {
    let s = applyResults(emptyTranscript(), [fin("hallo"), tmp("ich")], 0);
    expect(s.finals).toEqual([["hallo"]]);
    expect(s.interim).toBe("ich");
    // next event: result 0 unchanged (resultIndex 1), result 1 is now final
    s = applyResults(s, [fin("SHOULD NOT BE READ"), fin("ich heiße")], 1);
    expect(s.finals).toEqual([["hallo"], ["ich heiße"]]);
    expect(s.interim).toBe("");
    expect(transcriptText(s)).toBe("hallo ich heiße");
  });
});

describe("restarts keep what was said", () => {
  it("moves finals and unfinished text into prior", () => {
    let s = applyResults(emptyTranscript(), [fin("hallo ich heiße"), tmp("ka")], 0);
    s = endSession(s);
    expect(s.prior).toEqual([["hallo ich heiße"], ["ka"]]);
    s = applyResults(s, [fin("Karim")], 0); // new session: indexes start at 0 again
    expect(transcriptText(s)).toBe("hallo ich heiße ka Karim");
  });
  it("keeps interim text when the session ends without a final (no-speech after speaking)", () => {
    const s = endSession(applyResults(emptyTranscript(), [tmp("hallo ich")], 0));
    expect(buildAlternatives(chunksOf(s))).toEqual(["hallo ich"]);
  });
});

describe("dedupeCumulative (Android)", () => {
  it("replaces a chunk that is repeated at the start of the next one", () => {
    expect(dedupeCumulative([["hallo"], ["Hallo ich heiße"], ["hallo ich heiße Karim"]])).toEqual([["hallo ich heiße Karim"]]);
  });
  it("drops an identical repeat", () => {
    expect(dedupeCumulative([["ich heiße"], ["ich heiße"]])).toEqual([["ich heiße"]]);
  });
  it("keeps separate chunks", () => {
    expect(dedupeCumulative([["hallo ich heiße"], ["Karim"]])).toEqual([["hallo ich heiße"], ["Karim"]]);
  });
});

describe("buildAlternatives", () => {
  it("best guess first, then one-chunk swaps, capped and unique", () => {
    const alts = buildAlternatives([["ich heiße", "ich weiß"], ["Karim", "Karin"]], "", 12);
    expect(alts[0]).toBe("ich heiße Karim");
    expect(alts).toContain("ich weiß Karim");
    expect(alts).toContain("ich heiße Karin");
    expect(buildAlternatives(Array.from({ length: 10 }, (_, i) => ["a" + i, "b" + i, "c" + i]), "", 12)).toHaveLength(12);
  });
  it("adds unfinished text as the last chunk; nothing heard → empty", () => {
    expect(buildAlternatives([["hallo"]], "Karim")[0]).toBe("hallo Karim");
    expect(buildAlternatives([], "")).toEqual([]);
  });
});

describe("patience: two profiles", () => {
  it("recall (from memory): waits long to start, for missing words, and stops soon when everything was said", () => {
    expect(waitMs({ started: false, heardWords: 0, expected: 4 }, "recall")).toBe(8000);
    expect(waitMs({ started: true, heardWords: 3, expected: 4 }, "recall")).toBe(4000);
    expect(waitMs({ started: true, heardWords: 4, expected: 4 }, "recall")).toBe(1600);
    // a 3-second thinking pause in the middle must not end the turn
    expect(LISTEN_TIMING.PAUSE_SHORT_OF_MS).toBeGreaterThan(3000);
  });
  it("reading (text on screen): quicker — 6 s to start, 2.5 s pause while words are missing, 1.2 s after the last word", () => {
    expect(waitMs({ started: false, heardWords: 0, expected: 4 }, "reading")).toBe(6000);
    expect(waitMs({ started: true, heardWords: 3, expected: 4 }, "reading")).toBe(2500);
    expect(waitMs({ started: true, heardWords: 4, expected: 4 }, "reading")).toBe(1200);
  });
  it("hard max grows with the sentence: recall 9 s + 1.5 s/word (≤ 30 s), reading 7 s + 0.9 s/word (≤ 20 s)", () => {
    expect(maxListenMs(2, "recall")).toBe(12000);
    expect(maxListenMs(100, "recall")).toBe(30000);
    expect(maxListenMs(4, "reading")).toBe(10600);
    expect(maxListenMs(100, "reading")).toBe(20000);
    expect(maxListenMs(2, "reading")).toBeLessThan(maxListenMs(8, "reading"));
    expect(LISTEN_PROFILES.reading.START_MS).toBeLessThan(LISTEN_PROFILES.recall.START_MS);
  });
});

describe("shouldRestart", () => {
  const base = { ending: null, lastError: null, restarts: 0, elapsedMs: 2000, maxMs: 15000 } as const;
  it("restarts when the browser ended on its own (none or no-speech)", () => {
    expect(shouldRestart(base)).toBe(true);
    expect(shouldRestart({ ...base, lastError: "no-speech" })).toBe(true);
  });
  it("never restarts after we stopped/aborted, on real errors, too often, or out of time", () => {
    expect(shouldRestart({ ...base, ending: "stop" })).toBe(false);
    expect(shouldRestart({ ...base, ending: "abort" })).toBe(false);
    expect(shouldRestart({ ...base, lastError: "not-allowed" })).toBe(false);
    expect(shouldRestart({ ...base, restarts: MAX_RESTARTS })).toBe(false);
    expect(shouldRestart({ ...base, elapsedMs: 14800 })).toBe(false);
  });
});

it("maps browser errors to learner messages", () => {
  expect(mapListenError("not-allowed")).toBe("no-mic");
  expect(mapListenError("audio-capture")).toBe("no-mic");
  expect(mapListenError("network")).toBe("network");
  expect(mapListenError("aborted")).toBe("aborted");
  expect(mapListenError("no-speech")).toBe("no-speech");
  expect(mapListenError(undefined)).toBe("no-speech");
});
