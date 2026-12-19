/**
 * End-to-end: a brand-new learner (no saved data) goes from onboarding through a whole
 * lesson — listening, speaking, grammar, practice — to the Done step and "Practise with your AI".
 */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function freshLearner(page: Page) {
  // The fixture seeds saved settings; a new learner starts with nothing (only on the first load).
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("journey-started")) { sessionStorage.setItem("journey-started", "1"); localStorage.removeItem("deutschpfad.store"); }
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = ((url: string) => { (window as unknown as { __opened: string[] }).__opened.push(url); return null; }) as typeof window.open;
  });
}

/** Answer whatever exercise is on screen (right or wrong doesn't matter), then continue. */
async function playPractice(page: Page) {
  for (let i = 0; i < 80; i++) {
    if (/#\/lesson\/[^/]+\/done/.test(page.url())) return;
    const sheet = page.locator(".actionbar.sheet .btn.big");
    if (await sheet.isVisible().catch(() => false)) { await sheet.click(); continue; }
    const ex = page.locator(".exercise");
    if (!(await ex.isVisible().catch(() => false))) { await page.waitForTimeout(150); continue; }
    const type = await ex.getAttribute("data-type");
    if (type === "choice" || type === "listen") await ex.locator(".opt").first().click();
    else if (type === "fill") { await ex.locator("input.fill").fill("x"); await page.locator(".actionbar .btn.big").click(); }
    else if (type === "order") {
      const free = ex.locator(".chips .wchip:not(.used)");
      while (await free.count()) await free.first().click(); // each tap marks a tile used
      await page.locator(".actionbar .btn.grow").click();
    }
    else if (type === "match") {
      const left = ex.locator(".mcol").first().locator(".mitem");
      for (let k = 0; k < (await left.count()); k++) {
        if (await left.nth(k).isDisabled()) continue;
        await left.nth(k).click();
        for (const r of await ex.locator(".mcol").last().locator(".mitem:not(:disabled)").all()) { await r.click(); if (await left.nth(k).isDisabled()) break; await left.nth(k).click(); }
      }
    } else if (type === "speak") await page.locator(".barlink").click();
    await page.waitForTimeout(60);
  }
  throw new Error("practice did not finish");
}

test("new learner: onboarding → lesson (listen, speak, grammar, practice) → done → AI practice", async ({ app: page, lang }, info) => {
  test.setTimeout(120_000);
  await freshLearner(page);
  await page.goto("/");
  // Onboarding: language, words per day, start
  await expect(page.locator(".dialog")).toBeVisible();
  await page.locator(".langpick .amount").nth(lang === "ar" ? 1 : 0).click();
  await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  await page.locator(".dialog .btn.big").click();
  await page.locator(".amounts .amount").nth(2).click(); // 10 a day
  await page.locator(".dialog .btn.big").click(); // Start the course
  await expect(page).toHaveURL(/#\/lesson\/a11-00/);

  // Words → Phrases (speak a sentence) → Grammar → Practice
  await page.locator(".word").first().click();
  await page.locator(".actionbar a.btn").click();
  await expect(page).toHaveURL(/phrases/);
  const card = page.locator(".phrase", { has: page.locator(".ptext b", { hasText: "Wie bitte?" }) });
  await page.evaluate(() => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 500, type: "final", text: "wie bitte" }]] }; });
  await card.locator(".micbig").click();
  await expect(card.locator(".pron.ok")).toBeVisible({ timeout: 10_000 });
  await page.locator(".actionbar a.btn.grow").click();
  await expect(page).toHaveURL(/grammar/);
  await page.locator(".actionbar a.btn").click();
  await expect(page).toHaveURL(/practice/);
  await playPractice(page);

  // Done → AI practice
  await expect(page.locator(".donebox h2")).toBeVisible();
  await page.locator(".askai").getByRole("button", { name: "Claude" }).click();
  const opened = await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
  expect(opened[0]).toMatch(/^https:\/\/claude\.ai\/new\?q=/);
  expect(decodeURIComponent(opened[0])).toContain("Das Alphabet");
  await page.screenshot({ path: `test-results/shots/${info.project.name}-journey-done.png` });

  // Progress is saved: the lesson is done in the course list after a reload
  await page.goto("/#/course");
  await page.reload();
  await expect(page.locator(".lesson.done").first()).toBeVisible();
  // and Daily words now has the lesson's words to learn
  await page.goto("/#/practice");
  await expect(page.locator(".flashcard")).toBeVisible();
});
