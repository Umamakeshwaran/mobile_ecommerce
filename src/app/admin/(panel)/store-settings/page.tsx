import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/shell";
import { StoreSettingsForm } from "@/components/admin/store-settings-form";
import { requirePage } from "@/lib/auth";
import { getStore } from "@/lib/settings";

export const metadata: Metadata = { title: "Store settings" };
export default async function StoreSettingsPage() {
  await requirePage("settings.manage");
  return <><PageTitle title="Store settings" /><StoreSettingsForm saved={await getStore()} /></>;
}
