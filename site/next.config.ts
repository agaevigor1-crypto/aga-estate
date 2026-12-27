import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/instagram-news/card": ["./app/lib/Geist-Regular.ttf"],
  },
  // Browsers must notice a new service worker at once.
  async headers() {
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      { source: "/podbor/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "X-Frame-Options", value: "DENY" }] }];
  },
  // Закрытая паролем копия «Подбора квартир», см. scripts/podbor-pack.mjs
  async rewrites() {
    return [{ source: "/podbor", destination: "/podbor/index.html" }];
  },
  /* config options here */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

