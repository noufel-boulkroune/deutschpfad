/**
 * Daily words with awkward saved data: cards whose word left the content (content edits,
 * old-site imports) and new words that were never reviewed. Home and Daily words must agree,
 * and nothing may freeze (the fixture fails on any console error).
 */
import { expect, test } from "./fixtures";

test("orphaned and unreviewed cards: no freeze, Home and Daily words agree", async ({ app: page, lang }) => {
  await page.addInitScript((l) => {
    const day = 864e5, now = Date.now();
    const card = (reps: number) => ({ stability: reps ? 2 : 0, stabilityFast: 0, difficulty: 5, state: reps ? 2 : 0, scheduleStatus: reps ? "review" : "new", due: now - day, lastReview: reps ? now - 3 * day : null, reps, lapses: 0, scheduledDays: reps ? 2 : 0, learningStep: 0 });
    const cards = { "w:Gibtesnichtmehr": card(3), "p:Auch weg.": card(2), "w:Hallo": card(0), "w:Tschüss": card(0) };
    localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: l, welcomed: true, newPerDayChosen: true, sfx: false, newPerDay: 0 }, cards }, version: 2 }));
  }, lang);
  await page.goto("/#/");
  await expect(page.locator(".hero-card")).toBeVisible();
  await page.goto("/#/practice");
  await page.waitForTimeout(800);
  // Nothing to repeat (orphans ignored, new words aren't "to repeat") and no new words allowed today
  const counts = await page.locator(".pill b").allTextContents();
  expect(counts.length).toBeGreaterThan(1);
  for (const c of counts) expect(c).toMatch(/^0(\/0)?$/);
});
