"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import FuzzyText from "@/components/react-bits/FuzzyText";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-transparent text-[#F4F1DE]">
      <header className="border-b border-[#415A77]/34 bg-[#0D1B2A]/88 py-4 backdrop-blur-md">
        <div className="reqwise-container flex items-center justify-between">
          <ReqwiseLogo href="/" size="sm" />
          <Link
            href="/"
            className={buttonVariants({ variant: "secondary", size: "compact" })}
          >
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-6 py-16">
        <Card
          variant="surface"
          className="relative w-full space-y-6 overflow-hidden rounded-2xl border-[#C97B7B]/45 p-8 text-center shadow-[0_28px_64px_-24px_rgba(5,11,20,0.85)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C97B7B]/55 to-transparent"
          />
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#C97B7B]/45 bg-[#2A1C24] text-[#C97B7B]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>

          <div className="flex flex-col items-center justify-center overflow-visible font-mono">
            <FuzzyText
              fontSize="clamp(2.25rem, 5vw, 3rem)"
              fontWeight={800}
              fontFamily="inherit"
              color="#C97B7B"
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
              ERR
            </FuzzyText>
          </div>

          <div className="space-y-3">
            <span className="font-sans text-[11px] font-semibold tracking-[0.08em] text-[#C97B7B] uppercase">
              APPLICATION ERROR
            </span>
            <h1 className="font-display text-3xl font-normal leading-[1.12] tracking-[-0.02em] text-[#F4F1DE]">
              Something went wrong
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
              An unexpected error interrupted rendering. Retry this view or
              return to the workspace.
            </ScrollReveal>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button type="button" variant="primary" size="md" onClick={reset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Try Again
            </Button>
            <Link
              href="/workspace/new"
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              Open Workspace
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
