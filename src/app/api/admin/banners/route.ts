import { getDb } from "@/db";
import { banners } from "@/db/schema";
import { adminRoute } from "@/lib/api";
import { bannersSchema } from "@/lib/banners-input";

export const POST = adminRoute("banners.manage", async (req) => {
  const values = bannersSchema.parse(await req.json());
  const [row] = await (await getDb()).insert(banners).output({ id: banners.id }).values(values);
  return { ...values, id: row.id };
});
