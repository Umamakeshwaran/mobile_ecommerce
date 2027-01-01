import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/product-editor";
import { PageTitle } from "@/components/admin/shell";
import { getDb } from "@/db";
import { brands, categories, productMedia, products, variants } from "@/db/schema";
import { requirePage } from "@/lib/auth";
import type { ProductInput } from "@/lib/product-input";

export const metadata: Metadata = { title: "Edit product" };
export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("catalogue.manage");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483646) notFound();
  const db = await getDb();
  const [p, b, c] = await Promise.all([
    db.query.products.findFirst({ where: eq(products.id, id), with: { brand: true, variants: { orderBy: asc(variants.sort) }, media: { orderBy: [asc(productMedia.sort), asc(productMedia.id)] } } }),
    db.select().from(brands).orderBy(asc(brands.name)), db.select().from(categories).orderBy(asc(categories.sort)),
  ]);
  if (!p) notFound();
  const initial: ProductInput = {
    name: p.name, slug: p.slug, brandId: p.brandId, categoryId: p.categoryId, tagline: p.tagline, description: p.description, warranty: p.warranty, deliveryInfo: p.deliveryInfo,
    highlights: p.highlights, specs: p.specs, status: p.status, featured: p.featured,
    variants: p.variants.map(({ id: vid, sku, colorName, colorHex, ramGb, storageGb, price, mrp, stock }) => ({ id: vid, sku, colorName, colorHex, ramGb, storageGb, price, mrp, stock })),
    media: p.media.map(({ colorName, kind, view, urls, alt, isDemo }) => ({ colorName, kind, view: view as ProductInput["media"][number]["view"], urls, alt, isDemo })),
  };
  return <><PageTitle title={`${p.brand.name} ${p.name}`} note={p.isDemo ? "Demo product" : undefined}><Link href="/admin/products" className="btn btn-quiet">All products</Link></PageTitle><ProductEditor id={p.id} initial={initial} brands={b} categories={c} /></>;
}
