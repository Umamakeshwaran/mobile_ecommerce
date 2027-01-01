import { asc, count, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { EntityManager } from "@/components/admin/entity-manager";
import { PageTitle } from "@/components/admin/shell";
import { getDb } from "@/db";
import { categories, products } from "@/db/schema";
import { requirePage } from "@/lib/auth";

export const metadata: Metadata = { title: "Categories" };
export default async function Page() {
  await requirePage("catalogue.manage");
  const rows = await (await getDb()).select({ item: categories, products: count(products.id) }).from(categories).leftJoin(products, eq(products.categoryId, categories.id)).groupBy(categories.id).orderBy(asc(categories.sort), asc(categories.name));
  return <><PageTitle title="Categories" /><EntityManager items={rows.map((r) => ({ ...r.item, products: r.products }))} endpoint="/api/admin/categories" noun="category" /></>;
}
