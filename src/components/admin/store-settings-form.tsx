"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { slugify } from "@/lib/format";
import type { StoreSettings } from "@/lib/store-settings";
import { FormError, Select, TextField } from "../ui";
import { useAction } from "./actions";

export function StoreSettingsForm({ saved }: { saved: StoreSettings }) {
  const [s, setS] = useState(saved);
  const { run, busy, error, fields } = useAction();
  const set = (change: Partial<StoreSettings>) => setS((d) => ({ ...d, ...change }));
  const setMethod = (i: number, change: Partial<StoreSettings["paymentMethods"][number]>) => set({ paymentMethods: s.paymentMethods.map((m, n) => (n === i ? { ...m, ...change } : m)) });
  const number = (key: "deliveryFee" | "freeDeliveryAbove" | "lowStockThreshold") => ({ type: "number", min: 0, value: s[key], error: fields[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: Number(e.target.value) }) });
  return (
    <form noValidate className="grid max-w-3xl gap-5" onSubmit={(e) => { e.preventDefault(); run(() => api("/api/admin/store", "PUT", s), "Store settings saved"); }}>
      <section className="card grid gap-4 p-5 sm:p-7" aria-labelledby="pay">
        <div><h2 id="pay" className="text-2xl">Payment methods</h2><p className="mt-1 text-ink-2">Customers pick one when they order, then pay you directly. Nothing is charged online.</p></div>
        {s.paymentMethods.map((m, i) => (
          <fieldset key={i} className="grid gap-3 rounded-2xl border border-line p-4">
            <legend className="sr-only">{m.label || "New method"}</legend>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
              <TextField label="Name" value={m.label} error={fields[`paymentMethods.${i}.label`]} onChange={(e) => setMethod(i, { label: e.target.value, ...(saved.paymentMethods.some((x) => x.id === m.id) ? {} : { id: slugify(e.target.value).slice(0, 40) || `method-${i + 1}` }) })} />
              <Select label="Available for" value={m.appliesTo} onChange={(e) => setMethod(i, { appliesTo: e.target.value as typeof m.appliesTo })}><option value="both">Delivery and collection</option><option value="delivery">Delivery only</option><option value="pickup">Collection only</option></Select>
            </div>
            <TextField label="Explanation" optional value={m.description} error={fields[`paymentMethods.${i}.description`]} onChange={(e) => setMethod(i, { description: e.target.value })} />
            <div className="flex items-center justify-between">
              <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={m.enabled} onChange={(e) => setMethod(i, { enabled: e.target.checked })} />Offer this method</label>
              <button type="button" className="icon-btn" aria-label={`Remove ${m.label || "method"}`} disabled={s.paymentMethods.length === 1} onClick={() => set({ paymentMethods: s.paymentMethods.filter((_, n) => n !== i) })}><Trash2 /></button>
            </div>
          </fieldset>
        ))}
        {fields.paymentMethods && <p className="font-medium text-bad">{fields.paymentMethods}</p>}
        <button type="button" className="btn btn-quiet w-fit" onClick={() => set({ paymentMethods: [...s.paymentMethods, { id: `method-${Date.now().toString(36)}`, label: "", description: "", appliesTo: "both", enabled: true }] })}><Plus aria-hidden />Add payment method</button>
      </section>
      <section className="card grid gap-4 p-5 sm:p-7" aria-labelledby="ship">
        <h2 id="ship" className="text-2xl">Delivery and collection</h2>
        <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={s.deliveryEnabled} onChange={(e) => set({ deliveryEnabled: e.target.checked })} />Offer home delivery</label>
        <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={s.pickupEnabled} onChange={(e) => set({ pickupEnabled: e.target.checked })} />Offer collection in store</label>
        {fields.deliveryEnabled && <p className="font-medium text-bad">{fields.deliveryEnabled}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Delivery fee (₹)" {...number("deliveryFee")} /><TextField label="Free delivery from (₹)" hint="Use 0 to always charge the fee." {...number("freeDeliveryAbove")} />
        </div>
        <TextField label="Delivery time" value={s.deliveryEstimate} error={fields.deliveryEstimate} onChange={(e) => set({ deliveryEstimate: e.target.value })} />
      </section>
      <section className="card grid gap-4 p-5 sm:p-7" aria-labelledby="shop">
        <h2 id="shop" className="text-2xl">Shop</h2>
        <TextField label="Announcement" optional value={s.announcement} maxLength={140} error={fields.announcement} hint="One line above the menu. Leave empty to hide it." onChange={(e) => set({ announcement: e.target.value })} />
        <TextField label="Low stock warning at" hint="Customers see “Only 3 left” at or below this number." {...number("lowStockThreshold")} />
      </section>
      <FormError>{error?.message}</FormError>
      <button type="submit" className="btn btn-primary w-fit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
    </form>
  );
}
