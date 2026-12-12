"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  HelpCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import { OriginalRequestViewer } from "@/components/workspace/original-request-viewer";
import { RequirementsPanel } from "@/components/workspace/requirements-panel";
import { BriefEditor } from "@/components/workspace/brief-editor";
import { DeliverablesChecklist } from "@/components/workspace/deliverables-checklist";
import { ClientQuestions } from "@/components/workspace/client-questions";
import {
  ILLUSTRATIVE_EXAMPLE_REQUEST,
  ILLUSTRATIVE_SAMPLE_ANALYSIS,
} from "@/lib/workspace/illustrative-sample";
import type { WorkspaceTab } from "@/types/workspace";

const GUIDE_STEPS = [
  {
    number: "01",
    title: "Enter a Request",
    body: "Paste an informal client chat, email, or brief into the workspace input, or select a built-in example. Reqwise preserves your exact wording, line breaks, and punctuation.",
  },
  {
    number: "02",
    title: "Analyse the Request",
    body: "Click Analyse Request. Google Gemini Flash extracts requirements as structured JSON, and Reqwise's TypeScript verification engine checks every quote against the original text.",
  },
  {
    number: "03",
    title: "Understand the Results",
    body: "Requirements are split into Confirmed (explicitly stated), Unclear (subjective or vague wording), and Missing (important omitted decisions). Unresolved brief fields remain 'To be confirmed'.",
  },
  {
    number: "04",
    title: "Inspect Source Evidence",
    body: "Click any evidence quote in the Requirements tab to highlight and scroll to the exact phrase in the Original Client Request viewer. Note: quote matching proves where text appears—human review is still needed for semantic nuance.",
  },
  {
    number: "05",
    title: "Refine Outputs & Export Excel",
    body: "Edit Project Brief sections (manual edits are badged), manage Deliverables, adjust Client Questions, and click Export Excel to download a client-friendly clarification workbook reflecting your edits.",
  },
  {
    number: "06",
    title: "Share Offline Workbook & Finalise Scope",
    body: "Send the exported .xlsx file to your client to fill the yellow response cells and return it before development starts. Uploading completed workbooks for automated resolution is a planned future capability (Round 2 uses offline review).",
  },
];

export function HowToUseClient() {
  const [showSampleExplorer, setShowSampleExplorer] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("requirements");
  const [selectedReqId, setSelectedReqId] = useState<string | null>(
    "SAMPLE-001"
  );

  const sample = ILLUSTRATIVE_SAMPLE_ANALYSIS;

  return (
    <div className="space-y-12">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/workspace/new?example=clothing"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#16D364] px-6 py-2.5 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956]"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          Try This Example
        </Link>
        <Link
          href="/workspace/new"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#272B29] bg-[#141616] px-6 py-2.5 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/50"
        >
          Analyse My Own Request
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={() => setShowSampleExplorer((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#16D364]/45 bg-[#075C32]/30 px-5 py-2.5 text-sm font-medium text-[#F4F4F5] transition-colors hover:bg-[#075C32]/60"
        >
          <Eye className="h-4 w-4 text-[#16D364]" aria-hidden="true" />
          {showSampleExplorer ? "Hide Sample Output" : "Explore Sample Output"}
        </button>
      </div>

      {/* Six-Step Walkthrough */}
      <section aria-label="Step by step walkthrough" className="space-y-5">
        <h2 className="text-xl font-semibold text-[#F4F4F5] sm:text-2xl">
          How Reqwise Works — Step by Step
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {GUIDE_STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-[#272B29] bg-[#141616] p-5"
            >
              <span className="font-mono text-xs font-semibold text-[#16D364]">
                STEP {step.number}
              </span>
              <h3 className="mt-2 text-base font-semibold text-[#F4F4F5]">
                {step.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Classification Reference */}
      <section aria-label="Requirement classifications" className="space-y-4">
        <h2 className="text-xl font-semibold text-[#F4F4F5] sm:text-2xl">
          Understanding Confirmed, Unclear, and Missing
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#16D364]/35 bg-[#141616] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#16D364]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Confirmed
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              Explicitly stated facts and explicit exclusions (such as &ldquo;No
              payment gateway&rdquo;) backed by an exact quote and character
              offsets.
            </p>
          </div>
          <div className="rounded-2xl border border-[#F5B942]/35 bg-[#141616] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F5B942]">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              Unclear
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              Mentioned with vague or subjective phrasing such as &ldquo;modern&rdquo;,
              &ldquo;simple&rdquo;, or &ldquo;ASAP&rdquo;. Also backed by source
              evidence so you can ask the client what they meant.
            </p>
          </div>
          <div className="rounded-2xl border border-[#EF6464]/35 bg-[#141616] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#EF6464]">
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Missing
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              Important omitted project decisions (pages, deadline, content
              owner, acceptance criteria). Never carries fabricated quotes.
            </p>
          </div>
        </div>
      </section>

      {/* Illustrative Walkthrough Example */}
      <section className="rounded-2xl border border-[#272B29] bg-[#0E1010] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#F4F4F5]">
            Example Client Request (Illustrative)
          </h2>
          <span className="rounded-full border border-[#272B29] bg-[#141616] px-3 py-1 text-[11px] text-[#A1A1AA]">
            Illustrative Guide Example — Live AI responses may vary in wording
          </span>
        </div>

        <blockquote className="mt-4 rounded-xl border border-[#272B29] bg-[#141616] p-4 font-mono text-xs leading-relaxed text-[#F4F4F5] sm:text-sm">
          &ldquo;{ILLUSTRATIVE_EXAMPLE_REQUEST}&rdquo;
        </blockquote>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#16D364]/30 bg-[#141616] p-4">
            <h3 className="text-xs font-semibold text-[#16D364]">Confirmed</h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#A1A1AA]">
              <li>Clothing business website</li>
              <li>Login functionality</li>
              <li>Payment gateway is explicitly excluded</li>
            </ul>
          </div>
          <div className="rounded-xl border border-[#F5B942]/30 bg-[#141616] p-4">
            <h3 className="text-xs font-semibold text-[#F5B942]">Unclear</h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#A1A1AA]">
              <li>Meaning of &ldquo;modern&rdquo; design</li>
              <li>Exact deadline represented by &ldquo;ASAP&rdquo;</li>
            </ul>
          </div>
          <div className="rounded-xl border border-[#EF6464]/30 bg-[#141616] p-4">
            <h3 className="text-xs font-semibold text-[#EF6464]">Missing</h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#A1A1AA]">
              <li>Required pages</li>
              <li>Content ownership</li>
              <li>Responsibilities &amp; acceptance criteria</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Interactive Illustrative Sample Output Explorer */}
      {showSampleExplorer && (
        <section
          aria-label="Illustrative sample workspace demonstration"
          className="space-y-4 rounded-2xl border border-[#16D364]/40 bg-[#0E1010] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#272B29] pb-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5B942]/40 bg-[#F5B942]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#F5B942]">
                Illustrative Sample Output · Static Demonstration (No AI Quota Used)
              </span>
              <h2 className="mt-1.5 text-base font-semibold text-[#F4F4F5]">
                Interactive Sample Workspace Explorer
              </h2>
            </div>
            <Link
              href="/workspace/new?example=clothing"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#16D364] px-4 py-1.5 text-xs font-semibold text-[#080909] hover:bg-[#12B956]"
            >
              Run This With Live Gemini
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <OriginalRequestViewer
                originalRequest={sample.originalRequest}
                requirements={sample.requirements}
                selectedRequirementId={selectedReqId}
                copiedKey={null}
                onSelectRequirement={(id) => {
                  setSelectedReqId(id);
                  setActiveTab("requirements");
                }}
                onCopyOriginal={() => {}}
              />
            </div>

            <div className="space-y-4 rounded-xl border border-[#272B29] bg-[#141616] p-4 lg:col-span-7">
              <div className="flex flex-wrap gap-1.5 border-b border-[#272B29] pb-3">
                {(
                  [
                    { id: "requirements", label: "Requirements (9)" },
                    { id: "brief", label: "Project Brief" },
                    { id: "deliverables", label: "Deliverables (2)" },
                    { id: "questions", label: "Client Questions (4)" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold ${
                      activeTab === tab.id
                        ? "bg-[#16D364] text-[#080909]"
                        : "border border-[#272B29] bg-[#0E1010] text-[#A1A1AA]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === "requirements" && (
                <RequirementsPanel
                  requirements={sample.requirements}
                  selectedRequirementId={selectedReqId}
                  copiedKey={null}
                  onSelectEvidence={(id) => setSelectedReqId(id)}
                  onCopyQuote={() => {}}
                />
              )}

              {activeTab === "brief" && (
                <BriefEditor
                  draft={sample.brief}
                  editedFields={[]}
                  copiedKey={null}
                  onUpdateField={() => {}}
                  onResetBrief={() => {}}
                  onCopyBrief={() => {}}
                />
              )}

              {activeTab === "deliverables" && (
                <DeliverablesChecklist
                  deliverables={sample.deliverables.map((d) => ({
                    ...d,
                    source: "ai",
                  }))}
                  requirements={sample.requirements}
                  copiedKey={null}
                  onToggleItem={() => {}}
                  onAddItem={() => {}}
                  onEditItem={() => {}}
                  onRemoveItem={() => {}}
                  onSelectRequirement={(id) => {
                    setSelectedReqId(id);
                    setActiveTab("requirements");
                  }}
                  onCopyChecklist={() => {}}
                />
              )}

              {activeTab === "questions" && (
                <ClientQuestions
                  questions={sample.clarificationQuestions.map((q) => ({
                    ...q,
                    source: "ai",
                  }))}
                  requirements={sample.requirements}
                  copiedKey={null}
                  onEditQuestion={() => {}}
                  onAddManualQuestion={() => {}}
                  onRemoveQuestion={() => {}}
                  onCopyQuestion={() => {}}
                  onCopyAllQuestions={() => {}}
                />
              )}
            </div>
          </div>
        </section>
      )}

      {/* Honest AI Limitations */}
      <section
        aria-label="AI and verification limitations"
        className="rounded-2xl border border-[#F5B942]/35 bg-[#141616] p-6"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F5B942]">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          Important Limitations to Keep in Mind
        </div>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-[#A1A1AA]">
          <li>
            AI requirement interpretations still require human review before
            sending quotes or contracts.
          </li>
          <li>
            Exact quote matching proves a phrase exists in the original text—it
            does not guarantee semantic correctness of every inference.
          </li>
          <li>
            Missing requirements are suggested clarification points based on
            project context, not mandatory features.
          </li>
          <li>
            Live analysis depends on Google Gemini API availability and rate/quota
            limits.
          </li>
        </ul>
      </section>
    </div>
  );
}
