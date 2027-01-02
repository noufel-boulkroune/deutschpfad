/**
 * End-to-end: a brand-new learner (no saved data) goes from onboarding through a whole
 * lesson — listening, speaking, grammar, practice — to the Done step and "Practise with your AI".
 */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function freshLearner(page: Page) {
  // The fixture seeds saved settings; a new learner starts with nothing (only on the first load).
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("journey-started")) { sessionStorage.setItem("journey-started", "1"); localStorage.removeItem("deutschpfad.store"); localStorage.removeItem("dp.authGate"); }
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = ((url: string) => { (window as unknown as { __opened: string[] }).__opened.push(url); return null; }) as typeof window.open;
  });
}

/** The listen-and-say step, without a microphone ("I can't speak now"): every sentence in turn. */
async function sayAll(page: Page) {
  const count = await page.locator(".say > p").first().innerText(); // "Sentence 1 of 3"
  const n = Number(count.match(/\d+/g)![1]);
  const quiet = page.locator(".say-quiet");
  if (await page.locator(".actionbar .micbtn2").count()) await quiet.click();
  for (let i = 0; i < n; i++) await page.locator(".actionbar .btn.grow").click();
}

/** Answer whatever exercise is on screen (right or wrong doesn't matter), then continue. */
async function playPractice(page: Page) {
  for (let i = 0; i < 240; i++) { // ~24 items + retries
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
    else if (type === "pairs" || type === "picture") await ex.locator(".opt").first().click();
    else if (type === "dictation") { await ex.locator("input.fill").fill("x"); await page.locator(".actionbar .btn.grow").click(); }
    else if (type === "mistake") await ex.locator(".wchip").first().click();
    else if (type === "sort") {
      while (await ex.locator(".chips .wchip").count()) { await ex.locator(".chips .wchip").first().click(); await ex.locator(".sortbin .binhead").first().click(); }
      await page.locator(".actionbar .btn.big").click();
    } else if (type === "conjugate") {
      for (const inp of await ex.locator("input.fill").all()) await inp.fill("x");
      await page.locator(".actionbar .btn.big").click();
    } else if (type === "dialogue") {
      for (const q of await ex.locator(".dq").all()) await q.locator(".opt").first().click();
      await page.locator(".actionbar .btn.grow").click();
    } else if (type === "write") {
      await ex.locator("textarea").fill("Ich heiße Karim.");
      await page.locator(".actionbar .btn.grow").click();
      await page.locator(".actionbar .btn.grow").click();
    }
    await page.waitForTimeout(60);
  }
  throw new Error("practice did not finish");
}

test("new learner: onboarding (plan skipped) → Continue → topic check → new words → block done → Finish", async ({ app: page, lang }, info) => {
  test.setTimeout(120_000);
  await freshLearner(page);
  await page.goto("/");
  // First visit (Phase 2): full screen, no sign-in wall, no pop-ups. Picking the language starts; "Nothing yet" → first lesson.
  await expect(page.locator(".firstrun h1")).toBeVisible();
  await expect(page.locator(".dialog, .authgate")).toHaveCount(0);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-firstrun-welcome.png` });
  await page.locator(".fr-actions .btn.big").nth(lang === "ar" ? 2 : 0).click();
  await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  await expect(page.locator(".choices .choice")).toHaveCount(3);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-firstrun-level.png` });
  await page.locator(".choices .choice").first().click(); // Nothing yet
  await expect(page).toHaveURL(/#\/continue/);

  // The first topic starts with "Can I do this?" — the obvious step is "Start learning"
  await expect(page.locator(".checkask h2")).toContainText("Das Alphabet"); // beginners start at Stunde 0
  await page.screenshot({ path: `test-results/shots/${info.project.name}-check.png` });
  await page.locator(".actionbar .btn.grow").click();

  // The alphabet has no word quiz: a letter chart to tap and repeat, then its first sentences
  await expect(page.locator(".soundchart .word").first()).toBeVisible();
  await expect(page.locator(".soundchart ~ .say .saycard")).toBeVisible();
  await sayAll(page);
  // the second set of sentences follows by itself
  await expect(page.locator(".autonext")).toBeVisible();
  await expect(page.locator(".say")).toBeVisible({ timeout: 10_000 });
  await sayAll(page);
  await expect(page.locator(".blockdone h2")).toBeVisible();
  // one main next step (today's plan: Listen now) with its reason, "Back to Today", and "Keep learning instead"
  await expect(page.locator(".blockdone .nextwhy")).toBeVisible();
  await expect(page.locator("[data-primary]")).toHaveCount(1);
  // the account is offered here (after the first block), never as a wall; "Not now" is remembered
  await expect(page.locator("[data-testid=save-offer]")).toBeVisible();
  // no XP: the finish card shows the German you can now say (playable)
  await expect(page.locator(".cansay li").first()).toBeVisible();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-blockdone.png` });
  await page.locator("[data-testid=save-offer] .btn.ghost").click();
  await expect(page.locator("[data-testid=save-offer]")).toHaveCount(0);

  // Keep learning → another block; Back → Home with the big button
  await page.locator(".actionbar .barlink").click();
  await expect(page.locator(".say, .flashcard, .grammar, .exercise").first()).toBeVisible();
  await page.locator(".lesson-top .backbtn").click();
  await expect(page.locator(".hero-card .btn.big")).toBeVisible();
  // saved: the alphabet's first sentences were met, the check was answered
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  expect(saved.lessons["a11-00"].check.skipped).toBe(true);
  expect(Object.values(saved.cards as Record<string, { stage: number }>).filter((c) => c.stage >= 1).length).toBeGreaterThanOrEqual(3);
  expect(saved.days[Object.keys(saved.days)[0]].blocks).toBeGreaterThanOrEqual(1);
});

test("free browsing: a whole lesson (listen, speak, grammar, practice) → done → AI practice", async ({ app: page }, info) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = ((url: string) => { (window as unknown as { __opened: string[] }).__opened.push(url); return null; }) as typeof window.open;
  });
  await page.goto("/#/lesson/a11-00");

  // Words → Phrases (speak a sentence) → Grammar → Practice
  await page.locator(".word").first().click();
  await page.locator(".actionbar a.btn").click();
  await expect(page).toHaveURL(/phrases/);
  await page.locator(".say-switch").click(); // the whole list
  const card = page.locator(".phrase", { has: page.locator(".ptext b", { hasText: "Wie bitte?" }) });
  await page.evaluate(() => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 500, type: "final", text: "wie bitte" }]] }; });
  await card.locator(".micbig").click();
  await page.waitForTimeout(800);
  await card.locator(".micbig").click(); // the learner stops the mic
  await expect(card.locator(".pron.ok")).toBeVisible({ timeout: 10_000 });
  await page.locator(".actionbar a.btn.grow").click();
  await expect(page).toHaveURL(/grammar/);
  // one rule at a time: hear an example, Next, … then the Practice link
  await expect(page.locator(".grammar")).toBeVisible();
  for (let i = 0; i < 8 && !(await page.locator(".actionbar a.btn").isVisible()); i++) await page.locator(".actionbar button.btn").click();
  await page.locator(".actionbar a.btn").click();
  await expect(page).toHaveURL(/practice/);
  await playPractice(page);

  // Done → AI practice
  await expect(page.locator(".donebox h2")).toBeVisible();
  await page.locator(".askai").getByRole("button", { name: /Claude/ }).first().click();
  const opened = await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
  expect(opened[0]).toMatch(/^https:\/\/claude\.ai\/new\?q=/);
  expect(decodeURIComponent(opened[0])).toContain("Das Alphabet");
  await page.screenshot({ path: `test-results/shots/${info.project.name}-journey-done.png` });

  // Progress is saved: the lesson is done in the course list after a reload
  await page.goto("/#/course");
  await page.reload();
  await expect(page.locator(".unit.current summary")).toContainText(/Stunde 0|الحصة 0/); // the open Stunde = where Continue goes next
  await expect(page.locator(".unit.current .lesson.done").first()).toBeVisible();
  // and Continue stays in Stunde 0 (the words of this lesson not met yet come first, then der, die, das)
  await page.goto("/#/continue");
  await expect(page.locator(".flashcard, .checkask, .exercise").first()).toBeVisible();
  await expect(page.locator("main")).toContainText(/Stunde 0|الحصة 0/);
});
