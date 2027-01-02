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
  const big = page.locator(".unit", { has: page.locator('a[href="#/lesson/a11-g02"]') });
  await expect(big.locator(".badge.new")).toBeVisible();
  const ids = await page.locator(".unit .lesson").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  expect(ids.indexOf("#/lesson/a11-g02")).toBeGreaterThan(ids.indexOf("#/lesson/a11-18"));
  expect(ids.indexOf("#/lesson/a11-g01")).toBeLessThan(ids.indexOf("#/lesson/a11-02")); // der/die/das comes before the first nouns
});

test("Practice hub: grouped, review shows what waits, nothing offered that can't be used yet", async ({ app: page }) => {
  await page.goto("/#/practice");
  await expect(page.locator("h2.sectionh").first()).toBeVisible();
  await expect(page.locator('a[href="#/recordings"]')).toHaveCount(0); // no recordings yet
  await expect(page.locator('a[href="#/talk"]')).toHaveCount(1); // "Talk with your AI" (opens your own AI app outside Claude)
  await expect(page.locator('a[href="#/test"]')).toBeVisible();
});
