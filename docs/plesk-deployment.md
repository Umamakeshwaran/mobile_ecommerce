# Deploy with Plesk on Windows

Use this guide if you manage the website in Plesk and can't sign in to the server itself. With administrator access to Windows, use the [Windows Server guide](windows-deployment.md) instead.

The shop is uploaded as a ZIP that is already built and includes its packages. Nothing has to be installed or built in Plesk.

## What you need

| Item | Where to look |
|---|---|
| **Node.js** for your domain in Plesk, version 20.9 or newer | *Websites & Domains* > your domain > *Get Started* > *Node.js*. If it is missing, ask your hosting company to install the free **Node.js Toolkit** extension. |
| A SQL Server database with the shop's tables | Run [`create-tables.sql`](../deploy/windows/create-tables.sql), or `npm run setup -- --no-demo` from your own computer |
| A domain or subdomain that has no other website | The shop needs the whole folder |

## 1. Make the package

On your own 64-bit Windows computer, in the project folder:

```powershell
npm run package:plesk
```

This creates `dist\mobile-shop-plesk.zip`. It contains no passwords or customer data.

## 2. Upload it

1. In Plesk, open your domain and choose *Files*. Open the domain's document root, usually `httpdocs`.
2. If there is anything you want to keep, download it first. Then delete Plesk's default page, such as `index.html`.
3. Upload `mobile-shop-plesk.zip`, select it, and choose *Extract Files*. `app.js` must be directly in the document root, not in a folder inside it.
4. Delete the ZIP.

## 3. Add the settings

In the same folder, create a file named `.env.local`:

```
DATABASE_URL='Server=127.0.0.1,1433;Database=DATABASE;User Id=USER;Password=PASSWORD;'
SITE_URL=https://shop.example.com
TRUSTED_PROXIES=1
STORAGE_DRIVER=local
UPLOAD_DIR=.data/uploads
```

Use `127.0.0.1` if SQL Server runs on the same server as the website. Otherwise use its address, and add `TrustServerCertificate=True;` if its certificate can't be verified. Keep the single quotes, and write `$` as `\$`.

## 4. Start the shop

1. Open your domain's *Node.js* page.
2. Leave *Document Root* as it is. On Windows it must be the folder that contains `app.js`.
3. Set *Application Mode* to `production` and *Application Startup File* to `app.js`.
4. Choose *Enable Node.js*.

Don't use *NPM install* or *Auto-configure*. They replace parts of the finished package.

Open `/api/health` on your domain. `{"ok":true}` means that the shop and its database work.

## 5. Turn on HTTPS

Use *SSL/TLS Certificates* in Plesk to install a free Let's Encrypt certificate, then turn on the redirect from HTTP to HTTPS.

## 6. Check the live shop

1. Open a few pages, including one below the home page such as `/phones`.
2. Sign in at `/admin` and upload a picture.
3. Place a test order, change its status, then cancel it and check that the stock returns.
4. Choose *Restart App*, then check that the picture is still there.

## Update, stop and back up

- **Update:** make a new package, choose *Stop App*, extract the ZIP over the old files, and choose *Start App*. Your `.env.local` and the `.data` folder with uploaded pictures stay.
- **Stop:** use *Stop App*, not *Disable Node.js*. When Node.js is disabled, IIS can show the files in this folder to visitors.
- **Back up the database:** from your own computer, run `npm run db:backup -- D:\Backups\shop.json`. It uses the `DATABASE_URL` in that computer's `.env.local`.
- **Back up the pictures:** download the `.data\uploads` folder, or use Plesk's *Backup Manager*.

## Problems

| What you see | What to do |
|---|---|
| The home page works but `/phones` shows an IIS 404 page | A known Plesk fault: its address rule sends only the home page to Node.js. Ask your hosting company to change the pattern of the `startup-file` rule under *URL Rewrite* from `^$` to `/`. |
| "The file does not exist" next to the startup file | `app.js` is not directly in the document root |
| HTTP 500.19 | A server setting blocks the site's `web.config`. Send the message to your hosting company. |
| `/api/health` says that the database isn't available | Check `DATABASE_URL`. The exact reason is in *Logs*, without the password. |
| Pictures can't be uploaded | The site can't write to its folder. In *Hosting Settings*, allow additional write and modify permissions. |
| Too many sign-in attempts for everyone | `iisnode.yml` is missing, so all visitors appear to have the same address |
