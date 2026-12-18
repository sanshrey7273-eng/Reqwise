import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsClient } from "@/components/settings/settings-client";
import { isJudgeDemoUser } from "@/lib/auth/permissions";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your Reqwise profile and password settings.",
};

function SettingsLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading settings"
      className="flex min-h-screen bg-transparent text-[#F4F1DE]"
    >
      <aside className="hidden w-[264px] shrink-0 flex-col justify-between border-r border-[#415A77]/32 bg-[#091420]/92 p-4 lg:flex">
        <div className="space-y-4">
          <div className="h-8 w-36 animate-pulse rounded-full bg-[#1B263B]" />
          <div className="h-9 w-full animate-pulse rounded-full bg-[#D4C4A8]/25" />
          <div className="space-y-2 pt-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-9 w-full animate-pulse rounded-2xl bg-[#1B263B]/75"
              />
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <div className="h-32 w-full animate-pulse rounded-[20px] bg-[#1B263B]/75" />
          <div className="h-14 w-full animate-pulse rounded-2xl bg-[#1B263B]/85" />
        </div>
      </aside>

      <div className="flex-1 p-6 lg:p-8">
        <div className="reqwise-container-app space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-[#415A77]/30 pb-5">
            <div className="space-y-2">
              <div className="h-8 w-56 animate-pulse rounded-full bg-[#1B263B]" />
              <div className="h-4 w-80 animate-pulse rounded-full bg-[#1B263B]/70" />
            </div>
            <div className="h-9 w-36 animate-pulse rounded-full bg-[#1B263B]" />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div className="h-72 animate-pulse rounded-[26px] bg-[#1B263B]/85" />
              <div className="h-72 animate-pulse rounded-[26px] bg-[#1B263B]/85" />
            </div>
            <div className="space-y-5 lg:col-span-5">
              <div className="h-52 animate-pulse rounded-[26px] bg-[#1B263B]/85" />
              <div className="h-44 animate-pulse rounded-[26px] bg-[#1B263B]/85" />
              <div className="h-44 animate-pulse rounded-[26px] bg-[#1B263B]/85" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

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
      isJudgeDemo={isJudgeDemoUser(auth.user)}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsLoadingSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
