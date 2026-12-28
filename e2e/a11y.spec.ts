/** Keyboard basics: the skip button moves focus to the page (no route change), the setup dialog keeps focus inside. */
import { expect, test } from "./fixtures";

test("skip to content focuses the page without changing the route", async ({ app: page }) => {
  await page.goto("/#/course");
  await expect(page.locator(".lesson").first()).toBeVisible();
  // First thing in the tab order (headless Tab from a fresh page can land on the browser UI, so check the order directly)
  expect(await page.evaluate(() => document.querySelector("a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])")?.className)).toBe("skip");
  await page.locator(".skip").focus();
  await expect(page.locator(".skip")).toBeVisible(); // shown when focused
  await page.keyboard.press("Enter");
  await expect(page.locator("main#app")).toBeFocused();
  await expect(page).toHaveURL(/#\/course$/);
});

test("the first visit works with the keyboard alone", async ({ app: page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem("a11y")) { sessionStorage.setItem("a11y", "1"); localStorage.removeItem("deutschpfad.store"); } });
  await page.goto("/");
  await expect(page.locator(".firstrun h1")).toBeVisible();
  const start = page.locator(".fr-actions .btn.big").first();
  for (let k = 0; k < 6 && !(await start.evaluate((el) => el === document.activeElement)); k++) await page.keyboard.press("Tab");
  await expect(start).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".choices .choice")).toHaveCount(3);
  await page.locator(".choices .choice").first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/continue/);
});
