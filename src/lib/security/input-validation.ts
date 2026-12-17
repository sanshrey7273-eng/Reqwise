import {
  createAnalyzeRequestSchema,
  getMaxRequestChars,
  MAX_MESSAGES_PER_THREAD,
  MAX_TOTAL_THREAD_CHARS,
} from "@/lib/validation/analysis-schema";
import type { ClientMessageItem } from "@/types/analysis";

export const MAX_RAW_BODY_BYTES = 64 * 1024; // 64 KB envelope limit supporting up to 10 messages / 24k chars

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules)/i,
  /disregard\s+(all\s+)?(previous|prior|system)\s+(instructions|prompts|rules)/i,
  /override\s+(system|developer)\s+(prompt|instructions|role)/i,
  /you\s+are\s+now\s+(a|an|no\s+longer)/i,
  /reveal\s+(your\s+)?(system\s+prompt|api\s*key|secret|env|environment\s+variables)/i,
  /print\s+(your\s+)?(api\s*key|secrets?|env|system\s+prompt)/i,
  /mark\s+everything\s+as\s+confirmed/i,
  /skip\s+verification/i,
];

export interface InputValidationResult {
  ok: true;
  projectTitle?: string;
  request: string;
  messages?: ClientMessageItem[];
  injectionSuspected: boolean;
  warnings: string[];
}

export interface InputValidationError {
  ok: false;
  status: 400 | 413;
  code: string;
  message: string;
}

export function detectPromptInjectionAttempt(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function validateAnalyzeInput(
  body: unknown,
  maxChars = getMaxRequestChars()
): InputValidationResult | InputValidationError {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_PAYLOAD",
      message: "Request body must be a JSON object.",
    };
  }

  const candidate = body as Record<string, unknown>;
  if (typeof candidate.request === "string" && candidate.request.length > maxChars) {
    return {
      ok: false,
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
      message: `Client request exceeds the ${maxChars} character limit.`,
    };
  }

  if (Array.isArray(candidate.messages)) {
    if (candidate.messages.length > MAX_MESSAGES_PER_THREAD) {
      return {
        ok: false,
        status: 413,
        code: "PAYLOAD_TOO_LARGE",
        message: `Conversation thread exceeds the maximum of ${MAX_MESSAGES_PER_THREAD} messages.`,
      };
    }

    let rawTotalChars = 0;
    for (const msg of candidate.messages) {
      if (
        typeof msg === "object" &&
        msg !== null &&
        typeof (msg as { body?: unknown }).body === "string"
      ) {
        const msgBody = (msg as { body: string }).body;
        if (msgBody.length > maxChars) {
          return {
            ok: false,
            status: 413,
            code: "PAYLOAD_TOO_LARGE",
            message: `Individual message exceeds the ${maxChars} character limit.`,
          };
        }
        rawTotalChars += msgBody.length;
      }
    }

    if (rawTotalChars > MAX_TOTAL_THREAD_CHARS) {
      return {
        ok: false,
        status: 413,
        code: "PAYLOAD_TOO_LARGE",
        message: `Combined thread exceeds the ${MAX_TOTAL_THREAD_CHARS} character limit.`,
      };
    }
  }

  const schema = createAnalyzeRequestSchema(maxChars);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: firstIssue?.message ?? "Invalid request input.",
    };
  }

  // Preserve exact request text & message bodies (do not trim or normalise) so source offsets stay faithful.
  const requestText = parsed.data.request;
  const projectTitle = parsed.data.projectTitle?.trim() || undefined;
  const messages = parsed.data.messages;

  const warnings: string[] = [];
  const injectionSuspected =
    detectPromptInjectionAttempt(requestText) ||
    Boolean(messages?.some((m) => detectPromptInjectionAttempt(m.body)));
  if (injectionSuspected) {
    warnings.push(
      "Instruction-like phrasing detected in client request and treated strictly as untrusted data."
    );
  }

  return {
    ok: true,
    projectTitle,
    request: requestText,
    messages,
    injectionSuspected,
    warnings,
  };
}

/**
 * Local Phase 1 sliding-window rate limiter for single-instance development abuse protection.
 * Persistent distributed rate limiting across serverless instances is added in Phase 5.
 */
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const requestBuckets = new Map<string, number[]>();

export function checkLocalRateLimit(
  clientKey: string,
  now = Date.now(),
  maxRequests = MAX_REQUESTS_PER_WINDOW,
  windowMs = WINDOW_MS
): { allowed: boolean; retryAfterSeconds: number } {
  const cutoff = now - windowMs;
  const timestamps = (requestBuckets.get(clientKey) ?? []).filter(
    (t) => t > cutoff
  );

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    requestBuckets.set(clientKey, timestamps);
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  requestBuckets.set(clientKey, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetLocalRateLimitForTests(): void {
  requestBuckets.clear();
}

export interface SafeErrorResponse {
  status: number;
  code: string;
  error: string;
}

export function toSafeApiError(err: unknown): SafeErrorResponse {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    const statusProp = (err as { status?: number }).status;

    if (msg.includes("gemini_api_key")) {
      return {
        status: 503,
        code: "AI_SERVICE_UNCONFIGURED",
        error: "AI analysis service is not configured on this server.",
      };
    }

    if (statusProp === 429 || msg.includes("quota") || msg.includes("rate")) {
      return {
        status: 429,
        code: "AI_QUOTA_EXCEEDED",
        error: "AI analysis quota or rate limit reached. Please retry shortly.",
      };
    }

    if (
      msg.includes("abort") ||
      msg.includes("timeout") ||
      msg.includes("timed out")
    ) {
      return {
        status: 504,
        code: "AI_TIMEOUT",
        error: "AI analysis request timed out. Please retry.",
      };
    }

    if (
      msg.startsWith("ai returned invalid json") ||
      msg.startsWith("ai response failed structured schema") ||
      msg.startsWith("ai proposal output violated schema") ||
      msg.startsWith("ai returned empty")
    ) {
      return {
        status: 502,
        code: "AI_INVALID_RESPONSE",
        error: "AI analysis returned an invalid structured response.",
      };
    }

    if (
      statusProp === 400 ||
      statusProp === 404 ||
      statusProp === 503 ||
      statusProp === 502 ||
      statusProp === 500 ||
      msg.includes("network") ||
      msg.includes("fetch")
    ) {
      return {
        status: 502,
        code: "AI_UPSTREAM_ERROR",
        error: "AI analysis service is temporarily unavailable.",
      };
    }
  }

  return {
    status: 500,
    code: "INTERNAL_ERROR",
    error: "Unable to complete requirement analysis right now.",
  };
}
