-- Run once in SQL Server Management Studio as an administrator, on a server you manage yourself.
-- Hosting companies create the database and login for you, so skip this file there.
-- Replace the password first, and don't save the real one in this file.
CREATE DATABASE mobile_shop;
GO
ALTER DATABASE mobile_shop SET READ_COMMITTED_SNAPSHOT ON;
GO
CREATE LOGIN shop WITH PASSWORD = 'replace-with-a-long-random-password', DEFAULT_DATABASE = mobile_shop;
GO
USE mobile_shop;
GO
CREATE USER shop FOR LOGIN shop;
ALTER ROLE db_datareader ADD MEMBER shop;
ALTER ROLE db_datawriter ADD MEMBER shop;
ALTER ROLE db_ddladmin ADD MEMBER shop;
GO
