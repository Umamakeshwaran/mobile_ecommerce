import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/shell";
import { UserManager } from "@/components/admin/user-manager";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requirePage } from "@/lib/auth";
import { when } from "@/lib/format";

export const metadata: Metadata = { title: "Team" };
export default async function Team() {
  const me = await requirePage("users.manage");
  const rows = await (await getDb()).select().from(users).orderBy(asc(users.id));
  // Mapped by hand so password hashes never reach the browser.
  return <><PageTitle title="Team" /><UserManager me={me.id} users={rows.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, active: u.active, lastLogin: u.lastLoginAt ? when(u.lastLoginAt) : "Never" }))} /></>;
}
