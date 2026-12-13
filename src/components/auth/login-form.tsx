"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { sanitizeRedirectPath } from "@/lib/security/redirects";
import {
  mapSignInError,
  mapSignupOrResendError,
} from "@/lib/supabase/auth-errors";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

const URL_ERROR_MESSAGES: Record<string, string> = {
  invalid_auth_link:
    "The verification or recovery link is invalid or expired. Request a new link if needed.",
  auth_exchange_failed:
    "Unable to complete sign-in from the link. Open the link in the same browser you used to sign up, or request a fresh verification email below.",
  verification_failed:
    "Email verification failed or expired. Request a fresh confirmation email below and open only the newest link.",
  auth_unconfigured: "Authentication service is not configured.",
};

export function LoginForm() {
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(
    searchParams.get("next"),
    "/dashboard"
  );
  const urlErrorCode = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    urlErrorCode ? (URL_ERROR_MESSAGES[urlErrorCode] ?? "Authentication error.") : null
  );

  const [showResendPanel, setShowResendPanel] = useState(
    urlErrorCode === "verification_failed" ||
      urlErrorCode === "invalid_auth_link" ||
      urlErrorCode === "auth_exchange_failed"
  );
  const [resendEmail, setResendEmail] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  async function handleResendVerification() {
    const candidate = (resendEmail || email).trim();
    setResendStatus(null);
    setResendError(null);

    if (!candidate || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) {
      setResendError("Please enter a valid email address to resend verification.");
      return;
    }

    setIsResending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: candidate,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setResendError(mapSignupOrResendError(error));
        return;
      }

      // Preserve anti-account-enumeration with a generic confirmation response.
      setResendStatus(
        `If an unverified account exists for ${candidate}, a fresh verification email has been requested.`
      );
    } catch {
      setResendError("Unable to resend confirmation email right now.");
    } finally {
      setIsResending(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Please enter your email address and password.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const mapped = mapSignInError(error);
        setErrorMessage(mapped.message);
        if (mapped.needsVerification) {
          setResendEmail(trimmedEmail);
          setShowResendPanel(true);
        }
        return;
      }

      window.location.assign(nextPath);
    } catch {
      setErrorMessage("Unable to sign in right now. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 p-3 text-xs text-[#F4F4F5]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF6464]" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div>
        <label
          htmlFor="login-email"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          Email Address
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          disabled={isLoading}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor="login-password"
            className="block text-xs font-medium text-[#A1A1AA]"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs text-[#16D364] hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative mt-1.5">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            disabled={isLoading}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full rounded-lg border border-[#272B29] bg-[#141616] py-2 pr-10 pl-3.5 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#16D364] px-4 py-2 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956] disabled:opacity-60"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Signing in...
          </>
        ) : (
          "Sign In"
        )}
      </button>

      <div className="space-y-2 border-t border-[#272B29] pt-4 text-center text-xs text-[#A1A1AA]">
        <p>
          Need to verify your email?{" "}
          <button
            type="button"
            onClick={() => {
              setResendEmail((prev) => prev || email.trim());
              setShowResendPanel((prev) => !prev);
            }}
            className="font-medium text-[#16D364] hover:underline"
          >
            {showResendPanel ? "Hide resend verification" : "Resend confirmation email"}
          </button>
        </p>

        {showResendPanel && (
          <div className="space-y-2.5 rounded-lg border border-[#272B29] bg-[#141616] p-3 text-left">
            <label
              htmlFor="login-resend-email"
              className="block text-[11px] font-medium text-[#A1A1AA]"
            >
              Confirmation Email Address
            </label>
            <input
              id="login-resend-email"
              type="email"
              value={resendEmail}
              disabled={isResending}
              onChange={(e) => setResendEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#272B29] bg-[#0E1010] px-3 py-1.5 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
            />
            {resendError && (
              <p role="alert" className="text-[11px] text-[#EF6464]">
                {resendError}
              </p>
            )}
            {resendStatus && (
              <p role="status" className="text-[11px] text-[#16D364]">
                {resendStatus}
              </p>
            )}
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              disabled={isResending}
              className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#16D364]/40 bg-[#075C32]/30 px-3 py-1.5 text-xs font-semibold text-[#F4F4F5] transition-colors hover:bg-[#075C32]/50 disabled:opacity-60"
            >
              {isResending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Sending confirmation link...
                </>
              ) : (
                "Send Fresh Confirmation Email"
              )}
            </button>
          </div>
        )}

        <p>
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-medium text-[#16D364] hover:underline">
            Create an account
          </Link>
        </p>
        <p>
          Want to test without an account?{" "}
          <Link
            href="/workspace/new"
            className="font-medium text-[#F4F4F5] underline decoration-[#272B29] underline-offset-2 hover:text-[#16D364]"
          >
            Continue as Guest
          </Link>
        </p>
      </div>
    </form>
  );
}
