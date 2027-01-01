# Mobile e-commerce

A smartphone shop with an admin dashboard. Customers browse, rotate phones in 360° or 3D, compare, and place orders or inquiries without paying online. Staff manage everything else, including the brand name, logo and colours, from the dashboard.

![Homepage](docs/screenshots/home-desktop.webp)

**Stack:** Next.js 16 (App Router and API routes), React 19, TypeScript, Tailwind CSS 4, Microsoft SQL Server with Drizzle ORM, and Three.js. It runs on Windows Server behind IIS and needs no cloud services. Test results and screenshots are in the [validation report](docs/VALIDATION_REPORT.md).

## Run it locally

You need Node.js 20.9 or newer and Microsoft SQL Server 2017 or newer. The free Express edition works. MySQL doesn't.

1. Create a database and user. [`create-database.sql`](deploy/windows/create-database.sql) is an example.
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL`.
3. Run:

```bash
npm install
npm run setup
npm run dev
```

- Shop: http://localhost:3000
- Admin: http://localhost:3000/admin

`npm run setup` creates the tables, adds the demo shop, and writes a generated admin email and password to `.env.local`.

To check only the connection, run `npm run db:check`.

## Before you go live

1. Sign in and open **Brand settings**. Replace the demo name, phone, WhatsApp number, email and address.
2. Open **Store settings**. Set payment methods, delivery fee and delivery time.
3. Run `npm run db:clear-demo` to remove the demo phones, orders and inquiries. Your own records stay.
4. Add your phone brands and products.

The demo brands (Novara, Kestrel, Lumio, Orbit) are fictional. Their pictures were generated for this project by `scripts/demo-media` and are labelled "Demo render" in the shop.

## Deploy

Follow the [Windows Server guide](docs/windows-deployment.md). It covers installation, IIS, HTTPS, start after reboot, updates, and backups. If you only have the Plesk control panel, follow the [Plesk guide](docs/plesk-deployment.md).

The shop keeps its tables in a schema named `shop`, so it can share a database with other programs.

To change the database later, edit `DATABASE_URL` in `.env.local` and restart the site. No code changes or rebuild are needed.

## Move data from the earlier version

The first version stored its data in an embedded PostgreSQL database in `.data/pg`. Stop that version, then copy its data into SQL Server before you run any other setup command:

```bash
npm run db:import -- .data/pg
```

Every table is copied with its original ids, and passwords keep working. If any row fails, nothing is saved. The old folder is not changed. Copy `.data/uploads` too if it exists.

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
| `npm run test:e2e` | Build, then run the Playwright tests on `TEST_DATABASE_URL`, which they erase |
| `npm run db:check` | Test the connection without changing anything |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Create the admin and demo catalogue |
| `npm run db:seed:orders` | Add demo orders and inquiries |
| `npm run db:clear-demo` | Remove demo records |
| `npm run db:import -- <folder>` | Copy data from the earlier version |
| `npm run db:backup -- <file>` | Save the database in a file |
| `npm run db:restore -- <file> --yes` | Replace the database with a saved file |

Before the first test run, install the browser with `npx playwright install chromium`.

## Where things are

```
deploy/windows/       PowerShell scripts, IIS configuration, example SQL
drizzle/              SQL Server schema and migrations
scripts/              Setup, seed and demo media
src/app/(shop)/       Customer pages
src/app/admin/        Dashboard
src/app/api/          API routes
src/components/       Interface components
src/db/               Schema and connection
src/lib/              Orders, sign-in, branding, storage
tests/                Playwright tests
```
