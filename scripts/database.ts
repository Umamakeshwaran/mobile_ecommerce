import "./env";
import { sql } from "drizzle-orm";
import { getHandle } from "../src/db";
import { connectionProblem, sqlError } from "../src/db/config";
import { SCHEMA } from "../src/db/schema";

/** Opens the database and confirms it is SQL Server 2017 or newer, which the queries need. */
export async function openDatabase() {
  const handle = await getHandle();
  const { recordset: [info] } = await handle.db.execute<{ version: string; level: number; snapshot: boolean; others: number }>(sql`
    select cast(serverproperty('ProductVersion') as nvarchar(40)) as version, d.compatibility_level as level, d.is_read_committed_snapshot_on as snapshot,
      (select count(*) from sys.tables t where schema_name(t.schema_id) <> ${SCHEMA}) as others
    from sys.databases d where d.name = db_name()`);
  if (Number(info.version.split(".")[0]) < 14 || info.level < 130) {
    await handle.close();
    throw new Error(`This is SQL Server version ${info.version} with compatibility level ${info.level}. The application needs SQL Server 2017 or newer and level 130 or higher.`);
  }
  return { ...handle, ...info, migrate: async () => {
    await handle.migrate();
    // Lets customers read while an order is being saved. Left alone when other programs share the database.
    if (!info.snapshot && !info.others) {
      try { await handle.db.execute(sql`alter database current set read_committed_snapshot on with no_wait`); } catch { console.log("Note: READ_COMMITTED_SNAPSHOT is off. The shop works without it; the deployment guide explains how to turn it on."); }
    }
  } };
}

/** Runs a script and turns failures into a short message without credentials or customer data. */
export function run(main: () => Promise<void>) {
  main().catch((error) => {
    const { number, message } = sqlError(error);
    console.error(`Stopped: ${connectionProblem(error) ?? (number ? `SQL Server error ${number}: ${message}` : error instanceof Error ? error.message : String(error))}`);
    process.exit(1);
  });
}
