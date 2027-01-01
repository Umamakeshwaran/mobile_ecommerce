import { mkdirSync } from "node:fs";
import path from "node:path";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

type Handle = { db: Db; migrate: () => Promise<void>; close: () => Promise<void> };

const MIGRATIONS = path.join(process.cwd(), "drizzle");

async function connect(): Promise<Handle> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const [{ Pool }, { drizzle }, { migrate }] = await Promise.all([
      import("pg"),
      import("drizzle-orm/node-postgres"),
      import("drizzle-orm/node-postgres/migrator"),
    ]);
    const pool = new Pool({ connectionString: url, max: Number(process.env.DATABASE_POOL_MAX || 5) });
    const db = drizzle(pool, { schema });
    return { db, migrate: () => migrate(db, { migrationsFolder: MIGRATIONS }), close: () => pool.end() };
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is required on serverless hosting.");

  // Embedded Postgres for local development. One process at a time may open it.
  const dir = path.resolve(/* turbopackIgnore: true */ process.env.PGLITE_DIR || ".data/pg");
  mkdirSync(path.dirname(dir), { recursive: true });
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  const client = new PGlite(dir);
  await client.waitReady;
  const db = drizzle(client, { schema });
  // Both drivers expose the same query builder; the app only uses the shared surface.
  return { db: db as unknown as Db, migrate: () => migrate(db, { migrationsFolder: MIGRATIONS }), close: () => client.close() };
}

// Survives hot reloads in development.
const store = globalThis as unknown as { __db?: Promise<Handle> };

export function getHandle(): Promise<Handle> {
  store.__db ??= connect().catch((error) => {
    store.__db = undefined;
    throw error;
  });
  return store.__db;
}

export async function getDb(): Promise<Db> {
  return (await getHandle()).db;
}
