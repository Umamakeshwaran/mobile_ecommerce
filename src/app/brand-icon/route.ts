import { onColor } from "@/lib/color";
import { getBrand } from "@/lib/settings";

/** Default favicon, drawn in the current brand colour. */
export async function GET() {
  const { primary } = await getBrand();
  const on = onColor(primary);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="5" y="1" width="22" height="30" rx="6" fill="${primary}"/><circle cx="12" cy="8.5" r="3" fill="${on}"/><circle cx="12" cy="16" r="3" fill="${on}"/></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-cache" } });
}
