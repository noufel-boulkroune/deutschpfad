/** German audio QA page (dev only): every item can be played through each provider separately. */
import { audioUsed, expect, test } from "./fixtures";

test("QA page plays items through each provider and reports n/a where one can't", async ({ app: page }, info) => {
  await page.goto("/#/dev/audio-check");
  const row = (text: string) => page.locator("table.qa tr", { has: page.locator("td b", { hasText: new RegExp(`^${text}$`) }) }).first();
  await expect(row("Wasser")).toBeVisible();
  // recorded word → Recording column plays
  await row("Wasser").locator("td").nth(1).locator("button").click();
  await expect(row("Wasser").locator("td").nth(1).locator("small.good")).toBeVisible();
  // number → Worker column (fake worker is up)
  await row("21").locator("td").nth(2).locator("button").click();
  await expect(row("21").locator("td").nth(2).locator("small.good")).toBeVisible();
  // Claude voice exists only inside Claude → n/a
  await row("ja").locator("td").nth(3).locator("button").click();
  await expect(row("ja").locator("td").nth(3).locator("small.muted")).toBeVisible();
  const used = await audioUsed(page);
  expect(used).toContainEqual({ text: "Wasser", provider: "pack" });
  expect(used).toContainEqual({ text: "21", provider: "worker" });
  expect(used).toContainEqual({ text: "ja", provider: null });
  await page.screenshot({ path: `test-results/shots/${info.project.name}-qa.png`, fullPage: false });
});

test("QA page is reachable from More (dev)", async ({ app: page }) => {
  await page.goto("/#/more");
  await page.locator('.menu a[href="#/dev/audio-check"]').click();
  await expect(page.locator("table.qa").first()).toBeVisible();
});

test("QA page: 'Listen to one lesson' lists a lesson's German and plays it from the recording", async ({ app: page }) => {
  await page.goto("/#/dev/audio-check");
  await page.locator("#qa-lesson").selectOption("a11-21");
  const table = page.locator("#qa-lesson ~ .tablewrap table.qa");
  await expect(table.locator("td b", { hasText: /^Es ist halb acht\.$/ })).toBeVisible();
  expect(await table.locator("tbody tr").count()).toBeGreaterThan(20);
  const row = table.locator("tr", { has: page.locator("td b", { hasText: /^Wie spät ist es\?$/ }) });
  await row.locator("td").nth(1).locator("button").click();
  await expect(row.locator("td").nth(1).locator("small.good")).toBeVisible();
  expect(await audioUsed(page)).toContainEqual({ text: "Wie spät ist es?", provider: "pack" });
});
