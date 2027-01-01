import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { inquiries } from "@/db/schema";
import { adminRoute, ApiError, parseId } from "@/lib/api";
import { INQUIRY_STATUSES } from "@/lib/constants";

type P = { id: string };
const schema = z.object({ status: z.enum(INQUIRY_STATUSES).optional(), staffNotes: z.string().trim().max(1000).optional() });

export const PATCH = adminRoute<P>("inquiries.manage", async (req, { id }) => {
  const rows = await (await getDb()).update(inquiries).set({ ...schema.parse(await req.json()), updatedAt: new Date() }).where(eq(inquiries.id, parseId(id))).returning({ id: inquiries.id });
  if (!rows.length) throw new ApiError(404, "This inquiry no longer exists.");
});
export const DELETE = adminRoute<P>("users.manage", async (_req, { id }) => {
  await (await getDb()).delete(inquiries).where(eq(inquiries.id, parseId(id)));
});
