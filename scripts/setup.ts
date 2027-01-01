import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import "./env";

// One-step local setup: creates .env.local if needed, migrates, and seeds the demo store.
async function main() {
  if (!process.env.ADMIN_PASSWORD) {
    process.env.ADMIN_EMAIL ||= "admin@example.com";
    process.env.ADMIN_PASSWORD = randomBytes(12).toString("base64url");
    const previous = existsSync(".env.local") ? readFileSync(".env.local", "utf8").trimEnd() + "\n" : "";
    writeFileSync(".env.local", `${previous}ADMIN_EMAIL=${process.env.ADMIN_EMAIL}\nADMIN_PASSWORD=${process.env.ADMIN_PASSWORD}\n`);
    console.log("Generated an admin password and saved it in .env.local.");
  }
  const { getHandle } = await import("../src/db");
  const { seedCatalogue, seedEssentials, seedOrders } = await import("./seed-data");
  const handle = await getHandle();
  await handle.migrate();
  await seedEssentials(handle.db, { email: process.env.ADMIN_EMAIL!, password: process.env.ADMIN_PASSWORD! });
  await seedCatalogue(handle.db);
  await seedOrders(handle.db);
  await handle.close();
  console.log("Database ready. Run `npm run dev`, then sign in at /admin with the ADMIN_EMAIL and ADMIN_PASSWORD in .env.local.");
}
main().catch((e) => { console.error(e); process.exit(1); });
