/**
 * Bug 2026-12-19: audio kept playing after Next. A long clip is auto-playing; the learner moves on
 * at once; nothing from the old card may keep sounding or start later.
 */
import { audioLog, audioState, expect, sounding, test } from "./fixtures";

test.beforeEach(async ({ app: page }) => {
  await page.addInitScript(() => { (window as unknown as { __mediaMs: number }).__mediaMs = 6000; }); // a long phrase
});

test("New words: 'Got it' during the auto-play (normal, then slow) stops it for good", async ({ app: page, lang }) => {
  await page.addInitScript((l) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: l, welcomed: true, newPerDayChosen: true, sfx: false, newPerDay: 5 } }, version: 3 }));
  }, lang);
  await page.goto("/#/practice/topic/colors");
  await expect(page.locator(".flashcard.meet")).toBeVisible();
  const word = (await page.locator(".flashcard.meet .fc-de").innerText()).trim();
  await expect.poll(() => sounding(page)).not.toBeNull(); // the long clip is playing
  await page.locator(".actionbar .btn.big").click(); // Got it — immediately
  // right away: nothing sounding, no sequence, no delayed play waiting from the old card
  expect(await sounding(page)).toBeNull();
  expect(await audioState(page)).toMatchObject({ playing: null, sequence: false });
  // and the old word never comes back (its slow repeat was cancelled)
  await page.waitForTimeout(1500);
  expect((await audioLog(page)).filter((a) => a.text === word)).toEqual([{ text: word, slow: false }]);
});

test("Lesson: 'Next' during Listen → repeat stops the whole sequence", async ({ app: page }) => {
  await page.goto("/#/lesson/a11-02/phrases?all");
  await page.locator(".actionbar button", { hasText: /Listen → repeat|استمع/ }).click();
  await expect.poll(() => sounding(page)).not.toBeNull();
  const before = (await audioLog(page)).length;
  await page.locator(".actionbar a.btn.grow").click(); // Next step
  await expect(page).toHaveURL(/grammar/);
  await expect.poll(() => sounding(page), { timeout: 500 }).toBeNull();
  expect(await audioState(page)).toMatchObject({ playing: null, sequence: false, pendingTimers: 0 });
  await page.waitForTimeout(1500);
  expect((await audioLog(page)).length).toBe(before); // no phrase started after Next
});
