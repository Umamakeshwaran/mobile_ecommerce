import Link from "next/link";
import { telHref, whatsappHref, type Brand } from "@/lib/brand";
import { BrandMark } from "../brand-mark";

export function Footer({ brand, brands }: { brand: Brand; brands: { name: string; slug: string }[] }) {
  const column = "grid content-start gap-2.5";
  return (
    <footer className="no-print mt-24 bg-panel">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.3fr]">
        <div className={column}><BrandMark brand={brand} /><p className="max-w-xs text-ink-2">{brand.tagline}</p></div>
        <nav aria-label="Brands" className={column}>
          <h2 className="text-base">Brands</h2>
          {brands.slice(0, 6).map((b) => <Link key={b.slug} href={`/phones?brand=${b.slug}`} className="w-fit hover:underline">{b.name}</Link>)}
        </nav>
        <nav aria-label="Help" className={column}>
          <h2 className="text-base">Help</h2>
          <Link href="/track" className="w-fit hover:underline">Track an order</Link>
          <Link href="/compare" className="w-fit hover:underline">Compare phones</Link>
          <Link href="/contact" className="w-fit hover:underline">Ask a question</Link>
          <Link href="/admin" prefetch={false} className="w-fit hover:underline">Staff sign-in</Link>
        </nav>
        <address className={`${column} not-italic`}>
          <h2 className="text-base">Visit or contact us</h2>
          <p>{brand.address}</p><p className="text-ink-2">{brand.hours}</p>
          <a href={telHref(brand.phone)} className="w-fit hover:underline">{brand.phone}</a>
          <a href={`mailto:${brand.email}`} className="w-fit hover:underline">{brand.email}</a>
          <a href={whatsappHref(brand.whatsapp, `Hi ${brand.companyName}, I have a question.`)} target="_blank" rel="noreferrer" className="link w-fit">Chat on WhatsApp</a>
        </address>
      </div>
    </footer>
  );
}
