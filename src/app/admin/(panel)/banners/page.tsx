import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { BannerManager } from "@/components/admin/banner-manager";
import { PageTitle } from "@/components/admin/shell";
import { getDb } from "@/db";
import { loadProducts } from "@/db/load";
import { banners, products } from "@/db/schema";
import { requirePage } from "@/lib/auth";

export const metadata: Metadata = { title: "Homepage banners" };
export default async function Banners() {
  await requirePage("banners.manage");
  const db = await getDb();
  const [list, phones] = await Promise.all([
    db.select().from(banners).orderBy(asc(banners.sort), asc(banners.id)),
    loadProducts(db, eq(products.status, "published")),
  ]);
  return <><PageTitle title="Homepage banners" note="Star a phone on the Products page to feature it below the banners." /><BannerManager banners={list} phones={phones.map((p) => ({ id: p.id, slug: p.slug, name: `${p.brand.name} ${p.name}`, image: p.media.find((m) => m.kind === "image")?.urls[0] ?? null })).sort((a, b) => a.name.localeCompare(b.name))} /></>;
}
