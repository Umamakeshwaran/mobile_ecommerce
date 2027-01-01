"use client";
import { useSyncExternalStore } from "react";
import { MAX_COMPARE, MAX_QTY } from "./constants";

// Cart, wishlist and comparison live in the browser. Only ids and quantities are
// kept: prices and stock always come from the server.

export type ShopState = { cart: { variantId: number; quantity: number }[]; wishlist: number[]; compare: number[] };
const KEY = "shop-v1";
const EMPTY: ShopState = { cart: [], wishlist: [], compare: [] };
let state: ShopState | null = null;
const listeners = new Set<() => void>();

function load(): ShopState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const ids = (v: unknown) => (Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : []);
    if (!raw) return EMPTY;
    return {
      cart: Array.isArray(raw.cart) ? raw.cart.filter((l: { variantId?: unknown; quantity?: unknown }) => Number.isInteger(l?.variantId) && Number.isInteger(l?.quantity)) : [],
      wishlist: ids(raw.wishlist), compare: ids(raw.compare).slice(0, MAX_COMPARE),
    };
  } catch { return EMPTY; }
}
const read = () => (state ??= load());
function write(next: Partial<ShopState>) {
  state = { ...read(), ...next };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep it in memory */ }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { state = null; listener(); } };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

export const useShop = () => useSyncExternalStore(subscribe, read, () => EMPTY);
const noop = () => () => {};
/** False during server rendering and hydration, when the stored cart is not known yet. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const shop = {
  /** Returns the quantity now in the cart. */
  add(variantId: number, quantity: number, stock: number) {
    const { cart } = read();
    const current = cart.find((l) => l.variantId === variantId)?.quantity ?? 0;
    const next = Math.min(current + quantity, stock, MAX_QTY);
    write({ cart: [...cart.filter((l) => l.variantId !== variantId), { variantId, quantity: next }] });
    return { added: next - current, quantity: next };
  },
  setQuantity: (variantId: number, quantity: number) => write({ cart: read().cart.map((l) => (l.variantId === variantId ? { ...l, quantity } : l)) }),
  remove: (variantId: number) => write({ cart: read().cart.filter((l) => l.variantId !== variantId) }),
  clearCart: () => write({ cart: [] }),
  toggleWishlist(id: number) { write({ wishlist: toggle(read().wishlist, id) }); return read().wishlist.includes(id); },
  toggleCompare(id: number) {
    const { compare } = read();
    if (!compare.includes(id) && compare.length >= MAX_COMPARE) return "full" as const;
    write({ compare: toggle(compare, id) });
    return read().compare.includes(id) ? ("added" as const) : ("removed" as const);
  },
  setCompare: (ids: number[]) => write({ compare: ids.slice(0, MAX_COMPARE) }),
};
