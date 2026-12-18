import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getJudgeDemoCredentials } from "@/lib/auth/judge-demo";

export const metadata: Metadata = {
  title: "Sign In — Reqwise",
  description: "Sign in to access your saved Reqwise requirement analyses.",
};

async function LoginContent() {
  await connection();
  const judgeDemo = getJudgeDemoCredentials();
  return <LoginForm judgeDemo={judgeDemo} />;
}

export default function LoginPage() {
  return (
    <AuthFormShell
      title="Sign in to Reqwise"
      subtitle="Access your saved analyses, editable project briefs, and deliverables."
    >
      <Suspense
        fallback={
          <p className="text-xs text-[#C4CAD4]">Loading sign-in form...</p>
        }
      >
        <LoginContent />
      </Suspense>
    </AuthFormShell>
  );
}
