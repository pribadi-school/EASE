import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a production build live beside the dev server (NEXT_DIST_DIR=.next-prod).
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  experimental: {
    // Evidence photos and spreadsheet imports go through server actions; Vercel caps request bodies at 4.5 MB.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  poweredByHeader: false,
};

export default nextConfig;
