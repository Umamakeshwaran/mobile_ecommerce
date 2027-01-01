import { readFileSync } from "node:fs";
import type { PoolOptions } from "mysql2/promise";

// The one place that reads DATABASE_URL. Messages here never include the user name or password.
export class DatabaseConfigError extends Error {}

const EXAMPLE = "mysql://user:password@127.0.0.1:3306/mobile_shop";
const fail = (message: string): never => { throw new DatabaseConfigError(message); };

/** Accepts mysql:// URLs and the "Server=...;Database=...;Uid=...;Pwd=..." style common on Windows. */
export function parseDatabaseUrl(raw = process.env.DATABASE_URL): PoolOptions & { host: string; port: number; database: string } {
  const value = raw?.trim().replace(/^(["'])(.*)\1$/, "$2") ?? "";
  if (!value) return fail(`DATABASE_URL is not set. Add it to .env.local, for example ${EXAMPLE}`);
  if (/^(jdbc:)?(sqlserver|mssql):/i.test(value) || /(^|;)\s*(data source|initial catalog|integrated security|trusted_connection|trustservercertificate|multipleactiveresultsets|attachdbfilename)\s*=/i.test(value) || /(^|;)\s*server\s*=\s*(tcp:|\(localdb\)|[^;]*\\|[^;]*,\s*\d+)/i.test(value))
    return fail("DATABASE_URL is a Microsoft SQL Server connection string. This application needs MySQL 8.");
  if (/^postgres(ql)?:/i.test(value)) return fail("DATABASE_URL is a PostgreSQL connection string. This application needs MySQL 8.");

  let host: string, port: number, user: string, password: string, database: string, tls: string;
  if (/^mysql:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      [host, port, user, password, database] = [url.hostname.replace(/^\[|\]$/g, ""), Number(url.port || 3306), decodeURIComponent(url.username), decodeURIComponent(url.password), decodeURIComponent(url.pathname.slice(1))];
      tls = url.searchParams.get("ssl-mode") ?? url.searchParams.get("sslmode") ?? "";
    } catch {
      return fail("DATABASE_URL could not be read. Percent-encode special characters in the password: @ is %40, : is %3A, / is %2F, # is %23, % is %25.");
    }
  } else if (/(^|;)\s*(server|host)\s*=/i.test(value)) {
    // A value may be quoted so that it can contain a semicolon.
    const parts = new Map([...value.matchAll(/([^=;]+)=\s*("[^"]*"|'[^']*'|[^;]*)/g)].map((m) => [m[1].trim().toLowerCase().replace(/\s+/g, ""), m[2].trim().replace(/^(["'])(.*)\1$/, "$2")]));
    const get = (...keys: string[]) => keys.map((k) => parts.get(k)).find((v) => v !== undefined) ?? "";
    [host, port, user, password, database, tls] = [get("server", "host"), Number(get("port") || 3306), get("uid", "userid", "user", "username"), get("pwd", "password"), get("database"), get("sslmode")];
  } else return fail(`DATABASE_URL is not a MySQL connection string. Use ${EXAMPLE}`);

  if (!host || !user) return fail(`DATABASE_URL needs a host and a user, for example ${EXAMPLE}`);
  if (!database) return fail("DATABASE_URL needs a database name at the end, for example /mobile_shop");
  if (!Number.isInteger(port) || port < 1 || port > 65535) return fail("The port in DATABASE_URL is not valid. MySQL normally uses 3306.");

  const ca = process.env.DATABASE_SSL_CA;
  const secure = Boolean(ca) || process.env.DATABASE_SSL === "true" || /^(required|verify)/i.test(tls);
  // MySQL 8 sends a key for the password exchange. Without TLS that is safe only inside this computer.
  const local = /^(localhost|127(\.\d+){3}|::1)$/i.test(host);
  return { host, port, user, password, database, allowPublicKeyRetrieval: local && !secure, ...(secure ? { ssl: { rejectUnauthorized: true, ...(ca ? { ca: readFileSync(ca, "utf8") } : {}) } } : {}) };
}

type MysqlError = { code?: string; errno?: number; sqlMessage?: string; message?: string };

/** The driver's error, looking through Drizzle's wrapper (whose message lists every query value). */
export function mysqlError(error: unknown): MysqlError {
  let e = error as MysqlError & { cause?: unknown };
  while (e?.cause && typeof e.cause === "object") e = e.cause as typeof e;
  return e ?? {};
}

/** A plain explanation when the database can't be used at all; otherwise undefined. */
export function connectionProblem(error: unknown): string | undefined {
  if (error instanceof DatabaseConfigError) return error.message;
  const { code = "", message = "" } = mysqlError(error);
  if (/allowPublicKeyRetrieval|RSA public key/i.test(message)) return "MySQL is on another computer and the connection is not encrypted. Set DATABASE_SSL_CA to the server's CA certificate file (ca.pem in MySQL's data folder).";
  let where = "the address in DATABASE_URL";
  let name = "in DATABASE_URL";
  try { const c = parseDatabaseUrl(); where = `${c.host}:${c.port}`; name = `"${c.database}"`; } catch { /* keep the general wording */ }
  const known: Record<string, string> = {
    ECONNREFUSED: `Nothing accepted the connection at ${where}. Check that the MySQL service is running and the port is right.`,
    ENOTFOUND: `The database server name in ${where} was not found. Check the spelling.`,
    EAI_AGAIN: `The database server name in ${where} could not be looked up. Check the network.`,
    ETIMEDOUT: `No MySQL answer from ${where}. Check the firewall, and that this is a MySQL server.`,
    ECONNRESET: `${where} closed the connection. Check that this is a MySQL server.`,
    PROTOCOL_CONNECTION_LOST: `${where} closed the connection. Check that this is a MySQL server.`,
    ER_ACCESS_DENIED_ERROR: "MySQL refused the user name or password in DATABASE_URL.",
    ER_DBACCESS_DENIED_ERROR: `This MySQL user has no access to the database ${name}. Grant it access first.`,
    ER_BAD_DB_ERROR: `The database ${name} does not exist. Create it first.`,
    ER_CON_COUNT_ERROR: "MySQL has no free connections. Raise max_connections or lower DATABASE_POOL_MAX.",
    ER_NO_SUCH_TABLE: "The tables have not been created yet. Run: npm run db:migrate",
    HANDSHAKE_SSL_ERROR: "The secure connection to MySQL failed. Check DATABASE_SSL and DATABASE_SSL_CA.",
  };
  return known[code];
}
