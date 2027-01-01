"use client";
import clsx from "clsx";
import { Boxes, ExternalLink, Image as ImageIcon, LayoutDashboard, LogOut, Menu, MessageSquareText, PackageSearch, Palette, Settings2, ShoppingCart, Smartphone, Tags, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { SessionUser } from "@/lib/auth";
import type { Brand } from "@/lib/brand";
import { api } from "@/lib/client-api";
import { can, titleCase, type Permission } from "@/lib/constants";
import { BrandMark } from "../brand-mark";
import { ThemeToggle } from "../theme-toggle";
import { Modal } from "../ui";

const NAV: [string, string, typeof Boxes, Permission][] = [
  ["/admin", "Overview", LayoutDashboard, "dashboard.view"],
  ["/admin/orders", "Orders", ShoppingCart, "orders.manage"],
  ["/admin/inquiries", "Inquiries", MessageSquareText, "inquiries.manage"],
  ["/admin/products", "Products", Smartphone, "catalogue.manage"],
  ["/admin/inventory", "Prices and stock", PackageSearch, "catalogue.manage"],
  ["/admin/brands", "Phone brands", Tags, "catalogue.manage"],
  ["/admin/categories", "Categories", Boxes, "catalogue.manage"],
  ["/admin/banners", "Homepage banners", ImageIcon, "banners.manage"],
  ["/admin/brand-settings", "Brand settings", Palette, "settings.manage"],
  ["/admin/store-settings", "Store settings", Settings2, "settings.manage"],
  ["/admin/users", "Team", Users, "users.manage"],
];

export function AdminShell({ user, brand, counts, children }: { user: SessionUser; brand: Brand; counts: Record<string, number>; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const signOut = async () => { await api("/api/auth/logout", "POST").catch(() => {}); router.push("/admin/login"); router.refresh(); };

  const nav = (
    <nav aria-label="Admin">
      <ul className="grid gap-0.5">
        {NAV.filter(([, , , p]) => can(user.role, p)).map(([href, label, Icon]) => {
          const on = href === "/admin" ? path === href : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined} className={clsx("flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium transition-colors", on ? "bg-brand text-on-brand" : "hover:bg-ink/8")}>
                <Icon className="size-5 shrink-0" aria-hidden /><span className="flex-1">{label}</span>
                {counts[href] > 0 && <span className={clsx("rounded-full px-2 text-sm font-semibold tabular-nums", on ? "bg-on-brand/20" : "bg-ink/10")}>{counts[href]}<span className="sr-only"> need attention</span></span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
  const foot = (
    <div className="grid gap-1 border-t border-line pt-4">
      <p className="px-3 text-sm"><strong className="block truncate">{user.name}</strong><span className="text-ink-2">{titleCase(user.role)}</span></p>
      <a href="/" target="_blank" className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium hover:bg-ink/8"><ExternalLink className="size-5" aria-hidden />View shop</a>
      <button type="button" onClick={signOut} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left font-medium hover:bg-ink/8"><LogOut className="size-5" aria-hidden />Sign out</button>
    </div>
  );
  return (
    <div className="lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <a href="#main" className="btn btn-primary absolute top-2 left-4 z-50 -translate-y-24 focus:translate-y-0">Skip to content</a>
      <aside className="no-print sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line bg-panel p-4 lg:flex">
        <div className="flex items-center justify-between pl-2"><Link href="/admin" className="min-w-0"><BrandMark brand={brand} /></Link><ThemeToggle /></div>
        <div className="flex-1">{nav}</div>{foot}
      </aside>
      <header className="no-print glass sticky top-0 z-40 flex h-16 items-center gap-2 px-3 lg:hidden">
        <button type="button" className="icon-btn" aria-label="Open admin menu" onClick={() => setOpen(true)}><Menu /></button>
        <div className="min-w-0 flex-1"><BrandMark brand={brand} /></div><ThemeToggle />
      </header>
      <Modal open={open} onClose={() => setOpen(false)} title="Admin" side><div className="grid gap-6">{nav}{foot}</div></Modal>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl min-w-0 px-4 py-6 outline-none sm:px-8 sm:py-9">{children}</main>
    </div>
  );
}

export function PageTitle({ title, children, note }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl sm:text-4xl">{title}</h1>{note && <p className="mt-1.5 text-ink-2">{note}</p>}</div>{children && <div className="flex flex-wrap gap-2">{children}</div>}</div>;
}
