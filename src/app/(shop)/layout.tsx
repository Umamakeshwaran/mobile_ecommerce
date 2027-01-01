import { Footer } from "@/components/shop/footer";
import { Header } from "@/components/shop/header";
import { getFacets } from "@/lib/catalogue";
import { getBrand, getStore } from "@/lib/settings";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [brand, store, facets] = await Promise.all([getBrand(), getStore(), getFacets()]);
  return (
    <>
      {store.announcement && <p className="no-print px-4 pt-2.5 pb-0.5 text-center text-sm font-medium">{store.announcement}</p>}
      <Header brand={brand} />
      <main id="main" tabIndex={-1} className="pt-5 outline-none sm:pt-7">{children}</main>
      <Footer brand={brand} brands={facets.brands} />
    </>
  );
}
