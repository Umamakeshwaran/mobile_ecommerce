import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { categoriesSchema } from "@/lib/categories-input";

type P = { id: string };
export const PUT = adminRoute<P>("catalogue.manage", async (req, { id }) => {
  const [row] = await (await getDb()).update(categories).set(categoriesSchema.parse(await req.json())).where(eq(categories.id, parseId(id))).returning();
  if (!row) throw new ApiError(404, "This item no longer exists.");
  return row;
});
export const DELETE = adminRoute<P>("catalogue.manage", async (_req, { id }) => {
  await (await getDb()).delete(categories).where(eq(categories.id, parseId(id)));
});
