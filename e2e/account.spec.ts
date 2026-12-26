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
  await page.goto("/#/settings");
  await page.locator('a[href="#/account"]').click();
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
