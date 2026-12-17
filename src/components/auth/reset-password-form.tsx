"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { dispatchNavigationStart } from "@/components/layout/navigation-loader";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mapPasswordUpdateError } from "@/lib/supabase/auth-errors";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function ResetPasswordForm() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasValidSession, setHasValidSession] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    async function verifyRecoverySession() {
      if (!isSupabaseConfigured()) {
        if (active) {
          setHasValidSession(false);
          setCheckingSession(false);
        }
        return;
      }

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

    if (!isSupabaseConfigured()) {
      setErrorMessage("Authentication service is not configured.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("New password must be at least 8 characters long.");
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
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage(mapPasswordUpdateError(error));
        return;
      }

      willNavigate = true;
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
      if (!willNavigate) {
        setIsLoading(false);
      }
    }
  }

  if (checkingSession) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#C4CAD4]">
        <Loader2
          className="h-4 w-4 animate-spin text-[#D4C4A8]"
          aria-hidden="true"
        />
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
          className="block text-xs font-medium text-[#C4CAD4]"
        >
          New Password <span className="text-[#8FA2B6]">(min. 8 characters)</span>
        </label>
        <div className="relative mt-2">
          <Input
            id="reset-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            disabled={isLoading}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Create a new password"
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

      <div>
        <label
          htmlFor="reset-confirm"
          className="block text-xs font-medium text-[#C4CAD4]"
        >
          Confirm New Password
        </label>
        <div className="relative mt-2">
          <Input
            id="reset-confirm"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            disabled={isLoading}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Re-enter your new password"
            className="pr-10"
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
        loadingText="Updating password..."
        className="w-full"
      >
        Update Password
      </Button>
    </form>
  );
}
