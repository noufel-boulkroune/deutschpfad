/** Search (U2.3): header icon → results in DE / EN / AR → lesson; "Ask the teacher" only with AI (fake Claude here). */
import { expect, test } from "./fixtures";

test("search from the header: German, English or Arabic → open the lesson", async ({ app: page }, info) => {
  await page.goto("/#/");
  await page.locator('header a[href="#/search"]').click();
  const input = page.locator(".search input");
  await input.fill("Wie spät");
  await expect(page.locator(".result").first()).toContainText("Wie spät ist es?");
  await page.screenshot({ path: `test-results/shots/${info.project.name}-search.png` });
  await input.fill("ماء");
  await expect(page.locator(".result", { hasText: "Wasser" }).first()).toBeVisible();
  await input.fill("water");
  await page.locator(".result", { hasText: "Wasser" }).first().click();
  await expect(page).toHaveURL(/#\/lesson\/a11-[a-z0-9]+\/(words|phrases)/);
  // no AI on the public site: no "Ask the teacher"
  await page.goto("/#/search?q=Akkusativ");
  await expect(page.locator(".result").first()).toBeVisible();
  await expect(page.locator(".askteacher")).toHaveCount(0);
});

test("private copy: Ask the teacher answers from the results", async ({ app: page }) => {
  await page.addInitScript(() => {
    (window as unknown as { claude: unknown }).claude = {
      use: async (name: string) => {
        if (name !== "sample") throw new Error("not available");
        return async (msgs: { content: string }[]) => ({ text: msgs[0].content.includes("[1]") ? "den Kaffee: Akkusativ [1]." : "no sources" });
      },
    };
  });
  await page.goto("/#/search?q=Akkusativ");
  await page.locator(".askteacher .btn").click();
  await expect(page.locator(".askteacher .explain-msg")).toHaveText("den Kaffee: Akkusativ [1].");
});
