import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { hashPassword } from "@/lib/password";

type P = { id: string };
const schema = z.object({ role: z.enum(ROLES).optional(), active: z.boolean().optional(), password: z.string().min(10, "Use at least 10 characters").max(200).optional() });

export const PATCH = adminRoute<P>("users.manage", async (req, { id: raw }, me) => {
  const id = parseId(raw);
  const { password, ...changes } = schema.parse(await req.json());
  // Guarantees there is always at least one admin who can still sign in.
  if (id === me.id && (changes.active === false || (changes.role && changes.role !== "admin"))) throw new ApiError(409, "You can't remove your own admin access. Ask another admin to do it.");
  const db = await getDb();
  const [row] = await db.update(users).set({ ...changes, ...(password ? { passwordHash: await hashPassword(password) } : {}), email: undefined }).where(eq(users.id, id)).returning({ id: users.id });
  if (!row) throw new ApiError(404, "This person no longer has an account.");
  if (password || changes.active === false) await db.delete(sessions).where(eq(sessions.userId, id));
});

export const DELETE = adminRoute<P>("users.manage", async (_req, { id: raw }, me) => {
  const id = parseId(raw);
  if (id === me.id) throw new ApiError(409, "You can't delete your own account.");
  await (await getDb()).delete(users).where(and(eq(users.id, id), ne(users.id, me.id)));
});
