import type { NextConfig } from "next";

/**
 * Behind a reverse proxy the Host header can differ from the public origin.
 * Accept Server Action POSTs from the configured public origins, plus any
 * extra comma-separated origins in SERVER_ACTION_ORIGINS, so buttons keep
 * working on custom domains and preview deployments.
 */
function allowedActionOrigins(): string[] {
  const raw = [
    process.env.NEXTAUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    ...(process.env.SERVER_ACTION_ORIGINS?.split(",") ?? []),
  ];
  const origins = new Set<string>();
  for (const value of raw) {
    if (!value?.trim()) continue;
    try {
      origins.add(new URL(value.trim()).origin);
    } catch {
      // Ignore malformed values; the request Host origin is still allowed.
    }
  }
  return [...origins];
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
            : []),
        ],
      },
    ];
  },
  experimental: {
    // School Admins upload gallery photos, and the Developer publishes audio,
    // video and PDF resources. The largest single file is capped at 120 MB.
    serverActions: {
      bodySizeLimit: "128mb",
      allowedOrigins: allowedActionOrigins(),
    },
  },
};

export default nextConfig;
