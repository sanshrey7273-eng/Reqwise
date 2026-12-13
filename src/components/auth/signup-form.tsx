"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { mapSignupOrResendError } from "@/lib/supabase/auth-errors";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export function SignupForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verificationEmailSent, setVerificationEmailSent] = useState<
    string | null
  >(null);

  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setVerificationEmailSent(null);
    setResendMessage(null);
    setResendError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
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
    try {
      const supabase = createBrowserSupabaseClient();
      const origin = window.location.origin;

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: { full_name: trimmedName },
          emailRedirectTo: `${origin}/auth/callback`,
        },
      });

      if (error) {
        setErrorMessage(mapSignupOrResendError(error));
        return;
      }

      if (data.session) {
        // Full navigation syncs auth cookies cleanly across the proxy boundary.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/dashboard");
        return;
      }

      setVerificationEmailSent(trimmedEmail);
    } catch {
      setErrorMessage("Unable to create account right now. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResendConfirmation() {
    if (!verificationEmailSent || isResending) return;
    setIsResending(true);
    setResendMessage(null);
    setResendError(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: verificationEmailSent,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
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
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-[#16D364]/40 bg-[#075C32]/25 p-4 text-xs text-[#F4F4F5]"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-[#16D364]"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold text-[#16D364]">
              Check your email to confirm your account
            </p>
            <p className="leading-relaxed text-[#A1A1AA]">
              We sent a verification link to{" "}
              <strong className="text-[#F4F4F5]">{verificationEmailSent}</strong>.
              Open the latest link in your inbox to activate your account and
              access your dashboard.
            </p>
          </div>
        </div>

        {resendMessage && (
          <div
            role="status"
            className="rounded-lg border border-[#16D364]/30 bg-[#141616] px-3.5 py-2.5 text-xs text-[#16D364]"
          >
            {resendMessage}
          </div>
        )}

        {resendError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 p-3 text-xs text-[#F4F4F5]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF6464]" aria-hidden="true" />
            <span>{resendError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleResendConfirmation()}
          disabled={isResending}
          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#16D364]/40 bg-[#075C32]/30 px-4 py-2 text-xs font-semibold text-[#F4F4F5] transition-colors hover:bg-[#075C32]/50 disabled:opacity-60"
        >
          {isResending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Sending confirmation email...
            </>
          ) : (
            "Resend Confirmation Email"
          )}
        </button>

        <Link
          href="/login"
          className="flex min-h-[40px] w-full items-center justify-center rounded-lg border border-[#272B29] bg-[#141616] px-4 py-2 text-xs font-medium text-[#F4F4F5] hover:border-[#16D364]/50"
        >
          Return to Sign In
        </Link>
      </div>
    );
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
          htmlFor="signup-name"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          Full Name
        </label>
        <input
          id="signup-name"
          type="text"
          autoComplete="name"
          required
          maxLength={100}
          value={fullName}
          disabled={isLoading}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your full name"
          className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
        />
      </div>

      <div>
        <label
          htmlFor="signup-email"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          Email Address
        </label>
        <input
          id="signup-email"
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
        <label
          htmlFor="signup-password"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          Password <span className="text-[#71717A]">(min. 8 characters)</span>
        </label>
        <div className="relative mt-1.5">
          <input
            id="signup-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            disabled={isLoading}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a password"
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

      <div>
        <label
          htmlFor="signup-confirm"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          Confirm Password
        </label>
        <input
          id="signup-confirm"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          value={confirmPassword}
          disabled={isLoading}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter your password"
          className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
        />
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#16D364] px-4 py-2 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956] disabled:opacity-60"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Creating account...
          </>
        ) : (
          "Create Account"
        )}
      </button>

      <p className="border-t border-[#272B29] pt-4 text-center text-xs text-[#A1A1AA]">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-[#16D364] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
