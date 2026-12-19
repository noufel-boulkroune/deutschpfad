/** Study pages (plain HTML for search engines and AI assistants) work at phone and desktop size. */
import { expect, test } from "./fixtures";

test("a lesson study page is real HTML, fits the screen, and opens the lesson in the app", async ({ app: page }, info) => {
  await page.goto("/learn/a1-1/hallo-ich-heisse/");
  await expect(page.locator("h1")).toHaveText("Hallo! Ich heiße …");
  await expect(page.locator("#root")).toHaveCount(0); // not the app shell
  await expect(page.locator("table").first()).toContainText("العربية");
  const overflow = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.locator("ol.practice details").first().locator("summary").click();
  await expect(page.locator("ol.practice details").first()).toHaveAttribute("open", "");
  await page.screenshot({ path: `test-results/shots/${info.project.name}-studypage.png`, fullPage: false });
  await page.locator("a.btn", { hasText: "Learn it with audio" }).click();
  await expect(page).toHaveURL(/#\/lesson\/a11-02$/);
  await expect(page.locator(".lt-title b")).toContainText("Hallo! Ich heiße");
});

test("llms.txt and robots.txt are served as text", async ({ app: page }) => {
  const llms = await page.request.get("/llms.txt");
  expect(llms.ok()).toBe(true);
  expect(await llms.text()).toContain("# DeutschPfad");
  const robots = await page.request.get("/robots.txt");
  expect(await robots.text()).toContain("User-agent: ClaudeBot");
});
