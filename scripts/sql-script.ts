import { writeFileSync } from "node:fs";
import { readMigrationFiles } from "drizzle-orm/migrator";

// npm run db:script   writes deploy/windows/create-tables.sql from the migrations in drizzle/
// For people who create the tables by hand. It also records the migrations as done, so setup doesn't repeat them.
const quote = (s: string) => `N'${s.replace(/'/g, "''")}'`;
const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
const body = migrations.flatMap((m) => [
  ...m.sql.map((s) => `${s.trim().replace(/;$/, "")};`),
  `INSERT INTO [shop].[migrations] ([hash], [created_at], [name]) VALUES (${quote(m.hash)}, ${m.folderMillis}, ${quote(m.name)});`,
]).join("\n\n");

writeFileSync("deploy/windows/create-tables.sql", `-- Creates all tables of the mobile shop. Microsoft SQL Server 2017 or newer.
-- 1. Select the shop's database, not master.   2. Run the whole file once.
-- If anything fails, everything is undone. Tables outside the "shop" schema are not touched.
-- Made by "npm run db:script". Change src/db/schema.ts instead of this file.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY

IF DB_NAME() IN (N'master', N'model', N'msdb', N'tempdb')
  THROW 50001, 'Select the shop database first. Nothing was changed.', 1;
IF EXISTS (SELECT 1 FROM sys.tables WHERE schema_id = SCHEMA_ID(N'shop'))
  THROW 50002, 'The shop schema already has tables. Nothing was changed.', 1;

BEGIN TRANSACTION;

IF SCHEMA_ID(N'shop') IS NULL EXEC (N'CREATE SCHEMA [shop]');

-- Records which database versions are installed
CREATE TABLE [shop].[migrations] (
	[id] bigint IDENTITY PRIMARY KEY,
	[hash] text NOT NULL,
	[created_at] bigint,
	[name] text,
	[applied_at] datetime2 NOT NULL DEFAULT GETUTCDATE()
);

${body}

COMMIT TRANSACTION;

-- Result to send back
SELECT N'SUCCESS' AS [status], DB_NAME() AS [database],
  (SELECT COUNT(*) FROM sys.tables WHERE schema_id = SCHEMA_ID(N'shop')) AS [tables],
  (SELECT COUNT(*) FROM sys.columns c JOIN sys.tables t ON t.object_id = c.object_id WHERE t.schema_id = SCHEMA_ID(N'shop')) AS [columns],
  (SELECT COUNT(*) FROM sys.key_constraints WHERE schema_id = SCHEMA_ID(N'shop') AND type = 'PK') AS [primary_keys],
  (SELECT COUNT(*) FROM sys.foreign_keys WHERE schema_id = SCHEMA_ID(N'shop')) AS [foreign_keys],
  (SELECT COUNT(*) FROM sys.indexes i JOIN sys.tables t ON t.object_id = i.object_id WHERE t.schema_id = SCHEMA_ID(N'shop') AND i.type > 0 AND i.is_primary_key = 0) AS [other_indexes];

END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;
`);
console.log("Written: deploy/windows/create-tables.sql");
