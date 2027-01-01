import { expect, test } from "@playwright/test";

test("Floodgate gives each decision a distinct result and can be replayed", async ({ page }) => {
  await page.goto("/realms?entry=competitive");
  const match = page.getByRole("group", { name: "Floodgate match preview" });
  const score = match.locator(".floodgate-team b");
  const nora = match.locator('[data-unit="nora"]');
  const repair = match.getByRole("button", { name: "Fix the pumps" });
  const defend = match.getByRole("button", { name: "Back up Emre" });
  const replay = match.getByRole("button", { name: "Replay round" });

  await expect(score).toHaveText(["1", "1"]);
  await expect(match.getByRole("img")).not.toHaveJSProperty("naturalWidth", 0);
  const start = await nora.getAttribute("style");
  await repair.click();
  await expect(match.getByText("Atlas wins")).toBeVisible();
  await expect(score).toHaveText(["2", "1"]);
  await expect(replay).toBeFocused();

  await replay.press("Enter");
  await expect(repair).toBeFocused();
  await expect(score).toHaveText(["1", "1"]);
  await expect(nora).toHaveAttribute("style", start!);
  await page.keyboard.press("Tab");
  await expect(defend).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(match.getByText("Vega wins")).toBeVisible();
  await expect(score).toHaveText(["1", "2"]);
  await expect(nora).not.toHaveAttribute("style", start!);

  await replay.click();
  await expect(score).toHaveText(["1", "1"]);
  await expect(defend).toBeVisible();
});

test("A choice stays locked in until the round has played out", async ({ page }) => {
  await page.goto("/realms?entry=competitive");
  const match = page.getByRole("group", { name: "Floodgate match preview" });
  const defend = match.getByRole("button", { name: "Back up Emre" });
  await match.getByRole("button", { name: "Fix the pumps" }).click();
  await expect(defend).toHaveAttribute("aria-disabled", "true");
  await defend.dispatchEvent("click");
  await expect(match.getByText("Atlas wins")).toBeVisible();
});

test("Reduced motion goes straight to the finished position", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const clips: string[] = [];
  page.on("request", (request) => { if (/floodgate\/.*\.mp4/.test(request.url())) clips.push(request.url()); });
  await page.goto("/realms?entry=competitive");
  const match = page.getByRole("group", { name: "Floodgate match preview" });
  await match.getByRole("button", { name: "Back up Emre" }).click();
  await expect(match.getByText("Vega wins")).toBeVisible({ timeout: 1000 });
  await expect(match.locator(".floodgate-outcome")).toHaveJSProperty("complete", true);
  await expect(match.locator('video[data-live="true"]')).toHaveCount(0);
  expect(clips).toEqual([]);
});

test("The round still resolves when its clip cannot load", async ({ page }) => {
  await page.route("**/floodgate/*.mp4", (route) => route.abort());
  await page.goto("/realms?entry=competitive");
  const match = page.getByRole("group", { name: "Floodgate match preview" });
  await match.getByRole("button", { name: "Fix the pumps" }).click();
  await expect(match.getByText("Atlas wins")).toBeVisible();
  await expect(match.locator(".floodgate-outcome")).toBeVisible();
});
