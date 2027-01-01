import type { Metadata } from "next";
import { CartView } from "@/components/shop/cart-view";
import { getStore } from "@/lib/settings";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };
export default async function Cart() {
  return <div className="wrap"><h1 className="mb-8 text-5xl sm:text-6xl">Your cart</h1><CartView store={await getStore()} /></div>;
}
