import type { Metadata } from "next";
import Link from "next/link";
import { ListFilters } from "@/components/admin/list-filters";
import { PageTitle } from "@/components/admin/shell";
import { Status } from "@/components/admin/status";
import { Pagination } from "@/components/pagination";
import { ADMIN_PAGE, adminOrders, pageOf, toQuery } from "@/lib/admin-queries";
import { requirePage } from "@/lib/auth";
import { ORDER_STATUSES, titleCase } from "@/lib/constants";
import { money, plural, when } from "@/lib/format";

export const metadata: Metadata = { title: "Orders" };
export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePage("orders.manage");
  const q = toQuery(await searchParams);
  const { rows, total } = await adminOrders(q);
  return (
    <>
      <PageTitle title="Orders" note={plural(total, "order")} />
      <ListFilters action="/admin/orders" values={q} placeholder="Order number, name, phone or city" exportKind="orders" filters={[
        { name: "status", label: "Status", options: ORDER_STATUSES.map((s) => ({ value: s, label: titleCase(s) })) },
        { name: "fulfilment", label: "Method", options: [{ value: "delivery", label: "Delivery" }, { value: "pickup", label: "Collection" }] }, { name: "from", label: "From" }, { name: "to", label: "To" },
      ]} />
      <div className="card scroller relative">
        <table className="table">
          <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Status</th><th>Payment</th><th className="!text-right">Total</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td className="whitespace-nowrap"><Link href={`/admin/orders/${o.id}`} className="font-semibold hover:underline">{o.reference}</Link><br /><span className="text-sm text-ink-2">{when(o.createdAt)}</span></td>
                <td className="whitespace-nowrap">{o.customerName}<br /><span className="text-sm text-ink-2">{o.phone}</span></td>
                <td className="min-w-44 text-sm">{o.items.map((i) => `${i.quantity} × ${i.brandName} ${i.productName}`).join(", ")}</td>
                <td><Status value={o.status} /></td><td><Status value={o.paymentStatus} /></td><td className="text-right font-semibold tabular-nums">{money(o.total)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="text-ink-2">No orders match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={pageOf(q)} pages={Math.ceil(total / ADMIN_PAGE)} params={q} path="/admin/orders" />
    </>
  );
}
