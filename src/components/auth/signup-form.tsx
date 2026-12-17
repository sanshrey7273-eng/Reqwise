"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { dispatchNavigationStart } from "@/components/layout/navigation-loader";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sanitizeRedirectPath } from "@/lib/security/redirects";
import { mapSignupOrResendError } from "@/lib/supabase/auth-errors";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignupForm() {
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(
    searchParams.get("next"),
    "/dashboard"
  );

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verificationEmailSent, setVerificationEmailSent] = useState<
    string | null
  >(null);

  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const loginHref =
    nextPath !== "/dashboard"
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : "/login";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setVerificationEmailSent(null);
    setResendMessage(null);
    setResendError(null);

    if (!isSupabaseConfigured()) {
      setErrorMessage("Authentication service is not configured.");
      return;
    }

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    let willNavigate = false;
    try {
      const supabase = createBrowserSupabaseClient();
      const origin = window.location.origin;
      const callbackUrl = `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: { full_name: trimmedName },
          emailRedirectTo: callbackUrl,
        },
      });

      if (error) {
        setErrorMessage(mapSignupOrResendError(error));
        return;
      }

      if (data.session) {
        willNavigate = true;
        dispatchNavigationStart();
        window.location.assign(nextPath);
        return;
      }

      setVerificationEmailSent(trimmedEmail);
    } catch {
      setErrorMessage("Unable to create account right now. Please try again.");
    } finally {
      if (!willNavigate) {
        setIsLoading(false);
      }
    }
  }

  async function handleResendConfirmation() {
    if (!verificationEmailSent || isResending) return;

    if (!isSupabaseConfigured()) {
      setResendError("Authentication service is not configured.");
      return;
    }

    setIsResending(true);
    setResendMessage(null);
    setResendError(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: verificationEmailSent,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });

      if (error) {
        setResendError(mapSignupOrResendError(error));
        return;
      }

      setResendMessage(
        "A fresh confirmation email has been requested. Please check your inbox and spam folder."
      );
    } catch {
      setResendError("Unable to resend confirmation email right now.");
    } finally {
      setIsResending(false);
    }
  }

  if (verificationEmailSent) {
    return (
      <div className="space-y-4">
        <Alert
          variant="success"
          title="Check your email to confirm your account"
        >
          We sent a verification link to{" "}
          <strong className="text-[#F4F1DE]">{verificationEmailSent}</strong>.
          Open the latest link in your inbox to activate your account. If you
          already registered with this email, sign in or reset your password.
        </Alert>

        {resendMessage && <Alert variant="success">{resendMessage}</Alert>}
        {resendError && <Alert variant="error">{resendError}</Alert>}

        <Button
          type="button"
          variant="outline-accent"
          size="md"
          onClick={() => void handleResendConfirmation()}
          isLoading={isResending}
          loadingText="Sending confirmation email..."
          className="w-full"
        >
          Resend Confirmation Email
        </Button>

        <Link
          href={loginHref}
          className={buttonVariants({
            variant: "secondary",
            size: "md",
            className: "w-full",
          })}
        >
          Return to Sign In
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <div>
        <label
          htmlFor="signup-name"
          className="block text-xs font-medium text-[#C4CAD4]"
        >
          Full Name
        </label>
        <Input
          id="signup-name"
          type="text"
          autoComplete="name"
          required
          maxLength={100}
          value={fullName}
          disabled={isLoading}
          onChange={(e) => {
            setFullName(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          placeholder="Your full name"
          className="mt-1.5 h-10"
        />
      </div>

      <div>
        <label
          htmlFor="signup-email"
          className="block text-xs font-medium text-[#C4CAD4]"
        >
          Email Address
        </label>
        <Input
          id="signup-email"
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
          className="mt-1.5 h-10"
        />
      </div>

      <div>
        <label
          htmlFor="signup-password"
          className="block text-xs font-medium text-[#C4CAD4]"
        >
          Password <span className="text-[#8FA2B6]">(min. 8 characters)</span>
        </label>
        <div className="relative mt-1.5">
          <Input
            id="signup-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            disabled={isLoading}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Create a password"
            className="h-10 pr-10"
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

      <div>
        <label
          htmlFor="signup-confirm"
          className="block text-xs font-medium text-[#C4CAD4]"
        >
          Confirm Password
        </label>
        <div className="relative mt-1.5">
          <Input
            id="signup-confirm"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            disabled={isLoading}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Re-enter your password"
            className="h-10 pr-10"
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            aria-label={
              showConfirmPassword
                ? "Hide confirm password"
                : "Show confirm password"
            }
            className="absolute inset-y-0 right-0 flex items-center px-3 text-[#C4CAD4] transition-colors hover:text-[#F4F1DE]"
          >
            {showConfirmPassword ? (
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
        loadingText="Creating account..."
        className="w-full"
      >
        Create Account
      </Button>

      <p className="border-t border-[#415A77]/32 pt-3 text-center text-xs text-[#C4CAD4]">
        Already have an account?{" "}
        <Link
          href={loginHref}
          className="font-medium text-[#D4C4A8] hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
