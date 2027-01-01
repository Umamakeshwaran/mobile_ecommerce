import path from "node:path";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { createPool } from "mysql2";
import { mysqlError, parseDatabaseUrl } from "./config";
import * as schema from "./schema";

export type Db = MySql2Database<typeof schema>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Handle = { db: Db; version: () => Promise<string>; migrate: () => Promise<void>; close: () => Promise<void> };

function connect(): Handle {
  const pool = createPool({
    ...parseDatabaseUrl(), charset: "utf8mb4_0900_ai_ci", timezone: "Z",
    connectionLimit: Number(process.env.DATABASE_POOL_MAX || 10), connectTimeout: 10_000, enableKeepAlive: true,
  });
  // Every connection works in UTC and rejects bad data, whatever the server's own defaults are.
  pool.on("connection", (c) => { c.query("set time_zone = '+00:00', sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,ONLY_FULL_GROUP_BY,NO_ENGINE_SUBSTITUTION'"); });
  const db = drizzle(pool, { schema, mode: "default" }) as unknown as Db;
  return {
    db,
    version: async () => ((await pool.promise().query("select version() as v"))[0] as { v: string }[])[0].v,
    migrate: () => migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") }),
    close: () => pool.promise().end(),
  };
}

// Survives hot reloads in development.
const store = globalThis as unknown as { __mysql?: Handle };
export async function getHandle(): Promise<Handle> { return (store.__mysql ??= connect()); }
export async function getDb(): Promise<Db> { return (await getHandle()).db; }

/** Runs a transaction, and runs it again if MySQL stopped it to break a deadlock. */
export async function transact<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const db = await getDb();
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction(work, { isolationLevel: "read committed" });
    } catch (error) {
      if (attempt === 4 || !["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"].includes(mysqlError(error).code ?? "")) throw error;
      await new Promise((r) => setTimeout(r, attempt * 25 + Math.random() * 50));
    }
  }
}

/** Rows an UPDATE or DELETE matched. MySQL has no RETURNING clause. */
export const matched = (result: unknown) => (result as [{ affectedRows: number }])[0].affectedRows;
