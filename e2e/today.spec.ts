/** Phase 3 (2026-12-29): the optional daily goal ring and "Welcome back" on Today. */
import { expect, test } from "./fixtures";

test("daily goal: off by default; set in Settings → a calm ring on Today", async ({ app: page }) => {
  await page.goto("/#/");
  await expect(page.locator(".hero-card")).toBeVisible();
  await expect(page.locator(".goalring")).toHaveCount(0);
  await page.goto("/#/me/settings");
  await page.locator('[role=radiogroup] .chip', { hasText: /^10 (min|د)$/ }).click();
  await page.goto("/#/");
  await expect(page.locator(".goalring")).toBeVisible();
  await expect(page.locator(".goalring")).toContainText("0/10");
  await expect(page.locator(".goalring")).toHaveAttribute("href", "#/me/settings");
});

test("back after a week: a short review comes first, and it can be skipped", async ({ app: page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("wb")) return;
    sessionStorage.setItem("wb", "1");
    const d = new Date(Date.now() - 7 * 864e5);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const st = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    const now = Date.now();
    const card = { stability: 1, stabilityFast: 0, difficulty: 5, state: 2, scheduleStatus: "review", due: now - 864e5, lastReview: now - 8 * 864e5, reps: 1, lapses: 0, scheduledDays: 1, learningStep: 0, stage: 2, updatedAt: now };
    st.state.cards = { "w:Hallo!": card, "w:Tschüss!": card, "w:Danke!": card };
    st.state.days = { [key]: { blocks: 2, answers: 10, correct: 8, newCards: 3, seconds: 600 } };
    localStorage.setItem("deutschpfad.store", JSON.stringify(st));
  });
  await page.goto("/#/");
  const hero = page.locator('.hero-card[data-step="welcomeback"]');
  await expect(hero).toBeVisible();
  await expect(hero.locator("[data-primary]")).toHaveAttribute("href", "#/practice/review");
  await hero.locator(".herolink").click();
  await expect(page).toHaveURL(/#\/continue$/);
});
