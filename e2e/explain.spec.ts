/** "Explain this" (U2.2): static explanation + AskAI buttons on the public site; a grounded AI answer with follow-ups when Claude is available. */
import { expect, test, taught } from "./fixtures";

test("public: a word's explanation shows meaning, example and the 'ask your AI' buttons", async ({ app: page }, info) => {
  await page.goto("/#/lesson/a11-25/words");
  await page.locator(".wordcell .explainbtn").first().click();
  const dlg = page.locator(".dialog");
  await expect(dlg.locator(".explain-de b")).toHaveText("haben");
  await expect(dlg.locator(".explain-ai .btn", { hasText: "ChatGPT" })).toBeVisible();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-explain-public.png` });
  await dlg.locator(".link").click();
  await expect(dlg).toHaveCount(0);
  // grammar boxes and phrases have the button too
  await page.goto("/#/lesson/a11-25/grammar");
  await page.locator(".grammar-head .explainbtn").first().click();
  await expect(page.locator(".dialog .explain-static")).toContainText("Akkusativ");
});

test("private copy: Claude explains, grounded in the lesson, and answers a follow-up", async ({ app: page, lang }) => {
  await page.addInitScript(() => {
    const calls: unknown[] = [];
    (window as unknown as { __explainCalls: unknown[] }).__explainCalls = calls;
    (window as unknown as { claude: unknown }).claude = {
      use: async (name: string) => {
        if (name !== "sample") throw new Error("not available");
        return async (msgs: { role: string; content: string }[], opts?: { onText?: (e: { text: string }) => void }) => {
          calls.push(msgs);
          const reply = msgs.length > 3 ? "Follow-up: einen ist Akkusativ." : "Der Schlüssel ist ein der-Wort.";
          opts?.onText?.({ text: reply.slice(0, 5) });
          return { text: reply };
        };
      },
    };
  });
  await page.goto("/#/lesson/a11-25/words");
  await page.locator(".wordcell", { hasText: "der Schlüssel" }).locator(".explainbtn").click();
  const dlg = page.locator(".dialog");
  await expect(dlg.locator(".explain-msg.assistant")).toHaveText("Der Schlüssel ist ein der-Wort.");
  const first = await page.evaluate(() => (window as unknown as { __explainCalls: { content: string }[][] }).__explainCalls[0]);
  expect(first[0].content).toContain(lang === "ar" ? "لا تخترع" : "Never invent a rule");
  expect(first[0].content).toContain("Akkusativ"); // the lesson's grammar is passed along
  await dlg.locator(".explain-ask input").fill("Warum einen?");
  await dlg.locator(".explain-ask button[type=submit]").click();
  await expect(dlg.locator(".explain-msg.user")).toHaveText("Warum einen?");
  await expect(dlg.locator(".explain-msg.assistant").last()).toHaveText("Follow-up: einen ist Akkusativ.");
});

test("wrong answer → Explain: shows why; Enter inside the dialog doesn't skip the exercise", async ({ app: page, lang }) => {
  await page.goto("/#/");
  await taught(page, "a11-25");
  await page.reload();
  await page.goto("/#/lesson/a11-25/practice");
  await expect(page.locator(".exercise")).toBeVisible();
  // The first exercise is a listening one: pick an option that is NOT the answer (read from the dev hook).
  const wrong = await page.evaluate((l) => {
    const store = (window as unknown as { __dpPractice: { getState(): { sessions: Record<string, { queue: { ex: { options: { en: string; ar: string }[]; answer: number } }[]; pos: number }> } } }).__dpPractice;
    const s = Object.values(store.getState().sessions)[0];
    const ex = s.queue[s.pos].ex;
    return ex.options.map((o) => o[l as "en" | "ar"]).find((_, i) => i !== ex.answer)!;
  }, lang);
  await page.locator(".exercise .opt", { hasText: wrong }).first().click();
  await page.locator(".actionbar .explainbtn").click();
  const dlg = page.locator(".dialog");
  await expect(dlg.locator(".explain-static")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(dlg).toBeVisible(); // still open, the exercise didn't move on
  await dlg.locator(".link").click();
  await expect(page.locator(".actionbar.sheet")).toBeVisible(); // feedback still there
});
