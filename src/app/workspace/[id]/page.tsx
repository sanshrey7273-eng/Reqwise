import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AnalysisWorkspace } from "@/components/workspace/analysis-workspace";
import { getSavedProjectById } from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { UuidSchema } from "@/lib/validation/project-schema";

export const metadata: Metadata = {
  title: "Saved Project — Reqwise",
  description: "Review and edit your saved Reqwise requirement analysis.",
};

async function SavedWorkspaceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await getVerifiedServerUser();
  if (!auth) {
    redirect(`/login?next=${encodeURIComponent(`/workspace/${id}`)}`);
  }

  if (!UuidSchema.safeParse(id).success) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#080909] px-6 text-center text-[#F4F4F5]">
        <h1 className="text-lg font-semibold">Project Not Found</h1>
        <p className="mt-1 text-xs text-[#A1A1AA]">
          The requested project link is invalid or inaccessible.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 rounded-lg bg-[#16D364] px-4 py-2 text-xs font-semibold text-[#080909]"
        >
          Back to Dashboard
        </Link>
      </main>
    );
  }

  const saved = await getSavedProjectById(auth.supabase, id);
  if (!saved) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#080909] px-6 text-center text-[#F4F4F5]">
        <h1 className="text-lg font-semibold">
          Project Not Found or Access Denied
        </h1>
        <p className="mt-1 text-xs text-[#A1A1AA]">
          This project does not exist or belongs to another account.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 rounded-lg bg-[#16D364] px-4 py-2 text-xs font-semibold text-[#080909]"
        >
          Back to Dashboard
        </Link>
      </main>
    );
  }

  return (
    <AnalysisWorkspace
      mode="saved"
      isAuthenticated={true}
      initialProjectId={saved.id}
      initialScopeRevision={saved.scopeRevision}
      initialSession={saved.session}
    />
  );
}

export default function SavedWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#080909] text-xs text-[#A1A1AA]">
          Loading saved workspace...
        </div>
      }
    >
      <SavedWorkspaceContent params={params} />
    </Suspense>
  );
}
