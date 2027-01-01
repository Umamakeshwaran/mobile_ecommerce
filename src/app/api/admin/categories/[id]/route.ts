import { eq } from "drizzle-orm";
import { getDb, matched } from "@/db";
import { categories } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { categoriesSchema } from "@/lib/categories-input";

type P = { id: string };
export const PUT = adminRoute<P>("catalogue.manage", async (req, { id: raw }) => {
  const id = parseId(raw);
  const values = categoriesSchema.parse(await req.json());
  if (!matched(await (await getDb()).update(categories).set(values).where(eq(categories.id, id)))) throw new ApiError(404, "This item no longer exists.");
  return { ...values, id };
});
export const DELETE = adminRoute<P>("catalogue.manage", async (_req, { id }) => {
  await (await getDb()).delete(categories).where(eq(categories.id, parseId(id)));
});
