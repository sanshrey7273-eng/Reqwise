import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import FuzzyText from "@/components/react-bits/FuzzyText";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-[#F4F1DE]">
      <header className="border-b border-[#415A77]/34 bg-[#0D1B2A]/88 py-4 backdrop-blur-md">
        <div className="reqwise-container flex items-center justify-between">
          <ReqwiseLogo href="/" size="sm" showUnderline />
          <Link
            href="/workspace/new"
            className={buttonVariants({ variant: "primary", size: "compact" })}
          >
            Open Workspace
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-6 py-16">
        <Card
          variant="surface"
          className="relative w-full space-y-6 overflow-hidden rounded-2xl border-[#415A77]/42 p-8 text-center shadow-[0_28px_64px_-24px_rgba(5,11,20,0.85)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/55 to-transparent"
          />
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4C4A8]/35 bg-[#1B263B] text-[#D4C4A8]">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>

          <div className="flex flex-col items-center justify-center overflow-visible font-display">
            <FuzzyText
              fontSize="clamp(2.5rem, 6vw, 3.75rem)"
              fontWeight={400}
              fontFamily="inherit"
              color="#D4C4A8"
              trigger="hover"
              baseIntensity={0.12}
              hoverIntensity={0.4}
              fuzzRange={16}
              sliceSize={1}
              fps={45}
              direction="horizontal"
              transitionDuration={0.15}
              intro={false}
              enableHover={true}
              clickEffect={false}
              glitchMode={false}
              className="mx-auto block max-w-full"
            >
              404
            </FuzzyText>
          </div>

          <div className="space-y-3">
            <span className="text-eyebrow block">
              ERROR 404 · ROUTE NOT FOUND
            </span>
            <h1 className="font-display text-3xl font-normal leading-[1.12] tracking-[-0.02em] text-[#F4F1DE]">
              This route does not exist
            </h1>
            <ScrollReveal
              as="p"
              mode="enter"
              splitBy="words"
              effect="fade"
              stagger={0.015}
              duration={0.35}
              delay={0.08}
              baseOpacity={0.25}
              baseRotation={0}
              enableBlur={false}
              containerClassName="pt-1"
              textClassName="text-body-sm font-normal leading-[1.6] text-[#C4CAD4]"
            >
              The page or project link may have moved, expired, or been entered
              incorrectly.
            </ScrollReveal>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              Return Home
            </Link>
            <Link
              href="/workspace/new"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              Analyse a Request
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
