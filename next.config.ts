import type { NextConfig } from "next";

// Cache Components is off for the MVP: almost every app page is per-user and
// session-dependent (Clerk). Revisit for marketing pages later. See docs D-32.
const nextConfig: NextConfig = {
  // `next dev` logs Server Function arguments, which would print birth dates and zips.
  logging: { serverFunctions: false },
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
