/** Chosen tiles can be moved (drag or ← →) instead of taking many back. */
import { expect, test } from "./fixtures";

test("drag a chosen letter to its place; a tap still removes it", async ({ app: page, lang }) => {
  // a word at ladder stage 4 ("build it from tiles"), due for review
  const now = Date.now(), day = 864e5;
  const card = { stability: 6, stabilityFast: 6, difficulty: 5, state: 2, scheduleStatus: "review", due: now - day, lastReview: now - 7 * day, reps: 4, lapses: 0, scheduledDays: 6, learningStep: 0, stage: 4, metOn: "2026-12-01" };
  await page.addInitScript(([l, c]) => {
    localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: l, welcomed: true, newPerDayChosen: true, sfx: false, newPerDay: 0 }, cards: { "w:die Entschuldigung": c, "w:Entschuldigung": c, "w:der Name": c } }, version: 3 }));
  }, [lang, card] as const);
  await page.goto("/#/practice/review");
  const ex = page.locator(".build");
  await expect(ex).toBeVisible();
  const chips = ex.locator(".chips .wchip:not(.used)");
  await chips.first().click();
  await chips.first().click();
  await chips.first().click();
  const placed = ex.locator(".answerline .wchip.placed");
  const before = await placed.allTextContents();
  const a = (await placed.nth(2).boundingBox())!, b = (await placed.nth(0).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 4, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(placed).toHaveText([before[2]!, before[0]!, before[1]!]); // moved, nothing removed
  await placed.nth(0).press("ArrowRight");
  await expect(placed).toHaveText([before[0]!, before[2]!, before[1]!]);
  await placed.nth(1).click();
  await expect(placed).toHaveText([before[0]!, before[1]!]);
});
