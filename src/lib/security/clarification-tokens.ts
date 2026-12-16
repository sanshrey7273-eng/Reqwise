import "server-only";

import { createHash, randomBytes } from "node:crypto";
import {
  ALLOWED_CLARIFICATION_EXPIRY_DAYS,
  DEFAULT_CLARIFICATION_EXPIRY_DAYS,
} from "@/lib/validation/clarification-schema";
import type { ClarificationExpiryDays } from "@/types/clarification";

export const CLARIFICATION_TOKEN_BYTES = 32;
export const CLARIFICATION_TOKEN_EXPECTED_CHARS = 43;
export const CLARIFICATION_TOKEN_MAX_CHARS = 128;

/**
 * Generated tokens are 32 random bytes encoded with URL-safe base64 (43 chars).
 * Validation rejects malformed characters, whitespace, non-base64url symbols, and oversized inputs.
 */
const CLARIFICATION_TOKEN_REGEX = /^[A-Za-z0-9_-]{43}$/;

export function generateClarificationToken(): string {
  return randomBytes(CLARIFICATION_TOKEN_BYTES).toString("base64url");
}

export function validateClarificationToken(candidate: unknown): {
  valid: boolean;
  token?: string;
  reason?: string;
} {
  if (typeof candidate !== "string") {
    return { valid: false, reason: "Clarification token must be a string." };
  }
  if (candidate.length === 0) {
    return { valid: false, reason: "Clarification token is required." };
  }
  if (candidate.length > CLARIFICATION_TOKEN_MAX_CHARS) {
    return { valid: false, reason: "Clarification token exceeds maximum length." };
  }
  if (!CLARIFICATION_TOKEN_REGEX.test(candidate)) {
    return {
      valid: false,
      reason: "Clarification token format is invalid.",
    };
  }
  return { valid: true, token: candidate };
}

export function hashClarificationToken(rawToken: string): string {
  const checked = validateClarificationToken(rawToken);
  if (!checked.valid || !checked.token) {
    throw new Error(checked.reason ?? "Invalid clarification token.");
  }
  return createHash("sha256").update(checked.token, "utf8").digest("hex");
}

function normalizeHttpOrigin(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the trusted share link origin strictly from NEXT_PUBLIC_APP_URL
 * (with safe localhost dev fallback when unset outside production).
 * Never derives URLs from untrusted Host or X-Forwarded-* headers.
 */
export function resolveTrustedShareBaseUrl(): {
  origin: string;
  isLocalOnly: boolean;
} {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) {
    const origin = normalizeHttpOrigin(configured);
    if (!origin) {
      throw new Error(
        "NEXT_PUBLIC_APP_URL is malformed and cannot be used to build clarification links."
      );
    }
    return {
      origin,
      isLocalOnly: isLocalhostShareOrigin(origin),
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_APP_URL must be configured in production before generating shareable clarification links."
    );
  }

  const fallback = "http://localhost:3000";
  return {
    origin: fallback,
    isLocalOnly: true,
  };
}

export function isLocalhostShareOrigin(originOrUrl: string): boolean {
  try {
    const host = new URL(originOrUrl).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}

export function buildClarificationShareUrl(rawToken: string): {
  shareUrl: string;
  isLocalOnly: boolean;
} {
  const checked = validateClarificationToken(rawToken);
  if (!checked.valid || !checked.token) {
    throw new Error(checked.reason ?? "Invalid clarification token.");
  }

  const { origin, isLocalOnly } = resolveTrustedShareBaseUrl();
  return {
    shareUrl: `${origin}/clarify/${checked.token}`,
    isLocalOnly,
  };
}

export function computeExpirationIso(
  expiryDays: ClarificationExpiryDays = DEFAULT_CLARIFICATION_EXPIRY_DAYS,
  nowMs: number = Date.now()
): string {
  if (!(ALLOWED_CLARIFICATION_EXPIRY_DAYS as readonly number[]).includes(expiryDays)) {
    throw new Error("Unsupported clarification link expiration window.");
  }
  return new Date(nowMs + expiryDays * 86_400_000).toISOString();
}
