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
import { resolveProjectContradictionAtomically } from "@/lib/supabase/contradictions";
import { getSavedProjectById } from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { ResolveContradictionApiRequestSchema } from "@/lib/validation/contradiction-schema";
import { UuidSchema } from "@/lib/validation/project-schema";
import { buildConflictResolutionPreview } from "@/lib/workspace/conflict-resolution";

const MAX_RESOLVE_BODY_BYTES = 16 * 1024;

function noStoreConflictJson(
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
    return noStoreConflictJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id: projectId } = await context.params;
  if (!UuidSchema.safeParse(projectId).success) {
    return noStoreConflictJson(
      { error: "Invalid project identifier.", code: "INVALID_ID" },
      400
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildMutationRateLimitRules(auth.user.id),
    { failClosed: false }
  );
  if (!rateDecision.allowed) {
    return noStoreConflictJson(
      {
        error:
          rateDecision.message ??
          "Too many conflict resolution requests. Please wait shortly.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      rateDecision.unavailable ? 503 : 429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_RESOLVE_BODY_BYTES);
  if (!bodyResult.ok) {
    return noStoreConflictJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = ResolveContradictionApiRequestSchema.safeParse(
    bodyResult.parsed
  );
  if (!parsed.success) {
    return noStoreConflictJson(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid resolution request.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  const saved = await getSavedProjectById(auth.supabase, projectId);
  if (!saved) {
    return noStoreConflictJson(
      { error: "Project not found.", code: "NOT_FOUND" },
      404
    );
  }

  if (
    typeof saved.scopeRevision === "number" &&
    parsed.data.expectedScopeRevision !== saved.scopeRevision
  ) {
    return noStoreConflictJson(
      {
        error:
          "Project scope changed in another tab or session. Reloading latest project state.",
        code: "STALE_SCOPE_REVISION",
      },
      409
    );
  }

  const targetConflict = (saved.session.originalResult.contradictions ?? []).find(
    (c) => c.id === parsed.data.contradictionId
  );
  if (!targetConflict) {
    return noStoreConflictJson(
      {
        error: "Contradiction not found on this project.",
        code: "NOT_FOUND",
      },
      404
    );
  }

  if (targetConflict.resolutionStatus !== "open") {
    return noStoreConflictJson(
      {
        error: "This conflict has already been resolved or dismissed.",
        code: "CONFLICT_ALREADY_RESOLVED",
      },
      409
    );
  }

  const preview = buildConflictResolutionPreview({
    conflict: targetConflict,
    action: parsed.data.resolutionAction,
    customRequirementText: parsed.data.customRequirementText,
    resolutionExplanation: parsed.data.resolutionExplanation,
    session: saved.session,
  });

  const rpcRes = await resolveProjectContradictionAtomically({
    supabase: auth.supabase,
    contradictionId: targetConflict.id,
    expectedScopeRevision: parsed.data.expectedScopeRevision,
    resolutionStatus:
      preview.targetStatus === "dismissed" ? "dismissed" : "resolved",
    resolutionAction: preview.action,
    resolutionExplanation: preview.resolutionExplanation,
    resolutionValue: preview.nextContradiction.resolutionValue,
    briefJson: preview.targetStatus === "resolved" ? preview.nextBrief : null,
    requirements:
      preview.targetStatus === "resolved" ? preview.nextRequirements : null,
    deliverables:
      preview.targetStatus === "resolved" ? preview.nextDeliverables : null,
    questions: preview.targetStatus === "resolved" ? preview.nextQuestions : null,
  });

  if (!rpcRes.ok) {
    return noStoreConflictJson(
      { error: rpcRes.message, code: rpcRes.code },
      rpcRes.status
    );
  }

  const refreshed = await getSavedProjectById(auth.supabase, projectId);
  revalidatePath("/dashboard");
  revalidatePath(`/workspace/${projectId}`);

  return noStoreConflictJson(
    {
      project: refreshed ?? saved,
      newScopeRevision: rpcRes.newScopeRevision,
      resolvedAt: rpcRes.resolvedAt,
    },
    200
  );
}
