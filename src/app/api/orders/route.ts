import { clientIp, publicRoute, rateLimit } from "@/lib/api";
import { orderSchema, placeOrder } from "@/lib/orders";

export const POST = publicRoute(async (req) => {
  const input = orderSchema.parse(await req.json());
  await rateLimit(`order:${clientIp(req)}`, Number(process.env.ORDER_RATE_LIMIT || 20), 600);
  return placeOrder(input);
});
