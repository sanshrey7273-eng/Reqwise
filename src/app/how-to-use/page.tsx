import { Suspense } from "react";
import type { Metadata } from "next";
import { HowToUseClient } from "@/components/how-to-use/how-to-use-client";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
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
    <SiteHeader isAuthenticated={isAuthenticated} currentPath="/how-to-use" />
  );
}

export default function HowToUsePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#080909] text-[#F4F4F5]">
      <Suspense
        fallback={
          <SiteHeader isAuthenticated={false} currentPath="/how-to-use" />
        }
      >
        <HeaderWithAuth />
      </Suspense>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold tracking-widest text-[#16D364] uppercase">
            Product Guide
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#F4F4F5] sm:text-4xl">
            How to Use Reqwise
          </h1>
          <p className="text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
            Reqwise helps freelancers, developers, and small teams turn messy
            client requests into verified requirements, editable briefs,
            checklists, and prioritised questions without inventing unstated
            details.
          </p>
        </div>

        <div className="mt-8">
          <HowToUseClient />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
