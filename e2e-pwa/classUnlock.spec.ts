/**
 * The encrypted class materials unlock on a production build under /deutschpfad/ (GitHub Pages).
 * Everything here is fake: the fixtures and codes come from tools/test/make-class-fixture.mjs.
 */
import { expect, test, type Page } from "@playwright/test";

const CODE = "test-class-code-0000";
const NEW_CODE = "test-class-code-1111";
const ORIGIN = "http://localhost:4182";

let errors: string[] = [];

test.beforeEach(async ({ context, page }) => {
  errors = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource|youtube|frame/i.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  // The fake video frame must not depend on the network.
  await context.route(/^https:\/\/(www\.youtube-nocookie\.com|www\.awesomescreenshot\.com)\//, (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><title>video</title>" }));
  await page.addInitScript(() => {
    if (!localStorage.getItem("deutschpfad.store")) localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: "en", welcomed: true, sfx: false } }, version: 4 }));
    if (!localStorage.getItem("dp.authGate")) localStorage.setItem("dp.authGate", "skipped");
  });
});

test.afterEach(async ({ page }) => {
  await page.request.get(`${ORIGIN}/__fixture/default`);
  expect(errors, "console errors").toEqual([]);
});

const form = (page: Page) => page.locator("form.unlockform");
const unlocked = (page: Page) => page.locator("[data-class=unlocked]");

async function enter(page: Page, code: string) {
  await form(page).locator("input[name=classcode]").fill(code);
  await form(page).locator("button[type=submit]").click();
}

async function expectUnlocked(page: Page) {
  await expect(unlocked(page)).toBeVisible();
  await expect(form(page)).toHaveCount(0);
}

test("unlocks under /deutschpfad/: video, open link, notes, remembered, forget", async ({ page }) => {
  await page.goto("#/me/class");
  await expect(form(page)).toBeVisible();

  const script = page.waitForRequest((r) => r.url().includes("class-locked.js") && r.resourceType() === "script");
  await enter(page, CODE);
  expect((await script).url()).toMatch(new RegExp(`^${ORIGIN}/deutschpfad/class-locked\\.js\\?v=[\\w%+/=-]+$`)); // base path + lock id
  await expectUnlocked(page);
  await expect(page.locator("[data-forget-class]")).toBeVisible();

  await page.goto("#/session/s1");
  await expect(page.locator(".videobox").first()).toBeVisible();
  await expect(page.locator(".videobox :is(button.videothumb, iframe)").first()).toBeVisible();
  await page.locator(".videobox button.videothumb").first().click(); // the embedded player (Awesome Screenshot)
  await expect(page.locator(".videobox iframe")).toHaveAttribute("src", /awesomescreenshot\.com\/embed\?id=1000001/);
  const open = page.locator("a[data-open-video]").first();
  await expect(open).toHaveAttribute("href", /^https:\/\/www\.awesomescreenshot\.com\/video\/1000001\?key=0000aaaa0000bbbb$/);
  await expect(open).toHaveAttribute("target", "_blank");

  await page.goto("#/class/s1");
  await expect(page.locator(".notes")).toContainText("Test notes Stunde 1");

  await page.goto("#/me/class");
  await page.reload();
  await expectUnlocked(page);

  await page.locator("[data-forget-class]").click();
  await expect(form(page)).toBeVisible();
});

test("a wrong code says so", async ({ page }) => {
  await page.goto("#/me/class");
  await enter(page, "not-the-class-code");
  await expect(page.locator(".unlock-error[data-reason=wrong]")).toBeVisible();
  await expect(form(page)).toBeVisible();
  await expect(unlocked(page)).toHaveCount(0);
});

test("a capitalised first letter (phone keyboard) still unlocks", async ({ page }) => {
  await page.goto("#/me/class");
  await enter(page, "Test-class-code-0000");
  await expectUnlocked(page);
});

test.describe("after a re-lock", () => {
  // The service worker would rightly serve the cached file for the same URL (a real re-lock changes ?v=).
  test.use({ serviceWorkers: "block" });

  test("the saved code no longer opens the file: asks again, the new code works", async ({ page }) => {
    await page.goto("#/me/class");
    await enter(page, CODE);
    await expectUnlocked(page);

    await page.request.get(`${ORIGIN}/__fixture/relocked`);
    await page.reload();
    await expect(form(page)).toBeVisible();
    await expect(page.locator(".unlock-stale")).toBeVisible();

    await enter(page, NEW_CODE);
    await expectUnlocked(page);
  });
});

test.describe("network trouble", () => {
  test.use({ serviceWorkers: "block" });
  test("the class file failing to load keeps the saved code (and says why when trying)", async ({ page }) => {
    await page.goto("#/me/class");
    await enter(page, CODE);
    await expectUnlocked(page);
    await page.route("**/class-locked.js*", (r) => r.abort());
    await page.reload();
    await expect(form(page)).toBeVisible(); // locked for now (no file)…
    await expect(page.locator(".unlock-stale")).toHaveCount(0); // …but not "the file was updated"
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state.classCode);
    expect(saved).toBe(CODE); // the code is kept
    await enter(page, CODE);
    await expect(page.locator(".unlock-error[data-reason=missing]")).toBeVisible();
    errors.length = 0; // the aborted loads are logged by the browser on purpose here
  });
});
