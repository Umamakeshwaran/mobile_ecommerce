import { asc, desc, eq, inArray, type SQL } from "drizzle-orm";
import type { Reader } from "./index";
import { brands, categories, orderEvents, orderItems, orders, productMedia, products, variants } from "./schema";

// Records together with the records that belong to them. Queries run one after another
// because a transaction has a single connection.

/** SQL Server accepts about 2,100 values in one query, so long lists are split. */
export async function inChunks<I, O>(list: I[], load: (part: I[]) => Promise<O[]>): Promise<O[]> {
  const out: O[] = [];
  for (let i = 0; i < list.length; i += 1000) out.push(...(await load(list.slice(i, i + 1000))));
  return out;
}

const groupBy = <T>(rows: T[], key: (row: T) => number) => {
  const map = new Map<number, T[]>();
  for (const row of rows) { const k = key(row); const list = map.get(k); if (list) list.push(row); else map.set(k, [row]); }
  return map;
};

type Options = { orderBy?: SQL[]; top?: number; variants?: "price" | "sort" };

export async function loadProducts(db: Reader, where: SQL | undefined, { orderBy, top = 100_000, variants: first = "price" }: Options = {}) {
  const rows = await db.select({ product: products, brand: brands, category: categories }).top(top).from(products)
    .innerJoin(brands, eq(brands.id, products.brandId)).leftJoin(categories, eq(categories.id, products.categoryId))
    .where(where).orderBy(...(orderBy ?? [desc(products.createdAt), desc(products.id)]));
  const ids = rows.map((r) => r.product.id);
  const order = first === "price" ? [asc(variants.price), asc(variants.sort)] : [asc(variants.sort), asc(variants.price)];
  const options = groupBy(await inChunks(ids, (part) => db.select().from(variants).where(inArray(variants.productId, part)).orderBy(...order, asc(variants.id))), (v) => v.productId);
  const media = groupBy(await inChunks(ids, (part) => db.select().from(productMedia).where(inArray(productMedia.productId, part)).orderBy(asc(productMedia.sort), asc(productMedia.id))), (m) => m.productId);
  return rows.map((r) => ({ ...r.product, brand: r.brand, category: r.category, variants: options.get(r.product.id) ?? [], media: media.get(r.product.id) ?? [] }));
}
export type LoadedProduct = Awaited<ReturnType<typeof loadProducts>>[number];

export async function loadVariants(db: Reader, ids: number[]) {
  const rows = ids.length ? await db.select().from(variants).where(inArray(variants.id, ids)) : [];
  const owners = rows.length ? await loadProducts(db, inArray(products.id, [...new Set(rows.map((v) => v.productId))])) : [];
  return rows.flatMap((v) => { const product = owners.find((p) => p.id === v.productId); return product ? [{ ...v, product }] : []; });
}

export async function withItems<T extends { id: number }>(db: Reader, rows: T[]) {
  const items = groupBy(await inChunks(rows.map((r) => r.id), (part) => db.select().from(orderItems).where(inArray(orderItems.orderId, part)).orderBy(asc(orderItems.id))), (i) => i.orderId);
  return rows.map((r) => ({ ...r, items: items.get(r.id) ?? [] }));
}

export async function loadOrder(db: Reader, where: SQL) {
  const [order] = await withItems(db, await db.select().from(orders).where(where));
  return order ? { ...order, events: await db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(asc(orderEvents.id)) } : undefined;
}
