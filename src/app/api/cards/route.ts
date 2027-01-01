import { publicRoute } from "@/lib/api";
import { cardsByIds } from "@/lib/catalogue";

export const GET = publicRoute(async (req) => {
  const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2147483647);
  return { cards: await cardsByIds([...new Set(ids)].slice(0, 60)) };
});
