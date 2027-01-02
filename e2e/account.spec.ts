/** Account + sync (U6.2/6.5) against the in-memory FakeSupabase: sign up uploads local progress; a second device signs in and gets it merged. */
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
const store = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);

test("sign up uploads this device's progress; another device signs in and gets it merged", async ({ app: page }, info) => {
  const fake = new FakeSupabase({ anonKey: "test-anon" });
  await useFake(page, fake);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded-acc")) return;
    sessionStorage.setItem("seeded-acc", "1");
    const st = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    st.state.lessons = { "a11-02": { step: 4, done: true, best: 90, updatedAt: 5 } };
    localStorage.setItem("deutschpfad.store", JSON.stringify(st));
  });
  await page.goto("/#/me");
  await page.locator('.accountcard a[href="#/account"]').click();
  await page.locator('[role=tab]').nth(1).click(); // Create account
  await page.locator('input[type=email]').fill("nawfel@example.com");
  await page.locator('input[type=password]').fill("geheim123");
  await page.screenshot({ path: `test-results/shots/${info.project.name}-account.png` });
  await page.locator(".authcard .btn.big").click();
  await expect(page.locator(".authcard")).toContainText("nawfel@example.com");
  await expect.poll(() => fake.rows.size).toBe(1);
  const row = [...fake.rows.values()][0] as { data: { lessons: Record<string, { done: boolean }> } };
  expect(row.data.lessons["a11-02"].done).toBe(true);

  // "another device": empty storage, then sign in → the account's progress is merged in
  await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem("seeded-acc", "1"); });
  await page.goto("/#/account");
  await page.reload();
  expect((await store(page)).lessons["a11-02"]).toBeUndefined();
  await page.locator('input[type=email]').fill("nawfel@example.com");
  await page.locator('input[type=password]').fill("falsch");
  await page.locator(".authcard .btn.big").click();
  await expect(page.locator(".autherr")).toBeVisible(); // wrong password
  await page.locator('input[type=password]').fill("geheim123");
  await page.locator(".authcard .btn.big").click();
  await expect(page.locator(".syncstate")).toContainText(/Up to date|محدَّث/);
  await expect.poll(async () => (await store(page)).lessons["a11-02"]?.done).toBe(true);
  // sign out: progress stays on this device
  await page.locator(".authcard .btn.ghost").click();
  await expect(page.locator('input[type=email]')).toBeVisible();
  expect((await store(page)).lessons["a11-02"].done).toBe(true);
});

test("with e-mail confirmation on, sign-up asks to check the inbox", async ({ app: page }) => {
  const fake = new FakeSupabase({ anonKey: "test-anon", confirmEmail: true });
  await useFake(page, fake);
  await page.goto("/#/account");
  await page.locator('[role=tab]').nth(1).click();
  await page.locator('input[type=email]').fill("neu@example.com");
  await page.locator('input[type=password]').fill("geheim123");
  await page.locator(".authcard .btn.big").click();
  await expect(page.locator(".authnote")).toBeVisible();
  expect(fake.sent).toEqual([{ kind: "confirm", email: "neu@example.com" }]);
});

test("a password-reset link from the e-mail opens the new-password form (not 'page doesn't exist')", async ({ app: page }) => {
  const fake = new FakeSupabase({ anonKey: "test-anon" });
  await useFake(page, fake);
  const r = fake.handle({ method: "POST", url: `${HOST}/auth/v1/signup`, headers: { apikey: "test-anon" }, body: JSON.stringify({ email: "reset@example.com", password: "altes123" }) });
  const tok = r.body as { access_token: string; refresh_token: string };
  await page.goto(`/#access_token=${tok.access_token}&refresh_token=${tok.refresh_token}&expires_in=3600&type=recovery`);
  await expect(page).toHaveURL(/#\/account$/);
  await page.locator('input[autocomplete="new-password"]').fill("neues1234");
  await page.locator(".authcard .btn.big").click();
  await expect.poll(() => fake.users.get("reset@example.com")?.password).toBe("neues1234");
});

test("a second account on the same device never gets the first account's progress", async ({ app: page }) => {
  const fake = new FakeSupabase({ anonKey: "test-anon" });
  await useFake(page, fake);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded-acc2")) return;
    sessionStorage.setItem("seeded-acc2", "1");
    const st = JSON.parse(localStorage.getItem("deutschpfad.store")!);
    st.state.lessons = { "a11-05": { step: 4, done: true, best: 80, updatedAt: 5 } };
    localStorage.setItem("deutschpfad.store", JSON.stringify(st));
  });
  const signUpAs = async (email: string) => {
    await page.goto("/#/account");
    await page.locator('[role=tab]').nth(1).click();
    await page.locator('input[type=email]').fill(email);
    await page.locator('input[type=password]').fill("geheim123");
    await page.locator(".authcard .btn.big").click();
    await expect(page.locator(".syncstate")).toContainText(/Up to date|محدَّث/);
  };
  await signUpAs("anna@example.com");
  await page.locator(".authcard .btn.ghost").click(); // sign out (progress stays on the device)
  await signUpAs("ben@example.com");
  await expect(page.locator(".authnote")).toBeVisible(); // "this device had another account's progress"
  const rows = [...fake.rows.entries()];
  const anna = [...fake.users.entries()].find(([e]) => e === "anna@example.com")![1].id;
  const ben = [...fake.users.entries()].find(([e]) => e === "ben@example.com")![1].id;
  expect((rows.find(([id]) => id === anna)![1].data as { lessons: Record<string, unknown> }).lessons["a11-05"]).toBeDefined();
  expect((rows.find(([id]) => id === ben)![1].data as { lessons: Record<string, unknown> }).lessons["a11-05"]).toBeUndefined();
  expect((await store(page)).lessons["a11-05"]).toBeUndefined();
});

test("an admin sets up two-step login; after signing in again the code is asked before anything syncs", async ({ app: page }) => {
  const fake = new FakeSupabase({ anonKey: "test-anon" });
  await useFake(page, fake);
  await page.goto("/#/account");
  await page.locator('[role=tab]').nth(1).click();
  await page.locator('input[type=email]').fill("admin@example.com");
  await page.locator('input[type=password]').fill("geheim123");
  await page.locator(".authcard .btn.big").click();
  await expect.poll(() => fake.rows.size).toBe(1);
  fake.roles.set([...fake.users.values()][0].id, "admin");
  await page.reload();
  await page.getByRole("button", { name: /Set up two-step|إعداد التحقق/ }).click();
  await expect(page.locator(".authcard .qr")).toBeVisible();
  await page.locator('input[autocomplete="one-time-code"]').fill("000000");
  await page.locator(".authcard .btn.big").click();
  await expect(page.locator(".authcard .autherr")).toBeVisible();
  await page.locator('input[autocomplete="one-time-code"]').fill(FakeSupabase.CODE);
  await page.locator(".authcard .btn.big").click();
  await expect(page.getByText(/Two-step login is on|التحقق بخطوتين مفعّل/)).toBeVisible();

  await page.getByRole("button", { name: /^(Sign out|تسجيل الخروج)$/ }).click();
  await page.locator('input[type=email]').fill("admin@example.com");
  await page.locator('input[type=password]').fill("geheim123");
  await page.locator(".authcard .btn.big").click();
  await page.locator('input[autocomplete="one-time-code"]').fill(FakeSupabase.CODE);
  await page.locator(".authcard .btn.big").click();
  await expect(page.locator(".authcard")).toContainText("admin@example.com");
});
