import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, matched, transact } from "@/db";
import { orderEvents, orderItems, orders, productMedia, products, variants } from "@/db/schema";
import { ApiError } from "./api";
import { imageFor } from "./catalogue";
import { MAX_QTY, NEXT_STATUS, type OrderStatus } from "./constants";
import { money, storage } from "./format";
import { getStore } from "./settings";
import { deliveryFeeFor, methodsFor } from "./store-settings";

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ"; // no 0/O, 1/I/L or U
export const reference = (prefix: string) => `${prefix}-${Array.from({ length: 7 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

export const phoneField = z.string().trim().max(20)
  .refine((v) => /^\+?[\d ()-]+$/.test(v) && v.replace(/\D/g, "").length >= 10 && v.replace(/\D/g, "").length <= 15, "Enter a phone number with at least 10 digits");
export const nameField = z.string().trim().min(2, "Enter your full name").max(80);
export const emailField = z.union([z.literal(""), z.email("Enter a valid email address, or leave it empty").max(200)]);

export const orderSchema = z.object({
  items: z.array(z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(MAX_QTY) })).min(1, "Your cart is empty").max(20),
  name: nameField,
  phone: phoneField,
  email: emailField,
  fulfilment: z.enum(["delivery", "pickup"]),
  address: z.string().trim().max(300),
  city: z.string().trim().max(80),
  state: z.string().trim().max(80),
  pincode: z.string().trim().max(10),
  paymentMethod: z.string().min(1, "Choose how you would like to pay"),
  notes: z.string().trim().max(500),
  expectedTotal: z.number().int(),
  idempotencyKey: z.uuid(),
}).superRefine((o, ctx) => {
  if (o.fulfilment !== "delivery") return;
  const need = (path: string, ok: boolean, message: string) => { if (!ok) ctx.addIssue({ code: "custom", path: [path], message }); };
  need("address", o.address.length >= 8, "Enter your street address");
  need("city", o.city.length >= 2, "Enter your city");
  need("state", o.state.length >= 2, "Enter your state");
  need("pincode", /^[1-9]\d{5}$/.test(o.pincode), "Enter a 6-digit PIN code");
});

export async function placeOrder(input: z.infer<typeof orderSchema>) {
  const db = await getDb();
  const existing = () => db.query.orders.findFirst({ where: eq(orders.idempotencyKey, input.idempotencyKey), columns: { reference: true, accessToken: true } });
  const repeat = await existing();
  if (repeat) return repeat;

  const store = await getStore();
  if (!(input.fulfilment === "delivery" ? store.deliveryEnabled : store.pickupEnabled)) throw new ApiError(400, "That delivery option is no longer available. Choose another.", { fulfilment: "Not available" });
  const method = methodsFor(store, input.fulfilment).find((m) => m.id === input.paymentMethod);
  if (!method) throw new ApiError(400, "Choose one of the available payment methods.", { paymentMethod: "Not available" });

  const quantities = new Map<number, number>();
  for (const { variantId, quantity } of input.items) quantities.set(variantId, (quantities.get(variantId) ?? 0) + quantity);
  if ([...quantities.values()].some((q) => q > MAX_QTY)) throw new ApiError(400, `You can order up to ${MAX_QTY} of each phone. For more, send us an inquiry.`);
  // A fixed lock order stops two overlapping carts from deadlocking.
  const ids = [...quantities.keys()].sort((a, b) => a - b);

  try {
    return await transact(async (tx) => {
      const rows = await tx.query.variants.findMany({
        where: inArray(variants.id, ids),
        with: { product: { with: { brand: true, media: { where: eq(productMedia.kind, "image"), orderBy: [asc(productMedia.sort), asc(productMedia.id)] } } } },
      });
      const lines = [];
      for (const id of ids) {
        const quantity = quantities.get(id)!;
        const row = rows.find((r) => r.id === id);
        if (!row || row.product.status !== "published") throw new ApiError(409, "A phone in your cart is no longer sold. Remove it and try again.");
        // The stock check and the decrement are one statement, so the last unit cannot be sold twice.
        const result = await tx.update(variants).set({ stock: sql`${variants.stock} - ${quantity}` }).where(and(eq(variants.id, id), gte(variants.stock, quantity)));
        if (!matched(result)) throw new ApiError(409, `${row.product.brand.name} ${row.product.name} (${row.colorName}, ${storage(row.storageGb)}) doesn't have ${quantity} in stock any more. Update your cart and try again.`);
        // The update holds the row lock, so this is the price at the moment of sale.
        const [taken] = await tx.select({ price: variants.price, mrp: variants.mrp }).from(variants).where(eq(variants.id, id));
        lines.push({
          variantId: id, quantity, unitPrice: taken.price, unitMrp: taken.mrp, sku: row.sku,
          productName: row.product.name, brandName: row.product.brand.name,
          variantLabel: `${row.colorName}, ${row.ramGb} GB + ${storage(row.storageGb)}`, imageUrl: imageFor(row.product.media, row.colorName),
        });
      }
      const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
      const deliveryFee = deliveryFeeFor(store, input.fulfilment, subtotal);
      const total = subtotal + deliveryFee;
      if (total !== input.expectedTotal) throw new ApiError(409, `Prices have changed since you opened this page. The new total is ${money(total)}. Review it and place the order again.`);

      const delivery = input.fulfilment === "delivery";
      const keys = { reference: reference("ORD"), accessToken: randomBytes(24).toString("base64url") };
      const [order] = await tx.insert(orders).values({
        ...keys, idempotencyKey: input.idempotencyKey,
        customerName: input.name, phone: input.phone, email: input.email, fulfilment: input.fulfilment,
        address: delivery ? input.address : "", city: delivery ? input.city : "", state: delivery ? input.state : "", pincode: delivery ? input.pincode : "",
        paymentMethod: method.label, notes: input.notes, subtotal, deliveryFee, total,
      }).$returningId();
      await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order.id })));
      await tx.insert(orderEvents).values({ orderId: order.id, status: "pending", note: "Order placed" });
      return keys;
    });
  } catch (error) {
    // Two identical submits raced: the second one finds the order the first one created.
    const winner = await existing();
    if (winner) return winner;
    throw error;
  }
}

export async function changeStatus(id: number, next: OrderStatus, note: string, actor: string) {
  await transact(async (tx) => {
    const [order] = await tx.select({ status: orders.status }).from(orders).where(eq(orders.id, id)).for("update");
    if (!order) throw new ApiError(404, "Order not found.");
    if (!NEXT_STATUS[order.status].includes(next)) throw new ApiError(409, `An order that is ${order.status} can't be moved to ${next}. Refresh to see its latest status.`);
    await tx.update(orders).set({ status: next, updatedAt: new Date() }).where(eq(orders.id, id));
    await tx.insert(orderEvents).values({ orderId: id, status: next, note, actor });
    if (next === "cancelled") {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.variantId));
      for (const item of items) if (item.variantId) await tx.update(variants).set({ stock: sql`${variants.stock} + ${item.quantity}` }).where(eq(variants.id, item.variantId));
    }
  });
}

export const getOrderByToken = async (token: string) =>
  (await getDb()).query.orders.findFirst({ where: eq(orders.accessToken, token), with: { items: true, events: { orderBy: asc(orderEvents.id) } } });

export async function publishedProductName(id: number) {
  const row = await (await getDb()).query.products.findFirst({ where: and(eq(products.id, id), eq(products.status, "published")), with: { brand: true } });
  return row ? `${row.brand.name} ${row.name}` : null;
}
