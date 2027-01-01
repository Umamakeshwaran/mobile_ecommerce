import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { rateLimits, users } from "@/db/schema";
import { ApiError, clientIp, publicRoute, rateLimit } from "@/lib/api";
import { startSession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";

const schema = z.object({ email: z.string().trim().toLowerCase().min(3, "Enter your email").max(200), password: z.string().min(1, "Enter your password").max(200) });
// Checked when the account doesn't exist, so response time doesn't reveal which emails do.
const decoy = hashPassword("not-a-real-account");

export const POST = publicRoute(async (req) => {
  const { email, password } = schema.parse(await req.json());
  const key = `login:${email}`;
  await rateLimit(`login-ip:${clientIp(req)}`, 60, 900);
  await rateLimit(key, 8, 900);
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const ok = await verifyPassword(password, user?.passwordHash ?? (await decoy));
  if (!user || !ok || !user.active) throw new ApiError(401, "That email and password don't match an active account.");
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await startSession(user.id, (req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol).startsWith("https"));
  return { ok: true };
});
