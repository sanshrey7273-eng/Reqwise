"use client";

import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import type { SummaryCounts } from "@/types/analysis";

interface RequirementSummaryProps {
  projectTitle: string;
  projectSummary: string;
  summaryCounts: SummaryCounts;
  analysisWarnings: string[];
}

export function RequirementSummary({
  projectTitle,
  projectSummary,
  summaryCounts,
  analysisWarnings,
}: RequirementSummaryProps) {
  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-[#F4F4F5] sm:text-lg">
          {projectTitle}
        </h2>
        <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">
          {projectSummary}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-lg border border-[#16D364]/30 bg-[#141616] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#16D364]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Confirmed
          </div>
          <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">
            {summaryCounts.confirmed}
          </p>
        </div>

        <div className="rounded-lg border border-[#F5B942]/30 bg-[#141616] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#F5B942]">
            <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Unclear
          </div>
          <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">
            {summaryCounts.unclear}
          </p>
        </div>

        <div className="rounded-lg border border-[#EF6464]/30 bg-[#141616] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#EF6464]">
            <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Missing
          </div>
          <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">
            {summaryCounts.missing}
          </p>
        </div>
      </div>

      {analysisWarnings.length > 0 && (
        <div
          role="status"
          className="rounded-lg border border-[#F5B942]/40 bg-[#F5B942]/10 p-3 text-xs text-[#F4F4F5]"
        >
          <div className="flex items-center gap-2 font-semibold text-[#F5B942]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Verification &amp; Analysis Warnings
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[#F4F4F5]/90">
            {analysisWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
