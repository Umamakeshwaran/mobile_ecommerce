-- Creates all tables of the mobile shop. Microsoft SQL Server 2017 or newer.
-- 1. Select the shop's database, not master.   2. Run the whole file once.
-- If anything fails, everything is undone. Tables outside the "shop" schema are not touched.
-- Made by "npm run db:script". Change src/db/schema.ts instead of this file.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY

IF DB_NAME() IN (N'master', N'model', N'msdb', N'tempdb')
  THROW 50001, 'Select the shop database first. Nothing was changed.', 1;
IF EXISTS (SELECT 1 FROM sys.tables WHERE schema_id = SCHEMA_ID(N'shop'))
  THROW 50002, 'The shop schema already has tables. Nothing was changed.', 1;

BEGIN TRANSACTION;

IF SCHEMA_ID(N'shop') IS NULL EXEC (N'CREATE SCHEMA [shop]');

-- Records which database versions are installed
CREATE TABLE [shop].[migrations] (
	[id] bigint IDENTITY PRIMARY KEY,
	[hash] text NOT NULL,
	[created_at] bigint,
	[name] text,
	[applied_at] datetime2 NOT NULL DEFAULT GETUTCDATE()
);

CREATE TABLE [shop].[banners] (
	[id] int IDENTITY(1, 1),
	[placement] nvarchar(10) NOT NULL CONSTRAINT [banners_placement_default] DEFAULT ('hero'),
	[eyebrow] nvarchar(60) NOT NULL CONSTRAINT [banners_eyebrow_default] DEFAULT (''),
	[title] nvarchar(120) NOT NULL,
	[subtitle] nvarchar(250) NOT NULL CONSTRAINT [banners_subtitle_default] DEFAULT (''),
	[cta_label] nvarchar(40) NOT NULL CONSTRAINT [banners_cta_label_default] DEFAULT ('Shop now'),
	[cta_href] nvarchar(300) NOT NULL CONSTRAINT [banners_cta_href_default] DEFAULT ('/phones'),
	[image_url] nvarchar(600),
	[product_id] int,
	[sort] int NOT NULL CONSTRAINT [banners_sort_default] DEFAULT ((0)),
	[active] bit NOT NULL CONSTRAINT [banners_active_default] DEFAULT ((1)),
	[created_at] datetime2(3) NOT NULL CONSTRAINT [banners_created_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [banners_pkey] PRIMARY KEY([id])
);

CREATE TABLE [shop].[brands] (
	[id] int IDENTITY(1, 1),
	[name] nvarchar(120) NOT NULL,
	[slug] nvarchar(100) collate Latin1_General_100_BIN2 NOT NULL,
	[description] nvarchar(600) NOT NULL CONSTRAINT [brands_description_default] DEFAULT (''),
	[logo_url] nvarchar(600),
	[sort] int NOT NULL CONSTRAINT [brands_sort_default] DEFAULT ((0)),
	[created_at] datetime2(3) NOT NULL CONSTRAINT [brands_created_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [brands_pkey] PRIMARY KEY([id]),
	CONSTRAINT [brands_name_key] UNIQUE([name]),
	CONSTRAINT [brands_slug_key] UNIQUE([slug])
);

CREATE TABLE [shop].[categories] (
	[id] int IDENTITY(1, 1),
	[name] nvarchar(120) NOT NULL,
	[slug] nvarchar(100) collate Latin1_General_100_BIN2 NOT NULL,
	[description] nvarchar(600) NOT NULL CONSTRAINT [categories_description_default] DEFAULT (''),
	[sort] int NOT NULL CONSTRAINT [categories_sort_default] DEFAULT ((0)),
	[created_at] datetime2(3) NOT NULL CONSTRAINT [categories_created_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [categories_pkey] PRIMARY KEY([id]),
	CONSTRAINT [categories_name_key] UNIQUE([name]),
	CONSTRAINT [categories_slug_key] UNIQUE([slug])
);

CREATE TABLE [shop].[inquiries] (
	[id] int IDENTITY(1, 1),
	[reference] nvarchar(20) collate Latin1_General_100_BIN2 NOT NULL,
	[name] nvarchar(120) NOT NULL,
	[phone] nvarchar(30) NOT NULL,
	[email] nvarchar(255) NOT NULL CONSTRAINT [inquiries_email_default] DEFAULT (''),
	[message] nvarchar(max) NOT NULL,
	[product_id] int,
	[product_name] nvarchar(200) NOT NULL CONSTRAINT [inquiries_product_name_default] DEFAULT (''),
	[status] nvarchar(20) NOT NULL CONSTRAINT [inquiries_status_default] DEFAULT ('new'),
	[staff_notes] nvarchar(max) NOT NULL CONSTRAINT [inquiries_staff_notes_default] DEFAULT (''),
	[is_demo] bit NOT NULL CONSTRAINT [inquiries_is_demo_default] DEFAULT ((0)),
	[created_at] datetime2(3) NOT NULL CONSTRAINT [inquiries_created_at_default] DEFAULT (sysutcdatetime()),
	[updated_at] datetime2(3) NOT NULL CONSTRAINT [inquiries_updated_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [inquiries_pkey] PRIMARY KEY([id]),
	CONSTRAINT [inquiries_reference_key] UNIQUE([reference]),
	CONSTRAINT [inquiries_status_valid] CHECK ([inquiries].[status] in ('new', 'contacted', 'closed'))
);

CREATE TABLE [shop].[order_events] (
	[id] int IDENTITY(1, 1),
	[order_id] int NOT NULL,
	[status] nvarchar(20) NOT NULL,
	[note] nvarchar(300) NOT NULL CONSTRAINT [order_events_note_default] DEFAULT (''),
	[actor] nvarchar(120) NOT NULL CONSTRAINT [order_events_actor_default] DEFAULT ('Customer'),
	[created_at] datetime2(3) NOT NULL CONSTRAINT [order_events_created_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [order_events_pkey] PRIMARY KEY([id]),
	CONSTRAINT [order_events_status_valid] CHECK ([order_events].[status] in ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'))
);

CREATE TABLE [shop].[order_items] (
	[id] int IDENTITY(1, 1),
	[order_id] int NOT NULL,
	[variant_id] int,
	[product_name] nvarchar(200) NOT NULL,
	[brand_name] nvarchar(120) NOT NULL,
	[variant_label] nvarchar(120) NOT NULL,
	[sku] nvarchar(80) NOT NULL,
	[image_url] nvarchar(600),
	[unit_price] int NOT NULL,
	[unit_mrp] int NOT NULL,
	[quantity] int NOT NULL,
	CONSTRAINT [order_items_pkey] PRIMARY KEY([id])
);

CREATE TABLE [shop].[orders] (
	[id] int IDENTITY(1, 1),
	[reference] nvarchar(20) collate Latin1_General_100_BIN2 NOT NULL,
	[access_token] nvarchar(64) collate Latin1_General_100_BIN2 NOT NULL,
	[idempotency_key] nvarchar(64) collate Latin1_General_100_BIN2 NOT NULL,
	[status] nvarchar(20) NOT NULL CONSTRAINT [orders_status_default] DEFAULT ('pending'),
	[payment_status] nvarchar(20) NOT NULL CONSTRAINT [orders_payment_status_default] DEFAULT ('unpaid'),
	[customer_name] nvarchar(120) NOT NULL,
	[phone] nvarchar(30) NOT NULL,
	[email] nvarchar(255) NOT NULL CONSTRAINT [orders_email_default] DEFAULT (''),
	[fulfilment] nvarchar(10) NOT NULL,
	[address] nvarchar(300) NOT NULL CONSTRAINT [orders_address_default] DEFAULT (''),
	[city] nvarchar(100) NOT NULL CONSTRAINT [orders_city_default] DEFAULT (''),
	[state] nvarchar(100) NOT NULL CONSTRAINT [orders_state_default] DEFAULT (''),
	[pincode] nvarchar(10) NOT NULL CONSTRAINT [orders_pincode_default] DEFAULT (''),
	[payment_method] nvarchar(100) NOT NULL,
	[notes] nvarchar(500) NOT NULL CONSTRAINT [orders_notes_default] DEFAULT (''),
	[subtotal] int NOT NULL,
	[delivery_fee] int NOT NULL CONSTRAINT [orders_delivery_fee_default] DEFAULT ((0)),
	[total] int NOT NULL,
	[is_demo] bit NOT NULL CONSTRAINT [orders_is_demo_default] DEFAULT ((0)),
	[created_at] datetime2(3) NOT NULL CONSTRAINT [orders_created_at_default] DEFAULT (sysutcdatetime()),
	[updated_at] datetime2(3) NOT NULL CONSTRAINT [orders_updated_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [orders_pkey] PRIMARY KEY([id]),
	CONSTRAINT [orders_reference_key] UNIQUE([reference]),
	CONSTRAINT [orders_access_token_key] UNIQUE([access_token]),
	CONSTRAINT [orders_idempotency_key_key] UNIQUE([idempotency_key]),
	CONSTRAINT [orders_status_valid] CHECK ([orders].[status] in ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
	CONSTRAINT [orders_payment_valid] CHECK ([orders].[payment_status] in ('unpaid', 'paid', 'refunded'))
);

CREATE TABLE [shop].[product_media] (
	[id] int IDENTITY(1, 1),
	[product_id] int NOT NULL,
	[color_name] nvarchar(60),
	[kind] nvarchar(20) NOT NULL,
	[view] nvarchar(20) NOT NULL CONSTRAINT [product_media_view_default] DEFAULT ('other'),
	[urls] nvarchar(max) NOT NULL,
	[alt] nvarchar(250) NOT NULL CONSTRAINT [product_media_alt_default] DEFAULT (''),
	[sort] int NOT NULL CONSTRAINT [product_media_sort_default] DEFAULT ((0)),
	[is_demo] bit NOT NULL CONSTRAINT [product_media_is_demo_default] DEFAULT ((0)),
	CONSTRAINT [product_media_pkey] PRIMARY KEY([id]),
	CONSTRAINT [product_media_kind_valid] CHECK ([product_media].[kind] in ('image', 'spin', 'model'))
);

CREATE TABLE [shop].[products] (
	[id] int IDENTITY(1, 1),
	[name] nvarchar(120) NOT NULL,
	[slug] nvarchar(100) collate Latin1_General_100_BIN2 NOT NULL,
	[brand_id] int NOT NULL,
	[category_id] int,
	[tagline] nvarchar(200) NOT NULL CONSTRAINT [products_tagline_default] DEFAULT (''),
	[description] nvarchar(max) NOT NULL CONSTRAINT [products_description_default] DEFAULT (''),
	[highlights] nvarchar(max) NOT NULL CONSTRAINT [products_highlights_default] DEFAULT ('[]'),
	[specs] nvarchar(max) NOT NULL CONSTRAINT [products_specs_default] DEFAULT ('[]'),
	[warranty] nvarchar(300) NOT NULL CONSTRAINT [products_warranty_default] DEFAULT (''),
	[delivery_info] nvarchar(300) NOT NULL CONSTRAINT [products_delivery_info_default] DEFAULT (''),
	[status] nvarchar(20) NOT NULL CONSTRAINT [products_status_default] DEFAULT ('draft'),
	[featured] bit NOT NULL CONSTRAINT [products_featured_default] DEFAULT ((0)),
	[is_demo] bit NOT NULL CONSTRAINT [products_is_demo_default] DEFAULT ((0)),
	[created_at] datetime2(3) NOT NULL CONSTRAINT [products_created_at_default] DEFAULT (sysutcdatetime()),
	[updated_at] datetime2(3) NOT NULL CONSTRAINT [products_updated_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [products_pkey] PRIMARY KEY([id]),
	CONSTRAINT [products_slug_key] UNIQUE([slug]),
	CONSTRAINT [products_status_valid] CHECK ([products].[status] in ('draft', 'published'))
);

CREATE TABLE [shop].[rate_limits] (
	[key] nvarchar(255),
	[count] int NOT NULL CONSTRAINT [rate_limits_count_default] DEFAULT ((0)),
	[reset_at] datetime2(3) NOT NULL,
	CONSTRAINT [rate_limits_pkey] PRIMARY KEY([key])
);

CREATE TABLE [shop].[sessions] (
	[id] nvarchar(64) collate Latin1_General_100_BIN2,
	[user_id] int NOT NULL,
	[expires_at] datetime2(3) NOT NULL,
	CONSTRAINT [sessions_pkey] PRIMARY KEY([id])
);

CREATE TABLE [shop].[settings] (
	[key] nvarchar(255),
	[value] nvarchar(max) NOT NULL,
	[updated_at] datetime2(3) NOT NULL CONSTRAINT [settings_updated_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [settings_pkey] PRIMARY KEY([key])
);

CREATE TABLE [shop].[users] (
	[id] int IDENTITY(1, 1),
	[email] nvarchar(255) NOT NULL,
	[name] nvarchar(120) NOT NULL,
	[password_hash] nvarchar(255) NOT NULL,
	[role] nvarchar(20) NOT NULL CONSTRAINT [users_role_default] DEFAULT ('staff'),
	[active] bit NOT NULL CONSTRAINT [users_active_default] DEFAULT ((1)),
	[last_login_at] datetime2(3),
	[created_at] datetime2(3) NOT NULL CONSTRAINT [users_created_at_default] DEFAULT (sysutcdatetime()),
	CONSTRAINT [users_pkey] PRIMARY KEY([id]),
	CONSTRAINT [users_email_key] UNIQUE([email]),
	CONSTRAINT [users_role_valid] CHECK ([users].[role] in ('admin', 'manager', 'staff'))
);

CREATE TABLE [shop].[variants] (
	[id] int IDENTITY(1, 1),
	[product_id] int NOT NULL,
	[sku] nvarchar(80) NOT NULL,
	[color_name] nvarchar(60) NOT NULL,
	[color_hex] nvarchar(7) NOT NULL,
	[ram_gb] int NOT NULL,
	[storage_gb] int NOT NULL,
	[price] int NOT NULL,
	[mrp] int NOT NULL,
	[stock] int NOT NULL CONSTRAINT [variants_stock_default] DEFAULT ((0)),
	[sort] int NOT NULL CONSTRAINT [variants_sort_default] DEFAULT ((0)),
	CONSTRAINT [variants_pkey] PRIMARY KEY([id]),
	CONSTRAINT [variants_sku_key] UNIQUE([sku]),
	CONSTRAINT [variants_stock_nonneg] CHECK ([variants].[stock] >= 0),
	CONSTRAINT [variants_price_valid] CHECK ([variants].[price] > 0 and [variants].[mrp] >= [variants].[price])
);

ALTER TABLE [shop].[banners] ADD CONSTRAINT [banners_product_id_products_id_fk] FOREIGN KEY ([product_id]) REFERENCES [shop].[products]([id]) ON DELETE SET NULL;

ALTER TABLE [shop].[inquiries] ADD CONSTRAINT [inquiries_product_id_products_id_fk] FOREIGN KEY ([product_id]) REFERENCES [shop].[products]([id]) ON DELETE SET NULL;

ALTER TABLE [shop].[order_events] ADD CONSTRAINT [order_events_order_id_orders_id_fk] FOREIGN KEY ([order_id]) REFERENCES [shop].[orders]([id]) ON DELETE CASCADE;

ALTER TABLE [shop].[order_items] ADD CONSTRAINT [order_items_order_id_orders_id_fk] FOREIGN KEY ([order_id]) REFERENCES [shop].[orders]([id]) ON DELETE CASCADE;

ALTER TABLE [shop].[order_items] ADD CONSTRAINT [order_items_variant_id_variants_id_fk] FOREIGN KEY ([variant_id]) REFERENCES [shop].[variants]([id]) ON DELETE SET NULL;

ALTER TABLE [shop].[product_media] ADD CONSTRAINT [product_media_product_id_products_id_fk] FOREIGN KEY ([product_id]) REFERENCES [shop].[products]([id]) ON DELETE CASCADE;

ALTER TABLE [shop].[products] ADD CONSTRAINT [products_brand_id_brands_id_fk] FOREIGN KEY ([brand_id]) REFERENCES [shop].[brands]([id]);

ALTER TABLE [shop].[products] ADD CONSTRAINT [products_category_id_categories_id_fk] FOREIGN KEY ([category_id]) REFERENCES [shop].[categories]([id]) ON DELETE SET NULL;

ALTER TABLE [shop].[sessions] ADD CONSTRAINT [sessions_user_id_users_id_fk] FOREIGN KEY ([user_id]) REFERENCES [shop].[users]([id]) ON DELETE CASCADE;

ALTER TABLE [shop].[variants] ADD CONSTRAINT [variants_product_id_products_id_fk] FOREIGN KEY ([product_id]) REFERENCES [shop].[products]([id]) ON DELETE CASCADE;

CREATE INDEX [inquiries_created_idx] ON [shop].[inquiries] ([created_at]);

CREATE INDEX [order_events_order_idx] ON [shop].[order_events] ([order_id]);

CREATE INDEX [order_items_order_idx] ON [shop].[order_items] ([order_id]);

CREATE INDEX [orders_created_idx] ON [shop].[orders] ([created_at]);

CREATE INDEX [orders_status_idx] ON [shop].[orders] ([status]);

CREATE INDEX [product_media_product_idx] ON [shop].[product_media] ([product_id]);

CREATE INDEX [products_brand_idx] ON [shop].[products] ([brand_id]);

CREATE INDEX [products_status_idx] ON [shop].[products] ([status],[featured]);

CREATE INDEX [sessions_user_idx] ON [shop].[sessions] ([user_id]);

CREATE UNIQUE INDEX [variants_option_idx] ON [shop].[variants] ([product_id],[color_name],[ram_gb],[storage_gb]);

CREATE INDEX [variants_price_idx] ON [shop].[variants] ([price]);

INSERT INTO [shop].[migrations] ([hash], [created_at], [name]) VALUES (N'15f793812d25999343b9411e82f20213aac3af26a551d27c829dc7824b7ef1ee', 1798809462000, N'20270101131742_init');

COMMIT TRANSACTION;

-- Result to send back
SELECT N'SUCCESS' AS [status], DB_NAME() AS [database],
  (SELECT COUNT(*) FROM sys.tables WHERE schema_id = SCHEMA_ID(N'shop')) AS [tables],
  (SELECT COUNT(*) FROM sys.columns c JOIN sys.tables t ON t.object_id = c.object_id WHERE t.schema_id = SCHEMA_ID(N'shop')) AS [columns],
  (SELECT COUNT(*) FROM sys.key_constraints WHERE schema_id = SCHEMA_ID(N'shop') AND type = 'PK') AS [primary_keys],
  (SELECT COUNT(*) FROM sys.foreign_keys WHERE schema_id = SCHEMA_ID(N'shop')) AS [foreign_keys],
  (SELECT COUNT(*) FROM sys.indexes i JOIN sys.tables t ON t.object_id = i.object_id WHERE t.schema_id = SCHEMA_ID(N'shop') AND i.type > 0 AND i.is_primary_key = 0) AS [other_indexes];

END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;
