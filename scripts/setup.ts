import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { openDatabase, run } from "./database";
import { seedCatalogue, seedEssentials, seedOrders } from "./seed-data";

// npm run setup                 tables, admin account and the demo shop
// npm run setup -- --no-demo    tables and admin account only
run(async () => {
  const handle = await openDatabase();
  try {
    console.log(`Connected to MySQL ${handle.serverVersion}.`);
    if (!process.env.ADMIN_PASSWORD) {
      process.env.ADMIN_EMAIL ||= "admin@example.com";
      process.env.ADMIN_PASSWORD = randomBytes(12).toString("base64url");
      const kept = (existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "").split(/\r?\n/).filter((l) => !/^\s*ADMIN_(EMAIL|PASSWORD)\s*=/.test(l)).join("\n").trimEnd();
      writeFileSync(".env.local", `${kept}\nADMIN_EMAIL=${process.env.ADMIN_EMAIL}\nADMIN_PASSWORD=${process.env.ADMIN_PASSWORD}\n`);
      console.log("Generated an admin password and saved it in .env.local.");
    }
    await handle.migrate();
    await seedEssentials(handle.db, { email: process.env.ADMIN_EMAIL!, password: process.env.ADMIN_PASSWORD! });
    if (!process.argv.includes("--no-demo")) { await seedCatalogue(handle.db); await seedOrders(handle.db); }
  } finally { await handle.close(); }
  console.log("Database ready. Sign in at /admin with the ADMIN_EMAIL and ADMIN_PASSWORD in .env.local.");
});
