/** The listen-and-say step: a sentence is passed by saying it, or skipped alone after 3 tries; "I can't speak now" listens only. */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function tryOnce(page: Page, heard: string) {
  await page.evaluate((text) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 300, type: "final", text }]] }; }, heard);
  const mic = page.locator(".actionbar .micbtn2");
  await mic.click();
  await page.waitForTimeout(600);
  await mic.click();
  await expect(page.locator(".saycard .pron")).toBeVisible({ timeout: 10_000 });
}
const german = (page: Page) => page.locator(".say-de b").innerText();

test("no way past a sentence without trying; said right → Next; 3 misses → skip that sentence only", async ({ app: page }, info) => {
  await page.goto("/#/lesson/a11-02/phrases");
  await expect(page.locator(".say-de")).toBeVisible();
  await expect(page.locator(".say-tr")).not.toBeEmpty();
  const next = page.locator(".actionbar .btn.big");
  await expect(next).toHaveCount(0);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-say.png` });
  const first = await german(page);
  await tryOnce(page, first.replace(/[.,!?]/g, ""));
  await next.click();
  await expect(page.locator(".say-de b")).not.toHaveText(first);
  const second = await german(page);
  for (let k = 0; k < 3; k++) {
    await expect(next).toHaveCount(0);
    await tryOnce(page, "nein");
  }
  await page.screenshot({ path: `test-results/shots/${info.project.name}-say-skip.png` });
  await next.click(); // skip this sentence
  await expect(page.locator(".say-de b")).not.toHaveText(second);
  await expect(next).toHaveCount(0); // the next one still has to be tried
});

test("\"I can't speak now\" listens only, stays on for the next sentences, and can be undone", async ({ app: page }) => {
  await page.goto("/#/lesson/a11-02/phrases");
  await page.locator(".say-quiet").click();
  await expect(page.locator(".actionbar .micbtn2")).toHaveCount(0);
  await page.locator(".actionbar .btn.big").click();
  await expect(page.locator(".actionbar .micbtn2")).toHaveCount(0);
  await page.locator(".say-quiet").click();
  await expect(page.locator(".actionbar .micbtn2")).toBeVisible();
});
