// Runs the unpacked Plesk package the way IIS does: its node module loads app.js, gives it a named
// pipe in PORT, and adds the visitor's address and protocol to every request.
//   node tests/plesk-server.mjs <folder> <port>
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import http from "node:http";
import path from "node:path";

const [folder, port] = process.argv.slice(2);
const pipe = `\\\\.\\pipe\\${randomUUID()}`;
const app = spawn(process.execPath, ["-e", `require(${JSON.stringify(path.resolve(folder, "app.js"))})`], { cwd: folder, stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: pipe } });
app.on("exit", (code) => process.exit(code ?? 1));
process.on("exit", () => app.kill());
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit());

http.createServer((req, res) => {
  const seen = req.headers["x-forwarded-for"], address = req.headers["x-test-address"] ?? req.socket.remoteAddress;
  const headers = { ...req.headers, "x-forwarded-for": seen ? `${seen}, ${address}` : address, "x-forwarded-proto": req.headers["x-forwarded-proto"] ?? "http" };
  const inner = http.request({ socketPath: pipe, method: req.method, path: req.url, headers }, (answer) => { res.writeHead(answer.statusCode, answer.headers); answer.pipe(res); });
  inner.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
  res.on("close", () => inner.destroy());
  req.pipe(inner);
}).listen(Number(port));
