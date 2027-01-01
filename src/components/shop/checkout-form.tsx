"use client";
import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, RequestError } from "@/lib/client-api";
import { money, storage } from "@/lib/format";
import { shop } from "@/lib/shop-store";
import { deliveryFeeFor, methodsFor, type Fulfilment, type StoreSettings } from "@/lib/store-settings";
import { FormError, TextArea, TextField } from "../ui";
import { useCart } from "./use-cart";

const choice = "flex cursor-pointer gap-3 rounded-2xl border border-field bg-panel p-4 has-checked:border-ink has-checked:shadow-[inset_0_0_0_1px_var(--ink)]";

export function CheckoutForm({ store, address }: { store: StoreSettings; address: string }) {
  const router = useRouter();
  const cart = useCart();
  const [fulfilment, setFulfilment] = useState<Fulfilment>(store.deliveryEnabled ? "delivery" : "pickup");
  const methods = methodsFor(store, fulfilment);
  const [picked, setPicked] = useState("");
  const method = methods.find((m) => m.id === picked)?.id ?? methods[0]?.id ?? "";
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  // One key per visit to this page: pressing the button twice can't create two orders.
  const key = useRef<string | null>(null);
  useEffect(() => { if (error) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(); }, [error]);

  if (busy && !error && cart.empty) return <p role="status" className="card p-8">Opening your order…</p>;
  if (cart.empty) return <div className="card grid justify-items-start gap-3 p-8"><h2 className="text-2xl">There&rsquo;s nothing to order yet</h2><Link href="/phones" className="btn btn-primary">Browse phones</Link></div>;
  // Once the form is open it stays open: replacing it would lose what the customer typed.
  if (cart.error && !cart.lines.length) return <div role="alert" className="card grid justify-items-start gap-3 p-8"><p>{cart.error}</p><button type="button" className="btn btn-primary" onClick={cart.retry}>Try again</button></div>;
  if (cart.loading) return <p role="status" className="card p-8">Checking prices and stock…</p>;

  const fee = deliveryFeeFor(store, fulfilment, cart.subtotal);
  const total = cart.subtotal + fee;
  const f = error?.fields ?? {};

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    key.current ??= crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
    setBusy(true); setError(null);
    try {
      const order = await api<{ accessToken: string }>("/api/orders", "POST", {
        address: "", city: "", state: "", pincode: "", ...data, fulfilment, paymentMethod: method,
        items: cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })), expectedTotal: total, idempotencyKey: key.current,
      });
      router.push(`/order/${order.accessToken}?new=1`);
      shop.clearCart();
    } catch (err) {
      setError(err as RequestError);
      setBusy(false);
      cart.retry();
    }
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_24rem]">
      <div className="grid content-start gap-5">
        <section aria-labelledby="you" className="card grid gap-4 p-6">
          <h2 id="you" className="text-2xl">Your details</h2>
          <TextField label="Full name" name="name" autoComplete="name" required error={f.name} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Phone number" name="phone" type="tel" autoComplete="tel" required error={f.phone} hint="We call this number to confirm." />
            <TextField label="Email" name="email" type="email" autoComplete="email" optional error={f.email} />
          </div>
        </section>
        <fieldset className="card p-6">
          <legend className="float-left mb-4 w-full text-2xl font-semibold tracking-tight">How would you like to get it?</legend>
          <div className="clear-both grid gap-3 sm:grid-cols-2">
            {store.deliveryEnabled && <label className={choice}><input type="radio" name="fulfilmentChoice" checked={fulfilment === "delivery"} onChange={() => setFulfilment("delivery")} /><span><strong>Delivery</strong><br /><span className="text-sm text-ink-2">{store.deliveryEstimate}</span></span></label>}
            {store.pickupEnabled && <label className={choice}><input type="radio" name="fulfilmentChoice" checked={fulfilment === "pickup"} onChange={() => setFulfilment("pickup")} /><span><strong>Collect in store</strong><br /><span className="text-sm text-ink-2">{address}</span></span></label>}
          </div>
          {fulfilment === "delivery" && (
            <div className="mt-5 grid gap-4">
              <TextField label="Street address" name="address" autoComplete="street-address" required error={f.address} />
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="City" name="city" autoComplete="address-level2" required error={f.city} />
                <TextField label="State" name="state" autoComplete="address-level1" required error={f.state} />
                <TextField label="PIN code" name="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} required error={f.pincode} />
              </div>
            </div>
          )}
        </fieldset>
        <fieldset className="card p-6">
          <legend className="float-left w-full text-2xl font-semibold tracking-tight">How would you like to pay?</legend>
          <p className="clear-both mb-4 text-ink-2">Nothing is charged now. You pay the seller directly.</p>
          <div className="grid gap-3">
            {methods.map((m) => <label key={m.id} className={choice}><input type="radio" name="methodChoice" checked={m.id === method} onChange={() => setPicked(m.id)} /><span><strong>{m.label}</strong><br /><span className="text-sm text-ink-2">{m.description}</span></span></label>)}
          </div>
        </fieldset>
        <section className="card p-6"><TextArea label="Notes for the seller" name="notes" optional maxLength={500} error={f.notes} /></section>
      </div>
      <section aria-labelledby="order" className="card h-fit p-6 lg:sticky lg:top-24">
        <h2 id="order" className="text-2xl">Your order</h2>
        <ul className="mt-4 grid gap-3">
          {cart.lines.map((l) => (
            <li key={l.variantId} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3">
              <span className="relative size-14 rounded-xl bg-panel-2">{l.image && <Image src={l.image} alt="" fill sizes="3.5rem" className="object-contain p-0.5" />}</span>
              <span className="leading-snug"><strong>{l.brand} {l.name}</strong><br /><span className="text-sm text-ink-2">{l.color}, {storage(l.storage)}{l.quantity > 1 && `, ×${l.quantity}`}</span></span>
              <span className="tabular-nums">{money(l.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid gap-2 border-t border-line pt-4">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{money(cart.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>{fulfilment === "pickup" ? "Collection" : "Delivery"}</dt><dd className="tabular-nums">{fee ? money(fee) : "Free"}</dd></div>
          <div className="flex justify-between text-xl font-semibold"><dt>Total</dt><dd className="tabular-nums" data-testid="order-total">{money(total)}</dd></div>
        </dl>
        <div className={clsx(error && "mt-4")}><FormError>{error ? (Object.keys(f).length ? "Check the highlighted fields." : error.message) : null}</FormError></div>
        {cart.problem && <p className="mt-4 font-medium text-bad">Stock has changed. <Link href="/cart" className="underline">Update your cart</Link> first.</p>}
        <button type="submit" disabled={busy || cart.problem} className="btn btn-primary mt-5 min-h-13 w-full text-lg">{busy ? "Placing order…" : "Place order"}</button>
      </section>
    </form>
  );
}
