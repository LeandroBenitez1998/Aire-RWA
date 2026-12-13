import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // /demo used to switch roles with ?rol=; the tenant now has their own portal.
  async redirects() {
    return [
      {
        source: "/demo",
        has: [{ type: "query", key: "rol", value: "inquilino" }],
        destination: "/inquilino",
        permanent: false,
      },
    ];
  },
  turbopack: {
    // The repo root, so the linked off-chain library (file:../off-chain) and its
    // settings.json resolve; Turbopack ignores files outside its root.
    root: path.join(__dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
