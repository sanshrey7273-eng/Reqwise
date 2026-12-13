export interface AuthErrorLike {
  code?: string;
  message?: string;
  status?: number;
}

function isRateLimitError(err: AuthErrorLike): boolean {
  const msg = (err.message ?? "").toLowerCase();
  const code = (err.code ?? "").toLowerCase();
  return (
    err.status === 429 ||
    code.includes("rate_limit") ||
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("security purposes")
  );
}

/**
 * Maps Supabase signInWithPassword errors to clear, safe user guidance without
 * exposing raw provider internals.
 */
export function mapSignInError(err: AuthErrorLike): {
  message: string;
  needsVerification: boolean;
} {
  const code = (err.code ?? "").toLowerCase();
  const msg = (err.message ?? "").toLowerCase();

  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return {
      message:
        "Your email address is not confirmed yet. Open the latest verification link in your inbox, or request a fresh confirmation email below.",
      needsVerification: true,
    };
  }

  if (isRateLimitError(err)) {
    return {
      message:
        "Too many sign-in attempts right now. Please wait a minute and try again.",
      needsVerification: false,
    };
  }

  return {
    message: "Invalid email or password. Please try again.",
    needsVerification: false,
  };
}

/**
 * Maps signup and verification-resend errors safely without leaking whether an
 * external account exists unless the caller submitted a malformed password/input.
 */
export function mapSignupOrResendError(err: AuthErrorLike): string {
  const msg = (err.message ?? "").toLowerCase();
  if (isRateLimitError(err)) {
    return "Email rate limit reached. Please wait a few minutes before requesting another confirmation email.";
  }
  if (msg.includes("sending") || msg.includes("smtp") || msg.includes("mail")) {
    return "Unable to deliver confirmation email right now. Please try again shortly or contact support.";
  }
  if (msg.includes("password")) {
    return err.message ?? "Password does not meet security requirements.";
  }
  return "Unable to process your request right now. Please try again shortly.";
}

/**
 * Maps password-recovery trigger errors while preserving anti-enumeration.
 */
export function mapRecoveryError(err: AuthErrorLike): string {
  if (isRateLimitError(err)) {
    return "Too many password reset requests right now. Please wait a few minutes before trying again.";
  }
  return "Unable to send recovery email right now. Please try again shortly.";
}
