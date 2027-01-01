import { relations, sql } from "drizzle-orm";
import { boolean, check, customType, datetime, index, int, json, mysqlEnum, mysqlTable, text, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { INQUIRY_STATUSES, ORDER_STATUSES, PAYMENT_STATUSES, ROLES } from "../lib/constants";

// Money is stored as whole rupees (integer): phone prices never use paise.


// Dates are stored in UTC.
const date = (name: string) => datetime(name, { mode: "date", fsp: 3 });
const now = sql`(utc_timestamp(3))`;
const createdAt = date("created_at").notNull().default(now);
const updatedAt = date("updated_at").notNull().default(now);
const id = int("id").autoincrement().primaryKey();

/** Slugs, tokens and keys. Compared byte by byte: MySQL's usual text comparison ignores case. */
const exact = (name: string, length: number) => customType<{ data: string }>({ dataType: () => `varchar(${length}) character set ascii collate ascii_bin` })(name);

export const users = mysqlTable("users", {
  id,
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: mysqlEnum("role", ROLES).notNull().default("staff"),
  active: boolean("active").notNull().default(true),
  lastLoginAt: date("last_login_at"),
  createdAt,
});

export const sessions = mysqlTable(
  "sessions",
  {
    /** SHA-256 of the cookie token, so a database leak does not expose live sessions. */
    id: exact("id", 64).primaryKey(),
    userId: int("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: date("expires_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const rateLimits = mysqlTable("rate_limits", {
  key: varchar("key", { length: 255 }).primaryKey(),
  count: int("count").notNull().default(0),
  resetAt: date("reset_at").notNull(),
});

export const brands = mysqlTable("brands", {
  id,
  name: varchar("name", { length: 120 }).notNull().unique(),
  slug: exact("slug", 100).notNull().unique(),
  description: text("description").notNull().default(""),
  logoUrl: varchar("logo_url", { length: 600 }),
  sort: int("sort").notNull().default(0),
  createdAt,
});

export const categories = mysqlTable("categories", {
  id,
  name: varchar("name", { length: 120 }).notNull().unique(),
  slug: exact("slug", 100).notNull().unique(),
  description: text("description").notNull().default(""),
  sort: int("sort").notNull().default(0),
  createdAt,
});

export type SpecGroup = { group: string; items: { label: string; value: string }[] };

export const products = mysqlTable(
  "products",
  {
    id,
    name: varchar("name", { length: 120 }).notNull(),
    slug: exact("slug", 100).notNull().unique(),
    brandId: int("brand_id").notNull().references(() => brands.id, { onDelete: "restrict" }),
    categoryId: int("category_id").references(() => categories.id, { onDelete: "set null" }),
    tagline: varchar("tagline", { length: 200 }).notNull().default(""),
    description: text("description").notNull().default(""),
    highlights: json("highlights").$type<string[]>().notNull().default([]),
    specs: json("specs").$type<SpecGroup[]>().notNull().default([]),
    warranty: varchar("warranty", { length: 300 }).notNull().default(""),
    deliveryInfo: varchar("delivery_info", { length: 300 }).notNull().default(""),
    status: mysqlEnum("status", ["draft", "published"]).notNull().default("draft"),
    featured: boolean("featured").notNull().default(false),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt,
    updatedAt,
  },
  (t) => [index("products_brand_idx").on(t.brandId), index("products_status_idx").on(t.status, t.featured)],
);

export const variants = mysqlTable(
  "variants",
  {
    id,
    productId: int("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    sku: varchar("sku", { length: 80 }).notNull().unique(),
    colorName: varchar("color_name", { length: 60 }).notNull(),
    colorHex: varchar("color_hex", { length: 7 }).notNull(),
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

export const productMedia = mysqlTable(
  "product_media",
  {
    id,
    productId: int("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    /** Null means the media applies to every colour. */
    colorName: varchar("color_name", { length: 60 }),
    kind: mysqlEnum("kind", ["image", "spin", "model"]).notNull(),
    /** front | back | side | camera | angle | other. Only used by images. */
    view: varchar("view", { length: 20 }).notNull().default("other"),
    /** One URL for images and models; ordered frames for a spin sequence. */
    urls: json("urls").$type<string[]>().notNull(),
    alt: varchar("alt", { length: 250 }).notNull().default(""),
    sort: int("sort").notNull().default(0),
    isDemo: boolean("is_demo").notNull().default(false),
  },
  (t) => [index("product_media_product_idx").on(t.productId)],
);

export const banners = mysqlTable("banners", {
  id,
  placement: varchar("placement", { length: 10 }).$type<"hero" | "promo">().notNull().default("hero"),
  eyebrow: varchar("eyebrow", { length: 60 }).notNull().default(""),
  title: varchar("title", { length: 120 }).notNull(),
  subtitle: varchar("subtitle", { length: 250 }).notNull().default(""),
  ctaLabel: varchar("cta_label", { length: 40 }).notNull().default("Shop now"),
  ctaHref: varchar("cta_href", { length: 300 }).notNull().default("/phones"),
  imageUrl: varchar("image_url", { length: 600 }),
  /** When set, the banner shows this phone (in 3D when a model exists). */
  productId: int("product_id").references(() => products.id, { onDelete: "set null" }),
  sort: int("sort").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt,
});

export const orders = mysqlTable(
  "orders",
  {
    id,
    reference: exact("reference", 20).notNull().unique(),
    /** Unguessable key for the customer's confirmation page. */
    accessToken: exact("access_token", 64).notNull().unique(),
    /** Sent by the browser so a double submit returns the first order. */
    idempotencyKey: exact("idempotency_key", 64).notNull().unique(),
    status: mysqlEnum("status", ORDER_STATUSES).notNull().default("pending"),
    paymentStatus: mysqlEnum("payment_status", PAYMENT_STATUSES).notNull().default("unpaid"),
    customerName: varchar("customer_name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 30 }).notNull(),
    email: varchar("email", { length: 255 }).notNull().default(""),
    fulfilment: varchar("fulfilment", { length: 10 }).$type<"delivery" | "pickup">().notNull(),
    address: varchar("address", { length: 300 }).notNull().default(""),
    city: varchar("city", { length: 100 }).notNull().default(""),
    state: varchar("state", { length: 100 }).notNull().default(""),
    pincode: varchar("pincode", { length: 10 }).notNull().default(""),
    paymentMethod: varchar("payment_method", { length: 100 }).notNull(),
    notes: varchar("notes", { length: 500 }).notNull().default(""),
    subtotal: int("subtotal").notNull(),
    deliveryFee: int("delivery_fee").notNull().default(0),
    total: int("total").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt,
    updatedAt,
  },
  (t) => [index("orders_created_idx").on(t.createdAt), index("orders_status_idx").on(t.status)],
);

export const orderItems = mysqlTable(
  "order_items",
  {
    id,
    orderId: int("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    variantId: int("variant_id").references(() => variants.id, { onDelete: "set null" }),
    // Snapshot: later catalogue edits must not change past orders.
    productName: varchar("product_name", { length: 200 }).notNull(),
    brandName: varchar("brand_name", { length: 120 }).notNull(),
    variantLabel: varchar("variant_label", { length: 120 }).notNull(),
    sku: varchar("sku", { length: 80 }).notNull(),
    imageUrl: varchar("image_url", { length: 600 }),
    unitPrice: int("unit_price").notNull(),
    unitMrp: int("unit_mrp").notNull(),
    quantity: int("quantity").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const orderEvents = mysqlTable(
  "order_events",
  {
    id,
    orderId: int("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    status: mysqlEnum("status", ORDER_STATUSES).notNull(),
    note: varchar("note", { length: 300 }).notNull().default(""),
    actor: varchar("actor", { length: 120 }).notNull().default("Customer"),
    createdAt,
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

export const inquiries = mysqlTable(
  "inquiries",
  {
    id,
    reference: exact("reference", 20).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 30 }).notNull(),
    email: varchar("email", { length: 255 }).notNull().default(""),
    message: text("message").notNull(),
    productId: int("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: varchar("product_name", { length: 200 }).notNull().default(""),
    status: mysqlEnum("status", INQUIRY_STATUSES).notNull().default("new"),
    staffNotes: text("staff_notes").notNull().default(""),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt,
    updatedAt,
  },
  (t) => [index("inquiries_created_idx").on(t.createdAt)],
);

export const settings = mysqlTable("settings", {
  key: varchar("key", { length: 255 }).primaryKey(),
  value: json("value").$type<Record<string, unknown>>().notNull(),
  updatedAt,
});

export const productsRelations = relations(products, ({ one, many }) => ({
  brand: one(brands, { fields: [products.brandId], references: [brands.id] }),
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  variants: many(variants),
  media: many(productMedia),
}));
export const variantsRelations = relations(variants, ({ one }) => ({
  product: one(products, { fields: [variants.productId], references: [products.id] }),
}));
export const mediaRelations = relations(productMedia, ({ one }) => ({
  product: one(products, { fields: [productMedia.productId], references: [products.id] }),
}));
export const ordersRelations = relations(orders, ({ many }) => ({ items: many(orderItems), events: many(orderEvents) }));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));
export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));
