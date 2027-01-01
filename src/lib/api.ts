import "server-only";
import { sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { getDb } from "@/db";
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

/** Postgres error code, looking through Drizzle's wrapper. */
function pgCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

function toResponse(error: unknown) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message, fields: error.fields }, { status: error.status });
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".")] ??= issue.message;
    return NextResponse.json({ error: error.issues[0]?.message ?? "Check the form and try again.", fields }, { status: 400 });
  }
  if (error instanceof SyntaxError) return NextResponse.json({ error: "The request was not valid JSON." }, { status: 400 });
  const code = pgCode(error);
  if (code === "23505") return NextResponse.json({ error: "That name, SKU or option already exists. Use a different one." }, { status: 409 });
  if (code === "23503" || code === "23001") return NextResponse.json({ error: "Other records still use this item, so it can't be changed or deleted yet." }, { status: 409 });
  console.error(error);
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

export const clientIp = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

/** Fixed-window limiter in Postgres, so it holds across serverless instances. */
export async function rateLimit(key: string, max: number, seconds: number) {
  const db = await getDb();
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt: sql`now() + make_interval(secs => ${seconds})` })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} < now() then excluded.reset_at else ${rateLimits.resetAt} end`,
      },
    })
    .returning({ count: rateLimits.count });
  if (row.count > max) throw new ApiError(429, "Too many attempts. Wait a few minutes and try again.");
}

export const parseId = (raw: string) => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new ApiError(404, "Not found.");
  return id;
};
