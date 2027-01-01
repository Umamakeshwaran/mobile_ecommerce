import { readFileSync } from "node:fs";
import type { config as MssqlConfig } from "mssql";

// The one place that reads DATABASE_URL. Messages here never include the user name or password.
export class DatabaseConfigError extends Error {}

const EXAMPLE = "Server=127.0.0.1,1433;Database=mobile_shop;User Id=shop;Password=your-password;";
const fail = (message: string): never => { throw new DatabaseConfigError(message); };
const unquote = (v: string) => v.trim().replace(/^(["'])([\s\S]*)\1$/, "$2");

export type DatabaseConfig = MssqlConfig & { server: string; database: string; options: NonNullable<MssqlConfig["options"]> };

/** Accepts the "Server=...;Database=...;" style that Windows hosts give out, and sqlserver:// or mssql:// addresses. */
export function parseDatabaseUrl(raw = process.env.DATABASE_URL): DatabaseConfig {
  const value = unquote(raw ?? "");
  if (!value) return fail(`DATABASE_URL is not set. Add it to .env.local, for example ${EXAMPLE}`);
  if (/^(jdbc:)?mysql:/i.test(value)) return fail("DATABASE_URL is a MySQL connection string. This application needs Microsoft SQL Server.");
  if (/^postgres(ql)?:/i.test(value)) return fail("DATABASE_URL is a PostgreSQL connection string. This application needs Microsoft SQL Server.");

  // Every form is reduced to key=value pairs.
  let text = value;
  const pairs = new Map<string, string>();
  const address = value.match(/^(?:jdbc:)?(?:sqlserver|mssql):\/\/(.*)$/i)?.[1];
  if (address !== undefined && address.includes("@") && !address.split("@")[0].includes(";")) {
    try {
      const url = new URL(`http://${address}`);
      pairs.set("server", url.hostname + (url.port ? `,${url.port}` : "")).set("database", decodeURIComponent(url.pathname.slice(1))).set("userid", decodeURIComponent(url.username)).set("password", decodeURIComponent(url.password));
      url.searchParams.forEach((v, k) => pairs.set(k.toLowerCase(), v));
    } catch { return fail("DATABASE_URL could not be read. Use the Server=...;Database=...; form, where the password needs no special codes."); }
    text = "";
  } else if (address !== undefined) {
    const [server, ...rest] = address.split(";");
    pairs.set("server", server.replace(/:(\d+)$/, ",$1"));
    text = rest.join(";");
  }
  for (const m of text.matchAll(/([^=;]+)=\s*("(?:[^"]|"")*"|'(?:[^']|'')*'|[^;]*)/g)) pairs.set(m[1].toLowerCase().replace(/\s+/g, ""), unquote(m[2]));
  const get = (...keys: string[]) => keys.map((k) => pairs.get(k)).find((v) => v !== undefined) ?? "";

  const source = get("server", "datasource", "address", "addr", "networkaddress").replace(/^tcp:/i, "");
  if (!source) return fail(`DATABASE_URL is not a SQL Server connection string. Use ${EXAMPLE}`);
  if (/^\(localdb\)/i.test(source)) return fail("DATABASE_URL points to LocalDB, which websites can't use. Use SQL Server or SQL Server Express.");
  if (/^(true|yes|sspi)$/i.test(get("integratedsecurity", "trusted_connection"))) return fail("DATABASE_URL uses Windows sign-in. This application needs a SQL Server login: User Id=...;Password=...;");

  const [, host, instance, portText] = source.match(/^([^\\,]*)(?:\\([^,]*))?(?:,\s*(.*))?$/) ?? [];
  const server = /^(\.|\(local\))$/i.test(host ?? "") ? "localhost" : (host ?? "").trim();
  const port = portText || get("port");
  const [user, password, database] = [get("userid", "uid", "user", "username"), get("password", "pwd"), get("database", "initialcatalog")];
  if (!server || !user) return fail(`DATABASE_URL needs a server and a user, for example ${EXAMPLE}`);
  if (!database) return fail("DATABASE_URL needs a database name, for example Database=mobile_shop;");
  if (port && !(Number.isInteger(Number(port)) && Number(port) > 0 && Number(port) < 65536)) return fail("The port in DATABASE_URL is not valid. SQL Server normally uses 1433.");

  const local = /^(localhost|127(\.\d+){3}|::1)$/i.test(server);
  const yes = (v: string) => /^(true|yes|1)$/i.test(v);
  const ca = process.env.DATABASE_SSL_CA;
  return {
    server, database, user, password,
    ...(port || !instance ? { port: Number(port || 1433) } : {}),
    options: {
      // Encrypted unless it is switched off. The certificate is checked unless the server is this computer or the string says to trust it.
      encrypt: !/^(false|no|optional)$/i.test(get("encrypt")),
      trustServerCertificate: get("trustservercertificate") ? yes(get("trustservercertificate")) : local && !ca,
      ...(instance && !port ? { instanceName: instance } : {}),
      ...(ca ? { cryptoCredentialsDetails: { ca: readFileSync(ca, "utf8") } } : {}),
    },
  };
}

type Failure = { number?: number; codes: string[]; message: string };

/** The server's own error, looking through the wrappers of Drizzle (whose message lists every query value) and the driver. */
export function sqlError(error: unknown): Failure {
  const result: Failure = { codes: [], message: "" };
  const queue = [error]; const seen = new Set<unknown>();
  while (queue.length) {
    const e = queue.shift() as { number?: unknown; code?: unknown; message?: unknown; cause?: unknown; originalError?: unknown; errors?: unknown[] } | undefined;
    if (!e || typeof e !== "object" || seen.has(e)) continue;
    seen.add(e);
    if (typeof e.number === "number") { result.number ??= e.number; result.message ||= String(e.message); }
    if (typeof e.code === "string") { result.codes.push(e.code); result.message ||= String(e.message ?? ""); }
    queue.push(e.cause, e.originalError, ...(Array.isArray(e.errors) ? e.errors : []));
  }
  return result;
}

/** A plain explanation when the database can't be used at all; otherwise undefined. */
export function connectionProblem(error: unknown): string | undefined {
  if (error instanceof DatabaseConfigError) return error.message;
  const { codes, number, message } = sqlError(error);
  let where = "the server in DATABASE_URL", name = "in DATABASE_URL", instance = false;
  try { const c = parseDatabaseUrl(); instance = Boolean(c.options.instanceName); where = c.options.instanceName ? `${c.server}\\${c.options.instanceName}` : `${c.server}:${c.port}`; name = `"${c.database}"`; } catch { /* keep the general wording */ }
  const has = (...list: string[]) => list.some((c) => codes.includes(c));
  if (number === 208) return "The tables have not been created yet. Run: npm run db:migrate";
  // SQL Server reports a wrong password and a database the login can't open in the same way.
  if (has("ELOGIN") || number === 18456 || number === 4060) return `SQL Server refused the sign-in. Check the user name and password, and that this login may open the database ${name}.`;
  if (/certificate|altnames/i.test(message) || codes.some((c) => /CERT|SELF_SIGNED|UNABLE_TO_VERIFY/.test(c))) return `The encryption certificate of ${where} could not be verified. Set DATABASE_SSL_CA to its CA certificate file, or add TrustServerCertificate=True; to DATABASE_URL if you trust the network.`;
  if (has("ECONNREFUSED")) return `Nothing accepted the connection at ${where}. Check that SQL Server is running, TCP/IP is turned on, and the port is right.`;
  if (has("ENOTFOUND", "EAI_AGAIN")) return `The database server name in ${where} was not found. Check the spelling.`;
  if (has("EINSTLOOKUP") || (instance && has("ETIMEOUT"))) return `The instance ${where} was not found. Start the SQL Server Browser service, or give the port: Server=name,port;`;
  if (has("ETIMEOUT") && /connect/i.test(message)) return `No SQL Server answer from ${where}. Check the address and the firewall.`;
  if (has("ESOCKET", "ECONNRESET", "ECONNCLOSED", "ENOTOPEN", "ENOCONN", "EPIPE") || (number === undefined && has("ETIMEOUT"))) return `The connection to ${where} was lost or refused. Check that SQL Server is running.`;
  return undefined;
}
