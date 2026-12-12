"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasValidSession, setHasValidSession] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    async function verifyRecoverySession() {
      try {
        const supabase = createBrowserSupabaseClient();
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();
        if (!active) return;
        setHasValidSession(!error && Boolean(user));
      } catch {
        if (!active) return;
        setHasValidSession(false);
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    void verifyRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (password.length < 8) {
      setErrorMessage("New password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage(
          error.message || "Unable to update password. Please request a new link."
        );
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        // Full navigation syncs updated session cleanly across the proxy boundary.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/dashboard");
      }, 1200);
    } catch {
      setErrorMessage("Unable to update password right now.");
    } finally {
      setIsLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
        <Loader2 className="h-4 w-4 animate-spin text-[#16D364]" aria-hidden="true" />
        Verifying recovery session...
      </div>
    );
  }

  if (!hasValidSession) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 p-3.5 text-xs text-[#F4F4F5]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF6464]" aria-hidden="true" />
          <span>
            No active recovery session found. Please request a fresh password
            reset link from the forgot-password page.
          </span>
        </div>
        <Link
          href="/forgot-password"
          className="flex min-h-[40px] w-full items-center justify-center rounded-lg bg-[#16D364] px-4 py-2 text-xs font-semibold text-[#080909]"
        >
          Request New Reset Link
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-lg border border-[#16D364]/40 bg-[#075C32]/25 p-4 text-xs text-[#F4F4F5]"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16D364]" aria-hidden="true" />
        <span>Password updated successfully. Redirecting to your dashboard...</span>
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
          htmlFor="reset-password"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          New Password <span className="text-[#71717A]">(min. 8 characters)</span>
        </label>
        <input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          disabled={isLoading}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
        />
      </div>

      <div>
        <label
          htmlFor="reset-confirm"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          Confirm New Password
        </label>
        <input
          id="reset-confirm"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          disabled={isLoading}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#16D364] focus:outline-none disabled:opacity-50"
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
            Updating password...
          </>
        ) : (
          "Update Password"
        )}
      </button>
    </form>
  );
}
