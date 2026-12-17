import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runAnalysisPipeline } from "@/lib/ai/analyze";
import { generateStructuredAnalysisWithGemini } from "@/lib/ai/client";
import {
  MAX_RAW_BODY_BYTES,
  toSafeApiError,
  validateAnalyzeInput,
} from "@/lib/security/input-validation";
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
import { getVerifiedServerUser } from "@/lib/supabase/server";

function jsonError(
  status: number,
  code: string,
  error: string,
  extraHeaders?: HeadersInit
): NextResponse {
  return NextResponse.json(
    { error, code },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        ...extraHeaders,
      },
    }
  );
}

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

export const maxDuration = 90;

export async function POST(request: NextRequest): Promise<NextResponse> {
  const startedAt = Date.now();
  const requestId = randomUUID();

  // 1. Cross-origin CSRF/abuse guard & Content-Type enforcement
  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  // 2. Bounded streaming JSON body read & strict validation (reject before rate-limiting/AI)
  const bodyResult = await readBoundedJsonBody(request, MAX_RAW_BODY_BYTES);
  if (!bodyResult.ok) {
    logSafeOperationalEvent({
      event: "api.analyze",
      requestId,
      status: bodyResult.status,
      durationMs: Date.now() - startedAt,
      errorCode: bodyResult.code,
    });
    return jsonError(bodyResult.status, bodyResult.code, bodyResult.message);
  }

  const validation = validateAnalyzeInput(bodyResult.parsed);
  if (!validation.ok) {
    logSafeOperationalEvent({
      event: "api.analyze",
      requestId,
      status: validation.status,
      durationMs: Date.now() - startedAt,
      errorCode: validation.code,
    });
    return jsonError(validation.status, validation.code, validation.message);
  }

  // 3. Identify verified user (if signed in) or pseudonymous guest key & enforce persistent rate limits
  let verifiedUserId: string | null = null;
  try {
    const auth = await getVerifiedServerUser();
    verifiedUserId = auth?.user.id ?? null;
  } catch {
    verifiedUserId = null;
  }

  const { actorKey, isAuthenticated } = buildActorKey(request, verifiedUserId);
  const rateDecision = await enforceRateLimitRules(
    buildAnalyzeRateLimitRules(actorKey, isAuthenticated)
  );

  if (!rateDecision.allowed) {
    const status = rateDecision.unavailable ? 503 : 429;
    logSafeOperationalEvent({
      event: "api.analyze",
      requestId,
      status,
      durationMs: Date.now() - startedAt,
      errorCode: rateDecision.errorCode,
    });
    return jsonError(
      status,
      rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      rateDecision.message ??
        "Too many analysis requests. Please wait before trying again.",
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  // 4. Concurrency guard + global Gemini budget per upstream attempt
  const releaseSlot = tryAcquireGeminiConcurrencySlot();
  if (!releaseSlot) {
    logSafeOperationalEvent({
      event: "api.analyze",
      requestId,
      status: 429,
      durationMs: Date.now() - startedAt,
      errorCode: "CONCURRENCY_LIMIT_EXCEEDED",
    });
    return jsonError(
      429,
      "CONCURRENCY_LIMIT_EXCEEDED",
      "The analysis service is temporarily busy. Please retry in a few seconds.",
      { "Retry-After": "5" }
    );
  }

  try {
    const combinedTextForBudget =
      validation.messages && validation.messages.length > 0
        ? validation.messages.map((m) => m.body).join("\n")
        : validation.request;

    const result = await runAnalysisPipeline(validation.request, {
      projectTitle: validation.projectTitle,
      messages: validation.messages,
      initialWarnings: validation.warnings,
      provider: (reqText, title, ctx) =>
        generateStructuredAnalysisWithGemini(reqText, title, {
          messages: ctx?.messages,
          approvedRequirements: ctx?.approvedRequirements,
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
            const tpmDecision = consumeGeminiTokenBudget(
              estimateGeminiAttemptTokens(combinedTextForBudget)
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
    });

    logSafeOperationalEvent({
      event: "api.analyze",
      requestId,
      status: 200,
      durationMs: Date.now() - startedAt,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof GlobalBudgetError) {
      logSafeOperationalEvent({
        event: "api.analyze",
        requestId,
        status: 429,
        durationMs: Date.now() - startedAt,
        errorCode: err.code,
      });
      return jsonError(429, err.code, err.message, {
        "Retry-After": String(err.retryAfterSeconds),
      });
    }

    const safeError = toSafeApiError(err);
    logSafeOperationalEvent({
      event: "api.analyze",
      requestId,
      status: safeError.status,
      durationMs: Date.now() - startedAt,
      errorCode: safeError.code,
    });
    return jsonError(safeError.status, safeError.code, safeError.error);
  } finally {
    releaseSlot();
  }
}
