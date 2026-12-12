import {
  CheckSquare,
  FileEdit,
  HelpCircle,
  MessageSquareWarning,
  Quote,
  SearchCheck,
} from "lucide-react";
import SpotlightCard from "@/components/SpotlightCard";
import { MotionReveal } from "@/components/ui/motion-reveal";

export function FeatureBento() {
  return (
    <section
      id="features"
      className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24"
    >
      <MotionReveal className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold tracking-widest text-[#16D364] uppercase">
          Core Capabilities
        </p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F4F4F5] sm:text-4xl">
          Built to verify scope before code starts
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
          Reqwise combines Gemini Flash extraction with deterministic
          TypeScript verification so guesses never slip into your project brief.
        </p>
      </MotionReveal>

      {/* Asymmetric Bento Grid mirroring Pinterest visual rhythm */}
      <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-6">
        {/* Card 1: Emerald Hero Feature Card (4 cols) */}
        <div className="reqwise-emerald-card relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#16D364]/35 p-7 md:col-span-4">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F4F4F5]/20 bg-[#080909]/40 px-3 py-1 text-xs font-medium text-[#F4F4F5]">
              <Quote className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
              Evidence Verification
            </span>
            <span className="font-mono text-[11px] text-[#F4F4F5]/75">
              slice(48, 58) === &quot;with login&quot;
            </span>
          </div>

          <div className="mt-8 space-y-4">
            <h3 className="text-2xl font-semibold tracking-tight text-[#F4F4F5]">
              Evidence-backed requirement extraction
            </h3>
            <p className="max-w-xl text-sm leading-relaxed text-[#F4F4F5]/85">
              Every confirmed and unclear requirement must match an exact phrase
              in the untouched request. Fabricated quotes are rejected, and
              clicking any quote scrolls straight to its source offsets.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-2.5 rounded-xl border border-[#F4F4F5]/15 bg-[#080909]/55 p-3.5 sm:grid-cols-2">
            <div className="text-xs">
              <span className="text-[#A1A1AA]">Verified Quote:</span>
              <p className="mt-0.5 font-mono text-[#16D364]">
                &ldquo;with login&rdquo; (chars 48–58)
              </p>
            </div>
            <div className="text-xs">
              <span className="text-[#A1A1AA]">Ungrounded Claim:</span>
              <p className="mt-0.5 font-mono text-[#EF6464]">
                Rejected · Warning surfaced
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: Three-Way Classification (2 cols) */}
        <SpotlightCard
          className="flex flex-col justify-between border border-[#272B29] md:col-span-2"
          spotlightColor="#16D364"
          intensity={0.14}
        >
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16D364]">
              <SearchCheck className="h-4 w-4" aria-hidden="true" />
              Three-Way Classification
            </div>
            <h3 className="text-lg font-semibold text-[#F4F4F5]">
              Facts separated from ambiguity
            </h3>
            <p className="text-xs leading-relaxed text-[#A1A1AA]">
              Every statement is sorted into Confirmed, Unclear, or Missing—never
              blended together.
            </p>
          </div>

          <div className="mt-6 space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-[#16D364]/30 bg-[#0E1010] px-3 py-2 text-xs">
              <span className="font-medium text-[#16D364]">Confirmed</span>
              <span className="text-[#A1A1AA]">Explicitly stated</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#F5B942]/30 bg-[#0E1010] px-3 py-2 text-xs">
              <span className="font-medium text-[#F5B942]">Unclear</span>
              <span className="text-[#A1A1AA]">Vague qualifiers</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#EF6464]/30 bg-[#0E1010] px-3 py-2 text-xs">
              <span className="font-medium text-[#EF6464]">Missing</span>
              <span className="text-[#A1A1AA]">Omitted decisions</span>
            </div>
          </div>
        </SpotlightCard>

        {/* Card 3: Missing Information Detection (2 cols) */}
        <SpotlightCard
          className="flex flex-col justify-between border border-[#272B29] md:col-span-2"
          spotlightColor="#EF6464"
          intensity={0.12}
        >
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EF6464]">
              <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
              Gap Detection
            </div>
            <h3 className="text-lg font-semibold text-[#F4F4F5]">
              Missing information surfaced early
            </h3>
            <p className="text-xs leading-relaxed text-[#A1A1AA]">
              Catches omitted pages, target deadlines, content ownership,
              hosting roles, and sign-off criteria based on project context.
            </p>
          </div>

          <ul className="mt-5 space-y-1.5 text-xs text-[#A1A1AA]">
            <li className="rounded-md border border-[#272B29] bg-[#0E1010] px-2.5 py-1.5">
              Pages / screens list: <span className="text-[#EF6464]">Missing</span>
            </li>
            <li className="rounded-md border border-[#272B29] bg-[#0E1010] px-2.5 py-1.5">
              Content supplier: <span className="text-[#EF6464]">Missing</span>
            </li>
            <li className="rounded-md border border-[#272B29] bg-[#0E1010] px-2.5 py-1.5">
              Acceptance criteria: <span className="text-[#EF6464]">Missing</span>
            </li>
          </ul>
        </SpotlightCard>

        {/* Card 4: Editable Project Briefs (2 cols) */}
        <SpotlightCard
          className="flex flex-col justify-between border border-[#272B29] md:col-span-2"
          spotlightColor="#16D364"
          intensity={0.14}
        >
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16D364]">
              <FileEdit className="h-4 w-4" aria-hidden="true" />
              Honest Brief Drafts
            </div>
            <h3 className="text-lg font-semibold text-[#F4F4F5]">
              Editable project briefs
            </h3>
            <p className="text-xs leading-relaxed text-[#A1A1AA]">
              Unresolved fields stay &ldquo;To be confirmed&rdquo; while your
              manual edits are clearly distinguished from extracted facts.
            </p>
          </div>

          <div className="mt-5 space-y-2 rounded-xl border border-[#272B29] bg-[#0E1010] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#F4F4F5]">Timeline</span>
              <span className="rounded border border-[#F5B942]/40 px-1.5 py-0.5 text-[10px] text-[#F5B942]">
                To be confirmed
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#F4F4F5]">Scope</span>
              <span className="rounded border border-[#16D364]/40 px-1.5 py-0.5 text-[10px] text-[#16D364]">
                Edited by you
              </span>
            </div>
          </div>
        </SpotlightCard>

        {/* Card 5: Deliverables Checklist (2 cols) */}
        <SpotlightCard
          className="flex flex-col justify-between border border-[#272B29] md:col-span-2"
          spotlightColor="#16D364"
          intensity={0.14}
        >
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16D364]">
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              Actionable Tasks
            </div>
            <h3 className="text-lg font-semibold text-[#F4F4F5]">
              Deliverables checklist
            </h3>
            <p className="text-xs leading-relaxed text-[#A1A1AA]">
              Built strictly from confirmed non-excluded items. Add, edit, or
              check off tasks without altering requirement confirmation.
            </p>
          </div>

          <div className="mt-5 space-y-1.5 rounded-xl border border-[#272B29] bg-[#0E1010] p-3 text-xs">
            <div className="flex items-center gap-2 text-[#F4F4F5]">
              <span className="inline-block h-3.5 w-3.5 rounded-xs border border-[#16D364] bg-[#16D364]/20" />
              User login flow
            </div>
            <div className="flex items-center gap-2 text-[#71717A] line-through">
              <span className="inline-block h-3.5 w-3.5 rounded-xs border border-[#EF6464]/40" />
              Payment gateway (Excluded)
            </div>
          </div>
        </SpotlightCard>

        {/* Card 6: Emerald Client Questions Card (6 cols on md) */}
        <div className="reqwise-emerald-card flex flex-col justify-between gap-6 rounded-2xl border border-[#16D364]/35 p-7 md:col-span-6 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F4F4F5]/20 bg-[#080909]/40 px-3 py-1 text-xs font-medium text-[#F4F4F5]">
              <HelpCircle className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
              Client Alignment
            </div>
            <h3 className="text-xl font-semibold text-[#F4F4F5] sm:text-2xl">
              Prioritised clarification questions ready to send
            </h3>
            <p className="text-sm leading-relaxed text-[#F4F4F5]/85">
              Instead of writing follow-ups from scratch, edit and copy
              deduplicated HIGH, MEDIUM, and LOW priority questions straight into
              email or chat.
            </p>
          </div>

          <div className="grid w-full max-w-md shrink-0 gap-2 rounded-xl border border-[#F4F4F5]/15 bg-[#080909]/60 p-4 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="rounded border border-[#EF6464]/50 bg-[#EF6464]/15 px-2 py-0.5 font-semibold text-[#EF6464]">
                HIGH
              </span>
              <span className="flex-1 text-[#F4F4F5]">
                What exact launch date do you mean by ASAP?
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="rounded border border-[#F5B942]/50 bg-[#F5B942]/15 px-2 py-0.5 font-semibold text-[#F5B942]">
                MEDIUM
              </span>
              <span className="flex-1 text-[#A1A1AA]">
                Who provides product photos and written copy?
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
