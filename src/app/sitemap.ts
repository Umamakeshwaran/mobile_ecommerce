import { eq } from "drizzle-orm";
import type { MetadataRoute } from "next";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { siteUrl } from "@/lib/settings";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = await (await getDb()).select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(eq(products.status, "published"));
  return [...["", "/phones", "/contact", "/track"].map((p) => ({ url: siteUrl() + p })), ...rows.map((r) => ({ url: `${siteUrl()}/phones/${r.slug}`, lastModified: r.updatedAt }))];
}
