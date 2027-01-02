/**
 * Detailed pronunciation scoring (Phase 3): optional, consent first, falls back to the browser check.
 * The TTS Worker is faked (http://tts.test): /health says assess=true, /assess returns a scored result.
 */
import type { Page } from "@playwright/test";
import { expect, test, TTS_HOST } from "./fixtures";

const TARGET = "Die Straße ist schön.";
const ASSESSMENT = {
  recognized: "Die Straße ist schon.",
  scores: { accuracy: 78, fluency: 90, completeness: 100, pron: 82 },
  words: [
    { word: "Die", accuracy: 98, error: "None", phonemes: [] },
    { word: "Straße", accuracy: 92, error: "None", phonemes: [] },
    { word: "ist", accuracy: 95, error: "None", phonemes: [] },
    { word: "schön", accuracy: 64, error: "Mispronunciation", phonemes: [{ phoneme: "øː", accuracy: 31 }] },
  ],
};

async function fakeScoringWorker(page: Page, mode: "ok" | "fail") {
  const posts: { type: string; size: number }[] = [];
  await page.route(`${TTS_HOST}/health`, (r) => r.fulfill({ json: { ok: true, assess: true }, headers: { "Access-Control-Allow-Origin": "*" } }));
  await page.route(`${TTS_HOST}/assess**`, async (r) => {
    posts.push({ type: r.request().headers()["content-type"] ?? "", size: r.request().postDataBuffer()?.length ?? 0 });
    return mode === "ok"
      ? r.fulfill({ json: { assessment: ASSESSMENT }, headers: { "Access-Control-Allow-Origin": "*" } })
      : r.fulfill({ status: 502, json: { error: "assessment failed" }, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  return posts;
}
const script = (page: Page, text: string) =>
  page.evaluate((t) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 600, type: "final", text: t }]] }; }, text);
/** One try: start, let the scripted words arrive, stop. */
async function speak(page: Page) {
  const mic = card(page).locator(".micbig");
  await mic.click();
  await page.waitForTimeout(900);
  await mic.click();
}
const card = (page: Page) => page.locator(".phrase", { has: page.locator(".ptext b", { hasText: TARGET }) }).first();

test("consent first; then each sound is scored and the weak one is named", async ({ app: page }, info) => {
  const posts = await fakeScoringWorker(page, "ok");
  await page.goto("/#/lesson/a11-01/phrases?all");
  const c = card(page);
  // 1st attempt: browser check + the one-time offer
  await script(page, "die Straße ist schon");
  await speak(page);
  await expect(c.locator(".pron")).toBeVisible({ timeout: 10_000 });
  await expect(c.locator(".offer")).toBeVisible();
  expect(posts).toHaveLength(0); // nothing sent without consent
  await c.locator(".offer .btn").first().click(); // turn it on
  await expect(c.locator(".offer")).toHaveCount(0);
  // 2nd attempt: recorded + scored
  await script(page, "die Straße ist schon");
  await speak(page);
  await expect(c.locator(".scoreline")).toContainText("82", { timeout: 15_000 });
  await expect(c.locator(".sw.close")).toHaveText(["schön"]);
  await expect(c.locator(".weaksounds li")).toContainText("øː");
  expect(posts).toHaveLength(1);
  expect(posts[0].type).toContain("audio/wav");
  expect(posts[0].size).toBeGreaterThan(1000);
  await c.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-scoring.png` });
});

test("if scoring fails, the browser check still gives a result", async ({ app: page }) => {
  await fakeScoringWorker(page, "fail");
  await page.addInitScript(() => {
    const raw = localStorage.getItem("deutschpfad.store")!;
    const s = JSON.parse(raw); s.state.settings.pronScoring = true; localStorage.setItem("deutschpfad.store", JSON.stringify(s));
  });
  await page.goto("/#/lesson/a11-01/phrases?all");
  await script(page, "die Straße ist schön");
  await speak(page);
  await expect(card(page).locator(".pron.ok")).toBeVisible({ timeout: 15_000 });
  await expect(card(page).locator(".scoreline")).toHaveCount(0);
});

test("learners who said no are never recorded for scoring", async ({ app: page }) => {
  const posts = await fakeScoringWorker(page, "ok");
  await page.addInitScript(() => {
    const s = JSON.parse(localStorage.getItem("deutschpfad.store")!); s.state.settings.pronScoring = false; localStorage.setItem("deutschpfad.store", JSON.stringify(s));
  });
  await page.goto("/#/lesson/a11-01/phrases?all");
  await script(page, "die Straße ist schön");
  await speak(page);
  await expect(card(page).locator(".pron")).toBeVisible({ timeout: 10_000 });
  await expect(card(page).locator(".offer")).toHaveCount(0);
  expect(posts).toHaveLength(0);
});
