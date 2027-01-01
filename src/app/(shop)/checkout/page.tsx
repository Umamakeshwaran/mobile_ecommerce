import type { Metadata } from "next";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { getBrand, getStore } from "@/lib/settings";

export const metadata: Metadata = { title: "Place your order", robots: { index: false } };
export default async function Checkout() {
  const [brand, store] = await Promise.all([getBrand(), getStore()]);
  return <div className="wrap"><h1 className="mb-8 text-5xl sm:text-6xl">Place your order</h1><CheckoutForm store={store} address={brand.address} /></div>;
}
