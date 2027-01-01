import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { OWNER_STATE, watchErrors } from "./helpers";

const SHOP = ["/", "/phones", "/phones/novara-n1-ultra", "/compare?ids=1,4", "/cart", "/track", "/contact"];
const ADMIN = ["/admin", "/admin/orders", "/admin/inquiries", "/admin/products", "/admin/products/1", "/admin/inventory", "/admin/brands", "/admin/banners", "/admin/brand-settings", "/admin/store-settings", "/admin/users"];

async function check(page: import("@playwright/test").Page, path: string) {
  const errors = watchErrors(page);
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), "horizontal overflow").toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.failureSummary?.split("\n")[1] ?? ""}`).join(" | ")}`)).toEqual([]);
  expect(errors).toEqual([]);
}

// Reduced motion makes every reveal instant, so colours are measured in their final state.
for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ contextOptions: { reducedMotion: "reduce" } });
    test.beforeEach(({ page }) => page.addInitScript((t) => localStorage.setItem("theme", t), theme));
    for (const path of SHOP) test(`shop ${path} is accessible and fits the screen`, ({ page }) => check(page, path));
    test.describe("admin", () => {
      test.use({ storageState: OWNER_STATE });
      for (const path of ADMIN) test(`${path} is accessible and fits the screen`, ({ page }) => check(page, path));
    });
  });
}

test("theme choice is remembered", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: /Switch between light and dark/ }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("keyboard: skip link, menus and colour choice", async ({ page }) => {
  await page.goto("/phones/novara-n1-ultra");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  const colours = page.getByRole("radiogroup", { name: "Colour" });
  await colours.getByRole("radio", { checked: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(colours.getByRole("radio", { name: "Copper" })).toBeFocused();
  await expect(colours.getByRole("radio", { name: "Copper" })).toBeChecked();
});

test("product pages publish structured data, and the sitemap lists them", async ({ page, request }) => {
  await page.goto("/phones/novara-n1");
  const data = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
  expect(data).toMatchObject({ "@type": "Product", name: "Novara N1" });
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/phones/novara-n1");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
});
