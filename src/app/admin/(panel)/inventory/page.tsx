import type { Metadata } from "next";
import { InventoryTable } from "@/components/admin/inventory-table";
import { ListFilters } from "@/components/admin/list-filters";
import { PageTitle } from "@/components/admin/shell";
import { Pagination } from "@/components/pagination";
import { ADMIN_PAGE, adminProducts, pageOf, toQuery } from "@/lib/admin-queries";
import { requirePage } from "@/lib/auth";
import { getStore } from "@/lib/settings";

export const metadata: Metadata = { title: "Prices and stock" };
export default async function Inventory({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePage("catalogue.manage");
  const q = toQuery(await searchParams);
  const [{ rows, total }, store] = await Promise.all([adminProducts(q), getStore()]);
  const list = rows.flatMap((p) => p.variants.map((v) => ({ id: v.id, productId: p.id, name: `${p.brand.name} ${p.name}`, option: `${v.colorName}, ${v.ramGb} GB`, storage: v.storageGb, sku: v.sku, price: v.price, mrp: v.mrp, stock: v.stock })));
  return (
    <>
      <PageTitle title="Prices and stock" note="Change several options at once, then save." />
      <ListFilters action="/admin/inventory" values={q} placeholder="Name, brand or SKU" exportKind="products" filters={[{ name: "stock", label: "Stock", options: [{ value: "in", label: "In stock" }, { value: "out", label: "Sold out" }] }]} />
      <InventoryTable key={`${q.q}-${q.stock}-${q.page}`} rows={list} lowStock={store.lowStockThreshold} />
      <Pagination page={pageOf(q)} pages={Math.ceil(total / ADMIN_PAGE)} params={q} path="/admin/inventory" />
    </>
  );
}
