import { CLIENT_ANALYSIS_TIMEOUT_MS } from "@/lib/ai/timeouts";
import type { SaveProjectRequest } from "@/lib/validation/project-schema";
import type { ClientMessageItem } from "@/types/analysis";
import type { WorkspaceAnalysisSession } from "@/types/workspace";

export interface ProjectApiError {
  ok: false;
  status: number;
  message: string;
}

export async function saveProjectViaApi(
  payload: SaveProjectRequest
): Promise<{ ok: true; projectId: string } | ProjectApiError> {
  try {
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => ({}))) as {
      projectId?: string;
      error?: string;
    };

    if (!res.ok || !data.projectId) {
      return {
        ok: false,
        status: res.status,
        message: data.error || "Unable to save project. Your edits are preserved.",
      };
    }

    return { ok: true, projectId: data.projectId };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while saving project. Your edits are preserved.",
    };
  }
}

export async function renameProjectViaApi(
  projectId: string,
  title: string
): Promise<
  { ok: true; project: { id: string; title: string; updatedAt: string } } | ProjectApiError
> {
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      project?: { id: string; title: string; updatedAt: string };
      error?: string;
    };

    if (!res.ok || !data.project) {
      return {
        ok: false,
        status: res.status,
        message: data.error || "Unable to rename project.",
      };
    }
    return { ok: true, project: data.project };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while renaming project.",
    };
  }
}

export async function deleteProjectViaApi(
  projectId: string
): Promise<{ ok: true } | ProjectApiError> {
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: "DELETE",
    });
    const data = (await res.json().catch(() => ({}))) as {
      deleted?: boolean;
      error?: string;
    };

    if (!res.ok || !data.deleted) {
      return {
        ok: false,
        status: res.status,
        message: data.error || "Unable to delete project.",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while deleting project.",
    };
  }
}

export async function appendProjectMessageViaApi(
  projectId: string,
  payload: {
    sourceType: "client_chat" | "follow_up_email" | "other";
    label: string;
    body: string;
    clientSentAt?: string | null;
  }
): Promise<
  | {
      ok: true;
      message: ClientMessageItem;
      scopeRevision: number;
      warnings: string[];
    }
  | ProjectApiError
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      message?: ClientMessageItem;
      scopeRevision?: number;
      warnings?: string[];
      error?: string;
    };

    if (!res.ok || !data.message) {
      return {
        ok: false,
        status: res.status,
        message:
          data.error ||
          "Unable to save follow-up message. Your draft text is preserved.",
      };
    }

    return {
      ok: true,
      message: data.message,
      scopeRevision: data.scopeRevision ?? 1,
      warnings: data.warnings ?? [],
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message:
        "Network error while saving follow-up message. Your draft text is preserved.",
    };
  }
}

export async function reanalyzeProjectThreadViaApi(
  projectId: string,
  expectedScopeRevision?: number
): Promise<
  | {
      ok: true;
      project: {
        id: string;
        title: string;
        scopeRevision?: number;
        session: WorkspaceAnalysisSession;
      };
      warnings: string[];
    }
  | (ProjectApiError & { retryAfterSeconds?: number })
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_ANALYSIS_TIMEOUT_MS);

  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/messages/analyze`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          expectedScopeRevision ? { expectedScopeRevision } : {}
        ),
        signal: controller.signal,
      }
    );

    const retryHeader = res.headers.get("retry-after");
    const retryAfterSeconds = retryHeader
      ? Number.parseInt(retryHeader, 10)
      : undefined;

    const data = (await res.json().catch(() => ({}))) as {
      project?: {
        id: string;
        title: string;
        scopeRevision?: number;
        session: WorkspaceAnalysisSession;
      };
      warnings?: string[];
      error?: string;
    };

    if (!res.ok || !data.project) {
      return {
        ok: false,
        status: res.status,
        message:
          data.error ||
          "Unable to reanalyze conversation right now. Any saved follow-up message is preserved—please retry.",
        retryAfterSeconds: Number.isFinite(retryAfterSeconds)
          ? retryAfterSeconds
          : undefined,
      };
    }

    return {
      ok: true,
      project: data.project,
      warnings: data.warnings ?? [],
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return {
        ok: false,
        status: 504,
        message:
          "Thread reanalysis timed out. Your saved follow-up message is preserved—please retry.",
      };
    }
    return {
      ok: false,
      status: 0,
      message:
        "Network error during thread reanalysis. Your saved follow-up message is preserved.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveProjectContradictionViaApi(
  projectId: string,
  payload: {
    contradictionId: string;
    expectedScopeRevision: number;
    resolutionAction:
      | "accept_earlier"
      | "accept_later"
      | "accept_revised"
      | "manual_clarified"
      | "dismiss_false_positive";
    customRequirementText?: string;
    resolutionExplanation?: string;
  }
): Promise<
  | {
      ok: true;
      project: {
        id: string;
        title: string;
        scopeRevision?: number;
        session: WorkspaceAnalysisSession;
      };
      newScopeRevision: number;
    }
  | (ProjectApiError & { code?: string })
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/contradictions/resolve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      project?: {
        id: string;
        title: string;
        scopeRevision?: number;
        session: WorkspaceAnalysisSession;
      };
      newScopeRevision?: number;
      code?: string;
      error?: string;
    };

    if (!res.ok || !data.project) {
      return {
        ok: false,
        status: res.status,
        code: data.code,
        message: data.error || "Unable to save conflict resolution.",
      };
    }

    return {
      ok: true,
      project: data.project,
      newScopeRevision:
        typeof data.newScopeRevision === "number"
          ? data.newScopeRevision
          : data.project.scopeRevision ?? payload.expectedScopeRevision + 1,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while saving conflict resolution.",
    };
  }
}

export async function linkContradictionQuestionViaApi(
  projectId: string,
  payload: {
    contradictionId: string;
    expectedScopeRevision: number;
    question: string;
    priority: "HIGH" | "MEDIUM" | "LOW";
    reason: string;
  }
): Promise<
  | {
      ok: true;
      project: {
        id: string;
        title: string;
        scopeRevision?: number;
        session: WorkspaceAnalysisSession;
      };
      newScopeRevision: number;
      questionStableId: string;
    }
  | (ProjectApiError & { code?: string })
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/contradictions/clarify`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      project?: {
        id: string;
        title: string;
        scopeRevision?: number;
        session: WorkspaceAnalysisSession;
      };
      newScopeRevision?: number;
      questionStableId?: string;
      code?: string;
      error?: string;
    };

    if (!res.ok || !data.project || !data.questionStableId) {
      return {
        ok: false,
        status: res.status,
        code: data.code,
        message: data.error || "Unable to save clarification question.",
      };
    }

    return {
      ok: true,
      project: data.project,
      questionStableId: data.questionStableId,
      newScopeRevision:
        typeof data.newScopeRevision === "number"
          ? data.newScopeRevision
          : data.project.scopeRevision ?? payload.expectedScopeRevision + 1,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while adding clarification question.",
    };
  }
}
