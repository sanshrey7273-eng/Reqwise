"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check, Copy, Eye, EyeOff, ShieldCheck } from "lucide-react";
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

export interface JudgeDemoCredentialsProp {
  email: string;
  password: string;
}

interface LoginFormProps {
  judgeDemo?: JudgeDemoCredentialsProp | null;
}

export function LoginForm({ judgeDemo = null }: LoginFormProps) {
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
  const [isJudgeLoggingIn, setIsJudgeLoggingIn] = useState(false);
  const [judgeError, setJudgeError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"email" | "password" | null>(
    null
  );

  const signupHref =
    nextPath !== "/dashboard"
      ? `/signup?next=${encodeURIComponent(nextPath)}`
      : "/signup";

  async function handleCopyCredential(
    field: "email" | "password",
    value: string
  ) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const helper = document.createElement("textarea");
        helper.value = value;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
      }
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    } catch {
      setJudgeError(
        `Unable to copy ${field} automatically. Please select and copy it manually.`
      );
    }
  }

  async function handleJudgeDemoLogin() {
    setJudgeError(null);
    setErrorMessage(null);
    setIsJudgeLoggingIn(true);

    try {
      const response = await fetch("/api/auth/judge-demo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ next: nextPath }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; redirectTo?: string; error?: string }
        | null;

      if (!response.ok || !payload?.ok) {
        setJudgeError(
          payload?.error ??
            "Unable to sign in with the Judge Demo account right now."
        );
        setIsJudgeLoggingIn(false);
        return;
      }

      dispatchNavigationStart();
      window.location.assign(payload.redirectTo ?? nextPath);
    } catch {
      setJudgeError(
        "Network error while signing in as Judge. Please try again."
      );
      setIsJudgeLoggingIn(false);
    }
  }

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
    <div className="space-y-3.5">
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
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
          className="mt-1 h-9.5 text-sm"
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
        <div className="relative mt-1">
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
            className="h-9.5 pr-10 text-sm"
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
        size="md"
        isLoading={isLoading}
        disabled={isLoading || isJudgeLoggingIn}
        loadingText="Signing in..."
        className="h-10 w-full font-semibold"
      >
        Sign In
      </Button>

      <div className="space-y-2 border-t border-[#415A77]/30 pt-2.5 text-center text-[11.5px] text-[#C4CAD4]">
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
          <Link
            href={signupHref}
            className="font-medium text-[#D4C4A8] hover:underline"
          >
            Create an account
          </Link>
          <span aria-hidden="true" className="text-[#415A77]">
            ·
          </span>
          <button
            type="button"
            onClick={() => {
              setResendEmail((prev) => prev || email.trim());
              setResendError(null);
              setResendStatus(null);
              setShowResendPanel((prev) => !prev);
            }}
            className="cursor-pointer font-medium text-[#C4CAD4] transition-colors hover:text-[#D4C4A8] hover:underline"
          >
            {showResendPanel
              ? "Hide resend verification"
              : "Resend confirmation email"}
          </button>
          <span aria-hidden="true" className="hidden text-[#415A77] sm:inline">
            ·
          </span>
          <Link
            href="/workspace/new"
            className="font-medium text-[#F4F1DE] underline decoration-[#415A77] underline-offset-2 hover:text-[#D4C4A8]"
          >
            Continue as Guest
          </Link>
        </div>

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
      </div>
      </form>

      {judgeDemo && (
        <section
          aria-labelledby="judge-access-heading"
          data-testid="judge-access-section"
          className="relative overflow-hidden rounded-xl border border-[#D4C4A8]/35 bg-gradient-to-br from-[#162338]/95 via-[#0F1E30]/96 to-[#0B1624]/98 p-3.5 shadow-[0_14px_34px_-16px_rgba(212,196,168,0.22)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/65 to-transparent"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#D4C4A8]/40 bg-[#D4C4A8]/12 text-[#D4C4A8]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <h2
                id="judge-access-heading"
                className="font-sans text-[11.5px] font-semibold tracking-[0.14em] text-[#D4C4A8]"
              >
                JUDGE ACCESS
              </h2>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#778D7A]/45 bg-[#162829]/90 px-2.5 py-0.5 text-[10px] font-medium tracking-[0.06em] text-[#DCE7DD]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#778D7A]"
                aria-hidden="true"
              />
              Demo Account
            </span>
          </div>

          <p className="mt-1.5 text-[11.5px] leading-[1.45] text-[#C4CAD4]">
            Exploring Reqwise as a judge? Use our dedicated demo account to
            experience all application capabilities.
          </p>

          <div className="mt-2.5 divide-y divide-[#415A77]/28 overflow-hidden rounded-lg border border-[#415A77]/38 bg-[#091420]/90">
            <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 px-3 py-2 sm:flex sm:justify-between">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#8FA2B6] sm:w-[62px] sm:shrink-0">
                Email
              </span>
              <code
                data-testid="judge-demo-email"
                className="col-span-2 row-start-2 break-all font-mono text-xs text-[#F4F1DE] select-all sm:col-span-1 sm:row-start-auto sm:flex-1 sm:truncate"
                title={judgeDemo.email}
              >
                {judgeDemo.email}
              </code>
              <button
                type="button"
                onClick={() =>
                  void handleCopyCredential("email", judgeDemo.email)
                }
                disabled={isLoading || isJudgeLoggingIn}
                className="col-start-2 row-start-1 inline-flex h-6.5 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#415A77]/45 bg-[#1B263B]/80 px-2 text-[10.5px] font-medium text-[#D4C4A8] transition-colors hover:border-[#D4C4A8]/60 hover:bg-[#23324D] hover:text-[#F4F1DE] disabled:opacity-50 sm:col-start-auto sm:row-start-auto"
              >
                {copiedField === "email" ? (
                  <>
                    <Check
                      className="h-3 w-3 text-[#9DB4A0]"
                      aria-hidden="true"
                    />
                    Copied Email
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy Email
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 px-3 py-2 sm:flex sm:justify-between">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#8FA2B6] sm:w-[62px] sm:shrink-0">
                Password
              </span>
              <code
                data-testid="judge-demo-password"
                className="col-span-2 row-start-2 break-all font-mono text-xs text-[#F4F1DE] select-all sm:col-span-1 sm:row-start-auto sm:flex-1 sm:truncate"
                title={judgeDemo.password}
              >
                {judgeDemo.password}
              </code>
              <button
                type="button"
                onClick={() =>
                  void handleCopyCredential("password", judgeDemo.password)
                }
                disabled={isLoading || isJudgeLoggingIn}
                className="col-start-2 row-start-1 inline-flex h-6.5 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#415A77]/45 bg-[#1B263B]/80 px-2 text-[10.5px] font-medium text-[#D4C4A8] transition-colors hover:border-[#D4C4A8]/60 hover:bg-[#23324D] hover:text-[#F4F1DE] disabled:opacity-50 sm:col-start-auto sm:row-start-auto"
              >
                {copiedField === "password" ? (
                  <>
                    <Check
                      className="h-3 w-3 text-[#9DB4A0]"
                      aria-hidden="true"
                    />
                    Copied Password
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy Password
                  </>
                )}
              </button>
            </div>
          </div>

          {judgeError && (
            <Alert variant="error" className="mt-2 p-2 text-[11px]">
              {judgeError}
            </Alert>
          )}

          <div className="mt-2.5">
            <Button
              type="button"
              variant="outline-accent"
              size="md"
              onClick={() => void handleJudgeDemoLogin()}
              isLoading={isJudgeLoggingIn}
              disabled={isLoading || isJudgeLoggingIn}
              loadingText="Signing in as Judge..."
              className="h-9.5 w-full justify-center gap-1.5 border-[#D4C4A8]/50 bg-[#D4C4A8]/12 text-xs font-semibold text-[#F4F1DE] shadow-[0_6px_18px_-8px_rgba(212,196,168,0.45)] hover:border-[#D4C4A8] hover:bg-[#D4C4A8]/20"
            >
              Login as Judge
              <ArrowRight className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
