"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Card } from "@/lib/catalogue";
import { api, RequestError, useRemote } from "@/lib/client-api";
import { shop, useHydrated, useShop } from "@/lib/shop-store";
import { FormError, TextField } from "../ui";
import { ProductGrid } from "./product-card";

export function WishlistView() {
  const hydrated = useHydrated();
  const { wishlist } = useShop();
  const { data, error, retry } = useRemote<{ cards: Card[] }>(wishlist.length ? `/api/cards?ids=${wishlist.join(",")}` : null);
  if (hydrated && !wishlist.length) return <div className="card grid justify-items-start gap-3 p-8"><h2 className="text-2xl">Nothing saved yet</h2><p className="text-ink-2">Press the heart on any phone to keep it here.</p><Link href="/phones" className="btn btn-primary">Browse phones</Link></div>;
  if (error) return <div role="alert" className="card grid justify-items-start gap-3 p-8"><p>{error}</p><button type="button" className="btn btn-primary" onClick={retry}>Try again</button></div>;
  if (!data) return <p role="status" className="card p-8">Loading your wishlist…</p>;
  return <ProductGrid cards={data.cards.filter((c) => wishlist.includes(c.id))} />;
}

/** Keeps the comparison in the address bar (shareable) in step with the saved list. */
export function CompareSync({ ids, explicit }: { ids: number[]; explicit: boolean }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { compare } = useShop();
  const adopted = useRef(false);
  const [list, url] = [compare.join(","), ids.join(",")];
  useEffect(() => {
    if (!hydrated) return;
    // A shared link fills this browser's list once. After that, the list leads.
    if (explicit && !adopted.current) { adopted.current = true; if (list !== url) shop.setCompare(ids); return; }
    if (list !== url) router.replace(list ? `/compare?ids=${list}` : "/compare?ids=", { scroll: false });
  }, [hydrated, explicit, list, url, ids, router]);
  return null;
}
export const RemoveCompare = ({ id, name }: { id: number; name: string }) => <button type="button" className="btn btn-sm btn-quiet" aria-label={`Remove ${name} from comparison`} onClick={() => shop.toggleCompare(id)}>Remove</button>;

export function TrackForm() {
  const router = useRouter();
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { accessToken } = await api<{ accessToken: string }>("/api/track", "POST", Object.fromEntries(new FormData(e.currentTarget)));
      router.push(`/order/${accessToken}`);
    } catch (err) { setError(err as RequestError); setBusy(false); }
  }
  const f = error?.fields ?? {};
  return (
    <form onSubmit={submit} noValidate className="card grid max-w-lg gap-4 p-6 sm:p-8">
      <TextField label="Order number" name="reference" placeholder="ORD-XXXXXXX" autoCapitalize="characters" required error={f.reference} />
      <TextField label="Phone number" name="phone" type="tel" autoComplete="tel" required error={f.phone} />
      <FormError>{error && !Object.keys(f).length ? error.message : null}</FormError>
      <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Looking…" : "Find my order"}</button>
    </form>
  );
}
