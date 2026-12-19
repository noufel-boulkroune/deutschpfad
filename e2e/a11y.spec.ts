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

test("the setup dialog keeps keyboard focus inside", async ({ app: page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem("a11y")) { sessionStorage.setItem("a11y", "1"); localStorage.removeItem("deutschpfad.store"); } });
  await page.goto("/");
  await expect(page.locator(".dialog")).toBeVisible();
  for (let k = 0; k < 12; k++) {
    await page.keyboard.press(k % 3 === 2 ? "Shift+Tab" : "Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest(".dialog"))).toBe(true);
  }
});
