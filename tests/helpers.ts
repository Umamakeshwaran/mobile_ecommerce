import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const OWNER = { email: "owner@test.example", password: "test-only-password" };
export const OWNER_STATE = ".data/owner-state.json";

/** Console errors and uncaught exceptions seen on a page. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}

export async function addToCart(page: Page, slug: string) {
  await page.goto(`/phones/${slug}`);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("added to your cart")).toBeVisible();
}

export async function fillDelivery(page: Page, name: string, phone = "9876543210") {
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Street address").fill("14 Test Lane, T. Nagar");
  await page.getByLabel("City").fill("Chennai");
  await page.getByLabel("State").fill("Tamil Nadu");
  await page.getByLabel("PIN code").fill("600017");
}

export const orderBody = (variantId: number, quantity: number, expectedTotal: number, extra: object = {}) => ({
  items: [{ variantId, quantity }], name: "API Tester", phone: "9876500000", email: "", fulfilment: "pickup", address: "", city: "", state: "", pincode: "",
  paymentMethod: "in-store", notes: "", expectedTotal, idempotencyKey: crypto.randomUUID(), ...extra,
});

/** Creates a published phone with one option and returns its ids. */
export async function createPhone(request: APIRequestContext, name: string, stock = 5, change: object = {}) {
  const slug = `test-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  const res = await request.post("/api/admin/products", { data: {
    name, slug, brandId: 1, categoryId: null, tagline: "", description: "", warranty: "", deliveryInfo: "", highlights: [], specs: [], status: "published", featured: false, media: [],
    variants: [{ sku: slug, colorName: "Black", colorHex: "#111111", ramGb: 8, storageGb: 128, price: 10000, mrp: 12000, stock }], ...change,
  } });
  expect(res.status(), await res.text()).toBe(200);
  const { id } = await res.json();
  const html = await (await request.get(`/phones/${slug}`)).text();
  const variantId = Number(/\\"id\\":(\d+),\\"productId\\":\d+,\\"sku\\"/.exec(html)?.[1]);
  return { id: id as number, slug, variantId };
}
export const stockOf = async (request: APIRequestContext, variantId: number) => (await (await request.get(`/api/cart?ids=${variantId}`)).json()).lines[0].stock as number;
