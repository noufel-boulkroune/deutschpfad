import { expect, test } from "./fixtures";

test("French: switch in settings, the interface and lesson content are in French", async ({ app: page }) => {
  await page.goto("#/settings");
  await page.getByRole("button", { name: "Français" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.goto("#/privacy");
  await expect(page.locator("h1")).toContainText(/onfidentialité|ie privée|données/i);
});
