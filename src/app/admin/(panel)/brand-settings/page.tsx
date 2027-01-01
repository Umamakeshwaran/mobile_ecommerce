import type { Metadata } from "next";
import { BrandSettings } from "@/components/admin/brand-settings";
import { PageTitle } from "@/components/admin/shell";
import { requirePage } from "@/lib/auth";
import { getBrand } from "@/lib/settings";

export const metadata: Metadata = { title: "Brand settings" };
export default async function BrandSettingsPage() {
  await requirePage("settings.manage");
  return <><PageTitle title="Brand settings" note="Changes apply to the whole shop and this dashboard as soon as you save." /><BrandSettings saved={await getBrand()} /></>;
}
