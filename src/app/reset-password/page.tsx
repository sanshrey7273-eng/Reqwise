import type { Metadata } from "next";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Set New Password — Reqwise",
  description: "Set a new password for your Reqwise account.",
};

export default function ResetPasswordPage() {
  return (
    <AuthFormShell
      title="Set a new password"
      subtitle="Choose a strong password for your Reqwise account."
    >
      <ResetPasswordForm />
    </AuthFormShell>
  );
}
