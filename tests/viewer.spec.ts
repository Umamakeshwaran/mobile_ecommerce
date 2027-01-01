import { expect, test, type Page } from "@playwright/test";

const viewer = (page: Page) => page.getByRole("region", { name: /pictures$/ });

test("gallery shows each view, zooms and opens full screen", async ({ page }) => {
  await page.goto("/phones/novara-n1-ultra");
  const v = viewer(page);
  for (const [button, alt] of [["front", /front with the screen on/], ["back", /back panel/], ["side", /side profile/], ["camera", /rear camera close-up/]] as const) {
    await v.getByRole("button", { name: `Show ${button} picture` }).click();
    await expect(v.getByRole("img", { name: alt })).toBeVisible();
  }
  await v.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(() => v.getByRole("img", { name: /camera close-up/ }).evaluate((e) => Number(getComputedStyle(e).scale))).toBeGreaterThan(1.3);
  await v.getByRole("button", { name: "View full screen" }).click();
  const full = page.getByRole("dialog", { name: /full screen/ });
  await expect(full).toBeVisible();
  const box = await full.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 1);
  await full.getByRole("button", { name: "Next picture" }).click();
  await expect(full.getByText("1 of 5")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(full).toBeHidden();
});

test("360° sequence rotates by drag, slider, buttons and preset views", async ({ page }) => {
  await page.goto("/phones/lumio-bloom-5");
  const v = viewer(page);
  await v.getByRole("button", { name: "360°", exact: true }).click();
  const slider = v.getByRole("slider", { name: "Rotate" });
  await expect(slider).toBeEnabled();
  const image = v.getByRole("img", { name: /360° view/ });
  const frame = () => image.getAttribute("data-frame").then(Number);
  expect(await frame()).toBe(0);
  const box = (await image.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  expect(await frame()).toBeGreaterThan(0);
  await v.getByRole("button", { name: "Back", exact: true }).click();
  expect(await frame()).toBe(12);
  await slider.fill("3");
  expect(await frame()).toBe(3);
  await v.getByRole("button", { name: "Rotate right" }).click();
  expect(await frame()).toBeGreaterThan(3);
  // Another colour loads its own sequence.
  await page.getByRole("radiogroup", { name: "Colour" }).getByRole("radio", { name: "Lilac" }).click();
  await expect(v.getByRole("img", { name: /Lilac, 360° view/ })).toBeVisible();
});

test("3D model renders and responds to controls", async ({ page }) => {
  await page.goto("/phones/novara-n1");
  const v = viewer(page);
  await v.getByRole("button", { name: "3D", exact: true }).click();
  const canvas = v.locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 25_000 });
  await expect(v.getByText("Loading 3D model")).toBeHidden();
  const shot = async () => { await page.waitForTimeout(900); return (await canvas.screenshot()).toString("base64"); };
  const first = await shot();
  await v.getByRole("button", { name: "Back", exact: true }).click();
  const back = await shot();
  expect(back).not.toBe(first);
  await page.getByRole("radiogroup", { name: "Colour" }).getByRole("radio", { name: "Midnight" }).click();
  expect(await shot()).not.toBe(back);
  await v.getByRole("application").focus();
  await page.keyboard.press("ArrowRight");
  expect(await shot()).not.toBe(back);
});

test("falls back to the gallery without 360° media, or when it fails to load", async ({ page }) => {
  await page.goto("/phones/orbit-a3");
  await expect(viewer(page).getByRole("img").first()).toBeVisible();
  await expect(viewer(page).getByRole("button", { name: "360°", exact: true })).toHaveCount(0);

  await page.route("**/spin-05.webp", (r) => r.abort());
  await page.goto("/phones/orbit-a7");
  await viewer(page).getByRole("button", { name: "360°", exact: true }).click();
  await expect(viewer(page).getByRole("button", { name: "360°", exact: true })).toHaveCount(0);
  await expect(viewer(page).getByRole("img", { name: /front and back/ })).toBeVisible();
});
