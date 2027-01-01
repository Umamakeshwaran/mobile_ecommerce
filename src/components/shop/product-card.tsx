"use client";
import clsx from "clsx";
import { GitCompareArrows, Heart, Rotate3d } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Card } from "@/lib/catalogue";
import { MAX_COMPARE } from "@/lib/constants";
import { storage } from "@/lib/format";
import { shop, useShop } from "@/lib/shop-store";
import { toast } from "../toast";
import { Price } from "./price";

export function toggleWish(id: number, name: string) {
  const on = shop.toggleWishlist(id);
  toast(on ? `${name} saved to your wishlist` : `${name} removed from your wishlist`, on ? { action: { label: "View", href: "/wishlist" } } : {});
}
export function toggleCompare(id: number, name: string) {
  const result = shop.toggleCompare(id);
  if (result === "full") toast(`You can compare up to ${MAX_COMPARE} phones. Remove one first.`, { tone: "bad", action: { label: "Compare", href: "/compare" } });
  else toast(result === "added" ? `${name} added to comparison` : `${name} removed from comparison`, result === "added" ? { action: { label: "Compare", href: "/compare" } } : {});
}

export function ProductCard({ card, priority }: { card: Card; priority?: boolean }) {
  const { wishlist, compare } = useShop();
  const [color, setColor] = useState(card.color);
  const shown = card.colors.find((c) => c.name === color) ?? card.colors[0];
  const full = `${card.brand} ${card.name}`;
  const [wished, compared] = [wishlist.includes(card.id), compare.includes(card.id)];

  return (
    <article className="card group relative flex flex-col overflow-hidden p-2 transition-shadow duration-300 hover:shadow-card">
      <div className="stage stage-sm aspect-square rounded-[1.1rem]" style={{ "--tone": shown.hex } as React.CSSProperties}>
        {shown.image && (
          <Image key={shown.image} src={shown.image} alt="" fill priority={priority} sizes="(min-width: 1280px) 22rem, (min-width: 640px) 45vw, 92vw"
            className="fade-up object-contain p-4 transition-[scale] duration-500 ease-out-soft group-hover:scale-105" />
        )}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {!card.inStock && <span className="tag bg-ink text-bg">Sold out</span>}
          {card.has360 && <span className="tag glass"><Rotate3d className="size-3.5" aria-hidden />360°</span>}
        </div>
      </div>
      <div className="absolute top-3.5 right-3.5 z-10 flex flex-col gap-1.5">
        <button type="button" aria-pressed={wished} aria-label={`Save ${full} to wishlist`} onClick={() => toggleWish(card.id, full)} className={clsx("icon-btn glass", wished && "text-accent-text")}><Heart fill={wished ? "currentColor" : "none"} /></button>
        <button type="button" aria-pressed={compared} aria-label={`Compare ${full}`} onClick={() => toggleCompare(card.id, full)} className={clsx("icon-btn", compared ? "bg-brand text-on-brand hover:bg-brand" : "glass")}><GitCompareArrows /></button>
      </div>
      <div className="flex flex-1 flex-col gap-1 px-3 pt-4 pb-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-xl">
            <Link href={`/phones/${card.slug}`} className="after:absolute after:inset-0 after:rounded-3xl"><span className="text-ink-2">{card.brand}</span> {card.name}</Link>
          </h3>
        </div>
        <p className="text-[0.9375rem] text-ink-2">{card.tagline}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            <Price price={card.price} mrp={card.mrp} />
            <p className="text-sm text-ink-2">{card.ram} GB + {storage(card.storage)}</p>
          </div>
          <div className="relative z-10 -mr-2 -mb-2 flex" role="group" aria-label={`${full} colours`}>
            {card.colors.map((c) => (
              <button key={c.name} type="button" aria-label={`Show in ${c.name}`} title={c.name} aria-pressed={c.name === shown.name} onClick={() => setColor(c.name)} className="swatch size-9"><span className="!size-5" style={{ background: c.hex }} /></button>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ cards, priority }: { cards: Card[]; priority?: number }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((c, i) => <li key={c.id} className="reveal grid"><ProductCard key={`${c.id}-${c.variantId}`} card={c} priority={i < (priority ?? 0)} /></li>)}
    </ul>
  );
}
