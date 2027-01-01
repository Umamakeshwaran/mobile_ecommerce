import "./env";
import { getHandle } from "../src/db";

async function main() {
  const handle = await getHandle();
  await handle.migrate();
  await handle.close();
  console.log("Migrations applied.");
}
main().catch((e) => { console.error(e); process.exit(1); });
