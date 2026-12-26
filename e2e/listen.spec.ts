/** Listen & read (U5.1/5.2), progress page (U5.3) and today's plan on Home (U5.4). */
import { audioUsed, expect, test } from "./fixtures";

test("dialogue: two voices, line by line, dictation; story: karaoke + tap a word to hear and translate", async ({ app: page }, info) => {
  await page.goto("/#/listen/s3");
  await expect(page.locator(".listen h2").first()).toBeVisible();
  // play all → both speakers' lines are played; the text appears after listening
  await page.locator(".actionbar .btn.grow").click();
  await expect(page.locator(".dialogue .dl b[lang=de]").first()).toBeVisible({ timeout: 20_000 });
  const used = await audioUsed(page);
  expect(used.filter((u) => u.provider === "pack").length).toBeGreaterThanOrEqual(4);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-listen-dialogue.png` });
  // dictation: type the line exactly → no solution shown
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
  await page.locator(".actionbar .btn.grow").click(); // karaoke
  await expect(page.locator(".storytext .ss.on")).toBeVisible();
  await page.screenshot({ path: `test-results/shots/${info.project.name}-listen-story.png` });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("deutschpfad.store")!).state);
  const today = Object.values(saved.days as Record<string, { listened?: number }>)[0];
  expect(today.listened ?? 0).toBeGreaterThan(0);
});

test("speaker B uses the male recording", async ({ app: page }) => {
  await page.goto("/#/listen/s1");
  const b = page.locator(".dialogue .dl.B").first();
  await b.locator("button").click();
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __sounding: string | null }).__sounding)) ?? "").toMatch(/^blob:/);
});

test("Home shows today's plan; the progress page shows the same numbers + gentle streak", async ({ app: page }) => {
  await page.goto("/#/");
  await expect(page.locator(".checklist li")).toHaveCount(2); // Listen, Speak (Review only once there are words; Learn = the main card)
  await expect(page.locator(".checklist li.done")).toHaveCount(0);
  const lessons = (await page.locator(".statsline").innerText()).match(/\d+\/\d+/)![0];
  await page.goto("/#/journey");
  await expect(page.locator(".progressstats")).toBeVisible();
  await expect(page.locator(".progressstats")).not.toContainText(/days studied|آخر ٧ أيام/); // a new learner sees no "0 days" streak line
  await expect(page.locator(".progressstats")).toContainText(lessons.split("/")[1]); // same total as Home
});

test("line by line: one line at a time, the rest stays hidden", async ({ app: page }) => {
  await page.goto("/#/listen/s2");
  await page.locator(".actionbar .btn.ghost").click(); // Line by line
  await expect(page.locator(".dialogue .dl").first().locator("b[lang=de]")).toBeVisible();
  await page.waitForTimeout(1200); // the line + gap have played
  await expect(page.locator(".dialogue .dl").nth(1).locator(".hidden-line")).toBeVisible();
  await page.locator(".actionbar .btn.ghost").click(); // Next line
  await expect(page.locator(".dialogue .dl").nth(1).locator("b[lang=de]")).toBeVisible();
  await expect(page.locator(".dialogue .dl").nth(2).locator(".hidden-line")).toBeVisible();
});
