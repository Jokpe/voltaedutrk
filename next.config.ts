import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // School Admins upload gallery photos, and the Developer publishes audio,
    // video and PDF resources. The largest single file is capped at 120 MB.
    serverActions: { bodySizeLimit: "128mb" },
  },
};

export default nextConfig;
