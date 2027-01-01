import { expect, test } from "@playwright/test";
import { addToCart, fillDelivery, watchErrors } from "./helpers";

test("home shows banners, lets you switch phone and colour, and features products", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Featured phones" });
  await expect(hero.getByRole("heading", { level: 1, name: "Hold it up to the light." })).toBeVisible();
  const tone = () => hero.evaluate((el) => (el as HTMLElement).style.getPropertyValue("--tone"));
  const before = await tone();
  await hero.getByRole("radio", { name: "Copper" }).click();
  await expect(hero.getByText("Copper", { exact: true })).toBeVisible();
  expect(await tone()).not.toBe(before);
  await hero.getByRole("button", { name: "Kestrel K9 Pro" }).click();
  await expect(hero.getByRole("heading", { level: 1 })).toHaveAccessibleName("144 Hz, all match long.");
  await expect(page.getByRole("region", { name: "On the front shelf" }).getByRole("article")).toHaveCount(6);
  await hero.getByRole("link", { name: "Explore K9 Pro" }).click();
  await expect(page).toHaveURL(/kestrel-k9-pro/);
  expect(errors).toEqual([]);
});

test.describe("catalogue", () => {
  test("filters by brand, RAM, storage, price and availability", async ({ page, isMobile }) => {
    await page.goto("/phones");
    await expect(page.getByRole("status").filter({ hasText: /\d+ phones/ })).toBeVisible();
    const open = async () => { if (isMobile) await page.getByRole("button", { name: /^Filters/ }).click(); };
    const panel = isMobile ? page.getByRole("dialog") : page.getByRole("complementary", { name: "Filters" });
    await open();
    await panel.getByLabel(/Novara/).check();
    await expect(page).toHaveURL(/brand=novara/);
    await panel.getByLabel("12 GB", { exact: true }).check({ force: true });
    await expect(page).toHaveURL(/ram=12/);
    await panel.getByLabel("512 GB").check({ force: true });
    await expect(page).toHaveURL(/storage=512/);
    await panel.getByLabel("To (₹)").fill("80000");
    await panel.getByRole("button", { name: "Apply price" }).click();
    await expect(page).toHaveURL(/max=80000/);
    await panel.getByLabel("In stock only").check();
    await expect(page).toHaveURL(/stock=in/);
    if (isMobile) await panel.getByRole("button", { name: /^Show/ }).click();
    // Of the three Novara phones only the Lens Pro has 12 GB + 512 GB under ₹80,000.
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByRole("article")).toContainText("Lens Pro");
    await expect(page.getByRole("article")).toContainText("₹71,999");
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page.getByRole("button", { name: "Clear all" })).toBeHidden();
    await expect(page).not.toHaveURL(/brand=/);
  });

  test("searches, sorts and explains empty results", async ({ page, isMobile }) => {
    await page.goto("/");
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("searchbox", { name: "Search phones" }).locator("visible=true").fill("bloom lumio");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("bloom lumio");
    await expect(page.getByRole("article")).toHaveCount(2);
    await page.getByLabel("Sort by").selectOption("price-asc");
    await expect(page).toHaveURL(/sort=price-asc/);
    await expect(page.getByRole("article").first()).toContainText("Bloom 5 Lite");
    await page.getByLabel("Sort by").selectOption("price-desc");
    await expect(page.getByRole("article").first()).not.toContainText("Lite");
    await page.goto("/phones?q=100%25");
    await expect(page.getByRole("heading", { name: "No phones match" })).toBeVisible();
    await page.getByRole("link", { name: "Show all phones" }).click();
    await expect(page.getByRole("article").first()).toBeVisible();
  });

  test("survives hand-edited filter values", async ({ page }) => {
    const res = await page.goto("/phones?ram=abc&storage=-1&min=x&max=1e99&page=-4&sort=drop&brand=');--");
    expect(res?.status()).toBe(200);
  });
});

test("product page: options change price, stock, pictures and links", async ({ page }) => {
  await page.goto("/phones/novara-n1-ultra");
  await expect(page.getByRole("heading", { level: 1, name: "N1 Ultra" })).toBeVisible();
  await expect(page.getByText("₹1,09,999").first()).toBeVisible();
  await expect(page.getByText("12% off").first()).toBeVisible();
  await page.getByRole("radio", { name: /512 GB/ }).check({ force: true });
  await expect(page.getByText("₹1,24,999").first()).toBeVisible();
  await page.getByRole("radio", { name: "Graphite" }).click();
  await expect(page.getByRole("img", { name: /N1 Ultra in Graphite, front and back/ })).toBeVisible();
  await expect(page).toHaveURL(/option=\d+/);
  await expect(page.getByTestId("stock")).toHaveText(/In stock|Only \d+ left|Sold out/);
  const whatsapp = page.getByRole("main").getByRole("link", { name: "WhatsApp" });
  await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\/919000000000\?text=.*N1%20Ultra.*Graphite/);
  await expect(page.getByRole("main").getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+919000000000");
  await expect(page.getByRole("heading", { name: "Specifications" })).toBeVisible();
  await expect(page.getByText("3120 × 1440")).toBeVisible();
  await expect(page.getByText(/1 year manufacturer warranty/)).toBeVisible();
  // The shared link opens the same option.
  await page.reload();
  await expect(page.getByRole("radio", { name: "Graphite" })).toBeChecked();
});

test("sold-out option can't be bought", async ({ page }) => {
  await page.goto("/phones/orbit-a3");
  await page.getByRole("radio", { name: "Leaf" }).click();
  await expect(page.getByTestId("stock")).toHaveText("Sold out in this option");
  await expect(page.getByRole("button", { name: "Add to cart" })).toBeHidden();
});

test("wishlist is remembered", async ({ page }) => {
  await page.goto("/phones");
  await page.getByRole("button", { name: "Save Novara N1 to wishlist" }).click();
  await page.goto("/wishlist");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.reload();
  await page.getByRole("button", { name: "Save Novara N1 to wishlist" }).click();
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

test("comparison lines up two phones and can be shared", async ({ page, browser }) => {
  await page.goto("/phones");
  await page.getByRole("button", { name: "Compare Novara N1 Ultra" }).click();
  await page.getByRole("button", { name: "Compare Kestrel K9 Pro" }).click();
  await page.goto("/compare");
  await expect(page).toHaveURL(/ids=\d+,\d+|ids=\d+%2C\d+/);
  const table = page.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveCount(2);
  await expect(table.getByRole("row", { name: /Refresh rate/ })).toContainText("144 Hz");
  const other = await browser.newPage();
  await other.goto(page.url());
  await expect(other.getByRole("columnheader")).toHaveCount(2);
  await other.close();
  await page.getByRole("button", { name: "Remove Kestrel K9 Pro from comparison" }).click();
  await expect(table.getByRole("columnheader")).toHaveCount(1);
  await page.getByRole("button", { name: "Remove Novara N1 Ultra from comparison" }).click();
  await expect(page.getByText("Pick phones to compare")).toBeVisible();
});

test("delivery order: cart, validation, confirmation and tracking", async ({ page }) => {
  await addToCart(page, "orbit-a7");
  await page.goto("/cart");
  await expect(page.getByTestId("cart-total")).toHaveText("₹19,148"); // 18,999 + 149 delivery
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await expect(page.getByTestId("cart-total")).toHaveText("₹37,998"); // free delivery above 20,000
  await page.getByRole("link", { name: "Continue to order" }).click();

  await page.getByLabel("City").fill("Chennai");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Enter your full name")).toBeVisible();
  await expect(page.getByText("Enter a 6-digit PIN code")).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await expect(page.getByLabel("City")).toHaveValue("Chennai"); // nothing typed is lost

  await fillDelivery(page, "Priya Test");
  await page.getByLabel("UPI or bank transfer to seller").check();
  await page.getByLabel("Notes for the seller").fill("Please call after 6 pm");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "We have your order" })).toBeVisible();
  const reference = await page.getByTestId("order-reference").innerText();
  expect(reference).toMatch(/^ORD-[2-9A-Z]{7}$/);
  await expect(page.getByText("UPI or bank transfer to seller")).toBeVisible();
  await expect(page.getByText("Please call after 6 pm")).toBeVisible();

  await page.goto("/cart");
  await expect(page.getByText("Your cart is empty")).toBeVisible();
  await page.goto("/track");
  await page.getByLabel("Order number").fill(reference.toLowerCase());
  await page.getByLabel("Phone number").fill("9000000001");
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByText("No order matches")).toBeVisible();
  await page.getByLabel("Phone number").fill("+91 98765 43210");
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByTestId("order-reference")).toHaveText(reference);
});

test("store collection order needs no address", async ({ page }) => {
  await page.goto("/phones/novara-lens-pro");
  await page.getByRole("button", { name: "Order now" }).first().click();
  await page.getByLabel(/Collect in store/).check();
  await expect(page.getByLabel("Street address")).toBeHidden();
  await expect(page.getByLabel("Cash on delivery")).toBeHidden();
  await page.getByLabel("Full name").fill("Arun Test");
  await page.getByLabel("Phone number").fill("9876543211");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByTestId("order-reference")).toBeVisible();
  await expect(page.getByText("Pay in store")).toBeVisible();
  await expect(page.getByText("Ready to collect")).toBeVisible();
});

test("inquiry from a product page and from contact", async ({ page }) => {
  await page.goto("/phones/lumio-bloom-5");
  await page.getByRole("button", { name: "Ask a question" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Send inquiry" }).click();
  await expect(dialog.getByText("Enter your full name")).toBeVisible();
  await dialog.getByLabel("Full name").fill("Meena Test");
  await dialog.getByLabel("Phone number").fill("9876543212");
  await dialog.getByLabel("Your question").fill("Is Coral available this week?");
  await dialog.getByRole("button", { name: "Send inquiry" }).click();
  await expect(dialog.getByTestId("inquiry-reference")).toHaveText(/^INQ-/);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.goto("/contact");
  await page.getByLabel("Full name").fill("Ravi Test");
  await page.getByLabel("Phone number").fill("9876543213");
  await page.getByLabel("Your question").fill("Do you offer bulk pricing?");
  await page.getByRole("button", { name: "Send inquiry" }).click();
  await expect(page.getByTestId("inquiry-reference")).toBeVisible();
});

test("unknown pages return 404", async ({ page }) => {
  expect((await page.goto("/phones/does-not-exist"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: /can.t find that page/ })).toBeVisible();
  expect((await page.goto("/order/not-a-token"))?.status()).toBe(404);
});
