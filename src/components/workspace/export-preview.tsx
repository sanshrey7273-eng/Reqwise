"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  FileCode2,
  FileDown,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { ExportDocument } from "@/types/export-document";

export interface ExportPreviewModalProps {
  open: boolean;
  onClose: () => void;
  documentData: ExportDocument | null;
  markdownSource: string;
  pdfFilename: string;
  mdFilename: string;
  isExporting: boolean;
  activeExportKind: "pdf" | "markdown" | "excel" | null;
  exportErrorMessage: string | null;
  copiedMarkdown: boolean;
  onDownloadPdf: () => void;
  onDownloadMarkdown: () => void;
  onCopyMarkdown: () => void;
  onDownloadExcel: () => void;
}

type PreviewTab = "document" | "markdown";

export function ExportPreviewModal({
  open,
  onClose,
  documentData,
  markdownSource,
  pdfFilename,
  mdFilename,
  isExporting,
  activeExportKind,
  exportErrorMessage,
  copiedMarkdown,
  onDownloadPdf,
  onDownloadMarkdown,
  onCopyMarkdown,
  onDownloadExcel,
}: ExportPreviewModalProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>("document");

  if (!documentData) {
    return null;
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      ariaLabel="Preview Client-Ready Export Document"
      title="Client Brief Export Preview"
      description={`${pdfFilename} · Review exact client-facing scope, readiness, and unresolved items before sending.`}
      maxWidthClassName="max-w-4xl"
    >
      <div className="flex flex-col gap-3">
        {/* Top Action & View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#415A77]/36 pb-3">
          <div
            role="tablist"
            aria-label="Preview format"
            className="inline-flex rounded-full bg-white/[0.05] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "document"}
              onClick={() => setActiveTab("document")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                activeTab === "document"
                  ? "bg-[#23324D] text-[#D4C4A8] shadow-[inset_0_0_0_1px_rgba(212,196,168,0.45)]"
                  : "text-[#C4CAD4] hover:text-[#F4F1DE]"
              )}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Document Preview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "markdown"}
              onClick={() => setActiveTab("markdown")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                activeTab === "markdown"
                  ? "bg-[#23324D] text-[#D4C4A8] shadow-[inset_0_0_0_1px_rgba(212,196,168,0.45)]"
                  : "text-[#C4CAD4] hover:text-[#F4F1DE]"
              )}
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              Markdown Source
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="primary"
              size="compact"
              onClick={onDownloadPdf}
              isLoading={isExporting && activeExportKind === "pdf"}
              loadingText="Generating PDF..."
              className="rounded-full"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              Download PDF
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={onDownloadMarkdown}
              isLoading={isExporting && activeExportKind === "markdown"}
              loadingText="Downloading..."
              className="rounded-full"
            >
              <FileCode2 className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
              Download .md
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={onCopyMarkdown}
              className="rounded-full"
            >
              {copiedMarkdown ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#9DB3A0]" aria-hidden="true" />
                  Copied Markdown
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Markdown
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={onDownloadExcel}
              isLoading={isExporting && activeExportKind === "excel"}
              loadingText="Exporting..."
              className="rounded-full text-[#D4C4A8]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              Excel Q&amp;A
            </Button>
          </div>
        </div>

        {exportErrorMessage && (
          <Alert variant="error" className="rounded-xl">
            {exportErrorMessage}
          </Alert>
        )}

        {/* Scrollable Content Viewport */}
        {activeTab === "document" ? (
          <div className="max-h-[68vh] overflow-y-auto rounded-xl border border-[#415A77]/36 bg-[#FFFFFF] p-4 text-[#1F2937] shadow-inner sm:p-5">
            {/* Branded Light Print Sheet Header */}
            <div className="rounded-lg bg-[#0D1B2A] px-4 py-3.5 text-[#F4F1DE]">
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#D4C4A8] uppercase">
                REQWISE · CLIENT-READY PROJECT BRIEF
              </p>
              <h4 className="mt-0.5 text-lg font-bold leading-snug text-[#F4F1DE]">
                {documentData.projectTitle}
              </h4>
              <p className="mt-1 text-xs text-[#C4CAD4]">
                {documentData.exportDateDisplay} · {documentData.scopeRevisionLabel} · {documentData.reviewCompletenessLabel} · {documentData.reviewStatusLabel}
              </p>
            </div>

            {/* Readiness Strip */}
            <div className="mt-3 grid items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[175px_1fr]">
              <div>
                <p className="text-2xl font-bold text-[#0D1B2A]">
                  {documentData.readiness.score}/100
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-600 uppercase">
                  Project Readiness
                </p>
                <span className="mt-1.5 inline-block rounded border border-[#778D7A]/45 bg-[#E3ECE4] px-2 py-0.5 text-[11px] font-semibold text-[#162829]">
                  {documentData.readiness.status}
                </span>
                {documentData.readinessTransparencyNote && (
                  <p className="mt-1.5 text-[10px] leading-snug text-slate-600">
                    {documentData.readinessTransparencyNote}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded border border-slate-200 bg-white p-2 text-center">
                  <p className="text-base font-bold text-slate-900">
                    {documentData.confirmedRequirements.length}
                  </p>
                  <p className="text-[10px] text-slate-500">Confirmed</p>
                </div>
                <div className="rounded border border-slate-200 bg-white p-2 text-center">
                  <p className="text-base font-bold text-amber-700">
                    {documentData.unclearRequirements.length}
                  </p>
                  <p className="text-[10px] text-slate-500">Unclear</p>
                </div>
                <div className="rounded border border-slate-200 bg-white p-2 text-center">
                  <p className="text-base font-bold text-red-700">
                    {documentData.missingRequirements.length}
                  </p>
                  <p className="text-[10px] text-slate-500">Missing</p>
                </div>
                <div className="rounded border border-slate-200 bg-white p-2 text-center">
                  <p className="text-base font-bold text-rose-700">
                    {Math.max(
                      documentData.disputedRequirements.length,
                      documentData.activeConflicts.length
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500">Disputed</p>
                </div>
              </div>
            </div>

            {/* Project Overview & Objective */}
            <div className="mt-3 grid items-start gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-bold text-[#0D1B2A]">
                  Project Overview{documentData.projectOverviewEdited ? " (Edited)" : ""}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {documentData.projectOverview}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-bold text-[#0D1B2A]">
                  Objective{documentData.projectObjectiveEdited ? " (Edited)" : ""}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {documentData.projectObjective}
                </p>
              </div>
            </div>

            {/* Confirmed Scope & Deliverables Summary */}
            <div className="mt-3 grid items-start gap-3 sm:grid-cols-2">
              <div>
                <h5 className="border-b border-slate-200 pb-1 text-xs font-bold text-[#0D1B2A]">
                  Confirmed Requirements ({documentData.confirmedRequirements.length})
                </h5>
                {documentData.confirmedRequirements.length > 0 ? (
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                    {documentData.confirmedRequirements.map((r) => (
                      <li key={r.serial} className="rounded bg-slate-50 px-2 py-1">
                        <span className="font-semibold text-slate-900">
                          {r.serial}. {r.title}
                        </span>{" "}
                        <span className="text-[10px] text-[#415A77]">
                          [{r.sourceDetailLabel ?? r.sourceLabel}]
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-xs italic text-slate-500">
                    No uncontested confirmed requirements yet.
                  </p>
                )}
              </div>

              <div>
                <h5 className="border-b border-slate-200 pb-1 text-xs font-bold text-[#0D1B2A]">
                  Deliverables ({documentData.deliverables.length}) &amp; Clarifications (
                  {documentData.clientQuestions.length})
                </h5>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                  {documentData.deliverables.slice(0, 6).map((d) => (
                    <li key={d.serial} className="flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold",
                          d.isCompleted
                            ? "bg-[#E3ECE4] text-[#162829]"
                            : "bg-slate-100 text-slate-700"
                        )}
                      >
                        {d.isCompleted ? "Done" : "Open"}
                      </span>
                      <span>{d.title}</span>
                    </li>
                  ))}
                  {documentData.deliverables.length > 6 && (
                    <li className="text-[11px] italic text-slate-500">
                      + {documentData.deliverables.length - 6} additional deliverable(s) in full export
                    </li>
                  )}
                </ul>
              </div>
            </div>

            {/* Active Conflicts / Disputed Deliverables / Scope Note */}
            {documentData.disputedDeliverables.length > 0 && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <p className="font-bold">
                  Disputed Deliverables Awaiting Conflict Resolution ({documentData.disputedDeliverables.length})
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {documentData.disputedDeliverables.map((d) => (
                    <li key={d.serial}>{d.title}</li>
                  ))}
                </ul>
              </div>
            )}

            {documentData.activeConflicts.length > 0 && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
                <p className="font-bold">
                  Active Open Conflicts ({documentData.activeConflicts.length})
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {documentData.activeConflicts.map((c, idx) => (
                    <li key={idx}>
                      <span className="font-semibold">{c.subject}:</span> {c.requiredDecision}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              Full PDF includes sequential non-empty sections covering Readiness Breakdown, Requirements, Timeline &amp; Budget, Responsibilities, Open Decisions, Clarification Questions, Approved Answers, and Warnings.
            </div>
          </div>
        ) : (
          <div className="max-h-[68vh] overflow-y-auto rounded-xl border border-[#415A77]/42 bg-[#091420] p-4">
            <div className="mb-2 flex items-center justify-between text-[11px] text-[#8FA2B6]">
              <span>Filename: {mdFilename}</span>
              <span>UTF-8 GitHub-Compatible Markdown</span>
            </div>
            <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#F4F1DE]">
              {markdownSource}
            </pre>
          </div>
        )}
      </div>
    </Dialog>
  );
}
