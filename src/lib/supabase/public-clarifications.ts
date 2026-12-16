import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  hashClarificationToken,
  validateClarificationToken,
} from "@/lib/security/clarification-tokens";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  computeEffectiveSessionStatus,
  toPublicClarificationQuestionnaireDto,
  type ClarificationSessionStatusValue,
  type RawPublicSessionQuestionRow,
} from "@/lib/validation/clarification-schema";
import type {
  PublicClarificationLookupResponse,
  SubmitClarificationAnswerItemInput,
  SubmitPublicClarificationSuccessResponse,
} from "@/types/clarification";

let cachedPublicClarifyClient: SupabaseClient | null = null;

/**
 * Isolated server-only Supabase client scoped strictly to tokenized public
 * clarification retrieval by SHA-256 token_hash. Never exported to callers or browsers.
 */
function getPublicClarifyServiceClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!secretKey) return null;

  if (!cachedPublicClarifyClient) {
    cachedPublicClarifyClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      secretKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );
  }
  return cachedPublicClarifyClient;
}

export interface PublicClarificationLookupResult {
  httpStatus: 200 | 404 | 409 | 410 | 503;
  body: PublicClarificationLookupResponse;
}

const GENERIC_INVALID_LINK: PublicClarificationLookupResult = {
  httpStatus: 404,
  body: {
    status: "error",
    code: "INVALID_CLARIFICATION_LINK",
    error: "This clarification link is invalid or unavailable.",
    questionnaireReady: false,
    submissionReady: false,
  },
};

export async function lookupPublicClarificationSession(
  rawToken: string,
  options: { nowMs?: number; client?: SupabaseClient } = {}
): Promise<PublicClarificationLookupResult> {
  const tokenCheck = validateClarificationToken(rawToken);
  if (!tokenCheck.valid || !tokenCheck.token) {
    return GENERIC_INVALID_LINK;
  }

  const client = options.client ?? getPublicClarifyServiceClient();
  if (!client) {
    return {
      httpStatus: 503,
      body: {
        status: "error",
        code: "SERVICE_UNAVAILABLE",
        error:
          "Clarification service is temporarily unavailable. Please try again shortly.",
        questionnaireReady: false,
        submissionReady: false,
      },
    };
  }

  const tokenHash = hashClarificationToken(tokenCheck.token);

  const { data: sessionRow, error: sessionErr } = await client
    .from("clarification_sessions")
    .select("id, project_id, status, client_label, expires_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (sessionErr) {
    return {
      httpStatus: 503,
      body: {
        status: "error",
        code: "SERVICE_UNAVAILABLE",
        error:
          "Clarification service is temporarily unavailable. Please try again shortly.",
        questionnaireReady: false,
        submissionReady: false,
      },
    };
  }

  if (!sessionRow) {
    return GENERIC_INVALID_LINK;
  }

  const effectiveStatus = computeEffectiveSessionStatus(
    sessionRow.status as ClarificationSessionStatusValue,
    sessionRow.expires_at as string,
    options.nowMs ?? Date.now()
  );

  if (effectiveStatus === "expired") {
    return {
      httpStatus: 410,
      body: {
        status: "expired",
        code: "SESSION_EXPIRED",
        error: "This clarification link has expired.",
        expiresAt: sessionRow.expires_at as string,
        questionnaireReady: false,
        submissionReady: false,
      },
    };
  }

  if (effectiveStatus === "revoked") {
    return {
      httpStatus: 410,
      body: {
        status: "revoked",
        code: "SESSION_REVOKED",
        error:
          "This clarification link has been revoked and is no longer available.",
        questionnaireReady: false,
        submissionReady: false,
      },
    };
  }

  if (effectiveStatus === "submitted") {
    return {
      httpStatus: 409,
      body: {
        status: "submitted",
        code: "SESSION_ALREADY_SUBMITTED",
        error: "Responses for this clarification link have already been submitted.",
        questionnaireReady: false,
        submissionReady: false,
      },
    };
  }

  const [projectRes, questionsRes] = await Promise.all([
    client
      .from("projects")
      .select("title")
      .eq("id", sessionRow.project_id as string)
      .maybeSingle(),
    client
      .from("clarification_session_questions")
      .select("id, question_text, priority, is_required, sort_order")
      .eq("session_id", sessionRow.id as string)
      .eq("project_id", sessionRow.project_id as string)
      .order("sort_order", { ascending: true }),
  ]);

  if (projectRes.error || questionsRes.error || !projectRes.data?.title) {
    return {
      httpStatus: 503,
      body: {
        status: "error",
        code: "SERVICE_UNAVAILABLE",
        error:
          "Clarification service is temporarily unavailable. Please try again shortly.",
        questionnaireReady: false,
        submissionReady: false,
      },
    };
  }

  return {
    httpStatus: 200,
    body: toPublicClarificationQuestionnaireDto({
      projectTitle: projectRes.data.title as string,
      clientLabel: (sessionRow.client_label as string | null) ?? null,
      expiresAt: sessionRow.expires_at as string,
      questions: (questionsRes.data ?? []) as RawPublicSessionQuestionRow[],
    }),
  };
}

export interface SubmitPublicClarificationResult {
  httpStatus: 200 | 400 | 404 | 409 | 410 | 503;
  body:
    | SubmitPublicClarificationSuccessResponse
    | {
        status?: "expired" | "revoked" | "submitted" | "error";
        code: string;
        error: string;
        expiresAt?: string;
      };
}

export async function submitPublicClarificationAnswers(
  rawToken: string,
  answers: SubmitClarificationAnswerItemInput[],
  options: { nowMs?: number; client?: SupabaseClient } = {}
): Promise<SubmitPublicClarificationResult> {
  const tokenCheck = validateClarificationToken(rawToken);
  if (!tokenCheck.valid || !tokenCheck.token) {
    return {
      httpStatus: 404,
      body: {
        status: "error",
        code: "INVALID_CLARIFICATION_LINK",
        error: "This clarification link is invalid or unavailable.",
      },
    };
  }

  const client = options.client ?? getPublicClarifyServiceClient();
  if (!client) {
    return {
      httpStatus: 503,
      body: {
        status: "error",
        code: "SERVICE_UNAVAILABLE",
        error:
          "Clarification service is temporarily unavailable. Please try again shortly.",
      },
    };
  }

  const tokenHash = hashClarificationToken(tokenCheck.token);
  const { data: sessionRow, error: sessionErr } = await client
    .from("clarification_sessions")
    .select("id, status, expires_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (sessionErr) {
    return {
      httpStatus: 503,
      body: {
        status: "error",
        code: "SERVICE_UNAVAILABLE",
        error:
          "Clarification service is temporarily unavailable. Please try again shortly.",
      },
    };
  }

  if (!sessionRow) {
    return {
      httpStatus: 404,
      body: {
        status: "error",
        code: "INVALID_CLARIFICATION_LINK",
        error: "This clarification link is invalid or unavailable.",
      },
    };
  }

  const effectiveStatus = computeEffectiveSessionStatus(
    sessionRow.status as ClarificationSessionStatusValue,
    sessionRow.expires_at as string,
    options.nowMs ?? Date.now()
  );

  if (effectiveStatus === "expired") {
    return {
      httpStatus: 410,
      body: {
        status: "expired",
        code: "SESSION_EXPIRED",
        error: "This clarification link has expired and can no longer accept responses.",
        expiresAt: sessionRow.expires_at as string,
      },
    };
  }

  if (effectiveStatus === "revoked") {
    return {
      httpStatus: 410,
      body: {
        status: "revoked",
        code: "SESSION_REVOKED",
        error: "This clarification link has been revoked and cannot accept responses.",
      },
    };
  }

  if (effectiveStatus === "submitted") {
    return {
      httpStatus: 409,
      body: {
        status: "submitted",
        code: "SESSION_ALREADY_SUBMITTED",
        error: "Responses for this clarification link have already been submitted.",
      },
    };
  }

  // Preserve verbatim substantive text without silently altering client wording;
  // convert whitespace-only optional notes cleanly to null.
  const normalizedAnswers = answers.map((ans) => ({
    sessionQuestionId: ans.sessionQuestionId,
    answerStatus: ans.answerStatus,
    answerText:
      ans.answerStatus === "answered"
        ? (ans.answerText ?? "")
        : ans.answerText && ans.answerText.trim().length > 0
          ? ans.answerText
          : null,
  }));

  const { data: rpcRows, error: rpcErr } = await client.rpc(
    "submit_clarification_answers",
    {
      p_token_hash: tokenHash,
      p_answers: normalizedAnswers,
    }
  );

  if (rpcErr) {
    const code = (rpcErr as { code?: string }).code;
    const msg = rpcErr.message?.toLowerCase() ?? "";

    if (code === "23505" || msg.includes("already been submitted")) {
      return {
        httpStatus: 409,
        body: {
          status: "submitted",
          code: "SESSION_ALREADY_SUBMITTED",
          error: "Responses for this clarification link have already been submitted.",
        },
      };
    }

    if (msg.includes("expired")) {
      return {
        httpStatus: 410,
        body: {
          status: "expired",
          code: "SESSION_EXPIRED",
          error: "This clarification link has expired and can no longer accept responses.",
        },
      };
    }

    if (msg.includes("no longer active") || msg.includes("revoked")) {
      return {
        httpStatus: 410,
        body: {
          status: "revoked",
          code: "SESSION_REVOKED",
          error: "This clarification link is no longer active.",
        },
      };
    }

    if (
      code === "23503" ||
      code === "22023" ||
      msg.includes("required") ||
      msg.includes("belong")
    ) {
      return {
        httpStatus: 400,
        body: {
          status: "error",
          code: "VALIDATION_ERROR",
          error:
            "Please ensure all required questions are completed with valid responses for this session.",
        },
      };
    }

    return {
      httpStatus: 503,
      body: {
        status: "error",
        code: "SERVICE_UNAVAILABLE",
        error:
          "Unable to save your responses right now. Your draft is preserved—please try again.",
      },
    };
  }

  const row = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
  const answerCount = Number(
    (row as { answer_count?: number } | undefined)?.answer_count ??
      normalizedAnswers.length
  );

  return {
    httpStatus: 200,
    body: {
      submitted: true,
      status: "submitted",
      answerCount,
      submittedAt: new Date().toISOString(),
    },
  };
}
