/**
 * Listening polish: one replay after a miss, sound tips, "Listen → repeat" shadowing.
 */
import type { Page } from "@playwright/test";
import { audioLog, expect, test } from "./fixtures";

type Step = { at: number; type: "interim" | "final" | "error" | "end"; text?: string };
const script = (page: Page, sessions: Step[][]) =>
  page.evaluate((s) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: s }; }, sessions);
const card = (page: Page, text: string) => page.locator(".phrase", { has: page.locator(".ptext b", { hasText: text }) }).first();
const shot = (page: Page, name: string, project: string) => page.screenshot({ path: `test-results/shots/${project}-${name}.png` });

test("a wrong attempt replays the sentence once, and explains the sound", async ({ app: page }, info) => {
  await page.goto("/#/lesson/a11-01/phrases?all");
  const target = "Wir wohnen in Wien.";
  await script(page, [[{ at: 300, type: "final", text: "wir wohnen in Wein" }]]);
  const c = card(page, target);
  await c.locator(".micbig").click();
  await page.waitForTimeout(600);
  await c.locator(".micbig").click();
  await expect(c.locator(".pron")).toBeVisible({ timeout: 10_000 });
  await expect(c.locator(".sw.missed, .sw.close")).toHaveCount(1);
  await expect(c.locator(".tips li")).toHaveCount(1);
  await expect(c.locator(".tips li")).toContainText(/ie|ei/);
  await expect.poll(async () => (await audioLog(page)).filter((a) => a.text === target && !a.slow).length, { timeout: 3000 }).toBe(1);
  await c.scrollIntoViewIfNeeded();
  await shot(page, "tip", info.project.name);
  // second miss: no second automatic replay
  await script(page, [[{ at: 300, type: "final", text: "wir wohnen in Wein" }]]);
  await c.locator(".micbig").click();
  await expect(c.locator(".micbig.on")).toBeVisible();
  await page.waitForTimeout(600);
  await c.locator(".micbig").click();
  await expect(c.locator(".pron")).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(900);
  expect((await audioLog(page)).filter((a) => a.text === target && !a.slow).length).toBe(1);
});

test("Listen → repeat plays each phrase, waits for the learner, and can be stopped", async ({ app: page }, info) => {
  await page.goto("/#/lesson/a11-02/phrases?all");
  await expect(page.locator(".phrase").first()).toBeVisible();
  const phrases = await page.locator(".phrase .ptext b").allTextContents();
  const btn = page.locator(".shadowbtn");
  await btn.click();
  await expect(page.locator(".phrase.on")).toHaveCount(1);
  await expect(page.locator(".phrase").nth(0)).toHaveClass(/\bon\b/);
  await expect(page.locator(".phrase.on .shadowtag.gap")).toBeVisible(); // "Your turn" after the phrase played
  await shot(page, "shadow", info.project.name);
  await expect(page.locator(".phrase").nth(1)).toHaveClass(/\bon\b/, { timeout: 10_000 });
  expect((await audioLog(page)).map((a) => a.text).slice(0, 2)).toEqual(phrases.slice(0, 2));
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  await btn.click(); // Stop
  await expect(page.locator(".phrase.on")).toHaveCount(0);
  await expect(btn).toHaveAttribute("aria-pressed", "false");
  // the Next button is in the same bottom bar
  await expect(page.locator(".actionbar a.btn")).toBeVisible();
});

test("tapping the mic during Listen → repeat stops the playlist cleanly", async ({ app: page }) => {
  await page.goto("/#/lesson/a11-02/phrases?all");
  await script(page, [[{ at: 300, type: "final", text: "Hallo ich heiße Karim" }]]);
  await page.locator(".shadowbtn").click();
  await expect(page.locator(".phrase.on")).toHaveCount(1);
  await card(page, "Hallo! Ich heiße Karim.").locator(".micbig").click();
  await expect(page.locator(".phrase.on")).toHaveCount(0);
  await expect(page.locator(".shadowbtn")).toHaveAttribute("aria-pressed", "false");
});
