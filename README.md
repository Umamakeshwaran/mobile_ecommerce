# Mobile e-commerce

A smartphone shop with an admin dashboard. Customers browse, rotate phones in 360° or 3D, compare, and place orders or inquiries without paying online. Staff manage everything else, including the brand name, logo and colours, from the dashboard.

![Homepage](docs/screenshots/home-desktop.webp)

**Stack:** Next.js 16 (App Router and API routes), React 19, TypeScript, Tailwind CSS 4, PostgreSQL with Drizzle ORM, Three.js, and S3-compatible storage. Test results and screenshots are in the [validation report](docs/VALIDATION_REPORT.md).

## Run it locally

You need Node.js 20.9 or newer. You don't need to install a database.

```bash
npm install
npm run setup
npm run dev
```

- Shop: http://localhost:3000
- Admin: http://localhost:3000/admin

`npm run setup` creates the tables, adds the demo shop, and writes a generated admin email and password to `.env.local`.

With `DATABASE_URL` empty, the app uses an embedded PostgreSQL (PGlite) stored in `.data/pg`. Only one process can open it, so stop `npm run dev` before you run any `db:` command.

## Before you go live

1. Sign in and open **Brand settings**. Replace the demo name, phone, WhatsApp number, email and address.
2. Open **Store settings**. Set payment methods, delivery fee and delivery time.
3. Run `npm run db:clear-demo` to remove the demo phones, orders and inquiries. Your own records stay.
4. Add your phone brands and products.

The demo brands (Novara, Kestrel, Lumio, Orbit) are fictional. Their pictures were generated for this project by `scripts/demo-media` and are labelled "Demo render" in the shop.

## Deploy

### Vercel, Neon and Cloudflare R2

All three have free tiers. Check their current limits and whether the plan allows commercial use.

1. Create a PostgreSQL database on [Neon](https://neon.tech) and copy the connection string.
2. Create an R2 bucket, turn on public access, and create an API token that can read and write objects.
3. Put the production values in `.env.local` on your computer, then create the tables and the first admin:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   `db:seed` also adds the demo catalogue. To create only the admin, run `npm run db:seed -- --no-demo`.
4. Import this repository in Vercel, add the variables below, and deploy.

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `SITE_URL` | Your public address, such as `https://shop.example.com` |
| `STORAGE_DRIVER` | `s3` |
| `S3_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` |
| `S3_REGION` | `auto` |
| `S3_BUCKET` | Bucket name |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | R2 token |
| `S3_PUBLIC_URL` | Public bucket address. It must be set before the build. |

Vercel limits a request body to about 4.5 MB, so larger pictures and 3D models can't be uploaded there. Files are sent one at a time, so a long 360° sequence is fine.

### Any server with Node.js

```bash
npm ci
npm run db:migrate
npm run build
npm start
```

Use `STORAGE_DRIVER=local` with `UPLOAD_DIR` on a persistent disk, and put HTTPS in front.

## Product media

| Type | What to upload |
|---|---|
| Pictures | PNG, JPEG or WebP. They are resized and converted to WebP. |
| 360° | At least 8 numbered frames at even steps around the phone. 24 to 36 is smooth. |
| 3D | One `.glb` file |

Each item can belong to one colour or to all of them. When a phone has no 360° or 3D media, or it fails to load, customers see the picture gallery.

To let the colour switcher recolour a 3D model, name its back material `body-back` and its frame material `body-frame`.

## Roles

| Role | Access |
|---|---|
| Admin | Everything |
| Manager | Orders, inquiries, products, stock and banners |
| Staff | Orders and inquiries |

## Commands

| Command | Purpose |
|---|---|
| `npm run dev`, `build`, `start` | Develop, build, serve |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm run test:e2e` | Build, then run the Playwright tests on a separate temporary database |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Create the admin and demo catalogue |
| `npm run db:seed:orders` | Add demo orders and inquiries |
| `npm run db:clear-demo` | Remove demo records |

Before the first test run, install the browser with `npx playwright install chromium`.

## Where things are

```
drizzle/              SQL migrations
scripts/              Setup, seed and demo media
src/app/(shop)/       Customer pages
src/app/admin/        Dashboard
src/app/api/          API routes
src/components/       Interface components
src/db/               Schema and connection
src/lib/              Orders, sign-in, branding, storage
tests/                Playwright tests
```
