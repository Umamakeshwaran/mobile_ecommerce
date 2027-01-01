// Renders every demo image, 360° sequence and GLB model from the parametric phone.
// Usage: npm run media:generate [-- product-slug …]
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import sharp from "sharp";
import { products, slug, SPIN_FRAMES, VIEWS } from "./catalogue.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, "../../public/demo");
const only = process.argv.slice(2);
const WORKERS = 4;

const bundle = await build({ entryPoints: [path.join(here, "stage.mjs")], bundle: true, write: false, format: "iife", minify: true });
// A hardware GPU is many times faster; CI machines fall back to software rendering.
const browser = await chromium.launch({
  channel: "chromium",
  args: process.env.SOFTWARE_GL ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--ignore-gpu-blocklist", "--enable-gpu"],
});
const webp = (b64, size, quality) => sharp(Buffer.from(b64, "base64")).resize(size).webp({ quality, alphaQuality: 90 }).toBuffer();

const jobs = products.filter((p) => !only.length || only.includes(p.slug)).flatMap((p) => p.colors.map((color, i) => ({ p, color, first: i === 0 })));
let done = 0;

async function worker() {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.setContent("<!doctype html><title>stage</title>");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.waitForFunction(() => window.ready);
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { p, color, first } = job;
    const dir = path.join(out, p.slug, slug(color.name));
    await mkdir(dir, { recursive: true });
    for (const view of VIEWS) {
      const png = await page.evaluate(([d, h, v]) => window.renderView(d, h, v, 1600), [p.design, color.hex, view]);
      await writeFile(path.join(dir, `${view}.webp`), await webp(png, 1100, 84));
    }
    if (p.spin) {
      const frames = await page.evaluate(([d, h, n]) => window.renderSpin(d, h, n, 1080), [p.design, color.hex, SPIN_FRAMES]);
      await Promise.all(frames.map(async (f, i) => writeFile(path.join(dir, `spin-${String(i).padStart(2, "0")}.webp`), await webp(f, 720, 78))));
    }
    if (p.model && first) {
      const glb = await page.evaluate(([d, h]) => window.exportModel(d, h), [p.design, color.hex]);
      await writeFile(path.join(out, p.slug, "model.glb"), Buffer.from(glb, "base64"));
    }
    console.log(`${++done} ${p.slug} / ${color.name}`);
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));
await browser.close();
