import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PublicClarificationPortal } from "@/components/clarify/public-clarification-portal";

export const metadata: Metadata = {
  title: "Client Clarification — Reqwise",
  description: "Review and respond to project clarification questions.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noarchive: true,
      nosnippet: true,
    },
  },
};

async function ClarifyContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;
  return <PublicClarificationPortal token={token} />;
}

export default function ClarifyPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#0D1B2A] px-6 text-xs text-[#C4CAD4]">
          Loading client clarification portal...
        </main>
      }
    >
      <ClarifyContent params={params} />
    </Suspense>
  );
}
