"use client";
import type { CartLine } from "@/lib/catalogue";
import { useRemote } from "@/lib/client-api";
import { useHydrated, useShop } from "@/lib/shop-store";

export type Line = CartLine & { quantity: number };

/** The browser's cart joined with live prices and stock. */
export function useCart() {
  const hydrated = useHydrated();
  const { cart } = useShop();
  const ids = cart.map((l) => l.variantId).sort((a, b) => a - b).join(",");
  const remote = useRemote<{ lines: CartLine[] }>(ids ? `/api/cart?ids=${ids}` : null);
  const lines: Line[] = cart.flatMap(({ variantId, quantity }) => {
    const live = remote.data?.lines.find((l) => l.variantId === variantId);
    return live ? [{ ...live, quantity }] : [];
  });
  const gone = remote.data && !remote.loading && !remote.error ? cart.filter((l) => !remote.data!.lines.some((x) => x.variantId === l.variantId)).map((l) => l.variantId) : [];
  return {
    lines, gone, loading: !hydrated || (remote.loading && !lines.length), error: remote.error, retry: remote.retry, empty: hydrated && cart.length === 0,
    subtotal: lines.reduce((n, l) => n + l.price * l.quantity, 0),
    saving: lines.reduce((n, l) => n + (l.mrp - l.price) * l.quantity, 0),
    problem: gone.length > 0 || lines.some((l) => l.quantity > l.stock),
  };
}
