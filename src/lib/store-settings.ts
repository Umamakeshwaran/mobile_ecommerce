import { z } from "zod";

export const paymentMethodSchema = z.object({
  id: z.string().trim().regex(/^[a-z0-9-]{2,40}$/, "Use lowercase letters, numbers and hyphens"),
  label: z.string().trim().min(2, "Name the payment method").max(60),
  description: z.string().trim().max(200),
  appliesTo: z.enum(["both", "delivery", "pickup"]),
  enabled: z.boolean(),
});

export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type Fulfilment = "delivery" | "pickup";

export const methodsFor = (s: { paymentMethods: PaymentMethod[] }, f: Fulfilment) =>
  s.paymentMethods.filter((m) => m.enabled && (m.appliesTo === "both" || m.appliesTo === f));

export const storeSchema = z
  .object({
    paymentMethods: z.array(paymentMethodSchema).min(1).max(10),
    deliveryEnabled: z.boolean(),
    pickupEnabled: z.boolean(),
    deliveryFee: z.coerce.number().int().min(0).max(10000),
    freeDeliveryAbove: z.coerce.number().int().min(0).max(1000000),
    deliveryEstimate: z.string().trim().min(2).max(100),
    lowStockThreshold: z.coerce.number().int().min(0).max(100),
    announcement: z.string().trim().max(140),
  })
  .refine((s) => s.deliveryEnabled || s.pickupEnabled, { path: ["deliveryEnabled"], message: "Keep delivery or store pickup switched on" })
  .refine((s) => new Set(s.paymentMethods.map((m) => m.id)).size === s.paymentMethods.length, { path: ["paymentMethods"], message: "Each payment method needs its own ID" })
  .refine(
    (s) => (["delivery", "pickup"] as const).every((f) => !(f === "delivery" ? s.deliveryEnabled : s.pickupEnabled) || methodsFor(s, f).length > 0),
    { path: ["paymentMethods"], message: "Every open fulfilment option needs at least one enabled payment method" },
  );

export type StoreSettings = z.infer<typeof storeSchema>;

export const deliveryFeeFor = (s: Pick<StoreSettings, "deliveryFee" | "freeDeliveryAbove">, f: Fulfilment, subtotal: number) =>
  f === "pickup" || (s.freeDeliveryAbove > 0 && subtotal >= s.freeDeliveryAbove) ? 0 : s.deliveryFee;

export const DEFAULT_STORE: StoreSettings = {
  paymentMethods: [
    { id: "cod", label: "Cash on delivery", description: "Pay the courier in cash when the phone arrives.", appliesTo: "delivery", enabled: true },
    { id: "in-store", label: "Pay in store", description: "Pay by cash, card or UPI when you collect.", appliesTo: "pickup", enabled: true },
    { id: "upi-direct", label: "UPI or bank transfer to seller", description: "We share payment details when we call to confirm.", appliesTo: "both", enabled: true },
  ],
  deliveryEnabled: true,
  pickupEnabled: true,
  deliveryFee: 149,
  freeDeliveryAbove: 20000,
  deliveryEstimate: "2 to 5 working days",
  lowStockThreshold: 5,
  announcement: "Free delivery on orders above ₹20,000",
};
