"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  HelpCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import GlareHover from "@/components/GlareHover";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import TrueFocus from "@/components/react-bits/TrueFocus";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import {
  MotionMagnetic,
  MotionSectionReveal,
  MotionStaggerGroup,
  MotionStaggerItem,
  MotionTabContent,
} from "@/components/ui/motion-primitives";
import { UnderlineTabs, type TabItem } from "@/components/ui/tabs";
import { BriefEditor } from "@/components/workspace/brief-editor";
import { ClientQuestions } from "@/components/workspace/client-questions";
import { DeliverablesChecklist } from "@/components/workspace/deliverables-checklist";
import { OriginalRequestViewer } from "@/components/workspace/original-request-viewer";
import { RequirementsPanel } from "@/components/workspace/requirements-panel";
import { copyTextToClipboard } from "@/lib/workspace/clipboard";
import {
  formatBriefForCopy,
  formatChecklistForCopy,
  formatQuestionsForCopy,
  formatSingleQuestionForCopy,
} from "@/lib/formatters/export-text";
import {
  ILLUSTRATIVE_EXAMPLE_REQUEST,
  ILLUSTRATIVE_SAMPLE_ANALYSIS,
} from "@/lib/workspace/illustrative-sample";
import type { ClarificationPriority, ProjectBrief } from "@/types/analysis";
import type {
  BriefFieldKey,
  WorkspaceDeliverable,
  WorkspaceQuestion,
  WorkspaceTab,
} from "@/types/workspace";

const GUIDE_STEPS = [
  {
    code: "01 • INTAKE",
    title: "Paste Initial Request",
    body: "Paste an informal client chat, email, or rough brief into the workspace input, or load the Clothing Business Website example. Reqwise preserves exact wording, line breaks, and punctuation.",
  },
  {
    code: "02 • THREADS",
    title: "Add Follow-Up Messages",
    body: "Click Add Follow-Up Message before analysing or on any saved project thread to append later client emails or chat replies (up to 10 messages / 24,000 combined chars).",
  },
  {
    code: "03 • VERIFICATION",
    title: "Analyse & Inspect Evidence",
    body: "Click Analyse Request. Gemini Flash extracts structured requirements and Reqwise's TypeScript verifier separates Confirmed facts, Unclear wording, and Missing decisions with exact UTF-16 character offsets.",
  },
  {
    code: "04 • PLANNING",
    title: "Edit Brief & Deliverables",
    body: "Refine the 11-section Project Brief (unresolved fields remain explicitly labelled 'To be confirmed') and toggle, add, edit, or remove tasks inside the Deliverables checklist.",
  },
  {
    code: "05 • SHARE LINK",
    title: "Generate Client Clarification Link",
    body: "Save your project and click Share with Client (or open the Client Questions tab) to create a cryptographic SHA-256 hashed 256-bit Q&A link with expiration and revocation controls. Guest mode cannot mint persistent links.",
  },
  {
    code: "06 • PORTAL",
    title: "Collect Client Answers Live",
    body: "Share the private /clarify/[token] portal link. Clients answer each snapshotted question as Answered, Needs Discussion, or Not Applicable without needing an account.",
  },
  {
    code: "07 • APPROVAL",
    title: "Review Client Inbox & AI Proposals",
    body: "Open Session History -> Review Replies to generate AI-proposed updates grounded strictly in exact quotes from client replies, then approve or reject proposals individually or in batch.",
  },
  {
    code: "08 • CONFLICTS",
    title: "Detect Scope Contradictions",
    body: "When a later message or phrase reverses an earlier requirement, budget, page count, or timeline, Reqwise flags an open conflict and highlights Conflict Side A (amber) and Side B (rose) in the source viewer.",
  },
  {
    code: "09 • RESOLUTION",
    title: "Resolve Conflicts Human-First",
    body: "Open the Conflicts tab to Keep Earlier, Accept Revised, Enter Clarified Statement, Ask Client (without prematurely resolving), Dismiss False Positive, or click Use Approved Client Answer with full resolution history preserved.",
  },
  {
    code: "10 • READINESS",
    title: "Check Explainable Readiness Score",
    body: "Open the Readiness tab for a deterministic 0–100 score broken down across Functional Scope, Timeline, Budget, Design, Ownership, Acceptance, and Constraints, including critical blockers and safety caps (59/69/79/89).",
  },
  {
    code: "11 • PARITY",
    title: "Track Live Consistency Everywhere",
    body: "Readiness scores, blocker counts, and open conflict counts update deterministically across Workspace tabs, Dashboard project cards, Copy All Output, Document Previews, PDF/Markdown briefs, and Sheet 2 of Excel workbooks.",
  },
  {
    code: "12 • EXPORTS",
    title: "Export PDF, Markdown & Excel",
    body: "Open the Export menu to Preview Document, Download A4 PDF (.pdf) Project Briefs, Download or Copy GitHub-compatible Markdown (.md), or Export the 5-sheet Client Clarification Excel (.xlsx) workbook — reflecting approved answers and team edits automatically.",
  },
  {
    code: "13 • PRESERVATION",
    title: "Re-Analyse Threads Safely",
    body: "Appending new follow-up messages to saved projects re-runs extraction and contradiction checks while preserving approved client answers, manually edited brief fields, and resolved or dismissed conflict history.",
  },
] as const;

function cloneSampleBrief(brief: ProjectBrief): ProjectBrief {
  return {
    ...brief,
    confirmedScope: [...brief.confirmedScope],
    functionalRequirements: [...brief.functionalRequirements],
    designRequirements: [...brief.designRequirements],
    constraintsAndExclusions: [...brief.constraintsAndExclusions],
    openDecisions: [...brief.openDecisions],
  };
}

export function HowToUseClient() {
  const sample = ILLUSTRATIVE_SAMPLE_ANALYSIS;

  const [showSampleExplorer, setShowSampleExplorer] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("requirements");
  const [selectedReqId, setSelectedReqId] = useState<string | null>(
    "SAMPLE-001"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Stateful local demo state (never calls /api/analyze)
  const [demoBrief, setDemoBrief] = useState<ProjectBrief>(() =>
    cloneSampleBrief(sample.brief)
  );
  const [editedBriefFields, setEditedBriefFields] = useState<BriefFieldKey[]>(
    []
  );
  const [demoDeliverables, setDemoDeliverables] = useState<
    WorkspaceDeliverable[]
  >(() => sample.deliverables.map((d) => ({ ...d, source: "ai" })));
  const [demoQuestions, setDemoQuestions] = useState<WorkspaceQuestion[]>(() =>
    sample.clarificationQuestions.map((q) => ({ ...q, source: "ai" }))
  );

  async function runDemoCopy(key: string, text: string) {
    const res = await copyTextToClipboard(text);
    if (res.ok) {
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    }
  }

  const sampleTabs: Array<TabItem<WorkspaceTab>> = [
    {
      id: "requirements",
      label: "Requirements",
      count: sample.requirements.length,
    },
    { id: "brief", label: "Project Brief" },
    {
      id: "deliverables",
      label: "Deliverables",
      count: demoDeliverables.length,
    },
    {
      id: "questions",
      label: "Client Questions",
      count: demoQuestions.length,
      countVariant: "unclear",
    },
  ];

  return (
    <div className="space-y-12">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <MotionMagnetic strength={4}>
          <Link
            href="/workspace/new?example=clothing"
            className={buttonVariants({ variant: "primary", size: "lg" })}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Try This Example
          </Link>
        </MotionMagnetic>
        <Link
          href="/workspace/new"
          className={buttonVariants({ variant: "secondary", size: "lg" })}
        >
          Analyse My Own Request
          <ArrowRight
            className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
        <Button
          type="button"
          variant="champagne"
          size="lg"
          onClick={() => setShowSampleExplorer((prev) => !prev)}
        >
          <Eye className="h-4 w-4 text-[#D5C6A1]" aria-hidden="true" />
          {showSampleExplorer ? "Hide Sample Output" : "Explore Sample Output"}
        </Button>
      </div>

      {/* Complete 13-Step Walkthrough */}
      <section aria-label="Step by step walkthrough" className="space-y-6">
        <MotionSectionReveal className="space-y-1.5">
          <span className="text-eyebrow block">COMPLETE WORKFLOW (STEPS 01–13)</span>
          <ScrollReveal
            as="h2"
            mode="enter"
            splitBy="words"
            effect="fade"
            stagger={0.02}
            duration={0.35}
            baseOpacity={0.25}
            baseRotation={0}
            enableBlur={false}
            textClassName="text-headline-md font-headline font-bold text-[#F1F5F2] lg:text-headline-lg"
          >
            How Reqwise Works — Step by Step
          </ScrollReveal>
          <p className="max-w-3xl text-body-sm leading-[1.6] text-[#9AA69F]">
            From initial vague message intake and multi-message follow-ups to
            live client Q&amp;A links, contradiction resolution, deterministic
            readiness scoring, and client-ready PDF, Markdown, and Excel exports.
          </p>
        </MotionSectionReveal>

        <MotionStaggerGroup className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {GUIDE_STEPS.map((step) => (
            <MotionStaggerItem key={step.code} className="h-full">
              <InteractiveSpotlightCard
                spotlightColor="#36E6A0"
                intensity={0.17}
                borderGlow={0.72}
                className="relative flex h-full flex-col justify-between gap-5 rounded-2xl border-white/[0.085] bg-[#0B0F0E]/88 p-6"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#36E6A0]/50 to-transparent"
                />
                <div className="space-y-2.5">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.07em] text-[#36E6A0]">
                    {step.code}
                  </span>
                  <h3 className="type-h3 text-[#F1F5F2]">
                    {step.title}
                  </h3>
                  <p className="text-body-sm leading-[1.68] text-[#9AA69F]">
                    {step.body}
                  </p>
                </div>
                <div className="border-t border-white/[0.07] pt-3.5 font-mono text-[10.5px] text-[#7D8C84]">
                  REQWISE WORKFLOW PROTOCOL
                </div>
              </InteractiveSpotlightCard>
            </MotionStaggerItem>
          ))}
        </MotionStaggerGroup>
      </section>

      {/* Classification Reference */}
      <section aria-label="Requirement classifications" className="space-y-6">
        <MotionSectionReveal className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-eyebrow block">EVIDENCE CLASSIFICATION</span>
            <ScrollReveal
              as="h2"
              mode="enter"
              splitBy="words"
              effect="fade"
              stagger={0.02}
              duration={0.35}
              baseOpacity={0.25}
              baseRotation={0}
              enableBlur={false}
              textClassName="font-editorial text-headline-md font-bold text-[#F1F5F2] lg:text-headline-lg"
            >
              Understanding Confirmed, Unclear, and Missing
            </ScrollReveal>
          </div>
          <TrueFocus
            sentence="Confirmed Unclear Missing"
            manualMode={false}
            focusStyle="brackets"
            easing="smooth"
            order="sequential"
            blurAmount={0}
            unfocusedOpacity={0.45}
            focusScale={1.02}
            borderColor="#36E6A0"
            glowColor="rgba(54,230,160,0.3)"
            cornerSize={10}
            borderWidth={2}
            animationDuration={0.45}
            pauseBetweenAnimations={1.2}
            className="gap-4 font-sans text-xs font-semibold tracking-[0.06em] text-[#C9FFE6] uppercase"
          />
        </MotionSectionReveal>

        <MotionStaggerGroup className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#36E6A0"
              intensity={0.18}
              borderGlow={0.72}
              className="relative flex h-full flex-col gap-3 rounded-2xl border-[#36E6A0]/35 bg-[#0B0F0E]/88 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#36E6A0]/70 to-transparent"
              />
              <div className="flex items-center gap-2 text-sm font-semibold text-[#36E6A0]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Confirmed
              </div>
              <p className="text-body-sm leading-[1.68] text-[#9AA69F]">
                Explicitly stated facts and explicit exclusions (such as &ldquo;No
                payment gateway&rdquo;) backed by an exact quote and character
                offsets.
              </p>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>

          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#F5B942"
              intensity={0.18}
              borderGlow={0.72}
              className="relative flex h-full flex-col gap-3 rounded-2xl border-[#F5B942]/35 bg-[#0B0F0E]/88 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F5B942]/70 to-transparent"
              />
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F5B942]">
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                Unclear
              </div>
              <p className="text-body-sm leading-[1.68] text-[#9AA69F]">
                Mentioned with vague or subjective phrasing such as
                &ldquo;modern&rdquo;, &ldquo;simple&rdquo;, or &ldquo;ASAP&rdquo;.
                Also backed by source evidence so you can ask the client what they
                meant.
              </p>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>

          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#EF6464"
              intensity={0.18}
              borderGlow={0.72}
              className="relative flex h-full flex-col gap-3 rounded-2xl border-[#EF6464]/35 bg-[#0B0F0E]/88 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#EF6464]/70 to-transparent"
              />
              <div className="flex items-center gap-2 text-sm font-semibold text-[#EF6464]">
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Missing
              </div>
              <p className="text-body-sm leading-[1.68] text-[#9AA69F]">
                Important omitted project decisions (pages, deadline, content
                owner, acceptance criteria). Never carries fabricated quotes.
              </p>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>
        </MotionStaggerGroup>
      </section>

      {/* Illustrative Walkthrough Example */}
      <MotionSectionReveal>
        <GlareHover
          width="100%"
          height="auto"
          background="rgba(13, 17, 16, 0.88)"
          borderColor="rgba(241, 245, 242, 0.09)"
          borderRadius="16px"
          glareColor="#36E6A0"
          glareOpacity={0.08}
          variant="sheen"
          className="backdrop-blur-md"
        >
          <div className="w-full space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-eyebrow block">WALKTHROUGH</span>
                <h2 className="mt-1 text-headline-sm text-[#F1F5F2]">
                  Example Client Request (Illustrative)
                </h2>
              </div>
              <Badge
                variant="champagne"
                className="max-w-full shrink whitespace-normal rounded-lg px-3 py-1 text-left leading-snug sm:rounded-full"
              >
                Illustrative Guide Example — Live AI responses may vary in wording
              </Badge>
            </div>

            <blockquote className="rounded-xl border border-white/[0.085] bg-[#090B0A]/85 p-4 font-mono text-xs leading-relaxed text-[#F1F5F2] sm:text-sm">
              &ldquo;{ILLUSTRATIVE_EXAMPLE_REQUEST}&rdquo;
            </blockquote>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#36E6A0]/30 bg-[#131816]/90 p-4">
                <h3 className="font-editorial text-sm font-bold text-[#36E6A0]">
                  Confirmed
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#9AA69F]">
                  <li>Clothing business website</li>
                  <li>Login functionality</li>
                  <li>Payment gateway is explicitly excluded</li>
                </ul>
              </div>
              <div className="rounded-xl border border-[#F5B942]/30 bg-[#131816]/90 p-4">
                <h3 className="font-editorial text-sm font-bold text-[#F5B942]">
                  Unclear
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#9AA69F]">
                  <li>Meaning of &ldquo;modern&rdquo; design</li>
                  <li>Exact deadline represented by &ldquo;ASAP&rdquo;</li>
                </ul>
              </div>
              <div className="rounded-xl border border-[#EF6464]/30 bg-[#131816]/90 p-4">
                <h3 className="font-editorial text-sm font-bold text-[#EF6464]">
                  Missing
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#9AA69F]">
                  <li>Required pages</li>
                  <li>Content ownership</li>
                  <li>Responsibilities &amp; acceptance criteria</li>
                </ul>
              </div>
            </div>
          </div>
        </GlareHover>
      </MotionSectionReveal>

      {/* Interactive Illustrative Sample Output Explorer */}
      {showSampleExplorer && (
        <section
          aria-label="Illustrative sample workspace demonstration"
          className="space-y-5 rounded-2xl border border-[#36E6A0]/40 bg-[#0B0F0D]/90 p-6 backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.085] pb-4">
            <div className="space-y-1.5">
              <Badge
                variant="unclear"
                className="max-w-full shrink whitespace-normal rounded-lg px-3 py-1 text-left leading-snug sm:rounded-full"
              >
                Illustrative Sample Output · Static Demonstration (No AI Quota Used)
              </Badge>
              <h2 className="text-headline-sm text-[#F1F5F2]">
                Interactive Sample Workspace Explorer
              </h2>
            </div>
            <Link
              href="/workspace/new?example=clothing"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Run This With Live Gemini
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <OriginalRequestViewer
                originalRequest={sample.originalRequest}
                requirements={sample.requirements}
                selectedRequirementId={selectedReqId}
                copiedKey={copiedKey}
                onSelectRequirement={(id) => {
                  setSelectedReqId(id);
                  setActiveTab("requirements");
                }}
                onCopyOriginal={() =>
                  void runDemoCopy("original", sample.originalRequest)
                }
              />
            </div>

            <div className="space-y-4 rounded-[14px] border border-white/[0.09] bg-[#101614]/92 p-5 lg:col-span-7">
              <UnderlineTabs
                items={sampleTabs}
                activeId={activeTab}
                onSelect={setActiveTab}
                ariaLabel="Sample workspace sections"
                idPrefix="sample-tab"
                layoutGroupId="how-to-use-sample-tabs"
              />

              <MotionTabContent tabKey={activeTab}>
                {activeTab === "requirements" && (
                  <RequirementsPanel
                    requirements={sample.requirements}
                    selectedRequirementId={selectedReqId}
                    copiedKey={copiedKey}
                    onSelectEvidence={(id) => setSelectedReqId(id)}
                    onCopyQuote={(reqId, quote) =>
                      void runDemoCopy(`quote-${reqId}`, quote)
                    }
                  />
                )}

                {activeTab === "brief" && (
                  <BriefEditor
                    draft={demoBrief}
                    editedFields={editedBriefFields}
                    copiedKey={copiedKey}
                    onUpdateField={(key, value) => {
                      setDemoBrief((prev) => ({ ...prev, [key]: value }));
                      setEditedBriefFields((prev) =>
                        prev.includes(key) ? prev : [...prev, key]
                      );
                    }}
                    onResetBrief={() => {
                      setDemoBrief(cloneSampleBrief(sample.brief));
                      setEditedBriefFields([]);
                    }}
                    onCopyBrief={() =>
                      void runDemoCopy(
                        "brief",
                        formatBriefForCopy(
                          sample.projectTitle,
                          demoBrief,
                          editedBriefFields
                        )
                      )
                    }
                  />
                )}

                {activeTab === "deliverables" && (
                  <DeliverablesChecklist
                    deliverables={demoDeliverables}
                    requirements={sample.requirements}
                    copiedKey={copiedKey}
                    onToggleItem={(id) =>
                      setDemoDeliverables((prev) =>
                        prev.map((d) =>
                          d.id === id ? { ...d, isCompleted: !d.isCompleted } : d
                        )
                      )
                    }
                    onAddItem={(title) =>
                      setDemoDeliverables((prev) => [
                        ...prev,
                        {
                          id: `demo-del-${Date.now()}`,
                          requirementId: "manual",
                          title,
                          isCompleted: false,
                          source: "manual",
                        },
                      ])
                    }
                    onEditItem={(id, title) =>
                      setDemoDeliverables((prev) =>
                        prev.map((d) =>
                          d.id === id ? { ...d, title, isEdited: true } : d
                        )
                      )
                    }
                    onRemoveItem={(id) =>
                      setDemoDeliverables((prev) =>
                        prev.filter((d) => d.id !== id)
                      )
                    }
                    onSelectRequirement={(id) => {
                      setSelectedReqId(id);
                      setActiveTab("requirements");
                    }}
                    onCopyChecklist={() =>
                      void runDemoCopy(
                        "checklist",
                        formatChecklistForCopy(
                          sample.projectTitle,
                          demoDeliverables
                        )
                      )
                    }
                  />
                )}

                {activeTab === "questions" && (
                  <ClientQuestions
                    questions={demoQuestions}
                    requirements={sample.requirements}
                    copiedKey={copiedKey}
                    onEditQuestion={(id, nextQuestion) =>
                      setDemoQuestions((prev) =>
                        prev.map((q) =>
                          q.id === id
                            ? { ...q, question: nextQuestion, isEdited: true }
                            : q
                        )
                      )
                    }
                    onAddManualQuestion={(
                      question: string,
                      priority: ClarificationPriority
                    ) =>
                      setDemoQuestions((prev) => [
                        ...prev,
                        {
                          id: `demo-q-${Date.now()}`,
                          requirementId: "manual",
                          question,
                          priority,
                          reason: "Added manually in sample explorer.",
                          source: "manual",
                        },
                      ])
                    }
                    onRemoveQuestion={(id) =>
                      setDemoQuestions((prev) =>
                        prev.filter((q) => q.id !== id)
                      )
                    }
                    onCopyQuestion={(q) =>
                      void runDemoCopy(
                        `question-${q.id}`,
                        formatSingleQuestionForCopy(q)
                      )
                    }
                    onCopyAllQuestions={() =>
                      void runDemoCopy(
                        "questions-all",
                        formatQuestionsForCopy(sample.projectTitle, demoQuestions)
                      )
                    }
                  />
                )}
              </MotionTabContent>
            </div>
          </div>
        </section>
      )}

      {/* Honest AI Limitations */}
      <Alert variant="warning" title="Important Limitations to Keep in Mind">
        <ul className="mt-1 list-disc space-y-1.5 pl-4 text-xs leading-relaxed">
          <li>
            AI requirement interpretations still require human review before
            sending quotes or contracts. Neither AI proposals nor readiness scores
            are substitutes for human engineering sign-off.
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
            Live AI analysis depends on Google Gemini API availability and
            rate/quota limits. Client-ready PDF, Markdown, and Excel exports run
            deterministically without extra AI calls, and every exported brief
            clearly flags open conflicts or unresolved items for review before
            formal client sign-off.
          </li>
        </ul>
      </Alert>
    </div>
  );
}
