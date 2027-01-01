import { rmSync } from "node:fs";
import { getHandle } from "../src/db";
import { seedCatalogue, seedEssentials, seedOrders } from "../scripts/seed-data";

// Every run starts from a freshly migrated and seeded database in .data/test.
async function main() {
  rmSync(".data/test", { recursive: true, force: true });
  const handle = await getHandle();
  await handle.migrate();
  await seedEssentials(handle.db, { email: process.env.ADMIN_EMAIL!, password: process.env.ADMIN_PASSWORD! });
  await seedCatalogue(handle.db);
  await seedOrders(handle.db);
  await handle.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
