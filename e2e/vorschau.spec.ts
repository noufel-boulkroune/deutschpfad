/**
 * Extra A1.1 — Vorschau (U1.2): the unit is on the Course page after Revision, and every step of
 * every new lesson opens (words → phrases → grammar → practice) without console errors, in EN and AR.
 */
import { expect, test } from "./fixtures";

const LESSONS: [string, string][] = [
  ["a11-21", "Wie spät ist es?"], ["a11-22", "Tage, Monate, Datum"], ["a11-23", "Mein Tag"], ["a11-24", "Ich kann, ich muss"],
  ["a11-25", "Den Kaffee, bitte!"], ["a11-26", "Komm bitte!"], ["a11-27", "Auf dem Markt"], ["a11-28", "und, aber, oder, denn"],
];

test("the Vorschau unit comes last on the Course page, with all 8 lessons", async ({ app: page }, info) => {
  await page.goto("/#/course");
  const unit = page.locator(".unit").last();
  await expect(unit.locator(".unit-head")).toContainText("Vorschau");
  await expect(unit.locator(".lesson")).toHaveCount(LESSONS.length);
  for (const [, title] of LESSONS) await expect(unit).toContainText(title);
  await unit.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-vorschau-course.png` });
});

for (const [id, title] of LESSONS) {
  test(`${id} ${title}: every step opens`, async ({ app: page }) => {
    for (const step of ["words", "phrases", "grammar", "practice"]) {
      await page.goto(`/#/lesson/${id}/${step}`);
      await expect(page.locator(".lt-title b")).toHaveText(title);
      await expect(page.locator(".stab.on")).toBeVisible();
      if (step === "words") await expect(page.locator(".word").first()).toBeVisible();
      if (step === "phrases") await expect(page.locator(".phrase").first()).toBeVisible();
      if (step === "grammar") await expect(page.locator("#stage table").first()).toBeVisible();
      if (step === "practice") await expect(page.locator(".exercise")).toBeVisible();
    }
  });
}
