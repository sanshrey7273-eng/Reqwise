import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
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
  return <SiteHeader isAuthenticated={isAuthenticated} currentPath="/privacy" />;
}

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#080909] text-[#F4F4F5]">
      <Suspense
        fallback={<SiteHeader isAuthenticated={false} currentPath="/privacy" />}
      >
        <HeaderWithAuth />
      </Suspense>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-widest text-[#16D364] uppercase">
            Privacy &amp; Data Handling
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#F4F4F5] sm:text-4xl">
            How Reqwise handles your data
          </h1>
          <p className="text-sm leading-relaxed text-[#A1A1AA]">
            This page describes the actual data flow implemented in Reqwise
            without overstated zero-retention or regulatory compliance claims.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-[#F5B942]/40 bg-[#141616] p-5">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-[#F5B942]"
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs leading-relaxed text-[#A1A1AA]">
            <p className="text-sm font-semibold text-[#F4F4F5]">
              Do not paste sensitive secrets or confidential records
            </p>
            <p>
              Avoid pasting passwords, API keys, payment card numbers, or
              confidential client documents into the analysis input without
              explicit permission.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-[#272B29] bg-[#141616] p-5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              1. External AI Processing (Google Gemini)
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              When you click Analyse Request, your submitted project request
              text is sent server-side to the Google Gemini API for structured
              extraction. Reqwise does not log raw client requests or complete
              model responses in operational logs, and API keys remain strictly
              on the server. Third-party API processing follows Google&apos;s
              applicable Gemini API terms and tier policies.
            </p>
          </section>

          <section className="rounded-2xl border border-[#272B29] bg-[#141616] p-5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              2. Guest Mode (Temporary Memory Only)
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              Guest analyses on{" "}
              <Link href="/workspace/new" className="text-[#16D364] hover:underline">
                /workspace/new
              </Link>{" "}
              remain only in temporary React browser memory. Guest requests are
              not automatically saved to Supabase or localStorage, and
              refreshing or closing the tab clears them.
            </p>
          </section>

          <section className="rounded-2xl border border-[#272B29] bg-[#141616] p-5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              3. Authenticated Storage &amp; Access Control
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              Signed-in users store projects in Supabase PostgreSQL only when
              explicitly clicking Save Project or Save Changes. Row Level
              Security (RLS) policies restrict project access exclusively to the
              verified owner&apos;s user ID.
            </p>
          </section>

          <section className="rounded-2xl border border-[#272B29] bg-[#141616] p-5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              4. Project Deletion
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              Authenticated users can delete any saved project from the{" "}
              <Link href="/dashboard" className="text-[#16D364] hover:underline">
                Dashboard
              </Link>
              . Deleting a project cascades in PostgreSQL to permanently remove
              its associated requirements, deliverables, and clarification
              questions.
            </p>
          </section>

          <section className="rounded-2xl border border-[#272B29] bg-[#141616] p-5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              5. On-Demand Excel Workbook Exports
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              Excel clarification workbooks are generated transiently only when
              you click Export Excel and streamed directly to your browser with
              no-store cache headers. Generated workbooks are not automatically
              saved in Supabase or exposed via public download URLs.
            </p>
          </section>

          <section className="rounded-2xl border border-[#272B29] bg-[#141616] p-5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              6. Abuse Protection &amp; Rate Limiting
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              To prevent automated flooding and protect AI quotas, API rate
              limiting processes keyed pseudonymous request identifiers (never
              raw client request text or unhashed IP addresses) alongside minimal
              operational metadata such as status codes and request duration.
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
