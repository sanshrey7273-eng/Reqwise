import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import {
  buildMutationRateLimitRules,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import { reviewProjectClarificationProposalsBatch } from "@/lib/supabase/clarification-sessions";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { ReviewClarificationProposalsRequestSchema } from "@/lib/validation/clarification-schema";
import { UuidSchema } from "@/lib/validation/project-schema";

const MAX_REVIEW_BODY_BYTES = 16 * 1024;

function noStoreReviewJson(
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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; sessionId: string }> }
): Promise<NextResponse> {
  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreReviewJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id, sessionId } = await context.params;
  if (
    !UuidSchema.safeParse(id).success ||
    !UuidSchema.safeParse(sessionId).success
  ) {
    return noStoreReviewJson(
      { error: "Invalid project or session identifier.", code: "INVALID_ID" },
      400
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildMutationRateLimitRules(auth.user.id)
  );
  if (!rateDecision.allowed) {
    return noStoreReviewJson(
      {
        error:
          rateDecision.message ??
          "Too many proposal review requests. Please wait shortly.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      rateDecision.unavailable ? 503 : 429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_REVIEW_BODY_BYTES);
  if (!bodyResult.ok) {
    return noStoreReviewJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = ReviewClarificationProposalsRequestSchema.safeParse(
    bodyResult.parsed
  );
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return noStoreReviewJson(
      {
        error: issue?.message ?? "Invalid proposal review payload.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  try {
    const result = await reviewProjectClarificationProposalsBatch(
      auth.supabase,
      id,
      sessionId,
      parsed.data.proposalIds,
      parsed.data.decision
    );

    if (!result.ok) {
      return noStoreReviewJson(
        { error: result.message, code: result.code },
        result.status
      );
    }

    if (parsed.data.decision === "approved") {
      revalidatePath(`/workspace/${id}`);
      revalidatePath("/dashboard");
    }

    return noStoreReviewJson(result.data, 200);
  } catch {
    return noStoreReviewJson(
      { error: "Unable to complete proposal review.", code: "DB_ERROR" },
      500
    );
  }
}
