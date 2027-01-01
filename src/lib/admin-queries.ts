import "server-only";
import { and, asc, count, desc, eq, gte, like, lt, lte, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { brands, categories, inquiries, orderItems, orders, products, variants } from "@/db/schema";
import { INQUIRY_STATUSES, ORDER_STATUSES } from "./constants";

export const ADMIN_PAGE = 20;
const term = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;
const oneOf = <T extends string>(list: readonly T[], v?: string) => list.find((x) => x === v);
// India has one time zone and no daylight saving, so a fixed shift from UTC is exact
// and MySQL doesn't need its optional time zone tables.
const IST = sql.raw("interval 330 minute");
const dayIn = (column: unknown) => sql`date(${column} + ${IST})`;
const today = sql`date(utc_timestamp() + ${IST})`;
const daysAgo = (n: number) => sql`${today} - interval ${sql.raw(String(Math.trunc(n)))} day`;

export type Query = { q?: string; status?: string; page?: string; brand?: string; category?: string; stock?: string; from?: string; to?: string; fulfilment?: string };
export const toQuery = (sp: Record<string, string | string[] | undefined>): Query =>
  Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, [v].flat()[0]?.slice(0, 100)]));
export const pageOf = (q: Query) => Math.min(Math.max(1, Math.floor(Number(q.page)) || 1), 10000);

const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);
function between(column: SQL | typeof orders.createdAt | typeof inquiries.createdAt, q: Query) {
  const [from, to] = [day(q.from), day(q.to)];
  return [
    from ? gte(column as typeof orders.createdAt, sql`cast(${from} as datetime) - ${IST}`) : undefined,
    to ? lt(column as typeof orders.createdAt, sql`cast(${to} as datetime) + interval 1 day - ${IST}`) : undefined,
  ];
}

export async function adminOrders(q: Query, limit?: number) {
  const db = await getDb();
  const status = oneOf(ORDER_STATUSES, q.status);
  const where = and(
    status ? eq(orders.status, status) : undefined,
    q.fulfilment === "delivery" || q.fulfilment === "pickup" ? eq(orders.fulfilment, q.fulfilment) : undefined,
    q.q ? or(like(orders.reference, term(q.q)), like(orders.customerName, term(q.q)), like(orders.phone, term(q.q)), like(orders.city, term(q.q))) : undefined,
    ...between(orders.createdAt, q),
  );
  const [rows, [{ n }]] = await Promise.all([
    db.query.orders.findMany({ where, with: { items: true }, orderBy: [desc(orders.createdAt), desc(orders.id)], limit: limit ?? ADMIN_PAGE, offset: limit ? 0 : (pageOf(q) - 1) * ADMIN_PAGE }),
    db.select({ n: count() }).from(orders).where(where),
  ]);
  return { rows, total: n };
}

export async function adminInquiries(q: Query, limit?: number) {
  const db = await getDb();
  const status = oneOf(INQUIRY_STATUSES, q.status);
  const where = and(
    status ? eq(inquiries.status, status) : undefined,
    q.q ? or(...[inquiries.reference, inquiries.name, inquiries.phone, inquiries.productName, inquiries.message].map((c) => like(c, term(q.q!)))) : undefined,
    ...between(inquiries.createdAt, q),
  );
  const [rows, [{ n }]] = await Promise.all([
    db.select().from(inquiries).where(where).orderBy(desc(inquiries.createdAt), desc(inquiries.id)).limit(limit ?? ADMIN_PAGE).offset(limit ? 0 : (pageOf(q) - 1) * ADMIN_PAGE),
    db.select({ n: count() }).from(inquiries).where(where),
  ]);
  return { rows, total: n };
}

export async function adminProducts(q: Query, limit?: number) {
  const db = await getDb();
  const total = sql`(select coalesce(sum(${variants.stock}), 0) from ${variants} where ${variants.productId} = ${products.id})`;
  const where = and(
    q.status === "draft" || q.status === "published" ? eq(products.status, q.status) : undefined,
    q.brand ? sql`${products.brandId} in (select ${brands.id} from ${brands} where ${brands.slug} = ${q.brand})` : undefined,
    q.category ? sql`${products.categoryId} in (select ${categories.id} from ${categories} where ${categories.slug} = ${q.category})` : undefined,
    q.stock === "out" ? sql`${total} = 0` : q.stock === "in" ? sql`${total} > 0` : undefined,
    q.q ? sql`(${products.name} like ${term(q.q)} or ${products.slug} like ${term(q.q)}
      or ${products.brandId} in (select ${brands.id} from ${brands} where ${brands.name} like ${term(q.q)})
      or ${products.id} in (select ${variants.productId} from ${variants} where ${variants.sku} like ${term(q.q)}))` : undefined,
  );
  const ids = await db.select({ id: products.id }).from(products).where(where).orderBy(desc(products.createdAt), desc(products.id))
    .limit(limit ?? ADMIN_PAGE).offset(limit ? 0 : (pageOf(q) - 1) * ADMIN_PAGE);
  const [rows, [{ n }]] = await Promise.all([
    ids.length ? db.query.products.findMany({
      where: sql`${products.id} in (${sql.join(ids.map((r) => sql`${r.id}`), sql`, `)})`,
      with: { brand: true, category: true, variants: { orderBy: asc(variants.sort) }, media: true }, orderBy: [desc(products.createdAt), desc(products.id)],
    }) : [],
    db.select({ n: count() }).from(products).where(where),
  ]);
  return { rows, total: n };
}

export async function analytics(days: number, lowStock: number) {
  const db = await getDb();
  const dayOf = dayIn(orders.createdAt);
  const sold = sql`${orders.status} <> 'cancelled'`;
  const window = and(gte(dayOf, daysAgo(days - 1)), lte(dayOf, today));
  const previous = and(gte(dayOf, daysAgo(days * 2 - 1)), lte(dayOf, daysAgo(days)));
  const totals = (range: SQL | undefined) => db.select({
    sales: sql<number>`coalesce(sum(case when ${sold} then ${orders.total} end), 0)`.mapWith(Number),
    orders: sql<number>`count(case when ${sold} then 1 end)`.mapWith(Number),
  }).from(orders).where(range);

  const [[now], [before], daily, byStatus, top, brandStock, lowRows, [stock], inquiryRows, [inquiryNow]] = await Promise.all([
    totals(window), totals(previous),
    db.select({ day: sql<string>`date_format(${dayOf}, '%Y-%m-%d')`.as("sale_day"), sales: sql<number>`sum(${orders.total})`.mapWith(Number), orders: count() })
      .from(orders).where(and(window, sold)).groupBy(sql`sale_day`).orderBy(sql`sale_day`),
    db.select({ status: orders.status, n: count() }).from(orders).where(window).groupBy(orders.status),
    db.select({
      name: sql<string>`concat(${orderItems.brandName}, ' ', ${orderItems.productName})`,
      units: sql<number>`sum(${orderItems.quantity})`.mapWith(Number), sales: sql<number>`sum(${orderItems.quantity} * ${orderItems.unitPrice})`.mapWith(Number),
    }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(and(window, sold))
      .groupBy(orderItems.brandName, orderItems.productName).orderBy(desc(sql`sum(${orderItems.quantity})`), asc(orderItems.productName)).limit(6),
    db.select({ name: brands.name, units: sql<number>`sum(${variants.stock})`.mapWith(Number) }).from(variants)
      .innerJoin(products, eq(products.id, variants.productId)).innerJoin(brands, eq(brands.id, products.brandId)).groupBy(brands.id).orderBy(desc(sql`sum(${variants.stock})`)).limit(8),
    db.select({ id: variants.id, productId: products.id, name: sql<string>`concat(${brands.name}, ' ', ${products.name})`, color: variants.colorName, ram: variants.ramGb, storage: variants.storageGb, stock: variants.stock })
      .from(variants).innerJoin(products, eq(products.id, variants.productId)).innerJoin(brands, eq(brands.id, products.brandId))
      .where(and(lte(variants.stock, lowStock), eq(products.status, "published"))).orderBy(asc(variants.stock), asc(products.name)).limit(8),
    db.select({
      units: sql<number>`coalesce(sum(${variants.stock}), 0)`.mapWith(Number), value: sql<number>`coalesce(sum(${variants.stock} * ${variants.price}), 0)`.mapWith(Number),
      low: sql<number>`count(case when ${variants.stock} between 1 and ${lowStock} then 1 end)`.mapWith(Number), out: sql<number>`count(case when ${variants.stock} = 0 then 1 end)`.mapWith(Number),
    }).from(variants),
    db.select({ status: inquiries.status, n: count() }).from(inquiries).groupBy(inquiries.status),
    db.select({ n: count() }).from(inquiries).where(gte(dayIn(inquiries.createdAt), daysAgo(days - 1))),
  ]);

  // Fill days without orders so the line does not skip over them.
  const end = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) + "T00:00:00Z").getTime();
  const series = Array.from({ length: days }, (_, i) => {
    const key = new Date(end - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    const hit = daily.find((d) => d.day === key);
    return { day: key, sales: hit?.sales ?? 0, orders: hit?.orders ?? 0 };
  });
  return {
    now, before, series, top, brandStock, lowRows, stock, inquiriesInRange: inquiryNow.n,
    byStatus: ORDER_STATUSES.map((s) => ({ name: s, n: byStatus.find((b) => b.status === s)?.n ?? 0 })),
    inquiries: INQUIRY_STATUSES.map((s) => ({ name: s, n: inquiryRows.find((b) => b.status === s)?.n ?? 0 })),
  };
}
