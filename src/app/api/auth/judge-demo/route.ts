import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getJudgeDemoCredentials } from "@/lib/auth/judge-demo";
import { getUserAppRole, isJudgeDemoUser } from "@/lib/auth/permissions";
import {
  buildJudgeDemoLoginRateLimitRules,
  buildPseudonymousGuestKey,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import { sanitizeRedirectPath } from "@/lib/security/redirects";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const MAX_JUDGE_LOGIN_BODY_BYTES = 2 * 1024;

const JudgeLoginRequestSchema = z
  .object({
    next: z.string().max(300).optional(),
  })
  .strict();

function noStoreJson(
  body: unknown,
  status = 200,
  extraHeaders?: HeadersInit
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
      ...extraHeaders,
    },
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  if (!isSupabaseConfigured()) {
    return noStoreJson(
      {
        error: "Authentication service is not configured.",
        code: "AUTH_UNCONFIGURED",
      },
      503
    );
  }

  const credentials = getJudgeDemoCredentials();
  if (!credentials) {
    return noStoreJson(
      {
        error: "Judge demo login is not configured in this environment.",
        code: "JUDGE_DEMO_UNCONFIGURED",
      },
      503
    );
  }

  const actorKey = buildPseudonymousGuestKey(request);
  const rateDecision = await enforceRateLimitRules(
    buildJudgeDemoLoginRateLimitRules(actorKey)
  );
  if (!rateDecision.allowed) {
    return noStoreJson(
      {
        error:
          rateDecision.message ??
          "Too many judge login attempts. Please wait a moment.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      rateDecision.unavailable ? 503 : 429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(
    request,
    MAX_JUDGE_LOGIN_BODY_BYTES
  );
  if (!bodyResult.ok) {
    return noStoreJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = JudgeLoginRequestSchema.safeParse(bodyResult.parsed ?? {});
  if (!parsed.success) {
    return noStoreJson(
      { error: "Invalid request payload.", code: "VALIDATION_ERROR" },
      400
    );
  }

  const nextPath = sanitizeRedirectPath(parsed.data.next, "/dashboard");
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error || !data.session || !data.user) {
    return noStoreJson(
      {
        error:
          "Unable to authenticate the Judge Demo account right now. Please try again.",
        code: "JUDGE_DEMO_AUTH_FAILED",
      },
      502
    );
  }

  if (!isJudgeDemoUser(data.user)) {
    await supabase.auth.signOut();
    return noStoreJson(
      {
        error: "Demo account role verification failed.",
        code: "FORBIDDEN_ROLE",
      },
      403
    );
  }

  return noStoreJson(
    {
      ok: true,
      role: getUserAppRole(data.user),
      redirectTo: nextPath,
    },
    200
  );
}
