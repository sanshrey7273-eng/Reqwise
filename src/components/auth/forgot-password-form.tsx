"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const origin = window.location.origin;
      const { error } = await supabase.auth.resetPasswordForEmail(
        trimmedEmail,
        {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        }
      );

      if (error) {
        setErrorMessage(
          "Unable to send recovery email right now. Please try again shortly."
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setErrorMessage("Unable to process password recovery right now.");
    } finally {
      setIsLoading(false);
    }
  }

  if (submitted) {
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
          <p className="leading-relaxed text-[#A1A1AA]">
            If an account exists for{" "}
            <strong className="text-[#F4F4F5]">{email.trim()}</strong>, a
            password reset link has been sent to that inbox.
          </p>
        </div>
        <Link
          href="/login"
          className="flex min-h-[40px] w-full items-center justify-center rounded-lg border border-[#272B29] bg-[#141616] px-4 py-2 text-xs font-medium text-[#F4F4F5]"
        >
          Back to Sign In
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
          htmlFor="forgot-email"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          Email Address
        </label>
        <input
          id="forgot-email"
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

      <button
        type="submit"
        disabled={isLoading}
        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#16D364] px-4 py-2 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956] disabled:opacity-60"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Sending reset link...
          </>
        ) : (
          "Send Reset Link"
        )}
      </button>

      <p className="border-t border-[#272B29] pt-4 text-center text-xs text-[#A1A1AA]">
        Remembered your password?{" "}
        <Link href="/login" className="font-medium text-[#16D364] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
