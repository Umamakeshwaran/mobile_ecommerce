import { adminInquiries, adminOrders, adminProducts, toQuery } from "@/lib/admin-queries";
import { adminRoute, ApiError } from "@/lib/api";
import { can } from "@/lib/constants";
import { csvResponse } from "@/lib/csv";

const LIMIT = 10_000;

/** Exports honour the same search and filters as the list the admin is looking at. */
export const GET = adminRoute<{ kind: string }>("dashboard.view", async (req, { kind }, user) => {
  const q = toQuery(Object.fromEntries(req.nextUrl.searchParams));
  if (kind === "orders") {
    const { rows } = await adminOrders(q, LIMIT);
    return csvResponse("orders", ["Order", "Placed", "Status", "Payment", "Customer", "Phone", "Email", "Fulfilment", "Address", "City", "State", "PIN", "Payment method", "Items", "Subtotal", "Delivery", "Total"],
      rows.map((o) => [o.reference, o.createdAt, o.status, o.paymentStatus, o.customerName, o.phone, o.email, o.fulfilment, o.address, o.city, o.state, o.pincode, o.paymentMethod,
        o.items.map((i) => `${i.quantity} x ${i.brandName} ${i.productName} (${i.variantLabel})`).join("; "), o.subtotal, o.deliveryFee, o.total]));
  }
  if (kind === "inquiries") {
    const { rows } = await adminInquiries(q, LIMIT);
    return csvResponse("inquiries", ["Inquiry", "Received", "Status", "Name", "Phone", "Email", "Product", "Message", "Staff notes"],
      rows.map((i) => [i.reference, i.createdAt, i.status, i.name, i.phone, i.email, i.productName, i.message, i.staffNotes]));
  }
  if (kind === "products") {
    if (!can(user.role, "catalogue.manage")) throw new ApiError(403, "Your role does not allow this.");
    const { rows } = await adminProducts(q, LIMIT);
    return csvResponse("products", ["Product", "Brand", "Category", "Status", "Featured", "SKU", "Colour", "RAM (GB)", "Storage (GB)", "Price", "MRP", "Stock"],
      rows.flatMap((p) => p.variants.map((v) => [p.name, p.brand.name, p.category?.name, p.status, p.featured ? "yes" : "no", v.sku, v.colorName, v.ramGb, v.storageGb, v.price, v.mrp, v.stock])));
  }
  throw new ApiError(404, "Unknown export.");
});
