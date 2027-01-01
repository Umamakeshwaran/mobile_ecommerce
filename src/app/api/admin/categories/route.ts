import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { adminRoute } from "@/lib/api";
import { categoriesSchema } from "@/lib/categories-input";

export const POST = adminRoute("catalogue.manage", async (req) => {
  const [row] = await (await getDb()).insert(categories).values(categoriesSchema.parse(await req.json())).returning();
  return row;
});
