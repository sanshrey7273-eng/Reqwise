import type { NextConfig } from "next";

function buildSupabaseConnectSources(): string {
  const sources = new Set<string>([
    "https://*.supabase.co",
    "wss://*.supabase.co",
  ]);
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      sources.add(parsed.origin);
      sources.add(`wss://${parsed.host}`);
    } catch {
      // Ignore invalid env URL at config eval time.
    }
  }
  return Array.from(sources).join(" ");
}

function buildContentSecurityPolicy(): string {
  const isDev = process.env.NODE_ENV === "development";
  const isHttpsDeployment =
    process.env.VERCEL === "1" || process.env.REQWISE_ENABLE_HSTS === "1";

  const directives = [
    "default-src 'self'",
    // Dev requires 'unsafe-eval' for React dev stacks; production keeps strict script-src without 'unsafe-eval'.
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    `connect-src 'self' ${buildSupabaseConnectSources()}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (isHttpsDeployment) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["pdfkit"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    const isHttpsDeployment =
      process.env.VERCEL === "1" || process.env.REQWISE_ENABLE_HSTS === "1";

    const securityHeaders = [
      {
        key: "Content-Security-Policy",
        value: buildContentSecurityPolicy(),
      },
      {
        key: "X-Content-Type-Options",
        value: "nosniff",
      },
      {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
      },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=()",
      },
      {
        key: "X-Frame-Options",
        value: "DENY",
      },
    ];

    if (isHttpsDeployment) {
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }

    const noStoreHeaders = [
      {
        key: "Cache-Control",
        value: "private, no-store, no-cache, must-revalidate",
      },
    ];

    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/api/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/dashboard/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/settings/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/auth/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/api/projects/:id/clarifications/:path*",
        headers: [
          ...noStoreHeaders,
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/workspace/:path*",
        headers: [
          ...noStoreHeaders,
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/clarify/:path*",
        headers: [
          ...noStoreHeaders,
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      {
        source: "/api/clarify/:path*",
        headers: [
          ...noStoreHeaders,
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
    ];
  },
};

export default nextConfig;
