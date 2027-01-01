import { rmSync } from "node:fs";
import { sql } from "drizzle-orm";
import { openDatabase, run } from "../scripts/database";
import { seedCatalogue, seedEssentials, seedOrders } from "../scripts/seed-data";
import { parseDatabaseUrl } from "../src/db/config";

// Every run starts from empty, freshly migrated tables. It refuses any database not named *_test.
run(async () => {
  if (!parseDatabaseUrl().database.endsWith("_test")) throw new Error("Tests erase their database, so its name must end in _test.");
  rmSync(".data/test", { recursive: true, force: true });
  const { db, migrate, close } = await openDatabase();
  const [tables] = (await db.execute(sql`select table_name as name from information_schema.tables where table_schema = database()`)) as unknown as [{ name: string }[]];
  if (tables.length) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`set foreign_key_checks = 0`);
      await tx.execute(sql`drop table ${sql.join(tables.map((t) => sql.identifier(t.name)), sql`, `)}`);
      await tx.execute(sql`set foreign_key_checks = 1`);
    });
  }
  await migrate();
  await seedEssentials(db, { email: process.env.ADMIN_EMAIL!, password: process.env.ADMIN_PASSWORD! });
  await seedCatalogue(db);
  await seedOrders(db);
  await close();
});
