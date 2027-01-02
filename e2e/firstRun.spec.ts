/**
 * First visit (Phase 2, 2026-12-28): full screen, one question per screen, no sign-in wall, no pop-ups.
 * (The account offer after the first block is covered in e2e/journey.spec.ts.)
 */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** A brand-new visitor: no progress, no account choice yet (first load only). */
const newVisitor = (page: Page) => page.addInitScript(() => {
  if (sessionStorage.getItem("fresh-first")) return;
  sessionStorage.setItem("fresh-first", "1");
  localStorage.removeItem("dp.authGate");
  localStorage.removeItem("deutschpfad.store");
});

test("a new visitor sees the welcome screen — no sign-in wall, no dialogs, no tabs", async ({ app: page }) => {
  await newVisitor(page);
  await page.goto("/");
  await expect(page.locator(".firstrun h1")).toBeVisible();
  await expect(page.locator(".authgate, .dialog, .tabs")).toHaveCount(0);
  await expect(page.locator(".fr-actions .btn.big")).toHaveCount(3); // English / Français / العربية — choosing IS starting
});

test("first word within two taps: language → 'Nothing yet' → the first lesson", async ({ app: page, lang }) => {
  await newVisitor(page);
  await page.goto("/");
  await page.locator(".fr-actions .btn.big").nth(lang === "ar" ? 2 : 0).click();
  await page.locator(".choices .choice").first().click();
  await expect(page).toHaveURL(/#\/continue$/);
  await expect(page.locator(".checkask h2")).toHaveText("Das Alphabet");
  await page.reload();
  await expect(page.locator(".firstrun")).toHaveCount(0); // never shown again
});

test("Back goes one screen back", async ({ app: page }) => {
  await newVisitor(page);
  await page.goto("/");
  await page.locator(".fr-actions .btn.big").first().click();
  await page.locator(".choices .choice").nth(2).click();
  await expect(page.locator(".choices.compact")).toBeVisible();
  await page.locator(".fr-top .backbtn").click();
  await expect(page.locator(".choices .choice")).toHaveCount(3);
  await page.locator(".fr-top .backbtn").click();
  await expect(page.locator(".fr-actions")).toBeVisible();
});

test("'A few words' → placement test; 'Stop here' → start at Stunde 0 → Continue", async ({ app: page, lang }, info) => {
  await newVisitor(page);
  await page.goto("/");
  await page.locator(".fr-actions .btn.big").nth(lang === "ar" ? 2 : 0).click();
  await page.locator(".choices .choice").nth(1).click();
  await expect(page).toHaveURL(/#\/placement$/);
  await expect(page.locator(".exercise")).toBeVisible();
  if (info.project.name.startsWith("mobile")) await expect(page.locator(".tabs")).toBeHidden(); // focus screen (desktop keeps the top tabs)
  await page.screenshot({ path: `test-results/shots/${info.project.name}-placement.png` });
  await page.locator("button.link", { hasText: /Stop here|توقّف هنا/ }).click();
  await expect(page.locator("[data-testid=placement-result] h1")).toContainText(/Stunde 0|الحصة 0/);
  await page.locator("[data-primary]").click();
  await expect(page).toHaveURL(/#\/continue$/);
  await expect(page.locator(".checkask h2")).toHaveText("Das Alphabet");
});

test("'I already have an account' opens the Account page", async ({ app: page }) => {
  await newVisitor(page);
  await page.goto("/");
  await page.locator(".fr-actions .link").click();
  await expect(page).toHaveURL(/#\/account$/);
  await expect(page.locator(".authcard")).toBeVisible();
});

test("e-mail links (#/account) are never blocked by the first visit", async ({ app: page }) => {
  await newVisitor(page);
  await page.goto("/#/account");
  await expect(page.locator(".firstrun")).toHaveCount(0);
  await expect(page.locator(".authcard")).toBeVisible();
});
