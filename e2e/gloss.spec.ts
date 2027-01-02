/** Tap a word in a sentence: a small box explains it, in the site language. */
import { expect, test } from "./fixtures";

test("tap a word to see its meaning; tap outside or Escape closes it", async ({ app: page, lang }, info) => {
  await page.goto("/#/lesson/a11-02/phrases");
  const word = page.locator(".say-de .gw", { hasText: "heiße" });
  await word.click();
  const pop = page.locator(".glosspop");
  await expect(pop).toContainText("heißen");
  await expect(pop).toContainText(lang === "ar" ? "اسمي" : "am called");
  const box = (await pop.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-gloss.png` });
  await page.keyboard.press("Escape");
  await expect(pop).toHaveCount(0);
  await word.click();
  await page.locator(".say-tr").click();
  await expect(pop).toHaveCount(0);
});
