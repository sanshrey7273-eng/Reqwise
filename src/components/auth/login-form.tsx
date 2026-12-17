"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { dispatchNavigationStart } from "@/components/layout/navigation-loader";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sanitizeRedirectPath } from "@/lib/security/redirects";
import {
  mapSignInError,
  mapSignupOrResendError,
} from "@/lib/supabase/auth-errors";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  const signupHref =
    nextPath !== "/dashboard"
      ? `/signup?next=${encodeURIComponent(nextPath)}`
      : "/signup";

  async function handleResendVerification() {
    const candidate = (resendEmail || email).trim();
    setResendStatus(null);
    setResendError(null);

    if (!isSupabaseConfigured()) {
      setResendError("Authentication service is not configured.");
      return;
    }

    if (!candidate || !EMAIL_REGEX.test(candidate)) {
      setResendError(
        "Please enter a valid email address to resend verification."
      );
      return;
    }

    setIsResending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: candidate,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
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

    if (!isSupabaseConfigured()) {
      setErrorMessage("Authentication service is not configured.");
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setIsLoading(true);
    let willNavigate = false;
    try {
      const supabase = createBrowserSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const mapped = mapSignInError(error);
        setErrorMessage(mapped.message);
        if (mapped.needsVerification) {
          setResendEmail(trimmedEmail);
          setResendError(null);
          setResendStatus(null);
          setShowResendPanel(true);
        }
        return;
      }

      if (!data.session) {
        setErrorMessage(
          "Sign-in could not be completed. Please try again or confirm your email."
        );
        return;
      }

      willNavigate = true;
      dispatchNavigationStart();
      window.location.assign(nextPath);
    } catch {
      setErrorMessage("Unable to sign in right now. Please try again.");
    } finally {
      if (!willNavigate) {
        setIsLoading(false);
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <div>
        <label
          htmlFor="login-email"
          className="block text-xs font-medium text-[#C4CAD4]"
        >
          Email Address
        </label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          disabled={isLoading}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          placeholder="you@example.com"
          className="mt-2"
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor="login-password"
            className="block text-xs font-medium text-[#C4CAD4]"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs text-[#D4C4A8] transition-colors hover:text-[#F4F1DE] hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative mt-2">
          <Input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            disabled={isLoading}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Enter your password"
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-[#C4CAD4] transition-colors hover:text-[#F4F1DE]"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        isLoading={isLoading}
        loadingText="Signing in..."
        className="w-full"
      >
        Sign In
      </Button>

      <div className="space-y-3 border-t border-[#415A77]/32 pt-4 text-center text-xs text-[#C4CAD4]">
        <p>
          Need to verify your email?{" "}
          <button
            type="button"
            onClick={() => {
              setResendEmail((prev) => prev || email.trim());
              setResendError(null);
              setResendStatus(null);
              setShowResendPanel((prev) => !prev);
            }}
            className="cursor-pointer font-medium text-[#D4C4A8] hover:underline"
          >
            {showResendPanel
              ? "Hide resend verification"
              : "Resend confirmation email"}
          </button>
        </p>

        {showResendPanel && (
          <div className="space-y-2.5 rounded-xl border border-[#415A77]/38 bg-[#0D1B2A]/88 p-3.5 text-left">
            <label
              htmlFor="login-resend-email"
              className="block text-[11px] font-medium text-[#C4CAD4]"
            >
              Confirmation Email Address
            </label>
            <Input
              id="login-resend-email"
              type="email"
              surface="surface"
              value={resendEmail}
              disabled={isResending}
              onChange={(e) => {
                setResendEmail(e.target.value);
                if (resendError) setResendError(null);
              }}
              placeholder="you@example.com"
              className="h-9 py-1.5 text-xs"
            />
            {resendError && (
              <Alert variant="error" className="p-2.5 text-[11px]">
                {resendError}
              </Alert>
            )}
            {resendStatus && (
              <Alert variant="success" className="p-2.5 text-[11px]">
                {resendStatus}
              </Alert>
            )}
            <Button
              type="button"
              variant="outline-accent"
              size="sm"
              onClick={() => void handleResendVerification()}
              isLoading={isResending}
              loadingText="Sending confirmation link..."
              className="w-full"
            >
              Send Fresh Confirmation Email
            </Button>
          </div>
        )}

        <p>
          Don&apos;t have an account?{" "}
          <Link
            href={signupHref}
            className="font-medium text-[#D4C4A8] hover:underline"
          >
            Create an account
          </Link>
        </p>
        <p>
          Want to test without an account?{" "}
          <Link
            href="/workspace/new"
            className="font-medium text-[#F4F1DE] underline decoration-[#415A77] underline-offset-2 hover:text-[#D4C4A8]"
          >
            Continue as Guest
          </Link>
        </p>
      </div>
    </form>
  );
}
