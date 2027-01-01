import type { Metadata } from "next";
import { TrackForm } from "@/components/shop/saved-views";

export const metadata: Metadata = { title: "Track an order" };
export default function Track() {
  return <div className="wrap"><h1 className="text-5xl sm:text-6xl">Track an order</h1><p className="mt-3 mb-8 max-w-lg text-lg text-ink-2">Enter your order number and the phone number you ordered with.</p><TrackForm /></div>;
}
