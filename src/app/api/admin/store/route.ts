import { adminRoute } from "@/lib/api";
import { storeSchema, DEFAULT_STORE } from "@/lib/store-settings";
import { saveSetting } from "@/lib/settings";

export const PUT = adminRoute("settings.manage", async (req) => {
  const value = storeSchema.parse(await req.json());
  await saveSetting("store", value);
  return value;
});

/** Reset to default. */
export const DELETE = adminRoute("settings.manage", async () => {
  await saveSetting("store", DEFAULT_STORE);
  return DEFAULT_STORE;
});
