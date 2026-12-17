import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { ConfirmAuthForm } from "@/components/auth/confirm-auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { parseConfirmLinkParams } from "@/lib/supabase/confirm-auth";

export const metadata: Metadata = {
  title: "Confirm Verification — Reqwise",
  description: "Complete email or password recovery verification for Reqwise.",
};

interface ConfirmPageProps {
  searchParams: Promise<{
    token_hash?: string | string[];
    type?: string | string[];
    next?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function ConfirmContent({ searchParams }: ConfirmPageProps) {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=auth_unconfigured");
  }

  const params = await searchParams;
  const parsed = parseConfirmLinkParams(
    firstParam(params.token_hash),
    firstParam(params.type),
    firstParam(params.next)
  );

  if (!parsed.valid) {
    redirect("/login?error=invalid_auth_link");
  }

  return (
    <ConfirmAuthForm
      tokenHash={parsed.tokenHash}
      type={parsed.type}
      nextPath={parsed.nextPath}
    />
  );
}

export default function ConfirmPage({ searchParams }: ConfirmPageProps) {
  return (
    <AuthFormShell
      title="Complete verification"
      subtitle="Confirm below to finish verifying your link safely."
    >
      <Suspense
        fallback={
          <p className="text-xs text-[#C4CAD4]">
            Preparing verification step...
          </p>
        }
      >
        <ConfirmContent searchParams={searchParams} />
      </Suspense>
    </AuthFormShell>
  );
}
