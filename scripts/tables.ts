import { count, getTableColumns, sql } from "drizzle-orm";
import type { MsSqlColumn, MsSqlTable } from "drizzle-orm/mssql-core";
import type { Tx } from "../src/db";
import * as t from "../src/db/schema";

/** Everything worth keeping, parents before children. Sign-in sessions and attempt counters are left out. */
export const TABLES = { users: t.users, settings: t.settings, brands: t.brands, categories: t.categories, products: t.products, variants: t.variants, product_media: t.productMedia, banners: t.banners, orders: t.orders, order_items: t.orderItems, order_events: t.orderEvents, inquiries: t.inquiries } satisfies Record<string, MsSqlTable>;
export type Row = Record<string, unknown>;

/** Inserts rows, keyed by column name, with their original ids. Checks that every row arrived. */
export async function copyRows(tx: Tx, name: string, table: MsSqlTable, rows: Row[]) {
  const columns = Object.values(getTableColumns(table)) as MsSqlColumn[];
  const list = sql.join(columns.map((c) => sql.identifier(c.name)), sql`, `);
  const types = sql.join(columns.map((c) => sql`${sql.identifier(c.name)} ${sql.raw(c.getSQLType().replace(/ collate \w+/, ""))} ${sql.raw(`'$."${c.name}"'`)}`), sql`, `);
  const identity = "id" in getTableColumns(table);
  const flat = rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v])));
  for (let i = 0; i < flat.length; i += 500) {
    await tx.execute(sql`
      ${identity ? sql`set identity_insert ${table} on;` : sql``}
      insert into ${table} (${list}) select ${list} from openjson(${JSON.stringify(flat.slice(i, i + 500))}) with (${types});
      ${identity ? sql`set identity_insert ${table} off;` : sql``}`);
  }
  const [{ n }] = await tx.select({ n: count() }).from(table);
  if (n !== rows.length) throw new Error(`Copied ${n} of ${rows.length} rows from "${name}". Nothing was saved.`);
  console.log(`${name.padEnd(14)} ${n}`);
}
