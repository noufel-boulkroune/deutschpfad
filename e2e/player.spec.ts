/**
 * Fix round 2026-12-27, Phase A: one player bar for multi-line audio, and audio that stops when it
 * should — Stop, other audio, answering, leaving the screen, hiding the tab. Never two sounds at once.
 */
import type { Page } from "@playwright/test";
import { audioState, expect, sounding, test, taught } from "./fixtures";

test.beforeEach(async ({ app: page }) => {
  await page.addInitScript(() => { (window as unknown as { __mediaMs: number }).__mediaMs = 4000; }); // long lines: still playing when we act
});

const quiet = async (page: Page) => {
  await expect.poll(() => sounding(page), { timeout: 800 }).toBeNull();
  expect(await audioState(page)).toMatchObject({ playing: null, sequence: false });
};

test("dialogue: Play → Stop stops the sound at once, nothing starts later", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  await page.locator("[data-listen=listen]").click();
  await expect.poll(() => sounding(page)).not.toBeNull();
  await expect(page.locator(".playerbar .pb-line")).toContainText(/1/);
  await page.locator("[data-player=stop]").click();
  await quiet(page);
  await page.waitForTimeout(1500);
  expect(await sounding(page)).toBeNull();
  // back to the two start buttons
  await expect(page.locator("[data-listen=read]")).toBeVisible();
});

test("pause keeps the line; next / previous move between lines", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  await page.locator("[data-listen=read]").click();
  await expect(page.locator(".dialogue .dl.on")).toHaveCount(1);
  await page.locator(".pb-ctrls button[aria-label]").nth(3).click(); // ⏭
  await expect(page.locator(".dialogue .dl").nth(1)).toHaveClass(/\bon\b/);
  await page.locator("[data-player=toggle]").click(); // pause
  await quiet(page);
  await expect(page.locator(".playerbar .pb-line")).toContainText(/2/);
  await page.locator("[data-player=toggle]").click(); // play again from line 2
  await expect.poll(() => sounding(page)).not.toBeNull();
  await expect(page.locator(".dialogue .dl").nth(1)).toHaveClass(/\bon\b/);
});

test("leaving the screen stops the dialogue", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  await page.locator("[data-listen=listen]").click();
  await expect.poll(() => sounding(page)).not.toBeNull();
  await page.goto("/#/");
  await quiet(page);
});

test("hiding the tab stops the dialogue", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  await page.locator("[data-listen=listen]").click();
  await expect.poll(() => sounding(page)).not.toBeNull();
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await quiet(page);
});

test("Listen hides the text, Listen + read shows it with the line highlighted; the choice is remembered", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  await page.locator("[data-listen=listen]").click();
  await expect(page.locator(".dialogue .dl b[lang=de]")).toHaveCount(0);
  await expect(page.locator(".dialogue .dl .hidden-line").first()).toBeVisible();
  await page.locator("[data-listen=text]").click(); // Text on while playing
  await expect(page.locator(".dialogue .dl b[lang=de]").first()).toBeVisible();
  await expect(page.locator(".dialogue .dl.on")).toHaveCount(1);
  await page.locator("[data-player=stop]").click();
  await page.reload();
  await expect(page.locator(".dialogue .dl b[lang=de]").first()).toBeVisible(); // "read" kept on this device
  await expect(page.locator("[data-listen=read]")).toHaveClass(/grow/);
});

test("one sound at a time: a word clip ends the story playback", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  await page.locator('[role=tab]').nth(1).click(); // Story
  await page.locator("[data-player=toggle]").click();
  await expect.poll(() => sounding(page)).not.toBeNull();
  const before = await sounding(page);
  await page.locator(".storytext .sw").nth(3).click();
  await expect.poll(async () => (await audioState(page)).sequence).toBe(false); // the story was cancelled
  await expect.poll(() => sounding(page)).not.toBe(before);
  await expect(page.locator("[data-player=toggle]")).toHaveAttribute("aria-label", /Play|تشغيل/); // shows paused, not playing
});

const DIALOGUE = [{ key: "t#dlg", ex: { type: "dialogue", lines: [{ speaker: "A", de: "Wie heißt du?", en: "What's your name?", ar: "ما اسمك؟" }, { speaker: "B", de: "Ich heiße Tom.", en: "My name is Tom.", ar: "اسمي توم." }, { speaker: "A", de: "Woher kommst du?", en: "Where are you from?", ar: "من أين أنت؟" }], questions: [{ prompt: { en: "Name?", ar: "الاسم؟" }, options: [{ en: "Tom", ar: "توم" }, { en: "Anna", ar: "آنا" }], answer: 0 }], explain: { en: "x", ar: "x" } } }];

test("dialogue exercise: Stop ends it as soon as I know the answer; Check stops it too", async ({ app: page }) => {
  await page.goto("/#/");
  await taught(page, "a11-25");
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as { __dpPractice?: unknown }).__dpPractice);
  await page.evaluate((queue) => {
    (window as unknown as { __dpPractice: { setState(s: unknown): void } }).__dpPractice.setState({ sessions: { "a11-25": { queue, pos: 0, first: {}, retried: {}, retry: true } } });
    location.hash = "#/lesson/a11-25/practice";
  }, DIALOGUE);
  await expect(page.locator(".exercise")).toHaveAttribute("data-type", "dialogue");
  await expect.poll(() => sounding(page)).not.toBeNull(); // auto-plays
  await page.locator("[data-player=stop]").click();
  await quiet(page);
  await page.locator("[data-player=toggle]").click(); // play again…
  await expect.poll(() => sounding(page)).not.toBeNull();
  await page.locator(".dq .opt").first().click();
  await page.locator(".actionbar .btn.grow").click(); // …Check: stops at once
  await quiet(page);
});
