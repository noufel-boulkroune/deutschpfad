/** Voice conversation (U4.2): public fallback; private copy hands-free loop with a fake Claude sample + dictation. */
import { audioLog, expect, test } from "./fixtures";

test("public site: voice conversation shows the 'practise with your AI' fallback", async ({ app: page }) => {
  await page.goto("/#/talk");
  await expect(page.locator(".askai")).toBeVisible();
  await expect(page.locator(".actionbar .btn.big")).toHaveCount(0);
});

test("private copy: teacher asks, learner answers by voice, correction read by our German voice, transcript saved", async ({ app: page }, info) => {
  await page.addInitScript(() => {
    let n = 0;
    const finals: ((e: { text: string }) => void)[] = [];
    const states: ((e: { state: string }) => void)[] = [];
    const off = <T,>(arr: T[], f: T) => () => { const i = arr.indexOf(f); if (i >= 0) arr.splice(i, 1); };
    const dictation = {
      start: async () => { setTimeout(() => { finals.slice().forEach((f) => f({ text: "Ich komme von Algerien" })); states.slice().forEach((f) => f({ state: "idle" })); }, 300); },
      stop: async () => { states.slice().forEach((f) => f({ state: "idle" })); },
      onPartial: () => () => {},
      onFinal: (f: (e: { text: string }) => void) => { finals.push(f); return off(finals, f); },
      onState: (f: (e: { state: string }) => void) => { states.push(f); return off(states, f); },
    };
    const replies = ["✔ Hallo!\n❓ Woher kommst du?", "✔ Ich komme aus Algerien.\n💬 aus + country.\n❓ Wo wohnst du?"];
    (window as unknown as { claude: unknown }).claude = {
      use: async (name: string) => {
        if (name === "sample") return async () => ({ text: replies[Math.min(n++, replies.length - 1)] });
        if (name === "dictation") return dictation;
        throw new Error("not available");
      },
    };
  });
  await page.goto("/#/talk");
  await page.locator(".actionbar .btn.big").click(); // Start talking
  await expect(page.locator(".tturn.teacher").first()).toContainText("Woher kommst du?");
  await expect(page.locator(".tturn.learner").first()).toContainText("Ich komme von Algerien", { timeout: 15_000 });
  await expect(page.locator(".tcorr").first()).toContainText("Ich komme aus Algerien.", { timeout: 15_000 });
  await page.screenshot({ path: `test-results/shots/${info.project.name}-talk.png` });
  const played = (await audioLog(page)).map((x) => x.text);
  expect(played).toContain("Woher kommst du?");
  await expect.poll(async () => (await audioLog(page)).map((x) => x.text)).toContain("Ich komme aus Algerien.");
  expect(played.some((x) => /country/.test(x))).toBe(false); // the reason line is never read aloud
  await page.locator(".actionbar .btn.ghost").click(); // End and save
  const talks = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.talks") ?? "{}").state?.talks ?? []);
  expect(talks.length).toBe(1);
  expect(talks[0].turns.some((x: { corrected?: string }) => x.corrected === "Ich komme aus Algerien.")).toBe(true);
});
