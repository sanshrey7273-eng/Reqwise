import type { Metadata } from "next";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create Account — Reqwise",
  description: "Create a Reqwise account to save and manage project analyses.",
};

export default function SignupPage() {
  return (
    <AuthFormShell
      title="Create your Reqwise account"
      subtitle="Save requirement analyses, edit project briefs over time, and manage deliverables."
    >
      <SignupForm />
    </AuthFormShell>
  );
}
