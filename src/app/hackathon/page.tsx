import { Suspense } from "react";
import type { Metadata } from "next";
import { HackathonShowcase } from "@/components/hackathon/hackathon-showcase";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { getVerifiedServerUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Hackathon Journey",
  description:
    "Complete Round 1, Round 2, and Round 3 engineering journey of Reqwise by Team Deploy_or_Die at CodersInPune Hackathon 2026.",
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
      currentPath="/hackathon"
      surface="dark"
    />
  );
}

export default function HackathonPage() {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-[#F4F1DE]">
      <Suspense
        fallback={
          <SiteHeader
            isAuthenticated={false}
            currentPath="/hackathon"
            surface="dark"
          />
        }
      >
        <HeaderWithAuth />
      </Suspense>

      <main className="flex-1">
        <HackathonShowcase />
      </main>

      <SiteFooter />
    </div>
  );
}
