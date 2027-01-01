"use client";
import clsx from "clsx";
import { GitCompareArrows, Heart, MapPin, Minus, Phone, Plus, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { telHref, whatsappHref, type Brand } from "@/lib/brand";
import { MAX_QTY } from "@/lib/constants";
import { money, storage } from "@/lib/format";
import { shop, useShop } from "@/lib/shop-store";
import { WhatsAppIcon } from "../icons";
import { toast } from "../toast";
import { InquiryButton } from "./inquiry-form";
import { Price } from "./price";
import { toggleCompare, toggleWish } from "./product-card";
import { ProductViewer, type Media } from "./product-viewer";
import { Swatches } from "./swatches";

type Variant = { id: number; sku: string; colorName: string; colorHex: string; ramGb: number; storageGb: number; price: number; mrp: number; stock: number };
type Props = {
  product: { id: number; name: string; brand: string; tagline: string; warranty: string; deliveryInfo: string };
  variants: Variant[]; media: Media[]; initialId: number; lowStock: number; url: string;
  brand: Pick<Brand, "companyName" | "phone" | "whatsapp" | "address">; pickup: boolean; deliveryNote: string;
};

export function Stepper({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-full border border-field">
      <button type="button" className="icon-btn disabled:opacity-40" aria-label="Decrease quantity" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus /></button>
      <output className="min-w-6 text-center font-semibold tabular-nums">{value}</output>
      <button type="button" className="icon-btn disabled:opacity-40" aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus /></button>
    </div>
  );
}

export function ProductView({ product, variants, media, initialId, lowStock, url, brand, pickup, deliveryNote }: Props) {
  const router = useRouter();
  const { wishlist, compare } = useShop();
  const [id, setId] = useState(initialId);
  const [quantity, setQuantity] = useState(1);
  const [stuck, setStuck] = useState(false);
  const actions = useRef<HTMLDivElement>(null);
  const v = variants.find((x) => x.id === id) ?? variants[0];
  const colors = [...new Map(variants.map((x) => [x.colorName, { name: x.colorName, hex: x.colorHex }])).values()];
  const configs = [...new Map(variants.map((x) => [`${x.ramGb}-${x.storageGb}`, { ram: x.ramGb, storage: x.storageGb }])).values()].sort((a, b) => a.ram - b.ram || a.storage - b.storage);
  const find = (color: string, ram: number, gb: number) => variants.find((x) => x.colorName === color && x.ramGb === ram && x.storageGb === gb);
  const full = `${product.brand} ${product.name}`;
  const label = `${v.colorName}, ${v.ramGb} GB + ${storage(v.storageGb)}`;
  const max = Math.min(v.stock, MAX_QTY);

  // The address bar always names the shown option, so it can be shared. No navigation happens.
  const choose = (next: Variant) => { setId(next.id); setQuantity(1); history.replaceState(null, "", `?option=${next.id}`); };
  const pickColor = (name: string) => choose(find(name, v.ramGb, v.storageGb) ?? variants.find((x) => x.colorName === name)!);

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0));
    seen.observe(actions.current!);
    return () => seen.disconnect();
  }, []);

  const add = () => {
    const { added } = shop.add(v.id, quantity, v.stock);
    if (added > 0) toast(`${full} added to your cart`, { action: { label: "View cart", href: "/cart" } });
    else toast(`Your cart already has the most we can sell you at once (${max}).`, { tone: "bad", action: { label: "View cart", href: "/cart" } });
  };
  const buy = () => { shop.add(v.id, quantity, v.stock); router.push("/checkout"); };
  const message = `Hi ${brand.companyName}, I'm interested in the ${full} (${label}) at ${money(v.price)}. ${url}?option=${v.id}`;
  const [wished, compared] = [wishlist.includes(product.id), compare.includes(product.id)];

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
      <div className="min-w-0 lg:sticky lg:top-24 lg:h-fit"><ProductViewer media={media} color={{ name: v.colorName, hex: v.colorHex }} name={full} /></div>

      <div className="grid content-start gap-7">
        <div>
          <p className="text-lg font-semibold text-ink-2">{product.brand}</p>
          <h1 className="text-5xl sm:text-6xl">{product.name}</h1>
          <p className="mt-3 text-xl text-ink-2">{product.tagline}</p>
        </div>
        <div className="grid gap-2" aria-live="polite">
          <Price price={v.price} mrp={v.mrp} large />
          <p data-testid="stock" className={clsx("font-semibold", v.stock === 0 ? "text-bad" : v.stock <= lowStock ? "text-warn" : "text-good")}>
            {v.stock === 0 ? "Sold out in this option" : v.stock <= lowStock ? `Only ${v.stock} left` : "In stock"}
          </p>
        </div>

        <div>
          <p className="font-semibold">Colour: <span className="font-normal">{v.colorName}</span></p>
          <Swatches colors={colors} value={v.colorName} onChange={pickColor} label="Colour" className="mt-1 -ml-1.5" />
        </div>

        <fieldset>
          <legend className="mb-2 font-semibold">Memory and storage</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {configs.map((c) => {
              const match = find(v.colorName, c.ram, c.storage);
              return (
                <label key={`${c.ram}-${c.storage}`} className={clsx("relative flex items-center justify-between gap-3 rounded-2xl border bg-panel px-4 py-3 has-checked:border-ink has-checked:shadow-[inset_0_0_0_1px_var(--ink)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-text", match ? "border-field" : "border-line opacity-60")}>
                  <input type="radio" name="config" className="sr-only" disabled={!match} checked={v.ramGb === c.ram && v.storageGb === c.storage} onChange={() => match && choose(match)} />
                  <span><strong>{storage(c.storage)}</strong><br /><span className="text-sm text-ink-2">{c.ram} GB RAM</span></span>
                  <span className="text-right text-sm">{match ? <>{money(match.price)}{match.stock === 0 && <><br /><span className="text-bad">Sold out</span></>}</> : "Not in this colour"}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div ref={actions} className="grid gap-3">
          {v.stock > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Stepper value={quantity} max={max} onChange={setQuantity} label="Quantity" />
              <button type="button" className="btn btn-quiet min-h-13 flex-1" onClick={add}><ShoppingBag aria-hidden />Add to cart</button>
              <button type="button" className="btn btn-primary min-h-13 flex-1" onClick={buy}>Order now</button>
            </div>
          ) : <p className="rounded-2xl bg-panel p-4">This option is sold out. Choose another, or ask us when it will be back.</p>}
          <div className="flex flex-wrap gap-2">
            <a href={whatsappHref(brand.whatsapp, message)} target="_blank" rel="noreferrer" className="btn btn-quiet"><WhatsAppIcon />WhatsApp</a>
            <a href={telHref(brand.phone)} className="btn btn-quiet"><Phone aria-hidden />Call</a>
            <InquiryButton productId={product.id} productName={full} />
          </div>
          <div className="flex flex-wrap gap-x-5">
            <button type="button" aria-pressed={wished} onClick={() => toggleWish(product.id, full)} className="flex min-h-11 items-center gap-2 font-semibold hover:underline"><Heart className={clsx("size-5", wished && "text-accent-text")} fill={wished ? "currentColor" : "none"} aria-hidden />{wished ? "Saved" : "Save to wishlist"}</button>
            <button type="button" aria-pressed={compared} onClick={() => toggleCompare(product.id, full)} className="flex min-h-11 items-center gap-2 font-semibold hover:underline"><GitCompareArrows className="size-5" aria-hidden />{compared ? "In comparison" : "Add to comparison"}</button>
          </div>
        </div>

        <ul className="card grid gap-4 p-5">
          {[[Truck, "Delivery", `${product.deliveryInfo} ${deliveryNote}`], [ShieldCheck, "Warranty", product.warranty], ...(pickup ? [[MapPin, "Collect in store", brand.address] as const] : [])]
            .filter(([, , text]) => String(text).trim())
            .map(([Icon, title, text]) => {
              const I = Icon as typeof Truck;
              return <li key={String(title)} className="flex gap-3"><I className="mt-0.5 size-5 shrink-0" aria-hidden /><div><p className="font-semibold">{String(title)}</p><p className="text-ink-2">{String(text)}</p></div></li>;
            })}
        </ul>
      </div>

      {/* Keeps the price and order button in reach on phones after the main buttons scroll away. */}
      {stuck && v.stock > 0 && (
        <div className="glass fade-up fixed inset-x-2 bottom-2 z-40 flex items-center justify-between gap-3 rounded-full py-2 pr-2 pl-5 shadow-card lg:hidden">
          <p className="min-w-0 leading-tight"><strong className="tabular-nums">{money(v.price)}</strong><br /><span className="block truncate text-sm">{label}</span></p>
          <button type="button" className="btn btn-primary" onClick={buy}>Order now</button>
        </div>
      )}
    </div>
  );
}
