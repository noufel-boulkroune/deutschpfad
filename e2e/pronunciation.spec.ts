/** Pronunciation drills (U4.1): loop with the fake recogniser — pass, fail → retry, demo score label. */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function say(page: Page, text: string) {
  await page.evaluate((t) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 400, type: "final", text: t }]] }; }, text);
  await page.locator(".actionbar .btn.grow").click();
}
const target = async (page: Page) => (await page.locator(".pron-target b").innerText()).trim().replace(/[.,!?]/g, "");

test("drill: say it right → good → next item; wrong → slow replay, try again", async ({ app: page }, info) => {
  await page.goto("/#/speak");
  await page.locator(".drillchip").first().click(); // W and V
  await expect(page.locator(".pron-status")).toHaveText(/Your turn|دورك/, { timeout: 15_000 });
  const first = await target(page);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-pron.png` });
  // wrong first
  await say(page, "hallo");
  await expect(page.locator(".pron-status")).toHaveText(/Not yet|ليس بعد/);
  await expect(page.locator(".pronloop .small.muted").last()).toContainText(/1/);
  // then right
  await say(page, first.toLowerCase());
  await expect(page.locator(".pron-status")).toHaveText(/Good|أحسنت/);
  await page.locator(".actionbar .btn.grow").click(); // Next
  await expect(page.locator(".pron-target b")).not.toHaveText(new RegExp(`^${first}`));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  expect(Object.keys(saved.mistakes).some((k) => k.startsWith("drill:w_v#"))).toBe(true);
});

test("demo scoring is clearly labelled", async ({ app: page }) => {
  await page.addInitScript(() => localStorage.setItem("dp.assessMock", "1"));
  await page.goto("/#/speak");
  await page.locator(".drillchip").first().click();
  await expect(page.locator(".pron-status")).toHaveText(/Your turn|دورك/, { timeout: 15_000 });
  await say(page, (await target(page)).toLowerCase());
  await expect(page.locator(".badge.demo")).toBeVisible();
  await expect(page.locator(".pron-score b")).toHaveText(/9\d/);
});
