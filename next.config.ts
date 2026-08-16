import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        /**
         * Game art and audio ship with the repo and are served from the CDN,
         * but Next's default for /public is `max-age=0, must-revalidate` — so
         * every visit re-checks all ~25 files before drawing anything. These
         * are content assets that only change when the file itself is replaced,
         * so cache them hard.
         *
         * Trade-off: a returning player keeps the old file for up to a year
         * after you swap one. To force a refresh, change the filename (and its
         * path in gameConfig.ts) rather than overwriting in place.
         */
        source: "/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/audio/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
