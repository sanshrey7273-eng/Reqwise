import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import ScrollFloat from "@/components/react-bits/ScrollFloat";
import { buttonVariants } from "@/components/ui/button";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import {
  MotionPageEntrance,
  MotionStaggerGroup,
  MotionStaggerItem,
} from "@/components/ui/motion-primitives";

interface AuthFormShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

const AUTH_HIGHLIGHTS = [
  {
    icon: CheckCircle2,
    tag: "VERIFIED ENGINE",
    title: "3-State Evidence Triage",
    detail:
      "Separates Confirmed facts, Unclear phrases, and Missing gaps with verbatim character offsets.",
  },
  {
    icon: FileCheck2,
    tag: "EDITABLE BRIEF",
    title: "11-Section Brief & Checklist",
    detail:
      "Revise confirmed scope, exclusions, deliverables checklists, and client questions in one place.",
  },
  {
    icon: FileSpreadsheet,
    tag: "CLIENT DELIVERABLE",
    title: "5-Sheet .XLSX Workbooks",
    detail:
      "Generate multi-tab Excel clarification spreadsheets ready for stakeholder sign-off.",
  },
  {
    icon: ShieldCheck,
    tag: "DATA PRIVACY",
    title: "Row-Level Account Isolation",
    detail:
      "Saved projects stay scoped to your authenticated PostgreSQL account via Supabase RLS.",
  },
] as const;

export function AuthFormShell({
  title,
  subtitle,
  children,
}: AuthFormShellProps) {
  return (
    <div className="min-h-screen bg-transparent text-[#F4F1DE]">
      <div className="grid min-h-screen lg:grid-cols-12">
        {/* Desktop Left Showcase Panel — fits cleanly even in 720px laptop viewports */}
        <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[#415A77]/32 bg-[#091420]/90 px-8 py-4 backdrop-blur-xl lg:col-span-6 lg:flex xl:px-10 xl:py-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/48 to-transparent"
          />
          <div className="reqwise-grid-bg pointer-events-none absolute inset-0 opacity-70" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#D4C4A8]/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-[#415A77]/35 blur-3xl"
          />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <ReqwiseLogo href="/" size="md" />
            <nav aria-label="Auth showcase links" className="flex items-center gap-5 text-xs font-medium text-[#C4CAD4]">
              <Link href="/" className="transition-colors hover:text-[#D4C4A8]">
                Home
              </Link>
              <Link href="/#features" className="transition-colors hover:text-[#D4C4A8]">
                Capabilities
              </Link>
              <Link href="/how-to-use" className="transition-colors hover:text-[#D4C4A8]">
                How to Use
              </Link>
              <Link href="/privacy" className="transition-colors hover:text-[#D4C4A8]">
                Privacy
              </Link>
            </nav>
          </div>

          {/* Center Rich Content */}
          <div className="relative z-10 my-auto max-w-2xl space-y-2.5 py-1 xl:space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#778D7A]/45 bg-[#162829]/90 px-3 py-1">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#778D7A]"
                  aria-hidden="true"
                />
                <span className="font-sans text-[10.5px] font-semibold tracking-[0.08em] text-[#E3ECE4] uppercase">
                  Verified · Grounded · Private
                </span>
              </div>
              <span className="rounded-full border border-[#415A77]/40 bg-[#1B263B]/85 px-2.5 py-1 font-mono text-[10.5px] text-[#D4C4A8]">
                EVIDENCE-CITED WORKSPACE
              </span>
            </div>

            <div className="space-y-1.5">
              <ScrollFloat
                as="h2"
                effect="float"
                splitBy="block"
                mode="enter"
                animationDuration={0.42}
                ease="power3.out"
                distance={16}
                containerClassName="text-left"
                textClassName="font-editorial text-left text-[24px] font-bold leading-[1.2] tracking-[-0.015em] text-[#F4F1DE] xl:text-[28px]"
              >
                Every requirement anchored to verifiable client evidence.
              </ScrollFloat>

              <p className="max-w-xl text-xs leading-[1.55] text-[#C4CAD4] xl:text-[13.5px]">
                Inspect verbatim source quotes, uncover vague wording before coding
                begins, and keep briefs, deliverables, and client clarifications synced.
              </p>
            </div>

            {/* Live Mini Evidence Preview Strip */}
            <div className="rounded-xl border border-[#415A77]/36 bg-[#0D1B2A]/92 px-3.5 py-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="text-[#8FA2B6]">
                  LIVE VERIFICATION TRACEABILITY PREVIEW
                </span>
                <span className="text-[#D4C4A8]">100% SPAN-CITED</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                <span className="rounded border border-[#778D7A]/45 bg-[#162829] px-2 py-0.5 text-[#E3ECE4]">
                  Confirmed · &ldquo;Login&rdquo; [15–58]
                </span>
                <span className="rounded border border-[#778D7A]/40 bg-[#162829]/80 px-2 py-0.5 text-[#E3ECE4]">
                  Excluded · &ldquo;No payment&rdquo; [60–78]
                </span>
                <span className="rounded border border-[#D4C4A8]/42 bg-[#282520] px-2 py-0.5 text-[#F4ECD8]">
                  Unclear · &ldquo;ASAP&rdquo; [88–92]
                </span>
              </div>
            </div>

            {/* 2x2 Interactive Spotlight Cards */}
            <MotionStaggerGroup className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:gap-3">
              {AUTH_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <MotionStaggerItem key={item.title}>
                    <InteractiveSpotlightCard
                      spotlightColor="#D4C4A8"
                      intensity={0.14}
                      borderGlow={0.68}
                      spotlightSize={220}
                      className="flex h-full flex-col gap-1.5 rounded-xl border-[#415A77]/36 bg-[#1B263B]/88 p-2.5 xl:p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4C4A8]/35 bg-[#0D1B2A]/85 text-[#D4C4A8]">
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                        <span className="font-mono text-[10px] font-medium text-[#8FA2B6]">
                          {item.tag}
                        </span>
                      </div>
                      <div>
                        <p className="font-sans text-[13px] font-semibold text-[#F4F1DE]">
                          {item.title}
                        </p>
                        <p className="mt-1 text-[11.5px] leading-[1.55] text-[#C4CAD4]">
                          {item.detail}
                        </p>
                      </div>
                    </InteractiveSpotlightCard>
                  </MotionStaggerItem>
                );
              })}
            </MotionStaggerGroup>
          </div>

          {/* Grounded Footer Bar inside viewport */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#415A77]/30 pt-2.5 text-xs text-[#8FA2B6] xl:pt-3">
            <span>Built by Team Deploy_or_Die</span>
            <div className="flex items-center gap-4">
              <span className="font-mono text-[10.5px] text-[#8FA2B6]">
                GUEST MODE SUPPORTED
              </span>
              <Link
                href="/privacy"
                className="text-[#C4CAD4] transition-colors hover:text-[#D4C4A8]"
              >
                Privacy &amp; AI Processing
              </Link>
            </div>
          </div>
        </aside>

        {/* Form Column */}
        <div className="flex flex-col lg:col-span-6">
          <header className="border-b border-[#415A77]/32 bg-[#0D1B2A]/88 backdrop-blur-md lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none">
            <div className="mx-auto flex w-full max-w-[540px] items-center justify-between px-5 py-2.5 sm:px-6">
              <div className="lg:hidden">
                <ReqwiseLogo href="/" size="sm" />
              </div>
              <div className="hidden items-center gap-2 font-mono text-[11px] text-[#8FA2B6] lg:flex">
                <Lock className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
                <span>SUPABASE AUTH · TLS</span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/how-to-use"
                  className={buttonVariants({
                    variant: "ghost",
                    size: "compact",
                    className: "hidden whitespace-nowrap sm:inline-flex lg:hidden",
                  })}
                >
                  How to Use
                </Link>
                <Link
                  href="/workspace/new"
                  className={buttonVariants({
                    variant: "outline",
                    size: "compact",
                    className: "whitespace-nowrap sm:h-9 sm:px-4 sm:text-xs",
                  })}
                >
                  Continue as Guest
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </header>

          <main className="relative mx-auto flex w-full max-w-[540px] flex-1 flex-col justify-center px-5 py-2 sm:px-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#415A77]/22 blur-3xl"
            />
            <MotionPageEntrance>
              <div className="relative overflow-hidden rounded-2xl border border-[#415A77]/42 bg-[#1B263B]/92 p-4 shadow-[0_28px_64px_-24px_rgba(5,11,20,0.88)] backdrop-blur-xl sm:p-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/60 to-transparent"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-eyebrow block">ACCOUNT ACCESS</span>
                  <span className="rounded-md border border-[#415A77]/42 bg-[#0D1B2A]/85 px-2 py-0.5 font-mono text-[10px] text-[#D4C4A8]">
                    RLS PROTECTED
                  </span>
                </div>
                <h1 className="mt-1 mb-0.5 font-sans text-[21px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#F4F1DE] sm:text-[23px]">
                  {title}
                </h1>
                <p className="text-[12.5px] leading-[1.45] text-[#C4CAD4]">
                  {subtitle}
                </p>
                <div className="mt-3">{children}</div>
              </div>
            </MotionPageEntrance>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#8FA2B6] lg:hidden">
              <span>Want to test without signing up?</span>
              <Link
                href="/workspace/new"
                className="font-medium text-[#D4C4A8] hover:underline"
              >
                Open guest workspace →
              </Link>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
