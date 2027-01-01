import { z } from "zod";
import { isHex } from "./color";
import { mediaUrl } from "./brand";
import { VIEWS } from "./constants";

const text = (max: number) => z.string().trim().max(max);

export const productSchema = z.object({
  name: text(100).min(1, "Enter a product name"),
  slug: text(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  brandId: z.number({ error: "Choose a brand" }).int().positive("Choose a brand"),
  categoryId: z.number().int().positive().nullable(),
  tagline: text(160), description: text(4000), warranty: text(300), deliveryInfo: text(300),
  highlights: z.array(text(120).min(1)).max(10),
  specs: z.array(z.object({ group: text(60).min(1, "Name each specification group"), items: z.array(z.object({ label: text(80).min(1, "Name each specification"), value: text(300).min(1, "Give each specification a value") })).max(30) })).max(15),
  status: z.enum(["draft", "published"]),
  featured: z.boolean(),
  variants: z.array(z.object({
    id: z.number().int().positive().optional(),
    sku: text(60).min(2, "Each option needs a SKU"),
    colorName: text(40).min(1, "Name each colour"),
    colorHex: z.string().refine(isHex, "Use a 6-digit HEX colour"),
    ramGb: z.number({ error: "Enter the RAM" }).int().min(1, "Enter the RAM").max(64),
    storageGb: z.number({ error: "Enter the storage" }).int().min(1, "Enter the storage").max(8192),
    price: z.number({ error: "Enter a price" }).int("Use whole rupees").min(1, "Enter a price").max(10_000_000),
    mrp: z.number({ error: "Enter the MRP" }).int("Use whole rupees").min(1, "Enter the MRP").max(10_000_000),
    stock: z.number({ error: "Enter the stock" }).int().min(0, "Stock can't be negative").max(100_000),
  }).refine((v) => v.mrp >= v.price, { path: ["mrp"], message: "The MRP can't be lower than the selling price" }))
    .min(1, "Add at least one colour and storage option").max(60)
    .refine((list) => new Set(list.map((v) => `${v.colorName.toLowerCase()}|${v.ramGb}|${v.storageGb}`)).size === list.length, "Two options have the same colour, RAM and storage"),
  media: z.array(z.object({
    colorName: text(40).nullable(), kind: z.enum(["image", "spin", "model"]), view: z.enum(VIEWS), urls: z.array(mediaUrl).min(1).max(120), alt: text(200), isDemo: z.boolean(),
  }).refine((m) => m.kind !== "spin" || m.urls.length >= 8, "A 360° sequence needs at least 8 frames")).max(120),
});
export type ProductInput = z.infer<typeof productSchema>;
