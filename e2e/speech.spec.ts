/**
 * Speaking practice with a scripted fake recogniser (see fakeSpeech.ts).
 * Proves: outside Speak German the learner starts AND stops the mic (pauses, the browser ending
 * recognition or a complete sentence never stop it; owner 2027-01-02), nothing heard is lost or duplicated,
 * letters/syllables are never mic-checked, and result words play slowly.
 */
import type { Locator, Page } from "@playwright/test";
import { audioLog, expect, test } from "./fixtures";

type Step = { at: number; type: "interim" | "final" | "error" | "end"; text?: string; code?: string };
const script = (page: Page, sessions: Step[][], cumulative = false) =>
  page.evaluate(([s, c]) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: s, cumulative: c }; }, [sessions, cumulative] as const);
const sr = (page: Page) => page.evaluate(() => (window as unknown as { __sr: { starts: number[]; stops: number[]; aborts: number[]; finals: number[] } }).__sr);

/** Let the scripted words arrive, check the mic is still open, then stop it as the learner would. */
async function stopAfter(page: Page, mic: Locator, ms: number) {
  await page.waitForTimeout(ms);
  await expect(mic).toHaveAttribute("aria-pressed", "true");
  await mic.click();
}

const TARGET = "Hallo! Ich heiße Karim.";
const card = (page: Page, text: string) => page.locator(".phrase", { has: page.locator(".ptext b", { hasText: text }) }).first();

async function openPhrases(page: Page, lessonId: string) {
  await page.goto(`/#/lesson/${lessonId}/phrases?all`);
  await expect(page.locator(".phrase").first()).toBeVisible();
}

test("a 2-second pause, a browser self-end and the last word never stop the mic; the learner does", async ({ app: page }) => {
  await openPhrases(page, "a11-02");
  await script(page, [
    // session 1: "Hallo ich heiße", then Chrome gives up (no-speech) and ends by itself
    [{ at: 400, type: "interim", text: "Hallo" }, { at: 900, type: "final", text: "Hallo ich heiße" }, { at: 1800, type: "error", code: "no-speech" }, { at: 1800, type: "end" }],
    // session 2 (our restart): "Karim" ~2 s after "heiße"
    [{ at: 850, type: "final", text: "Karim" }],
  ]);
  const c = card(page, TARGET);
  await c.locator(".micbig").click();
  await stopAfter(page, c.locator(".micbig"), 5000);
  await expect(c.locator(".pron")).toBeVisible({ timeout: 15_000 });
  await expect(c.locator(".sw.ok")).toHaveText(["Hallo", "Ich", "heiße", "Karim"]);
  const log = await sr(page);
  expect(log.starts.length).toBe(2); // restarted after the browser ended
  // tap a word in the result → it plays slowly
  await c.locator(".sw", { hasText: "Karim" }).click();
  expect(await audioLog(page)).toContainEqual({ text: "Karim", slow: true });
});

test("a long pause with words still missing: the mic waits for the learner", async ({ app: page }) => {
  await openPhrases(page, "a11-02");
  await script(page, [[{ at: 500, type: "final", text: "Hallo ich" }, { at: 4500, type: "final", text: "heiße Karim" }]]);
  const c = card(page, TARGET);
  await c.locator(".micbig").click();
  await stopAfter(page, c.locator(".micbig"), 5200);
  await expect(c.locator(".sw.ok")).toHaveText(["Hallo", "Ich", "heiße", "Karim"], { timeout: 10_000 });
});

test("RECALL (from memory): a 3-second pause doesn't cut the learner off", async ({ app: page, lang }) => {
  // a phrase at ladder stage 5, met on an earlier day → the recall card (meaning shown, German hidden)
  const now = Date.now(), day = 864e5;
  const card5 = { stability: 6, stabilityFast: 6, difficulty: 5, state: 2, scheduleStatus: "review", due: now - day, lastReview: now - 7 * day, reps: 4, lapses: 0, scheduledDays: 6, learningStep: 0, stage: 5, metOn: "2026-12-01" };
  await page.addInitScript(([l, c]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: l, welcomed: true, newPerDayChosen: true, sfx: false, newPerDay: 0 }, cards: { "p:Hallo! Ich heiße Karim.": c } }, version: 3 }));
  }, [lang, card5] as const);
  await page.goto("/#/practice/review");
  await expect(page.locator(".flashcard .fc-m.big")).toBeVisible();
  await expect(page.locator(".flashcard .fc-de")).toHaveCount(0); // recall: the German is not shown
  await script(page, [
    [{ at: 400, type: "interim", text: "Hallo" }, { at: 900, type: "final", text: "Hallo ich heiße" }, { at: 2400, type: "error", code: "no-speech" }, { at: 2400, type: "end" }],
    [{ at: 1300, type: "final", text: "Karim" }], // ~3 s after "heiße"
  ]);
  await page.locator(".actionbar .micbtn2").click();
  await stopAfter(page, page.locator(".actionbar .micbtn2"), 5000);
  await expect(page.locator(".flashcard .sw.ok")).toHaveText(["Hallo", "Ich", "heiße", "Karim"], { timeout: 15_000 });
  const log = await sr(page);
  expect(log.starts.length).toBe(2);
});

test("Android-style repeated results don't duplicate words", async ({ app: page }) => {
  await openPhrases(page, "a11-02");
  await script(page, [[
    { at: 300, type: "final", text: "Hallo" },
    { at: 800, type: "final", text: "ich heiße" },
    { at: 1300, type: "final", text: "Karim" },
  ]], true);
  const c = card(page, TARGET);
  await c.locator(".micbig").click();
  await stopAfter(page, c.locator(".micbig"), 1900);
  await expect(c.locator(".pron")).toBeVisible({ timeout: 15_000 });
  await expect(c.locator(".pron i")).toHaveText("Hallo ich heiße Karim");
  await expect(c.locator(".sw")).toHaveCount(4);
  await expect(c.locator(".sw.ok")).toHaveCount(4);
});

test("silence before speaking → the browser's no-speech doesn't end the turn", async ({ app: page }) => {
  await openPhrases(page, "a11-02");
  await script(page, [
    [{ at: 5000, type: "error", code: "no-speech" }, { at: 5000, type: "end" }],
    [{ at: 800, type: "final", text: "Hallo ich heiße Karim" }],
  ]);
  const c = card(page, TARGET);
  await c.locator(".micbig").click();
  await stopAfter(page, c.locator(".micbig"), 6800);
  await expect(c.locator(".pron.ok")).toBeVisible({ timeout: 20_000 });
  expect((await sr(page)).starts.length).toBe(2);
});

test("leaving the page while listening aborts the recogniser", async ({ app: page }) => {
  await openPhrases(page, "a11-02");
  await script(page, [[{ at: 9000, type: "final", text: "zu spät" }]]);
  await card(page, TARGET).locator(".micbig").click();
  await expect(card(page, TARGET).locator(".micbig.on")).toBeVisible();
  await page.goto("/#/course");
  await expect.poll(async () => (await sr(page)).aborts.length).toBe(1);
});

test("letters, spelled names and syllable rows get listen + record (no mic); sentences keep the mic", async ({ app: page }) => {
  const noMic = { "a11-00": ["A, B, C, D, E, F, G", "Karim: K – A – R – I – M."], "a11-01": ["ma – me – mi – mo – mu", "wa – we – wi – wo – wu", "ei – ie – eu"] };
  const mic = { "a11-00": ["Wie bitte?"], "a11-01": ["Ich heiße Karim."] };
  for (const id of ["a11-00", "a11-01"] as const) {
    await openPhrases(page, id);
    for (const text of noMic[id]) {
      const c = card(page, text);
      await expect(c.locator(".micbig"), text).toHaveCount(0);
      await expect(c.locator(".pbtn.rec"), text).toBeVisible();
      await expect(c.locator(".repeat-hint"), text).toBeVisible();
    }
    for (const text of mic[id]) await expect(card(page, text).locator(".micbig"), text).toBeVisible();
  }
});

test("a dialogue with a dash keeps its mic", async ({ app: page }) => {
  await openPhrases(page, "a11-02");
  await expect(card(page, "Wer ist das? – Das ist Frau Weber.").locator(".micbig")).toBeVisible();
});

test("only one mic turn at a time: starting a second card stops the first", async ({ app: page }) => {
  await openPhrases(page, "a11-02");
  await script(page, [[{ at: 9000, type: "final", text: "zu spät" }], [{ at: 400, type: "final", text: "Wie heißt du" }]]);
  const first = card(page, TARGET), second = card(page, "Wie heißt du?");
  await first.locator(".micbig").click();
  await expect(first.locator(".micbig.on")).toBeVisible();
  await second.locator(".micbig").click();
  await expect(first.locator(".micbig.on")).toHaveCount(0);
  await stopAfter(page, second.locator(".micbig"), 900);
  await expect(second.locator(".pron.ok")).toBeVisible({ timeout: 10_000 });
  expect((await sr(page)).aborts.length).toBe(1);
});
