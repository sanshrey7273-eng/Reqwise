import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Cpu,
  Database,
  FileSpreadsheet,
  MemoryStick,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import ScrollFloat from "@/components/react-bits/ScrollFloat";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { Alert } from "@/components/ui/alert";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import {
  MotionPageEntrance,
  MotionStaggerGroup,
  MotionStaggerItem,
} from "@/components/ui/motion-primitives";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Privacy & Data Handling",
  description:
    "How Reqwise handles guest requests, Google Gemini analysis, rate limiting, Excel exports, and authenticated Supabase project storage.",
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
      currentPath="/privacy"
      surface="dark"
    />
  );
}

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-[#F4F1DE]">
      <Suspense
        fallback={
          <SiteHeader
            isAuthenticated={false}
            currentPath="/privacy"
            surface="dark"
          />
        }
      >
        <HeaderWithAuth />
      </Suspense>

      <main className="reqwise-container flex-1 space-y-10 py-10 lg:py-14">
        <MotionPageEntrance className="space-y-8">
          <div className="max-w-3xl">
            <span className="text-eyebrow mb-4 block">
              PRIVACY POLICY &amp; DATA GOVERNANCE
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
              textClassName="type-h1 text-[#F4F1DE] text-left"
            >
              How Reqwise handles your data
            </ScrollFloat>
            <ScrollReveal
              as="p"
              mode="enter"
              splitBy="words"
              effect="fade"
              stagger={0.012}
              duration={0.32}
              delay={0.12}
              baseOpacity={0.25}
              baseRotation={0}
              enableBlur={false}
              containerClassName="max-w-prose"
              textClassName="type-body text-[#C4CAD4]"
            >
              This page describes the actual data flow implemented in Reqwise
              without overstated zero-retention or regulatory compliance claims.
            </ScrollReveal>
          </div>

          <Alert
            variant="warning"
            title="Do not paste sensitive secrets or confidential records"
          >
            Avoid pasting passwords, API keys, payment card numbers, or
            confidential client documents into the analysis input without explicit
            permission.
          </Alert>
        </MotionPageEntrance>

        <MotionStaggerGroup className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#D4C4A8"
              intensity={0.15}
              borderGlow={0.68}
              className="relative flex h-full flex-col justify-between gap-5 rounded-2xl border-[#415A77]/36 bg-[#1B263B]/86 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/55 to-transparent"
              />
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#415A77]/42 bg-[#0D1B2A]/85 text-[#D4C4A8]">
                    <Cpu className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#8FA2B6]">
                    01 · AI PROCESSING
                  </span>
                </div>
                <h2 className="type-h3 text-[#F4F1DE]">
                  1. External AI Processing (Google Gemini)
                </h2>
                <p className="text-body-sm leading-[1.68] text-[#C4CAD4]">
                  When you click Analyse Request, your submitted project request text
                  is sent server-side to the Google Gemini API for structured
                  extraction. Reqwise does not log raw client requests or complete
                  model responses in operational logs, and API keys remain strictly
                  on the server. Third-party API processing follows Google&apos;s
                  applicable Gemini API terms and tier policies.
                </p>
              </div>
              <div className="border-t border-[#415A77]/30 pt-3.5 font-mono text-[10.5px] text-[#D4C4A8]">
                SERVER-SIDE API KEY ISOLATION
              </div>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>

          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#89A4C2"
              intensity={0.15}
              borderGlow={0.68}
              className="relative flex h-full flex-col justify-between gap-5 rounded-2xl border-[#415A77]/36 bg-[#1B263B]/86 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#415A77]/70 to-transparent"
              />
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#415A77]/42 bg-[#0D1B2A]/85 text-[#89A4C2]">
                    <MemoryStick className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#8FA2B6]">
                    02 · GUEST MODE
                  </span>
                </div>
                <h2 className="type-h3 text-[#F4F1DE]">
                  2. Guest Mode (Temporary Memory Only)
                </h2>
                <p className="text-body-sm leading-[1.68] text-[#C4CAD4]">
                  Guest analyses on{" "}
                  <Link
                    href="/workspace/new"
                    className="text-[#D4C4A8] hover:underline"
                  >
                    /workspace/new
                  </Link>{" "}
                  remain only in temporary React browser memory. Guest requests are
                  not automatically saved to Supabase or localStorage, and
                  refreshing or closing the tab clears them.
                </p>
              </div>
              <div className="border-t border-[#415A77]/30 pt-3.5 font-mono text-[10.5px] text-[#89A4C2]">
                EPHEMERAL IN-MEMORY SESSION
              </div>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>

          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#778D7A"
              intensity={0.15}
              borderGlow={0.68}
              className="relative flex h-full flex-col justify-between gap-5 rounded-2xl border-[#415A77]/36 bg-[#1B263B]/86 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#778D7A]/65 to-transparent"
              />
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#778D7A]/40 bg-[#162829] text-[#9DB3A0]">
                    <Database className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#8FA2B6]">
                    03 · POSTGRESQL RLS
                  </span>
                </div>
                <h2 className="type-h3 text-[#F4F1DE]">
                  3. Authenticated Storage &amp; Access Control
                </h2>
                <p className="text-body-sm leading-[1.68] text-[#C4CAD4]">
                  Signed-in users store projects in Supabase PostgreSQL only when
                  explicitly clicking Save Project or Save Changes. Row Level
                  Security (RLS) policies restrict project access exclusively to the
                  verified owner&apos;s user ID.
                </p>
              </div>
              <div className="border-t border-[#415A77]/30 pt-3.5 font-mono text-[10.5px] text-[#9DB3A0]">
                STRICT OWNER-ONLY RLS POLICIES
              </div>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>

          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#C97B7B"
              intensity={0.15}
              borderGlow={0.68}
              className="relative flex h-full flex-col justify-between gap-5 rounded-2xl border-[#415A77]/36 bg-[#1B263B]/86 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C97B7B]/55 to-transparent"
              />
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#C97B7B]/40 bg-[#2A1C24] text-[#C97B7B]">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#8FA2B6]">
                    04 · CASCADE DELETE
                  </span>
                </div>
                <h2 className="type-h3 text-[#F4F1DE]">
                  4. Project Deletion
                </h2>
                <p className="text-body-sm leading-[1.68] text-[#C4CAD4]">
                  Authenticated users can delete any saved project from the{" "}
                  <Link href="/dashboard" className="text-[#D4C4A8] hover:underline">
                    Dashboard
                  </Link>
                  . Deleting a project cascades in PostgreSQL to permanently remove
                  its associated requirements, deliverables, and clarification
                  questions.
                </p>
              </div>
              <div className="border-t border-[#415A77]/30 pt-3.5 font-mono text-[10.5px] text-[#C97B7B]">
                USER-CONTROLLED REMOVAL
              </div>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>

          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#D4C4A8"
              intensity={0.15}
              borderGlow={0.68}
              className="relative flex h-full flex-col justify-between gap-5 rounded-2xl border-[#415A77]/36 bg-[#1B263B]/86 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/55 to-transparent"
              />
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4C4A8]/35 bg-[#282520] text-[#D4C4A8]">
                    <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#8FA2B6]">
                    05 · XLSX STREAM
                  </span>
                </div>
                <h2 className="type-h3 text-[#F4F1DE]">
                  5. On-Demand Excel Workbook Exports
                </h2>
                <p className="text-body-sm leading-[1.68] text-[#C4CAD4]">
                  Excel clarification workbooks are generated transiently only when
                  you click Export Excel and streamed directly to your browser with
                  no-store cache headers. Generated workbooks are not automatically
                  saved in Supabase or exposed via public download URLs.
                </p>
              </div>
              <div className="border-t border-[#415A77]/30 pt-3.5 font-mono text-[10.5px] text-[#D4C4A8]">
                PRIVATE NO-STORE DOWNLOAD
              </div>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>

          <MotionStaggerItem className="h-full">
            <InteractiveSpotlightCard
              spotlightColor="#778D7A"
              intensity={0.15}
              borderGlow={0.68}
              className="relative flex h-full flex-col justify-between gap-5 rounded-2xl border-[#415A77]/36 bg-[#1B263B]/86 p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#778D7A]/65 to-transparent"
              />
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#778D7A]/40 bg-[#162829] text-[#9DB3A0]">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#8FA2B6]">
                    06 · RATE LIMITING
                  </span>
                </div>
                <h2 className="type-h3 text-[#F4F1DE]">
                  6. Abuse Protection &amp; Rate Limiting
                </h2>
                <p className="text-body-sm leading-[1.68] text-[#C4CAD4]">
                  To prevent automated flooding and protect AI quotas, API rate
                  limiting processes keyed pseudonymous request identifiers (never
                  raw client request text or unhashed IP addresses) alongside minimal
                  operational metadata such as status codes and request duration.
                </p>
              </div>
              <div className="border-t border-[#415A77]/30 pt-3.5 font-mono text-[10.5px] text-[#9DB3A0]">
                HMAC-KEYED QUOTA ENFORCEMENT
              </div>
            </InteractiveSpotlightCard>
          </MotionStaggerItem>
        </MotionStaggerGroup>
      </main>

      <SiteFooter />
    </div>
  );
}
