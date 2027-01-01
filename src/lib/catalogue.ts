import "server-only";
import { and, asc, count, eq, gt, gte, like, inArray, lte, max, min, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { banners, brands, categories, productMedia, products, variants } from "@/db/schema";

export const PAGE_SIZE = 12;
export const SORTS = {
  featured: "Featured",
  newest: "Newest",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
  discount: "Biggest discount",
  name: "Name",
} as const;
export type Sort = keyof typeof SORTS;

export type Filters = {
  q: string; brand: string[]; category: string[]; ram: number[]; storage: number[];
  min?: number; max?: number; inStock: boolean; sort: Sort; page: number;
};
type Search = Record<string, string | string[] | undefined>;

export function parseFilters(search: Search): Filters {
  const list = (key: string) => [search[key] ?? []].flat().flatMap((v) => v.split(",")).filter(Boolean).slice(0, 30);
  const one = (key: string) => [search[key]].flat()[0]?.trim() ?? "";
  const numbers = (key: string) => list(key).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 1e6);
  const amount = (key: string) => { const n = Number(one(key)); return one(key) && Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), 1e9) : undefined; };
  return {
    q: one("q").slice(0, 80), brand: list("brand"), category: list("category"), ram: numbers("ram"), storage: numbers("storage"),
    min: amount("min"), max: amount("max"), inStock: one("stock") === "in",
    sort: one("sort") in SORTS ? (one("sort") as Sort) : "featured",
    page: Math.min(Math.max(1, Math.floor(Number(one("page"))) || 1), 1000),
  };
}

type ProductRow = typeof products.$inferSelect & {
  brand: typeof brands.$inferSelect;
  variants: (typeof variants.$inferSelect)[];
  media: (typeof productMedia.$inferSelect)[];
};

export type Card = {
  id: number; slug: string; name: string; brand: string; tagline: string; isDemo: boolean; has360: boolean;
  colors: { name: string; hex: string; image: string | null }[];
  variantId: number; color: string; ram: number; storage: number; price: number; mrp: number; inStock: boolean; optionCount: number;
};

export function colorsOf(p: Pick<ProductRow, "variants" | "media">) {
  const seen = new Map<string, string>();
  for (const v of p.variants) if (!seen.has(v.colorName)) seen.set(v.colorName, v.colorHex);
  return [...seen].map(([name, hex]) => ({ name, hex, image: imageFor(p.media, name) }));
}

export function imageFor(media: ProductRow["media"], color: string): string | null {
  const images = media.filter((m) => m.kind === "image");
  return (images.find((m) => m.colorName === color) ?? images.find((m) => !m.colorName) ?? images[0])?.urls[0] ?? null;
}

function toCard(p: ProductRow, matches: (v: ProductRow["variants"][number]) => boolean = () => true): Card | null {
  const options = p.variants.filter(matches);
  // Show the cheapest option someone can actually buy; fall back to the cheapest overall.
  const shown = options.find((v) => v.stock > 0) ?? options[0];
  if (!shown) return null;
  return {
    id: p.id, slug: p.slug, name: p.name, brand: p.brand.name, tagline: p.tagline, isDemo: p.isDemo,
    has360: p.media.some((m) => m.kind !== "image"), colors: colorsOf({ variants: [...p.variants].sort((a, b) => a.sort - b.sort), media: p.media }),
    variantId: shown.id, color: shown.colorName, ram: shown.ramGb, storage: shown.storageGb, price: shown.price, mrp: shown.mrp,
    inStock: shown.stock > 0, optionCount: p.variants.length,
  };
}

const withAll = {
  brand: true as const,
  variants: { orderBy: [asc(variants.price), asc(variants.sort)] },
  media: { orderBy: [asc(productMedia.sort), asc(productMedia.id)] },
};

const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

export async function listProducts(f: Filters) {
  const db = await getDb();
  const option: (SQL | undefined)[] = [
    f.ram.length ? inArray(variants.ramGb, f.ram) : undefined,
    f.storage.length ? inArray(variants.storageGb, f.storage) : undefined,
    f.min != null ? gte(variants.price, f.min) : undefined,
    f.max != null ? lte(variants.price, f.max) : undefined,
    f.inStock ? gt(variants.stock, 0) : undefined,
  ];
  const offers = db
    .select({
      productId: variants.productId,
      low: min(variants.price).as("low"),
      off: max(sql<number>`(${variants.mrp} - ${variants.price}) * 100 / ${variants.mrp}`).as("off"),
    })
    .from(variants).where(and(...option)).groupBy(variants.productId).as("offers");

  const haystack = sql`concat_ws(' ', ${brands.name}, ${products.name}, ${products.tagline}, ${categories.name}, cast(${products.highlights} as char)) collate utf8mb4_0900_ai_ci`;
  const where = and(
    eq(products.status, "published"),
    f.brand.length ? inArray(brands.slug, f.brand) : undefined,
    f.category.length ? inArray(categories.slug, f.category) : undefined,
    ...f.q.split(/\s+/).filter(Boolean).map((term) => like(haystack, `%${escapeLike(term)}%`)),
  );
  const order: Record<Sort, SQL[]> = {
    featured: [sql`${products.featured} desc`, sql`${products.createdAt} desc`, sql`${products.id}`],
    newest: [sql`${products.createdAt} desc`, sql`${products.id}`],
    "price-asc": [sql`${offers.low} asc`],
    "price-desc": [sql`${offers.low} desc`],
    discount: [sql`${offers.off} desc`],
    name: [sql`${brands.name} asc`, sql`${products.name} asc`],
  };
  const base = db.select({ id: products.id, total: sql<number>`count(*) over()`.mapWith(Number) }).from(products)
    .innerJoin(offers, eq(offers.productId, products.id))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .leftJoin(categories, eq(categories.id, products.categoryId));
  const page = await base.where(where).orderBy(...order[f.sort], asc(products.id)).limit(PAGE_SIZE).offset((f.page - 1) * PAGE_SIZE);

  const ids = page.map((r) => r.id);
  const rows = ids.length ? await db.query.products.findMany({ where: inArray(products.id, ids), with: withAll }) : [];
  const matches = (v: ProductRow["variants"][number]) =>
    (!f.ram.length || f.ram.includes(v.ramGb)) && (!f.storage.length || f.storage.includes(v.storageGb)) &&
    (f.min == null || v.price >= f.min) && (f.max == null || v.price <= f.max) && (!f.inStock || v.stock > 0);
  const total = page[0]?.total ?? 0;
  return {
    items: ids.flatMap((id) => { const row = rows.find((r) => r.id === id); return (row && toCard(row, matches)) ?? []; }),
    total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getFacets() {
  const db = await getDb();
  const live = eq(products.status, "published");
  const [brandRows, categoryRows, options, [range]] = await Promise.all([
    db.select({ name: brands.name, slug: brands.slug, logoUrl: brands.logoUrl, description: brands.description, n: count(products.id) }).from(brands)
      .innerJoin(products, and(eq(products.brandId, brands.id), live)).groupBy(brands.id).orderBy(asc(brands.sort), asc(brands.name)),
    db.select({ name: categories.name, slug: categories.slug, description: categories.description, n: count(products.id) }).from(categories)
      .innerJoin(products, and(eq(products.categoryId, categories.id), live)).groupBy(categories.id).orderBy(asc(categories.sort), asc(categories.name)),
    db.selectDistinct({ ram: variants.ramGb, storage: variants.storageGb }).from(variants).innerJoin(products, and(eq(products.id, variants.productId), live)),
    db.select({ low: min(variants.price), high: max(variants.price) }).from(variants).innerJoin(products, and(eq(products.id, variants.productId), live)),
  ]);
  const sorted = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);
  return {
    brands: brandRows, categories: categoryRows,
    ram: sorted(options.map((o) => o.ram)), storage: sorted(options.map((o) => o.storage)),
    low: range?.low ?? 0, high: range?.high ?? 0,
  };
}
export type Facets = Awaited<ReturnType<typeof getFacets>>;

async function cards(where: SQL | undefined, limit: number): Promise<Card[]> {
  const rows = await (await getDb()).query.products.findMany({ where: and(eq(products.status, "published"), where), with: withAll, orderBy: sql`${products.createdAt} desc`, limit });
  return rows.flatMap((r) => toCard(r) ?? []);
}
export const featuredCards = () => cards(eq(products.featured, true), 8);
export const newestCards = () => cards(undefined, 8);
export const relatedCards = (p: { id: number; brandId: number; categoryId: number | null }) =>
  cards(and(sql`${products.id} <> ${p.id}`, or(eq(products.brandId, p.brandId), p.categoryId ? eq(products.categoryId, p.categoryId) : undefined)), 4);
export const cardsByIds = async (ids: number[]) => {
  const found = ids.length ? await cards(inArray(products.id, ids), ids.length) : [];
  return ids.flatMap((id) => found.find((c) => c.id === id) ?? []);
};

/** Drafts are only returned when `preview` is set (signed-in catalogue staff). */
export async function getProduct(slug: string, preview = false) {
  const row = await (await getDb()).query.products.findFirst({
    where: and(eq(products.slug, slug), preview ? undefined : eq(products.status, "published")),
    with: { ...withAll, category: true, variants: { orderBy: [asc(variants.sort), asc(variants.price)] } },
  });
  return row && row.variants.length ? row : null;
}
export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

export async function getProductsForCompare(ids: number[]) {
  if (!ids.length) return [];
  const rows = await (await getDb()).query.products.findMany({ where: and(inArray(products.id, ids), eq(products.status, "published")), with: { ...withAll, category: true } });
  return ids.flatMap((id) => rows.find((r) => r.id === id) ?? []);
}

export async function getBanners() {
  const db = await getDb();
  const rows = await db.select().from(banners).where(eq(banners.active, true)).orderBy(asc(banners.sort), asc(banners.id));
  const ids = rows.flatMap((b) => b.productId ?? []);
  const linked = ids.length ? await db.query.products.findMany({ where: and(inArray(products.id, ids), eq(products.status, "published")), with: withAll }) : [];
  return rows.map((b) => {
    const p = linked.find((l) => l.id === b.productId);
    return {
      ...b,
      colors: p ? colorsOf({ variants: [...p.variants].sort((x, y) => x.sort - y.sort), media: p.media }) : [],
      modelUrl: p?.media.find((m) => m.kind === "model")?.urls[0] ?? null,
      productName: p ? `${p.brand.name} ${p.name}` : "",
      fromPrice: p?.variants[0]?.price ?? null,
      isDemo: p?.isDemo ?? false,
    };
  });
}
export type HomeBanner = Awaited<ReturnType<typeof getBanners>>[number];

/** Current price and stock for the variants in a browser-side cart. */
export async function resolveCart(ids: number[]) {
  if (!ids.length) return [];
  const rows = await (await getDb()).query.variants.findMany({
    where: inArray(variants.id, ids),
    with: { product: { with: { brand: true, media: { where: eq(productMedia.kind, "image"), orderBy: [asc(productMedia.sort), asc(productMedia.id)] } } } },
  });
  return rows.filter((v) => v.product.status === "published").map((v) => ({
    variantId: v.id, slug: v.product.slug, name: v.product.name, brand: v.product.brand.name, color: v.colorName, colorHex: v.colorHex,
    ram: v.ramGb, storage: v.storageGb, price: v.price, mrp: v.mrp, stock: v.stock, image: imageFor(v.product.media, v.colorName),
  }));
}
export type CartLine = Awaited<ReturnType<typeof resolveCart>>[number];
