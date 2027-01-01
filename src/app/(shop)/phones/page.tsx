import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/pagination";
import { FilterSidebar, Toolbar } from "@/components/shop/filters";
import { ProductGrid } from "@/components/shop/product-card";
import { getFacets, listProducts, parseFilters, SORTS } from "@/lib/catalogue";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: "All phones", description: "Browse smartphones by brand, price, RAM, storage and availability.", alternates: { canonical: "/phones" } };

export default async function Phones({ searchParams }: Props) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const [facets, result] = await Promise.all([getFacets(), listProducts(filters)]);
  const only = <T extends { slug: string; name: string; description: string }>(list: T[], slugs: string[]) => (slugs.length === 1 ? list.find((x) => x.slug === slugs[0]) : undefined);
  const focus = only(facets.brands, filters.brand) ?? only(facets.categories, filters.category);
  return (
    <div className="wrap">
      <h1 className="text-5xl sm:text-6xl">{filters.q ? `Results for “${filters.q}”` : (focus?.name ?? "All phones")}</h1>
      {focus?.description && !filters.q && <p className="mt-3 text-lg text-ink-2">{focus.description}</p>}
      <div className="mt-8 grid gap-6 lg:grid-cols-[17.5rem_1fr]">
        <FilterSidebar facets={facets} />
        <section aria-label="Phones" className="min-w-0">
          <Toolbar facets={facets} total={result.total} sorts={SORTS} />
          {result.items.length ? <ProductGrid cards={result.items} priority={3} /> : (
            <div className="card grid justify-items-start gap-3 p-8">
              <h2 className="text-2xl">No phones match</h2>
              <p className="text-ink-2">Try removing a filter or searching for a brand name.</p>
              <div className="flex flex-wrap gap-2"><Link href="/phones" className="btn btn-primary">Show all phones</Link><Link href="/contact" className="btn btn-quiet">Ask us to find it</Link></div>
            </div>
          )}
          <Pagination page={filters.page} pages={result.pages} params={params} path="/phones" />
        </section>
      </div>
    </div>
  );
}
