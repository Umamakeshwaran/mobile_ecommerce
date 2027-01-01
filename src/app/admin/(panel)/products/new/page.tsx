import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { emptyProduct, ProductEditor } from "@/components/admin/product-editor";
import { PageTitle } from "@/components/admin/shell";
import { getDb } from "@/db";
import { brands, categories } from "@/db/schema";
import { requirePage } from "@/lib/auth";

export const metadata: Metadata = { title: "Add product" };
export default async function NewProduct() {
  await requirePage("catalogue.manage");
  const db = await getDb();
  const [b, c] = await Promise.all([db.select().from(brands).orderBy(asc(brands.name)), db.select().from(categories).orderBy(asc(categories.sort))]);
  return <><PageTitle title="Add product"><Link href="/admin/products" className="btn btn-quiet">All products</Link></PageTitle>{b.length ? <ProductEditor id={null} initial={emptyProduct} brands={b} categories={c} /> : <p className="card p-6">Add a <Link href="/admin/brands" className="link">phone brand</Link> first.</p>}</>;
}
