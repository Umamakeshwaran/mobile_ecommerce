import { openDatabase, run } from "./database";
import { seedCatalogue, seedEssentials, seedOrders } from "./seed-data";

// npm run db:seed                 admin account, settings and the demo catalogue
// npm run db:seed -- --no-demo    admin account and settings only
// npm run db:seed:orders          demo orders and inquiries for the dashboard
run(async () => {
  const args = new Set(process.argv.slice(2));
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!args.has("--orders-only") && (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10)) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters) in .env.local first.");
  const { db, close } = await openDatabase();
  try {
    if (!args.has("--orders-only")) {
      console.log((await seedEssentials(db, { email: ADMIN_EMAIL!, password: ADMIN_PASSWORD! })) ? "Admin account created." : "Admin account already exists.");
      if (!args.has("--no-demo")) console.log((await seedCatalogue(db)) ? "Demo catalogue added." : "Catalogue already has products; demo skipped.");
    }
    if (args.has("--orders-only")) console.log((await seedOrders(db)) ? "Demo orders and inquiries added." : "Demo orders skipped.");
  } finally { await close(); }
});
