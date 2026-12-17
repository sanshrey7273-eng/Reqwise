import { buildExportDocument } from "@/lib/export/build-export-document";
import { buildDocumentExportFilename } from "@/lib/export/export-file-name";
import { buildProjectMarkdown } from "@/lib/export/markdown-exporter";
import type { DocumentExportPayload } from "@/lib/export/export-document-schema";
import type { ExportDocument, ExportSourceSnapshot } from "@/types/export-document";
import type { WorkspaceAnalysisSession } from "@/types/workspace";

export interface DocumentExportClientResult {
  ok: boolean;
  filename?: string;
  message?: string;
  retryAfterSeconds?: number;
}

export function buildWorkspaceExportSnapshot(params: {
  session: WorkspaceAnalysisSession;
  projectTitle: string;
  projectId?: string;
  hasUnsavedEdits?: boolean;
  scopeRevision?: number;
  exportedAtIso?: string;
}): ExportSourceSnapshot {
  const { session, projectTitle, projectId, hasUnsavedEdits, scopeRevision, exportedAtIso } =
    params;
  const messages = session.originalResult.messages ?? [];
  const isThreadStale = messages.some(
    (m) => m.analysisStatus === "pending_analysis"
  );

  return {
    projectTitle,
    projectSummary: session.originalResult.projectSummary,
    originalRequest: session.originalResult.originalRequest,
    requirements: session.originalResult.requirements,
    brief: session.briefState.draft,
    editedBriefFields: session.briefState.editedFields,
    deliverables: session.deliverables,
    questions: session.questions,
    messages,
    contradictions: session.originalResult.contradictions ?? [],
    approvedClarifications: session.approvedClarifications ?? [],
    conflictDetectionStatus:
      session.originalResult.conflictDetectionStatus ?? "complete",
    analysisWarnings: session.originalResult.analysisWarnings ?? [],
    pendingSubmittedSessionsCount: session.pendingSubmittedSessionsCount ?? 0,
    isThreadStale,
    isSavedProject: Boolean(projectId),
    hasUnsavedEdits: Boolean(hasUnsavedEdits),
    scopeRevision: scopeRevision ?? 1,
    exportedAtIso: exportedAtIso ?? new Date().toISOString(),
  };
}

export function buildDocumentExportPayload(params: {
  session: WorkspaceAnalysisSession;
  projectTitle: string;
  projectId?: string;
  hasUnsavedEdits?: boolean;
  scopeRevision?: number;
}): DocumentExportPayload {
  const snap = buildWorkspaceExportSnapshot(params);
  return {
    ...(params.projectId ? { projectId: params.projectId } : {}),
    projectTitle: snap.projectTitle,
    projectSummary: snap.projectSummary,
    originalRequest: snap.originalRequest,
    summaryCounts: params.session.originalResult.summaryCounts,
    requirements: snap.requirements,
    brief: snap.brief,
    editedBriefFields: snap.editedBriefFields,
    deliverables: snap.deliverables.map((d) => ({
      id: d.id,
      requirementId: d.requirementId,
      title: d.title,
      isCompleted: d.isCompleted,
      source: d.source,
      ...(d.isEdited ? { isEdited: d.isEdited } : {}),
    })),
    questions: snap.questions.map((q) => ({
      id: q.id,
      requirementId: q.requirementId,
      question: q.question,
      priority: q.priority,
      reason: q.reason,
      source: q.source,
      ...(q.isEdited ? { isEdited: q.isEdited } : {}),
    })),
    messages: snap.messages,
    contradictions: snap.contradictions,
    approvedClarifications: snap.approvedClarifications,
    conflictDetectionStatus: snap.conflictDetectionStatus,
    analysisWarnings: snap.analysisWarnings,
    pendingSubmittedSessionsCount: snap.pendingSubmittedSessionsCount,
    isThreadStale: snap.isThreadStale,
    isSavedProject: snap.isSavedProject,
    hasUnsavedEdits: snap.hasUnsavedEdits,
    scopeRevision: snap.scopeRevision,
    exportedAtIso: snap.exportedAtIso,
  };
}

export function generateLocalPreviewPackage(params: {
  session: WorkspaceAnalysisSession;
  projectTitle: string;
  projectId?: string;
  hasUnsavedEdits?: boolean;
  scopeRevision?: number;
}): {
  document: ExportDocument;
  markdown: string;
  pdfFilename: string;
  mdFilename: string;
} {
  const snapshot = buildWorkspaceExportSnapshot(params);
  const document = buildExportDocument(snapshot);
  const markdown = buildProjectMarkdown(document);
  return {
    document,
    markdown,
    pdfFilename: buildDocumentExportFilename(
      document.projectTitle,
      "pdf",
      document.exportDateIso
    ),
    mdFilename: buildDocumentExportFilename(
      document.projectTitle,
      "md",
      document.exportDateIso
    ),
  };
}

function parseContentDispositionFilename(
  header: string | null,
  fallback: string
): string {
  if (!header) return fallback;
  const match = /filename="?([^"]+)"?/i.exec(header);
  return match?.[1] ? match[1] : fallback;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function fetchDocumentBlob(
  endpoint: "/api/export/pdf" | "/api/export/markdown",
  payload: DocumentExportPayload,
  fallbackExt: "pdf" | "md"
): Promise<{
  ok: true;
  blob: Blob;
  filename: string;
} | {
  ok: false;
  message: string;
  retryAfterSeconds?: number;
}> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return {
      ok: false,
      message: "Network error while exporting document. Please check your connection and try again.",
    };
  }

  if (!response.ok) {
    let message = `Export failed (${response.status}). Please try again.`;
    try {
      const json = (await response.json()) as {
        error?: { message?: string };
      };
      if (json.error?.message) {
        message = json.error.message;
      }
    } catch {
      // Fall back to HTTP status message
    }
    const retryHeader = response.headers.get("retry-after");
    const retryAfterSeconds = retryHeader
      ? Number.parseInt(retryHeader, 10)
      : undefined;

    return {
      ok: false,
      message,
      retryAfterSeconds: Number.isFinite(retryAfterSeconds)
        ? retryAfterSeconds
        : undefined,
    };
  }

  const blob = await response.blob();
  const fallback = buildDocumentExportFilename(
    payload.projectTitle,
    fallbackExt,
    payload.exportedAtIso
  );
  const filename = parseContentDispositionFilename(
    response.headers.get("content-disposition"),
    fallback
  );

  return { ok: true, blob, filename };
}

export async function downloadPdfExport(
  payload: DocumentExportPayload
): Promise<DocumentExportClientResult> {
  const res = await fetchDocumentBlob("/api/export/pdf", payload, "pdf");
  if (!res.ok) return res;
  triggerBlobDownload(res.blob, res.filename);
  return { ok: true, filename: res.filename };
}

export async function downloadMarkdownExport(
  payload: DocumentExportPayload
): Promise<DocumentExportClientResult> {
  const res = await fetchDocumentBlob("/api/export/markdown", payload, "md");
  if (!res.ok) return res;
  triggerBlobDownload(res.blob, res.filename);
  return { ok: true, filename: res.filename };
}
