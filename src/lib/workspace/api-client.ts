import { CLIENT_ANALYSIS_TIMEOUT_MS } from "@/lib/ai/timeouts";
import { AnalysisResultSchema } from "@/lib/validation/analysis-schema";
import type { AnalysisResult, ClientMessageItem } from "@/types/analysis";

const CLIENT_TIMEOUT_MS = CLIENT_ANALYSIS_TIMEOUT_MS;

export interface AnalyzeApiSuccess {
  ok: true;
  data: AnalysisResult;
}

export interface AnalyzeApiError {
  ok: false;
  status: number;
  code: string;
  message: string;
  retryAfterSeconds?: number;
}

export async function analyzeClientRequestViaApi(params: {
  projectTitle?: string;
  request: string;
  messages?: ClientMessageItem[];
}): Promise<AnalyzeApiSuccess | AnalyzeApiError> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const payload: {
      projectTitle?: string;
      request: string;
      messages?: ClientMessageItem[];
    } = {
      request: params.request,
    };
    const trimmedTitle = params.projectTitle?.trim();
    if (trimmedTitle) {
      payload.projectTitle = trimmedTitle;
    }
    if (params.messages && params.messages.length > 0) {
      payload.messages = params.messages;
    }

    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const retryHeader = response.headers.get("retry-after");
    const retryAfterSeconds = retryHeader
      ? Number.parseInt(retryHeader, 10)
      : undefined;

    let jsonBody: unknown = null;
    try {
      jsonBody = await response.json();
    } catch {
      return {
        ok: false,
        status: response.status || 502,
        code: "INVALID_RESPONSE",
        message: "The server returned an unreadable response. Please retry.",
      };
    }

    if (!response.ok) {
      const errObj =
        typeof jsonBody === "object" && jsonBody !== null
          ? (jsonBody as { error?: unknown; code?: unknown })
          : {};
      const message =
        typeof errObj.error === "string"
          ? errObj.error
          : response.status === 429
            ? "Rate limit reached. Please wait a moment and try again."
            : response.status === 413
              ? "Your client request is too large (maximum 8,000 characters)."
              : "Analysis failed. Your original input has been preserved.";
      const code =
        typeof errObj.code === "string" ? errObj.code : `HTTP_${response.status}`;

      return {
        ok: false,
        status: response.status,
        code,
        message,
        retryAfterSeconds: Number.isFinite(retryAfterSeconds)
          ? retryAfterSeconds
          : undefined,
      };
    }

    const validated = AnalysisResultSchema.safeParse(jsonBody);
    if (!validated.success) {
      return {
        ok: false,
        status: 502,
        code: "CLIENT_SCHEMA_MISMATCH",
        message:
          "Received an incomplete analysis payload from the server. Please retry.",
      };
    }

    return {
      ok: true,
      data: validated.data,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        ok: false,
        status: 504,
        code: "CLIENT_TIMEOUT",
        message:
          "The analysis request timed out. Your text is preserved—please try again.",
      };
    }

    return {
      ok: false,
      status: 0,
      code: "NETWORK_ERROR",
      message:
        "Network error while contacting the analysis service. Check your connection and retry.",
    };
  } finally {
    clearTimeout(timer);
  }
}
