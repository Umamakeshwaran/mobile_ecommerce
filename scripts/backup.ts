import { spawn } from "node:child_process";
import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { parseDatabaseUrl } from "../src/db/config";
import { run } from "./database";

// npm run db:backup -- <file.sql>
// npm run db:restore -- <file.sql> --yes     replaces the current data
// Uses MySQL's own tools. Set MYSQL_BIN when they are not on the PATH.
async function mysql(tool: "mysqldump" | "mysql", args: string[], file: string) {
  const { host, port, user, password, database, ssl } = parseDatabaseUrl();
  const exe = process.env.MYSQL_BIN ? path.join(process.env.MYSQL_BIN, tool) : tool;
  // The password goes in a private temporary file, because command lines are visible to other users.
  const dir = mkdtempSync(path.join(tmpdir(), "shop-"));
  const options = path.join(dir, "client.cnf");
  const quote = (v: unknown) => `"${String(v ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  writeFileSync(options, `[client]\nhost=${quote(host)}\nport=${port}\nuser=${quote(user)}\npassword=${quote(password)}\ndefault-character-set=utf8mb4\n${ssl ? "ssl-mode=REQUIRED\n" : ""}`, { mode: 0o600 });
  try {
    const child = spawn(exe, [`--defaults-extra-file=${options}`, ...args, database], { stdio: ["pipe", "pipe", "inherit"], windowsHide: true });
    const done = new Promise<void>((resolve, reject) => {
      child.on("error", (e: NodeJS.ErrnoException) => reject(new Error(e.code === "ENOENT" ? `${tool} was not found. Set MYSQL_BIN in .env.local to MySQL's bin folder.` : e.message)));
      child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${tool} failed (exit code ${code}).`))));
    });
    if (tool === "mysqldump") { child.stdin.end(); await Promise.all([done, pipeline(child.stdout, createWriteStream(file))]); }
    else { child.stdout.resume(); await Promise.all([done, pipeline(createReadStream(file), child.stdin)]); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

run(async () => {
  const [mode, file] = process.argv.slice(2);
  if (!file || file.startsWith("--")) throw new Error(`Name the file, for example: npm run db:${mode} -- D:\\Backups\\shop.sql`);
  if (mode === "backup") {
    if (existsSync(file)) throw new Error(`${file} already exists.`);
    mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    try { await mysql("mysqldump", ["--single-transaction", "--no-tablespaces", "--set-gtid-purged=OFF", "--hex-blob"], file); } catch (e) { rmSync(file, { force: true }); throw e; }
    console.log(`Backup saved: ${file} (${Math.ceil(statSync(file).size / 1024)} KB)`);
  } else {
    if (!existsSync(file)) throw new Error(`${file} was not found.`);
    if (!process.argv.includes("--yes")) throw new Error(`This replaces all data in "${parseDatabaseUrl().database}". Add --yes to continue.`);
    await mysql("mysql", [], file);
    console.log("Restore finished.");
  }
});
