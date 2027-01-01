# Validation report

Date: 1 January 2027

## Result

| Check | Result |
|---|---|
| Playwright | 134 passed, 0 failed, 0 skipped (2.6 minutes) |
| TypeScript | No errors |
| ESLint | No errors or warnings |
| Production build | Succeeds |
| `npm audit --omit=dev` | 0 vulnerabilities |

The tests ran against the production build, in Chromium on Windows, at 1440 × 900 and as an emulated Pixel 7.

## Not tested

- **Hosted PostgreSQL.** Tests used PGlite, an embedded PostgreSQL. The app uses the `pg` driver when `DATABASE_URL` is set; that connection has not been tried.
- **S3 or R2 storage.** Uploads were tested on local disk only.
- **A live deployment**, Safari, Firefox and physical phones.
- **Load and page-speed scores.** No Lighthouse or load test was run.

Place one test order and upload one picture after the first deployment to cover the first two.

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

Follow [Deploy in the README](../README.md#deploy).
