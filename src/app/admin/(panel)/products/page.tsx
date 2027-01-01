import { asc } from "drizzle-orm";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ListFilters } from "@/components/admin/list-filters";
import { ProductToggles } from "@/components/admin/product-toggles";
import { PageTitle } from "@/components/admin/shell";
import { Status } from "@/components/admin/status";
import { Pagination } from "@/components/pagination";
import { getDb } from "@/db";
import { brands, categories } from "@/db/schema";
import { ADMIN_PAGE, adminProducts, pageOf, toQuery } from "@/lib/admin-queries";
import { requirePage } from "@/lib/auth";
import { imageFor } from "@/lib/catalogue";
import { money, plural } from "@/lib/format";

export const metadata: Metadata = { title: "Products" };
export default async function Products({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePage("catalogue.manage");
  const q = toQuery(await searchParams);
  const db = await getDb();
  const [{ rows, total }, b, c] = await Promise.all([adminProducts(q), db.select().from(brands).orderBy(asc(brands.name)), db.select().from(categories).orderBy(asc(categories.sort))]);
  const options = (list: { slug: string; name: string }[]) => list.map((x) => ({ value: x.slug, label: x.name }));
  return (
    <>
      <PageTitle title="Products" note={plural(total, "phone")}><Link href="/admin/products/new" className="btn btn-primary"><Plus aria-hidden />Add product</Link></PageTitle>
      <ListFilters action="/admin/products" values={q} placeholder="Name, brand or SKU" exportKind="products" filters={[
        { name: "status", label: "Status", options: [{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }] }, { name: "brand", label: "Brand", options: options(b) }, { name: "category", label: "Category", options: options(c) },
        { name: "stock", label: "Stock", options: [{ value: "in", label: "In stock" }, { value: "out", label: "Sold out" }] },
      ]} />
      <div className="card scroller relative"><table className="table">
        <thead><tr><th>Phone</th><th>Category</th><th>Price from</th><th>Stock</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((p) => {
            const image = imageFor([...p.media].sort((x, y) => x.sort - y.sort), p.variants[0]?.colorName ?? "");
            const stock = p.variants.reduce((n, v) => n + v.stock, 0);
            return (
              <tr key={p.id}>
                <td><Link href={`/admin/products/${p.id}`} className="flex min-w-48 items-center gap-3 font-semibold hover:underline"><span className="relative size-12 shrink-0 rounded-lg bg-panel-2">{image && <Image src={image} alt="" fill sizes="3rem" className="object-contain" />}</span>{p.brand.name} {p.name}</Link></td>
                <td>{p.category?.name ?? "None"}</td><td className="tabular-nums">{p.variants.length ? money(Math.min(...p.variants.map((v) => v.price))) : "None"}</td>
                <td className={`tabular-nums ${stock ? "" : "font-semibold text-bad"}`}>{stock || "Sold out"}</td><td><Status value={p.status} /></td>
                <td><ProductToggles id={p.id} name={`${p.brand.name} ${p.name}`} status={p.status} featured={p.featured} /></td>
              </tr>
            );
          })}
          {!rows.length && <tr><td colSpan={6} className="text-ink-2">No products match.</td></tr>}
        </tbody></table></div>
      <Pagination page={pageOf(q)} pages={Math.ceil(total / ADMIN_PAGE)} params={q} path="/admin/products" />
    </>
  );
}
