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

  // Disallow protocol-relative URLs (//evil.com), backslashes, or control characters.
  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\r\n\t]/.test(trimmed)
  ) {
    return fallback;
  }

  return trimmed;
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
