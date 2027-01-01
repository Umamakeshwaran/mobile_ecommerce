import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { adminRoute } from "@/lib/api";
import { categoriesSchema } from "@/lib/categories-input";

export const POST = adminRoute("catalogue.manage", async (req) => {
  const values = categoriesSchema.parse(await req.json());
  const [row] = await (await getDb()).insert(categories).values(values).$returningId();
  return { ...values, id: row.id };
});
