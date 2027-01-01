import "./env";
import { getHandle } from "../src/db";
import { seedCatalogue, seedEssentials, seedOrders } from "./seed-data";

// npm run db:seed                 admin account, settings and the demo catalogue
// npm run db:seed -- --no-demo    admin account and settings only
// npm run db:seed:orders          demo orders and inquiries for the dashboard
async function main() {
  const args = new Set(process.argv.slice(2));
  const handle = await getHandle();
  try {
    if (!args.has("--orders-only")) {
      const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
      if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters) first.");
      console.log((await seedEssentials(handle.db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD })) ? "Admin account created." : "Admin account already exists.");
      if (!args.has("--no-demo")) console.log((await seedCatalogue(handle.db)) ? "Demo catalogue added." : "Catalogue already has products; demo skipped.");
    }
    if (args.has("--orders-only") || args.has("--with-orders")) console.log((await seedOrders(handle.db)) ? "Demo orders and inquiries added." : "Demo orders skipped.");
  } finally {
    await handle.close();
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
