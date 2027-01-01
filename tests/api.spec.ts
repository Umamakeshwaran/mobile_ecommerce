import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { createPhone, orderBody, OWNER_STATE, stockOf } from "./helpers";

test.describe("orders", () => {
  test.use({ storageState: OWNER_STATE });

  test("the last unit is sold only once", async ({ request }) => {
    const { variantId } = await createPhone(request, "Race Phone", 1);
    const results = await Promise.all(Array.from({ length: 6 }, () => request.post("/api/orders", { data: orderBody(variantId, 1, 10000) })));
    expect(results.map((r) => r.status()).sort()).toEqual([200, 409, 409, 409, 409, 409]);
    expect(await stockOf(request, variantId)).toBe(0);
  });

  test("a repeated submit returns the same order", async ({ request }) => {
    const { variantId } = await createPhone(request, "Repeat Phone", 5);
    const data = orderBody(variantId, 2, 20000);
    const [a, b] = await Promise.all([request.post("/api/orders", { data }), request.post("/api/orders", { data })]);
    const c = await request.post("/api/orders", { data });
    const references = await Promise.all([a, b, c].map(async (r) => (await r.json()).reference));
    expect(new Set(references).size).toBe(1);
    expect(await stockOf(request, variantId)).toBe(3);
  });

  test("prices come from the server and bad input is refused", async ({ request }) => {
    const { variantId } = await createPhone(request, "Price Phone", 5);
    const post = (data: object) => request.post("/api/orders", { data });
    expect((await post(orderBody(variantId, 1, 1))).status()).toBe(409);
    expect((await post(orderBody(variantId, -1, 10000))).status()).toBe(400);
    expect((await post(orderBody(variantId, 6, 60000))).status()).toBe(400);
    expect((await post(orderBody(99999999, 1, 10000))).status()).toBe(409);
    expect((await post(orderBody(variantId, 1, 10000, { paymentMethod: "cod" }))).status()).toBe(400); // delivery only
    expect((await request.post("/api/orders", { headers: { "Content-Type": "application/json" }, data: "{nope" })).status()).toBe(400);
    expect(await stockOf(request, variantId)).toBe(5);
  });

  test("cancelling returns stock once, and final orders stay final", async ({ request }) => {
    const { variantId } = await createPhone(request, "Cancel Phone", 4);
    const { reference } = await (await request.post("/api/orders", { data: orderBody(variantId, 2, 20000) })).json();
    expect(await stockOf(request, variantId)).toBe(2);
    const id = /\/admin\/orders\/(\d+)/.exec(await (await request.get(`/admin/orders?q=${reference}`)).text())![1];
    const patch = (status: string) => request.patch(`/api/admin/orders/${id}`, { data: { status } });
    expect((await patch("delivered")).status()).toBe(409); // can't skip confirmation
    expect((await patch("cancelled")).status()).toBe(200);
    expect((await patch("cancelled")).status()).toBe(409);
    expect((await patch("confirmed")).status()).toBe(409);
    expect(await stockOf(request, variantId)).toBe(4);
  });
});

test.describe("access control", () => {
  const ADMIN_CALLS = [["POST", "products"], ["PUT", "products/1"], ["DELETE", "products/1"], ["PATCH", "variants"], ["POST", "media"], ["PUT", "brand"], ["DELETE", "brand"], ["PUT", "store"], ["POST", "brands"], ["DELETE", "categories/1"], ["POST", "banners"], ["POST", "users"], ["PATCH", "orders/1"], ["PATCH", "inquiries/1"], ["GET", "export/orders"]] as const;

  test("every admin endpoint refuses visitors", async ({ request }) => {
    for (const [method, path] of ADMIN_CALLS) expect((await request.fetch(`/api/admin/${path}`, { method, data: {} })).status(), `${method} ${path}`).toBe(401);
  });

  test("staff and manager roles are limited", async ({ browser, playwright, baseURL }) => {
    const owner = await playwright.request.newContext({ baseURL, storageState: OWNER_STATE });
    for (const role of ["staff", "manager"] as const) {
      const account = { email: `${role}-${Date.now()}@test.example`, password: "another-test-pass" };
      expect((await owner.post("/api/admin/users", { data: { ...account, name: `Test ${role}`, role } })).status()).toBe(200);
      const context = await browser.newContext({ baseURL });
      expect((await context.request.post("/api/auth/login", { data: account })).status()).toBe(200);
      const call = async (method: string, path: string) => (await context.request.fetch(`/api/admin/${path}`, { method, data: method === "GET" ? undefined : {} })).status();
      expect(await call("PUT", "brand")).toBe(403);
      expect(await call("POST", "users")).toBe(403);
      expect(await call("POST", "products")).toBe(role === "staff" ? 403 : 400); // 400: allowed, but the body is empty
      expect(await call("GET", "export/orders")).toBe(200);
      const page = await context.newPage();
      await page.goto("/admin/brand-settings");
      await expect(page.getByText("Your role doesn’t include that page")).toBeVisible();
      await expect(page.getByRole("link", { name: "Brand settings" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Products", exact: true })).toHaveCount(role === "staff" ? 0 : 1);
      // Switching the account off ends its session straight away.
      const id = Number(new RegExp(`\\\\"id\\\\":(\\d+),\\\\"name\\\\":\\\\"Test ${role}\\\\",\\\\"email\\\\":\\\\"${account.email}`).exec(await (await owner.get("/admin/users")).text())![1]);
      expect((await owner.patch(`/api/admin/users/${id}`, { data: { active: false } })).status()).toBe(200);
      expect(await call("GET", "export/orders")).toBe(401);
      await context.close();
    }
    await owner.dispose();
  });

  test("cross-site requests are blocked", async ({ playwright, baseURL }) => {
    const owner = await playwright.request.newContext({ baseURL, storageState: OWNER_STATE, extraHTTPHeaders: { Origin: "https://evil.example" } });
    expect((await owner.delete("/api/admin/brand")).status()).toBe(403);
    await owner.dispose();
  });

  test("repeated wrong passwords are slowed down", async ({ request }) => {
    const attempt = () => request.post("/api/auth/login", { data: { email: "nobody@test.example", password: "guess" } });
    for (let i = 0; i < 8; i++) expect((await attempt()).status()).toBe(401);
    expect((await attempt()).status()).toBe(429);
  });
});

test.describe("uploads and exports", () => {
  test.use({ storageState: OWNER_STATE });
  const send = (request: import("@playwright/test").APIRequestContext, name: string, mimeType: string, buffer: Buffer, purpose = "product") => request.post("/api/admin/media", { multipart: { purpose, file: { name, mimeType, buffer } } });

  test("images are re-encoded and unsafe files refused", async ({ request }) => {
    const png = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#468" } }).png().toBuffer();
    const { url } = await (await send(request, "a.png", "image/png", png)).json();
    const stored = await request.get(url);
    expect(stored.headers()["content-type"]).toBe("image/webp");
    expect((await sharp(await stored.body()).metadata()).width).toBe(1600);
    const svg = await (await send(request, "logo.svg", "image/svg+xml", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><script>alert(1)</script><rect width="40" height="40"/></svg>'), "logo")).json();
    expect((await request.get(svg.url)).headers()["content-type"]).toBe("image/png");
    expect((await send(request, "x.png", "image/png", Buffer.from("<html>"))).status()).toBe(400);
    expect((await send(request, "x.glb", "model/gltf-binary", Buffer.from("not a model"), "model")).status()).toBe(400);
    expect((await request.get("/media/..%2f..%2f..%2fpackage.json")).status()).toBe(404);
  });

  test("CSV exports follow filters and defuse formulas", async ({ request }) => {
    await request.post("/api/inquiries", { data: { name: "=HYPERLINK(1)", phone: "9876512345", email: "", message: "Formula, \"quoted\"", productId: null } });
    const csv = await (await request.get("/api/admin/export/inquiries?q=9876512345")).text();
    expect(csv.trim().split("\r\n")).toHaveLength(2);
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(csv).toContain('"Formula, ""quoted"""');
    const delivered = await (await request.get("/api/admin/export/orders?status=delivered")).text();
    expect(delivered.trim().split("\r\n").slice(1).every((l) => l.includes(",delivered,"))).toBe(true);
    expect((await (await request.get("/api/admin/export/products")).text())).toContain("NOVARA-N1-ULTRA-GRAPHITE-12-256");
  });

  test("drafts are hidden from customers but staff can preview", async ({ request, playwright, baseURL }) => {
    const { slug } = await createPhone(request, "Secret Phone", 2, { status: "draft" });
    const visitor = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    expect((await visitor.get(`/phones/${slug}`)).status()).toBe(404);
    expect(await (await visitor.get("/phones?q=secret")).text()).toContain("No phones match");
    expect((await request.get(`/phones/${slug}`)).status()).toBe(200);
    await visitor.dispose();
  });
});
