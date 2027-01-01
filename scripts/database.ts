import "./env";
import { getHandle } from "../src/db";
import { connectionProblem, mysqlError } from "../src/db/config";

/** Opens the database and confirms it is MySQL 8.0.16 or newer, which the schema needs. */
export async function openDatabase() {
  const handle = await getHandle();
  const version = await handle.version();
  const [major, minor, patch] = version.split(/[.-]/).map(Number);
  const supported = major > 8 || (major === 8 && (minor > 0 || patch >= 16));
  if (/mariadb/i.test(version) || !supported) {
    await handle.close();
    throw new Error(`The server is ${/mariadb/i.test(version) ? "MariaDB" : "MySQL"} ${version}. This application needs MySQL 8.0.16 or newer.`);
  }
  return { ...handle, serverVersion: version };
}

/** Runs a script and turns failures into a short message without credentials or customer data. */
export function run(main: () => Promise<void>) {
  main().catch((error) => {
    const { code, sqlMessage } = mysqlError(error);
    console.error(`Stopped: ${connectionProblem(error) ?? (sqlMessage ? `${code}: ${sqlMessage}` : error instanceof Error ? error.message : String(error))}`);
    process.exit(1);
  });
}
