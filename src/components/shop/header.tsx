"use client";
import clsx from "clsx";
import { GitCompareArrows, Heart, Menu, Phone, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { telHref, whatsappHref, type Brand } from "@/lib/brand";
import { useShop } from "@/lib/shop-store";
import { BrandMark } from "../brand-mark";
import { WhatsAppIcon } from "../icons";
import { ThemeToggle } from "../theme-toggle";
import { Modal } from "../ui";

const NAV = [["/phones", "Phones"], ["/compare", "Compare"], ["/track", "Track order"], ["/contact", "Contact"]] as const;

function SearchForm({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const router = useRouter();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    router.push(q ? `/phones?q=${encodeURIComponent(q)}` : "/phones");
    onDone?.();
  };
  return (
    <form role="search" action="/phones" onSubmit={submit} className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-2" aria-hidden />
      <input type="search" name="q" aria-label="Search phones" placeholder="Search phones" autoFocus={autoFocus} className="input rounded-full !pl-10" />
    </form>
  );
}

function Count({ n }: { n: number }) {
  return n > 0 ? <span aria-hidden className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-on-accent tabular-nums">{n}</span> : null;
}

export function Header({ brand }: { brand: Brand }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const { cart, wishlist, compare } = useShop();
  const items = cart.reduce((n, l) => n + l.quantity, 0);

  return (
    <header className="no-print sticky top-2 z-50 px-2 sm:top-3 sm:px-4">
      <a href="#main" className="btn btn-primary absolute top-2 left-4 z-10 -translate-y-24 focus:translate-y-0">Skip to content</a>
      <div className="glass mx-auto flex h-16 max-w-[82rem] items-center gap-1 rounded-full pr-2 pl-2 shadow-card sm:pl-5">
        <button type="button" className="icon-btn lg:hidden" aria-label="Open menu" aria-haspopup="dialog" onClick={() => setMenu(true)}><Menu /></button>
        <Link href="/" className="mr-auto min-w-0 rounded-full lg:mr-6" aria-label={`${brand.companyName}, home`}><BrandMark brand={brand} /></Link>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex">
            {NAV.map(([href, label]) => {
              const on = path === href || path.startsWith(`${href}/`);
              return <li key={href}><Link href={href} aria-current={on ? "page" : undefined} className={clsx("flex min-h-11 items-center rounded-full px-4 font-medium transition-colors hover:bg-ink/8", on && "font-semibold underline decoration-2 underline-offset-8")}>{label}</Link></li>;
            })}
          </ul>
        </nav>
        <div className="ml-auto hidden w-56 md:block xl:w-72"><SearchForm /></div>
        <ThemeToggle />
        <Link href="/compare" className="icon-btn relative hidden sm:inline-grid" aria-label={`Compare, ${compare.length} selected`}><GitCompareArrows /><Count n={compare.length} /></Link>
        <Link href="/wishlist" className="icon-btn relative hidden sm:inline-grid" aria-label={`Wishlist, ${wishlist.length} saved`}><Heart /><Count n={wishlist.length} /></Link>
        <Link href="/cart" className="icon-btn relative" aria-label={`Cart, ${items} items`}><ShoppingBag /><Count n={items} /></Link>
      </div>

      <Modal open={menu} onClose={() => setMenu(false)} title="Menu" side>
        <div className="grid gap-6">
          <SearchForm onDone={() => setMenu(false)} />
          <nav aria-label="Menu">
            <ul className="grid">
              {[...NAV, ["/wishlist", `Wishlist (${wishlist.length})`], ["/cart", `Cart (${items})`]].map(([href, label]) => (
                <li key={href}><Link href={href} onClick={() => setMenu(false)} className="flex min-h-13 items-center border-b border-line text-xl font-semibold">{label}</Link></li>
              ))}
            </ul>
          </nav>
          <div className="grid gap-2">
            <a href={whatsappHref(brand.whatsapp, `Hi ${brand.companyName}, I'd like help choosing a phone.`)} target="_blank" rel="noreferrer" className="btn btn-primary"><WhatsAppIcon />WhatsApp us</a>
            <a href={telHref(brand.phone)} className="btn btn-quiet"><Phone aria-hidden />Call {brand.phone}</a>
          </div>
        </div>
      </Modal>
    </header>
  );
}
