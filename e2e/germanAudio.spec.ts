/**
 * Goal 1: German text is never spoken by a non-German voice.
 * Text without a recording (and no TTS Worker configured) may only use a German
 * browser voice; with none, the learner is told German audio is unavailable.
 */
import type { Page } from "@playwright/test";
import { audioUsed, expect, test, TTS_HOST, ttsWorker } from "./fixtures";

/** Replace the browser's voices + utterance with fakes that record what would be spoken. */
async function fakeVoices(page: Page, voices: { lang: string; name: string }[]) {
  await page.addInitScript((vs) => {
    const w = window as unknown as { __spoken: { text: string; voice: string | null; lang: string }[] };
    w.__spoken = [];
    class FakeUtterance { text: string; voice: { name: string; lang: string } | null = null; lang = ""; rate = 1; onend: (() => void) | null = null; onerror: (() => void) | null = null; constructor(t: string) { this.text = t; } }
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = FakeUtterance;
    const synth = window.speechSynthesis;
    synth.getVoices = () => vs as unknown as SpeechSynthesisVoice[];
    synth.speak = (u: SpeechSynthesisUtterance) => {
      const f = u as unknown as FakeUtterance;
      w.__spoken.push({ text: f.text, voice: f.voice?.name ?? null, lang: f.lang });
      setTimeout(() => f.onend?.(), 100);
    };
  }, voices);
}
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: { text: string; voice: string | null; lang: string }[] }).__spoken);
const playUnrecorded = (page: Page) => page.evaluate(() => (window as unknown as { __dpAudio: { play: (t: string) => Promise<void> } }).__dpAudio.play("Das ist ein Satz ohne Aufnahme."));

test("no Worker + only an English voice → nothing is spoken and the learner is told why", async ({ app: page }) => {
  await ttsWorker(page, "down");
  await fakeVoices(page, [{ lang: "en-US", name: "Samantha" }, { lang: "en-GB", name: "Daniel" }]);
  await page.goto("/#/");
  await expect(page.locator(".hero-card")).toBeVisible();
  await playUnrecorded(page);
  expect(await spoken(page)).toEqual([]);
  await expect(page.locator("#toast.show")).toBeVisible();
});

test("Worker down → a German browser voice is used (with its German language)", async ({ app: page }) => {
  await ttsWorker(page, "down");
  await fakeVoices(page, [{ lang: "en-US", name: "Samantha" }, { lang: "de-DE", name: "Anna" }]);
  await page.goto("/#/");
  await expect(page.locator(".hero-card")).toBeVisible();
  await playUnrecorded(page);
  expect(await spoken(page)).toEqual([{ text: "Das ist ein Satz ohne Aufnahme.", voice: "Anna", lang: "de-DE" }]);
  await expect(page.locator("#toast.show")).toHaveCount(0);
});

test("recorded text still plays from the pack, never through the browser voice", async ({ app: page }) => {
  await fakeVoices(page, [{ lang: "en-US", name: "Samantha" }]);
  await page.goto("/#/");
  await expect(page.locator(".hero-card")).toBeVisible();
  await page.evaluate(() => (window as unknown as { __dpAudio: { play: (t: string) => Promise<void> } }).__dpAudio.play("Hallo!"));
  expect(await spoken(page)).toEqual([]);
  await expect(page.locator("#toast.show")).toHaveCount(0);
});

test("text without a recording plays through the TTS Worker (German), not the browser voice", async ({ app: page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().startsWith(TTS_HOST)) asked.push(r.url()); });
  await fakeVoices(page, [{ lang: "de-DE", name: "Anna" }]);
  await page.goto("/#/");
  await expect(page.locator(".hero-card")).toBeVisible();
  await playUnrecorded(page);
  expect(await spoken(page)).toEqual([]);
  expect((await audioUsed(page)).at(-1)).toEqual({ text: "Das ist ein Satz ohne Aufnahme.", provider: "worker" });
  expect(asked.some((u) => u.includes("/tts?text=Das%20ist%20ein%20Satz%20ohne%20Aufnahme.&rate=normal"))).toBe(true);
});

test("preloading asks the Worker only for texts that have no recording", async ({ app: page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().startsWith(`${TTS_HOST}/tts?`)) asked.push(new URL(r.url()).searchParams.get("text") ?? ""); }); // not /health
  await page.goto("/#/");
  await expect(page.locator(".hero-card")).toBeVisible();
  await page.evaluate(() => (window as unknown as { __dpAudio: { preloadTexts: (t: string[]) => void } }).__dpAudio.preloadTexts(["Hallo!", "Ein neuer Satz.", "مرحبا", "Ein neuer Satz."]));
  await expect.poll(() => asked.length).toBe(1);
  expect(asked).toEqual(["Ein neuer Satz."]);
});
