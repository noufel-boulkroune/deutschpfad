/** Phase 1 design system: #/dev/design renders every block, switches theme, and fits a 360 px phone. */
import { expect, test } from "./fixtures";

for (const scheme of ["light", "dark"] as const) {
  test(`design page shows tokens and components (${scheme})`, async ({ app: page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/#/dev/design");
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
    // live token values follow the theme: paper in light, charcoal in dark
    await expect(page.locator(".ds-swatch").first().locator("code")).toHaveText(scheme === "light" ? "#faf8f4" : "#16181d");
    for (const sel of [".btn.secondary", ".btn.ghost", ".btn.bad", ".listgroup .listrow", ".stepdots", ".empty", ".skel", ".playerbar", ".actionbar.sheet"]) {
      await expect(page.locator(sel).first()).toBeVisible();
    }
    // nested themes: the dark preview really is dark even on a light page (and the reverse)
    const bg = (th: string) => page.locator(`.ds-themes > [data-theme="${th}"]`).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await bg("light")).toBe("rgb(250, 248, 244)");
    expect(await bg("dark")).toBe("rgb(22, 24, 29)");
  });
}

test("design page fits a 360 px phone (no sideways scrolling)", async ({ app: page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/#/dev/design");
  await expect(page.locator("main h1")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
