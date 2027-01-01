import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { parseDatabaseUrl } from "../src/db/config";
import * as t from "../src/db/schema";
import { openDatabase, run } from "./database";
import { copyRows, TABLES, type Row } from "./tables";

// npm run db:backup -- <file.json>
// npm run db:restore -- <file.json> --yes     replaces the shop's current data
// Reads and writes through the normal login, so it also works on shared hosting, where SQL Server's
// own BACKUP command is often not allowed. Only the shop's tables are saved or replaced.
type Backup = { app: "mobile-shop"; format: 1; created: string; tables: Record<string, Row[]> };

run(async () => {
  const [mode, file] = process.argv.slice(2);
  if (!file || file.startsWith("--")) throw new Error(`Name the file, for example: npm run db:${mode} -- D:\\Backups\\shop.json`);
  if (mode === "backup") {
    if (existsSync(file)) throw new Error(`${file} already exists.`);
    const { db, close } = await openDatabase();
    try {
      // One serializable transaction, so an order saved meanwhile is either complete or absent.
      const tables = await db.transaction(async (tx) => {
        const out: Backup["tables"] = {};
        for (const [name, table] of Object.entries(TABLES)) out[name] = (await tx.execute<Row>(sql`select * from ${table}`)).recordset;
        return out;
      }, { isolationLevel: "serializable" });
      mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
      const text = JSON.stringify({ app: "mobile-shop", format: 1, created: new Date().toISOString(), tables } satisfies Backup);
      writeFileSync(file, text, { flag: "wx" });
      console.log(`Backup saved: ${file} (${Math.ceil(text.length / 1024)} KB)`);
    } finally { await close(); }
  } else {
    if (!existsSync(file)) throw new Error(`${file} was not found.`);
    let backup: Backup | undefined;
    try { backup = JSON.parse(readFileSync(file, "utf8")); } catch { /* reported below */ }
    if (backup?.app !== "mobile-shop" || Object.keys(TABLES).some((name) => !Array.isArray(backup.tables?.[name]))) throw new Error(`${file} is not a complete backup of this shop. Nothing was changed.`);
    if (!process.argv.includes("--yes")) throw new Error(`This replaces all shop data in "${parseDatabaseUrl().database}". Add --yes to continue.`);
    const { db, migrate, close } = await openDatabase();
    try {
      await migrate();
      await db.transaction(async (tx) => {
        for (const table of [t.sessions, t.rateLimits, ...Object.values(TABLES).reverse()]) await tx.delete(table);
        for (const [name, table] of Object.entries(TABLES)) await copyRows(tx, name, table, backup.tables[name]);
      });
    } finally { await close(); }
    console.log("Restore finished. Everyone has to sign in again.");
  }
});
