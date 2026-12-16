import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { generateClarificationProposalsWithGemini } from "@/lib/ai/clarify-reclassify";
import { toSafeApiError } from "@/lib/security/input-validation";
import {
  buildActorKey,
  buildAnalyzeRateLimitRules,
  buildGlobalGeminiAttemptRules,
  consumeGeminiTokenBudget,
  enforceRateLimitRules,
  estimateGeminiAttemptTokens,
  tryAcquireGeminiConcurrencySlot,
} from "@/lib/security/rate-limiter";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import { logSafeOperationalEvent } from "@/lib/security/safe-logger";
import { stageProposalsForProjectSession } from "@/lib/supabase/clarification-sessions";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { GenerateClarificationProposalsRequestSchema } from "@/lib/validation/clarification-schema";
import { UuidSchema } from "@/lib/validation/project-schema";

const MAX_GENERATE_BODY_BYTES = 8 * 1024;

export const maxDuration = 90;

class GlobalBudgetError extends Error {
  status = 429;
  retryAfterSeconds: number;
  code: string;

  constructor(message: string, retryAfterSeconds: number, code: string) {
    super(message);
    this.retryAfterSeconds = retryAfterSeconds;
    this.code = code;
  }
}

function noStoreProposalsJson(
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
  const startedAt = Date.now();
  const requestId = randomUUID();

  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreProposalsJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id, sessionId } = await context.params;
  if (
    !UuidSchema.safeParse(id).success ||
    !UuidSchema.safeParse(sessionId).success
  ) {
    return noStoreProposalsJson(
      { error: "Invalid project or session identifier.", code: "INVALID_ID" },
      400
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_GENERATE_BODY_BYTES);
  if (!bodyResult.ok) {
    return noStoreProposalsJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = GenerateClarificationProposalsRequestSchema.safeParse(
    bodyResult.parsed ?? {}
  );
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return noStoreProposalsJson(
      {
        error: issue?.message ?? "Invalid proposal generation payload.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  const { actorKey } = buildActorKey(request, auth.user.id);
  const rateDecision = await enforceRateLimitRules(
    buildAnalyzeRateLimitRules(actorKey, true)
  );
  if (!rateDecision.allowed) {
    const status = rateDecision.unavailable ? 503 : 429;
    logSafeOperationalEvent({
      event: "api.clarifications.proposals.generate",
      requestId,
      status,
      durationMs: Date.now() - startedAt,
      errorCode: rateDecision.errorCode,
    });
    return noStoreProposalsJson(
      {
        error:
          rateDecision.message ??
          "Too many AI analysis requests. Please wait before trying again.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      status,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const releaseSlot = tryAcquireGeminiConcurrencySlot();
  if (!releaseSlot) {
    logSafeOperationalEvent({
      event: "api.clarifications.proposals.generate",
      requestId,
      status: 429,
      durationMs: Date.now() - startedAt,
      errorCode: "CONCURRENCY_LIMIT_EXCEEDED",
    });
    return noStoreProposalsJson(
      {
        error:
          "The AI analysis service is temporarily busy. Please retry in a few seconds.",
        code: "CONCURRENCY_LIMIT_EXCEEDED",
      },
      429,
      { "Retry-After": "5" }
    );
  }

  try {
    const result = await stageProposalsForProjectSession(
      auth.supabase,
      id,
      sessionId,
      {
        regenerate: parsed.data.regenerate ?? false,
        provider: (ctx) =>
          generateClarificationProposalsWithGemini(ctx, {
            onAttempt: async () => {
              const globalDecision = await enforceRateLimitRules(
                buildGlobalGeminiAttemptRules()
              );
              if (!globalDecision.allowed) {
                throw new GlobalBudgetError(
                  globalDecision.message ?? "AI analysis service limit reached.",
                  globalDecision.retryAfterSeconds,
                  globalDecision.errorCode ?? "GEMINI_BUDGET_EXCEEDED"
                );
              }

              const combinedAnswerText = ctx.qaItems
                .map((q) => `${q.questionText}\n${q.answerText ?? ""}`)
                .join("\n");
              const tpmDecision = consumeGeminiTokenBudget(
                estimateGeminiAttemptTokens(combinedAnswerText)
              );
              if (!tpmDecision.allowed) {
                throw new GlobalBudgetError(
                  tpmDecision.message ?? "AI token budget reached.",
                  tpmDecision.retryAfterSeconds,
                  tpmDecision.errorCode ?? "GEMINI_BUDGET_EXCEEDED"
                );
              }
            },
          }),
      }
    );

    if (!result.ok) {
      logSafeOperationalEvent({
        event: "api.clarifications.proposals.generate",
        requestId,
        status: result.status,
        durationMs: Date.now() - startedAt,
        errorCode: result.code,
      });
      return noStoreProposalsJson(
        { error: result.message, code: result.code },
        result.status
      );
    }

    logSafeOperationalEvent({
      event: "api.clarifications.proposals.generate",
      requestId,
      status: 200,
      durationMs: Date.now() - startedAt,
    });

    return noStoreProposalsJson(result.data, 200);
  } catch (err) {
    if (err instanceof GlobalBudgetError) {
      logSafeOperationalEvent({
        event: "api.clarifications.proposals.generate",
        requestId,
        status: 429,
        durationMs: Date.now() - startedAt,
        errorCode: err.code,
      });
      return noStoreProposalsJson(
        { error: err.message, code: err.code },
        429,
        { "Retry-After": String(err.retryAfterSeconds) }
      );
    }

    const safeError = toSafeApiError(err);
    logSafeOperationalEvent({
      event: "api.clarifications.proposals.generate",
      requestId,
      status: safeError.status,
      durationMs: Date.now() - startedAt,
      errorCode: safeError.code,
    });
    return noStoreProposalsJson(
      { error: safeError.error, code: safeError.code },
      safeError.status
    );
  } finally {
    releaseSlot();
  }
}
