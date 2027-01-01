import { expect, test } from "@playwright/test";
import { parseDatabaseUrl } from "../src/db/config";
import { OWNER_STATE } from "./helpers";

const message = (value: string) => { try { parseDatabaseUrl(value); return ""; } catch (e) { return (e as Error).message; } };

test.describe("connection string", () => {
  test("reads every SQL Server style", () => {
    const expected = { server: "db.local", port: 1444, user: "shop", password: "p@s;s#1$", database: "mobile" };
    for (const value of [
      `Server=db.local,1444;Database=mobile;User Id=shop;Password="p@s;s#1$";`,
      `Data Source=tcp:db.local,1444;Initial Catalog=mobile;Persist Security Info=True;UID=shop;PWD='p@s;s#1$'`,
      `sqlserver://db.local:1444;database=mobile;user=shop;password="p@s;s#1$"`,
      `mssql://shop:p%40s%3Bs%231%24@db.local:1444/mobile`,
    ]) expect(parseDatabaseUrl(value)).toMatchObject(expected);
    expect(parseDatabaseUrl("Server=db.local;Database=x;User Id=a;Password=b")).toMatchObject({ port: 1433 });
    expect(parseDatabaseUrl("Server=.\\SQLEXPRESS;Database=x;User Id=a;Password=b")).toMatchObject({ server: "localhost", options: { instanceName: "SQLEXPRESS" } });
  });

  test("encrypts, and checks the certificate of other computers", () => {
    const options = (value: string) => parseDatabaseUrl(`${value};Database=x;User Id=a;Password=b`).options;
    expect(options("Server=db.local")).toMatchObject({ encrypt: true, trustServerCertificate: false });
    expect(options("Server=db.local;TrustServerCertificate=True")).toMatchObject({ encrypt: true, trustServerCertificate: true });
    expect(options("Server=127.0.0.1")).toMatchObject({ encrypt: true, trustServerCertificate: true });
  });

  test("explains what can't be used", () => {
    expect(message("mysql://a:b@h/x")).toContain("MySQL");
    expect(message("postgres://a:b@h/x")).toContain("PostgreSQL");
    expect(message("Server=h;Database=x;Integrated Security=True")).toContain("Windows sign-in");
    expect(message("Server=(localdb)\\MSSQLLocalDB;Database=x;User Id=a;Password=b")).toContain("LocalDB");
  });

  test("never repeats the password", () => {
    for (const value of ["mysql://u:hunter2@h/db", "mssql://u:hunter2@h", "Server=h;Uid=;Pwd=hunter2;Database=x", "Server=h,99999;Uid=u;Pwd=hunter2;Database=x", "postgres://u:hunter2@h/x", "hunter2"]) {
      expect(message(value)).not.toBe("");
      expect(message(value)).not.toContain("hunter2");
    }
  });
});

test("health check reaches the database", async ({ request }) => expect((await request.get("/api/health")).status()).toBe(200));

test("web addresses are case sensitive", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/phones/novara-n1");
  expect((await request.get("/phones/NOVARA-N1")).status()).toBe(404);
});

test("a visitor cannot dodge the sign-in limit by inventing addresses", async ({ request }) => {
  const own = `203.0.113.${Math.floor(Math.random() * 250)}`;
  const statuses: number[] = [];
  for (let i = 0; i < 62; i++) {
    const forged = `10.0.${i}.1`;
    // In the Plesk setup the simulated IIS adds the real address. Otherwise this test does.
    const headers: Record<string, string> = process.env.TEST_PLESK_PACKAGE ? { "x-forwarded-for": forged, "x-test-address": own } : { "x-forwarded-for": `${forged}, ${own}:5${1000 + i}` };
    const res = await request.post("/api/auth/login", { headers, data: { email: `nobody${i}-${own}@test.example`, password: "wrong-password" } });
    statuses.push(res.status());
  }
  expect(statuses.slice(0, 60).every((s) => s === 401)).toBe(true);
  expect(statuses.slice(60)).toEqual([429, 429]);
});

test.describe("admin search", () => {
  test.use({ storageState: OWNER_STATE });
  test("ignores case and treats % and _ as plain text", async ({ request }) => {
    const rows = async (q: string) => (await (await request.get(`/api/admin/export/orders?q=${encodeURIComponent(q)}`)).text()).trim().split(/\r?\n/).length - 1;
    expect(await rows("ord-demo01")).toBe(1);
    expect(await rows("demo customer 1")).toBeGreaterThan(1);
    for (const wildcard of ["%", "_", "[a-z]"]) expect(await rows(wildcard)).toBe(0);
  });
});
