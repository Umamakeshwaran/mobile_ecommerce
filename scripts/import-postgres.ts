import { existsSync } from "node:fs";
import path from "node:path";
import { count, getTableColumns } from "drizzle-orm";
import type { MySqlTable } from "drizzle-orm/mysql-core";
import * as t from "../src/db/schema";
import { openDatabase, run } from "./database";

// npm run db:import -- <folder>
// Copies the data of an earlier, PostgreSQL-based version of this app (the .data/pg folder) into
// MySQL, keeping every id. The source is only read. Nothing is written unless everything fits.
const TABLES = { users: t.users, settings: t.settings, brands: t.brands, categories: t.categories, products: t.products, variants: t.variants, product_media: t.productMedia, banners: t.banners, orders: t.orders, order_items: t.orderItems, order_events: t.orderEvents, inquiries: t.inquiries };

run(async () => {
  const dir = path.resolve(process.argv[2] ?? ".data/pg");
  if (!existsSync(path.join(dir, "PG_VERSION"))) throw new Error(`No earlier database found in ${dir}.`);
  const { PGlite } = await import("@electric-sql/pglite");
  const source = new PGlite(dir);
  const { db, migrate, close } = await openDatabase();
  try {
    await source.waitReady;
    await migrate();
    for (const [name, table] of Object.entries(TABLES)) {
      const [{ n }] = await db.select({ n: count() }).from(table as MySqlTable);
      if (n) throw new Error(`The MySQL table "${name}" already has data. Import into an empty database, before db:seed.`);
    }
    await db.transaction(async (tx) => {
      for (const [name, table] of Object.entries(TABLES) as [string, MySqlTable][]) {
        const columns = Object.entries(getTableColumns(table));
        const { rows } = await source.query<Record<string, unknown>>(`select * from "${name}" order by 1`);
        const values = rows.map((row) => Object.fromEntries(columns.map(([key, column]) => [key, row[column.name]])));
        for (let i = 0; i < values.length; i += 200) await tx.insert(table).values(values.slice(i, i + 200));
        const [{ n }] = await tx.select({ n: count() }).from(table);
        if (n !== rows.length) throw new Error(`Copied ${n} of ${rows.length} rows from "${name}". Nothing was saved.`);
        console.log(`${name.padEnd(14)} ${n}`);
      }
    });
    console.log("All data copied. Everyone has to sign in again; passwords are unchanged.");
  } finally { await close(); await source.close(); }
});
