import type { NextRequest } from "next/server";

/**
 * Validates relative redirect targets to prevent open-redirect vulnerabilities.
 * Only permits same-origin relative paths starting with a single '/'.
 */
export function sanitizeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!candidate || typeof candidate !== "string") {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/")) {
    return fallback;
  }

  // Disallow protocol-relative paths, backslashes, control characters, or explicit schemes.
  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\x00-\x1F\x7F]/.test(trimmed)
  ) {
    return fallback;
  }

  // Reject encoded slash or scheme obfuscation such as /%2f/evil.com or /%5cevil.com
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }

  if (
    decoded.startsWith("//") ||
    decoded.startsWith("/\\") ||
    decoded.includes("\\") ||
    /^\s*\/?\s*(?:javascript|data|vbscript|https?):/i.test(decoded) ||
    /[\x00-\x1F\x7F]/.test(decoded)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "https://reqwise.invalid");
    if (
      parsed.origin !== "https://reqwise.invalid" ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function isProtectedPathname(pathname: string): boolean {
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    return true;
  }
  if (pathname === "/settings" || pathname.startsWith("/settings/")) {
    return true;
  }
  if (pathname.startsWith("/workspace/") && pathname !== "/workspace/new") {
    return true;
  }
  return false;
}

/**
 * Resolves the canonical application origin for auth redirects without trusting
 * arbitrary Host or X-Forwarded-Host headers in production deployments.
 */
export function resolveTrustedAppOrigin(request: NextRequest): string {
  const isVercelPreview = process.env.VERCEL_ENV === "preview";
  const previewCandidates = [
    process.env.VERCEL_BRANCH_URL?.trim(),
    process.env.VERCEL_URL?.trim(),
  ]
    .filter((v): v is string => Boolean(v))
    .map((host) => `https://${host.replace(/^https?:\/\//i, "")}`);

  if (isVercelPreview && previewCandidates.includes(request.nextUrl.origin)) {
    return request.nextUrl.origin;
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fall through to Vercel/request check if misconfigured.
    }
  }

  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (
    process.env.VERCEL_ENV === "production" &&
    prodUrl &&
    process.env.NODE_ENV === "production"
  ) {
    return `https://${prodUrl.replace(/^https?:\/\//i, "")}`;
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl && process.env.NODE_ENV === "production") {
    return `https://${vercelUrl.replace(/^https?:\/\//i, "")}`;
  }

  return request.nextUrl.origin;
}
