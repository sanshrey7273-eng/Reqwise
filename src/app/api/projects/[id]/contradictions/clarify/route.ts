import { randomUUID } from "node:crypto";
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
import { linkContradictionQuestionAtomically } from "@/lib/supabase/contradictions";
import { getSavedProjectById } from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { ClarifyContradictionApiRequestSchema } from "@/lib/validation/contradiction-schema";
import { UuidSchema } from "@/lib/validation/project-schema";

const MAX_CLARIFY_BODY_BYTES = 8 * 1024;

function noStoreJson(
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
  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id: projectId } = await context.params;
  if (!UuidSchema.safeParse(projectId).success) {
    return noStoreJson(
      { error: "Invalid project identifier.", code: "INVALID_ID" },
      400
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildMutationRateLimitRules(auth.user.id),
    { failClosed: false }
  );
  if (!rateDecision.allowed) {
    return noStoreJson(
      {
        error:
          rateDecision.message ??
          "Too many clarification requests. Please wait shortly.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      rateDecision.unavailable ? 503 : 429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_CLARIFY_BODY_BYTES);
  if (!bodyResult.ok) {
    return noStoreJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = ClarifyContradictionApiRequestSchema.safeParse(
    bodyResult.parsed
  );
  if (!parsed.success) {
    return noStoreJson(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid question payload.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  const saved = await getSavedProjectById(auth.supabase, projectId);
  if (!saved) {
    return noStoreJson({ error: "Project not found.", code: "NOT_FOUND" }, 404);
  }

  const targetConflict = (saved.session.originalResult.contradictions ?? []).find(
    (c) => c.id === parsed.data.contradictionId
  );
  if (!targetConflict) {
    return noStoreJson(
      { error: "Contradiction not found on this project.", code: "NOT_FOUND" },
      404
    );
  }

  const stableQuestionId = `conflict-q-${randomUUID().slice(0, 12)}`;
  const rpcRes = await linkContradictionQuestionAtomically({
    supabase: auth.supabase,
    contradictionId: targetConflict.id,
    expectedScopeRevision: parsed.data.expectedScopeRevision,
    stableQuestionId,
    question: parsed.data.question,
    priority: parsed.data.priority,
    reason: parsed.data.reason,
  });

  if (!rpcRes.ok) {
    return noStoreJson(
      { error: rpcRes.message, code: rpcRes.code },
      rpcRes.status
    );
  }

  const refreshed = await getSavedProjectById(auth.supabase, projectId);
  revalidatePath("/dashboard");
  revalidatePath(`/workspace/${projectId}`);

  return noStoreJson(
    {
      project: refreshed ?? saved,
      questionStableId: rpcRes.questionStableId,
      deduplicated: rpcRes.deduplicated,
      newScopeRevision: rpcRes.newScopeRevision,
    },
    200
  );
}
