import { sql, type Column } from "drizzle-orm";
import { bit, check, customType, datetime2, index, int, mssqlSchema, nvarchar, uniqueIndex } from "drizzle-orm/mssql-core";
import { INQUIRY_STATUSES, ORDER_STATUSES, PAYMENT_STATUSES, ROLES } from "../lib/constants";

// The shop keeps its tables in its own schema, so they never clash with other tables in the same database.
export const SCHEMA = "shop";
const { table } = mssqlSchema(SCHEMA);

// Money is stored as whole rupees (integer): phone prices never use paise.

// Dates are stored in UTC.
const date = (name: string) => datetime2(name, { mode: "date", precision: 3 });
const now = sql`sysutcdatetime()`;
const createdAt = () => date("created_at").notNull().default(now);
const updatedAt = () => date("updated_at").notNull().default(now);
const id = () => int("id").identity().primaryKey();

/** Slugs, tokens and keys. Compared byte by byte: SQL Server's usual text comparison ignores case. */
const exact = (name: string, length: number) => customType<{ data: string }>({ dataType: () => `nvarchar(${length}) collate Latin1_General_100_BIN2` })(name);
/** Only the listed words are accepted, also from other programs that write to the table. */
const allow = (name: string, column: Column, words: readonly string[]) => check(name, sql`${column} in (${sql.raw(words.map((w) => `'${w}'`).join(", "))})`);

export const users = table("users", {
  id: id(),
  email: nvarchar("email", { length: 255 }).notNull().unique(),
  name: nvarchar("name", { length: 120 }).notNull(),
  passwordHash: nvarchar("password_hash", { length: 255 }).notNull(),
  role: nvarchar("role", { length: 20, enum: ROLES }).notNull().default("staff"),
  active: bit("active").notNull().default(true),
  lastLoginAt: date("last_login_at"),
  createdAt: createdAt(),
}, (t) => [allow("users_role_valid", t.role, ROLES)]);

export const sessions = table(
  "sessions",
  {
    /** SHA-256 of the cookie token, so a database leak does not expose live sessions. */
    id: exact("id", 64).primaryKey(),
    userId: int("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: date("expires_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const rateLimits = table("rate_limits", {
  key: nvarchar("key", { length: 255 }).primaryKey(),
  count: int("count").notNull().default(0),
  resetAt: date("reset_at").notNull(),
});

export const brands = table("brands", {
  id: id(),
  name: nvarchar("name", { length: 120 }).notNull().unique(),
  slug: exact("slug", 100).notNull().unique(),
  description: nvarchar("description", { length: 600 }).notNull().default(""),
  logoUrl: nvarchar("logo_url", { length: 600 }),
  sort: int("sort").notNull().default(0),
  createdAt: createdAt(),
});

export const categories = table("categories", {
  id: id(),
  name: nvarchar("name", { length: 120 }).notNull().unique(),
  slug: exact("slug", 100).notNull().unique(),
  description: nvarchar("description", { length: 600 }).notNull().default(""),
  sort: int("sort").notNull().default(0),
  createdAt: createdAt(),
});

export type SpecGroup = { group: string; items: { label: string; value: string }[] };

export const products = table(
  "products",
  {
    id: id(),
    name: nvarchar("name", { length: 120 }).notNull(),
    slug: exact("slug", 100).notNull().unique(),
    brandId: int("brand_id").notNull().references(() => brands.id, { onDelete: "no action" }),
    categoryId: int("category_id").references(() => categories.id, { onDelete: "set null" }),
    tagline: nvarchar("tagline", { length: 200 }).notNull().default(""),
    description: nvarchar("description", { length: "max" }).notNull().default(""),
    highlights: nvarchar("highlights", { length: "max", mode: "json" }).$type<string[]>().notNull().default([]),
    specs: nvarchar("specs", { length: "max", mode: "json" }).$type<SpecGroup[]>().notNull().default([]),
    warranty: nvarchar("warranty", { length: 300 }).notNull().default(""),
    deliveryInfo: nvarchar("delivery_info", { length: 300 }).notNull().default(""),
    status: nvarchar("status", { length: 20, enum: ["draft", "published"] }).notNull().default("draft"),
    featured: bit("featured").notNull().default(false),
    isDemo: bit("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_brand_idx").on(t.brandId), index("products_status_idx").on(t.status, t.featured), allow("products_status_valid", t.status, ["draft", "published"])],
);

export const variants = table(
  "variants",
  {
    id: id(),
    productId: int("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    sku: nvarchar("sku", { length: 80 }).notNull().unique(),
    colorName: nvarchar("color_name", { length: 60 }).notNull(),
    colorHex: nvarchar("color_hex", { length: 7 }).notNull(),
    ramGb: int("ram_gb").notNull(),
    storageGb: int("storage_gb").notNull(),
    price: int("price").notNull(),
    /** Price before discount. Equal to `price` when nothing is discounted. */
    mrp: int("mrp").notNull(),
    stock: int("stock").notNull().default(0),
    sort: int("sort").notNull().default(0),
  },
  (t) => [
    uniqueIndex("variants_option_idx").on(t.productId, t.colorName, t.ramGb, t.storageGb),
    index("variants_price_idx").on(t.price),
    check("variants_stock_nonneg", sql`${t.stock} >= 0`),
    check("variants_price_valid", sql`${t.price} > 0 and ${t.mrp} >= ${t.price}`),
  ],
);

export const productMedia = table(
  "product_media",
  {
    id: id(),
    productId: int("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    /** Null means the media applies to every colour. */
    colorName: nvarchar("color_name", { length: 60 }),
    kind: nvarchar("kind", { length: 20, enum: ["image", "spin", "model"] }).notNull(),
    /** front | back | side | camera | angle | other. Only used by images. */
    view: nvarchar("view", { length: 20 }).notNull().default("other"),
    /** One URL for images and models; ordered frames for a spin sequence. */
    urls: nvarchar("urls", { length: "max", mode: "json" }).$type<string[]>().notNull(),
    alt: nvarchar("alt", { length: 250 }).notNull().default(""),
    sort: int("sort").notNull().default(0),
    isDemo: bit("is_demo").notNull().default(false),
  },
  (t) => [index("product_media_product_idx").on(t.productId), allow("product_media_kind_valid", t.kind, ["image", "spin", "model"])],
);

export const banners = table("banners", {
  id: id(),
  placement: nvarchar("placement", { length: 10 }).$type<"hero" | "promo">().notNull().default("hero"),
  eyebrow: nvarchar("eyebrow", { length: 60 }).notNull().default(""),
  title: nvarchar("title", { length: 120 }).notNull(),
  subtitle: nvarchar("subtitle", { length: 250 }).notNull().default(""),
  ctaLabel: nvarchar("cta_label", { length: 40 }).notNull().default("Shop now"),
  ctaHref: nvarchar("cta_href", { length: 300 }).notNull().default("/phones"),
  imageUrl: nvarchar("image_url", { length: 600 }),
  /** When set, the banner shows this phone (in 3D when a model exists). */
  productId: int("product_id").references(() => products.id, { onDelete: "set null" }),
  sort: int("sort").notNull().default(0),
  active: bit("active").notNull().default(true),
  createdAt: createdAt(),
});

export const orders = table(
  "orders",
  {
    id: id(),
    reference: exact("reference", 20).notNull().unique(),
    /** Unguessable key for the customer's confirmation page. */
    accessToken: exact("access_token", 64).notNull().unique(),
    /** Sent by the browser so a double submit returns the first order. */
    idempotencyKey: exact("idempotency_key", 64).notNull().unique(),
    status: nvarchar("status", { length: 20, enum: ORDER_STATUSES }).notNull().default("pending"),
    paymentStatus: nvarchar("payment_status", { length: 20, enum: PAYMENT_STATUSES }).notNull().default("unpaid"),
    customerName: nvarchar("customer_name", { length: 120 }).notNull(),
    phone: nvarchar("phone", { length: 30 }).notNull(),
    email: nvarchar("email", { length: 255 }).notNull().default(""),
    fulfilment: nvarchar("fulfilment", { length: 10 }).$type<"delivery" | "pickup">().notNull(),
    address: nvarchar("address", { length: 300 }).notNull().default(""),
    city: nvarchar("city", { length: 100 }).notNull().default(""),
    state: nvarchar("state", { length: 100 }).notNull().default(""),
    pincode: nvarchar("pincode", { length: 10 }).notNull().default(""),
    paymentMethod: nvarchar("payment_method", { length: 100 }).notNull(),
    notes: nvarchar("notes", { length: 500 }).notNull().default(""),
    subtotal: int("subtotal").notNull(),
    deliveryFee: int("delivery_fee").notNull().default(0),
    total: int("total").notNull(),
    isDemo: bit("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("orders_created_idx").on(t.createdAt), index("orders_status_idx").on(t.status), allow("orders_status_valid", t.status, ORDER_STATUSES), allow("orders_payment_valid", t.paymentStatus, PAYMENT_STATUSES)],
);

export const orderItems = table(
  "order_items",
  {
    id: id(),
    orderId: int("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    variantId: int("variant_id").references(() => variants.id, { onDelete: "set null" }),
    // Snapshot: later catalogue edits must not change past orders.
    productName: nvarchar("product_name", { length: 200 }).notNull(),
    brandName: nvarchar("brand_name", { length: 120 }).notNull(),
    variantLabel: nvarchar("variant_label", { length: 120 }).notNull(),
    sku: nvarchar("sku", { length: 80 }).notNull(),
    imageUrl: nvarchar("image_url", { length: 600 }),
    unitPrice: int("unit_price").notNull(),
    unitMrp: int("unit_mrp").notNull(),
    quantity: int("quantity").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const orderEvents = table(
  "order_events",
  {
    id: id(),
    orderId: int("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    status: nvarchar("status", { length: 20, enum: ORDER_STATUSES }).notNull(),
    note: nvarchar("note", { length: 300 }).notNull().default(""),
    actor: nvarchar("actor", { length: 120 }).notNull().default("Customer"),
    createdAt: createdAt(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId), allow("order_events_status_valid", t.status, ORDER_STATUSES)],
);

export const inquiries = table(
  "inquiries",
  {
    id: id(),
    reference: exact("reference", 20).notNull().unique(),
    name: nvarchar("name", { length: 120 }).notNull(),
    phone: nvarchar("phone", { length: 30 }).notNull(),
    email: nvarchar("email", { length: 255 }).notNull().default(""),
    message: nvarchar("message", { length: "max" }).notNull(),
    productId: int("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: nvarchar("product_name", { length: 200 }).notNull().default(""),
    status: nvarchar("status", { length: 20, enum: INQUIRY_STATUSES }).notNull().default("new"),
    staffNotes: nvarchar("staff_notes", { length: "max" }).notNull().default(""),
    isDemo: bit("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("inquiries_created_idx").on(t.createdAt), allow("inquiries_status_valid", t.status, INQUIRY_STATUSES)],
);

export const settings = table("settings", {
  key: nvarchar("key", { length: 255 }).primaryKey(),
  value: nvarchar("value", { length: "max", mode: "json" }).$type<Record<string, unknown>>().notNull(),
  updatedAt: updatedAt(),
});
