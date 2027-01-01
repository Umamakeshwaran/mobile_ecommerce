import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createPhone, orderBody, OWNER_STATE, stockOf } from "./helpers";

test.use({ storageState: OWNER_STATE });
const file = (path: string, name: string, mimeType = "image/webp") => ({ name, mimeType, buffer: readFileSync(`public/demo/${path}`) });

test("overview charts sales, orders, stock and inquiries", async ({ page }) => {
  await page.goto("/admin");
  for (const name of ["Sales per day", "Best sellers, units", "Orders by status", "Stock by brand, units", "All inquiries", "Needs restocking", "Latest orders"]) await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByRole("img", { name: /Daily sales/ }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("status").filter({ hasText: /orders?$/ })).toBeVisible();
  await page.getByText("View as table").click();
  await expect(page.getByRole("region", { name: "Daily sales table" }).getByRole("row")).toHaveCount(31);
  await page.getByRole("link", { name: "7 days" }).click();
  await expect(page.getByText("Last 7 days")).toBeVisible();
});

test("product: create with media, publish, edit, unpublish and delete", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/admin/products/new");
  await page.getByLabel("Brand", { exact: true }).selectOption({ label: "Orbit" });
  await page.getByLabel("Product name").fill("Z9 Test");
  await expect(page.getByLabel("Web address name")).toHaveValue("orbit-z9-test");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Name each colour")).toBeVisible();

  const option = page.getByRole("group", { name: "Option 1" });
  await option.getByLabel("Colour").fill("Teal");
  await option.getByLabel("MRP (₹)").fill("30000");
  await option.getByLabel("Price (₹)").fill("27000");
  await expect(option.getByText("10% off")).toBeVisible();
  await option.getByLabel("Stock").fill("7");
  await option.getByLabel("SKU").focus();
  await expect(option.getByLabel("SKU")).toHaveValue("ORBIT-Z9-TEST-TEAL-8-128");
  await page.getByRole("button", { name: "Duplicate" }).click();
  const second = page.getByRole("group", { name: "Option 2" });
  await second.getByLabel("Storage (GB)").fill("256");
  await second.getByLabel("SKU").focus();

  await page.getByLabel("Add to colour").selectOption("Teal");
  await page.getByLabel("Add pictures").setInputFiles([file("lumio-bloom-5/lagoon/front.webp", "front.webp"), file("lumio-bloom-5/lagoon/back.webp", "back.webp")]);
  await expect(page.getByText("Pictures added")).toBeVisible();
  const frames = Array.from({ length: 24 }, (_, i) => file(`lumio-bloom-5/lagoon/spin-${String(i).padStart(2, "0")}.webp`, `f-${i + 1}.webp`));
  await page.getByLabel("Add 360° frames").setInputFiles(frames.slice(0, 3));
  await expect(page.getByText("needs at least 8 pictures")).toBeVisible();
  await page.getByLabel("Add 360° frames").setInputFiles(frames);
  await expect(page.getByText("360°, 24 frames")).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Add 3D model (.glb)").setInputFiles(file("novara-n1/model.glb", "model.glb", "model/gltf-binary"));
  await expect(page.getByText("3D model added")).toBeVisible();
  await page.getByRole("button", { name: "Add to Display" }).click();
  await page.getByRole("group", { name: "Group Display" }).getByLabel("Name", { exact: true }).fill("Screen");
  await page.getByRole("group", { name: "Group Display" }).getByLabel("Value").fill("6.1-inch test panel");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/products\/\d+$/);
  const editUrl = page.url();

  await page.goto("/phones/orbit-z9-test");
  await expect(page.getByText("₹27,000").first()).toBeVisible();
  await expect(page.getByText("6.1-inch test panel")).toBeVisible();
  await page.getByRole("button", { name: "360°", exact: true }).click();
  await expect(page.getByRole("slider", { name: "Rotate" })).toBeEnabled();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator("canvas")).toBeVisible({ timeout: 25_000 });

  await page.goto(editUrl);
  await page.getByRole("group", { name: "Option 1" }).getByLabel("Price (₹)").fill("25500");
  await page.getByLabel("Tagline").fill("Edited in a test");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.waitForEvent("load");
  await page.goto("/phones/orbit-z9-test");
  await expect(page.getByText("₹25,500").first()).toBeVisible();
  await expect(page.getByText("Edited in a test")).toBeVisible();

  await page.goto("/admin/products?q=z9");
  await page.getByRole("button", { name: "Unpublish Orbit Z9 Test" }).click();
  await expect(page.getByRole("button", { name: "Publish Orbit Z9 Test" })).toBeVisible();
  await page.goto(editUrl);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/products$/);
  expect((await page.goto("/phones/orbit-z9-test"))?.status()).toBe(404);
});

test("prices and stock: bulk discount and edits reach the shop", async ({ page, request }) => {
  const { slug, variantId } = await createPhone(request, "Bulk Phone", 3);
  await page.goto("/admin/inventory?q=Bulk+Phone");
  await page.getByLabel(/^Select Novara Bulk Phone/).first().check();
  await page.getByLabel("Discount off MRP (%)").fill("25");
  await page.getByRole("button", { name: /Apply to 1/ }).click();
  await page.getByLabel(/^Stock for Novara Bulk Phone/).first().fill("42");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("1 option updated")).toBeVisible();
  expect(await stockOf(request, variantId)).toBe(42);
  await page.goto(`/phones/${slug}`);
  await expect(page.getByText("₹9,000").first()).toBeVisible();
  await expect(page.getByText("25% off").first()).toBeVisible();
});

test("order: find it, move it forward, record payment, and the customer sees it", async ({ page, request }) => {
  const { variantId } = await createPhone(request, "Flow Phone", 3);
  const { reference, accessToken } = await (await request.post("/api/orders", { data: orderBody(variantId, 1, 10000) })).json();
  await page.goto("/admin/orders");
  await page.getByRole("searchbox").fill(reference);
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("link", { name: reference }).click();
  await page.getByLabel(/Note for the history/).fill("Spoke to customer");
  await page.getByRole("button", { name: "Confirm order" }).click();
  await expect(page.getByText("Spoke to customer")).toBeVisible();
  await page.getByRole("button", { name: "Mark as packed" }).click();
  await page.getByRole("button", { name: "Mark as delivered" }).click();
  await expect(page.getByText("its status is final")).toBeVisible();
  await page.getByLabel("Payment").selectOption("paid");
  await expect(page.getByText("Payment status updated")).toBeVisible();
  await page.goto(`/order/${accessToken}`);
  await expect(page.getByRole("heading", { name: "Your order is complete" })).toBeVisible();
  await expect(page.getByText("Paid", { exact: true })).toBeVisible();
});

test("order list filters and exports CSV", async ({ page }) => {
  await page.goto("/admin/orders");
  await page.getByLabel("Status").selectOption("cancelled");
  await expect(page).toHaveURL(/status=cancelled/);
  for (const row of await page.getByRole("row").filter({ hasText: "ORD-" }).all()) await expect(row).toContainText("Cancelled");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/^orders-.*\.csv$/);
});

test("inquiry: update status and notes", async ({ page, request }) => {
  const { reference } = await (await request.post("/api/inquiries", { data: { name: "Inbox Tester", phone: "9876599999", email: "", message: "Please call me back", productId: 1 } })).json();
  await page.goto(`/admin/inquiries?q=${reference}`);
  await page.getByRole("button", { name: `Open inquiry ${reference}` }).click();
  const dialog = page.getByRole("dialog", { name: "Inbox Tester" });
  await expect(dialog.getByText("Please call me back")).toBeVisible();
  await dialog.getByLabel("Status").selectOption("contacted");
  await dialog.getByLabel(/Staff notes/).fill("Called, will visit Saturday");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Inbox Tester/ })).toContainText("Contacted");
});

test("phone brands and categories: add, edit, protect and delete", async ({ page }) => {
  for (const [path, noun] of [["brands", "brand"], ["categories", "category"]]) {
    await page.goto(`/admin/${path}`);
    await page.getByRole("button", { name: `Add ${noun}` }).click();
    await page.getByLabel("Name", { exact: true }).fill("Temporary");
    await page.getByRole("button", { name: `Save ${noun}` }).click();
    await page.getByRole("button", { name: "Edit Temporary" }).click();
    await page.getByLabel(/Description/).fill("Edited description");
    await page.getByRole("button", { name: `Save ${noun}` }).click();
    await expect(page.getByRole("cell", { name: "Edited description" })).toBeVisible();
    await page.getByRole("button", { name: "Delete Temporary" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("cell", { name: "Temporary", exact: true })).toHaveCount(0);
  }
  await page.goto("/admin/brands");
  await page.getByRole("button", { name: "Delete Kestrel" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Other records still use this item")).toBeVisible();
});

test("homepage banner: add, hide and delete", async ({ page }) => {
  await page.goto("/admin/banners");
  await page.getByRole("button", { name: "Add banner" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Headline").fill("Test banner headline");
  await dialog.getByRole("button", { name: "Save banner" }).click();
  await expect(dialog.getByText("Choose a phone or upload an image")).toBeVisible();
  await dialog.getByLabel("Phone to show").selectOption({ label: "Orbit A9 Max" });
  await expect(dialog.getByLabel("Button link")).toHaveValue("/phones/orbit-a9-max");
  await dialog.getByRole("button", { name: "Save banner" }).click();
  await expect(dialog).toBeHidden();
  await page.goto("/");
  await page.getByRole("button", { name: "Orbit A9 Max", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Test banner headline");
  await page.goto("/admin/banners");
  await page.getByLabel("Show Test banner headline").click();
  await expect(page.getByText("Banner hidden")).toBeVisible();
  await page.getByRole("button", { name: /Delete .Test banner headline/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Test banner headline" })).toHaveCount(0);
});

test("team: an admin can't lock themselves out", async ({ page }) => {
  await page.goto("/admin/users");
  await expect(page.getByLabel("Role of Store owner")).toBeDisabled();
  await page.getByRole("button", { name: "Add person" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Temp Person");
  await dialog.getByLabel("Email").fill("temp-person@test.example");
  await dialog.getByLabel("Password").fill("short");
  await dialog.getByRole("button", { name: "Add person" }).click();
  await expect(dialog.getByText("Use at least 10 characters")).toBeVisible();
  await dialog.getByLabel("Password").fill("long-enough-pass");
  await dialog.getByRole("button", { name: "Add person" }).click();
  await page.getByRole("button", { name: "Delete Temp Person" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("temp-person@test.example")).toHaveCount(0);
});

test("sign out ends the session", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  await context.request.post("/api/auth/login", { data: { email: "owner@test.example", password: "test-only-password" } });
  const page = await context.newPage();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login/);
  await context.close();
});
