import { eq } from "drizzle-orm";
import { getDb, matched } from "@/db";
import { brands } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { brandsSchema } from "@/lib/brands-input";

type P = { id: string };
export const PUT = adminRoute<P>("catalogue.manage", async (req, { id: raw }) => {
  const id = parseId(raw);
  const values = brandsSchema.parse(await req.json());
  if (!matched(await (await getDb()).update(brands).set(values).where(eq(brands.id, id)))) throw new ApiError(404, "This item no longer exists.");
  return { ...values, id };
});
export const DELETE = adminRoute<P>("catalogue.manage", async (_req, { id }) => {
  await (await getDb()).delete(brands).where(eq(brands.id, parseId(id)));
});
