import "./env";
import { and, eq, inArray, notExists } from "drizzle-orm";
import { getHandle } from "../src/db";
import { banners, brands, categories, inquiries, orders, products } from "../src/db/schema";
import { brands as demoBrands, categories as demoCategories } from "./demo-media/catalogue.mjs";

// Removes everything flagged as demo, plus the demo brands and categories once nothing uses them.
async function main() {
  const { db, close } = await getHandle();
  await db.transaction(async (tx) => {
    const demo = await tx.select({ id: products.id }).from(products).where(eq(products.isDemo, true));
    for (const { id } of demo) await tx.delete(banners).where(eq(banners.productId, id));
    await tx.delete(orders).where(eq(orders.isDemo, true));
    await tx.delete(inquiries).where(eq(inquiries.isDemo, true));
    await tx.delete(products).where(eq(products.isDemo, true));
    await tx.delete(brands).where(and(inArray(brands.slug, demoBrands.map((b) => b.slug)), notExists(tx.select().from(products).where(eq(products.brandId, brands.id)))));
    await tx.delete(categories).where(and(inArray(categories.slug, demoCategories.map((c) => c.slug)), notExists(tx.select().from(products).where(eq(products.categoryId, categories.id)))));
    console.log(`Removed ${demo.length} demo products with their banners, orders and inquiries.`);
  });
  await close();
}
main().catch((e) => { console.error(e); process.exit(1); });
