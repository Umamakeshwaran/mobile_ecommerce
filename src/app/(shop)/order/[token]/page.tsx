import clsx from "clsx";
import { Check, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WhatsAppIcon } from "@/components/icons";
import { PrintButton } from "@/components/print-button";
import { whatsappHref } from "@/lib/brand";
import { titleCase } from "@/lib/constants";
import { money, when } from "@/lib/format";
import { getOrderByToken } from "@/lib/orders";
import { getBrand } from "@/lib/settings";

// The address is the customer's key to this page, so it must not leak to other sites or search engines.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };
type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ new?: string }> };

const HEADLINE = { pending: "We have your order", confirmed: "Your order is confirmed", packed: "Your order is packed", shipped: "Your order is on its way", delivered: "Your order is complete", cancelled: "This order was cancelled" };

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const [order, brand] = await Promise.all([getOrderByToken(token), getBrand()]);
  if (!order) notFound();
  const pickup = order.fulfilment === "pickup";
  const steps = (["pending", "confirmed", "packed", ...(pickup ? [] : ["shipped" as const]), "delivered"] as const).map((s) => ({ key: s, label: { pending: "Placed", confirmed: "Confirmed", packed: pickup ? "Ready to collect" : "Packed", shipped: "Shipped", delivered: pickup ? "Collected" : "Delivered" }[s] }));
  const reached = new Set(order.events.map((e) => e.status));
  return (
    <div className="wrap max-w-4xl">
      {query.new && <CircleCheck className="fade-up mb-4 size-14 text-good" aria-hidden />}
      <h1 className="text-5xl sm:text-6xl">{HEADLINE[order.status]}</h1>
      <p className="mt-4 text-lg">Order number <strong className="text-2xl tracking-wide" data-testid="order-reference">{order.reference}</strong></p>
      {order.status === "pending" && <p className="mt-2 max-w-xl text-lg text-ink-2">We&rsquo;ll call {order.phone} to confirm stock and agree payment. Keep the order number to track it.</p>}
      <div className="no-print mt-6 flex flex-wrap gap-2">
        <a href={whatsappHref(brand.whatsapp, `Hi ${brand.companyName}, I'm writing about order ${order.reference}.`)} target="_blank" rel="noreferrer" className="btn btn-primary"><WhatsAppIcon />Message us about it</a>
        <PrintButton />
        <Link href="/phones" className="btn btn-quiet">Keep browsing</Link>
      </div>

      {order.status !== "cancelled" && (
        <ol aria-label="Order progress" className="card mt-8 grid gap-4 p-6 sm:grid-flow-col sm:auto-cols-fr">
          {steps.map((s) => {
            const done = reached.has(s.key);
            const at = order.events.findLast((e) => e.status === s.key)?.createdAt;
            return (
              <li key={s.key} aria-current={order.status === s.key ? "step" : undefined} className="flex gap-3 sm:block">
                <span className={clsx("grid size-8 shrink-0 place-items-center rounded-full border", done ? "border-brand bg-brand text-on-brand" : "border-field")}>{done && <Check className="size-4" aria-hidden />}</span>
                <p className={clsx("sm:mt-2", done ? "font-semibold" : "text-ink-2")}>{s.label}<span className="sr-only">{done ? ", done" : ", not yet"}</span>{at && <span className="block text-sm font-normal text-ink-2">{when(at)}</span>}</p>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="items" className="card p-6">
          <h2 id="items" className="text-2xl">Items</h2>
          <ul className="mt-4 grid gap-4">
            {order.items.map((i) => (
              <li key={i.id} className="grid grid-cols-[4rem_1fr_auto] items-center gap-3">
                <span className="relative size-16 rounded-xl bg-panel-2">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="4rem" className="object-contain p-0.5" />}</span>
                <span><strong>{i.brandName} {i.productName}</strong><br /><span className="text-sm text-ink-2">{i.variantLabel}, quantity {i.quantity}</span></span>
                <span className="tabular-nums">{money(i.unitPrice * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 grid gap-2 border-t border-line pt-4">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{money(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>{pickup ? "Collection" : "Delivery"}</dt><dd className="tabular-nums">{order.deliveryFee ? money(order.deliveryFee) : "Free"}</dd></div>
            <div className="flex justify-between text-xl font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(order.total)}</dd></div>
          </dl>
        </section>
        <section aria-label="Order details" className="card grid content-start gap-5 p-6">
          <div><h2 className="text-lg">Payment</h2><p>{order.paymentMethod}</p><p className="text-ink-2">{titleCase(order.paymentStatus)}</p></div>
          <div><h2 className="text-lg">{pickup ? "Collect from" : "Deliver to"}</h2><p>{order.customerName}</p><p className="text-ink-2">{pickup ? `${brand.address}. ${brand.hours}` : `${order.address}, ${order.city}, ${order.state} ${order.pincode}`}</p></div>
          {order.notes && <div><h2 className="text-lg">Your notes</h2><p className="whitespace-pre-line text-ink-2">{order.notes}</p></div>}
        </section>
      </div>
    </div>
  );
}
