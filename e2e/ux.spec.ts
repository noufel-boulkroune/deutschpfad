/**
 * Phase UX (2026-12-27): four labelled tabs, the Me page's account card, old routes redirecting,
 * one tap from Today to the first lesson, light/dark theme. Also writes screenshots of every main
 * screen: `SCREENS=1 npx playwright test e2e/ux.spec.ts` saves them to docs/screens/ (EN/AR × light/dark × 375/1280).
 */
import { expect, test, taught } from "./fixtures";

test("a new learner reaches the first lesson in one tap", async ({ app: page }) => {
  await page.goto("/#/");
  await expect(page.locator(".hero-card h2")).toContainText("Das Alphabet"); // beginners start at Stunde 0 (owner decision 2026-12-28)
  await page.locator(".hero-card .btn.big").click();
  await expect(page).toHaveURL(/#\/continue$/);
  await expect(page.locator(".checkask h2")).toHaveText("Das Alphabet");
  // both choices fit on one line each (no wrapping) and sit right under the card
  for (const b of await page.locator(".actionbar .btn.big").all()) {
    const box = (await b.boundingBox())!;
    expect(box.height).toBeLessThan(70);
  }
});

test("all four tabs are labelled and reachable; no gear, no Videos/More tab", async ({ app: page }) => {
  await page.goto("/#/");
  await expect(page.locator(".tab")).toHaveCount(4);
  for (const [href, url] of [["#/course", /#\/course$/], ["#/practice", /#\/practice$/], ["#/me", /#\/me$/], ["#/", /#\/$/]] as const) {
    const tab = page.locator(`.tab[href="${href}"]`);
    await expect(tab).toHaveText(/\S/); // has a visible label
    await tab.click();
    await expect(page).toHaveURL(url);
    await expect(tab).toHaveAttribute("aria-current", "page");
  }
  await expect(page.locator('header a[href="#/settings"]')).toHaveCount(0);
});

test("old routes redirect to their new home", async ({ app: page }) => {
  for (const [from, to] of [["more", /#\/me$/], ["videos", /#\/me\/class$/], ["journey", /#\/me\/progress$/], ["settings", /#\/me\/settings$/], ["settings/ai", /#\/me\/ai$/]] as const) {
    await page.goto(`/#/${from}`);
    await expect(page).toHaveURL(to);
    await expect(page.locator("main h1").first()).toBeVisible();
  }
});

test("Me shows the account card (accounts configured: sign in / create account)", async ({ app: page }) => {
  await page.goto("/#/me");
  await expect(page.locator(".accountcard")).toBeVisible();
  await expect(page.locator('.accountcard[data-account="signed-out"] a[href="#/account"]')).toBeVisible();
  for (const href of ["#/me/progress", "#/words", "#/me/class", "#/me/settings", "#/me/ai", "#/about"]) await expect(page.locator(`.menu a[href="${href}"]`)).toBeVisible();
});

test("theme follows the system, and Settings → Appearance overrides it", async ({ app: page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.goto("/#/me/settings");
  await page.locator('[role=radiogroup] [role=radio]').nth(2).click(); // Dark
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("nothing is cut off at 360 px (Today, Learn, topic intro)", async ({ app: page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.setViewportSize({ width: 360, height: 740 });
  for (const route of ["/#/", "/#/course", "/#/continue", "/#/me"]) {
    await page.goto(route);
    await expect(page.locator("main h1, main h2").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});

test("Learn: 'Practise your Stunde' opens the Stunde's exercises directly", async ({ app: page }) => {
  await page.goto("/#/course");
  await expect(page.locator(".unit.current .unit-actions a.btn")).toHaveCount(0); // nothing learned yet, nothing to practise
  await taught(page, "a11-00", { done: true });
  await taught(page, "a11-g01", { done: true });
  await taught(page, "a11-01", { done: true });
  await taught(page, "a11-02"); // the current Stunde is now Stunde 1: its lesson was studied
  await page.reload();
  await page.locator(".unit.current .unit-actions a.btn").first().click();
  await expect(page).toHaveURL(/step=practise/);
  await expect(page.locator(".exercise, .flashcard, .actionbar").first()).toBeVisible();
});

const SCREENS: [string, string][] = [["today", "/#/"], ["learn", "/#/course"], ["practice", "/#/practice"], ["me", "/#/me"], ["topic-intro", "/#/continue"], ["lesson", "/#/lesson/a11-02"], ["settings", "/#/me/settings"]];
for (const scheme of ["light", "dark"] as const) {
  test(`screenshots of every main screen (${scheme})`, async ({ app: page }, info) => {
    test.setTimeout(60_000);
    const dir = process.env.SCREENS ? "docs/screens" : "test-results/screens";
    await page.emulateMedia({ colorScheme: scheme });
    const width = info.project.name.startsWith("mobile") ? 375 : 1280;
    const lang = info.project.name.endsWith("ar") ? "ar" : "en";
    for (const [name, route] of SCREENS) {
      await page.goto(route);
      await expect(page.locator("main h1, main h2, main .lt-title").first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${dir}/${name}-${lang}-${scheme}-${width}.png` });
    }
  });
}
