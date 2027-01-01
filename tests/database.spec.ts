import { expect, test } from "@playwright/test";
import { parseDatabaseUrl } from "../src/db/config";

const message = (value: string) => { try { parseDatabaseUrl(value); return ""; } catch (e) { return (e as Error).message; } };

test.describe("connection string", () => {
  test("reads both MySQL styles", () => {
    const expected = { host: "db.local", port: 3307, user: "shop", password: "p@s;s#1", database: "mobile" };
    expect(parseDatabaseUrl("mysql://shop:p%40s%3Bs%231@db.local:3307/mobile")).toMatchObject(expected);
    expect(parseDatabaseUrl(`Server=db.local;Port=3307;Database=mobile;Uid=shop;Pwd="p@s;s#1";`)).toMatchObject(expected);
    expect(parseDatabaseUrl("Server=db.local;User Id=shop;Password=x;Database=mobile")).toMatchObject({ port: 3306, user: "shop" });
  });

  test("names the wrong kind of database", () => {
    for (const value of ["sqlserver://h:1433;database=x", "Server=.\\SQLEXPRESS;Database=x;User Id=sa;Password=y", "Server=tcp:h,1433;Initial Catalog=x", "Data Source=h;Initial Catalog=x;Integrated Security=True"]) expect(message(value)).toContain("Microsoft SQL Server");
    expect(message("postgres://a:b@h/x")).toContain("PostgreSQL");
  });

  test("never repeats the password", () => {
    for (const value of ["mysql://u:hunter2#x@h/db", "mysql://u:hunter2@h", "Server=h;Uid=;Pwd=hunter2;Database=x", "postgres://u:hunter2@h/x", "hunter2"]) {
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
    const res = await request.post("/api/auth/login", { headers: { "x-forwarded-for": `10.0.${i}.1, ${own}:5${1000 + i}` }, data: { email: `nobody${i}-${own}@test.example`, password: "wrong-password" } });
    statuses.push(res.status());
  }
  expect(statuses.slice(0, 60).every((s) => s === 401)).toBe(true);
  expect(statuses.slice(60)).toEqual([429, 429]);
});
