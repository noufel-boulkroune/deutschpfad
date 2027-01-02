/** Pronunciation drills (U4.1): loop with the fake recogniser — pass, fail → retry, demo score label. */
import type { Page } from "@playwright/test";
import { expect, sounding, test, taught  } from "./fixtures";

async function say(page: Page, text: string) {
  await page.evaluate((t) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 400, type: "final", text: t }]] }; }, text);
  await page.locator(".actionbar .btn.grow").click();
  // tests run with the automatic mic off: the learner stops it
  await page.waitForTimeout(700);
  await page.locator(".actionbar .btn.grow").click();
}
/** Drills only use words from lessons reached: start this learner well into the course. */
async function openDrill(page: Page) {
  await page.goto("/#/");
  await taught(page, "a11-18", { done: true });
  await page.reload();
  await page.goto("/#/speak");
  await page.locator(".drillchip").first().click();
}
const target = async (page: Page) => (await page.locator(".pron-target b").innerText()).trim().replace(/[.,!?]/g, "");

test("drill: say it right → good → next item; wrong → slow replay, try again", async ({ app: page }, info) => {
  // drills only use words from lessons reached: start this learner well into the course
  await page.goto("/#/");
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    s.state.lessons = { "a11-18": { step: 4, done: true, best: 90, updatedAt: Date.now() } };
    localStorage.setItem("deutschpfad.store", JSON.stringify(s));
  });
  await page.reload();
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
  await expect(page.locator(".pron-score b")).toHaveText(/^\d{1,3}$/);
  // "your voice, then the native one" stops when the learner moves on
  await page.evaluate(() => { (window as unknown as { __mediaMs: number }).__mediaMs = 5000; });
  await page.locator(".actionbar .roundbtn").click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __sounding: string | null }).__sounding ?? "")).toMatch(/^blob:/);
  const mine = await sounding(page); // the learner's own recording (native audio may be a blob: too)
  await page.locator(".actionbar .btn.grow").click(); // Next
  await expect.poll(() => sounding(page)).not.toBe(mine);
  await expect(page.locator(".pron-target b")).not.toHaveText(new RegExp(`^${first}`));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  expect(Object.keys(saved.mistakes).some((k) => k.startsWith("drill:w_v#"))).toBe(true);
});

test("demo scoring is clearly labelled", async ({ app: page }) => {
  await page.addInitScript(() => localStorage.setItem("dp.assessMock", "1"));
  await openDrill(page);
  await expect(page.locator(".pron-status")).toHaveText(/Your turn|دورك/, { timeout: 15_000 });
  await say(page, (await target(page)).toLowerCase());
  await expect(page.locator(".badge.demo")).toBeVisible();
  await expect(page.locator(".pron-score b")).toHaveText(/^9\d$/); // a percentage, not a 0–1 fraction
});

test("recordings from a drill can be picked and downloaded for the teacher", async ({ app: page }) => {
  await openDrill(page);
  await expect(page.locator(".pron-status")).toHaveText(/Your turn|دورك/, { timeout: 15_000 });
  const text = await target(page);
  await say(page, text.toLowerCase());
  await expect(page.locator(".pron-status")).toHaveText(/Good|أحسنت/);
  await page.goto("/#/recordings");
  const item = page.locator(".reclist li").first();
  await expect(item).toContainText(text.split(" ")[0]);
  await item.locator("input[type=checkbox]").check();
  await expect(page.locator(".actionbar .barhint")).toContainText("1");
  const dl = page.waitForEvent("download");
  await page.locator(".actionbar .btn.grow").click();
  expect((await dl).suggestedFilename()).toMatch(/^deutschpfad-\d{4}-\d{2}-\d{2}-.+\.(webm|ogg|m4a|wav)$/);
});
