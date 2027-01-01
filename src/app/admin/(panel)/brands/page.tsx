import { asc, count, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { EntityManager } from "@/components/admin/entity-manager";
import { PageTitle } from "@/components/admin/shell";
import { getDb } from "@/db";
import { brands, products } from "@/db/schema";
import { requirePage } from "@/lib/auth";

export const metadata: Metadata = { title: "Phone brands" };
export default async function Page() {
  await requirePage("catalogue.manage");
  const rows = await (await getDb()).select({ item: brands, products: count(products.id) }).from(brands).leftJoin(products, eq(products.brandId, brands.id)).groupBy(brands.id).orderBy(asc(brands.sort), asc(brands.name));
  return <><PageTitle title="Phone brands" /><EntityManager items={rows.map((r) => ({ ...r.item, products: r.products }))} endpoint="/api/admin/brands" noun="brand" withLogo /></>;
}
