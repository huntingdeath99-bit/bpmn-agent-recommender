import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    agentUpgrade: "security",
  },
  // Prevent @vercel/nft from scanning the iCloud-excluded node_modules.nosync target directory as user files
  outputFileTracingExcludes: {
    "*": ["**/node_modules.nosync/**"],
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        condition: { not: "foreign" },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
