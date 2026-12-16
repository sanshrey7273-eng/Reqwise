import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  buildClarificationWorkbook,
  sanitizeExportFilename,
} from "@/lib/export/excel-workbook";
import {
  buildActorKey,
  buildExportRateLimitRules,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import { logSafeOperationalEvent } from "@/lib/security/safe-logger";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { ExcelExportPayloadSchema } from "@/lib/validation/export-schema";

const MAX_EXPORT_BODY_BYTES = 180_000;

function jsonExportError(
  status: number,
  code: string,
  message: string,
  extraHeaders?: HeadersInit
): NextResponse {
  return NextResponse.json(
    { error: { code, message } },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        ...extraHeaders,
      },
    }
  );
}

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const requestId = randomUUID();

  const originReject = verifySameOriginRequest(req);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(req);
  if (contentTypeReject) return contentTypeReject;

  const bodyResult = await readBoundedJsonBody(req, MAX_EXPORT_BODY_BYTES);
  if (!bodyResult.ok) {
    logSafeOperationalEvent({
      event: "api.export.excel",
      requestId,
      status: bodyResult.status,
      durationMs: Date.now() - startedAt,
      errorCode: bodyResult.code,
    });
    return jsonExportError(bodyResult.status, bodyResult.code, bodyResult.message);
  }

  const validated = ExcelExportPayloadSchema.safeParse(bodyResult.parsed);
  if (!validated.success) {
    logSafeOperationalEvent({
      event: "api.export.excel",
      requestId,
      status: 400,
      durationMs: Date.now() - startedAt,
      errorCode: "VALIDATION_ERROR",
    });
    return jsonExportError(
      400,
      "VALIDATION_ERROR",
      "Workspace export payload failed schema validation."
    );
  }

  // Enforce requirement-reference integrity for AI-backed items before workbook generation
  const validReqIds = new Set(validated.data.requirements.map((r) => r.id));
  const invalidDeliverableRef = validated.data.deliverables.some(
    (d) => d.source === "ai" && !validReqIds.has(d.requirementId)
  );
  const invalidQuestionRef = validated.data.questions.some(
    (q) => q.source === "ai" && !validReqIds.has(q.requirementId)
  );
  if (invalidDeliverableRef || invalidQuestionRef) {
    logSafeOperationalEvent({
      event: "api.export.excel",
      requestId,
      status: 400,
      durationMs: Date.now() - startedAt,
      errorCode: "INVALID_REQUIREMENT_REFERENCE",
    });
    return jsonExportError(
      400,
      "INVALID_REQUIREMENT_REFERENCE",
      "Export payload contains an invalid requirement reference."
    );
  }

  // Enforce persistent distributed rate limiting (supporting both guest and authenticated exports)
  let verifiedUserId: string | null = null;
  try {
    const auth = await getVerifiedServerUser();
    verifiedUserId = auth?.user.id ?? null;
  } catch {
    verifiedUserId = null;
  }

  const { actorKey } = buildActorKey(req, verifiedUserId);
  const rateDecision = await enforceRateLimitRules(
    buildExportRateLimitRules(actorKey)
  );
  if (!rateDecision.allowed) {
    const status = rateDecision.unavailable ? 503 : 429;
    logSafeOperationalEvent({
      event: "api.export.excel",
      requestId,
      status,
      durationMs: Date.now() - startedAt,
      errorCode: rateDecision.errorCode,
    });
    return jsonExportError(
      status,
      rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      rateDecision.message ?? "Too many Excel export requests. Please wait before retrying.",
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  try {
    const workbookBytes = await buildClarificationWorkbook(validated.data);
    const filename = sanitizeExportFilename(validated.data.projectTitle);

    logSafeOperationalEvent({
      event: "api.export.excel",
      requestId,
      status: 200,
      durationMs: Date.now() - startedAt,
    });

    return new NextResponse(Buffer.from(workbookBytes), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    logSafeOperationalEvent({
      event: "api.export.excel",
      requestId,
      status: 500,
      durationMs: Date.now() - startedAt,
      errorCode: "EXPORT_FAILED",
    });
    return jsonExportError(
      500,
      "EXPORT_FAILED",
      "Unable to generate Excel workbook right now. Please try again."
    );
  }
}
