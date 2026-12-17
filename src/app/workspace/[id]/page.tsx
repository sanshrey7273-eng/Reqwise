import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AnalysisWorkspace } from "@/components/workspace/analysis-workspace";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSavedProjectById } from "@/lib/supabase/projects";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { UuidSchema } from "@/lib/validation/project-schema";

export const metadata: Metadata = {
  title: "Saved Project",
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
      <main className="flex min-h-screen flex-col items-center justify-center bg-transparent px-6 text-center text-[#F1F5F2]">
        <Card variant="surface" className="max-w-md space-y-3 p-6">
          <h1 className="font-display text-2xl font-normal tracking-[0.015em]">
            Project Not Found
          </h1>
          <p className="text-xs text-[#9AA69F]">
            The requested project link is invalid or inaccessible.
          </p>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            Back to Dashboard
          </Link>
        </Card>
      </main>
    );
  }

  const saved = await getSavedProjectById(auth.supabase, id);
  if (!saved) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-transparent px-6 text-center text-[#F1F5F2]">
        <Card variant="surface" className="max-w-md space-y-3 p-6">
          <h1 className="font-display text-2xl font-normal tracking-[0.015em]">
            Project Not Found or Access Denied
          </h1>
          <p className="text-xs text-[#9AA69F]">
            This project does not exist or belongs to another account.
          </p>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            Back to Dashboard
          </Link>
        </Card>
      </main>
    );
  }

  return (
    <AnalysisWorkspace
      key={saved.id}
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
        <div className="flex min-h-screen items-center justify-center bg-transparent text-xs text-[#9AA69F]">
          Loading saved workspace...
        </div>
      }
    >
      <SavedWorkspaceContent params={params} />
    </Suspense>
  );
}
