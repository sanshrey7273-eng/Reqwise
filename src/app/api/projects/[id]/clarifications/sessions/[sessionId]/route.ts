import { NextResponse, type NextRequest } from "next/server";
import {
  buildClarificationSessionRateLimitRules,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import {
  getProjectClarificationSessionDetail,
  revokeProjectClarificationSession,
} from "@/lib/supabase/clarification-sessions";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { RevokeClarificationSessionRequestSchema } from "@/lib/validation/clarification-schema";
import { UuidSchema } from "@/lib/validation/project-schema";

const MAX_REVOKE_BODY_BYTES = 4 * 1024;

function noStoreRevokeJson(
  body: unknown,
  status = 200,
  extraHeaders?: HeadersInit
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string; sessionId: string }> }
): Promise<NextResponse> {
  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreRevokeJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id, sessionId } = await context.params;
  if (!UuidSchema.safeParse(id).success || !UuidSchema.safeParse(sessionId).success) {
    return noStoreRevokeJson(
      { error: "Invalid project or session identifier.", code: "INVALID_ID" },
      400
    );
  }

  try {
    const result = await getProjectClarificationSessionDetail(
      auth.supabase,
      id,
      sessionId
    );
    if (!result.ok) {
      return noStoreRevokeJson(
        { error: result.message, code: result.code },
        result.status
      );
    }

    return noStoreRevokeJson(result.detail, 200);
  } catch {
    return noStoreRevokeJson(
      { error: "Unable to load clarification session.", code: "DB_ERROR" },
      500
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; sessionId: string }> }
): Promise<NextResponse> {
  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreRevokeJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id, sessionId } = await context.params;
  if (!UuidSchema.safeParse(id).success || !UuidSchema.safeParse(sessionId).success) {
    return noStoreRevokeJson(
      { error: "Invalid project or session identifier.", code: "INVALID_ID" },
      400
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildClarificationSessionRateLimitRules(auth.user.id)
  );
  if (!rateDecision.allowed) {
    return noStoreRevokeJson(
      {
        error: rateDecision.message ?? "Too many clarification link requests.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      rateDecision.unavailable ? 503 : 429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_REVOKE_BODY_BYTES);
  if (!bodyResult.ok) {
    return noStoreRevokeJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = RevokeClarificationSessionRequestSchema.safeParse(
    bodyResult.parsed
  );
  if (!parsed.success) {
    return noStoreRevokeJson(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid revocation request body.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  try {
    const result = await revokeProjectClarificationSession(
      auth.supabase,
      id,
      sessionId
    );
    if (!result.ok) {
      return noStoreRevokeJson(
        { error: result.message, code: result.code },
        result.status
      );
    }

    return noStoreRevokeJson({ session: result.session }, 200);
  } catch {
    return noStoreRevokeJson(
      { error: "Unable to revoke clarification session.", code: "DB_ERROR" },
      500
    );
  }
}
