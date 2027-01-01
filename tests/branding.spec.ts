import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { addToCart, OWNER_STATE } from "./helpers";

test.use({ storageState: OWNER_STATE });
test.describe.configure({ mode: "serial" });
const image = (color: string, width: number, height: number) => sharp({ create: { width, height, channels: 4, background: color } }).png().toBuffer();

test("brand settings: preview, save everywhere, then reset", async ({ page, browser, baseURL }) => {
  await page.goto("/admin/brand-settings");
  const preview = page.getByTestId("brand-preview");
  await page.getByLabel("Company name").fill("Marina Mobiles");
  await page.getByLabel("Brand tagline").fill("Phones by the sea, tested by hand.");
  await page.getByLabel("Primary colour", { exact: true }).fill("#F2B705");
  await page.getByLabel("Secondary colour", { exact: true }).fill("#14161A");
  await page.getByLabel("Phone number").fill("+91 98400 12345");
  await page.getByLabel("WhatsApp number").fill("+91 98400 54321");
  await page.getByLabel("Email").fill("sales@marina.example");

  // The preview changes at once; the live shop does not.
  await expect(preview.getByText("Marina Mobiles").first()).toBeVisible();
  const button = preview.getByText("Order now");
  await expect(button).toHaveCSS("background-color", "rgb(242, 183, 5)");
  await expect(button).toHaveCSS("color", "rgb(0, 0, 0)"); // dark text on a light brand colour
  await expect(page.getByTestId("contrast")).toContainText("darkened on light backgrounds");
  const visitor = await browser.newPage({ baseURL, storageState: { cookies: [], origins: [] } });
  await visitor.goto("/");
  await expect(visitor.getByRole("link", { name: "Handset House, home" })).toBeVisible();

  await page.getByLabel("Favicon").setInputFiles({ name: "icon.png", mimeType: "image/png", buffer: await image("#f2b705", 64, 64) });
  await expect(page.getByAltText("Current favicon")).toBeVisible();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Brand saved")).toBeVisible();

  await visitor.reload();
  await expect(visitor.getByRole("link", { name: "Marina Mobiles, home" })).toBeVisible();
  await expect(visitor).toHaveTitle(/^Marina Mobiles/);
  await expect(visitor.getByTestId("tagline")).toHaveText("Phones by the sea, tested by hand. ");
  await expect(visitor.getByRole("link", { name: "WhatsApp us" })).toHaveAttribute("href", /wa\.me\/919840054321/);
  await expect(visitor.getByRole("link", { name: "sales@marina.example" })).toBeVisible();
  expect(await visitor.locator('link[rel="icon"]').getAttribute("href")).toMatch(/^\/media\/favicon\//);
  await visitor.goto("/phones/novara-n1");
  await expect(visitor.getByRole("button", { name: "Order now" })).toHaveCSS("background-color", "rgb(242, 183, 5)");
  await expect(visitor.getByRole("main").getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+919840012345");

  // The dashboard follows the brand too.
  await page.goto("/admin");
  await expect(page.getByText("Marina Mobiles").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Overview" })).toHaveCSS("background-color", "rgb(242, 183, 5)");

  await page.goto("/admin/brand-settings");
  await page.getByLabel("Brand logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: await image("#0b6b57", 300, 90) });
  await expect(page.getByAltText("Current brand logo")).toBeVisible();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Brand saved")).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByRole("banner").getByRole("img", { name: "Marina Mobiles" })).toBeVisible();

  await page.getByLabel("Primary colour", { exact: true }).fill("#12");
  await expect(page.getByText("Use a 6-digit HEX colour")).toBeVisible();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "6-digit HEX" })).toBeVisible();

  await page.getByRole("button", { name: "Reset to Default" }).click();
  await page.getByRole("button", { name: "Reset brand" }).click();
  await expect(page.getByLabel("Company name")).toHaveValue("Handset House");
  await visitor.reload();
  await expect(visitor.getByRole("link", { name: "Handset House, home" })).toBeVisible();
  await visitor.close();
});

test("store settings: a new payment method appears at checkout", async ({ page }) => {
  await page.goto("/admin/store-settings");
  await page.getByRole("button", { name: "Add payment method" }).click();
  await page.getByLabel("Name", { exact: true }).last().fill("Cheque on delivery");
  await page.getByLabel("Delivery fee (₹)").fill("99");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Store settings saved")).toBeVisible();
  await addToCart(page, "lumio-bloom-5-lite");
  await page.goto("/checkout");
  await expect(page.getByLabel("Cheque on delivery")).toBeVisible();
  await expect(page.getByTestId("order-total")).toHaveText("₹14,098");
});
