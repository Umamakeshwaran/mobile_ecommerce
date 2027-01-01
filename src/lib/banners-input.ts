import { z } from "zod";
import { mediaUrl } from "./brand";

export const bannersSchema = z.object({
  placement: z.enum(["hero", "promo"]),
  eyebrow: z.string().trim().max(40),
  title: z.string().trim().min(2, "Enter a headline").max(80, "Keep the headline under 80 characters"),
  subtitle: z.string().trim().max(200),
  ctaLabel: z.string().trim().min(1, "Enter the button text").max(30),
  ctaHref: z.string().trim().max(300).regex(/^(\/(?!\/)|https:\/\/)/, "Start the link with / or https://"),
  imageUrl: mediaUrl.nullable(),
  productId: z.number().int().positive().nullable(),
  sort: z.number().int().min(0).max(9999),
  active: z.boolean(),
}).refine((b) => b.imageUrl || b.productId, { path: ["productId"], message: "Choose a phone or upload an image" });
