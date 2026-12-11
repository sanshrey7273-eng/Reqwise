import type { Metadata } from "next";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot Password — Reqwise",
  description: "Request a password recovery link for your Reqwise account.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthFormShell
      title="Reset your password"
      subtitle="Enter your email address and we will send a recovery link."
    >
      <ForgotPasswordForm />
    </AuthFormShell>
  );
}
