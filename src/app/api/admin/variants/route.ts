import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { variants } from "@/db/schema";
import { adminRoute, ApiError } from "@/lib/api";

const int = (label: string, min: number) => z.number({ error: `Enter a valid ${label}` }).int(`Use whole numbers for ${label}`).min(min, `Enter a valid ${label}`).max(10_000_000);
const schema = z.object({
  updates: z.array(z.object({ id: z.number().int().positive(), price: int("price", 1), mrp: int("MRP", 1), stock: int("stock", 0) })
    .refine((v) => v.mrp >= v.price, { path: ["mrp"], message: "The MRP can't be lower than the selling price" })).min(1).max(500),
});

/** Bulk price and stock edits from the inventory page. */
export const PATCH = adminRoute("catalogue.manage", async (req) => {
  const { updates } = schema.parse(await req.json());
  await (await getDb()).transaction(async (tx) => {
    for (const { id, ...values } of updates) {
      const rows = await tx.update(variants).set(values).where(eq(variants.id, id)).returning({ id: variants.id });
      if (!rows.length) throw new ApiError(409, "An option was deleted in the meantime. Reload the page and try again.");
    }
  });
});
