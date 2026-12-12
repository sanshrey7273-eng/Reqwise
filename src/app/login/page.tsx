import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign In — Reqwise",
  description: "Sign in to access your saved Reqwise requirement analyses.",
};

export default function LoginPage() {
  return (
    <AuthFormShell
      title="Sign in to Reqwise"
      subtitle="Access your saved analyses, editable project briefs, and deliverables."
    >
      <Suspense
        fallback={
          <p className="text-xs text-[#A1A1AA]">Loading sign-in form...</p>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthFormShell>
  );
}
