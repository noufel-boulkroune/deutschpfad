/** "Practise with your AI" on the lesson Done step and on study pages. */
import { expect, test } from "./fixtures";

test("Done step: AI buttons open ChatGPT/Claude prefilled and copy the prompt; Gemini copies to paste", async ({ app: page, context, lang }, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    const s = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    s.state.lessons = { "a11-02": { step: 4, done: true, best: 80 } };
    localStorage.setItem("deutschpfad.store", JSON.stringify(s));
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = ((url: string) => { (window as unknown as { __opened: string[] }).__opened.push(url); return null; }) as typeof window.open;
  });
  await page.goto("/#/lesson/a11-02/done");
  const box = page.locator(".askai");
  await expect(box).toBeVisible();
  await box.getByRole("button", { name: "ChatGPT" }).click();
  await expect(page.locator("#toast.show")).toBeVisible();
  const opened = await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
  expect(opened[0]).toMatch(/^https:\/\/chatgpt\.com\/\?q=/);
  expect(decodeURIComponent(opened[0])).toContain("Hallo! Ich heiße");
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain("Hallo! Ich heiße");
  expect(clip).toContain(lang === "ar" ? "بالعربية" : "simple English");
  await box.getByRole("button", { name: "Gemini" }).click();
  expect((await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened)).at(-1)).toBe("https://gemini.google.com/app");
  await expect(box.locator("a[href*='learn/a1-1/hallo-ich-heisse/']")).toBeVisible();
  await box.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-askai.png` });
});

test("study page has the AI box in English and Arabic", async ({ app: page }) => {
  await page.goto("/learn/a1-1/hallo-ich-heisse/");
  const box = page.locator("#practise-with-ai");
  await expect(box).toBeVisible();
  await expect(box.locator('a[href^="https://claude.ai/new?q="]')).toHaveCount(2);
  const overflow = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
