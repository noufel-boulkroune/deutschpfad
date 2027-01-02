/**
 * "Never stuck" (fix round 2026-12-27, Phase B): a first-time learner does Today's plan end to end
 * — Learn → Listen → Speak → Review → "Today done ✓" — pressing only the main (primary) button of each
 * screen and answering whatever is asked. Every screen must offer a forward action and a way back.
 */
import type { Locator, Page } from "@playwright/test";
import A1102 from "../src/content/levels/a1.1/lessons/a11-02.json" with { type: "json" };
import { expect, test } from "./fixtures";

const visible = async (l: Locator) => (await l.count()) > 0 && (await l.first().isVisible().catch(() => false)) && (await l.first().isEnabled().catch(() => false));

/** Answer an exercise / ladder card on screen (any answer: wrong ones come back, sessions are capped). */
async function answer(page: Page): Promise<boolean> {
  const ex = page.locator(".exercise");
  if (await ex.isVisible().catch(() => false)) {
    const type = await ex.getAttribute("data-type");
    if (type === "fill") { await ex.locator("input.fill").fill("x"); await page.locator(".actionbar .btn.big").click(); return true; }
    if (type === "order") { const free = ex.locator(".chips .wchip:not(.used)"); while (await free.count()) await free.first().click(); await page.locator(".actionbar .btn.grow").click(); return true; }
    if (type === "speak") { await page.locator(".barlink").click(); return true; }
  }
  const match = page.locator(".mcol");
  if (await match.first().isVisible().catch(() => false)) {
    const left = match.first().locator(".mitem:not(:disabled)");
    if (await left.count()) {
      // try each partner until the pair is accepted (a wrong pair is just undone)
      const before = await left.count();
      for (const r of await match.last().locator(".mitem:not(:disabled)").all()) {
        await left.first().click();
        await r.click();
        await page.waitForTimeout(250);
        if ((await left.count()) < before) break;
      }
      return true;
    }
  }
  const opt = page.locator(".opts .opt:enabled, .exercise .opt:enabled");
  if (await visible(opt)) { await opt.first().click(); return true; }
  return false;
}

/** The forward action of the current screen: returns a short label of what was pressed, or null. */
async function forward(page: Page): Promise<string | null> {
  const sheet = page.locator(".actionbar.sheet .btn.big");
  if (await visible(sheet)) { await sheet.first().click(); return "feedback → continue"; }
  const primary = page.locator("[data-primary]");
  if (await visible(primary)) {
    // the screen can move on by itself ("Next: …") between looking and pressing: then look again
    try { const txt = (await primary.first().innerText({ timeout: 2000 })).trim(); await primary.first().click({ timeout: 5000 }); return `primary: ${txt}`; } catch { return null; }
  }
  // listen-and-say step: say the sentence (start and stop the mic, as a learner does)
  const sayMic = page.locator(".say .actionbar .saymic .micbtn2");
  if (await visible(sayMic)) {
    const say = (await page.locator(".say-de b").innerText()).trim();
    await page.evaluate((t) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 200, type: "final", text: t }]] }; }, say);
    await sayMic.click();
    await page.waitForTimeout(500);
    await sayMic.click();
    await page.waitForTimeout(500);
    return "say sentence";
  }
  // speaking drill: the fake recogniser says the target sentence, then the mic (main button) is tapped
  const target = page.locator(".pron-target b");
  if (await target.isVisible().catch(() => false)) {
    // tests run with the automatic mic off: stop it once the words are in
    const on = page.locator(".actionbar .btn.big.grow[aria-pressed=true]");
    if (await visible(on)) { await page.waitForTimeout(700); await on.first().click(); return "stop mic"; }
    if (await page.locator(".actionbar .btn.big.grow:disabled").first().isVisible().catch(() => false)) return null;
    const main = page.locator(".actionbar .btn.big.grow:enabled");
    if (await visible(main)) {
      const say = (await target.innerText()).trim();
      await page.evaluate((t) => { (window as unknown as { __srScript: unknown }).__srScript = { sessions: [[{ at: 300, type: "final", text: t }]] }; }, say);
      await main.first().click();
      return "speak";
    }
  }
  // Listen page: its main button (the remembered mode) starts the dialogue
  const listen = page.locator("[data-listen].grow");
  if (await visible(listen)) { await listen.first().click(); return "listen"; }
  if (await page.locator(".playerbar [data-player=toggle][aria-label=Pause], .playerbar [data-player=toggle][aria-label='إيقاف مؤقت']").first().isVisible().catch(() => false)) return null; // playing: wait
  if (await answer(page)) return "answer";
  const main = page.locator(".actionbar .btn.big.grow:enabled, .actionbar .btn.big:not(.ghost):enabled");
  if (await visible(main)) { const txt = (await main.first().innerText()).trim(); await main.first().click(); return `main: ${txt}`; }
  return null;
}

test("first visit: Today's plan end to end with only the main button; never a screen without a next action", async ({ app: page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    // a short first block (2 new words) keeps the walk quick; everything else is a first visit
    const raw = localStorage.getItem("deutschpfad.store");
    if (!raw || sessionStorage.getItem("dp.e2e.guided")) return;
    sessionStorage.setItem("dp.e2e.guided", "1");
    const st = JSON.parse(raw);
    st.state.settings = { ...st.state.settings, newWords: 2 };
    localStorage.setItem("deutschpfad.store", JSON.stringify(st));
  });
  await page.goto("/#/");
  await expect(page.locator(".hero-card [data-primary]")).toHaveCount(1);
  const visited = new Set<string>();
  const log: string[] = [];
  test.info().attach("walk", { body: "", contentType: "text/plain" }).catch(() => {});
  let idle = 0;
  for (let i = 0; i < 400; i++) {
    const url = new URL(page.url()).hash.split("?")[0];
    visited.add(url.replace(/\/(s\d+|g\d+|rev|x\d)$/, "/:unit"));
    if (await page.locator("[data-done=today], [data-done=todayDone]").first().isVisible().catch(() => false)) {
      await page.waitForTimeout(400); // the screen settled (not a page that is just being left)
      if (await page.locator("[data-done=today], [data-done=todayDone]").first().isVisible().catch(() => false)) { log.push(`${new URL(page.url()).hash} DONE`); break; }
    }
    // a way back on every screen (Back link, or the tab bar on Today)
    if (url !== "#/") expect(await page.locator(".backbtn").first().isVisible(), `no way back on ${url}`).toBe(true);
    const did = await forward(page);
    if (did) { log.push(`${url} ${did}`); idle = 0; await page.waitForTimeout(did.startsWith("primary") ? 400 : 80); continue; }
    // nothing to press: only OK while audio plays (Listen) — give it time, then fail
    idle++;
    expect(idle, `stuck on ${url}: no next action`).toBeLessThan(120);
    await page.waitForTimeout(150);
  }
  if (!(await page.locator("[data-done=today], [data-done=todayDone]").first().isVisible().catch(() => false))) console.log(log.join("\n"));
  await expect(page.locator("[data-done=today], [data-done=todayDone]").first()).toBeVisible();
  // the plan was walked in order through its own pages
  // saying the sentences on the path already counts as today's Speak step, so the drills page is not forced
  for (const u of ["#/continue", "#/listen/:unit"]) expect([...visited], u).toContain(u);
  // and Today agrees: "Today done ✓" with "Do one more block"
  await page.goto("/#/");
  await expect(page.locator(".hero-card[data-done=today]")).toBeVisible();
  await expect(page.locator(".hero-card [data-primary]")).toHaveAttribute("href", "#/continue");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  expect(Object.values(saved.units as Record<string, { listened?: number }>).some((u) => (u.listened ?? 0) > 0)).toBe(true);
});

test("Learn opens the current Stunde (no second list on top); its next lesson is one tap away", async ({ app: page }) => {
  await page.goto("/#/course");
  await expect(page.locator(".stundemap")).toHaveCount(0); // the finish cards keep "Where am I?"; Learn doesn't repeat it
  await expect(page.locator(".unit.current details[open]")).toHaveCount(1);
  await page.locator(".unit.current .lesson.next").click();
  await expect(page).toHaveURL(/#\/lesson\//);
});

test("practice set 1 → 2 of the same lesson: 'Next: …' goes on by itself; 'Stay here' shows the completion card", async ({ app: page }) => {
  // Stunde 1 (a11-02): everything before it skipped, its words + phrases met, phrases and grammar done → practice set 1 of 2
  await page.addInitScript((l) => {
    if (sessionStorage.getItem("dp.e2e.auto")) return;
    sessionStorage.setItem("dp.e2e.auto", "1");
    const now = Date.now(), later = now + 7 * 864e5;
    const st = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    const before = ["a11-00", "a11-g01", "a11-01"];
    st.state.lessons = Object.fromEntries(before.map((id) => [id, { step: 0, done: false, best: 0, skipped: now, updatedAt: now }]));
    const parts = Math.ceil(l.phrases.length / 3);
    st.state.lessons["a11-02"] = { step: 0, done: false, best: 0, updatedAt: now, check: { score: 0, at: now }, blocks: [...Array.from({ length: parts }, (_, k) => `phrases:${k}`), "grammar"] };
    const card = { stability: 3, stabilityFast: 0, difficulty: 5, state: 2, scheduleStatus: "review", due: later, lastReview: now, reps: 1, lapses: 0, scheduledDays: 7, learningStep: 0, stage: 1, updatedAt: now };
    st.state.cards = Object.fromEntries([...l.words, ...l.phrases].flatMap((de) => [`w:${de}`, `p:${de}`]).map((id) => [id, card])); // a text is a word or a phrase card, whichever lesson had it first
    localStorage.setItem("deutschpfad.store", JSON.stringify(st));
  }, { words: A1102.words.map((w) => w.de), phrases: A1102.phrases.map((p) => p.de) });
  await page.goto("/#/continue");
  await expect(page.locator(".exercise")).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await page.locator(".autonext").isVisible().catch(() => false)) break;
    const sheet = page.locator(".actionbar.sheet .btn.big");
    if (await visible(sheet)) { await sheet.click(); continue; }
    if (!(await answer(page))) await page.waitForTimeout(150);
  }
  await expect(page.locator(".autonext")).toBeVisible();
  await expect(page.locator(".autonext .upnext")).toContainText(/2/); // practice 2 of 2
  await page.locator("[data-stay]").click();
  await expect(page.locator(".blockdone")).toBeVisible();
  await expect(page.locator("[data-primary]")).toHaveCount(1);
  await expect(page.locator(".actionbar a.btn.ghost[href='#/']")).toBeVisible(); // Back to Today
});

test("'Next: …' goes on by itself after 2 s", async ({ app: page }) => {
  await page.addInitScript((l) => {
    if (sessionStorage.getItem("dp.e2e.auto2")) return;
    sessionStorage.setItem("dp.e2e.auto2", "1");
    const now = Date.now(), later = now + 7 * 864e5;
    const st = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    const before = ["a11-00", "a11-g01", "a11-01"];
    st.state.lessons = Object.fromEntries(before.map((id) => [id, { step: 0, done: false, best: 0, skipped: now, updatedAt: now }]));
    st.state.lessons["a11-02"] = { step: 0, done: false, best: 0, updatedAt: now, check: { score: 0, at: now }, blocks: [...Array.from({ length: Math.ceil(l.phrases.length / 3) }, (_, k) => `phrases:${k}`), "grammar"] };
    const card = { stability: 3, stabilityFast: 0, difficulty: 5, state: 2, scheduleStatus: "review", due: later, lastReview: now, reps: 1, lapses: 0, scheduledDays: 7, learningStep: 0, stage: 1, updatedAt: now };
    st.state.cards = Object.fromEntries([...l.words, ...l.phrases].flatMap((de) => [`w:${de}`, `p:${de}`]).map((id) => [id, card])); // a text is a word or a phrase card, whichever lesson had it first
    st.state.packs = { "pack-classroom": { done: true } }; // the extra pack after Lektion 1 is already done
    localStorage.setItem("deutschpfad.store", JSON.stringify(st));
  }, { words: A1102.words.map((w) => w.de), phrases: A1102.phrases.map((p) => p.de) });
  await page.goto("/#/continue");
  for (let i = 0; i < 60; i++) {
    if (await page.locator(".autonext").isVisible().catch(() => false)) break;
    const sheet = page.locator(".actionbar.sheet .btn.big");
    if (await visible(sheet)) { await sheet.click(); continue; }
    if (!(await answer(page))) await page.waitForTimeout(150);
  }
  await expect(page.locator(".autonext")).toBeVisible();
  await expect(page.locator(".exercise")).toBeVisible({ timeout: 4000 }); // practice set 2 started by itself
  await expect(page.locator(".autonext")).toHaveCount(0);
  // finishing set 2 finishes the lesson, and with it Stunde 1: celebration, what's left in it, "Start Stunde 2"
  for (let i = 0; i < 80; i++) {
    if (await page.locator(".blockdone").isVisible().catch(() => false)) break;
    const sheet = page.locator(".actionbar.sheet .btn.big");
    if (await visible(sheet)) { await sheet.click(); continue; }
    if (!(await answer(page))) await page.waitForTimeout(150);
  }
  const card = page.locator(".blockdone[data-done=unitDone]");
  await expect(card).toBeVisible();
  await expect(card.locator(".leftovers a[href='#/listen/s1']")).toBeVisible(); // dialogue not heard yet: one tap away
  await expect(page.locator("[data-primary]")).toHaveText(/Stunde 2/);
  await expect(page.locator(".stundemap")).toBeVisible();
  // and it really opens Stunde 2 (its first lesson starts with "Can I do this?")
  await page.locator("[data-primary]").click();
  await expect(page.locator(".checkask")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  expect(saved.lessons["a11-02"].done).toBe(true);
  await expect(page.locator(".checkask h2")).toContainText("Zahlen");
});
