import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { detectPromptInjectionAttempt } from "@/lib/security/input-validation";
import {
  buildMutationRateLimitRules,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import {
  appendClientMessageToProject,
  getSavedProjectById,
} from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { AppendFollowUpMessageRequestSchema } from "@/lib/validation/analysis-schema";
import { UuidSchema } from "@/lib/validation/project-schema";

const MAX_FOLLOWUP_BODY_BYTES = 24 * 1024;

function noStoreMessageJson(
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
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreMessageJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return noStoreMessageJson(
      { error: "Invalid project ID.", code: "INVALID_ID" },
      400
    );
  }

  try {
    const project = await getSavedProjectById(auth.supabase, id);
    if (!project) {
      return noStoreMessageJson(
        { error: "Project not found.", code: "NOT_FOUND" },
        404
      );
    }

    return noStoreMessageJson(
      {
        messages: project.session.originalResult.messages ?? [],
        scopeRevision: project.scopeRevision ?? 1,
      },
      200
    );
  } catch {
    return noStoreMessageJson(
      { error: "Unable to load project messages.", code: "DB_ERROR" },
      500
    );
  }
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
    return noStoreMessageJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return noStoreMessageJson(
      { error: "Invalid project ID.", code: "INVALID_ID" },
      400
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildMutationRateLimitRules(auth.user.id)
  );
  if (!rateDecision.allowed) {
    return noStoreMessageJson(
      {
        error:
          rateDecision.message ??
          "Too many message requests. Please wait shortly.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      rateDecision.unavailable ? 503 : 429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_FOLLOWUP_BODY_BYTES);
  if (!bodyResult.ok) {
    return noStoreMessageJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = AppendFollowUpMessageRequestSchema.safeParse(
    bodyResult.parsed
  );
  if (!parsed.success) {
    return noStoreMessageJson(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid follow-up message input.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  try {
    const res = await appendClientMessageToProject(auth.supabase, id, {
      sourceType: parsed.data.sourceType,
      label: parsed.data.label,
      body: parsed.data.body,
      clientSentAt: parsed.data.clientSentAt ?? null,
    });

    if (!res.ok) {
      return noStoreMessageJson(
        { error: res.message, code: res.code },
        res.status
      );
    }

    const warnings: string[] = [];
    if (detectPromptInjectionAttempt(parsed.data.body)) {
      warnings.push(
        "Instruction-like phrasing detected in follow-up message and treated strictly as untrusted data."
      );
    }

    revalidatePath(`/workspace/${id}`);

    return noStoreMessageJson(
      {
        message: res.message,
        scopeRevision: res.scopeRevision,
        warnings,
      },
      201
    );
  } catch {
    return noStoreMessageJson(
      { error: "Unable to save follow-up message.", code: "DB_ERROR" },
      500
    );
  }
}
