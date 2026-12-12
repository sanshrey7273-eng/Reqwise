import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Code2,
  FolderKanban,
  Users,
} from "lucide-react";
import BlurText from "@/components/BlurText";
import { FeatureBento } from "@/components/landing/feature-bento";
import { ProductPreview } from "@/components/landing/product-preview";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { MotionReveal } from "@/components/ui/motion-reveal";
import { getVerifiedServerUser } from "@/lib/supabase/server";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Paste a client request",
    detail: "Drop an informal chat message, email, or brief as received.",
  },
  {
    step: "02",
    title: "Run AI analysis",
    detail: "Gemini Flash extracts items while our verifier checks quotes.",
  },
  {
    step: "03",
    title: "Review requirements & evidence",
    detail: "Click any quote to highlight its exact phrase in the original.",
  },
  {
    step: "04",
    title: "Edit generated outputs",
    detail: "Refine the draft brief, deliverables checklist, and questions.",
  },
  {
    step: "05",
    title: "Copy or save the final brief",
    detail: "Copy formatted outputs in one click or save to your dashboard.",
  },
];

const TARGET_USERS = [
  {
    icon: Briefcase,
    title: "Freelancers",
    description:
      "Spot vague adjectives and missing deadlines before quoting fixed-price work.",
  },
  {
    icon: Code2,
    title: "Independent Developers",
    description:
      "Turn unstructured client messages into verifiable build checklists without silent assumptions.",
  },
  {
    icon: Users,
    title: "Small Development Teams",
    description:
      "Align designers and engineers on what is confirmed versus open for client sign-off.",
  },
  {
    icon: FolderKanban,
    title: "Project Managers",
    description:
      "Send concise, prioritised clarification questions before sprint kickoff.",
  },
];

async function HeaderWithAuth() {
  let isAuthenticated = false;
  try {
    const auth = await getVerifiedServerUser();
    isAuthenticated = Boolean(auth?.user);
  } catch {
    isAuthenticated = false;
  }
  return <SiteHeader isAuthenticated={isAuthenticated} currentPath="/" />;
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#080909] text-[#F4F4F5]">
      <Suspense fallback={<SiteHeader isAuthenticated={false} currentPath="/" />}>
        <HeaderWithAuth />
      </Suspense>

      <main className="flex-1">
        {/* Hero Section with architectural grid & controlled emerald lighting */}
        <section className="relative overflow-hidden border-b border-[#272B29]/70">
          <div
            aria-hidden="true"
            className="reqwise-grid-bg pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_85%_70%_at_50%_20%,#000_45%,transparent_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(22,211,100,0.12)_0%,transparent_70%)] blur-3xl"
          />

          <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-20 sm:px-6 sm:pt-20 lg:pt-24">
            <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1 text-xs font-medium text-[#A1A1AA]">
                <span className="h-2 w-2 rounded-full bg-[#16D364]" />
                Not Just AI. Verified Requirements.
              </div>

              <div className="mt-6">
                <BlurText
                  as="h1"
                  text="Turn vague requests into clear requirements."
                  trigger="load"
                  delay={45}
                  stepDuration={0.3}
                  blur={8}
                  distance={20}
                  className="justify-center text-4xl font-semibold tracking-tight text-[#F4F4F5] sm:text-5xl lg:text-[56px] lg:leading-[1.08]"
                />
              </div>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#A1A1AA] sm:text-lg">
                Understand what your client wants, discover what is missing, and
                create an evidence-backed project brief before development
                begins.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/workspace/new"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#16D364] px-6 py-2.5 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364]"
                >
                  Analyse a Request
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/how-to-use"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#272B29] bg-[#141616] px-6 py-2.5 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/50 hover:bg-[#1B1E1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364]"
                >
                  <BookOpen className="h-4 w-4 text-[#16D364]" aria-hidden="true" />
                  How to Use
                </Link>
              </div>
            </div>

            <ProductPreview />
          </div>
        </section>

        {/* Principle Strip (honest product focus without fake partner logos) */}
        <section
          aria-label="Core workspace guarantees"
          className="border-b border-[#272B29]/70 bg-[#0E1010]/70"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-6 text-center text-xs font-medium text-[#A1A1AA] sm:grid-cols-4 sm:px-6">
            <div>Guest-ready without signup</div>
            <div>Exact source quote offsets</div>
            <div>No invented assumptions</div>
            <div>One-click editable exports</div>
          </div>
        </section>

        {/* Feature Bento Grid */}
        <FeatureBento />

        {/* Problem & Solution Before/After */}
        <section className="border-y border-[#272B29]/70 bg-[#0E1010]/60 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <MotionReveal className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-widest text-[#16D364] uppercase">
                Problem &amp; Solution
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F4F4F5] sm:text-4xl">
                Stop guessing what clients meant
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA]">
                Informal chat messages omit pages, content owners, deadlines,
                and acceptance criteria. Guessing fills the gap with costly
                rework.
              </p>
            </MotionReveal>

            <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#272B29] bg-[#141616] p-6">
                <span className="rounded-md border border-[#EF6464]/40 bg-[#EF6464]/10 px-2.5 py-1 text-xs font-semibold text-[#EF6464]">
                  Before Reqwise · Silent Assumptions
                </span>
                <p className="mt-4 rounded-xl border border-[#272B29] bg-[#0E1010] p-4 font-mono text-xs leading-relaxed text-[#A1A1AA]">
                  &ldquo;Build a modern website quickly.&rdquo;
                </p>
                <p className="mt-4 text-sm leading-relaxed text-[#A1A1AA]">
                  A developer assumes a 5-page informational site while the
                  client expects a product catalog and custom animations. Both
                  sides discover the mismatch after development starts.
                </p>
              </div>

              <div className="rounded-2xl border border-[#16D364]/35 bg-[#141616] p-6">
                <span className="rounded-md border border-[#16D364]/40 bg-[#16D364]/15 px-2.5 py-1 text-xs font-semibold text-[#16D364]">
                  With Reqwise · Verified Boundaries
                </span>
                <div className="mt-4 space-y-2 rounded-xl border border-[#272B29] bg-[#0E1010] p-4 text-xs">
                  <p className="text-[#16D364]">
                    Confirmed: Website build (&ldquo;website&rdquo;)
                  </p>
                  <p className="text-[#F5B942]">
                    Unclear: Visual direction (&ldquo;modern&rdquo;) &amp;
                    timeline (&ldquo;quickly&rdquo;)
                  </p>
                  <p className="text-[#EF6464]">
                    Missing: Required pages, content ownership, acceptance
                    criteria
                  </p>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#A1A1AA]">
                  Unresolved fields stay marked &ldquo;To be confirmed&rdquo;
                  with concise, prioritised client questions ready to send.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works — 5 Steps */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-widest text-[#16D364] uppercase">
                How It Works
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#F4F4F5]">
                From raw message to verified brief in five steps
              </h2>
            </div>
            <Link
              href="/how-to-use"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#16D364] hover:underline"
            >
              Read full How to Use guide
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <ol className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WORKFLOW_STEPS.map((item) => (
              <li
                key={item.step}
                className="rounded-2xl border border-[#272B29] bg-[#141616] p-5"
              >
                <span className="font-mono text-xs font-semibold text-[#16D364]">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-sm font-semibold text-[#F4F4F5]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
                  {item.detail}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Target Users */}
        <section className="border-t border-[#272B29]/70 bg-[#0E1010]/60 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-widest text-[#16D364] uppercase">
                Who Reqwise Is Built For
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#F4F4F5]">
                Designed for people who ship real software
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TARGET_USERS.map((user) => {
                const Icon = user.icon;
                return (
                  <div
                    key={user.title}
                    className="rounded-2xl border border-[#272B29] bg-[#141616] p-5"
                  >
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#16D364]/35 bg-[#075C32]/30 text-[#16D364]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-[#F4F4F5]">
                      {user.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
                      {user.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="reqwise-emerald-card flex flex-col items-center rounded-3xl border border-[#16D364]/35 px-6 py-14 text-center">
            <h2 className="max-w-xl text-3xl font-semibold tracking-tight text-[#F4F4F5] sm:text-4xl">
              Start your next project with clarity.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#F4F4F5]/85">
              Test Reqwise right now with your own client message or explore the
              walkthrough guide—no signup required.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/workspace/new"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#16D364] px-6 py-2.5 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956]"
              >
                Analyse a Request
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/how-to-use"
                className="inline-flex min-h-[46px] items-center rounded-full border border-[#F4F4F5]/25 bg-[#080909]/55 px-6 py-2.5 text-sm font-medium text-[#F4F4F5] hover:bg-[#080909]/80"
              >
                How to Use
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
