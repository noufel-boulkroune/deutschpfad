/** The privacy page: reached from About, says what leaves the device. */
import { expect, test } from "./fixtures";

test("About links to the privacy page", async ({ app: page, lang }, info) => {
  await page.goto("/#/about");
  await page.locator('a[href="#/privacy"]').click();
  await expect(page.locator("main .card")).toHaveCount(5);
  await expect(page.locator("main")).toContainText(lang === "ar" ? "الميكروفون" : "Microphone");
  const overflow = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-privacy.png`, fullPage: true });
});
