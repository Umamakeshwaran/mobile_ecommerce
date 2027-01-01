import { existsSync } from "node:fs";
import path from "node:path";
import { count } from "drizzle-orm";
import { openDatabase, run } from "./database";
import { copyRows, TABLES, type Row } from "./tables";

// npm run db:import -- <folder>
// Copies the data of an earlier, PostgreSQL-based version of this app (the .data/pg folder) into
// SQL Server, keeping every id. The source is only read. Nothing is written unless everything fits.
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
      const [{ n }] = await db.select({ n: count() }).from(table);
      if (n) throw new Error(`The table "shop.${name}" already has data. Import into an empty shop, before db:seed.`);
    }
    await db.transaction(async (tx) => {
      for (const [name, table] of Object.entries(TABLES)) await copyRows(tx, name, table, (await source.query<Row>(`select * from "${name}" order by 1`)).rows);
    });
    console.log("All data copied. Everyone has to sign in again; passwords are unchanged.");
  } finally { await close(); await source.close(); }
});
