import { NextResponse, type NextRequest } from "next/server";
import { resolveTrustedAppOrigin } from "@/lib/security/redirects";
import { verifySameOriginRequest } from "@/lib/security/request-guards";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { parseConfirmLinkParams } from "@/lib/supabase/confirm-auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function redirectSeeOther(url: string): NextResponse {
  return NextResponse.redirect(url, {
    status: 303,
    headers: {
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
    },
  });
}

function readFormField(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" ? value : null;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const originError = verifySameOriginRequest(request);
  if (originError) {
    return originError;
  }

  const origin = resolveTrustedAppOrigin(request);

  if (!isSupabaseConfigured()) {
    return redirectSeeOther(`${origin}/login?error=auth_unconfigured`);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return redirectSeeOther(`${origin}/login?error=invalid_auth_link`);
  }

  const parsed = parseConfirmLinkParams(
    readFormField(formData, "token_hash"),
    readFormField(formData, "type"),
    readFormField(formData, "next")
  );

  if (!parsed.valid) {
    return redirectSeeOther(`${origin}/login?error=invalid_auth_link`);
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.verifyOtp({
      type: parsed.type,
      token_hash: parsed.tokenHash,
    });

    if (error) {
      return redirectSeeOther(`${origin}/login?error=verification_failed`);
    }

    return redirectSeeOther(`${origin}${parsed.nextPath}`);
  } catch {
    return redirectSeeOther(`${origin}/login?error=verification_failed`);
  }
}
