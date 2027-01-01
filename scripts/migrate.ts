import { openDatabase, run } from "./database";

run(async () => {
  const handle = await openDatabase();
  try { await handle.migrate(); } finally { await handle.close(); }
  console.log(`Tables are up to date on MySQL ${handle.serverVersion}.`);
});
