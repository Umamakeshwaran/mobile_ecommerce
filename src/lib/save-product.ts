import "server-only";
import { and, eq, notInArray } from "drizzle-orm";
import { getDb } from "@/db";
import { productMedia, products, variants } from "@/db/schema";
import { ApiError } from "./api";
import type { ProductInput } from "./product-input";

/** Creates (`id` null) or updates a product with its options and media in one transaction. */
export async function saveProduct(id: number | null, { variants: options, media, ...fields }: ProductInput) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [row] = id
      ? await tx.update(products).set({ ...fields, updatedAt: new Date() }).where(eq(products.id, id)).returning({ id: products.id, slug: products.slug })
      : await tx.insert(products).values(fields).returning({ id: products.id, slug: products.slug });
    if (!row) throw new ApiError(404, "This product no longer exists.");

    const keep = options.flatMap((v) => v.id ?? []);
    await tx.delete(variants).where(and(eq(variants.productId, row.id), keep.length ? notInArray(variants.id, keep) : undefined));
    // Park kept SKUs first so two options can swap SKUs without tripping the unique index.
    for (const vid of keep) await tx.update(variants).set({ sku: `~${vid}`, colorName: `~${vid}` }).where(and(eq(variants.id, vid), eq(variants.productId, row.id)));
    for (const [sort, { id: vid, ...v }] of options.entries()) {
      if (vid) {
        const updated = await tx.update(variants).set({ ...v, sort }).where(and(eq(variants.id, vid), eq(variants.productId, row.id))).returning({ id: variants.id });
        if (!updated.length) throw new ApiError(409, "An option was changed somewhere else. Reload the page and try again.");
      } else await tx.insert(variants).values({ ...v, sort, productId: row.id });
    }
    await tx.delete(productMedia).where(eq(productMedia.productId, row.id));
    if (media.length) await tx.insert(productMedia).values(media.map((m, sort) => ({ ...m, sort, productId: row.id })));
    return row;
  });
}
