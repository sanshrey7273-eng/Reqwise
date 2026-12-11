import type { Metadata } from "next";
import { AnalysisWorkspace } from "@/components/workspace/analysis-workspace";

export const metadata: Metadata = {
  title: "Analysis Workspace — Reqwise",
  description:
    "Analyse informal client project requests into verified requirements, editable project briefs, deliverables checklists, and prioritised client questions.",
};

export default function NewWorkspacePage() {
  return <AnalysisWorkspace />;
}
