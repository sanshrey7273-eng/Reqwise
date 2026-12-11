import type { SaveProjectRequest } from "@/lib/validation/project-schema";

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
