import { getDb } from "@/db";
import { banners } from "@/db/schema";
import { adminRoute } from "@/lib/api";
import { bannersSchema } from "@/lib/banners-input";

export const POST = adminRoute("banners.manage", async (req) => {
  const [row] = await (await getDb()).insert(banners).values(bannersSchema.parse(await req.json())).returning();
  return row;
});
