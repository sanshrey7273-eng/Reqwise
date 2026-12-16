import { NextResponse, type NextRequest } from "next/server";
import {
  buildPseudonymousGuestKey,
  buildPublicClarifyReadRateLimitRules,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import { lookupPublicClarificationSession } from "@/lib/supabase/public-clarifications";

function buildPublicClarifyHeaders(extraHeaders?: HeadersInit): HeadersInit {
  return {
    "Cache-Control": "private, no-store, no-cache, must-revalidate",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
): Promise<NextResponse> {
  const guestKey = buildPseudonymousGuestKey(request);
  const rateDecision = await enforceRateLimitRules(
    buildPublicClarifyReadRateLimitRules(guestKey)
  );

  if (!rateDecision.allowed) {
    return NextResponse.json(
      {
        status: "error" as const,
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
        error:
          rateDecision.message ??
          "Too many clarification link requests. Please retry shortly.",
        questionnaireReady: false,
        submissionReady: false,
      },
      {
        status: rateDecision.unavailable ? 503 : 429,
        headers: buildPublicClarifyHeaders({
          "Retry-After": String(rateDecision.retryAfterSeconds),
        }),
      }
    );
  }

  const { token } = await context.params;
  const result = await lookupPublicClarificationSession(token);

  return NextResponse.json(result.body, {
    status: result.httpStatus,
    headers: buildPublicClarifyHeaders(),
  });
}

/**
 * Email scanners and link prefetchers frequently issue HEAD requests.
 * HEAD never mutates session state or consumes clarification links.
 */
export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
): Promise<NextResponse> {
  const guestKey = buildPseudonymousGuestKey(request);
  const rateDecision = await enforceRateLimitRules(
    buildPublicClarifyReadRateLimitRules(guestKey)
  );

  if (!rateDecision.allowed) {
    return new NextResponse(null, {
      status: rateDecision.unavailable ? 503 : 429,
      headers: buildPublicClarifyHeaders({
        "Retry-After": String(rateDecision.retryAfterSeconds),
      }),
    });
  }

  const { token } = await context.params;
  const result = await lookupPublicClarificationSession(token);

  return new NextResponse(null, {
    status: result.httpStatus,
    headers: buildPublicClarifyHeaders(),
  });
}
