/** Hands-free speaking (owner 2026-12-30): one tap to start a drill, then the microphone opens by itself and moves on. */
import { expect, taught, test } from "./fixtures";

test("drill: the mic opens by itself and a good answer moves to the next sentence", async ({ app: page }) => {
  await page.goto("/#/");
  await taught(page, "a11-18", { done: true });
  await page.evaluate(() => localStorage.setItem("deutschpfad.device", JSON.stringify({ state: { handsFree: true }, version: 1 })));
  await page.reload();
  await page.goto("/#/speak");
  await page.locator(".drillchip").first().click(); // the only tap
  const text = (await page.locator(".pron-target b").innerText()).trim();
  await page.evaluate((t) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 400, type: "final", text: t }]] }; }, text.toLowerCase().replace(/[.,!?]/g, ""));
  await expect(page.locator(".pron-status")).toHaveText(/Good|أحسنت/, { timeout: 15_000 });
  await expect(page.locator(".pron-target b")).not.toHaveText(text, { timeout: 10_000 });
});

test("Settings: hands-free, large text and pop-up answers are remembered", async ({ app: page }) => {
  await page.goto("/#/me/settings");
  const box = page.getByRole("checkbox", { name: /Automatic microphone|ميكروفون تلقائي/ });
  await box.check();
  await page.getByRole("radio", { name: /^(Large|كبير)$/ }).click();
  await page.getByRole("radio", { name: /^(Pop-up|نافذة)/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-text", "large");
  await expect(page.locator("html")).toHaveAttribute("data-feedback", "popup");
  await page.reload();
  await expect(box).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-text", "large");
});
