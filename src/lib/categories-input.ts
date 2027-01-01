import { z } from "zod";

export const categoriesSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60),
  slug: z.string().trim().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  description: z.string().trim().max(300),
  sort: z.number().int().min(0).max(9999),
});
