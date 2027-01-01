import { eq } from "drizzle-orm";
import { getDb, matched } from "@/db";
import { banners } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { bannersSchema } from "@/lib/banners-input";

type P = { id: string };
export const PUT = adminRoute<P>("banners.manage", async (req, { id: raw }) => {
  const id = parseId(raw);
  const values = bannersSchema.parse(await req.json());
  if (!matched(await (await getDb()).update(banners).set(values).where(eq(banners.id, id)))) throw new ApiError(404, "This item no longer exists.");
  return { ...values, id };
});
export const DELETE = adminRoute<P>("banners.manage", async (_req, { id }) => {
  await (await getDb()).delete(banners).where(eq(banners.id, parseId(id)));
});
