import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  isProtectedPathname,
  sanitizeRedirectPath,
} from "@/lib/security/redirects";
import {
  getSupabasePublicConfig,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  if (!isSupabaseConfigured()) {
    if (isProtectedPathname(request.nextUrl.pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  const { url, publishableKey } = getSupabasePublicConfig();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Validate JWT signature and refresh expired tokens safely via getClaims().
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const isAuthenticated = !error && Boolean(claimsData?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!isAuthenticated && isProtectedPathname(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set(
      "next",
      sanitizeRedirectPath(`${pathname}${search}`, "/dashboard")
    );
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthenticated && (pathname === "/login" || pathname === "/signup")) {
    const nextDest = sanitizeRedirectPath(
      request.nextUrl.searchParams.get("next"),
      "/dashboard"
    );
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = nextDest;
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (
    isProtectedPathname(pathname) ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/clarify/") ||
    pathname.startsWith("/api/clarify/")
  ) {
    supabaseResponse.headers.set(
      "Cache-Control",
      "private, no-store, no-cache, must-revalidate"
    );
  }

  if (pathname.startsWith("/clarify/") || pathname.startsWith("/api/clarify/")) {
    supabaseResponse.headers.set("Referrer-Policy", "no-referrer");
    supabaseResponse.headers.set(
      "X-Robots-Tag",
      "noindex, nofollow, noarchive"
    );
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
