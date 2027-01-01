import { getDb } from "@/db";
import { banners } from "@/db/schema";
import { adminRoute } from "@/lib/api";
import { bannersSchema } from "@/lib/banners-input";

export const POST = adminRoute("banners.manage", async (req) => {
  const values = bannersSchema.parse(await req.json());
  const [row] = await (await getDb()).insert(banners).values(values).$returningId();
  return { ...values, id: row.id };
});
