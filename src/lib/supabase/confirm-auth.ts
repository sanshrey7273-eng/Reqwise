import type { EmailOtpType } from "@supabase/supabase-js";
import { sanitizeRedirectPath } from "@/lib/security/redirects";

export const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "recovery",
  "invite",
  "email_change",
  "email",
]);

export type ParsedConfirmParams =
  | {
      valid: true;
      tokenHash: string;
      type: EmailOtpType;
      nextPath: string;
    }
  | {
      valid: false;
      reason: "invalid_auth_link";
    };

export function getDefaultConfirmDestination(type: EmailOtpType): string {
  return type === "recovery" ? "/reset-password" : "/dashboard";
}

/**
 * Validates token_hash, type, and next destination from an email auth link
 * without consuming or trusting any token before explicit POST submission.
 */
export function parseConfirmLinkParams(
  rawTokenHash: string | null | undefined,
  rawType: string | null | undefined,
  rawNext: string | null | undefined
): ParsedConfirmParams {
  const tokenHash = typeof rawTokenHash === "string" ? rawTokenHash.trim() : "";
  const type = typeof rawType === "string" ? rawType.trim() : "";

  if (
    !tokenHash ||
    tokenHash.length > 512 ||
    !/^[A-Za-z0-9._+/=-]+$/.test(tokenHash) ||
    !ALLOWED_OTP_TYPES.has(type as EmailOtpType)
  ) {
    return { valid: false, reason: "invalid_auth_link" };
  }

  const otpType = type as EmailOtpType;
  const nextPath = sanitizeRedirectPath(
    rawNext,
    getDefaultConfirmDestination(otpType)
  );

  return {
    valid: true,
    tokenHash,
    type: otpType,
    nextPath,
  };
}
