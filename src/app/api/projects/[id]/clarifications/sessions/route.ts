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
  createProjectClarificationSession,
  listProjectClarificationSessions,
} from "@/lib/supabase/clarification-sessions";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { CreateProjectClarificationSessionRequestSchema } from "@/lib/validation/clarification-schema";
import { UuidSchema } from "@/lib/validation/project-schema";

const MAX_CREATE_SESSION_BODY_BYTES = 64 * 1024;

function noStoreClarificationJson(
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
    return noStoreClarificationJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return noStoreClarificationJson(
      { error: "Invalid project ID.", code: "INVALID_ID" },
      400
    );
  }

  try {
    const result = await listProjectClarificationSessions(auth.supabase, id);
    if (!result.ok) {
      return noStoreClarificationJson(
        { error: result.message, code: result.code },
        result.status
      );
    }

    return noStoreClarificationJson({ sessions: result.sessions }, 200);
  } catch {
    return noStoreClarificationJson(
      { error: "Unable to load clarification sessions.", code: "DB_ERROR" },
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
    return noStoreClarificationJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return noStoreClarificationJson(
      { error: "Invalid project ID.", code: "INVALID_ID" },
      400
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildClarificationSessionRateLimitRules(auth.user.id)
  );
  if (!rateDecision.allowed) {
    return noStoreClarificationJson(
      {
        error: rateDecision.message ?? "Too many clarification link requests.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      rateDecision.unavailable ? 503 : 429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(
    request,
    MAX_CREATE_SESSION_BODY_BYTES
  );
  if (!bodyResult.ok) {
    return noStoreClarificationJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = CreateProjectClarificationSessionRequestSchema.safeParse(
    bodyResult.parsed
  );
  if (!parsed.success) {
    return noStoreClarificationJson(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Invalid clarification session payload.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  try {
    const created = await createProjectClarificationSession(
      auth.supabase,
      id,
      parsed.data
    );
    if (!created.ok) {
      return noStoreClarificationJson(
        { error: created.message, code: created.code },
        created.status
      );
    }

    return noStoreClarificationJson(created.data, 201);
  } catch {
    return noStoreClarificationJson(
      { error: "Unable to create clarification link.", code: "SERVER_ERROR" },
      500
    );
  }
}
