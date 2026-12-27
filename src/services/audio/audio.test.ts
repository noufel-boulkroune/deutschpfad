/**
 * One central stop (bug 2026-12-19: audio kept playing after Next): audio.stop() must end the
 * clip, queued plays, delayed plays, and in-flight loading — and never let an old job start late
 * or fall back to another provider.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const played: string[] = [];
const started: { text: string; signal?: AbortSignal; isCurrent: () => boolean }[] = [];
/** A fake provider: "loads" for LOAD ms (abortable), then "plays" for PLAY ms. */
const LOAD = 200, PLAY = 3000;
vi.mock("./providers", () => {
  const provider = {
    id: "pack",
    canPlay: () => true,
    play: (job: { text: string; signal?: AbortSignal; isCurrent: () => boolean }) =>
      new Promise<void>((resolve, reject) => {
        started.push(job);
        const abort = () => reject(new DOMException("stopped", "AbortError"));
        job.signal?.addEventListener("abort", abort, { once: true });
        setTimeout(() => {
          if (!job.isCurrent()) return;
          played.push(job.text);
          setTimeout(() => { job.signal?.removeEventListener("abort", abort); resolve(); }, PLAY);
        }, LOAD);
      }),
  };
  const fallback = { id: "browser", canPlay: () => true, play: (job: { text: string }) => { played.push("FALLBACK:" + job.text); return Promise.resolve(); } };
  return { PROVIDERS: [provider, fallback], providerById: () => provider, loadPack: () => Promise.resolve(), stopClaudeTts: () => {}, TTS_URL: "", ttsUrl: () => "", CLAUDE_TTS_APPROVED: false };
});
vi.mock("./player", () => ({ player: { stop: () => {}, isSounding: () => false, available: true }, PlaybackCancelled: class extends Error {} }));
vi.mock("./tts", () => ({ tts: { stop: () => {}, speaking: () => false } }));

// A minimal page, so the service registers its "tab hidden → stop" listeners.
const fakeDoc = Object.assign(new EventTarget(), { visibilityState: "visible" as DocumentVisibilityState });
const fakeWin = new EventTarget();
vi.stubGlobal("document", fakeDoc);
vi.stubGlobal("window", fakeWin);
const { audio, onAudioFailure } = await import("./index");
const failures: string[] = [];
onAudioFailure((r) => failures.push(r));

beforeEach(() => { vi.useFakeTimers(); played.length = 0; started.length = 0; failures.length = 0; });
afterEach(() => { audio.stop(); vi.useRealTimers(); });

describe("audio.stop() is the one central stop", () => {
  it("stops a playing clip; it is not 'playing' anymore", async () => {
    void audio.play("Hallo");
    await vi.advanceTimersByTimeAsync(LOAD + 100);
    expect(audio.state().playing).toBe("Hallo");
    audio.stop();
    expect(audio.state()).toMatchObject({ playing: null, sequence: false, pendingTimers: 0 });
    expect(started[0].signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(failures).toEqual([]); // a stop is not a failure, and no fallback voice starts
    expect(played).toEqual(["Hallo"]);
  });

  it("a clip still loading never starts late after stop", async () => {
    void audio.play("Guten Morgen");
    await vi.advanceTimersByTimeAsync(50); // still loading
    audio.stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(played).toEqual([]);
    expect(played.some((p) => p.startsWith("FALLBACK"))).toBe(false);
  });

  it("cancels an auto-play sequence (normal, then slow) part-way", async () => {
    const onCancel = vi.fn();
    audio.playSequence([{ text: "rot", gapAfterMs: 600 }, { text: "rot", slow: true, gapAfterMs: 0 }], { onCancel });
    await vi.advanceTimersByTimeAsync(LOAD + 100);
    expect(audio.state().sequence).toBe(true);
    audio.stop();
    expect(onCancel).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(played).toEqual(["rot"]); // the slow repeat never plays
  });

  it("cancels Play all between items", async () => {
    const onDone = vi.fn();
    audio.playAll(["eins", "zwei", "drei"], onDone);
    await vi.advanceTimersByTimeAsync(LOAD + PLAY + 100); // in the gap after "eins"
    audio.stop();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(played).toEqual(["eins"]);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("cancels delayed auto-plays scheduled with audio.later()", async () => {
    audio.later(250, () => void audio.play("blau"));
    audio.later(600, () => void audio.play("grün"));
    expect(audio.state().pendingTimers).toBe(2);
    audio.stop();
    expect(audio.state().pendingTimers).toBe(0);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(played).toEqual([]);
  });

  it("a new play replaces the old one (the old one is aborted, never resumes)", async () => {
    void audio.play("eins");
    await vi.advanceTimersByTimeAsync(LOAD + 100);
    void audio.play("zwei");
    expect(started[0].signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(LOAD + 100);
    expect(audio.state().playing).toBe("zwei");
    expect(played).toEqual(["eins", "zwei"]);
  });

  it("later() still runs when nothing stops it, and can be cancelled on its own", async () => {
    const cancel = audio.later(100, () => void audio.play("A"));
    audio.later(100, () => void audio.play("B"));
    cancel();
    await vi.advanceTimersByTimeAsync(LOAD + 200);
    expect(played).toEqual(["B"]);
  });

  it("a finished sequence's stop function never stops later audio", async () => {
    const stopSeq = audio.playSequence([{ text: "eins", gapAfterMs: 0 }]);
    await vi.advanceTimersByTimeAsync(LOAD + PLAY + 100); // finished
    void audio.play("zwei");
    await vi.advanceTimersByTimeAsync(LOAD + 100);
    stopSeq(); // e.g. the old card's cleanup
    expect(audio.state().playing).toBe("zwei");
  });

  it("an interrupted QA play reports 'cancelled', not 'unavailable'", async () => {
    const first = audio.playWith("pack", "eins");
    await vi.advanceTimersByTimeAsync(50);
    void audio.playWith("pack", "zwei");
    expect(await first).toBe("cancelled");
  });
});

describe("hidden tab / leaving the page", () => {
  it("hiding the tab stops a playing sequence", async () => {
    audio.playSequence([{ text: "eins", gapAfterMs: 0 }, { text: "zwei", gapAfterMs: 0 }]);
    await vi.advanceTimersByTimeAsync(LOAD + 100);
    expect(audio.state().playing).toBe("eins");
    fakeDoc.visibilityState = "hidden";
    fakeDoc.dispatchEvent(new Event("visibilitychange"));
    fakeDoc.visibilityState = "visible";
    expect(audio.state()).toMatchObject({ playing: null, sequence: false });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(played).toEqual(["eins"]);
  });

  it("pagehide stops audio too", async () => {
    void audio.play("Hallo");
    await vi.advanceTimersByTimeAsync(LOAD + 100);
    fakeWin.dispatchEvent(new Event("pagehide"));
    expect(audio.state().playing).toBeNull();
  });

  it("a rate factor is passed to the provider (player bar 0.75×)", async () => {
    void audio.play("Hallo", { rate: 0.75 });
    await vi.advanceTimersByTimeAsync(10);
    expect((started[0] as unknown as { rate: number }).rate).toBeCloseTo(0.9 * 0.75);
  });
});
