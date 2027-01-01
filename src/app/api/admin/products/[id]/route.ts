import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { productSchema } from "@/lib/product-input";
import { saveProduct } from "@/lib/save-product";

type P = { id: string };
export const PUT = adminRoute<P>("catalogue.manage", async (req, { id }) => saveProduct(parseId(id), productSchema.parse(await req.json())));

const quick = z.object({ status: z.enum(["draft", "published"]).optional(), featured: z.boolean().optional() });
export const PATCH = adminRoute<P>("catalogue.manage", async (req, { id }) => {
  const rows = await (await getDb()).update(products).set({ ...quick.parse(await req.json()), updatedAt: new Date() }).where(eq(products.id, parseId(id))).returning({ id: products.id });
  if (!rows.length) throw new ApiError(404, "This product no longer exists.");
});
export const DELETE = adminRoute<P>("catalogue.manage", async (_req, { id }) => {
  await (await getDb()).delete(products).where(eq(products.id, parseId(id)));
});
