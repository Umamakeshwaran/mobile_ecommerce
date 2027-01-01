# Validation report

Date: 1 January 2027

## Result

| Check | Result |
|---|---|
| Playwright on SQL Server 2025 Express (17.0.1000.7) | 142 passed, 0 failed, 0 skipped (2.7 minutes) |
| TypeScript | No errors |
| ESLint | No errors or warnings |
| Production build | Succeeds |
| `npm audit --omit=dev` | 0 vulnerabilities |

The tests ran against the production build on Windows 10, in Chromium, at 1440 × 900 and as an emulated Pixel 7. SQL Server ran on the same computer.

## SQL Server and Windows checks

| Check | Result |
|---|---|
| Migration on an empty database | 14 tables created in the `shop` schema. Running it again changes nothing. |
| `create-tables.sql`, for creating the tables by hand | Same structure as the migration: columns, defaults, keys, indexes and checks. Setup then continues without creating tables. A failure partway leaves nothing behind, and a second run is refused. |
| Import of the earlier version's data | 12 tables, 620 rows. All 5,971 values match the original. |
| Import into a shop that has data | Refused, nothing changed |
| Backup, then restore into another database | All 5,971 values match |
| Database shared with another program | Its own `users` and `orders` tables stayed unchanged through migration and restore |
| Damaged backup file | Refused, nothing changed |
| 300 orders from 40 simultaneous customers, for limited stock, while pages were being read | 116 accepted, 184 refused as sold out. Stock matches exactly, with no errors. Tested with `READ_COMMITTED_SNAPSHOT` off, the harder case. |
| Connection errors | Wrong sign-in, port, server and instance, missing setting, unverified certificate, and MySQL and PostgreSQL strings each give a specific message without the password |
| `install.ps1` from a clean copy | Succeeds in Windows PowerShell 5.1, in a folder with a space in its name, with the limited login from `create-database.sql` and a password containing `$`, `#` and `;` |
| `start.ps1` | Listens on this computer only. Restarted about 5 seconds after the process was killed. |
| `backup.ps1`, `restore.ps1` | Deleted orders, settings and a deleted picture came back |
| Requests with the headers IIS sends | HTTPS sign-in sets a secure cookie, and other sites are blocked |
| Database connection cut while the shop runs, and while it starts | Visitors see a "We'll be right back" page. The shop recovers without a restart. |

## Plesk package checks

`npm run package:plesk` builds a ZIP for [Plesk on Windows](plesk-deployment.md). It was unpacked outside the project and started through a named pipe, the way IIS starts Node.js sites.

| Check | Result |
|---|---|
| Playwright against the unpacked package | 142 passed, 0 failed (2.7 minutes) |
| Started with only its own `.env.local` | Pages, styles, resized pictures and database work |
| `.env.local`, `app.js`, `package.json` and uploads folder requested by address | 404 |
| Passwords and server details in the package | None found |

These tests found one fault: the pipe name ended up in page addresses, so the admin menu didn't show the current page. `app.js` now keeps them apart.

## Not tested

- **Orders and sign-in on the production database.** Its tables, permissions, default settings and page views were checked. Everything else was tested on a separate database.
- **Windows Server and IIS.** This computer runs Windows 10 without IIS. `setup-iis.ps1`, `register-startup.ps1`, `update.ps1` and the daily backup task passed a syntax check only. `web.config` was checked as valid XML, not in IIS.
- **Plesk itself.** IIS and its Node.js module were simulated. Plesk's own address rules and folder permissions can only be checked on the server.
- **Start after a reboot**, a real domain, and a real HTTPS certificate.
- **SQL Server 2017 to 2022.** The features used exist from 2017, but tests used 2025.
- **S3 storage**, which is optional. Uploads were tested on local disk.
- **Safari, Firefox, physical phones, and page speed.**

Step 8 of the [deployment guide](windows-deployment.md#8-check-the-live-shop) covers most of these on the real server.

The database library, Drizzle ORM, supports SQL Server only in its 1.0 release candidate. Its version is fixed at `1.0.0-rc.6`, the one tested. Run the tests before changing it.

## Features and how they were checked

| Requirement | Covered by |
|---|---|
| Homepage banners, featured phones, phone and colour switching | `storefront`, `admin` |
| Filters for brand, price, storage, RAM and availability; search; sort | `storefront` |
| Comparison, wishlist, cart | `storefront` |
| Product options, price, discount, stock, warranty, specifications | `storefront` |
| Picture gallery, zoom, full screen, front, back, side and camera views | `viewer` |
| 360° drag, slider, buttons, preset views, separate sequence per colour | `viewer` |
| 3D model rotation and recolouring | `viewer` |
| Gallery fallback when 360° is missing or fails to load | `viewer` |
| Delivery and collection orders, confirmation, reference, tracking | `storefront` |
| Inquiries, WhatsApp and call links | `storefront` |
| Configurable payment methods with no gateway | `branding`, `storefront` |
| Sign-in, sign-out, three roles, disabled accounts | `auth.setup`, `api`, `admin` |
| Products: add, edit, publish, unpublish, delete, with pictures, 360° and 3D uploads | `admin` |
| Brands, categories, banners, stock, bulk discounts | `admin` |
| Order status, payment status, inquiry status and notes | `admin` |
| Sales, order, stock and inquiry charts; list filters; CSV export | `admin`, `api` |
| Brand settings: preview, save, use across shop and dashboard, reset | `branding` |
| Light and dark themes, no sideways scrolling, WCAG A and AA automated rules | `quality` |
| Keyboard use | `quality`, `viewer` |
| Connection strings, health check, sign-in limit behind a proxy, admin search | `database` |

The accessibility checks use axe with reduced motion on. Automated rules find only some accessibility problems, so they don't prove full conformance.

### Order and security checks

- Six simultaneous orders for the last unit: one succeeds, five are refused.
- Submitting the same order twice returns one order.
- Prices and stock are checked on the server. Cancelling returns stock once.
- Every admin endpoint tested refuses visitors. Requests from other sites are blocked. Repeated wrong passwords are limited.
- Uploads are re-encoded. Scripts in SVG files and disguised files are rejected or removed.
- CSV export neutralises spreadsheet formulas.

## Defects found and fixed during validation

| Defect | Fix |
|---|---|
| A wrong database name was reported as a wrong password | The message now names every possible cause |
| Admin search by order number depended on upper and lower case | Search ignores case |
| `start.ps1` could not start Node.js from `C:\Program Files` | Paths are passed in a way PowerShell 5.1 handles |
| The page was blank while the database was offline | A plain "We'll be right back" page |
| A visitor could avoid the sign-in limit by sending invented addresses | The address added by the server's own proxy is used |
| Scripts and the site read `$` in `.env.local` differently | Both now use the same reader |
| A checkout error reloaded the form and erased what the customer had typed | The form stays open and the first wrong field gets focus |
| Filter checkboxes changed only after the results had loaded | They now respond at once |
| On phones, the zoom buttons overlapped the Photos / 360° / 3D switch | Zoom buttons are stacked vertically on small screens |
| The product editor kept showing an error after the field was corrected | The error clears on edit |
| The homepage scrolled sideways by 24 px on phones | Grid columns can now shrink |
| Resizing the window could leave the 3D view blank | It redraws as part of the resize |
| The build traced the whole project folder into the server bundle | Runtime folders are excluded |

## Screenshots

### Shop

| Homepage | Dark mode |
|---|---|
| ![](screenshots/home-desktop.webp) | ![](screenshots/home-dark.webp) |
| **Catalogue** | **Product** |
| ![](screenshots/catalogue-desktop.webp) | ![](screenshots/product-desktop.webp) |
| **360° view** | **3D view** |
| ![](screenshots/product-360.webp) | ![](screenshots/product-3d.webp) |
| **Comparison** | **Product, dark** |
| ![](screenshots/compare-desktop.webp) | ![](screenshots/product-dark.webp) |

[Full homepage](screenshots/home-full.webp)

### Phone

| Home | Catalogue | Product | 3D |
|---|---|---|---|
| ![](screenshots/home-mobile.webp) | ![](screenshots/catalogue-mobile.webp) | ![](screenshots/product-mobile.webp) | ![](screenshots/product-3d-mobile.webp) |
| **Checkout** | **Confirmation** | **Admin** | |
| ![](screenshots/checkout-mobile.webp) | ![](screenshots/confirmation-mobile.webp) | ![](screenshots/admin-overview-mobile.webp) | |

### Admin

| Overview | Brand settings |
|---|---|
| ![](screenshots/admin-overview.webp) | ![](screenshots/admin-brand-settings.webp) |
| **Products** | **Product editor** |
| ![](screenshots/admin-products.webp) | ![](screenshots/admin-product-editor.webp) |
| **Prices and stock** | **Orders** |
| ![](screenshots/admin-inventory.webp) | ![](screenshots/admin-orders.webp) |
| **Order** | **Banners** |
| ![](screenshots/admin-order.webp) | ![](screenshots/admin-banners.webp) |

## Deployment

Follow the [Windows Server guide](windows-deployment.md).
