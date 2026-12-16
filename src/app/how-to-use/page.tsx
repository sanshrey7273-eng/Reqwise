import { Suspense } from "react";
import type { Metadata } from "next";
import { HowToUseClient } from "@/components/how-to-use/how-to-use-client";
import ScrollFloat from "@/components/react-bits/ScrollFloat";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { MotionPageEntrance } from "@/components/ui/motion-primitives";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "How to Use",
  description:
    "Step-by-step guide to analysing client requests, inspecting source evidence, editing briefs, and copying client clarification questions in Reqwise.",
};

async function HeaderWithAuth() {
  let isAuthenticated = false;
  try {
    const auth = await getVerifiedServerUser();
    isAuthenticated = Boolean(auth?.user);
  } catch {
    isAuthenticated = false;
  }
  return (
    <SiteHeader
      isAuthenticated={isAuthenticated}
      currentPath="/how-to-use"
      surface="dark"
    />
  );
}

export default function HowToUsePage() {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-[#F1F5F2]">
      <Suspense
        fallback={
          <SiteHeader
            isAuthenticated={false}
            currentPath="/how-to-use"
            surface="dark"
          />
        }
      >
        <HeaderWithAuth />
      </Suspense>

      <main className="reqwise-container flex-1 py-10 lg:py-14">
        <MotionPageEntrance>
          <div className="max-w-3xl">
            <span className="text-eyebrow mb-4 block">
              DOCUMENTATION · HOW TO USE REQWISE
            </span>
            <ScrollFloat
              as="h1"
              effect="float"
              splitBy="block"
              mode="enter"
              animationDuration={0.48}
              ease="power3.out"
              distance={20}
              containerClassName="type-gap-h1 text-left"
              textClassName="type-h1 text-[#F1F5F2] text-left"
            >
              How to Use Reqwise
            </ScrollFloat>
            <ScrollReveal
              as="p"
              mode="enter"
              splitBy="words"
              effect="fade"
              stagger={0.012}
              duration={0.35}
              delay={0.08}
              baseOpacity={0.25}
              baseRotation={0}
              enableBlur={false}
              containerClassName="max-w-prose"
              textClassName="type-body text-[#A8B6AF]"
            >
              Reqwise helps freelancers, developers, and small teams turn messy
              client requests into verified requirements, editable briefs,
              checklists, and prioritised questions without inventing unstated
              details.
            </ScrollReveal>
          </div>

          <div className="mt-8">
            <HowToUseClient />
          </div>
        </MotionPageEntrance>
      </main>

      <SiteFooter />
    </div>
  );
}
