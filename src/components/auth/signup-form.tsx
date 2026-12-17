"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { dispatchNavigationStart } from "@/components/layout/navigation-loader";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
        dispatchNavigationStart();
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
        <Alert
          variant="success"
          title="Check your email to confirm your account"
        >
          We sent a verification link to{" "}
          <strong className="text-[#F1F5F2]">{verificationEmailSent}</strong>.
          Open the link in your inbox to activate your account and access your
          dashboard.
        </Alert>
        {resendMessage && <Alert variant="success">{resendMessage}</Alert>}
        {resendError && <Alert variant="error">{resendError}</Alert>}
        <Button
          type="button"
          variant="outline-emerald"
          size="md"
          isLoading={isResending}
          loadingText="Sending..."
          onClick={() => void handleResendConfirmation()}
          className="w-full"
        >
          Resend Confirmation Email
        </Button>
        <Link
          href="/login"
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
    <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <div>
        <label
          htmlFor="signup-name"
          className="block text-xs font-medium text-[#9AA69F]"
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
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your full name"
          className="mt-1 h-10"
        />
      </div>

      <div>
        <label
          htmlFor="signup-email"
          className="block text-xs font-medium text-[#9AA69F]"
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
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1 h-10"
        />
      </div>

      <div>
        <label
          htmlFor="signup-password"
          className="block text-xs font-medium text-[#9AA69F]"
        >
          Password <span className="text-[#6E7B74]">(min. 8 characters)</span>
        </label>
        <div className="relative mt-1">
          <Input
            id="signup-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            disabled={isLoading}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a password"
            className="h-10 pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-[#9AA69F] transition-colors hover:text-[#F1F5F2]"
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
          className="block text-xs font-medium text-[#9AA69F]"
        >
          Confirm Password
        </label>
        <Input
          id="signup-confirm"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          value={confirmPassword}
          disabled={isLoading}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter your password"
          className="mt-1 h-10"
        />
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

      <p className="border-t border-white/[0.085] pt-3 text-center text-xs text-[#9AA69F]">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-[#36E6A0] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
