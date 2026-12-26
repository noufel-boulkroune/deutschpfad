/**
 * "I already know this" (390 px, EN + AR): onboarding "start at Stunde 3", skipping one lesson
 * with the quick check (pass and fail), and undoing a skip.
 */
import type { Page } from "@playwright/test";
import { expect, test, type Lang } from "./fixtures";

test.skip(({ isMobile }) => !isMobile, "phone width only (390 px)");

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state as { lessons: Record<string, { done?: boolean; skipped?: number; best?: number; known?: boolean }>; cards: Record<string, { stage: number }> });

type Text = { en: string; ar: string } | string;
const tx = (t: Text, lang: Lang) => (typeof t === "string" ? t : t[lang]);
type Ex =
  | { type: "choice" | "listen"; options: Text[]; answer: number }
  | { type: "fill"; accept: string[] }
  | { type: "order"; words: string[] }
  | { type: "match"; pairs: { de: string; en: string; ar: string }[] };

/** The exercise on screen, read from the dev-only practice hook. */
async function currentEx(page: Page, key: string): Promise<Ex | null> {
  return page.evaluate((k) => {
    const store = (window as unknown as { __dpPractice?: { getState(): { sessions: Record<string, { queue: { ex: unknown }[]; pos: number }> } } }).__dpPractice;
    const s = store?.getState().sessions[k];
    return s && s.pos < s.queue.length ? (s.queue[s.pos].ex as never) : null;
  }, key);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const punct = (w: string) => /^[.,!?;:…–-]+$/.test(w);

/** Answer the quick check: every question right, or every question wrong. */
async function playQuick(page: Page, key: string, lang: Lang, right: boolean) {
  for (let i = 0; i < 20; i++) {
    if (await page.getByTestId("quick-result").isVisible().catch(() => false)) return;
    const sheet = page.locator(".actionbar.sheet .btn.big");
    if (await sheet.isVisible().catch(() => false)) { await sheet.click(); continue; }
    const view = page.locator(".exercise");
    if (!(await view.isVisible().catch(() => false))) { await page.waitForTimeout(150); continue; }
    const ex = await currentEx(page, key);
    if (!ex) { await page.waitForTimeout(150); continue; }
    if (ex.type === "choice" || ex.type === "listen") {
      const good = tx(ex.options[ex.answer], lang);
      const opts = view.locator(".opt");
      const n = await opts.count();
      for (let k = 0; k < n; k++) {
        const txt = (await opts.nth(k).innerText()).trim();
        if ((txt.endsWith(good)) === right) { await opts.nth(k).click(); break; }
      }
    } else if (ex.type === "fill") {
      await view.locator("input.fill").fill(right ? ex.accept[0] : "xyz");
      await page.locator(".actionbar .btn.big").click();
    } else if (ex.type === "order") {
      const words = ex.words.filter((w) => !punct(w));
      for (const w of right ? words : [...words].reverse()) await view.locator(".chips .wchip:not(.used)").filter({ hasText: new RegExp(`^${esc(w)}$`) }).first().click();
      await page.locator(".actionbar .btn.grow").click();
    } else if (ex.type === "match") {
      const left = view.locator(".mcol").first().locator(".mitem");
      const rightCol = view.locator(".mcol").last().locator(".mitem");
      for (const [k, p] of ex.pairs.entries()) {
        if (!right && k === 0) { // one wrong pick first
          await left.filter({ hasText: new RegExp(`^${esc(p.de)}$`) }).first().click();
          await rightCol.filter({ hasNotText: new RegExp(`(^|\\s)${esc(p[lang])}$`) }).first().click();
        }
        await left.filter({ hasText: new RegExp(`^${esc(p.de)}$`) }).first().click();
        await rightCol.filter({ hasText: new RegExp(`(^|\\s)${esc(p[lang])}$`) }).first().click();
      }
    }
    await page.waitForTimeout(60);
  }
  throw new Error("quick check did not finish");
}

test("new learner: onboarding 'start at Stunde 3' → Continue opens the first Stunde 3 lesson", async ({ app: page, lang }, info) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("fresh")) { sessionStorage.setItem("fresh", "1"); localStorage.removeItem("deutschpfad.store"); }
  });
  await page.goto("/");
  await page.locator(".langpick .amount").nth(lang === "ar" ? 1 : 0).click();
  await page.locator(".dialog .btn.big").click();
  // Where do you want to start? → Stunde 3
  await expect(page.locator(".startlist .amount")).toHaveCount(13);
  await page.locator(".startlist .amount").nth(4).click(); // Grundlagen, Stunde 0, 1, 2, 3
  await expect(page.locator(".startlist .amount").nth(4)).toHaveAttribute("aria-checked", "true");
  await page.screenshot({ path: `test-results/shots/${info.project.name}-start.png` });
  await page.locator(".dialog .btn.big").click();
  await page.locator(".dialog .planedit .link").click(); // skip the plan
  await page.locator(".dialog .btn.big").click(); // Start
  await expect(page).toHaveURL(/#\/continue/);
  await expect(page.locator(".checkask h2")).toHaveText("Woher kommst du?");

  const s = await saved(page);
  for (const id of ["a11-g01", "a11-g10", "a11-00", "a11-01", "a11-02", "a11-03", "a11-04"]) expect(s.lessons[id]?.skipped, id).toBeGreaterThan(0);
  expect(s.lessons["a11-05"]?.skipped).toBeUndefined();
  expect(Object.keys(s.cards)).toHaveLength(0); // no words added (default off)

  // Home and Course show the same count; skipped lessons have their own badge
  await page.goto("/#/");
  await expect(page.locator(".statsline")).toContainText(/^15\//);
  await page.goto("/#/course");
  await expect(page.locator("button.badge.skipped")).toHaveCount(15);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-course-skipped.png`, fullPage: true });
  await expect(page.locator(".lesson.next")).toContainText("Woher kommst du?");
  await expect(page.locator("main, body").first()).toContainText(lang === "ar" ? "15 متخطّى" : "15 skipped");
});

test("skip one lesson with the quick check: pass → done with that score (+ words as known cards)", async ({ app: page, lang }) => {
  await page.goto("/#/lesson/a11-03");
  await page.locator(".lesson-top .chip").click();
  await expect(page.locator(".dialog")).toBeVisible();
  await page.locator(".dialog .toggle input").check();
  await page.locator(".dialog .btn.ghost").click(); // Quick check first
  await expect(page).toHaveURL(/#\/quick\/lesson\/a11-03\?words=1/);
  await playQuick(page, "quick:lesson:a11-03", lang, true);
  await expect(page.getByTestId("quick-result")).toContainText("100");
  const s = await saved(page);
  expect(s.lessons["a11-03"]).toMatchObject({ done: true, known: true, best: 100 });
  expect(s.lessons["a11-03"].skipped).toBeUndefined();
  const stages = Object.values(s.cards).map((c) => c.stage);
  expect(stages.length).toBeGreaterThan(5);
  expect(stages.every((x) => x === 3)).toBe(true);
  await page.locator(".actionbar .btn.big").click(); // Continue
  await expect(page).toHaveURL(/#\/continue/);
});

test("skip one lesson with the quick check: fail → suggest studying, 'Skip anyway' still skips", async ({ app: page, lang }) => {
  await page.goto("/#/lesson/a11-04");
  await page.locator(".lesson-top .chip").click();
  await page.locator(".dialog .btn.ghost").click();
  await playQuick(page, "quick:lesson:a11-04", lang, false);
  await expect(page.getByTestId("quick-result")).toContainText("0");
  expect((await saved(page)).lessons["a11-04"]?.done).toBeFalsy();
  await expect(page.locator(".actionbar a.btn.grow")).toHaveAttribute("href", /#\/lesson\/a11-04$/); // Study it
  await page.locator(".actionbar .btn.ghost").click(); // Skip anyway
  await expect(page).toHaveURL(/#\/course/);
  const s = await saved(page);
  expect(s.lessons["a11-04"].skipped).toBeGreaterThan(0);
  expect(s.lessons["a11-04"].done).toBeFalsy();
  expect(Object.keys(s.cards)).toHaveLength(0);
});

test("skip, then undo: the Skipped badge offers 'Study this lesson'; Settings resets the rest", async ({ app: page }) => {
  await page.goto("/#/lesson/a11-00");
  await page.locator(".lesson-top .chip").click();
  await page.locator(".dialog .btn.big").click(); // Skip
  await expect(page.locator(".offer")).toBeVisible(); // "You skipped this lesson"
  await page.goto("/#/course");
  // Skip a whole Stunde from its header
  await page.locator(".unit").nth(1).locator("summary").click(); // open Stunde 0
  await page.locator(".unit").nth(1).locator(".skipbtn").click();
  await page.locator(".dialog .btn.big").click();
  await expect(page.locator("button.badge.skipped")).toHaveCount(2);
  await expect(page.locator(".unit").nth(1).locator(".skipbtn")).toHaveCount(0);

  // Undo one: badge → Study this lesson → the lesson opens, not started
  await page.locator("button.badge.skipped").first().click();
  await page.locator(".dialog .btn.big").click();
  await expect(page).toHaveURL(/#\/lesson\/a11-00$/);
  expect((await saved(page)).lessons["a11-00"].skipped).toBeUndefined();

  // Settings → Reset skipped lessons
  await page.goto("/#/settings");
  await page.getByRole("button", { name: /Reset skipped lessons|أعِد الدروس المتخطّاة/ }).click();
  const s = await saved(page);
  expect(Object.values(s.lessons).some((l) => l.skipped)).toBe(false);
});

test("opening a later lesson offers once to mark the earlier ones as known", async ({ app: page }) => {
  await page.goto("/#/lesson/a11-02");
  await expect(page.locator(".offer")).toBeVisible();
  await page.locator(".offer .btn.ghost").click(); // No
  await expect(page.locator(".offer")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".lt-title")).toBeVisible();
  await expect(page.locator(".offer")).toHaveCount(0); // not asked again
  await page.goto("/#/lesson/a11-03");
  await page.locator(".offer .btn.small:not(.ghost)").click(); // Yes
  const s = await saved(page);
  for (const id of ["a11-00", "a11-01", "a11-02"]) expect(s.lessons[id]?.skipped, id).toBeGreaterThan(0);
});
