export const ORDER_STATUSES = ["pending", "confirmed", "packed", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const PAYMENT_STATUSES = ["unpaid", "paid", "refunded"] as const;
export const INQUIRY_STATUSES = ["new", "contacted", "closed"] as const;
export const ROLES = ["admin", "manager", "staff"] as const;
export type Role = (typeof ROLES)[number];
export const VIEWS = ["angle", "front", "back", "side", "camera", "other"] as const;
export const MAX_QTY = 5;
export const MAX_COMPARE = 4;

/** Cancelled and delivered are final: stock has already been returned or handed over. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export const PERMISSIONS = {
  "dashboard.view": ["admin", "manager", "staff"],
  "orders.manage": ["admin", "manager", "staff"],
  "inquiries.manage": ["admin", "manager", "staff"],
  "catalogue.manage": ["admin", "manager"],
  "banners.manage": ["admin", "manager"],
  "settings.manage": ["admin"],
  "users.manage": ["admin"],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof PERMISSIONS;
export const can = (role: Role, permission: Permission) => (PERMISSIONS[permission] as readonly Role[]).includes(role);

export const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
