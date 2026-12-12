import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsClient } from "@/components/settings/settings-client";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Settings — Reqwise",
  description: "Manage your Reqwise profile and password settings.",
};

async function SettingsContent() {
  const auth = await getVerifiedServerUser();
  if (!auth) {
    redirect("/login?next=/settings");
  }

  const { data } = await auth.supabase
    .from("profiles")
    .select("full_name, created_at")
    .eq("id", auth.user.id)
    .maybeSingle();

  const fullName =
    (data?.full_name as string | undefined) ||
    (auth.user.user_metadata?.full_name as string | undefined) ||
    "";

  const createdAt =
    (data?.created_at as string | undefined) ?? auth.user.created_at;

  return (
    <SettingsClient
      initialFullName={fullName}
      email={auth.user.email ?? ""}
      createdAt={createdAt}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#080909] text-xs text-[#A1A1AA]">
          Loading settings...
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
