import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { banners } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { bannersSchema } from "@/lib/banners-input";

type P = { id: string };
export const PUT = adminRoute<P>("banners.manage", async (req, { id }) => {
  const [row] = await (await getDb()).update(banners).set(bannersSchema.parse(await req.json())).where(eq(banners.id, parseId(id))).returning();
  if (!row) throw new ApiError(404, "This item no longer exists.");
  return row;
});
export const DELETE = adminRoute<P>("banners.manage", async (_req, { id }) => {
  await (await getDb()).delete(banners).where(eq(banners.id, parseId(id)));
});
