import "server-only";

import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { buildExportDocument } from "@/lib/export/build-export-document";
import { DocumentExportPayloadSchema } from "@/lib/export/export-document-schema";
import { buildDocumentExportFilename } from "@/lib/export/export-file-name";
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
import { getSavedProjectById } from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import type {
  ExportDocument,
  ExportFormatKind,
  ExportSourceSnapshot,
} from "@/types/export-document";

const MAX_DOCUMENT_EXPORT_BODY_BYTES = 260_000;

export function jsonDocumentExportError(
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
        "X-Content-Type-Options": "nosniff",
        ...extraHeaders,
      },
    }
  );
}

export type ResolvedDocumentExport =
  | {
      ok: true;
      requestId: string;
      startedAt: number;
      document: ExportDocument;
      filename: string;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function resolveAuthorizedDocumentExport(
  req: NextRequest,
  kind: "pdf" | "markdown"
): Promise<ResolvedDocumentExport> {
  const startedAt = Date.now();
  const requestId = randomUUID();
  const eventName = kind === "pdf" ? "api.export.pdf" : "api.export.markdown";
  const formatExt: ExportFormatKind extends never ? never : "pdf" | "md" =
    kind === "pdf" ? "pdf" : "md";

  const originReject = verifySameOriginRequest(req);
  if (originReject) return { ok: false, response: originReject };

  const contentTypeReject = verifyJsonContentType(req);
  if (contentTypeReject) return { ok: false, response: contentTypeReject };

  const bodyResult = await readBoundedJsonBody(
    req,
    MAX_DOCUMENT_EXPORT_BODY_BYTES
  );
  if (!bodyResult.ok) {
    logSafeOperationalEvent({
      event: eventName,
      requestId,
      status: bodyResult.status,
      durationMs: Date.now() - startedAt,
      errorCode: bodyResult.code,
    });
    return {
      ok: false,
      response: jsonDocumentExportError(
        bodyResult.status,
        bodyResult.code,
        bodyResult.message
      ),
    };
  }

  const validated = DocumentExportPayloadSchema.safeParse(bodyResult.parsed);
  if (!validated.success) {
    logSafeOperationalEvent({
      event: eventName,
      requestId,
      status: 400,
      durationMs: Date.now() - startedAt,
      errorCode: "VALIDATION_ERROR",
    });
    return {
      ok: false,
      response: jsonDocumentExportError(
        400,
        "VALIDATION_ERROR",
        "Export payload failed schema validation."
      ),
    };
  }

  const payload = validated.data;

  // Enforce requirement-reference integrity for AI-backed items before generation
  const validReqIds = new Set(payload.requirements.map((r) => r.id));
  const invalidDeliverableRef = payload.deliverables.some(
    (d) => d.source === "ai" && !validReqIds.has(d.requirementId)
  );
  const invalidQuestionRef = payload.questions.some(
    (q) => q.source === "ai" && !validReqIds.has(q.requirementId)
  );
  if (invalidDeliverableRef || invalidQuestionRef) {
    logSafeOperationalEvent({
      event: eventName,
      requestId,
      status: 400,
      durationMs: Date.now() - startedAt,
      errorCode: "INVALID_REQUIREMENT_REFERENCE",
    });
    return {
      ok: false,
      response: jsonDocumentExportError(
        400,
        "INVALID_REQUIREMENT_REFERENCE",
        "Export payload contains an invalid requirement reference."
      ),
    };
  }

  let auth: Awaited<ReturnType<typeof getVerifiedServerUser>> = null;
  try {
    auth = await getVerifiedServerUser();
  } catch {
    auth = null;
  }
  let snapshot: ExportSourceSnapshot;

  if (payload.projectId) {
    if (!auth) {
      logSafeOperationalEvent({
        event: eventName,
        requestId,
        status: 401,
        durationMs: Date.now() - startedAt,
        errorCode: "UNAUTHORIZED",
      });
      return {
        ok: false,
        response: jsonDocumentExportError(
          401,
          "UNAUTHORIZED",
          "Sign in to export saved projects."
        ),
      };
    }

    const saved = await getSavedProjectById(auth.supabase, payload.projectId);
    if (!saved) {
      logSafeOperationalEvent({
        event: eventName,
        requestId,
        status: 404,
        durationMs: Date.now() - startedAt,
        errorCode: "PROJECT_NOT_FOUND",
      });
      return {
        ok: false,
        response: jsonDocumentExportError(
          404,
          "PROJECT_NOT_FOUND",
          "Project could not be found or you do not have access to export it."
        ),
      };
    }

    const savedMessages = saved.session.originalResult.messages ?? [];
    const serverThreadStale = savedMessages.some(
      (m) => m.analysisStatus === "pending_analysis"
    );

    // Trust server-verified DB state for original request, requirements, conflicts,
    // approved client answers, pending sessions, and scope revision, while allowing
    // current editable workspace edits (brief, deliverables, questions, title).
    snapshot = {
      projectTitle: payload.projectTitle.trim() || saved.title,
      projectSummary: saved.session.originalResult.projectSummary,
      originalRequest: saved.session.originalResult.originalRequest,
      requirements: saved.session.originalResult.requirements,
      brief: payload.brief,
      editedBriefFields: payload.editedBriefFields,
      deliverables: payload.deliverables,
      questions: payload.questions,
      messages: savedMessages,
      contradictions: saved.session.originalResult.contradictions ?? [],
      approvedClarifications: saved.session.approvedClarifications ?? [],
      conflictDetectionStatus:
        saved.session.originalResult.conflictDetectionStatus ?? "complete",
      analysisWarnings: saved.session.originalResult.analysisWarnings ?? [],
      pendingSubmittedSessionsCount:
        saved.session.pendingSubmittedSessionsCount ?? 0,
      isThreadStale: serverThreadStale,
      isSavedProject: true,
      hasUnsavedEdits: Boolean(payload.hasUnsavedEdits),
      scopeRevision: saved.scopeRevision ?? 1,
      exportedAtIso: payload.exportedAtIso,
    };
  } else {
    // Guest / unsaved analysis snapshot: ignore any forged approvedClarifications or saved flags
    const guestMessages = payload.messages ?? [];
    snapshot = {
      projectTitle: payload.projectTitle,
      projectSummary: payload.projectSummary,
      originalRequest: payload.originalRequest,
      requirements: payload.requirements,
      brief: payload.brief,
      editedBriefFields: payload.editedBriefFields,
      deliverables: payload.deliverables,
      questions: payload.questions,
      messages: guestMessages,
      contradictions: payload.contradictions ?? [],
      approvedClarifications: [],
      conflictDetectionStatus: payload.conflictDetectionStatus ?? "complete",
      analysisWarnings: payload.analysisWarnings ?? [],
      pendingSubmittedSessionsCount: 0,
      isThreadStale: guestMessages.some(
        (m) => m.analysisStatus === "pending_analysis"
      ),
      isSavedProject: false,
      hasUnsavedEdits: true,
      exportedAtIso: payload.exportedAtIso,
    };
  }

  const { actorKey } = buildActorKey(req, auth?.user.id ?? null);
  const rateDecision = await enforceRateLimitRules(
    buildExportRateLimitRules(actorKey, kind)
  );
  if (!rateDecision.allowed) {
    const status = rateDecision.unavailable ? 503 : 429;
    logSafeOperationalEvent({
      event: eventName,
      requestId,
      status,
      durationMs: Date.now() - startedAt,
      errorCode: rateDecision.errorCode,
    });
    return {
      ok: false,
      response: jsonDocumentExportError(
        status,
        rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
        rateDecision.message ??
          `Too many ${kind.toUpperCase()} export requests. Please wait before retrying.`,
        { "Retry-After": String(rateDecision.retryAfterSeconds) }
      ),
    };
  }

  const document = buildExportDocument(snapshot);
  const filename = buildDocumentExportFilename(
    document.projectTitle,
    formatExt,
    document.exportDateIso
  );

  return {
    ok: true,
    requestId,
    startedAt,
    document,
    filename,
  };
}
