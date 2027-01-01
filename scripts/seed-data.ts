import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "../src/db";
import { loadProducts } from "../src/db/load";
import * as t from "../src/db/schema";
import { DEFAULT_BRAND } from "../src/lib/brand";
import type { OrderStatus } from "../src/lib/constants";
import { hashPassword } from "../src/lib/password";
import { DEFAULT_STORE } from "../src/lib/store-settings";
import { brands, categories, products, slug, SPIN_FRAMES, VIEWS } from "./demo-media/catalogue.mjs";

type Specs = Partial<Record<string, string>>;
const SPEC_LAYOUT: [string, [string, string][]][] = [
  ["Display", [["Screen", "display"], ["Resolution", "resolution"], ["Refresh rate", "refresh"]]],
  ["Performance", [["Processor", "chip"], ["Software", "os"]]],
  ["Camera", [["Main camera", "main"], ["Ultra-wide", "ultra"], ["Telephoto", "tele"], ["Front camera", "front"]]],
  ["Battery", [["Capacity", "battery"], ["Charging", "charging"]]],
  ["Body", [["Dimensions", "size"], ["Weight", "weight"], ["Water and dust rating", "ip"], ["SIM", "sim"]]],
];
const specGroups = (specs: Specs): t.SpecGroup[] =>
  SPEC_LAYOUT.map(([group, rows]) => ({ group, items: rows.flatMap(([label, key]) => (specs[key] ? [{ label, value: specs[key]! }] : [])) }));

const VIEW_ALT: Record<string, string> = {
  angle: "front and back", front: "front with the screen on", back: "back panel", side: "side profile", camera: "rear camera close-up",
};

export async function seedEssentials(db: Db, admin: { email: string; password: string }) {
  const saved = (await db.select({ key: t.settings.key }).from(t.settings)).map((r) => r.key);
  for (const [key, value] of Object.entries({ brand: DEFAULT_BRAND, store: DEFAULT_STORE })) if (!saved.includes(key)) await db.insert(t.settings).values({ key, value });
  const email = admin.email.trim().toLowerCase();
  const [existing] = await db.select().from(t.users).where(eq(t.users.email, email));
  if (existing) return false;
  await db.insert(t.users).values({ email, name: "Store owner", role: "admin", passwordHash: await hashPassword(admin.password) });
  return true;
}

export async function seedCatalogue(db: Db) {
  const [any] = await db.select({ id: t.products.id }).top(1).from(t.products);
  if (any) return false;

  await db.transaction(async (tx) => {
    await tx.insert(t.brands).values(brands.map((b, sort) => ({ ...b, sort })));
    await tx.insert(t.categories).values(categories.map((c, sort) => ({ ...c, sort })));
    const brandRows = await tx.select().from(t.brands);
    const categoryRows = await tx.select().from(t.categories);
    const ids: Record<string, number> = {};

    for (const [index, p] of products.entries()) {
      const [row] = await tx.insert(t.products).output({ id: t.products.id }).values({
        name: p.name, slug: p.slug, tagline: p.tagline, description: p.description, highlights: p.highlights,
        brandId: brandRows.find((b) => b.slug === p.brand)!.id,
        categoryId: categoryRows.find((c) => c.slug === p.category)!.id,
        specs: specGroups(p.specs as Specs),
        warranty: "1 year manufacturer warranty on the phone, 6 months on the charger and cable",
        deliveryInfo: "Dispatched within 24 hours of confirmation. Delivery in 2 to 5 working days.",
        status: "published", featured: p.featured, isDemo: true,
        createdAt: new Date(Date.now() - index * 86_400_000),
      });
      ids[p.slug] = row.id;

      // Deterministic stock with a few low and sold-out options, so every state is visible in the demo.
      await tx.insert(t.variants).values(p.colors.flatMap((color, ci) => p.options.map(([ramGb, storageGb, price, mrp], oi) => ({
        productId: row.id, colorName: color.name, colorHex: color.hex, ramGb, storageGb, price, mrp,
        sku: `${p.slug}-${slug(color.name)}-${ramGb}-${storageGb}`.toUpperCase(),
        stock: index === 8 && ci === 1 ? 0 : [18, 9, 3, 24, 12, 0][(index + ci * 2 + oi * 3) % 6],
        sort: ci * 10 + oi,
      }))));

      const fullName = `${brandRows.find((b) => b.slug === p.brand)!.name} ${p.name}`;
      const media: (typeof t.productMedia.$inferInsert)[] = p.colors.flatMap((color) => {
        const base = `/demo/${p.slug}/${slug(color.name)}`;
        const images = VIEWS.map((view, sort) => ({
          productId: row.id, colorName: color.name, kind: "image" as const, view, sort, isDemo: true,
          urls: [`${base}/${view}.webp`], alt: `${fullName} in ${color.name}, ${VIEW_ALT[view]} (demo render)`,
        }));
        const spin = p.spin ? [{
          productId: row.id, colorName: color.name, kind: "spin" as const, sort: 10, isDemo: true, alt: `${fullName} in ${color.name}, 360° view (demo render)`,
          urls: Array.from({ length: SPIN_FRAMES }, (_, i) => `${base}/spin-${String(i).padStart(2, "0")}.webp`),
        }] : [];
        return [...images, ...spin];
      });
      if ("model" in p && p.model) {
        media.push({ productId: row.id, colorName: null, kind: "model", sort: 20, isDemo: true, urls: [`/demo/${p.slug}/model.glb`], alt: `${fullName} 3D model (demo)` });
      }
      await tx.insert(t.productMedia).values(media);
    }

    await tx.insert(t.banners).values([
      { placement: "hero", sort: 0, eyebrow: "New flagship", title: "Hold it up to the light.", subtitle: "Spin the Novara N1 Ultra, change its colour, and look closely at the titanium before you decide.", ctaLabel: "Explore N1 Ultra", ctaHref: "/phones/novara-n1-ultra", productId: ids["novara-n1-ultra"] },
      { placement: "hero", sort: 1, eyebrow: "For players", title: "144 Hz, all match long.", subtitle: "Kestrel K9 Pro has pressure triggers and a vapour chamber that keeps frame rates level.", ctaLabel: "Explore K9 Pro", ctaHref: "/phones/kestrel-k9-pro", productId: ids["kestrel-k9-pro"] },
      { placement: "hero", sort: 2, eyebrow: "Small phone", title: "Everything in reach.", subtitle: "The 6.2-inch Novara N1 has flagship speed in a body you can use with one hand.", ctaLabel: "Explore N1", ctaHref: "/phones/novara-n1", productId: ids["novara-n1"] },
      { placement: "promo", sort: 0, eyebrow: "Camera phones", title: "Four lenses in one clean bar", subtitle: "See the Lens Pro up close.", ctaLabel: "View Lens Pro", ctaHref: "/phones/novara-lens-pro", productId: ids["novara-lens-pro"] },
      { placement: "promo", sort: 1, eyebrow: "Under ₹30,000", title: "Colour that lasts all day", subtitle: "Bloom 5, with a 5,500 mAh battery.", ctaLabel: "View Bloom 5", ctaHref: "/phones/lumio-bloom-5", productId: ids["lumio-bloom-5"] },
    ]);
  });
  return true;
}

/** Invented orders and inquiries so the dashboard has something to chart. All flagged is_demo. */
export async function seedOrders(db: Db) {
  const [any] = await db.select({ id: t.orders.id }).top(1).from(t.orders).where(eq(t.orders.isDemo, true));
  if (any) return false;
  const catalogue = await loadProducts(db, eq(t.products.isDemo, true));
  if (!catalogue.length) return false;

  // Small seeded generator: the same demo data every time.
  let state = 20270101;
  const rand = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const cities = [["Chennai", "Tamil Nadu", "600001"], ["Madurai", "Tamil Nadu", "625001"], ["Bengaluru", "Karnataka", "560001"], ["Kochi", "Kerala", "682001"]];
  const HOUR = 3_600_000;

  await db.transaction(async (tx) => {
    for (let i = 0; i < 64; i++) {
      const ageDays = Math.pow(rand(), 1.4) * 58;
      const createdAt = new Date(Date.now() - ageDays * 24 * HOUR - HOUR);
      const product = pick(catalogue);
      const variant = pick(product.variants);
      const quantity = rand() > 0.9 ? 2 : 1;
      const pickup = rand() > 0.65;
      const cancelled = rand() > 0.9;
      const path: OrderStatus[] = ageDays > 7 ? ["pending", "confirmed", "packed", "shipped", "delivered"]
        : ageDays > 3 ? ["pending", "confirmed", "packed", "shipped"] : ageDays > 1 ? ["pending", "confirmed"] : ["pending"];
      const steps: OrderStatus[] = cancelled ? ["pending", "cancelled"] : path;
      const status = steps[steps.length - 1];
      const subtotal = variant.price * quantity;
      const deliveryFee = pickup || subtotal >= 20000 ? 0 : 149;
      const [city, st, pincode] = pick(cities);
      const [order] = await tx.insert(t.orders).output({ id: t.orders.id }).values({
        reference: `ORD-DEMO${String(i + 1).padStart(2, "0")}`, accessToken: randomBytes(24).toString("base64url"), idempotencyKey: `demo-${i}`,
        status, paymentStatus: status === "delivered" ? "paid" : "unpaid",
        customerName: `Demo Customer ${i + 1}`, phone: `90000${String(10000 + i)}`, email: `customer${i + 1}@example.com`,
        fulfilment: pickup ? "pickup" : "delivery", address: pickup ? "" : `${i + 1} Sample Road`, city: pickup ? "" : city, state: pickup ? "" : st, pincode: pickup ? "" : pincode,
        paymentMethod: pickup ? "Pay in store" : "Cash on delivery", subtotal, deliveryFee, total: subtotal + deliveryFee, isDemo: true, createdAt, updatedAt: createdAt,
      });
      await tx.insert(t.orderItems).values({
        orderId: order.id, variantId: variant.id, productName: product.name, brandName: product.brand.name, sku: variant.sku, quantity,
        variantLabel: `${variant.colorName}, ${variant.ramGb} GB + ${variant.storageGb} GB`, unitPrice: variant.price, unitMrp: variant.mrp,
        imageUrl: product.media.find((m) => m.kind === "image" && m.colorName === variant.colorName)?.urls[0] ?? null,
      });
      await tx.insert(t.orderEvents).values(steps.map((s, n) => ({
        orderId: order.id, status: s, actor: n ? "Store owner" : "Customer", note: n ? "" : "Order placed",
        createdAt: new Date(Math.min(createdAt.getTime() + n * 20 * HOUR, Date.now())),
      })));
    }
    const questions = ["Is this available for pickup this week?", "Can I exchange my old phone?", "Do you offer a bulk price for 10 units?", "Does the warranty cover the screen?", "Can I see this colour in the shop?"];
    await tx.insert(t.inquiries).values(Array.from({ length: 18 }, (_, i) => {
      const product = pick(catalogue);
      const createdAt = new Date(Date.now() - rand() * 40 * 24 * HOUR);
      return {
        reference: `INQ-DEMO${String(i + 1).padStart(2, "0")}`, name: `Demo Visitor ${i + 1}`, phone: `90000${String(20000 + i)}`,
        message: pick(questions), productId: product.id, productName: `${product.brand.name} ${product.name}`,
        status: i % 3 === 0 ? ("new" as const) : i % 3 === 1 ? ("contacted" as const) : ("closed" as const), isDemo: true, createdAt, updatedAt: createdAt,
      };
    }));
  });
  return true;
}
