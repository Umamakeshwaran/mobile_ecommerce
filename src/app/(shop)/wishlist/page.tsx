import type { Metadata } from "next";
import { WishlistView } from "@/components/shop/saved-views";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };
export default function Wishlist() {
  return <div className="wrap"><h1 className="mb-8 text-5xl sm:text-6xl">Wishlist</h1><WishlistView /></div>;
}
