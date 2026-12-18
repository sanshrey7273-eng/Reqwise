import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { isJudgeDemoUser } from "@/lib/auth/permissions";
import { listUserProjects } from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "View and manage your saved Reqwise requirement analyses.",
};

function DashboardLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading dashboard"
      className="flex min-h-screen bg-transparent text-[#F4F1DE]"
    >
      {/* Sidebar skeleton */}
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

      {/* Main bento skeleton */}
      <div className="flex-1 p-6 lg:p-8">
        <div className="reqwise-container-app space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-[#415A77]/30 pb-5">
            <div className="space-y-2">
              <div className="h-8 w-64 animate-pulse rounded-full bg-[#1B263B]" />
              <div className="h-4 w-80 animate-pulse rounded-full bg-[#1B263B]/70" />
            </div>
            <div className="h-9 w-40 animate-pulse rounded-full bg-[#D4C4A8]/25" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-[24px] bg-[#1B263B]/85"
              />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="h-48 animate-pulse rounded-[26px] bg-[#1B263B]/85 lg:col-span-7" />
            <div className="h-48 animate-pulse rounded-[26px] bg-[#1B263B]/85 lg:col-span-5" />
          </div>

          <div className="h-12 w-full animate-pulse rounded-full bg-[#1B263B]/85" />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="h-48 animate-pulse rounded-[26px] bg-[#1B263B]/85" />
            <div className="h-48 animate-pulse rounded-[26px] bg-[#1B263B]/85" />
          </div>
        </div>
      </div>
    </div>
  );
}

async function DashboardContent() {
  const auth = await getVerifiedServerUser();
  if (!auth) {
    redirect("/login?next=/dashboard");
  }

  const { data: profileData } = await auth.supabase
    .from("profiles")
    .select("full_name")
    .eq("id", auth.user.id)
    .maybeSingle();

  const fullName =
    (profileData?.full_name as string | undefined) ||
    (auth.user.user_metadata?.full_name as string | undefined) ||
    "";

  let projects = [] as Awaited<ReturnType<typeof listUserProjects>>;
  let loadError: string | null = null;
  try {
    projects = await listUserProjects(auth.supabase, auth.user.id);
  } catch {
    loadError = "Unable to load saved projects right now. Please refresh.";
  }

  return (
    <DashboardClient
      fullName={fullName}
      email={auth.user.email ?? ""}
      isJudgeDemo={isJudgeDemoUser(auth.user)}
      initialProjects={projects}
      initialError={loadError}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoadingSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
