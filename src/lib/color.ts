// WCAG contrast helpers shared by the server theme and the admin live preview.

type Rgb = [number, number, number];

export const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

const toRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (rgb: Rgb) => "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");

export function mix(a: string, b: string, weight: number): string {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex(x.map((c, i) => c + (y[i] - c) * weight) as Rgb);
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better. Always at least 4.5:1. */
export const onColor = (fill: string) => (contrast("#ffffff", fill) >= contrast("#000000", fill) ? "#ffffff" : "#000000");

/** The colour itself when legible on `surface`, otherwise the nearest shade of it that is. */
export function readableOn(color: string, surface: string, ratio = 4.5): string {
  const target = luminance(surface) > 0.18 ? "#000000" : "#ffffff";
  for (let w = 0; w <= 1; w += 0.04) {
    const candidate = mix(color, target, w);
    if (contrast(candidate, surface) >= ratio) return candidate;
  }
  return target;
}
