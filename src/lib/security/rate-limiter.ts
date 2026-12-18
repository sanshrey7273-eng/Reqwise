import "server-only";

import { createHmac } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type RateLimitBucketType = "minute" | "hour" | "day";

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
  unavailable?: boolean;
  errorCode?: "RATE_LIMIT_EXCEEDED" | "GEMINI_BUDGET_EXCEEDED" | "RATE_LIMITER_UNAVAILABLE";
  message?: string;
}

export interface RateLimitRule {
  scopeKey: string;
  bucketType: RateLimitBucketType;
  maxRequests: number;
  windowSeconds: number;
  errorCode: "RATE_LIMIT_EXCEEDED" | "GEMINI_BUDGET_EXCEEDED";
  message: string;
}

export interface RateLimitStore {
  consume(
    scopeKey: string,
    bucketType: RateLimitBucketType,
    maxRequests: number,
    windowSeconds: number
  ): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }>;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

export function getRateLimitConfig() {
  return {
    analyzeGuestRpm: parsePositiveInt(process.env.REQWISE_RATE_ANALYZE_GUEST_RPM, 3),
    analyzeGuestRph: parsePositiveInt(process.env.REQWISE_RATE_ANALYZE_GUEST_RPH, 10),
    analyzeUserRpm: parsePositiveInt(process.env.REQWISE_RATE_ANALYZE_USER_RPM, 5),
    analyzeUserRph: parsePositiveInt(process.env.REQWISE_RATE_ANALYZE_USER_RPH, 20),
    exportRpm: parsePositiveInt(process.env.REQWISE_RATE_EXPORT_RPM, 5),
    exportRph: parsePositiveInt(process.env.REQWISE_RATE_EXPORT_RPH, 20),
    mutationRpm: parsePositiveInt(process.env.REQWISE_RATE_MUTATION_RPM, 20),
    clarifySessionRpm: parsePositiveInt(
      process.env.REQWISE_RATE_CLARIFY_SESSION_RPM,
      10
    ),
    clarifySessionRph: parsePositiveInt(
      process.env.REQWISE_RATE_CLARIFY_SESSION_RPH,
      40
    ),
    publicClarifyRpm: parsePositiveInt(
      process.env.REQWISE_RATE_PUBLIC_CLARIFY_RPM,
      30
    ),
    publicClarifyRph: parsePositiveInt(
      process.env.REQWISE_RATE_PUBLIC_CLARIFY_RPH,
      120
    ),
    publicClarifySubmitRpm: parsePositiveInt(
      process.env.REQWISE_RATE_PUBLIC_CLARIFY_SUBMIT_RPM,
      5
    ),
    publicClarifySubmitRph: parsePositiveInt(
      process.env.REQWISE_RATE_PUBLIC_CLARIFY_SUBMIT_RPH,
      20
    ),
    judgeLoginRpm: parsePositiveInt(process.env.REQWISE_RATE_JUDGE_LOGIN_RPM, 10),
    judgeLoginRph: parsePositiveInt(process.env.REQWISE_RATE_JUDGE_LOGIN_RPH, 40),
    geminiGlobalRpm: parsePositiveInt(process.env.REQWISE_GEMINI_GLOBAL_RPM, 12),
    geminiGlobalRpd: parsePositiveInt(process.env.REQWISE_GEMINI_GLOBAL_RPD, 400),
    geminiGlobalTpm: parsePositiveInt(process.env.REQWISE_GEMINI_GLOBAL_TPM, 200_000),
    geminiMaxConcurrent: parsePositiveInt(process.env.REQWISE_GEMINI_MAX_CONCURRENT, 4),
  };
}

/**
 * Extracts a trusted client IP from platform-verified headers in priority order
 * (x-vercel-forwarded-for, cf-connecting-ip, x-real-ip, x-forwarded-for),
 * never trusting raw client-supplied values as database keys directly.
 */
export function extractPlatformClientIp(request: NextRequest): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const ip = vercelForwarded.split(",")[0]?.trim();
    if (ip) return ip;
  }

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "local-dev";
}

/**
 * Derives a keyed pseudonymous guest identifier (HMAC-SHA256 truncated to 24 hex chars)
 * so raw IP addresses are never persisted in rate-limit tables.
 */
export function buildPseudonymousGuestKey(request: NextRequest): string {
  const ip = extractPlatformClientIp(request);
  const pepper =
    process.env.RATE_LIMIT_PEPPER?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "reqwise-dev-local-pepper";

  const digest = createHmac("sha256", pepper).update(ip).digest("hex").slice(0, 24);
  return `guest:${digest}`;
}

export function buildActorKey(
  request: NextRequest,
  verifiedUserId?: string | null
): { actorKey: string; isAuthenticated: boolean } {
  if (verifiedUserId) {
    return { actorKey: `user:${verifiedUserId}`, isAuthenticated: true };
  }
  return { actorKey: buildPseudonymousGuestKey(request), isAuthenticated: false };
}

/**
 * In-memory atomic fixed-window store used ONLY in local dev / tests
 * when a shared Supabase service-role store is not configured or passed.
 */
interface MemoryBucket {
  windowStartMs: number;
  windowSeconds: number;
  count: number;
}

export function createInMemoryRateLimitStore(
  nowFn: () => number = () => Date.now()
): RateLimitStore {
  const buckets = new Map<string, MemoryBucket>();

  return {
    async consume(scopeKey, _bucketType, maxRequests, windowSeconds) {
      const now = nowFn();
      const existing = buckets.get(scopeKey);
      const expired =
        !existing || existing.windowStartMs + existing.windowSeconds * 1000 <= now;

      if (expired) {
        buckets.set(scopeKey, {
          windowStartMs: now,
          windowSeconds,
          count: 1,
        });
        return {
          allowed: true,
          remaining: Math.max(0, maxRequests - 1),
          retryAfterSeconds: 0,
        };
      }

      if (existing.count >= maxRequests) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((existing.windowStartMs + existing.windowSeconds * 1000 - now) / 1000)
        );
        return { allowed: false, remaining: 0, retryAfterSeconds };
      }

      existing.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - existing.count),
        retryAfterSeconds: 0,
      };
    },
  };
}

let devFallbackStore = createInMemoryRateLimitStore();

export function resetDevRateLimitStoreForTests(): void {
  devFallbackStore = createInMemoryRateLimitStore();
}

function getServerRateLimitSecret(): string | null {
  const secret =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return secret || null;
}

let cachedServiceClient: SupabaseClient | null = null;

/**
 * Isolated Supabase service-role client used strictly by the rate-limiter module.
 * Never exported or used for user project CRUD.
 */
function getIsolatedRateLimitClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const secretKey = getServerRateLimitSecret();
  if (!secretKey) return null;

  if (!cachedServiceClient) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
    cachedServiceClient = createClient(url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedServiceClient;
}

export function createSupabaseRateLimitStore(
  client: SupabaseClient
): RateLimitStore {
  return {
    async consume(scopeKey, bucketType, maxRequests, windowSeconds) {
      const { data, error } = await client.rpc("consume_rate_limit", {
        p_scope_key: scopeKey,
        p_bucket_type: bucketType,
        p_max_requests: maxRequests,
        p_window_seconds: windowSeconds,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        throw new Error(error?.message || "Distributed rate-limit RPC failed.");
      }

      const row = data[0] as {
        allowed?: boolean;
        remaining?: number;
        retry_after_seconds?: number;
      };

      return {
        allowed: Boolean(row.allowed),
        remaining: Number(row.remaining ?? 0),
        retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
      };
    },
  };
}

function shouldFailClosedWhenStoreUnavailable(): boolean {
  if (process.env.REQWISE_ALLOW_LOCAL_RATE_LIMIT === "1") return false;
  return process.env.NODE_ENV === "production";
}

export async function enforceRateLimitRules(
  rules: RateLimitRule[],
  options: { store?: RateLimitStore; failClosed?: boolean } = {}
): Promise<RateLimitDecision> {
  let store = options.store;
  const failClosed = options.failClosed ?? shouldFailClosedWhenStoreUnavailable();

  if (!store) {
    const sbClient = getIsolatedRateLimitClient();
    if (sbClient) {
      store = createSupabaseRateLimitStore(sbClient);
    } else if (failClosed) {
      return {
        allowed: false,
        unavailable: true,
        retryAfterSeconds: 30,
        errorCode: "RATE_LIMITER_UNAVAILABLE",
        message:
          "Request protection store is currently unavailable. Please retry shortly.",
      };
    } else {
      store = devFallbackStore;
    }
  }

  for (const rule of rules) {
    try {
      const res = await store.consume(
        rule.scopeKey,
        rule.bucketType,
        rule.maxRequests,
        rule.windowSeconds
      );
      if (!res.allowed) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, res.retryAfterSeconds),
          errorCode: rule.errorCode,
          message: rule.message,
        };
      }
    } catch {
      if (failClosed) {
        return {
          allowed: false,
          unavailable: true,
          retryAfterSeconds: 30,
          errorCode: "RATE_LIMITER_UNAVAILABLE",
          message:
            "Request protection store is currently unavailable. Please retry shortly.",
        };
      }
      const fallbackRes = await devFallbackStore.consume(
        rule.scopeKey,
        rule.bucketType,
        rule.maxRequests,
        rule.windowSeconds
      );
      if (!fallbackRes.allowed) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, fallbackRes.retryAfterSeconds),
          errorCode: rule.errorCode,
          message: rule.message,
        };
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

// Process-local Gemini concurrency guard
let activeGeminiCalls = 0;

export function tryAcquireGeminiConcurrencySlot(): (() => void) | null {
  const { geminiMaxConcurrent } = getRateLimitConfig();
  if (activeGeminiCalls >= geminiMaxConcurrent) {
    return null;
  }
  activeGeminiCalls += 1;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      activeGeminiCalls = Math.max(0, activeGeminiCalls - 1);
    }
  };
}

export function resetGeminiConcurrencyForTests(): void {
  activeGeminiCalls = 0;
}

// Conservative token estimator for Gemini analysis attempts:
// ~1,200 system prompt + schema tokens + request chars / 4 + 4,096 max output tokens.
// Because PostgreSQL consume_rate_limit increments by 1 per call, exact distributed
// per-token summation is bounded globally via 12 RPM (< 90k TPM worst-case) and
// enforced per-instance via this 60s fixed-window token budget.
const SYSTEM_PROMPT_AND_SCHEMA_TOKENS = 1200;
const MAX_ANALYSIS_OUTPUT_TOKENS = 4096;

export function estimateGeminiAttemptTokens(requestText: string): number {
  const inputTokens = Math.ceil(requestText.length / 4);
  return SYSTEM_PROMPT_AND_SCHEMA_TOKENS + inputTokens + MAX_ANALYSIS_OUTPUT_TOKENS;
}

let tokenWindowStartMs = 0;
let tokenWindowUsed = 0;

export function consumeGeminiTokenBudget(
  estimatedTokens: number,
  nowMs: number = Date.now()
): RateLimitDecision {
  const { geminiGlobalTpm } = getRateLimitConfig();
  const windowMs = 60_000;

  if (tokenWindowStartMs === 0 || nowMs - tokenWindowStartMs >= windowMs) {
    tokenWindowStartMs = nowMs;
    tokenWindowUsed = 0;
  }

  if (tokenWindowUsed + estimatedTokens > geminiGlobalTpm) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((tokenWindowStartMs + windowMs - nowMs) / 1000)
    );
    return {
      allowed: false,
      retryAfterSeconds,
      errorCode: "GEMINI_BUDGET_EXCEEDED",
      message:
        "AI token budget for this minute has been reached. Please retry shortly.",
    };
  }

  tokenWindowUsed += estimatedTokens;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetGeminiTokenBudgetForTests(): void {
  tokenWindowStartMs = 0;
  tokenWindowUsed = 0;
}

export function buildAnalyzeRateLimitRules(
  actorKey: string,
  isAuthenticated: boolean
): RateLimitRule[] {
  const cfg = getRateLimitConfig();
  const rpm = isAuthenticated ? cfg.analyzeUserRpm : cfg.analyzeGuestRpm;
  const rph = isAuthenticated ? cfg.analyzeUserRph : cfg.analyzeGuestRph;

  return [
    {
      scopeKey: `analyze:m:${actorKey}`,
      bucketType: "minute",
      maxRequests: rpm,
      windowSeconds: 60,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Too many analysis requests. Please wait a minute and try again.",
    },
    {
      scopeKey: `analyze:h:${actorKey}`,
      bucketType: "hour",
      maxRequests: rph,
      windowSeconds: 3600,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Hourly analysis limit reached. Please try again later.",
    },
  ];
}

export function buildGlobalGeminiAttemptRules(): RateLimitRule[] {
  const cfg = getRateLimitConfig();
  return [
    {
      scopeKey: "gemini_global:rpm",
      bucketType: "minute",
      maxRequests: cfg.geminiGlobalRpm,
      windowSeconds: 60,
      errorCode: "GEMINI_BUDGET_EXCEEDED",
      message:
        "AI analysis service is handling high demand right now. Please retry shortly.",
    },
    {
      scopeKey: "gemini_global:rpd",
      bucketType: "day",
      maxRequests: cfg.geminiGlobalRpd,
      windowSeconds: 86400,
      errorCode: "GEMINI_BUDGET_EXCEEDED",
      message:
        "Daily AI analysis capacity has been reached for today. Please try again tomorrow.",
    },
  ];
}

export function buildExportRateLimitRules(
  actorKey: string,
  kind: "excel" | "pdf" | "markdown" = "excel"
): RateLimitRule[] {
  const cfg = getRateLimitConfig();
  const label =
    kind === "pdf"
      ? "PDF export"
      : kind === "markdown"
        ? "Markdown export"
        : "Excel export";
  return [
    {
      scopeKey: `export:m:${actorKey}`,
      bucketType: "minute",
      maxRequests: cfg.exportRpm,
      windowSeconds: 60,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: `Too many ${label} requests. Please wait a minute before retrying.`,
    },
    {
      scopeKey: `export:h:${actorKey}`,
      bucketType: "hour",
      maxRequests: cfg.exportRph,
      windowSeconds: 3600,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: `Hourly ${label} limit reached. Please try again later.`,
    },
  ];
}

export function buildMutationRateLimitRules(userId: string): RateLimitRule[] {
  const cfg = getRateLimitConfig();
  return [
    {
      scopeKey: `mutation:m:user:${userId}`,
      bucketType: "minute",
      maxRequests: cfg.mutationRpm,
      windowSeconds: 60,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Too many save or profile requests. Please wait a moment and try again.",
    },
  ];
}

export function buildClarificationSessionRateLimitRules(
  userId: string
): RateLimitRule[] {
  const cfg = getRateLimitConfig();
  return [
    {
      scopeKey: `clarify_session:m:user:${userId}`,
      bucketType: "minute",
      maxRequests: cfg.clarifySessionRpm,
      windowSeconds: 60,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message:
        "Too many clarification link operations. Please wait a minute before retrying.",
    },
    {
      scopeKey: `clarify_session:h:user:${userId}`,
      bucketType: "hour",
      maxRequests: cfg.clarifySessionRph,
      windowSeconds: 3600,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message:
        "Hourly clarification link limit reached. Please try again later.",
    },
  ];
}

export function buildPublicClarifyReadRateLimitRules(
  guestKey: string
): RateLimitRule[] {
  const cfg = getRateLimitConfig();
  return [
    {
      scopeKey: `public_clarify_get:m:${guestKey}`,
      bucketType: "minute",
      maxRequests: cfg.publicClarifyRpm,
      windowSeconds: 60,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Too many clarification link requests. Please retry shortly.",
    },
    {
      scopeKey: `public_clarify_get:h:${guestKey}`,
      bucketType: "hour",
      maxRequests: cfg.publicClarifyRph,
      windowSeconds: 3600,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Hourly clarification link request limit reached. Please try again later.",
    },
  ];
}

export function buildPublicClarifySubmitRateLimitRules(
  guestKey: string
): RateLimitRule[] {
  const cfg = getRateLimitConfig();
  return [
    {
      scopeKey: `public_clarify_submit:m:${guestKey}`,
      bucketType: "minute",
      maxRequests: cfg.publicClarifySubmitRpm,
      windowSeconds: 60,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Too many clarification submission attempts. Please wait a minute.",
    },
    {
      scopeKey: `public_clarify_submit:h:${guestKey}`,
      bucketType: "hour",
      maxRequests: cfg.publicClarifySubmitRph,
      windowSeconds: 3600,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Hourly clarification submission limit reached. Please try again later.",
    },
  ];
}

export function buildJudgeDemoLoginRateLimitRules(
  actorKey: string
): RateLimitRule[] {
  const cfg = getRateLimitConfig();
  return [
    {
      scopeKey: `judge_demo_login:m:${actorKey}`,
      bucketType: "minute",
      maxRequests: cfg.judgeLoginRpm,
      windowSeconds: 60,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Too many demo login attempts. Please wait a minute and try again.",
    },
    {
      scopeKey: `judge_demo_login:h:${actorKey}`,
      bucketType: "hour",
      maxRequests: cfg.judgeLoginRph,
      windowSeconds: 3600,
      errorCode: "RATE_LIMIT_EXCEEDED",
      message: "Hourly demo login limit reached. Please try again later.",
    },
  ];
}
