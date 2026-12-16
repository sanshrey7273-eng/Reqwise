"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileSpreadsheet, HelpCircle, ListChecks } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ShowcaseTabId = "requirements" | "deliverables" | "questions" | "export";

const TABS: Array<{
  id: ShowcaseTabId;
  label: string;
  count: string;
  icon: typeof ListChecks;
}> = [
  { id: "requirements", label: "Requirements", count: "3", icon: ListChecks },
  { id: "deliverables", label: "Deliverables", count: "2", icon: CheckCircle2 },
  { id: "questions", label: "Clarifications", count: "2", icon: HelpCircle },
  { id: "export", label: ".XLSX Workbook", count: "5 sheets", icon: FileSpreadsheet },
];

export function WorkspaceShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTabId>("requirements");

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="showcase"
        className="relative scroll-mt-20 border-b border-white/[0.075] py-20 lg:py-28"
      >
        <div className="reqwise-container">
          <div className="mb-10 flex flex-col gap-6 lg:mb-14 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="text-eyebrow mb-3 block">
                INSIDE THE WORKSPACE
              </span>
              <ScrollReveal
                as="h2"
                mode="enter"
                splitBy="words"
                effect="fade"
                stagger={0.024}
                duration={0.62}
                baseOpacity={0.18}
                baseRotation={0}
                enableBlur={true}
                blurStrength={2}
                containerClassName="type-gap-h2"
                textClassName="type-h2 text-[#F1F5F2]"
              >
                One workspace from message intake to client sign-off.
              </ScrollReveal>
            </div>

            <Link
              href="/workspace/new"
              className={buttonVariants({
                variant: "outline",
                size: "md",
                className: "group self-start lg:self-auto",
              })}
            >
              Launch Live Workspace
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>

          <Card
            variant="surface"
            className="overflow-hidden rounded-2xl border-white/[0.10] bg-[#0B0F0E]/90 shadow-[0_32px_80px_-34px_rgba(0,0,0,0.92)] backdrop-blur-xl"
          >
            {/* Workspace Chrome Bar */}
            <div className="flex flex-col gap-4 border-b border-white/[0.08] bg-[#0E1311]/90 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <div className="flex items-center gap-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#36E6A0] shadow-[0_0_10px_rgba(54,230,160,0.75)]" />
                <span className="font-mono text-[11.5px] font-medium text-[#D7E0DA]">
                  WORKSPACE PREVIEW · SAMPLE PROJECT BRIEF
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Workspace preview tabs"
                className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.075] bg-[#070A09]/90 p-1"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "relative inline-flex items-center gap-2 rounded-lg px-3 py-1.5 font-sans text-xs font-medium transition-colors",
                        active
                          ? "text-[#08120D]"
                          : "text-[#9AA69F] hover:text-[#F1F5F2]"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="workspace-showcase-tab-pill"
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-0 rounded-lg bg-[#36E6A0]"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                      <span className="relative z-10">{tab.label}</span>
                      <span
                        className={cn(
                          "relative z-10 rounded px-1.5 py-0.5 font-mono text-[10px]",
                          active
                            ? "bg-[#08120D]/15 text-[#08120D]"
                            : "bg-white/[0.06] text-[#8E9B94]"
                        )}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Split Workspace Body */}
            <div className="grid grid-cols-1 divide-y divide-white/[0.075] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left: Preserved Verbatim Request */}
              <div className="space-y-4 bg-[#080B0A]/80 p-6 sm:p-7 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[#83918A]">
                    ORIGINAL SOURCE MESSAGE
                  </span>
                  <Badge variant="neutral">READ-ONLY VERBATIM</Badge>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#060807]/95 p-4 font-sans text-[13.5px] leading-[1.85] text-[#D7E0DA]">
                  &ldquo;We need a{" "}
                  <mark className="rounded border border-[#F5B942]/35 bg-[#F5B942]/15 px-1.5 py-0.5 text-[#F9CF78]">
                    clean modern storefront
                  </mark>{" "}
                  for our{" "}
                  <mark className="rounded border border-[#36E6A0]/35 bg-[#36E6A0]/15 px-1.5 py-0.5 text-[#7CEFC0]">
                    artisan coffee brand with customer accounts
                  </mark>
                  .{" "}
                  <mark className="rounded border border-[#36E6A0]/35 bg-[#36E6A0]/15 px-1.5 py-0.5 text-[#7CEFC0]">
                    Do not include subscription billing in phase 1
                  </mark>
                  . Aiming to{" "}
                  <mark className="rounded border border-[#F5B942]/35 bg-[#F5B942]/15 px-1.5 py-0.5 text-[#F9CF78]">
                    go live next month
                  </mark>
                  .&rdquo;
                </div>

                <p className="font-mono text-[11px] leading-[1.6] text-[#7D8C84]">
                  Character offsets remain locked to untouched client text so every brief
                  item stays auditable.
                </p>
              </div>

              {/* Right: Tab Content */}
              <div className="p-6 sm:p-7 lg:col-span-7">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-3"
                  >
                    {activeTab === "requirements" && (
                      <>
                        <div className="rounded-xl border border-[#36E6A0]/35 bg-[#10221A]/50 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-sans text-sm font-semibold text-[#F1F5F2]">
                              <span className="mr-2 font-mono text-xs text-[#36E6A0]">
                                REQ-01
                              </span>
                              Coffee Storefront &amp; Customer Accounts
                            </span>
                            <Badge variant="confirmed">Confirmed</Badge>
                          </div>
                          <p className="mt-1.5 text-xs leading-[1.6] text-[#B8C4BD]">
                            Verified quote: &ldquo;artisan coffee brand with customer accounts&rdquo;
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/[0.085] bg-[#0F1412]/90 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-sans text-sm font-semibold text-[#F1F5F2]">
                              <span className="mr-2 font-mono text-xs text-[#36E6A0]">
                                REQ-02
                              </span>
                              Subscription Billing Excluded (v1)
                            </span>
                            <Badge variant="confirmed">Excluded</Badge>
                          </div>
                          <p className="mt-1.5 text-xs leading-[1.6] text-[#9AA69F]">
                            Explicit negative boundary prevents recurring payment billing in
                            initial sprint plan.
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/[0.085] bg-[#0F1412]/90 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-sans text-sm font-semibold text-[#F1F5F2]">
                              <span className="mr-2 font-mono text-xs text-[#F5B942]">
                                REQ-03
                              </span>
                              Aesthetic &amp; Target Launch Window
                            </span>
                            <Badge variant="unclear">Unclear</Badge>
                          </div>
                          <p className="mt-1.5 text-xs leading-[1.6] text-[#9AA69F]">
                            &ldquo;clean modern&rdquo; and &ldquo;next month&rdquo; flagged for
                            date &amp; reference confirmation.
                          </p>
                        </div>
                      </>
                    )}

                    {activeTab === "deliverables" && (
                      <div className="space-y-3">
                        <div className="rounded-xl border border-white/[0.085] bg-[#0F1412]/90 p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-sm font-semibold text-[#F1F5F2]">
                              DEL-01 · Customer Registration &amp; Sign-In Flow
                            </span>
                            <Badge variant="confirmed">Included in v1</Badge>
                          </div>
                          <p className="mt-1.5 text-xs text-[#9AA69F]">
                            Acceptance criterion: authenticated customer profiles backed by
                            REQ-01 evidence span.
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/[0.085] bg-[#0F1412]/90 p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-sm font-semibold text-[#F1F5F2]">
                              DEL-02 · Coffee Catalog Storefront Shell
                            </span>
                            <Badge variant="confirmed">Included in v1</Badge>
                          </div>
                          <p className="mt-1.5 text-xs text-[#9AA69F]">
                            One-time storefront foundation excluding recurring subscription
                            checkout per REQ-02.
                          </p>
                        </div>
                      </div>
                    )}

                    {activeTab === "questions" && (
                      <div className="space-y-3">
                        <div className="rounded-xl border border-[#F5B942]/30 bg-[#1B170D]/60 p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[#F5B942]">
                              Q-01 · TIMELINE CLARIFICATION
                            </span>
                            <Badge variant="unclear">High Priority</Badge>
                          </div>
                          <p className="mt-2 font-sans text-sm font-medium text-[#F1F5F2]">
                            What exact calendar date defines &ldquo;go live next month&rdquo;,
                            and are product photos ready?
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#EF6464]/30 bg-[#1B0F10]/60 p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[#EF6464]">
                              Q-02 · MISSING CHECKOUT SCOPE
                            </span>
                            <Badge variant="missing">Gap Detected</Badge>
                          </div>
                          <p className="mt-2 font-sans text-sm font-medium text-[#F1F5F2]">
                            Should v1 support one-time online payments or operate purely as
                            an inquiry catalog?
                          </p>
                        </div>
                      </div>
                    )}

                    {activeTab === "export" && (
                      <div className="rounded-xl border border-[#36E6A0]/30 bg-[#0E1512]/90 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                          <span className="font-mono text-xs font-semibold text-[#36E6A0]">
                            reqwise-coffee-storefront.xlsx
                          </span>
                          <Badge variant="confirmed">Ready to Export</Badge>
                        </div>
                        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {[
                            "Sheet 1 · Project Overview",
                            "Sheet 2 · Requirements Matrix",
                            "Sheet 3 · Deliverables Checklist",
                            "Sheet 4 · Client Questions",
                            "Sheet 5 · Verbatim Evidence Offsets",
                          ].map((row) => (
                            <li
                              key={row}
                              className="rounded-lg border border-white/[0.07] bg-[#070A09]/85 px-3 py-2 font-mono text-[11.5px] text-[#C8D3CD]"
                            >
                              {row}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </Card>
        </div>
      </section>
    </MotionConfig>
  );
}
