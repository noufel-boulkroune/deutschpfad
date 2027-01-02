/**
 * Shared test setup:
 * - seeds saved progress so the app opens in the chosen language with onboarding done
 * - makes audio deterministic (media/speech playback "ends" after 150 ms) and logs what was played
 * - installs the fake speech recogniser (e2e/fakeSpeech.ts)
 * - fails the test on any console error or page error
 */
import { test as base, expect, type Page } from "@playwright/test";
import { fakeSpeechInit } from "./fakeSpeech";

export type Lang = "en" | "ar";

/** Fake TTS Worker: by default it answers with a short WAV; tests can make it fail (ttsWorker(page, "down")). */
export const TTS_HOST = "http://tts.test";
const WAV = Buffer.from("UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=", "base64");
export async function ttsWorker(page: Page, mode: "up" | "down") {
  await page.unroute(`${TTS_HOST}/**`);
  await page.route(`${TTS_HOST}/**`, (r) => (mode === "up"
    ? r.fulfill({ status: 200, contentType: "audio/wav", body: WAV, headers: { "Access-Control-Allow-Origin": "*" } })
    : r.fulfill({ status: 503, body: "down", headers: { "Access-Control-Allow-Origin": "*" } })));
}

export const test = base.extend<{ lang: Lang; app: Page }>({
  lang: ["en", { option: true }],
  app: async ({ page, lang }, use) => {
    const errors: string[] = [];
    // Network failures of the fake TTS host are expected in "down" tests; anything else fails the test.
    page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript((l) => {
      const state = { settings: { lang: l, welcomed: true, sfx: false } };
      // Seed only once per test (each test has a fresh browser context), so reloads keep real progress.
      if (!localStorage.getItem("deutschpfad.store")) localStorage.setItem("deutschpfad.store", JSON.stringify({ state, version: 4 }));
      // Tests tap the microphone themselves; e2e/handsfree.spec.ts turns hands-free back on.
      if (!localStorage.getItem("deutschpfad.device")) localStorage.setItem("deutschpfad.device", JSON.stringify({ state: { handsFree: false }, version: 1 }));
      // The start screen (sign in / continue without) is tested in e2e/authGate.spec.ts; other tests start past it.
      if (!sessionStorage.getItem("dp.e2e.gate")) { localStorage.setItem("dp.authGate", "skipped"); sessionStorage.setItem("dp.e2e.gate", "1"); }
      (window as unknown as { __dpAudioLog: unknown[] }).__dpAudioLog = [];
      (window as unknown as { __dpAudioUsed: unknown[] }).__dpAudioUsed = [];
      // Deterministic audio: playback "ends" quickly. http(s) sources must really load (like a real
      // <audio> element), so an unreachable TTS Worker makes play() fail and the next provider is tried.
      // Spy: what is "sounding" now (src), and how long a clip lasts (__mediaMs, default 150 ms).
      const w = window as unknown as { __sounding: string | null; __mediaMs?: number };
      w.__sounding = null;
      HTMLMediaElement.prototype.play = function () {
        const el = this as HTMLMediaElement;
        const src = el.src;
        const ok = /^https?:/.test(src) ? fetch(src).then((r) => r.ok) .catch(() => false) : Promise.resolve(true);
        return ok.then((good) => {
          if (el.src !== src) return; // replaced meanwhile
          if (!good) { el.dispatchEvent(new Event("error")); throw new DOMException("load failed", "NotSupportedError"); }
          w.__sounding = src;
          setTimeout(() => { if (el.src === src && w.__sounding === src) { w.__sounding = null; el.dispatchEvent(new Event("ended")); } }, w.__mediaMs ?? 150);
        });
      };
      HTMLMediaElement.prototype.pause = function () { w.__sounding = null; };
      if ("speechSynthesis" in window) {
        window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => { setTimeout(() => u.onend?.(new Event("end") as SpeechSynthesisEvent), 150); };
        window.speechSynthesis.cancel = () => {};
      }
    }, lang);
    await page.addInitScript(fakeSpeechInit);
    await ttsWorker(page, "up");
    await use(page);
    expect(errors, "console errors").toEqual([]);
  },
});

export { expect };

/** What audio.play() was asked to play (dev hook). */
export const audioLog = (page: Page) => page.evaluate(() => (window as unknown as { __dpAudioLog: { text: string; slow: boolean }[] }).__dpAudioLog);

/** Which provider played each text (dev hook). */
/** The fake <audio> spy: the src that is sounding now, or null. */
export const sounding = (page: Page) => page.evaluate(() => (window as unknown as { __sounding: string | null }).__sounding);
/** The audio service's own state (dev hook). */
export const audioState = (page: Page) => page.evaluate(() => (window as unknown as { __dpAudio: { state(): { playing: string | null; sequence: boolean; pendingTimers: number } } }).__dpAudio.state());

export const audioUsed = (page: Page) => page.evaluate(() => (window as unknown as { __dpAudioUsed: { text: string; provider: string | null }[] }).__dpAudioUsed);

/** Mark a lesson's teaching pages as opened: practice is only offered after teaching. Call after the first goto. */
export const taught = (page: Page, id: string, extra: { done?: boolean } = {}) => page.evaluate(([lesson, more]) => {
  const s = JSON.parse(localStorage.getItem("deutschpfad.store")!);
  s.state.lessons = { ...s.state.lessons, [lesson as string]: { step: 0, blocks: ["seen:words", "seen:phrases"], updatedAt: 1, ...(more as object) } };
  localStorage.setItem("deutschpfad.store", JSON.stringify(s));
}, [id, extra] as const);
