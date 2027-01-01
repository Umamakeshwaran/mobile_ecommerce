import { z } from "zod";
import { isHex, onColor, readableOn } from "./color";

const hex = z.string().trim().refine(isHex, "Use a 6-digit HEX colour such as #2438D6");
const phone = z.string().trim().regex(/^\+?[0-9][0-9 ()-]{7,18}$/, "Enter a valid phone number");
/** Uploaded media path or an https URL. Blocks javascript: and data: links. */
export const mediaUrl = z.string().trim().max(600).regex(/^(\/(?!\/)|https?:\/\/)/, "Use an uploaded file or an https link");

export const brandSchema = z.object({
  companyName: z.string().trim().min(2, "Enter a company name").max(40, "Keep the name under 40 characters"),
  tagline: z.string().trim().min(4, "Enter a tagline").max(140, "Keep the tagline under 140 characters"),
  logoUrl: mediaUrl.nullable(),
  faviconUrl: mediaUrl.nullable(),
  primary: hex,
  secondary: hex,
  phone,
  email: z.email("Enter a valid email address"),
  whatsapp: phone,
  address: z.string().trim().max(200),
  hours: z.string().trim().max(120),
});

export type Brand = z.infer<typeof brandSchema>;

export const DEFAULT_BRAND: Brand = {
  companyName: "Handset House",
  tagline: "Turn it over. Zoom in. Know the phone before you hold it.",
  logoUrl: null,
  faviconUrl: null,
  primary: "#2438D6",
  secondary: "#C2410C",
  phone: "+91 90000 00000",
  email: "hello@example.com",
  whatsapp: "+91 90000 00000",
  address: "12 Demo Street, Chennai 600001",
  hours: "Monday to Saturday, 10 am to 8 pm",
};

// Page surfaces the brand colours have to stay legible on (see globals.css).
const LIGHT = "#eceef1";
const DARK = "#23272d";

/** Every brand-dependent CSS variable, for each theme. */
export function brandVars(b: Pick<Brand, "primary" | "secondary">) {
  const forSurface = (surface: string) => ({
    "--brand": b.primary,
    "--on-brand": onColor(b.primary),
    "--brand-text": readableOn(b.primary, surface),
    "--brand-edge": readableOn(b.primary, surface, 3),
    "--accent": b.secondary,
    "--on-accent": onColor(b.secondary),
    "--accent-text": readableOn(b.secondary, surface),
  });
  return { light: forSurface(LIGHT), dark: forSurface(DARK) };
}

export function brandCss(b: Brand): string {
  const { light, dark } = brandVars(b);
  const block = (vars: Record<string, string>) => Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(";");
  return `:root{${block(light)}}[data-theme="dark"]{${block(dark)}}`;
}

export const telHref = (value: string) => `tel:${value.replace(/[^+\d]/g, "")}`;
export const whatsappHref = (number: string, text: string) =>
  `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
