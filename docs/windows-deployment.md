# Deploy on Windows Server with MySQL

Visitors reach IIS, IIS passes requests to the Node.js site on the same server, and the site uses MySQL. Nothing depends on a cloud service.

```
Browser ── 443 ── IIS ── 127.0.0.1:3000 ── Node.js site ── 3306 ── MySQL 8
```

## What you need

| Item | Notes |
|---|---|
| Windows Server 2019 or newer | With administrator access |
| [Node.js](https://nodejs.org) LTS, 64-bit | Install for all users |
| [MySQL 8](https://dev.mysql.com/downloads/mysql/) Community Server | 8.0.16 or newer, 8.4 LTS recommended |
| IIS [URL Rewrite](https://www.iis.net/downloads/microsoft/url-rewrite) and [Application Request Routing](https://www.iis.net/downloads/microsoft/application-request-routing) | `setup-iis.ps1` needs both |
| A domain name | Its DNS record must point to the server |

**Check your connection string first.** If it contains `Initial Catalog`, `Integrated Security`, `TrustServerCertificate`, `SQLEXPRESS` or port 1433, it is for Microsoft SQL Server and won't work. The installer checks this too.

Run the commands below in **Windows PowerShell as administrator**, from the application folder, for example `C:\Sites\mobile-shop`.

## 1. Get the code

```powershell
git clone https://github.com/Umamakeshwaran/mobile_ecommerce.git C:\Sites\mobile-shop
```

```powershell
Set-Location C:\Sites\mobile-shop
```

## 2. Create the database

Skip this if you were given a database. Otherwise, run the statements in [`create-database.sql`](../deploy/windows/create-database.sql) as a MySQL administrator, with your own password.

## 3. Set the configuration

```powershell
Copy-Item .env.example .env.local; notepad .env.local
```

| Setting | Value |
|---|---|
| `DATABASE_URL` | `mysql://shop:PASSWORD@127.0.0.1:3306/mobile_shop`, or `Server=127.0.0.1;Port=3306;Database=mobile_shop;Uid=shop;Pwd=PASSWORD;` |
| `SITE_URL` | `https://shop.example.com` |
| `ADMIN_EMAIL` | Your sign-in email |
| `ADMIN_PASSWORD` | At least 10 characters, or leave it empty to have one generated in this file |
| `MYSQL_BIN` | For example `C:\Program Files\MySQL\MySQL Server 8.4\bin` |
| `UPLOAD_DIR` | Where pictures are kept, for example `D:\ShopData\uploads` |

In the `mysql://` form, write special password characters as codes: `@` is `%40`, `:` is `%3A`, `/` is `%2F`, `#` is `%23`, `%` is `%25`. If a value contains `#` or `$`, put it in single quotes and write `$` as `\$`.

Git ignores `.env.local`. Don't email it or copy it into the repository.

**MySQL on another computer:** set `DATABASE_SSL_CA` to a copy of that server's `ca.pem`. The site refuses to send the password over an unencrypted network connection.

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

Make sure the MySQL service starts automatically too:

```powershell
Get-Service MySQL* | Set-Service -StartupType Automatic
```

## 6. Connect IIS and the domain

1. At your domain provider, point an `A` record for the domain to the server's public IP address.
2. Allow incoming TCP ports 80 and 443 in Windows Firewall and at your hosting provider. Keep 3000 and 3306 closed.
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

### Restore

This replaces all current data. Stop the site first and start it again afterwards.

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

## Problems

| What you see | What to do |
|---|---|
| "Nothing accepted the connection" | Start the MySQL service, and check the server and port |
| "MySQL refused the user name or password" | Check both, including the special character codes in step 3 |
| "no access to the database" | The name is wrong or the user lacks rights. See `create-database.sql`. |
| "Microsoft SQL Server connection string" | Ask for a MySQL 8 database |
| IIS shows 502 | The site isn't running. Start the task and read the newest log. |
| IIS shows 500.50 or 500.52 | Run `setup-iis.ps1` again, which allows the forwarded headers |
| IIS shows 404.13 | The upload is over the 32 MB limit in `C:\inetpub\mobile-shop\web.config` |
| "Cross-site requests are not allowed" | Open the shop by its domain through IIS, and check that its `web.config` is unchanged |
| "We'll be right back" page | The database is offline. The log says why. The shop recovers by itself when MySQL returns. |
