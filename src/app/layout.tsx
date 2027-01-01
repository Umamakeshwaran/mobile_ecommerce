import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/toast";
import { brandCss } from "@/lib/brand";
import { getBrand, siteUrl } from "@/lib/settings";
import "./globals.css";

// Branding, prices and stock come from the database on every request, so admin
// changes show up without a rebuild.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrand();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${brand.companyName}: smartphones you can inspect before you buy`, template: `%s | ${brand.companyName}` },
    description: brand.tagline,
    openGraph: { siteName: brand.companyName, type: "website" },
    icons: { icon: brand.faviconUrl ?? `/brand-icon?c=${brand.primary.slice(1)}` },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Runs before first paint so a saved dark preference does not flash light.
const themeScript = `try{if(localStorage.getItem("theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const brand = await getBrand();
  return (
    <html lang="en-IN" data-theme="light" suppressHydrationWarning>
      <head>
        <style id="brand-vars" dangerouslySetInnerHTML={{ __html: brandCss(brand) }} />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
