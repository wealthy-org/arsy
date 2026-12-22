import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The pool list and the activity page are now tabs of the vault page.
  async redirects() {
    return [
      { source: "/app/pools", destination: "/app", permanent: false },
      { source: "/app/activity", destination: "/app?tab=stats", permanent: false },
    ];
  },


};

export default nextConfig;
