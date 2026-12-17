import { NextResponse, type NextRequest } from "next/server";
import {
  resolveTrustedAppOrigin,
  sanitizeRedirectPath,
} from "@/lib/security/redirects";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const origin = resolveTrustedAppOrigin(request);
  const code = searchParams.get("code")?.trim();
  const errorParam = searchParams.get("error")?.trim().toLowerCase();
  const errorCode = searchParams.get("error_code")?.trim().toLowerCase();
  const next = sanitizeRedirectPath(searchParams.get("next"), "/dashboard");

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=auth_unconfigured`);
  }

  if (errorCode === "otp_expired") {
    return NextResponse.redirect(`${origin}/login?error=verification_failed`);
  }

  if (errorParam) {
    return NextResponse.redirect(`${origin}/login?error=auth_exchange_failed`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=invalid_auth_link`);
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=auth_exchange_failed`);
    }

    return NextResponse.redirect(`${origin}${next}`);
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth_exchange_failed`);
  }
}
