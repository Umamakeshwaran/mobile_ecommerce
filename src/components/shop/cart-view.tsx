"use client";
import { Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { MAX_QTY } from "@/lib/constants";
import { money, storage } from "@/lib/format";
import { shop } from "@/lib/shop-store";
import { deliveryFeeFor, type StoreSettings } from "@/lib/store-settings";
import { Stepper } from "./product-view";
import { useCart } from "./use-cart";

export function CartView({ store }: { store: Pick<StoreSettings, "deliveryFee" | "freeDeliveryAbove" | "deliveryEnabled"> }) {
  const cart = useCart();
  if (cart.empty) {
    return <div className="card grid justify-items-start gap-3 p-8"><h2 className="text-2xl">Your cart is empty</h2><p className="text-ink-2">Phones you add will wait here.</p><Link href="/phones" className="btn btn-primary">Browse phones</Link></div>;
  }
  if (cart.error) return <div role="alert" className="card grid justify-items-start gap-3 p-8"><p>{cart.error}</p><button type="button" className="btn btn-primary" onClick={cart.retry}>Try again</button></div>;
  if (cart.loading) return <p role="status" className="card p-8">Checking prices and stock…</p>;
  const fee = store.deliveryEnabled ? deliveryFeeFor(store, "delivery", cart.subtotal) : 0;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="grid content-start gap-3">
        {cart.gone.length > 0 && (
          <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 border border-bad p-4">
            <p>{cart.gone.length === 1 ? "A phone in your cart is" : "Some phones in your cart are"} no longer sold.</p>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => cart.gone.forEach(shop.remove)}>Remove</button>
          </div>
        )}
        <ul className="grid gap-3">
          {cart.lines.map((l) => (
            <li key={l.variantId} className="card grid grid-cols-[5.5rem_1fr] gap-4 p-3 sm:grid-cols-[8rem_1fr] sm:p-4">
              <div className="stage stage-sm aspect-square rounded-2xl" style={{ "--tone": l.colorHex } as React.CSSProperties}>{l.image && <Image src={l.image} alt="" fill sizes="8rem" className="object-contain p-1.5" />}</div>
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="text-lg sm:text-xl"><Link href={`/phones/${l.slug}?option=${l.variantId}`} className="hover:underline">{l.brand} {l.name}</Link></h2>
                <p className="text-sm text-ink-2">{l.color}, {l.ram} GB + {storage(l.storage)}</p>
                {l.quantity > l.stock && <p role="alert" className="text-sm font-semibold text-bad">{l.stock ? `Only ${l.stock} left. Lower the quantity to continue.` : "Sold out. Remove it to continue."}</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="flex items-center gap-1">
                    <Stepper value={l.quantity} max={Math.min(l.stock, MAX_QTY)} onChange={(n) => shop.setQuantity(l.variantId, n)} label={`Quantity of ${l.brand} ${l.name}`} />
                    <button type="button" className="icon-btn" aria-label={`Remove ${l.brand} ${l.name}`} onClick={() => shop.remove(l.variantId)}><Trash2 /></button>
                  </div>
                  <p className="text-lg font-semibold tabular-nums">{money(l.price * l.quantity)}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <section aria-labelledby="summary" className="card h-fit p-6 lg:sticky lg:top-24">
        <h2 id="summary" className="text-2xl">Summary</h2>
        <dl className="mt-4 grid gap-2">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{money(cart.subtotal)}</dd></div>
          {store.deliveryEnabled && <div className="flex justify-between"><dt>Delivery</dt><dd className="tabular-nums">{fee ? money(fee) : "Free"}</dd></div>}
          <div className="flex justify-between border-t border-line pt-3 text-xl font-semibold"><dt>Total</dt><dd className="tabular-nums" data-testid="cart-total">{money(cart.subtotal + fee)}</dd></div>
        </dl>
        {cart.saving > 0 && <p className="mt-2 font-medium text-good">You save {money(cart.saving)}</p>}
        {cart.problem ? <button type="button" disabled className="btn btn-primary mt-5 w-full">Fix your cart to continue</button> : <Link href="/checkout" className="btn btn-primary mt-5 w-full">Continue to order</Link>}
        <p className="mt-3 text-sm text-ink-2">You don&rsquo;t pay online. We call to confirm first.</p>
      </section>
    </div>
  );
}
