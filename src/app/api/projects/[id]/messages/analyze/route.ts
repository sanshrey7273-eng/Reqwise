import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { generateStructuredAnalysisWithGemini } from "@/lib/ai/client";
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
import { reanalyzeProjectMessageThread } from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { UuidSchema } from "@/lib/validation/project-schema";

const MAX_REANALYZE_BODY_BYTES = 4 * 1024;

export const maxDuration = 90;

const ReanalyzeThreadBodySchema = z
  .object({
    expectedScopeRevision: z.number().int().min(1).optional(),
  })
  .strict();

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

function noStoreReanalyzeJson(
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
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const startedAt = Date.now();
  const requestId = randomUUID();

  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreReanalyzeJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return noStoreReanalyzeJson(
      { error: "Invalid project ID.", code: "INVALID_ID" },
      400
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_REANALYZE_BODY_BYTES);
  if (!bodyResult.ok) {
    return noStoreReanalyzeJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = ReanalyzeThreadBodySchema.safeParse(bodyResult.parsed ?? {});
  if (!parsed.success) {
    return noStoreReanalyzeJson(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid reanalysis payload.",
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
      event: "api.projects.messages.analyze",
      requestId,
      status,
      durationMs: Date.now() - startedAt,
      errorCode: rateDecision.errorCode,
    });
    return noStoreReanalyzeJson(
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
      event: "api.projects.messages.analyze",
      requestId,
      status: 429,
      durationMs: Date.now() - startedAt,
      errorCode: "CONCURRENCY_LIMIT_EXCEEDED",
    });
    return noStoreReanalyzeJson(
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
    const result = await reanalyzeProjectMessageThread(auth.supabase, id, {
      expectedScopeRevision: parsed.data.expectedScopeRevision,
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
            const combinedText = ctx?.messages
              ? ctx.messages.map((m) => m.body).join("\n")
              : reqText;
            const tpmDecision = consumeGeminiTokenBudget(
              estimateGeminiAttemptTokens(combinedText)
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

    if (!result.ok) {
      logSafeOperationalEvent({
        event: "api.projects.messages.analyze",
        requestId,
        status: result.status,
        durationMs: Date.now() - startedAt,
        errorCode: result.code,
      });
      return noStoreReanalyzeJson(
        { error: result.message, code: result.code },
        result.status
      );
    }

    revalidatePath(`/workspace/${id}`);
    revalidatePath("/dashboard");

    logSafeOperationalEvent({
      event: "api.projects.messages.analyze",
      requestId,
      status: 200,
      durationMs: Date.now() - startedAt,
    });

    return noStoreReanalyzeJson(
      {
        project: result.project,
        warnings: result.warnings,
      },
      200
    );
  } catch (err) {
    if (err instanceof GlobalBudgetError) {
      logSafeOperationalEvent({
        event: "api.projects.messages.analyze",
        requestId,
        status: 429,
        durationMs: Date.now() - startedAt,
        errorCode: err.code,
      });
      return noStoreReanalyzeJson(
        { error: err.message, code: err.code },
        429,
        { "Retry-After": String(err.retryAfterSeconds) }
      );
    }

    const safeError = toSafeApiError(err);
    logSafeOperationalEvent({
      event: "api.projects.messages.analyze",
      requestId,
      status: safeError.status,
      durationMs: Date.now() - startedAt,
      errorCode: safeError.code,
    });
    return noStoreReanalyzeJson(
      { error: safeError.error, code: safeError.code },
      safeError.status
    );
  } finally {
    releaseSlot();
  }
}
