import { getDb } from "@/db";
import { brands } from "@/db/schema";
import { adminRoute } from "@/lib/api";
import { brandsSchema } from "@/lib/brands-input";

export const POST = adminRoute("catalogue.manage", async (req) => {
  const values = brandsSchema.parse(await req.json());
  const [row] = await (await getDb()).insert(brands).values(values).$returningId();
  return { ...values, id: row.id };
});
