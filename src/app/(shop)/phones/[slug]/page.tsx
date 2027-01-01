import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/shop/product-card";
import { ProductView } from "@/components/shop/product-view";
import { getUser } from "@/lib/auth";
import { getProduct, imageFor, relatedCards } from "@/lib/catalogue";
import { can } from "@/lib/constants";
import { money } from "@/lib/format";
import { getBrand, getStore, siteUrl } from "@/lib/settings";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ option?: string }> };

async function load(slug: string) {
  const live = await getProduct(slug);
  if (live) return live;
  const user = await getUser();
  return user && can(user.role, "catalogue.manage") ? getProduct(slug, true) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return { title: "Phone not found" };
  const image = imageFor(p.media, p.variants[0].colorName);
  return {
    title: `${p.brand.name} ${p.name}`, description: p.tagline || p.description.slice(0, 150),
    alternates: { canonical: `/phones/${p.slug}` }, openGraph: { images: image ? [image] : [] },
    robots: p.status === "draft" ? { index: false } : undefined,
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ slug }, { option }] = await Promise.all([params, searchParams]);
  const p = await load(slug);
  if (!p) notFound();
  const [brand, store, related] = await Promise.all([getBrand(), getStore(), relatedCards(p)]);
  const initial = p.variants.find((v) => v.id === Number(option)) ?? p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const prices = p.variants.map((v) => v.price);
  const url = `${siteUrl()}/phones/${p.slug}`;
  const images = p.media.filter((m) => m.kind === "image").slice(0, 5).map((m) => new URL(m.urls[0], siteUrl()).href);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: `${p.brand.name} ${p.name}`, description: p.description, image: images, brand: { "@type": "Brand", name: p.brand.name },
    offers: { "@type": "AggregateOffer", priceCurrency: "INR", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: p.variants.length, url, availability: `https://schema.org/${p.variants.some((v) => v.stock > 0) ? "InStock" : "OutOfStock"}` },
  };
  const deliveryNote = !store.deliveryEnabled ? "" : store.freeDeliveryAbove && initial.price >= store.freeDeliveryAbove ? "Free delivery on this phone." : store.deliveryFee ? `Delivery costs ${money(store.deliveryFee)}.` : "Free delivery.";

  return (
    <div className="wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {p.status === "draft" && <p className="mb-4 rounded-2xl bg-ink px-5 py-3 font-medium text-bg">Draft preview. Customers can&rsquo;t see this page yet.</p>}
      <nav aria-label="Breadcrumb" className="mb-5 text-sm">
        <ol className="flex flex-wrap gap-2">
          <li><Link href="/phones" className="hover:underline">Phones</Link> <span aria-hidden>/</span></li>
          <li><Link href={`/phones?brand=${p.brand.slug}`} className="hover:underline">{p.brand.name}</Link> <span aria-hidden>/</span></li>
          <li aria-current="page" className="text-ink-2">{p.name}</li>
        </ol>
      </nav>
      <ProductView
        product={{ id: p.id, name: p.name, brand: p.brand.name, tagline: p.tagline, warranty: p.warranty, deliveryInfo: store.deliveryEnabled ? p.deliveryInfo : "" }}
        variants={p.variants} media={p.media} initialId={initial.id} lowStock={store.lowStockThreshold} url={url} brand={brand} pickup={store.pickupEnabled} deliveryNote={deliveryNote}
      />

      <section aria-labelledby="about" className="mt-20 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <div><h2 id="about" className="text-4xl">What it&rsquo;s like to use</h2><p className="mt-5 max-w-2xl text-xl leading-relaxed whitespace-pre-line">{p.description}</p></div>
        {p.highlights.length > 0 && <ul className="grid content-start">{p.highlights.map((h) => <li key={h} className="border-t border-line py-4 text-xl font-semibold first:border-0 lg:first:pt-1">{h}</li>)}</ul>}
      </section>

      {p.specs.some((g) => g.items.length) && (
        <section aria-labelledby="specs" className="card mt-16 p-6 sm:p-10">
          <h2 id="specs" className="text-4xl">Specifications</h2>
          <div className="mt-6 grid gap-x-14 gap-y-8 lg:grid-cols-2">
            {p.specs.filter((g) => g.items.length).map((g) => (
              <div key={g.group}>
                <h3 className="text-xl">{g.group}</h3>
                <dl className="mt-2">{g.items.map((i) => <div key={i.label} className="grid grid-cols-[2fr_3fr] gap-4 border-t border-line py-2.5"><dt className="text-ink-2">{i.label}</dt><dd className="font-medium">{i.value}</dd></div>)}</dl>
              </div>
            ))}
          </div>
        </section>
      )}
      {related.length > 0 && <section aria-labelledby="related" className="mt-20"><h2 id="related" className="mb-7 text-4xl">Similar phones</h2><ProductGrid cards={related.slice(0, 3)} /></section>}
    </div>
  );
}
