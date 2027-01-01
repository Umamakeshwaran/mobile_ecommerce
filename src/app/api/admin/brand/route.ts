import { adminRoute } from "@/lib/api";
import { brandSchema, DEFAULT_BRAND } from "@/lib/brand";
import { saveSetting } from "@/lib/settings";

export const PUT = adminRoute("settings.manage", async (req) => {
  const value = brandSchema.parse(await req.json());
  await saveSetting("brand", value);
  return value;
});

/** Reset to default. */
export const DELETE = adminRoute("settings.manage", async () => {
  await saveSetting("brand", DEFAULT_BRAND);
  return DEFAULT_BRAND;
});
