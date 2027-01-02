/**
 * Offline: after one visit, the app reloads with no network (Arabic, 390 px), lessons open,
 * and there is no horizontal scroll. Study pages are not hijacked by the SPA fallback.
 */
import { expect, test } from "@playwright/test";

test("works offline after the first visit (Arabic, phone width)", async ({ context, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addInitScript(() => {
    if (!localStorage.getItem("deutschpfad.store")) {
      localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: "ar", welcomed: true, newPerDayChosen: true, sfx: false } }, version: 2 }));
    }
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // Let the lazy routes and the first lesson's audio pack be fetched once while online.
  await page.goto("/#/lesson/a11-02/words");
  await expect(page.locator(".word").first()).toBeVisible();
  const pack = await page.evaluate(async () => (await caches.keys()).join(","));
  expect(pack).toMatch(/workbox-precache/);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".word").first()).toBeVisible();
  await page.goto("/#/course");
  await page.reload();
  await expect(page.locator(".lesson").first()).toBeVisible();
  await page.goto("/#/lesson/a11-05/phrases");
  await expect(page.locator(".say")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  await context.setOffline(false);
});

test("study pages are real pages, not the app shell", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.goto("/learn/");
  await expect(page.locator("h1")).toContainText(/German/i);
  await expect(page.locator("#root")).toHaveCount(0);
});

test("production build: strict CSP, no CSP violations on the main screens, no class files", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (/Content.Security.Policy|Refused to/i.test(m.text())) problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(e.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem("deutschpfad.store")) localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: "en", welcomed: true, sfx: false } }, version: 4 }));
  });
  const res = await page.goto("/");
  expect(await res!.text()).not.toMatch(/class-locked|class-private/);
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  expect(csp).toMatch(/script-src 'self';/);
  expect(csp).toContain("connect-src 'self' http://tts.test https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com");
  for (const route of ["#/", "#/continue", "#/course", "#/lesson/a11-02/phrases", "#/practice", "#/plan", "#/settings/ai", "#/about", "#/session/s1"]) {
    await page.goto("/" + route);
    await expect(page.locator("main h1, main h2, main .lt-title").first()).toBeVisible();
  }
  await page.goto("/learn/a1-1/hallo-ich-heisse/");
  await expect(page.locator("h1")).toBeVisible();
  await page.goto("/about/");
  await expect(page.locator("h1")).toContainText("Arabic, French and English speakers");
  expect(problems).toEqual([]);
});

test("visitors don't download the encrypted class file until they try a class code", async ({ page }) => {
  const fetched: string[] = [];
  page.on("request", (r) => { if (r.url().includes("class-locked.js") || r.url().includes("class-private.js")) fetched.push(r.url()); });
  await page.addInitScript(() => {
    if (!localStorage.getItem("deutschpfad.store")) localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: "en", welcomed: true, sfx: false } }, version: 4 }));
  });
  await page.goto("/#/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto("/#/videos");
  // the units with class materials are known without the file…
  await expect(page.locator('main a[href="#/session/s1"]')).toBeVisible();
  await expect(page.locator(".lockbox input")).toBeVisible();
  expect(fetched).toEqual([]);
  // …and a code attempt fetches it once
  await page.locator(".lockbox input").fill("not-the-code");
  await page.locator(".lockbox button").click();
  await expect(page.locator(".lockbox .badtext")).toBeVisible({ timeout: 15_000 });
  expect(fetched.filter((u) => u.includes("class-locked.js"))).toHaveLength(1);
  expect(fetched.some((u) => u.includes("class-private.js"))).toBe(false);
});

test("without accounts (no Supabase in the build), Me says progress is saved on this device + Export/Import", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("deutschpfad.store")) localStorage.setItem("deutschpfad.store", JSON.stringify({ state: { settings: { lang: "en", welcomed: true, sfx: false } }, version: 4 }));
  });
  await page.goto("/#/me");
  const card = page.locator('.accountcard[data-account="local"]');
  await expect(card).toBeVisible();
  await expect(card).toContainText("saved on this device");
  await expect(card.locator("button", { hasText: /Export/ })).toBeVisible();
  await expect(card.locator("button", { hasText: /Import/ })).toBeVisible();
});
