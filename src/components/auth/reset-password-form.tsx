"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { dispatchNavigationStart } from "@/components/layout/navigation-loader";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
        dispatchNavigationStart();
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
      <div className="flex items-center gap-2 text-xs text-[#9AA69F]">
        <Loader2 className="h-4 w-4 animate-spin text-[#36E6A0]" aria-hidden="true" />
        Verifying recovery session...
      </div>
    );
  }

  if (!hasValidSession) {
    return (
      <div className="space-y-4">
        <Alert variant="error">
          No active recovery session found. Please request a fresh password
          reset link from the forgot-password page.
        </Alert>
        <Link
          href="/forgot-password"
          className={buttonVariants({
            variant: "primary",
            size: "md",
            className: "w-full",
          })}
        >
          Request New Reset Link
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <Alert variant="success">
        Password updated successfully. Redirecting to your dashboard...
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <div>
        <label
          htmlFor="reset-password"
          className="block text-xs font-medium text-[#9AA69F]"
        >
          New Password <span className="text-[#6E7B74]">(min. 8 characters)</span>
        </label>
        <Input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          disabled={isLoading}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-2"
        />
      </div>

      <div>
        <label
          htmlFor="reset-confirm"
          className="block text-xs font-medium text-[#9AA69F]"
        >
          Confirm New Password
        </label>
        <Input
          id="reset-confirm"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          disabled={isLoading}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="mt-2"
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        isLoading={isLoading}
        loadingText="Updating password..."
        className="w-full"
      >
        Update Password
      </Button>
    </form>
  );
}
