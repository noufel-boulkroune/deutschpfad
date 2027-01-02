import { expect, test } from "./fixtures";

test("hands-free: hear, say, feedback, then the next sentence by voice", async ({ app: page }) => {
  await page.goto("/#/");
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    s.state.lessons = { "a11-02": { step: 4, done: true, best: 90, updatedAt: Date.now() } };
    localStorage.setItem("deutschpfad.store", JSON.stringify(s));
  });
  await page.reload();
  await page.goto("/#/handsfree");
  const sentence = page.locator(".checkres h2");
  const first = (await sentence.textContent())!;
  await page.evaluate((text) => {
    (window as unknown as { __srScript: unknown }).__srScript = { sessions: [
      [{ at: 100, type: "final", text }],
      [{ at: 100, type: "final", text: "weiter" }],
      [{ at: 100, type: "final", text: "stopp" }],
    ] };
  }, first);
  await page.locator(".actionbar button").click();
  await expect(sentence).not.toHaveText(first, { timeout: 30_000 });
  await expect(page.locator(".checkres [role=status]")).toHaveText(/Stopped|توقّف/, { timeout: 30_000 });
});
