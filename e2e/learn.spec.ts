/** Phase 5 (2026-12-29): the Learn tab — upcoming levels explain themselves; Big ideas is optional. */
import { expect, test } from "./fixtures";

test("an upcoming level says what's coming (no dead padlock) and leads back", async ({ app: page }) => {
  await page.goto("/#/course");
  await page.locator(".level.soon").first().click();
  await expect(page.locator(".levelsoon h2")).toBeVisible();
  await expect(page.locator(".unit")).toHaveCount(0);
  await page.locator(".levelsoon .btn").first().click();
  await expect(page.locator(".levelsoon")).toHaveCount(0);
  await expect(page.locator(".unit").first()).toBeVisible();
});

test("the Big ideas section is marked optional and comes after the Revision", async ({ app: page }) => {
  await page.goto("/#/course");
  const big = page.locator(".unit", { has: page.locator('a[href="#/lesson/a11-g01"]') });
  await expect(big.locator(".badge.new")).toBeVisible();
  const ids = await page.locator(".unit .lesson").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  expect(ids.indexOf("#/lesson/a11-g01")).toBeGreaterThan(ids.indexOf("#/lesson/a11-18"));
});
