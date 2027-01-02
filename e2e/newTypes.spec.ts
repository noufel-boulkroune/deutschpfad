/**
 * The U3.2 exercise types through the real runner (390/1280 × EN/AR): dictation, minimal pairs,
 * der/die/das sorting, find the mistake, conjugation, picture, dialogue, writing (public self-check).
 * A practice session with one of each is seeded via the dev-only practice hook.
 */
import type { Page } from "@playwright/test";
import { expect, test, taught } from "./fixtures";

const QUEUE = [
  { key: "t#dict", ex: { type: "dictation", text: "Ich trinke Wasser.", explain: { en: "x", ar: "x" } } },
  { key: "t#pairs", ex: { type: "pairs", options: ["vier", "wir"], answer: 1, explain: { en: "x", ar: "x" } } },
  { key: "t#sort", ex: { type: "sort", nouns: ["der Tisch", "die Lampe", "das Buch"], explain: { en: "x", ar: "x" } } },
  { key: "t#mistake", ex: { type: "mistake", words: ["Die", "Tisch", "ist", "groß", "."], wrong: 0, fix: "Der", correct: "Der Tisch ist groß.", explain: { en: "x", ar: "x" } } },
  { key: "t#conj", ex: { type: "conjugate", verb: "lernen", rows: [{ person: "ich", form: "lerne", given: true }, { person: "du", form: "lernst" }, { person: "er / sie / es", form: "lernt", given: true }, { person: "wir", form: "lernen" }], explain: { en: "x", ar: "x" } } },
  { key: "t#pic", ex: { type: "picture", visual: { kind: "emoji", value: "☕" }, options: ["der Tee", "der Kaffee", "das Wasser"], answer: 1, explain: { en: "x", ar: "x" } } },
  { key: "t#dlg", ex: { type: "dialogue", lines: [{ speaker: "A", de: "Wie heißt du?", en: "What's your name?", ar: "ما اسمك؟" }, { speaker: "B", de: "Ich heiße Tom.", en: "My name is Tom.", ar: "اسمي توم." }, { speaker: "A", de: "Woher kommst du?", en: "Where are you from?", ar: "من أين أنت؟" }, { speaker: "B", de: "Aus Algerien.", en: "From Algeria.", ar: "من الجزائر." }], questions: [{ prompt: { en: "Name?", ar: "الاسم؟" }, options: [{ en: "Tom", ar: "توم" }, { en: "Karim", ar: "كريم" }, { en: "Anna", ar: "آنا" }], answer: 0 }], explain: { en: "x", ar: "x" } } },
  { key: "t#write", ex: { type: "write", task: { en: "Write your name.", ar: "اكتب اسمك." }, model: "Ich heiße Karim.", checklist: [{ en: "Verb second.", ar: "الفعل ثانيًا." }, { en: "Capital letters.", ar: "الحروف الكبيرة." }], explain: { en: "x", ar: "x" } } },
];

async function seed(page: Page) {
  await page.goto("/#/");
  await taught(page, "a11-25");
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as { __dpPractice?: unknown }).__dpPractice);
  await page.evaluate((queue) => {
    const store = (window as unknown as { __dpPractice: { setState(s: unknown): void } }).__dpPractice;
    store.setState({ sessions: { "a11-25": { queue, pos: 0, first: {}, retried: {}, retry: true } } });
    location.hash = "#/lesson/a11-25/practice";
  }, QUEUE);
}

const ok = async (page: Page) => {
  await expect(page.locator(".actionbar.sheet.ok")).toBeVisible();
  await page.locator(".actionbar.sheet .btn.big").click();
};

test("all eight new exercise types work, right answers count as right", async ({ app: page }, info) => {
  test.setTimeout(60_000);
  await seed(page);
  const view = page.locator(".exercise");

  await expect(view).toHaveAttribute("data-type", "dictation");
  await view.locator("input.fill").fill("ich trinke wasser");
  await page.locator(".actionbar .btn.grow").click();
  await ok(page);

  await expect(view).toHaveAttribute("data-type", "pairs");
  await view.locator(".opt", { hasText: /^wir$/ }).click();
  await ok(page);

  await expect(view).toHaveAttribute("data-type", "sort");
  // a mis-tap can be undone: Tisch into "die", tap it to take it back out
  await view.locator(".chips .wchip", { hasText: "Tisch" }).click();
  await view.locator(".sortbin.g-die .binhead").click();
  await view.locator(".sortbin.g-die button.sorted", { hasText: "Tisch" }).click();
  await expect(view.locator(".chips .wchip", { hasText: "Tisch" })).toBeVisible();
  for (const [noun, art] of [["Tisch", "der"], ["Lampe", "die"], ["Buch", "das"]]) {
    await view.locator(".chips .wchip", { hasText: noun }).click();
    await view.locator(`.sortbin.g-${art} .binhead`).click();
  }
  await page.screenshot({ path: `test-results/shots/${info.project.name}-sort.png` });
  await page.locator(".actionbar .btn.big").click();
  await ok(page);

  await expect(view).toHaveAttribute("data-type", "mistake");
  await view.locator(".wchip", { hasText: /^Die$/ }).click();
  await ok(page);

  await expect(view).toHaveAttribute("data-type", "conjugate");
  await view.locator('input[aria-label="du"]').fill("lernst");
  await view.locator('input[aria-label="wir"]').fill("lernen");
  await page.locator(".actionbar .btn.big").click();
  await ok(page);

  await expect(view).toHaveAttribute("data-type", "picture");
  await view.locator(".opt", { hasText: "der Kaffee" }).click();
  await ok(page);

  await expect(view).toHaveAttribute("data-type", "dialogue");
  await view.locator(".dq .opt").first().click();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-dialogue.png` });
  await page.locator(".actionbar .btn.grow").click();
  await ok(page);

  await expect(view).toHaveAttribute("data-type", "write");
  await view.locator("textarea").fill("Ich heiße Ben.");
  await page.locator(".actionbar .btn.grow").click(); // show the model answer
  await expect(view.locator(".writemodel")).toContainText("Ich heiße Karim.");
  await page.locator(".actionbar .btn.grow").click(); // "Yes, I did it"
  await ok(page);
  await expect(page).toHaveURL(/#\/lesson\/a11-25\/done/);
});

test("a wrong dictation shows which words were wrong", async ({ app: page }) => {
  await seed(page);
  await page.locator(".exercise input.fill").fill("ich trinken wasser");
  await page.locator(".actionbar .btn.grow").click();
  await expect(page.locator(".actionbar.sheet.no")).toBeVisible();
  await expect(page.locator(".dictmarks .dm.wrong")).toHaveText(/trinke/);
});

test("answers feed the skill log; the Journey page shows sounds to practise", async ({ app: page }) => {
  await seed(page);
  // a wrong dictation is logged for the item and the type (not as a sound mistake)
  await page.locator(".exercise input.fill").fill("ich trinken wasser");
  await page.locator(".actionbar .btn.grow").click();
  await page.locator(".actionbar.sheet .btn.big").click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  expect(saved.mistakes["t#dict"]).toMatchObject({ count: 1, streak: 0 });
  expect(saved.skills["type:dictation"]).toMatchObject({ wrong: 1 });
  expect(saved.skills["sound:w"]).toBeUndefined(); // a wrong verb ending isn't a sound mistake
  // enough answers for a weak sound → Journey lists it
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    st.state.skills["sound:w"] = { wrong: 4, right: 1, last: Date.now() };
    localStorage.setItem("deutschpfad.store", JSON.stringify(st));
  });
  await page.goto("/#/journey");
  await page.reload();
  await expect(page.locator("section.card", { hasText: /Wasser|vasser/ })).toBeVisible();
});
