import { ArrowRight, GitCompareArrows, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { WhatsAppIcon } from "@/components/icons";
import { Hero } from "@/components/shop/hero";
import { ProductGrid } from "@/components/shop/product-card";
import { telHref, whatsappHref } from "@/lib/brand";
import { featuredCards, getBanners, getFacets, newestCards, type HomeBanner } from "@/lib/catalogue";
import { money, plural } from "@/lib/format";
import { getBrand, getStore } from "@/lib/settings";

function Promo({ banner, className }: { banner: HomeBanner; className: string }) {
  const color = banner.colors[1] ?? banner.colors[0];
  return (
    <Link href={banner.ctaHref} className={`stage group reveal flex flex-col rounded-[1.75rem] p-6 sm:p-8 ${className}`} style={{ "--tone": color?.hex ?? "#8a93a1" } as React.CSSProperties}>
      <div className="relative z-10 max-w-[17rem]">
        <p className="font-semibold">{banner.eyebrow}</p>
        <h3 className="mt-2 text-3xl sm:text-4xl">{banner.title}</h3>
        <p className="mt-2">{banner.subtitle}</p>
      </div>
      <div className="relative z-10 mt-auto flex items-center gap-2 pt-40 font-semibold">{banner.ctaLabel}<ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden /></div>
      {(banner.imageUrl ?? color?.image) && (
        <Image src={(banner.imageUrl ?? color?.image)!} alt="" width={640} height={640} sizes="(min-width: 1024px) 36rem, 90vw"
          className="phone-shadow absolute right-[-12%] bottom-[-14%] w-[78%] max-w-[34rem] transition-transform duration-700 ease-out-soft group-hover:-translate-y-2 group-hover:scale-[1.03] sm:right-[-4%] sm:w-[66%]" />
      )}
    </Link>
  );
}

export default async function Home() {
  const [brand, store, banners, featured, newest, facets] = await Promise.all([getBrand(), getStore(), getBanners(), featuredCards(), newestCards(), getFacets()]);
  const hero = banners.filter((b) => b.placement === "hero");
  const promos = banners.filter((b) => b.placement === "promo").slice(0, 2);
  const cards = featured.length ? featured : newest;
  const budgets = [20000, 40000, 75000].filter((b) => b > facets.low && b < facets.high);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-20 sm:gap-28">
      <div className="px-2 sm:px-4">
        {hero.length ? <Hero banners={hero} /> : (
          <section className="stage rounded-[2.75rem] px-6 py-28 sm:px-12">
            <h1 className="max-w-3xl text-5xl sm:text-7xl">{brand.companyName}</h1>
            <p className="mt-5 max-w-md text-lg">{brand.tagline}</p>
            <Link href="/phones" className="btn btn-primary mt-8">Browse phones</Link>
          </section>
        )}
      </div>

      {cards.length > 0 && (
        <section aria-labelledby="featured" className="wrap">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <h2 id="featured" className="text-4xl sm:text-5xl">{featured.length ? "On the front shelf" : "Just arrived"}</h2>
            <Link href="/phones" className="link">See all phones</Link>
          </div>
          <ProductGrid cards={cards.slice(0, 6)} />
        </section>
      )}

      {/* The brand tagline, filled in word by word as it scrolls past. */}
      <section aria-label="Our promise" className="wrap">
        <p className="mx-auto max-w-5xl text-center text-[clamp(2.25rem,6vw,5rem)] leading-[1.04] font-semibold tracking-[-0.04em]" data-testid="tagline">
          {brand.tagline.split(" ").map((word, i) => <span key={i} className="ink-in" style={{ "--i": i } as React.CSSProperties}>{word} </span>)}
        </p>
      </section>

      <section aria-labelledby="explore" className="wrap">
        <h2 id="explore" className="mb-7 text-4xl sm:text-5xl">Find your way in</h2>
        <div className="grid gap-4 lg:grid-cols-6">
          {promos[0] && <Promo banner={promos[0]} className="min-h-[30rem] lg:col-span-4 lg:row-span-2" />}
          <div className="card reveal p-6 sm:p-7 lg:col-span-2">
            <h3 className="text-2xl">By brand</h3>
            <ul className="mt-4 grid grid-cols-2 gap-2">
              {facets.brands.slice(0, 6).map((b) => (
                <li key={b.slug}>
                  <Link href={`/phones?brand=${b.slug}`} className="grid h-full content-center rounded-2xl bg-panel-2 px-4 py-3 transition-colors hover:bg-brand hover:text-on-brand">
                    {b.logoUrl ? <Image src={b.logoUrl} alt={b.name} width={120} height={32} className="h-7 w-auto object-contain object-left" /> : <span className="text-lg font-semibold">{b.name}</span>}
                    <span className="text-sm">{plural(b.n, "phone")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="card reveal flex flex-col p-6 sm:p-7 lg:col-span-2">
            <h3 className="text-2xl">By budget</h3>
            <ul className="mt-4 flex flex-wrap gap-2">
              {budgets.map((b) => <li key={b}><Link href={`/phones?max=${b}&sort=price-desc`} className="btn btn-quiet">Under {money(b)}</Link></li>)}
              <li><Link href="/phones?sort=discount" className="btn btn-quiet">Biggest discounts</Link></li>
            </ul>
          </div>
          <div className="reveal flex flex-col justify-between gap-8 rounded-[1.75rem] bg-brand p-6 text-on-brand sm:p-7 lg:col-span-2">
            <GitCompareArrows className="size-9" aria-hidden />
            <div>
              <h3 className="text-2xl">Torn between two?</h3>
              <p className="mt-2">Put up to four phones side by side, down to the charging speed.</p>
              <Link href="/compare" className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">Compare phones</Link>
            </div>
          </div>
          {promos[1] && <Promo banner={promos[1]} className="min-h-[26rem] lg:col-span-4" />}
        </div>
      </section>

      <section aria-labelledby="order" className="wrap">
        <div className="card grid gap-10 p-7 sm:p-12 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 id="order" className="text-4xl">No online payment. Just order, and we call you.</h2>
            <p className="mt-4 max-w-md text-ink-2">Questions first? Talk to someone at the shop.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <a href={whatsappHref(brand.whatsapp, `Hi ${brand.companyName}, I'd like help choosing a phone.`)} target="_blank" rel="noreferrer" className="btn btn-primary"><WhatsAppIcon />WhatsApp us</a>
              <a href={telHref(brand.phone)} className="btn btn-quiet"><Phone aria-hidden />Call {brand.phone}</a>
            </div>
          </div>
          <ol className="grid gap-6">
            {[
              ["Place your order", "Choose a phone, colour and storage. You get an order number straight away."],
              ["We confirm by phone", "We check stock with you and agree how you would like to pay."],
              ["Receive or collect it", `${store.deliveryEnabled ? `Delivery takes ${store.deliveryEstimate}.` : ""} ${store.pickupEnabled ? "You can also collect it from the shop." : ""}`],
            ].map(([title, text], i) => (
              <li key={title} className="grid grid-cols-[2.75rem_1fr] gap-4">
                <span aria-hidden className="grid size-11 place-items-center rounded-full border border-field text-lg font-semibold">{i + 1}</span>
                <div><h3 className="text-xl">{title}</h3><p className="mt-1 text-ink-2">{text}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
