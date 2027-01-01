import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { DEFAULT_BRAND, type Brand } from "./brand";
import { DEFAULT_STORE, type StoreSettings } from "./store-settings";

async function read<T extends object>(key: string, fallback: T): Promise<T> {
  const [row] = await (await getDb()).select().from(settings).where(eq(settings.key, key));
  // Merging with defaults keeps older rows valid when a setting is added later.
  return { ...fallback, ...(row?.value as Partial<T> | undefined) };
}

export const getBrand = cache(() => read<Brand>("brand", DEFAULT_BRAND));
export const getStore = cache(() => read<StoreSettings>("store", DEFAULT_STORE));

export async function saveSetting(key: "brand" | "store", value: Record<string, unknown>) {
  const row = { key, value, updatedAt: new Date() };
  await (await getDb()).insert(settings).values(row).onConflictDoUpdate({ target: settings.key, set: row });
}

export const siteUrl = () => (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
