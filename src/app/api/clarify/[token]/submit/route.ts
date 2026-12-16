import { NextResponse, type NextRequest } from "next/server";
import {
  buildPseudonymousGuestKey,
  buildPublicClarifySubmitRateLimitRules,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import { submitPublicClarificationAnswers } from "@/lib/supabase/public-clarifications";
import { SubmitPublicClarificationBodySchema } from "@/lib/validation/clarification-schema";

const MAX_SUBMIT_ANSWERS_BYTES = 128 * 1024;

function noStoreSubmitJson(
  body: unknown,
  status = 200,
  extraHeaders?: HeadersInit
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
): Promise<NextResponse> {
  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  const guestKey = buildPseudonymousGuestKey(request);
  const rateDecision = await enforceRateLimitRules(
    buildPublicClarifySubmitRateLimitRules(guestKey)
  );
  if (!rateDecision.allowed) {
    return noStoreSubmitJson(
      {
        status: "error",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
        error:
          rateDecision.message ??
          "Too many clarification submission attempts. Please wait a minute.",
      },
      rateDecision.unavailable ? 503 : 429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(
    request,
    MAX_SUBMIT_ANSWERS_BYTES
  );
  if (!bodyResult.ok) {
    return noStoreSubmitJson(
      {
        status: "error",
        code: bodyResult.code,
        error: bodyResult.message,
      },
      bodyResult.status
    );
  }

  const parsed = SubmitPublicClarificationBodySchema.safeParse(bodyResult.parsed);
  if (!parsed.success) {
    return noStoreSubmitJson(
      {
        status: "error",
        code: "VALIDATION_ERROR",
        error:
          parsed.error.issues[0]?.message ??
          "Invalid clarification answers payload.",
      },
      400
    );
  }

  const { token } = await context.params;
  const result = await submitPublicClarificationAnswers(
    token,
    parsed.data.answers
  );

  return noStoreSubmitJson(result.body, result.httpStatus);
}
