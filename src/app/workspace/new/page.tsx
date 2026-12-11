import { Suspense } from "react";
import type { Metadata } from "next";
import { AnalysisWorkspace } from "@/components/workspace/analysis-workspace";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Analysis Workspace — Reqwise",
  description:
    "Analyse informal client project requests into verified requirements, editable project briefs, deliverables checklists, and prioritised client questions.",
};

async function NewWorkspaceContent() {
  let isAuthenticated = false;
  try {
    const auth = await getVerifiedServerUser();
    isAuthenticated = Boolean(auth?.user);
  } catch {
    isAuthenticated = false;
  }

  return <AnalysisWorkspace mode="new" isAuthenticated={isAuthenticated} />;
}

export default function NewWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#080909] text-xs text-[#A1A1AA]">
          Loading workspace...
        </div>
      }
    >
      <NewWorkspaceContent />
    </Suspense>
  );
}
