/** Listen & read (U5.1/5.2), progress page (U5.3) and today's plan on Home (U5.4). */
import { audioUsed, expect, test } from "./fixtures";

test("dialogue: two voices, line by line, dictation; story: karaoke + tap a word to hear and translate", async ({ app: page }, info) => {
  await page.goto("/#/listen/s3");
  await expect(page.locator(".listen h2").first()).toBeVisible();
  // Listen + read → both speakers' lines are played, with the text
  await page.locator("[data-listen=read]").click();
  await expect(page.locator(".dialogue .dl b[lang=de]").first()).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => (await audioUsed(page)).filter((u) => u.provider === "pack").length, { timeout: 20_000 }).toBeGreaterThanOrEqual(4);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-listen-dialogue.png` });
  // dictation is an optional challenge now: open it, type a wrong line → the solution is shown
  await page.locator(".dictchallenge summary").click();
  const first = page.locator(".dictline").first();
  await first.locator("input").fill("x");
  await first.locator("button[type=submit]").click();
  await expect(first.locator(".solution")).toBeVisible();
  // questions answer on tap
  await page.locator(".questions .dq").first().locator(".opt").first().click();
  await expect(page.locator(".questions .dq").first().locator(".opt.right")).toBeVisible();

  await page.locator('[role=tab]').nth(1).click(); // Story
  await page.locator(".storytext .sw").nth(2).click();
  await expect(page.locator(".glossline")).toContainText("=");
  await page.locator("[data-player=toggle]").click(); // karaoke
  await expect(page.locator(".storytext .ss.on")).toBeVisible();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-listen-story.png` });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  const today = Object.values(saved.days as Record<string, { listened?: number }>)[0];
  expect(today.listened ?? 0).toBeGreaterThan(0);
});

test("speaker B uses the male recording", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  const b = page.locator(".dialogue .dl.B").first();
  // a long clip: the 150 ms fake one can end before the first look
  await page.evaluate(() => { (window as unknown as { __mediaMs: number }).__mediaMs = 10_000; });
  await b.locator("button.iconbtn").click();
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __sounding: string | null }).__sounding)) ?? "").toMatch(/^blob:/);
});

test("Home shows today's plan; the progress page shows the same numbers + gentle streak", async ({ app: page }) => {
  await page.goto("/#/");
  await expect(page.locator(".checklist li")).toHaveCount(1); // Listen (Review only once there are words; Learn = the main card)
  await expect(page.locator(".speakcard")).toBeVisible(); // Speak has its own big card
  await expect(page.locator(".checklist li.done")).toHaveCount(0);
  await expect(page.locator(".statsline")).toHaveCount(0); // a brand-new learner sees no row of zeros on Today
  await page.goto("/#/course");
  const lessons = (await page.locator("main > p.muted").first().innerText()).match(/\d+\/\d+/)![0];
  await page.goto("/#/journey");
  await expect(page.locator(".progressstats")).toBeVisible();
  await expect(page.locator(".progressstats")).not.toContainText(/days studied|آخر ٧ أيام/); // a new learner sees no "0 days" streak line
  await expect(page.locator(".progressstats")).toContainText(lessons.split("/")[1]); // same total as Home
});

test("Listen mode: lines hidden; tapping one reveals and plays only that line", async ({ app: page }) => {
  await page.goto("/#/listen/s2");
  await expect(page.locator(".dialogue .dl .hidden-line")).not.toHaveCount(0);
  await page.locator(".dialogue .dl").nth(1).locator(".hidden-line").click();
  await expect(page.locator(".dialogue .dl").nth(1).locator("b[lang=de]")).toBeVisible();
  await expect(page.locator(".dialogue .dl").nth(0).locator(".hidden-line")).toBeVisible();
  await expect(page.locator(".dialogue .dl").nth(2).locator(".hidden-line")).toBeVisible();
});

test("repeat line by line: hear a line, say it, next line; nothing to type", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  await page.locator(".repeatbtn").click();
  await expect(page.locator(".repeatlines .rl-de")).toBeVisible();
  const first = await page.locator(".repeatlines .rl-de").innerText();
  await expect(page.locator(".repeatlines input")).toHaveCount(0);
  await page.locator(".repeatlines .btn.grow").click();
  await expect(page.locator(".repeatlines .rl-de")).not.toHaveText(first);
});
