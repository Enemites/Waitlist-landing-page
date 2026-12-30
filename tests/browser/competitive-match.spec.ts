import { expect, test } from "@playwright/test";

test("Floodgate gives each decision a distinct result and can be replayed", async ({ page }) => {
  await page.goto("/realms?entry=competitive");
  const match = page.getByRole("group", { name: "Floodgate match preview" });
  const score = match.locator(".floodgate-team b");
  const repair = match.getByRole("button", { name: "Fix the pumps" });
  const defend = match.getByRole("button", { name: "Back up Emre" });
  const replay = match.getByRole("button", { name: "Replay round" });

  await expect(score).toHaveText(["1", "1"]);
  await expect(match.getByRole("img")).toHaveJSProperty("naturalWidth", 1920);
  await repair.click();
  await expect(match.getByText("Atlas wins")).toBeVisible();
  await expect(match.locator(".floodgate-power")).toHaveAttribute("data-side", "Atlas");
  await expect(score).toHaveText(["2", "1"]);
  await expect(replay).toBeFocused();

  await replay.press("Enter");
  await expect(repair).toBeFocused();
  await expect(score).toHaveText(["1", "1"]);
  await page.keyboard.press("Tab");
  await expect(defend).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(match.getByText("Vega wins")).toBeVisible();
  await expect(match.locator(".floodgate-power")).toHaveAttribute("data-side", "Vega");
  await expect(score).toHaveText(["1", "2"]);

  await replay.click();
  await expect(match.locator(".floodgate-power")).toHaveCount(0);
  await expect(score).toHaveText(["1", "1"]);
  await expect(defend).toBeVisible();
});
