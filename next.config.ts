import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Document uploads are up to 8 MB (see src/lib/form.ts).
  experimental: { serverActions: { bodySizeLimit: "9mb" } },
  cacheComponents: true,
  partialPrefetching: true,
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
