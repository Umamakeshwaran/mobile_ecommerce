import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { brands } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { brandsSchema } from "@/lib/brands-input";

type P = { id: string };
export const PUT = adminRoute<P>("catalogue.manage", async (req, { id }) => {
  const [row] = await (await getDb()).update(brands).set(brandsSchema.parse(await req.json())).where(eq(brands.id, parseId(id))).returning();
  if (!row) throw new ApiError(404, "This item no longer exists.");
  return row;
});
export const DELETE = adminRoute<P>("catalogue.manage", async (_req, { id }) => {
  await (await getDb()).delete(brands).where(eq(brands.id, parseId(id)));
});
