/**
 * Flexible pace (2026-12-24): the Continue path, the topic check, the optional plan, a class
 * video kept on this device only, and the optional AI tutor with the learner's own key
 * (session-only by default, sent only to that provider). Phone + desktop, English + Arabic.
 */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Answer whatever exercise is on screen (right or wrong), then continue, until `done()` is true. */
async function playExercises(page: Page, done: () => Promise<boolean>) {
  for (let i = 0; i < 60; i++) {
    if (await done()) return;
    const sheet = page.locator(".actionbar.sheet .btn.big");
    if (await sheet.isVisible().catch(() => false)) { await sheet.click(); continue; }
    const ex = page.locator(".exercise");
    if (!(await ex.isVisible().catch(() => false))) { await page.waitForTimeout(150); continue; }
    const type = await ex.getAttribute("data-type");
    if (type === "choice" || type === "listen") await ex.locator(".opt").first().click();
    else if (type === "fill") { await ex.locator("input.fill").fill("x"); await page.locator(".actionbar .btn.big").click(); }
    else if (type === "order") {
      const free = ex.locator(".chips .wchip:not(.used)");
      while (await free.count()) await free.first().click();
      await page.locator(".actionbar .btn.grow").click();
    } else if (type === "match") {
      const left = ex.locator(".mcol").first().locator(".mitem");
      for (let k = 0; k < (await left.count()); k++) {
        if (await left.nth(k).isDisabled()) continue;
        for (const r of await ex.locator(".mcol").last().locator(".mitem:not(:disabled)").all()) { await left.nth(k).click(); await r.click(); if (await left.nth(k).isDisabled()) break; }
      }
    } else if (type === "speak") await page.locator(".barlink").click(); // "I can't speak now"
    await page.waitForTimeout(60);
  }
  throw new Error("exercises did not finish");
}

test("Home has one big Continue; orphaned and unreviewed cards never freeze anything", async ({ app: page, lang }) => {
  await page.addInitScript((l) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    const day = 864e5, now = Date.now();
    const card = (reps: number) => ({ stability: reps ? 2 : 0, stabilityFast: 0, difficulty: 5, state: reps ? 2 : 0, scheduleStatus: reps ? "review" : "new", due: now - day, lastReview: reps ? now - 3 * day : null, reps, lapses: 0, scheduledDays: reps ? 2 : 0, learningStep: 0 });
    const cards = { "w:Gibtesnichtmehr": card(3), "p:Auch weg.": card(2), "w:Hallo": card(0), "w:Tschüss": card(0) };
    localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: l, welcomed: true, sfx: false }, cards }, version: 2 }));
  }, lang);
  await page.goto("/#/");
  await expect(page.locator(".hero-card .btn.big")).toHaveCount(1);
  await expect(page.locator(".tab .dot")).toHaveCount(0); // no "pile of reviews" badge
  // Nothing met yet: "Repeat words" goes straight to the path (the first topic's check)
  await page.goto("/#/practice/review");
  await expect(page).toHaveURL(/#\/continue/);
  await expect(page.locator(".checkask")).toBeVisible();
});

test("'Can I do this?': taking the check shows a result, then the path goes on", async ({ app: page }) => {
  test.setTimeout(90_000);
  await page.goto("/#/continue");
  await page.locator(".actionbar .btn.ghost").click(); // Check (1 min)
  await expect(page.locator(".exercise")).toBeVisible();
  await playExercises(page, () => page.locator(".checkres").isVisible());
  await expect(page.locator(".checkres h2")).toBeVisible();
  await page.locator(".actionbar .btn.big").click();
  await expect(page.locator(".flashcard, .lt-title, .checkask").first()).toBeVisible(); // straight on to the next step (a passed check skips the topic → the next topic's check)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  expect(saved.lessons["a11-00"].check).toMatchObject({ score: expect.any(Number) }); // the path starts with Stunde 0 (Grundlagen is optional)
  expect(Object.keys(saved.mistakes)).toEqual([]); // check answers never count as "missed exercises"
});

test("optional plan → estimated finish date on Me → My progress; removable", async ({ app: page }) => {
  await page.goto("/#/plan");
  await page.locator(".planedit fieldset").last().locator(".chip").nth(3).click(); // 20 min
  await expect(page.locator(".planest b")).toContainText(/20\d\d/);
  await page.locator(".planedit .btn.big").click();
  await expect(page).toHaveURL(/#\/me\/progress$/);
  await expect(page.locator(".planline b")).toContainText(/20\d\d/);
  await page.goto("/#/plan");
  await page.locator("main button.link").click(); // Remove my plan
  await page.goto("/#/me/progress");
  await expect(page.locator(".planline b")).not.toContainText(/20\d\d/);
});

test("own class video: attached by link on this device only — never in progress or exports", async ({ app: page }) => {
  await page.goto("/#/session/s3"); // Stunde 3 has no class recording
  await page.locator(".attachvideo input[type=url]").fill("https://www.youtube.com/watch?v=abcDEF12345");
  await page.locator(".attachvideo .addlink button").click();
  await expect(page.locator(".videothumb")).toBeVisible();
  // remember where I stopped (embedded players can't tell us)
  await page.locator(".stoppedat input").fill("1:15");
  await page.locator(".stoppedat button").click();
  await expect(page.locator(".videothumb small")).toContainText("1:15");
  const stores = await page.evaluate(() => ({ progress: localStorage.getItem("deutschpfad.store") ?? "", device: localStorage.getItem("deutschpfad.device") ?? "" }));
  expect(stores.device).toContain("abcDEF12345");
  expect(stores.progress).not.toContain("abcDEF12345");
  // the export file is made from the progress store only
  await page.goto("/#/settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("main button", { hasText: /Export|تصدير/ }).click()]);
  const text = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8"));
  expect(JSON.parse(text).app).toBe("deutschpfad");
  expect(text).not.toContain("abcDEF12345");
});

test("AI tutor with your own Claude key: session-only by default, sent only to Anthropic, deletable", async ({ app: page }) => {
  test.setTimeout(60_000);
  const key = "sk-ant-api03-" + "x".repeat(40); // fake
  const hostsWithKey = new Set<string>();
  let sent: { headers: Record<string, string>; body: { model: string; system: string } } | null = null;
  page.on("request", async (r) => { if (JSON.stringify(await r.allHeaders()).includes(key) || (r.postData() ?? "").includes(key)) hostsWithKey.add(new URL(r.url()).host); });
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
  await page.route("https://api.anthropic.com/**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (req.url().includes("/v1/models")) {
      return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ data: [{ type: "model", id: "claude-haiku-5-5", display_name: "Haiku", created_at: "2026-11-01T00:00:00Z" }, { type: "model", id: "claude-opus-5-6", display_name: "Opus", created_at: "2026-11-01T00:00:00Z" }], has_more: false, first_id: "claude-haiku-5-5", last_id: "claude-opus-5-6" }) });
    }
    sent = { headers: await req.allHeaders(), body: req.postDataJSON() };
    const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
    const body = [
      ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } }),
      ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
      ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: "Hallo! Ich bin Frau Lehmann.\n" } }),
      ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: "> Wie heißt du?" } }),
      ev("content_block_stop", { index: 0 }),
      ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 12 } }),
      ev("message_stop", {}),
    ].join("");
    return route.fulfill({ status: 200, headers: { ...cors, "Content-Type": "text/event-stream" }, body });
  });

  // No key yet: the tutor isn't offered in Practice, the site works without AI
  await page.goto("/#/practice");
  await expect(page.locator('.menu a[href="#/tutor"]')).toHaveCount(0);
  await page.goto("/#/settings/ai"); // old link → Me → AI tutor
  await expect(page).toHaveURL(/#\/me\/ai$/);
  await expect(page.locator(".billing")).toBeVisible(); // billed separately + spending limit
  await page.locator("input[type=password]").fill(key);
  await page.locator("form.form .btn").click();
  await expect(page.locator('main p[role="status"]')).toContainText(/works|يعمل/);
  // Kept for this session only (not remembered), never in the progress data
  const where = await page.evaluate((k) => ({ session: JSON.stringify(sessionStorage).includes(k), local: JSON.stringify(localStorage).includes(k) }), key);
  expect(where).toEqual({ session: true, local: false });
  await expect(page.locator("select[aria-label]")).toHaveValue("claude-opus-5-6"); // picked from the account's models

  // Chat: knows the lesson, streams the reply as plain text
  await page.goto("/#/practice");
  await page.locator('.menu a[href="#/tutor"]').click();
  await page.locator(".modes .mode").first().click();
  await expect(page.locator(".msg.bot .de-line")).toContainText("Wie heißt du?");
  expect(sent!.headers.authorization ?? `Bearer ${sent!.headers["x-api-key"]}`).toBe(`Bearer ${key}`); // the current SDK sends the key as a bearer token
  expect(sent!.headers["anthropic-dangerous-direct-browser-access"]).toBe("true");
  expect(sent!.body.model).toBe("claude-opus-5-6");
  expect(sent!.body.system).toContain("Frau Lehmann");
  expect(sent!.body.system).toContain("Current lesson");
  expect([...hostsWithKey]).toEqual(["api.anthropic.com"]);

  // Delete the key: gone everywhere, the tutor isn't offered again
  await page.goto("/#/me/ai");
  await page.locator("main .btn.bad").click();
  expect(await page.evaluate((k) => JSON.stringify(sessionStorage).includes(k) || JSON.stringify(localStorage).includes(k), key)).toBe(false);
  await page.goto("/#/practice");
  await expect(page.locator('.menu a[href="#/tutor"]')).toHaveCount(0);
});

test("extra packs: W vs V — hear the pairs first, then practise; the pack is marked done", async ({ app: page }) => {
  test.setTimeout(90_000);
  await page.goto("/#/practice");
  await page.locator('a[href="#/practice/pack/pack-wv"]').click();
  await expect(page.locator(".word").first()).toBeVisible(); // see + hear before any question
  await page.locator(".word").first().click();
  await page.locator(".actionbar .btn.big").click();
  await playExercises(page, () => page.locator(".blockdone").isVisible());
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  expect(saved.packs["pack-wv"].done).toBe(true);
});
