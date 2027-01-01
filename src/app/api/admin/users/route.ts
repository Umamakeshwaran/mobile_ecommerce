import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { adminRoute } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { hashPassword } from "@/lib/password";

const schema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(80),
  email: z.email("Enter a valid email address").trim().toLowerCase(),
  role: z.enum(ROLES),
  password: z.string().min(10, "Use at least 10 characters").max(200),
});

export const POST = adminRoute("users.manage", async (req) => {
  const { password, ...input } = schema.parse(await req.json());
  const [row] = await (await getDb()).insert(users).values({ ...input, passwordHash: await hashPassword(password) }).returning({ id: users.id });
  return row;
});
