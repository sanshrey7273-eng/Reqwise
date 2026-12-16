import type {
  ClarificationSessionDetailDto,
  ClarificationSessionDto,
  CreateProjectClarificationSessionPayload,
  CreateProjectClarificationSessionResponse,
  GenerateClarificationProposalsResponse,
  ProposalReviewStatus,
  ReviewClarificationProposalsResponse,
} from "@/types/clarification";

export interface ClarificationApiError {
  ok: false;
  status: number;
  message: string;
}

export async function listClarificationSessionsViaApi(
  projectId: string
): Promise<
  { ok: true; sessions: ClarificationSessionDto[] } | ClarificationApiError
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/clarifications/sessions`,
      { method: "GET", cache: "no-store" }
    );
    const data = (await res.json().catch(() => ({}))) as {
      sessions?: ClarificationSessionDto[];
      error?: string;
    };

    if (!res.ok || !Array.isArray(data.sessions)) {
      return {
        ok: false,
        status: res.status,
        message: data.error || "Unable to load clarification sessions.",
      };
    }

    return { ok: true, sessions: data.sessions };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while loading clarification sessions.",
    };
  }
}

export async function createClarificationSessionViaApi(
  projectId: string,
  payload: CreateProjectClarificationSessionPayload
): Promise<
  | { ok: true; data: CreateProjectClarificationSessionResponse }
  | ClarificationApiError
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/clarifications/sessions`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    const data = (await res.json().catch(() => ({}))) as Partial<
      CreateProjectClarificationSessionResponse
    > & { error?: string };

    if (!res.ok || !data.session || !data.shareUrl) {
      return {
        ok: false,
        status: res.status,
        message: data.error || "Unable to create clarification link.",
      };
    }

    return {
      ok: true,
      data: data as CreateProjectClarificationSessionResponse,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while generating clarification link.",
    };
  }
}

export async function revokeClarificationSessionViaApi(
  projectId: string,
  sessionId: string
): Promise<
  { ok: true; session: ClarificationSessionDto } | ClarificationApiError
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/clarifications/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke" }),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      session?: ClarificationSessionDto;
      error?: string;
    };

    if (!res.ok || !data.session) {
      return {
        ok: false,
        status: res.status,
        message: data.error || "Unable to revoke clarification link.",
      };
    }

    return { ok: true, session: data.session };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while revoking clarification link.",
    };
  }
}

export async function getClarificationSessionDetailViaApi(
  projectId: string,
  sessionId: string
): Promise<
  { ok: true; detail: ClarificationSessionDetailDto } | ClarificationApiError
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/clarifications/sessions/${encodeURIComponent(sessionId)}`,
      { method: "GET", cache: "no-store" }
    );
    const data = (await res.json().catch(() => ({}))) as Partial<
      ClarificationSessionDetailDto
    > & { error?: string };

    if (!res.ok || !data.session || !Array.isArray(data.questions)) {
      return {
        ok: false,
        status: res.status,
        message: data.error || "Unable to load clarification responses.",
      };
    }

    return { ok: true, detail: data as ClarificationSessionDetailDto };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while loading clarification responses.",
    };
  }
}

export async function generateClarificationProposalsViaApi(
  projectId: string,
  sessionId: string,
  regenerate = false
): Promise<
  { ok: true; data: GenerateClarificationProposalsResponse } | ClarificationApiError
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/clarifications/sessions/${encodeURIComponent(sessionId)}/proposals`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerate }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as Partial<
      GenerateClarificationProposalsResponse
    > & { error?: string };

    if (!res.ok || !Array.isArray(data.proposals)) {
      return {
        ok: false,
        status: res.status,
        message:
          data.error ||
          "Unable to analyze client responses right now. Please try again.",
      };
    }

    return {
      ok: true,
      data: data as GenerateClarificationProposalsResponse,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while generating proposed updates.",
    };
  }
}

export async function reviewClarificationProposalsViaApi(
  projectId: string,
  sessionId: string,
  proposalIds: string[],
  decision: Exclude<ProposalReviewStatus, "pending">
): Promise<
  { ok: true; data: ReviewClarificationProposalsResponse } | ClarificationApiError
> {
  try {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/clarifications/sessions/${encodeURIComponent(sessionId)}/proposals/review`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalIds, decision }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as Partial<
      ReviewClarificationProposalsResponse
    > & { error?: string };

    if (!res.ok || !Array.isArray(data.proposals)) {
      return {
        ok: false,
        status: res.status,
        message:
          data.error || "Unable to review selected proposals right now.",
      };
    }

    return {
      ok: true,
      data: data as ReviewClarificationProposalsResponse,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error while reviewing proposals.",
    };
  }
}
