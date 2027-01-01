import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { ApiError, clientIp, publicRoute, rateLimit } from "@/lib/api";

const schema = z.object({ reference: z.string().trim().toUpperCase().min(5, "Enter your order number").max(20), phone: z.string().trim().min(6, "Enter the phone number used for the order").max(20) });
const last10 = (v: string) => v.replace(/\D/g, "").slice(-10);

export const POST = publicRoute(async (req) => {
  const input = schema.parse(await req.json());
  await rateLimit(`track:${clientIp(req)}`, 15, 600);
  const [order] = await (await getDb()).select({ phone: orders.phone, accessToken: orders.accessToken }).from(orders).where(eq(orders.reference, input.reference));
  // One message for both cases, so this can't be used to discover valid order numbers.
  if (!order || last10(order.phone) !== last10(input.phone)) throw new ApiError(404, "No order matches that number and phone. Check both and try again.");
  return { accessToken: order.accessToken };
});
