import { relations, sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgEnum, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

// Money is stored as whole rupees (integer): phone prices never use paise.

export const roleEnum = pgEnum("role", ["admin", "manager", "staff"]);
export const productStatusEnum = pgEnum("product_status", ["draft", "published"]);
export const mediaKindEnum = pgEnum("media_kind", ["image", "spin", "model"]);
export const orderStatusEnum = pgEnum("order_status", ["pending", "confirmed", "packed", "shipped", "delivered", "cancelled"]);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "paid", "refunded"]);
export const inquiryStatusEnum = pgEnum("inquiry_status", ["new", "contacted", "closed"]);

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("staff"),
  active: boolean("active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt,
});

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the cookie token, so a database leak does not expose live sessions. */
    id: text("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  logoUrl: text("logo_url"),
  sort: integer("sort").notNull().default(0),
  createdAt,
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  sort: integer("sort").notNull().default(0),
  createdAt,
});

export type SpecGroup = { group: string; items: { label: string; value: string }[] };

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    brandId: integer("brand_id").notNull().references(() => brands.id, { onDelete: "restrict" }),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
    tagline: text("tagline").notNull().default(""),
    description: text("description").notNull().default(""),
    highlights: jsonb("highlights").$type<string[]>().notNull().default([]),
    specs: jsonb("specs").$type<SpecGroup[]>().notNull().default([]),
    warranty: text("warranty").notNull().default(""),
    deliveryInfo: text("delivery_info").notNull().default(""),
    status: productStatusEnum("status").notNull().default("draft"),
    featured: boolean("featured").notNull().default(false),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt,
    updatedAt,
  },
  (t) => [index("products_brand_idx").on(t.brandId), index("products_status_idx").on(t.status, t.featured)],
);

export const variants = pgTable(
  "variants",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    sku: text("sku").notNull().unique(),
    colorName: text("color_name").notNull(),
    colorHex: text("color_hex").notNull(),
    ramGb: integer("ram_gb").notNull(),
    storageGb: integer("storage_gb").notNull(),
    price: integer("price").notNull(),
    /** Price before discount. Equal to `price` when nothing is discounted. */
    mrp: integer("mrp").notNull(),
    stock: integer("stock").notNull().default(0),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [
    uniqueIndex("variants_option_idx").on(t.productId, t.colorName, t.ramGb, t.storageGb),
    index("variants_price_idx").on(t.price),
    check("variants_stock_nonneg", sql`${t.stock} >= 0`),
    check("variants_price_valid", sql`${t.price} > 0 and ${t.mrp} >= ${t.price}`),
  ],
);

export const productMedia = pgTable(
  "product_media",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    /** Null means the media applies to every colour. */
    colorName: text("color_name"),
    kind: mediaKindEnum("kind").notNull(),
    /** front | back | side | camera | angle | other. Only used by images. */
    view: text("view").notNull().default("other"),
    /** One URL for images and models; ordered frames for a spin sequence. */
    urls: jsonb("urls").$type<string[]>().notNull(),
    alt: text("alt").notNull().default(""),
    sort: integer("sort").notNull().default(0),
    isDemo: boolean("is_demo").notNull().default(false),
  },
  (t) => [index("product_media_product_idx").on(t.productId)],
);

export const banners = pgTable("banners", {
  id: serial("id").primaryKey(),
  placement: text("placement").$type<"hero" | "promo">().notNull().default("hero"),
  eyebrow: text("eyebrow").notNull().default(""),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  ctaLabel: text("cta_label").notNull().default("Shop now"),
  ctaHref: text("cta_href").notNull().default("/phones"),
  imageUrl: text("image_url"),
  /** When set, the banner shows this phone (in 3D when a model exists). */
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  sort: integer("sort").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt,
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    reference: text("reference").notNull().unique(),
    /** Unguessable key for the customer's confirmation page. */
    accessToken: text("access_token").notNull().unique(),
    /** Sent by the browser so a double submit returns the first order. */
    idempotencyKey: text("idempotency_key").notNull().unique(),
    status: orderStatusEnum("status").notNull().default("pending"),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull().default(""),
    fulfilment: text("fulfilment").$type<"delivery" | "pickup">().notNull(),
    address: text("address").notNull().default(""),
    city: text("city").notNull().default(""),
    state: text("state").notNull().default(""),
    pincode: text("pincode").notNull().default(""),
    paymentMethod: text("payment_method").notNull(),
    notes: text("notes").notNull().default(""),
    subtotal: integer("subtotal").notNull(),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    total: integer("total").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt,
    updatedAt,
  },
  (t) => [index("orders_created_idx").on(t.createdAt), index("orders_status_idx").on(t.status)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    variantId: integer("variant_id").references(() => variants.id, { onDelete: "set null" }),
    // Snapshot: later catalogue edits must not change past orders.
    productName: text("product_name").notNull(),
    brandName: text("brand_name").notNull(),
    variantLabel: text("variant_label").notNull(),
    sku: text("sku").notNull(),
    imageUrl: text("image_url"),
    unitPrice: integer("unit_price").notNull(),
    unitMrp: integer("unit_mrp").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    status: orderStatusEnum("status").notNull(),
    note: text("note").notNull().default(""),
    actor: text("actor").notNull().default("Customer"),
    createdAt,
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

export const inquiries = pgTable(
  "inquiries",
  {
    id: serial("id").primaryKey(),
    reference: text("reference").notNull().unique(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull().default(""),
    message: text("message").notNull(),
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: text("product_name").notNull().default(""),
    status: inquiryStatusEnum("status").notNull().default("new"),
    staffNotes: text("staff_notes").notNull().default(""),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt,
    updatedAt,
  },
  (t) => [index("inquiries_created_idx").on(t.createdAt)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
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
