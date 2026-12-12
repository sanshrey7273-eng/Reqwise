import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { listUserProjects } from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard — Reqwise",
  description: "View and manage your saved Reqwise requirement analyses.",
};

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
      initialProjects={projects}
      initialError={loadError}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#080909] text-xs text-[#A1A1AA]">
          Loading dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
