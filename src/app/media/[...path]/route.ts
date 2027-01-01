import { readFile } from "node:fs/promises";
import path from "node:path";
import { uploadDir } from "@/lib/storage";

const TYPES: Record<string, string> = { ".webp": "image/webp", ".png": "image/png", ".glb": "model/gltf-binary" };

/** Serves uploads when STORAGE_DRIVER=local. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const root = uploadDir();
  const file = path.resolve(/* turbopackIgnore: true */ root, ...(await params).path);
  const type = TYPES[path.extname(file)];
  if (!type || !file.startsWith(root + path.sep)) return new Response("Not found", { status: 404 });
  try {
    return new Response(new Uint8Array(await readFile(file)), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
