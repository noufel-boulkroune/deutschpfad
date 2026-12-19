/**
 * Learning ladder (owner's decision 2026-12-18): a brand-new learner SEES + HEARS new words first,
 * recognises them, and is never asked to produce German from the meaning on day 1.
 */
import type { Page } from "@playwright/test";
import vocab from "../src/content/levels/a1.1/vocabulary.json" with { type: "json" };
import { audioLog, expect, test, type Lang } from "./fixtures";

const COLOURS = vocab.topics.find((t) => t.id === "colors")!.words;
const byDe = new Map(COLOURS.map((w) => [w.de, w]));
const RECALL = /How do you say this in German|كيف تقول/;

async function freshLearner(page: Page, lang: Lang, extra: Record<string, unknown> = {}) {
  await page.addInitScript(([l, x]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: l, welcomed: true, newPerDayChosen: true, sfx: false, newPerDay: 5 }, ...x }, version: 3 }));
  }, [lang, extra] as const);
}

type Kind = "meet" | "listen" | "read" | "chooseDe" | "build" | "match" | "done" | "between";
async function kindOf(page: Page): Promise<Kind> {
  await expect(page.locator(".flashcard, .card.empty").first()).toBeVisible();
  if (await page.locator(".card.empty").isVisible()) return (await page.locator(".card.empty .confetti + h2").textContent())?.match(/Great|رائع/) ? "between" : "done";
  const cls = (await page.locator(".flashcard").getAttribute("class")) ?? "";
  for (const k of ["meet", "listen", "read", "chooseDe", "build"] as const) if (cls.split(" ").includes(k)) return k;
  if (cls.includes("matchgame")) return "match";
  throw new Error("unknown card: " + cls);
}

const meaningOf = (de: string, lang: Lang) => byDe.get(de)![lang];

/** Answer the current card. Returns what it was and which word. */
async function step(page: Page, lang: Lang, opts: { wrong?: boolean; logBefore?: number } = {}): Promise<{ kind: Kind; de?: string }> {
  const kind = await kindOf(page);
  expect(await page.locator(".flashcard .instr, .fc-m").allTextContents()).not.toContain(expect.stringMatching(RECALL));
  if (kind === "meet") {
    const de = (await page.locator(".flashcard.meet .fc-de").innerText()).trim();
    await page.waitForTimeout(300);
    await page.evaluate(() => { (window as unknown as { __dpAudioLog: unknown[] }).__dpAudioLog.length = 0; });
    await page.locator(".actionbar .btn.big").click();
    return { kind, de };
  }
  if (kind === "match") {
    const left = page.locator(".match .mcol").first().locator(".mitem");
    for (let i = 0; i < (await left.count()); i++) {
      const de = (await left.nth(i).innerText()).trim();
      await left.nth(i).click();
      await page.locator(".match .mcol").last().locator(".mitem:not(:disabled)", { hasText: meaningOf(de, lang) }).click();
    }
    await expect(page.locator(".actionbar .fbhead")).toContainText(/\d/);
    await page.locator(".actionbar .btn.big").click();
    return { kind };
  }
  if (kind === "build") throw new Error("BUILD must not appear on day 1");
  let de: string;
  if (kind === "listen") {
    // the word this card plays by itself (nothing else may play over it)
    await expect.poll(async () => (await audioLog(page)).length).toBeGreaterThan(opts.logBefore ?? 0);
    await page.waitForTimeout(500);
    const heard = [...new Set((await audioLog(page)).map((a) => a.text))];
    expect(heard, "only this card's word plays").toHaveLength(1);
    de = heard[0];
    await expect(page.locator(".flashcard .fc-de")).toHaveCount(0); // no text: listen only
  } else if (kind === "read") {
    de = (await page.locator(".flashcard .fc-de").innerText()).trim();
  } else {
    const m = (await page.locator(".flashcard .fc-m.big").innerText()).trim();
    de = COLOURS.find((w) => w[lang] === m)!.de;
  }
  const right = kind === "chooseDe" ? de : meaningOf(de, lang);
  const opts$ = page.locator(".opts .opt");
  const texts = (await opts$.allInnerTexts()).map((x) => x.replace(/^\d\s*/, "").trim());
  const idx = opts.wrong ? texts.findIndex((x) => x !== right) : texts.findIndex((x) => x === right);
  await opts$.nth(idx).click();
  await page.waitForTimeout(450); // the German plays after the answer
  await page.evaluate(() => { (window as unknown as { __dpAudioLog: unknown[] }).__dpAudioLog.length = 0; });
  await page.locator(".actionbar .btn.big").click();
  return { kind, de };
}

test("new learner: colours batch, heard first, recognised, never recalled on day 1; a mistake brings MEET back", async ({ app: page, lang }) => {
  test.setTimeout(120_000);
  await freshLearner(page, lang);
  await page.goto("/#/practice");

  // 1) MEET: each colour is seen with its swatch and heard normal, then slow
  const met: string[] = [];
  for (let k = 0; k < 5; k++) {
    await expect(page.locator(".flashcard.meet")).toBeVisible();
    await expect(page.locator(".flashcard.meet .visual.swatch")).toBeVisible();
    const de = (await page.locator(".flashcard.meet .fc-de").innerText()).trim();
    expect(byDe.has(de), `${de} is a colour (one topic)`).toBe(true);
    await expect.poll(async () => (await audioLog(page)).filter((a) => a.text === de).map((a) => a.slow)).toEqual([false, true]);
    if (k === 0) await page.screenshot({ path: `test-results/shots/${test.info().project.name}-meet.png` });
    met.push((await step(page, lang)).de!);
  }
  expect(new Set(met).size).toBe(5);

  // 2) rounds: listen → read → choose German; one deliberate mistake on the first READ card
  const seen: { kind: Kind; de?: string }[] = [];
  let mistake: string | undefined;
  for (let n = 0; n < 60; n++) {
    const kind = await kindOf(page);
    if (kind === "done" || kind === "between") break;
    if (["listen", "read", "chooseDe", "match"].includes(kind) && !seen.some((x) => x.kind === kind)) await page.screenshot({ path: `test-results/shots/${test.info().project.name}-${kind}.png` });
    const wrong = kind === "read" && !mistake;
    const r = await step(page, lang, { wrong });
    if (wrong) {
      mistake = r.de;
      // the MEET card for that word comes right back
      await expect(page.locator(".flashcard.meet")).toBeVisible();
      await expect(page.locator(".flashcard.meet .badge")).toHaveText(lang === "ar" ? "استمع مرة أخرى" : "Listen again");
      await expect(page.locator(".flashcard.meet .fc-de")).toContainText(mistake!);
    }
    seen.push(r);
  }
  const kinds = seen.map((s) => s.kind);
  expect(kinds).toContain("listen");
  expect(kinds).toContain("read");
  expect(kinds).toContain("chooseDe");
  expect(kinds.at(-1)).toBe("match");
  expect(kinds).not.toContain("build");
  // the mistaken word was retried later (after its MEET card), not only met again
  const k = seen.findIndex((s) => s.de === mistake && s.kind === "meet");
  expect(seen.slice(k + 1).some((s) => s.de === mistake && s.kind !== "meet")).toBe(true);

  // 3) done for today: nothing "to repeat", and Home agrees
  await expect(page.locator(".card.empty h2")).toBeVisible();
  await expect(page.locator(".pill b").nth(1)).toHaveText("0");
  await expect(page.locator(".tab .dot")).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state.cards);
  for (const de of met) expect(saved["w:" + de].stage, de).toBe(4);
});

test("progress from before the ladder: stages migrated, reviews start at the card's stage, Home and Daily words agree", async ({ app: page, lang }) => {
  const day = 864e5, now = Date.now();
  const card = (reps: number, lapses: number, due: number) => ({ stability: 3, stabilityFast: 3, difficulty: 5, state: 2, scheduleStatus: "review", due, lastReview: now - 4 * day, reps, lapses, scheduledDays: 3, learningStep: 0 });
  await page.addInitScript(([l, c]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: l, welcomed: true, newPerDayChosen: true, sfx: false, newPerDay: 0 }, cards: c }, version: 2 }));
  }, [lang, { "w:rot": card(3, 0, now - day), "w:blau": card(1, 0, now - day), "w:grün": card(2, 0, now + 5 * day) }] as const);
  await page.goto("/#/");
  await expect(page.locator(".hero-card")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!));
  expect(saved.version).toBe(3);
  expect(saved.state.cards["w:rot"]).toMatchObject({ stage: 3, due: now - day });
  expect(saved.state.cards["w:blau"].stage).toBe(1);
  expect(saved.state.cards["w:grün"]).toMatchObject({ stage: 3, due: now + 5 * day });
  // Home's badge and Daily words count the same two words
  await expect(page.locator(".tab .dot")).toHaveText("2");
  await page.goto("/#/practice");
  await expect(page.locator(".pill b").nth(1)).toHaveText("2");
  // reviews use the current stage: blau (stage 1) is a LISTEN card, rot (stage 3) a CHOOSE-GERMAN card — never recall
  const kinds = [await kindOf(page)];
  await step(page, lang);
  kinds.push(await kindOf(page));
  expect(kinds.sort()).toEqual(["chooseDe", "listen"]);
});
