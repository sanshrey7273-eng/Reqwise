import { Suspense } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Code2,
  FileCheck2,
  Layers,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { ClarificationLifecycle } from "@/components/landing/clarification-lifecycle";
import {
  EditorialCtaBackdrop,
  EditorialMonolithArtwork,
} from "@/components/landing/editorial-artwork";
import { FeatureBento } from "@/components/landing/feature-bento";
import {
  HeroBrandTitle,
  HeroDepthColumn,
  HeroEntranceItem,
  HeroParallaxSection,
} from "@/components/landing/hero-motion";
import { ProductFaq } from "@/components/landing/product-faq";
import { ProductPreview } from "@/components/landing/product-preview";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { WorkspaceShowcase } from "@/components/landing/workspace-showcase";
import GlareHover from "@/components/GlareHover";
import ScrollFloat from "@/components/react-bits/ScrollFloat";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import TrueFocus from "@/components/react-bits/TrueFocus";
import { buttonVariants } from "@/components/ui/button";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import {
  MotionStaggerGroup,
  MotionStaggerItem,
} from "@/components/ui/motion-primitives";
import { getVerifiedServerUser } from "@/lib/supabase/server";

const WORKFLOW_STEPS = [
  {
    step: "01",
    tag: "INTAKE",
    title: "Paste Any Client Message",
    description:
      "Drop raw emails, WhatsApp threads, discovery notes, or Slack messages directly into the workspace — no pre-formatting required.",
    icon: ClipboardList,
    detail: "Preserves untouched verbatim source characters.",
  },
  {
    step: "02",
    tag: "VERIFICATION",
    title: "Inspect Cited Scope & Gaps",
    description:
      "Reqwise extracts structured items and deterministically verifies every claim back to exact character spans inside your client message.",
    icon: Sparkles,
    detail: "Separates Confirmed, Unclear, and Missing findings.",
  },
  {
    step: "03",
    tag: "DELIVERABLE",
    title: "Refine Brief & Export .XLSX",
    description:
      "Edit the generated Project Brief, review deliverables, copy client clarification questions, or download a formatted 5-sheet Excel package.",
    icon: FileCheck2,
    detail: "Ready for stakeholder sign-off or sprint planning.",
  },
] as const;

const TARGET_AUDIENCES = [
  {
    role: "FREELANCE ENGINEERS",
    title: "Solo Developers & Consultants",
    description:
      "Turn casual DM requirements into signed boundaries so 'quick extras' never turn into unpaid weekend rewrites.",
    icon: Code2,
  },
  {
    role: "SOFTWARE AGENCIES",
    title: "Technical Discovery Teams",
    description:
      "Standardise proposal scoping across client calls with evidence-cited brief summaries and clear exclusion clauses.",
    icon: Briefcase,
  },
  {
    role: "PRODUCT & TECH LEADS",
    title: "Engineering Managers",
    description:
      "Hand delivery squads vetted requirements where every edge case, missing integration, and unclear deadline is already exposed.",
    icon: Layers,
  },
  {
    role: "BUSINESS ANALYSTS",
    title: "Requirement Architects",
    description:
      "Export clean multi-tab traceability workbooks linking every brief requirement directly back to verbatim stakeholder quotes.",
    icon: Users,
  },
] as const;

async function LandingHeaderWithAuth() {
  let isAuthenticated = false;
  try {
    const auth = await getVerifiedServerUser();
    isAuthenticated = Boolean(auth?.user);
  } catch {
    isAuthenticated = false;
  }

  return <SiteHeader isAuthenticated={isAuthenticated} currentPath="/" surface="dark" />;
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-[#F4F1DE]">
      <Suspense
        fallback={
          <SiteHeader isAuthenticated={false} currentPath="/" surface="dark" />
        }
      >
        <LandingHeaderWithAuth />
      </Suspense>

      <main className="flex-1">
        {/* SECTION B: HERO */}
        <HeroParallaxSection>
          <div className="reqwise-container">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10 xl:gap-12">
              {/* Left Column: Brand + Typography + CTAs + Metrics */}
              <HeroDepthColumn className="lg:col-span-6">
                <div className="flex flex-wrap items-center gap-3">
                  <HeroEntranceItem delay={0.04}>
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#D4C4A8]/35 bg-[#1B263B]/85 px-3 py-1 font-sans text-[11px] font-semibold tracking-[0.08em] text-[#D4C4A8] uppercase backdrop-blur-md">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#778D7A] shadow-[0_0_8px_rgba(119,141,122,0.7)]" />
                      EVIDENCE-GROUNDED ENGINEERING
                    </span>
                  </HeroEntranceItem>

                  <HeroEntranceItem delay={0.08}>
                    <span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-[#C4CAD4] uppercase">
                      <TrueFocus
                        sentence="Confirmed Unclear Missing"
                        manualMode={false}
                        focusStyle="brackets"
                        easing="smooth"
                        order="sequential"
                        blurAmount={0}
                        unfocusedOpacity={0.42}
                        focusScale={1.03}
                        borderColor="#D4C4A8"
                        glowColor="rgba(212, 196, 168, 0.36)"
                        cornerSize={8}
                        borderWidth={1.5}
                        animationDuration={0.45}
                        pauseBetweenAnimations={1.15}
                        className="gap-4"
                      />
                    </span>
                  </HeroEntranceItem>
                </div>

                {/* Prominent Brand Wordmark */}
                <div className="mt-3.5">
                  <HeroBrandTitle />
                </div>

                {/* Hero Display Headline */}
                <ScrollFloat
                  as="h1"
                  effect="float"
                  splitBy="block"
                  mode="enter"
                  animationDuration={0.58}
                  ease="power3.out"
                  distance={22}
                  containerClassName="mt-3.5 mb-4"
                  textClassName="type-h1 text-[#F4F1DE]"
                >
                  Turn vague requests into clear requirements.
                </ScrollFloat>

                {/* Supporting Copy */}
                <HeroEntranceItem delay={0.14}>
                  <p className="type-body max-w-xl text-[#C4CAD4]">
                    Understand what your client wants, discover what is missing, and
                    create an evidence-backed project brief before development begins.
                  </p>
                </HeroEntranceItem>

                {/* Action Buttons */}
                <HeroEntranceItem delay={0.2}>
                  <div className="mt-5 flex flex-wrap items-center gap-3.5">
                    <Link
                      href="/workspace/new"
                      className={buttonVariants({
                        variant: "primary",
                        size: "lg",
                        className:
                          "group shadow-[0_14px_34px_-12px_rgba(212,196,168,0.48)]",
                      })}
                    >
                      Analyse a Request
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>

                    <Link
                      href="/how-to-use"
                      className={buttonVariants({
                        variant: "outline",
                        size: "lg",
                        className:
                          "border-[#415A77]/55 bg-[#1B263B]/78 text-[#F4F1DE] hover:border-[#D4C4A8]/55 hover:bg-[#23324D]",
                      })}
                    >
                      <BookOpen
                        className="h-4 w-4 text-[#D4C4A8]"
                        aria-hidden="true"
                      />
                      How to Use
                    </Link>
                  </div>
                </HeroEntranceItem>

                {/* Product Stat Strip */}
                <HeroEntranceItem delay={0.26}>
                  <div className="mt-6 grid max-w-xl grid-cols-3 gap-5 border-t border-[#415A77]/32 pt-5 sm:gap-7">
                    <div>
                      <p className="font-mono text-2xl font-bold tracking-tight text-[#D4C4A8] sm:text-[28px]">
                        100%
                      </p>
                      <p className="mt-1 font-sans text-xs font-medium text-[#C4CAD4]">
                        Source-cited claims
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-2xl font-bold tracking-tight text-[#F4F1DE] sm:text-[28px]">
                        3-State
                      </p>
                      <p className="mt-1 font-sans text-xs font-medium text-[#C4CAD4]">
                        Confirmed, Unclear, Missing
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-2xl font-bold tracking-tight text-[#9DB3A0] sm:text-[28px]">
                        .XLSX
                      </p>
                      <p className="mt-1 font-sans text-xs font-medium text-[#C4CAD4]">
                        5-sheet Excel export
                      </p>
                    </div>
                  </div>
                </HeroEntranceItem>
              </HeroDepthColumn>

              {/* Right Column: Interactive Live Evidence Preview */}
              <HeroEntranceItem delay={0.14} className="relative min-w-0 lg:col-span-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-6 rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(212,196,168,0.14)_0%,rgba(65,90,119,0.16)_45%,transparent_72%)] blur-2xl"
                />
                <ProductPreview />
              </HeroEntranceItem>
            </div>
          </div>
        </HeroParallaxSection>

        {/* SECTION C: PROBLEM & SOLUTION */}
        <section
          id="about"
          className="relative scroll-mt-20 border-b border-[#415A77]/28 py-20 lg:py-28"
        >
          <div className="reqwise-container">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-14">
              {/* Left Column: Rich Verification Engine Illustration */}
              <div className="lg:col-span-5">
                <EditorialMonolithArtwork />
              </div>

              {/* Right Column: Narrative + Comparison Cards */}
              <div className="flex flex-col justify-between gap-7 lg:col-span-7">
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-eyebrow">WHY REQWISE EXISTS</span>
                    <span className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#D4C4A8]">
                      VERIFIED · GROUNDED · TRACEABLE
                    </span>
                  </div>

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
                    textClassName="type-h2 text-[#F4F1DE]"
                  >
                    Vague client requests are the root cause of scope creep.
                  </ScrollReveal>

                  <ScrollReveal
                    as="p"
                    mode="enter"
                    splitBy="block"
                    effect="fade"
                    stagger={0}
                    duration={0.55}
                    baseOpacity={0.2}
                    baseRotation={0}
                    enableBlur={false}
                    textClassName="type-body max-w-2xl text-[#C4CAD4]"
                  >
                    Generic AI chatbots convert assumptions into confident bullet points.
                    Reqwise enforces strict evidence grounding: every confirmed or
                    unclear item must trace back to exact character offsets in the
                    untouched message.
                  </ScrollReveal>
                </div>

                {/* Balanced Height Comparison Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-5">
                  {/* Before Reqwise */}
                  <InteractiveSpotlightCard
                    spotlightColor="#C97B7B"
                    intensity={0.15}
                    borderGlow={0.7}
                    spotlightSize={280}
                    className="relative flex h-full flex-col justify-between gap-4 rounded-2xl border-[#C97B7B]/35 bg-gradient-to-b from-[#2A1C24]/88 to-[#1B263B]/92 p-5 sm:p-6"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C97B7B]/60 to-transparent"
                    />
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C97B7B]/40 bg-[#C97B7B]/12 px-3 py-1 font-sans text-xs font-semibold text-[#F6DDDD]">
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          Before Reqwise · Silent Assumptions
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#415A77]/32 bg-[#0D1B2A]/90 px-4 py-3 font-mono text-xs leading-[1.6] text-[#F4F1DE]">
                        &ldquo;Build a modern website quickly.&rdquo;
                      </div>

                      <ul className="space-y-2 text-xs leading-[1.6] text-[#E6C7C7]">
                        <li className="flex items-start gap-2">
                          <AlertCircle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C97B7B]"
                            aria-hidden="true"
                          />
                          <span>
                            No citation proving what &ldquo;modern&rdquo; actually covers
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <AlertCircle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C97B7B]"
                            aria-hidden="true"
                          />
                          <span>Hidden catalog, auth, or payment scope discovered mid-sprint</span>
                        </li>
                      </ul>
                    </div>

                    <p className="border-t border-[#415A77]/30 pt-3.5 text-[13px] leading-[1.6] text-[#C4CAD4]">
                      A developer assumes a 5-page brochure site while the client expects a
                      full storefront and custom motion.
                    </p>
                  </InteractiveSpotlightCard>

                  {/* With Reqwise */}
                  <InteractiveSpotlightCard
                    spotlightColor="#778D7A"
                    intensity={0.16}
                    borderGlow={0.7}
                    spotlightSize={280}
                    className="relative flex h-full flex-col justify-between gap-4 rounded-2xl border-[#778D7A]/42 bg-gradient-to-b from-[#162829]/88 to-[#1B263B]/92 p-5 sm:p-6"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#778D7A]/70 to-transparent"
                    />
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#778D7A]/45 bg-[#778D7A]/18 px-3 py-1 font-sans text-xs font-semibold text-[#E3ECE4]">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#9DB3A0]" aria-hidden="true" />
                          With Reqwise · Verified Boundaries
                        </span>
                      </div>

                      <div className="space-y-1.5 rounded-xl border border-[#415A77]/32 bg-[#0D1B2A]/90 px-4 py-3 font-mono text-xs leading-[1.6]">
                        <p className="text-[#9DB3A0]">
                          Confirmed: Website build (&ldquo;website&rdquo;)
                        </p>
                        <p className="text-[#D4B483]">
                          Unclear: Aesthetic (&ldquo;modern&rdquo;) &amp; deadline
                          (&ldquo;quickly&rdquo;)
                        </p>
                        <p className="text-[#C97B7B]">
                          Missing: Pages, content owner, acceptance criteria
                        </p>
                      </div>
                    </div>

                    <p className="border-t border-[#415A77]/30 pt-3.5 text-[13px] leading-[1.6] text-[#C4CAD4]">
                      Unresolved fields stay &ldquo;To be confirmed&rdquo; with prioritised
                      client questions ready to send before coding starts.
                    </p>
                  </InteractiveSpotlightCard>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION D.1: CAPABILITIES */}
        <FeatureBento />

        {/* SECTION D.2: 3-STATE CLASSIFICATION + 5-SHEET EXCEL */}
        <ClarificationLifecycle />

        {/* SECTION D.3: WORKFLOW */}
        <section
          id="how-it-works"
          className="relative scroll-mt-20 border-b border-[#415A77]/28 py-20 lg:py-28"
        >
          <div className="reqwise-container">
            <div className="mb-12 flex flex-col gap-6 lg:mb-16 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <span className="text-eyebrow mb-3 block">WORKFLOW</span>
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
                  textClassName="type-h2 text-[#F4F1DE]"
                >
                  Three steps from messy notes to client sign-off.
                </ScrollReveal>
              </div>

              <p className="type-body max-w-md text-[#C4CAD4]">
                Designed to fit straight into discovery calls, intake reviews, and sprint
                kickoffs without extra ceremony.
              </p>
            </div>

            <MotionStaggerGroup className="relative grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <MotionStaggerItem key={item.step} className="h-full">
                    <InteractiveSpotlightCard
                      spotlightColor="#D4C4A8"
                      intensity={0.14}
                      borderGlow={0.68}
                      className="group relative flex h-full flex-col justify-between gap-6 rounded-2xl border-[#415A77]/36 bg-[#1B263B]/86 p-6 sm:p-7"
                    >
                      <div className="space-y-5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-2 rounded-lg border border-[#D4C4A8]/35 bg-[#0D1B2A]/85 px-2.5 py-1 font-mono text-xs font-bold text-[#D4C4A8]">
                            STEP {item.step} · {item.tag}
                          </span>
                          <Icon
                            className="h-5 w-5 text-[#C4CAD4] transition-colors group-hover:text-[#D4C4A8]"
                            aria-hidden="true"
                          />
                        </div>

                        <div>
                          <h3 className="type-h3 type-gap-h3 text-[#F4F1DE]">
                            {item.title}
                          </h3>
                          <p className="type-body-sm leading-[1.68] text-[#C4CAD4]">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-[#415A77]/30 pt-4 font-mono text-[11px] text-[#9DB3A0]">
                        {item.detail}
                      </div>
                    </InteractiveSpotlightCard>
                  </MotionStaggerItem>
                );
              })}
            </MotionStaggerGroup>
          </div>
        </section>

        {/* SECTION D.4: WORKSPACE SHOWCASE */}
        <WorkspaceShowcase />

        {/* SECTION D.5: TARGET USERS */}
        <section className="relative border-b border-[#415A77]/28 py-20 lg:py-28">
          <div className="reqwise-container">
            <div className="mb-12 flex flex-col gap-6 lg:mb-16 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <span className="text-eyebrow mb-3 block">WHO IT&apos;S BUILT FOR</span>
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
                  textClassName="type-h2 text-[#F4F1DE]"
                >
                  Built for teams that ship custom software.
                </ScrollReveal>
              </div>
              <p className="type-body max-w-md text-[#C4CAD4]">
                Whether you write proposals alone or lead multi-engineer discovery, Reqwise
                keeps requirement boundaries explicit.
              </p>
            </div>

            <MotionStaggerGroup className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {TARGET_AUDIENCES.map((aud) => {
                const Icon = aud.icon;
                return (
                  <MotionStaggerItem key={aud.role} className="h-full">
                    <InteractiveSpotlightCard
                      spotlightColor="#D4C4A8"
                      intensity={0.14}
                      borderGlow={0.65}
                      className="group flex h-full flex-col justify-between gap-5 rounded-2xl border-[#415A77]/36 bg-[#1B263B]/86 p-6"
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#415A77]/42 bg-[#0D1B2A]/85 text-[#D4C4A8]">
                            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                          </div>
                          <span className="font-mono text-[10px] font-semibold tracking-[0.07em] text-[#D4C4A8]">
                            {aud.role}
                          </span>
                        </div>
                        <div>
                          <h3 className="type-h3 type-gap-h3 text-[18px] text-[#F4F1DE]">
                            {aud.title}
                          </h3>
                          <p className="type-body-sm leading-[1.65] text-[#C4CAD4]">
                            {aud.description}
                          </p>
                        </div>
                      </div>
                    </InteractiveSpotlightCard>
                  </MotionStaggerItem>
                );
              })}
            </MotionStaggerGroup>
          </div>
        </section>

        {/* SECTION D.6: FAQ */}
        <ProductFaq />

        {/* SECTION E: FINAL CTA */}
        <section className="relative py-20 lg:py-28">
          <div className="reqwise-container">
            <GlareHover
              width="100%"
              height="auto"
              background="rgba(27, 38, 59, 0.92)"
              borderColor="rgba(212, 196, 168, 0.34)"
              borderRadius="24px"
              glareColor="#D4C4A8"
              glareOpacity={0.14}
              glareAngle={-30}
              glareSize={300}
              transitionDuration={700}
              className="relative overflow-hidden shadow-[0_36px_96px_-36px_rgba(5,11,20,0.92)] backdrop-blur-xl"
            >
              <EditorialCtaBackdrop />

              <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-6 py-14 text-center sm:px-10 sm:py-16 lg:py-20">
                <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#D4C4A8]/35 bg-[#0D1B2A]/90 px-3.5 py-1 font-mono text-[11px] font-semibold tracking-[0.08em] text-[#D4C4A8] uppercase">
                  READY TO AUDIT YOUR CLIENT REQUEST
                </span>

                <ScrollFloat
                  as="h2"
                  effect="float"
                  splitBy="block"
                  mode="enter"
                  animationDuration={0.55}
                  ease="power3.out"
                  distance={18}
                  containerClassName="mb-4"
                  textClassName="font-serif text-[34px] font-bold leading-[1.16] tracking-[-0.02em] text-[#F4F1DE] sm:text-[44px] lg:text-[48px]"
                >
                  Stop guessing what the client meant.
                </ScrollFloat>

                <p className="type-body max-w-2xl text-[#C4CAD4]">
                  Paste a client message right now to inspect verbatim source evidence,
                  expose missing details, and download your 5-sheet Excel brief.
                </p>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                  <Link
                    href="/workspace/new"
                    className={buttonVariants({
                      variant: "primary",
                      size: "lg",
                      className:
                        "group shadow-[0_14px_34px_-12px_rgba(212,196,168,0.48)]",
                    })}
                  >
                    Analyse a Request
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    href="/how-to-use"
                    className={buttonVariants({
                      variant: "outline",
                      size: "lg",
                      className: "border-[#415A77]/55 bg-[#0D1B2A]/85",
                    })}
                  >
                    Read the Guide
                  </Link>
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-[#415A77]/30 pt-6 font-mono text-[11px] text-[#8FA2B6]">
                  <span>Guest analysis available immediately</span>
                  <span>·</span>
                  <span>Deterministic offset citations</span>
                  <span>·</span>
                  <span>5-sheet .XLSX export</span>
                </div>
              </div>
            </GlareHover>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
