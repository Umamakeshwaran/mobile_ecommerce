// Contact sheet for eyeballing renders: node scripts/demo-media/sheet.mjs out.png slug/colour …
import sharp from "sharp";
import { VIEWS } from "./catalogue.mjs";
const [, , out, ...dirs] = process.argv;
const tiles = await Promise.all(dirs.flatMap((dir, row) => VIEWS.map(async (view, col) => ({
  input: await sharp(`public/demo/${dir}/${view}.webp`).resize(400).toBuffer(), left: col * 400, top: row * 400,
}))));
await sharp({ create: { width: VIEWS.length * 400, height: dirs.length * 400, channels: 3, background: "#e4e7eb" } }).composite(tiles).png().toFile(out);
