import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { publicRoute } from "@/lib/api";

export const dynamic = "force-dynamic";
/** For startup scripts and monitoring: 200 when the app and its database answer, otherwise 503. */
export const GET = publicRoute(async () => { await (await getDb()).execute(sql`select 1`); });
