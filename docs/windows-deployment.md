# Deploy on Windows Server with SQL Server

Visitors reach IIS, IIS passes requests to the Node.js site on the same server, and the site uses Microsoft SQL Server. Nothing depends on a cloud service.

```
Browser ── 443 ── IIS ── 127.0.0.1:3000 ── Node.js site ── 1433 ── SQL Server
```

## What you need

| Item | Notes |
|---|---|
| Windows Server 2019 or newer | With administrator access |
| [Node.js](https://nodejs.org) LTS, 64-bit | Install for all users |
| Microsoft SQL Server | 2017 or newer. The free [Express edition](https://www.microsoft.com/sql-server/sql-server-downloads) works. |
| IIS [URL Rewrite](https://www.iis.net/downloads/microsoft/url-rewrite) and [Application Request Routing](https://www.iis.net/downloads/microsoft/application-request-routing) | `setup-iis.ps1` needs both |
| A domain name | Its DNS record must point to the server |

These steps need administrator rights on the server. Shared hosting plans usually don't give them. There, ask the host whether the plan can run a Node.js site, and use its control panel for the domain, HTTPS and startup.

Run the commands below in **Windows PowerShell as administrator**, from the application folder, for example `C:\Sites\mobile-shop`.

## 1. Get the code

```powershell
git clone https://github.com/Umamakeshwaran/mobile_ecommerce.git C:\Sites\mobile-shop
```

```powershell
Set-Location C:\Sites\mobile-shop
```

## 2. Create the database

Skip this if you were given a database and login. Otherwise run [`create-database.sql`](../deploy/windows/create-database.sql) in SQL Server Management Studio, with your own password.

The login must be able to create tables. The shop puts all of its tables in a schema named `shop`, so other tables in the same database are not touched.

**Creating the tables by hand (optional):** the installer creates the tables. To create them yourself, open [`create-tables.sql`](../deploy/windows/create-tables.sql) in SQL Server Management Studio, select the shop's database, and run the whole file once. Use the shop's own login if you can. If you use an administrator login, the shop's login also needs the `db_datareader` and `db_datawriter` roles. The installer then finds the tables and doesn't create them again.

## 3. Set the configuration

```powershell
Copy-Item .env.example .env.local; notepad .env.local
```

| Setting | Value |
|---|---|
| `DATABASE_URL` | `'Server=127.0.0.1,1433;Database=mobile_shop;User Id=shop;Password=PASSWORD;'` |
| `SITE_URL` | `https://shop.example.com` |
| `ADMIN_EMAIL` | Your sign-in email |
| `ADMIN_PASSWORD` | At least 10 characters, or leave it empty to have one generated in this file |
| `UPLOAD_DIR` | Where pictures are kept, for example `D:\ShopData\uploads` |

Keep the single quotes around the connection string, and write `$` as `\$`. If the password contains `;`, put double quotes around the password.

Git ignores `.env.local`. Don't email it or copy it into the repository.

**SQL Server on another computer:** the connection is encrypted and the server's certificate is checked. Many servers use a certificate they made themselves, which can't be checked. Either set `DATABASE_SSL_CA` to its certificate file, or add `TrustServerCertificate=True;` to the connection string. The second choice still encrypts, but doesn't prove that the server is the right one, so use it only on a network you trust.

## 4. Install

Use one of these:

| Command | Result |
|---|---|
| `.\deploy\windows\install.ps1` | Empty shop |
| `.\deploy\windows\install.ps1 -Demo` | Demo phones, orders and inquiries |
| `.\deploy\windows\install.ps1 -ImportFrom D:\old\.data\pg` | Data from the earlier version. Stop that version first, and copy its `.data\uploads` into `UPLOAD_DIR` if it exists. |

The script installs packages, tests the connection, creates the tables and the admin account, and builds the site. It stops at the first problem and says which step failed.

If Windows blocks the scripts, allow them for the current window:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
```

## 5. Start now and after every reboot

```powershell
.\deploy\windows\register-startup.ps1
```

This registers the scheduled task **MobileShop**. It starts with Windows, before anyone signs in, and starts the site again if it stops. It uses the low-privilege `LOCAL SERVICE` account, which can write only to the uploads, cache and log folders. The script also limits who can read `.env.local`.

| Task | Command |
|---|---|
| Stop | `Stop-ScheduledTask MobileShop` |
| Start | `Start-ScheduledTask MobileShop` |
| Check the site and database | `Invoke-RestMethod http://127.0.0.1:3000/api/health` |
| Logs | `logs\app-<date>.log` |

If SQL Server runs on this server, make sure it starts automatically too:

```powershell
Get-Service 'MSSQLSERVER','MSSQL$*' -ErrorAction SilentlyContinue | Set-Service -StartupType Automatic
```

## 6. Connect IIS and the domain

1. At your domain provider, point an `A` record for the domain to the server's public IP address.
2. Allow incoming TCP ports 80 and 443 in Windows Firewall and at your hosting provider. Keep 3000 and 1433 closed.
3. Run:

   ```powershell
   .\deploy\windows\setup-iis.ps1 -Domain shop.example.com
   ```

The script installs the IIS role if it is missing, turns on the proxy, and creates a site whose folder holds only `web.config`. Never point an IIS site at the application folder, because `.env.local` is in it.

Turning on the proxy and allowing two forwarded headers are server-wide IIS settings. Other sites on the server keep working, but tell whoever manages them.

## 7. Turn on HTTPS

Choose one:

- **Certificate you already have:** import the `.pfx` file in IIS Manager under *Server Certificates*. Then open the **MobileShop** site, choose *Bindings*, and add `https`, port 443, your domain, *Require Server Name Indication*, and the certificate.
- **Free Let's Encrypt certificate:** use a Windows client such as [win-acme](https://www.win-acme.com), choose the **MobileShop** site, and let it add the binding and renew automatically.

Open `https://shop.example.com`. When it works, send all visitors to HTTPS:

```powershell
.\deploy\windows\setup-iis.ps1 -Domain shop.example.com -RequireHttps
```

## 8. Check the live shop

1. Restart the server and open the shop without signing in to Windows.
2. Sign in at `/admin` and set the company name, logo, colours, phone and WhatsApp number.
3. Upload a picture, place a test order, change its status, then cancel it and check that the stock returns.
4. Run a backup and restore it into a test copy.

## Backups

Save the database and uploaded pictures now:

```powershell
.\deploy\windows\backup.ps1 -Folder D:\Backups\shop
```

Every day at 2:00, keeping 30 days:

```powershell
.\deploy\windows\backup.ps1 -Folder D:\Backups\shop -DailyAt 02:00 -KeepDays 30
```

Use a folder only for these backups, because the daily option restricts who can open it. Backups contain customer details. Copy them to another computer regularly, and keep a separate safe copy of `.env.local`.

`database.json` holds all shop tables. It is made through the normal login, so it also works where the host doesn't allow SQL Server's own backup command. On your own server you can also make a full SQL Server backup, which includes other programs' tables:

```sql
BACKUP DATABASE mobile_shop TO DISK = 'D:\Backups\mobile_shop.bak' WITH INIT, CHECKSUM;
```

### Restore

This replaces all current shop data. Other tables in the database are not touched. Stop the site first and start it again afterwards.

```powershell
.\deploy\windows\restore.ps1 -From D:\Backups\shop\2027-01-01_020000
```

Pictures in the backup are put back. Pictures added later stay.

## Updates

```powershell
git pull
```

```powershell
.\deploy\windows\update.ps1 -BackupFolder D:\Backups\shop
```

The script backs up, stops the site, updates packages and tables, rebuilds and restarts.

## Change the database

Edit `DATABASE_URL` in `.env.local`, then:

```powershell
npm run db:check
```

For an empty database, also run `npm run db:migrate` and `npm run db:seed -- --no-demo`. Then stop and start the **MobileShop** task. You don't need to rebuild.

## Smoother reading while orders are saved

With `READ_COMMITTED_SNAPSHOT` on, customers never wait for someone else's order to be saved. The installer turns it on when the shop has the database to itself. In a shared database it leaves the setting alone. To turn it on yourself, when nobody is using the database:

```sql
ALTER DATABASE CURRENT SET READ_COMMITTED_SNAPSHOT ON;
```

## Problems

| What you see | What to do |
|---|---|
| "Nothing accepted the connection" | Start SQL Server. In SQL Server Configuration Manager, turn on TCP/IP for the instance and check its port. |
| "SQL Server refused the sign-in" | Check the user name, password and database name. The login needs a user in that database, as in `create-database.sql`. On your own server, also turn on *SQL Server and Windows Authentication mode*. |
| "certificate could not be verified" | See *SQL Server on another computer* in step 3 |
| IIS shows 502 | The site isn't running. Start the task and read the newest log. |
| IIS shows 500.50 or 500.52 | Run `setup-iis.ps1` again, which allows the forwarded headers |
| IIS shows 404.13 | The upload is over the 32 MB limit in `C:\inetpub\mobile-shop\web.config` |
| "Cross-site requests are not allowed" | Open the shop by its domain through IIS, and check that its `web.config` is unchanged |
| "We'll be right back" page | The database is offline. The log says why. The shop recovers by itself when SQL Server returns. |
