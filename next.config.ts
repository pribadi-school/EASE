import type { NextConfig } from "next";

// The cPanel deploy script sets this: lint and type checks already ran on the
// developer machine, and skipping them keeps the build within shared-hosting memory.
const fastBuild = process.env.EASE_FAST_BUILD === "1";

const nextConfig: NextConfig = {
  // Lets a production build live beside the dev server (NEXT_DIST_DIR=.next-prod).
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  experimental: {
    // Evidence photos and spreadsheet imports go through server actions (files are capped at 4 MB).
    serverActions: { bodySizeLimit: "4.5mb" },
    // Shared hosting caps how many processes and threads an account may start, so the
    // server build uses one worker instead of one per CPU core of the (large) host.
    ...(fastBuild ? { cpus: 1, workerThreads: false } : {}),
  },
  eslint: { ignoreDuringBuilds: fastBuild },
  typescript: { ignoreBuildErrors: fastBuild },
  poweredByHeader: false,
  // "Supervisor" became "invigilator": old links and bookmarks still arrive.
  async redirects() {
    return [
      { source: "/supervisor", destination: "/invigilator", permanent: false },
      { source: "/supervisor/:path*", destination: "/invigilator/:path*", permanent: false },
      { source: "/admin/supervisors", destination: "/admin/invigilators", permanent: false },
    ];
  },
};

export default nextConfig;
