/** Weekly test (U3.3): from the Practice tab, questions from finished lessons only; the result is saved. */
import { expect, test } from "./fixtures";

test("weekly test: finished lessons only, result saved and shown on the Practice tab", async ({ app: page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded-test")) return;
    sessionStorage.setItem("seeded-test", "1");
    const st = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    st.state.lessons = { "a11-02": { step: 4, done: true, best: 80 }, "a11-05": { step: 4, done: true, best: 70 } };
    localStorage.setItem("deutschpfad.store", JSON.stringify(st));
  });
  await page.goto("/#/practice");
  await page.locator('a[href="#/test"]').click();
  await expect(page.locator(".exercise")).toBeVisible();
  // every question comes from a finished lesson
  const keys = await page.evaluate(() => {
    const store = (window as unknown as { __dpPractice: { getState(): { sessions: Record<string, { queue: { key: string }[] }> } } }).__dpPractice;
    return store.getState().sessions["test:weekly"].queue.map((q) => q.key);
  });
  expect(keys.length).toBeGreaterThanOrEqual(10);
  expect(keys.every((k) => /^a11-0[25]#/.test(k))).toBe(true);
  // skip through: answer each question via the "skip"/first option until done
  for (let i = 0; i < 120 && !(await page.locator(".donebox").isVisible()); i++) {
    const sheet = page.locator(".actionbar.sheet .btn.big");
    if (await sheet.isVisible().catch(() => false)) { await sheet.click(); continue; }
    await page.evaluate(() => {
      const store = (window as unknown as { __dpPractice: { getState(): { answer(k: string, ok: boolean, skipped?: boolean): void; next(k: string): void } } }).__dpPractice;
      store.getState().answer("test:weekly", true); store.getState().next("test:weekly");
    });
    await page.waitForTimeout(30);
  }
  await expect(page.locator(".donebox h2")).toBeVisible();
  await page.goto("/#/practice");
  await expect(page.locator('a[href="#/test"]')).toContainText("100");
});
