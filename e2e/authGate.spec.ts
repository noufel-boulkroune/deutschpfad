/** Start screen (owner's request): sign in / create account / continue without an account (remembered). */
import type { Page } from "@playwright/test";
import { FakeSupabase } from "../src/services/sync/fakeSupabase";
import { expect, test } from "./fixtures";

const HOST = "http://supabase.test";
async function useFake(page: Page, fake: FakeSupabase) {
  await page.route(`${HOST}/**`, async (route) => {
    const req = route.request();
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const r = fake.handle({ method: req.method(), url: req.url(), headers: req.headers(), body: req.postData() ?? undefined });
    return route.fulfill({ status: r.status, headers: { ...cors, "Content-Type": "application/json" }, body: r.body == null ? "" : JSON.stringify(r.body) });
  });
}
/** A brand-new visitor: no progress, no start-screen choice yet (first load only). */
const newVisitor = (page: Page) => page.addInitScript(() => {
  if (sessionStorage.getItem("fresh-gate")) return;
  sessionStorage.setItem("fresh-gate", "1");
  localStorage.removeItem("dp.authGate");
  localStorage.removeItem("deutschpfad.store");
});

test("the site opens on the start screen; 'continue without an account' is remembered", async ({ app: page }, info) => {
  await newVisitor(page);
  await page.goto("/");
  await expect(page.locator(".authgate h1")).toBeVisible();
  await page.locator(".authgate .langpick .chip").nth(info.project.name.endsWith("ar") ? 1 : 0).click();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-gate.png` });
  await page.locator(".gate-skip").click();
  await expect(page.locator(".authgate")).toHaveCount(0);
  await expect(page.locator(".dialog")).toBeVisible(); // then the usual first-visit setup
  await page.reload();
  await expect(page.locator(".authgate")).toHaveCount(0);
});

test("signing in on the start screen goes straight into the site", async ({ app: page }) => {
  const fake = new FakeSupabase({ anonKey: "test-anon" });
  fake.handle({ method: "POST", url: `${HOST}/auth/v1/signup`, headers: { apikey: "test-anon" }, body: JSON.stringify({ email: "lina@example.com", password: "geheim123" }) });
  await useFake(page, fake);
  await newVisitor(page);
  await page.goto("/");
  await page.locator(".authgate input[type=email]").fill("lina@example.com");
  await page.locator(".authgate input[type=password]").fill("geheim123");
  await page.locator(".authgate .authcard .btn.big").click();
  await expect(page.locator(".authgate")).toHaveCount(0);
  await expect(page.locator("header")).toBeVisible();
});

test("e-mail links still open the Account page (never blocked by the start screen)", async ({ app: page }) => {
  await newVisitor(page);
  await page.goto("/#/account");
  await expect(page.locator(".authgate")).toHaveCount(0);
  await expect(page.locator(".authcard")).toBeVisible();
});
