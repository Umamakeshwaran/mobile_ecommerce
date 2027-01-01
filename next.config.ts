import type { NextConfig } from "next";

// Uploaded media on S3-compatible storage is served from its public URL, so that
// host has to be known at build time for next/image.
const publicMedia = process.env.S3_PUBLIC_URL ? new URL(process.env.S3_PUBLIC_URL) : null;

const nextConfig: NextConfig = {
  // "npm run package:plesk" builds a self-contained copy next to the normal build.
  ...(process.env.PLESK_PACKAGE ? { output: "standalone" as const, distDir: ".next-plesk" } : {}),
  serverExternalPackages: ["mssql", "sharp"],
  poweredByHeader: false,
  images: {
    formats: ["image/webp"],
    minimumCacheTTL: 86400,
    remotePatterns: publicMedia
      ? [{ protocol: publicMedia.protocol.replace(":", "") as "http" | "https", hostname: publicMedia.hostname, port: publicMedia.port }]
      : [],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
        ],
      },
      { source: "/demo/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
    ];
  },
};

export default nextConfig;
