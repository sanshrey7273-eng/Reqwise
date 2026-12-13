import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import {
  resolveTrustedAppOrigin,
  sanitizeRedirectPath,
} from "@/lib/security/redirects";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "recovery",
  "invite",
  "email_change",
  "email",
]);

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const origin = resolveTrustedAppOrigin(request);
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const next = sanitizeRedirectPath(
    searchParams.get("next"),
    rawType === "recovery" ? "/reset-password" : "/dashboard"
  );

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=auth_unconfigured`);
  }

  if (
    !tokenHash ||
    !rawType ||
    !ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)
  ) {
    return NextResponse.redirect(`${origin}/login?error=invalid_auth_link`);
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });

    if (error) {
      return NextResponse.redirect(`${origin}/login?error=verification_failed`);
    }

    return NextResponse.redirect(`${origin}${next}`);
  } catch {
    return NextResponse.redirect(`${origin}/login?error=verification_failed`);
  }
}
