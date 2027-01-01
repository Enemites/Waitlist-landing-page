import { expect, test } from "@playwright/test";

test("A drawn plan moves Atlas and Vega answers on the field", async ({ page }) => {
  await page.goto("/realms?entry=competitive");
  const match = page.getByRole("group", { name: "Atlas and Vega banner field" });
  const canvas = match.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(700);
  await expect(match).toHaveAttribute("data-atlas", "90");
  await expect(match).toHaveAttribute("data-vega", "90");
  await expect(match.getByText("Draw a line from an Atlas company.")).toBeVisible();

  const box = await canvas.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.move(box!.x + box!.width * 0.3, box!.y + box!.height * 0.58);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.42, box!.y + box!.height * 0.4, { steps: 8 });
  await page.mouse.move(box!.x + box!.width * 0.58, box!.y + box!.height * 0.42, { steps: 8 });
  await page.mouse.up();

  await expect(match).not.toHaveAttribute("data-orders", "0");
  await expect(match.getByText("Atlas is moving. Vega is reading the line.")).toBeVisible();
});

test("Keyboard can send a company forward", async ({ page }) => {
  await page.goto("/realms?entry=competitive");
  const match = page.getByRole("group", { name: "Atlas and Vega banner field" });
  const canvas = match.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await canvas.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("d");
  await page.keyboard.press("d");
  await page.keyboard.press("Enter");
  await expect(match).not.toHaveAttribute("data-orders", "0");
});

test("Reduced motion still lets a plan be drawn", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/realms?entry=competitive");
  const match = page.getByRole("group", { name: "Atlas and Vega banner field" });
  const canvas = match.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await canvas.focus();
  await page.keyboard.press("Enter");
  await expect(match).not.toHaveAttribute("data-orders", "0");
});
