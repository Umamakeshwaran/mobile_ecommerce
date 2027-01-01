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
  await db.execute(sql`
    declare @drop nvarchar(max) = N'';
    select @drop += N'alter table shop.' + quotename(object_name(parent_object_id)) + N' drop constraint ' + quotename(name) + N';' from sys.foreign_keys where schema_id = schema_id(N'shop');
    select @drop += N'drop table shop.' + quotename(name) + N';' from sys.tables where schema_id = schema_id(N'shop');
    exec sp_executesql @drop;`);
  await migrate();
  await seedEssentials(db, { email: process.env.ADMIN_EMAIL!, password: process.env.ADMIN_PASSWORD! });
  await seedCatalogue(db);
  await seedOrders(db);
  await close();
});
