import { z } from "zod";
import { mediaUrl } from "@/lib/brand";

export const brandsSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60),
  slug: z.string().trim().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  description: z.string().trim().max(300),
  logoUrl: mediaUrl.nullable(),
  sort: z.number().int().min(0).max(9999),
});
