import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#080909] px-6 py-16 text-[#F4F4F5]">
      <div className="max-w-xl space-y-5 text-center">
        <p className="text-xs font-medium tracking-widest text-[#16D364] uppercase">
          Reqwise &bull; Phase 2 Core Workspace
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Turn Vague Requests Into Clear Requirements.
        </h1>
        <p className="text-sm leading-relaxed text-[#A1A1AA]">
          Not Just AI. Verified Requirements. Paste a client request to inspect
          confirmed scope, unclear wording, and missing decisions with source
          evidence.
        </p>
        <div className="pt-2">
          <Link
            href="/workspace/new"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#16D364] px-6 py-2.5 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364]"
          >
            Open Analysis Workspace
          </Link>
        </div>
      </div>
    </main>
  );
}
