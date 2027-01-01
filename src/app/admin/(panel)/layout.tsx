import { count, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/shell";
import { getDb } from "@/db";
import { inquiries, orders } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { getBrand } from "@/lib/settings";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  const db = await getDb();
  const [brand, [o], [i]] = await Promise.all([getBrand(), db.select({ n: count() }).from(orders).where(eq(orders.status, "pending")), db.select({ n: count() }).from(inquiries).where(eq(inquiries.status, "new"))]);
  return <AdminShell user={user} brand={brand} counts={{ "/admin/orders": o.n, "/admin/inquiries": i.n }}>{children}</AdminShell>;
}
