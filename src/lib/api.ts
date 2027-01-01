import "server-only";
import { eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { transact } from "@/db";
import { connectionProblem, mysqlError } from "@/db/config";
import { rateLimits } from "@/db/schema";
import { getUser, type SessionUser } from "./auth";
import { can, type Permission } from "./constants";

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

type Params = Record<string, string | string[]>;
type Ctx<P> = { params: Promise<P> };

function toResponse(error: unknown) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message, fields: error.fields }, { status: error.status });
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".")] ??= issue.message;
    return NextResponse.json({ error: error.issues[0]?.message ?? "Check the form and try again.", fields }, { status: 400 });
  }
  if (error instanceof SyntaxError) return NextResponse.json({ error: "The request was not valid JSON." }, { status: 400 });
  const { code, sqlMessage } = mysqlError(error);
  if (code === "ER_DUP_ENTRY") return NextResponse.json({ error: "That name, SKU or option already exists. Use a different one." }, { status: 409 });
  if (code === "ER_ROW_IS_REFERENCED_2" || code === "ER_NO_REFERENCED_ROW_2") return NextResponse.json({ error: "Other records still use this item, so it can't be changed or deleted yet." }, { status: 409 });
  if (code === "ER_DATA_TOO_LONG") return NextResponse.json({ error: "One of the values is too long. Shorten it and try again." }, { status: 400 });
  const offline = connectionProblem(error);
  if (offline) {
    console.error(`Database: ${offline}`);
    return NextResponse.json({ error: "The shop's database isn't available right now. Try again in a moment." }, { status: 503 });
  }
  // Only the driver's own text for database errors: Drizzle's wrapper repeats customer details.
  console.error(code && sqlMessage ? `Database: ${code} ${sqlMessage}` : error);
  return NextResponse.json({ error: "Something went wrong on our side. Try again in a moment." }, { status: 500 });
}

function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || req.method === "GET") return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost: string | undefined;
  try { originHost = new URL(origin).host; } catch { /* "null" origin */ }
  if (originHost !== host) throw new ApiError(403, "Cross-site requests are not allowed.");
}

export function publicRoute<P extends Params = Params>(handler: (req: NextRequest, params: P) => Promise<unknown>) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      assertSameOrigin(req);
      const result = await handler(req, await ctx.params);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return toResponse(error);
    }
  };
}

export function adminRoute<P extends Params = Params>(
  permission: Permission,
  handler: (req: NextRequest, params: P, user: SessionUser) => Promise<unknown>,
) {
  return publicRoute<P>(async (req, params) => {
    const user = await getUser();
    if (!user) throw new ApiError(401, "Your session has ended. Sign in again.");
    if (!can(user.role, permission)) throw new ApiError(403, "Your role does not allow this.");
    return handler(req, params, user);
  });
}

/** The visitor's address as written by our own proxy. Entries further left can be invented by the visitor. */
export function clientIp(req: NextRequest) {
  const chain = (req.headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const own = chain[Math.max(0, chain.length - Number(process.env.TRUSTED_PROXIES || 1))] ?? "local";
  // IIS adds the port: 203.0.113.5:51234 or [2001:db8::1]:51234
  return own.replace(/^\[(.+)\](:\d+)?$/, "$1").replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, "$1").slice(0, 45);
}

/** Fixed-window limiter in MySQL, so it survives restarts. */
export async function rateLimit(key: string, max: number, seconds: number) {
  const later = sql`utc_timestamp(3) + interval ${seconds} second`;
  const [row] = await transact(async (tx) => {
    // MySQL assigns left to right, so "count" must be set while reset_at still holds the old value.
    await tx.execute(sql`insert into ${rateLimits} (\`key\`, \`count\`, \`reset_at\`) values (${key}, 1, ${later})
      on duplicate key update \`count\` = if(\`reset_at\` < utc_timestamp(3), 1, \`count\` + 1), \`reset_at\` = if(\`reset_at\` < utc_timestamp(3), ${later}, \`reset_at\`)`);
    return tx.select({ count: rateLimits.count }).from(rateLimits).where(eq(rateLimits.key, key));
  });
  if (row.count > max) throw new ApiError(429, "Too many attempts. Wait a few minutes and try again.");
}

export const parseId = (raw: string) => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new ApiError(404, "Not found.");
  return id;
};
