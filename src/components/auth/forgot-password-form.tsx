"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mapRecoveryError } from "@/lib/supabase/auth-errors";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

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
        setErrorMessage(mapRecoveryError(error));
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
        <Alert variant="success">
          If an account exists for{" "}
          <strong className="text-[#F4F1DE]">{email.trim()}</strong>, a password
          reset link has been sent to that inbox.
        </Alert>
        <Link
          href="/login"
          className={buttonVariants({
            variant: "secondary",
            size: "md",
            className: "w-full",
          })}
        >
          Back to Sign In
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <div>
        <label
          htmlFor="forgot-email"
          className="block text-xs font-medium text-[#C4CAD4]"
        >
          Email Address
        </label>
        <Input
          id="forgot-email"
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

      <Button
        type="submit"
        variant="primary"
        size="lg"
        isLoading={isLoading}
        loadingText="Sending reset link..."
        className="w-full"
      >
        Send Reset Link
      </Button>

      <p className="border-t border-[#415A77]/32 pt-4 text-center text-xs text-[#C4CAD4]">
        Remembered your password?{" "}
        <Link href="/login" className="font-medium text-[#D4C4A8] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
