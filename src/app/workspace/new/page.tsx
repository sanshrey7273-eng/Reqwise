import { Suspense } from "react";
import type { Metadata } from "next";
import { AnalysisWorkspace } from "@/components/workspace/analysis-workspace";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Analysis Workspace",
  description:
    "Analyse informal client project requests into verified requirements, editable project briefs, deliverables checklists, and prioritised client questions.",
};

interface NewWorkspacePageProps {
  searchParams: Promise<{ example?: string }>;
}

async function NewWorkspaceContent({
  searchParams,
}: NewWorkspacePageProps) {
  let isAuthenticated = false;
  try {
    const auth = await getVerifiedServerUser();
    isAuthenticated = Boolean(auth?.user);
  } catch {
    isAuthenticated = false;
  }

  const resolvedParams = await searchParams;
  const initialExample =
    resolvedParams.example === "clothing" ? "clothing" : undefined;

  return (
    <AnalysisWorkspace
      key={initialExample ? `workspace-new-${initialExample}` : "workspace-new"}
      mode="new"
      isAuthenticated={isAuthenticated}
      initialExample={initialExample}
    />
  );
}

export default function NewWorkspacePage({ searchParams }: NewWorkspacePageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-transparent text-xs text-[#9AA69F]">
          Loading workspace...
        </div>
      }
    >
      <NewWorkspaceContent searchParams={searchParams} />
    </Suspense>
  );
}
