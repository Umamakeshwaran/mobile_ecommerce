import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderActions } from "@/components/admin/order-actions";
import { PageTitle } from "@/components/admin/shell";
import { Status } from "@/components/admin/status";
import { WhatsAppIcon } from "@/components/icons";
import { PrintButton } from "@/components/print-button";
import { getDb } from "@/db";
import { orderEvents, orders } from "@/db/schema";
import { requirePage } from "@/lib/auth";
import { telHref, whatsappHref } from "@/lib/brand";
import { money, when } from "@/lib/format";
import { getBrand, siteUrl } from "@/lib/settings";

export const metadata: Metadata = { title: "Order" };
export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("orders.manage");
  const id = Number((await params).id);
  const o = Number.isInteger(id) && id > 0 && id < 2147483647 ? await (await getDb()).query.orders.findFirst({ where: eq(orders.id, id), with: { items: true, events: { orderBy: asc(orderEvents.id) } } }) : null;
  if (!o) notFound();
  const brand = await getBrand();
  const digits = o.phone.replace(/\D/g, "");
  return (
    <>
      <PageTitle title={o.reference} note={`Placed ${when(o.createdAt)}`}><PrintButton /><Link href="/admin/orders" className="btn btn-quiet no-print">All orders</Link></PageTitle>
      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid gap-4">
          <section className="card p-5" aria-labelledby="items"><h2 id="items" className="mb-3 text-xl">Items</h2>
            <ul>{o.items.map((i) => <li key={i.id} className="flex justify-between gap-4 border-t border-line py-3"><div><strong>{i.brandName} {i.productName}</strong><p className="text-sm text-ink-2">{i.variantLabel}</p><p className="text-sm text-ink-2">{i.sku}</p></div><p className="text-right whitespace-nowrap tabular-nums">{money(i.unitPrice * i.quantity)}<br /><span className="text-sm text-ink-2">{i.quantity} × {money(i.unitPrice)}</span></p></li>)}</ul>
            <dl className="grid gap-1.5 border-t border-line pt-3"><div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{money(o.subtotal)}</dd></div><div className="flex justify-between"><dt>Delivery</dt><dd className="tabular-nums">{money(o.deliveryFee)}</dd></div><div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(o.total)}</dd></div></dl>
          </section>
          <section className="card p-5" aria-labelledby="history"><h2 id="history" className="mb-3 text-xl">History</h2><ol>{o.events.map((e) => <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line py-3"><div><Status value={e.status} />{e.note && <p>{e.note}</p>}</div><p className="text-sm text-ink-2">{e.actor}, {when(e.createdAt)}</p></li>)}</ol></section>
        </div>
        <div className="grid gap-4">
          <section className="card no-print p-5" aria-labelledby="progress"><div className="mb-4 flex items-center justify-between"><h2 id="progress" className="text-xl">Progress</h2><Status value={o.status} /></div><OrderActions id={o.id} status={o.status} paymentStatus={o.paymentStatus} /></section>
          <section className="card grid gap-3 p-5" aria-labelledby="customer">
            <h2 id="customer" className="text-xl">Customer</h2><div><p className="font-semibold">{o.customerName}</p><p>{o.phone}</p>{o.email && <p className="break-all">{o.email}</p>}</div>
            <div><p className="text-sm text-ink-2">{o.fulfilment === "pickup" ? "Collecting in store" : "Deliver to"}</p>{o.fulfilment === "delivery" && <p>{o.address}, {o.city}, {o.state} {o.pincode}</p>}</div>
            <div><p className="text-sm text-ink-2">Will pay by</p><p>{o.paymentMethod}</p></div>{o.notes && <div><p className="text-sm text-ink-2">Customer notes</p><p className="break-words whitespace-pre-line">{o.notes}</p></div>}
            <div className="no-print flex flex-wrap gap-2"><a className="btn btn-quiet" href={telHref(o.phone)}>Call</a><a className="btn btn-quiet" target="_blank" rel="noreferrer" href={whatsappHref(digits.length === 10 ? `91${digits}` : digits, `Hi ${o.customerName}, this is ${brand.companyName} about order ${o.reference}. Follow it here: ${siteUrl()}/order/${o.accessToken}`)}><WhatsAppIcon />WhatsApp</a></div>
          </section>
        </div>
      </div>
    </>
  );
}
