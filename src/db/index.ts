import path from "node:path";
import { drizzle, type NodeMsSqlDatabase } from "drizzle-orm/node-mssql";
import { migrate } from "drizzle-orm/node-mssql/migrator";
import mssql from "mssql";
import { parseDatabaseUrl, sqlError } from "./config";
import { SCHEMA } from "./schema";

export type Db = NodeMsSqlDatabase;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Either of them, for code that only reads. */
export type Reader = Pick<Db, "select" | "execute">;
type Handle = { db: Db; migrate: () => Promise<void>; close: () => Promise<void> };

async function connect(): Promise<Handle> {
  const pool = new mssql.ConnectionPool({
    ...parseDatabaseUrl(), connectionTimeout: 10_000, requestTimeout: 30_000,
    pool: { max: Number(process.env.DATABASE_POOL_MAX || 10), min: 0, idleTimeoutMillis: 60_000 },
  });
  // Lost idle connections are replaced on the next query; without a listener they would stop the site.
  pool.on("error", (error) => console.error(`Database: ${sqlError(error).message || "connection lost"}`));
  await pool.connect();
  const db = drizzle({ client: pool }) as unknown as Db;
  return {
    db,
    migrate: async () => { await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle"), migrationsSchema: SCHEMA, migrationsTable: "migrations" }); },
    close: () => pool.close(),
  };
}

// Survives hot reloads in development. A failed first connection is forgotten, so the next request tries again.
const store = globalThis as unknown as { __sqlserver?: Promise<Handle> };
export function getHandle(): Promise<Handle> {
  return (store.__sqlserver ??= connect().catch((error) => { store.__sqlserver = undefined; throw error; }));
}
export async function getDb(): Promise<Db> { return (await getHandle()).db; }

/** Runs a transaction, and runs it again if SQL Server stopped it to break a deadlock. */
export async function transact<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const db = await getDb();
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction(work);
    } catch (error) {
      if (attempt === 5 || ![1205, 1222].includes(sqlError(error).number ?? 0)) throw error;
      await new Promise((r) => setTimeout(r, attempt * 25 + Math.random() * 50));
    }
  }
}

/** Rows an UPDATE or DELETE matched. */
export const matched = (result: { rowsAffected: number[] }) => result.rowsAffected.at(-1) ?? 0;
