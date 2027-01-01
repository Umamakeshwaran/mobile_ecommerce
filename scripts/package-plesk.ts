import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";

// npm run package:plesk   makes dist/mobile-shop-plesk.zip, ready to unpack in Plesk for Windows.
// It is already built and includes its packages, so nothing has to be installed on the server.
// Run it on 64-bit Windows, because the picture library differs per system.
if (process.platform !== "win32" || process.arch !== "x64") throw new Error("Run this on 64-bit Windows.");
const build = ".next-plesk", out = path.resolve("dist/plesk"), zip = path.resolve("dist/mobile-shop-plesk.zip");

rmSync(build, { recursive: true, force: true, maxRetries: 5 });
rmSync(out, { recursive: true, force: true, maxRetries: 5 });
rmSync(zip, { force: true });
execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PLESK_PACKAGE: "1" } });

mkdirSync(out, { recursive: true });
for (const name of ["node_modules", "package.json", "server.js", build]) cpSync(path.join(build, "standalone", name), path.join(out, name), { recursive: true, dereference: true });
cpSync(path.join(build, "static"), path.join(out, build, "static"), { recursive: true, dereference: true });
cpSync("public", path.join(out, "public"), { recursive: true, dereference: true });
for (const name of ["app.js", "iisnode.yml"]) cpSync(path.join("deploy/plesk", name), path.join(out, name));

// Settings and customer files never belong in the package.
const files = readdirSync(out, { recursive: true }).map(String);
const wrong = files.filter((f) => /(^|[\\/])\.env|^\.data|^logs/.test(f));
if (wrong.length) throw new Error(`The package contains private files: ${wrong.join(", ")}`);
if (!existsSync(path.join(out, "node_modules/@img"))) throw new Error("The picture library is missing.");

execFileSync(path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-a", "-c", "-f", zip, "-C", out, ...readdirSync(out)]);
console.log(`Package ready: ${zip} (${Math.ceil(statSync(zip).size / 1048576)} MB, ${files.length} files)`);
