import { expect, test, type Page } from "@playwright/test";

async function openValley(page: Page) {
  await page.goto("/realms?entry=competitive");
  const canvas = page.locator(".competitive-match-board canvas");
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute("data-orders", /\d+/);
  return canvas;
}

test("The formations advance without captions, scores or dividers", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const canvas = await openValley(page);
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-orders")), { timeout: 15000 })
    .toBeGreaterThan(0);
  await expect(page.locator(".competitive-match-board")).toHaveText("");
  await expect(page.locator(".competitive-legends")).toHaveCSS("border-top-width", "0px");
  await expect(page.locator(".competitive-legends-heading")).toHaveCSS("border-bottom-width", "0px");
});

test("A drawn path moves a company and prompts a counterattack", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const canvas = await openValley(page);
  await expect(canvas).toHaveAttribute("data-orders", "0");
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.58);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.4, { steps: 3 });
  await page.mouse.move(box.x + box.width * 0.58, box.y + box.height * 0.42, { steps: 3 });
  await page.mouse.up();
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-orders")), { timeout: 15000 })
    .toBeGreaterThan(1);
  await expect(page.locator(".competitive-match-board")).toHaveText("");
});

test("Keyboard control remains available with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const canvas = await openValley(page);
  await canvas.press("ArrowRight");
  await expect(canvas).toHaveAttribute("data-orders", "0");
  await canvas.press("Enter");
  await expect(canvas).not.toHaveAttribute("data-orders", "0");
});

test.describe("Mobile valley", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("A tap directs a formation and vertical scrolling stays available", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const canvas = await openValley(page);
    await expect(canvas).toHaveCSS("touch-action", "pan-y");
    const box = (await canvas.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width * 0.55, box.y + box.height * 0.53);
    await expect(canvas).not.toHaveAttribute("data-orders", "0");
  });
});
