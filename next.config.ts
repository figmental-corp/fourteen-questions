import type { NextConfig } from "next";

// Cache Components is off for the MVP: almost every app page is per-user and
// session-dependent (Clerk). Revisit for marketing pages later. See docs D-32.
const nextConfig: NextConfig = {
  // `next dev` logs Server Function arguments, which would print birth dates and zips.
  logging: { serverFunctions: false },
  // Photos may be 4 MB; the rest is room for the multipart wrapping. Vercel stops at 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4.2mb" } },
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
