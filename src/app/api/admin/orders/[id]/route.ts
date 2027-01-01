import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/constants";
import { changeStatus } from "@/lib/orders";

const schema = z.object({ status: z.enum(ORDER_STATUSES).optional(), paymentStatus: z.enum(PAYMENT_STATUSES).optional(), note: z.string().trim().max(300).default("") });

export const PATCH = adminRoute<{ id: string }>("orders.manage", async (req, { id: raw }, user) => {
  const id = parseId(raw);
  const { status, paymentStatus, note } = schema.parse(await req.json());
  if (status) await changeStatus(id, status, note, user.name);
  if (paymentStatus) {
    const rows = await (await getDb()).update(orders).set({ paymentStatus, updatedAt: new Date() }).where(eq(orders.id, id)).returning({ id: orders.id });
    if (!rows.length) throw new ApiError(404, "Order not found.");
  }
});
