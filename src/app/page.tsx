import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#080909] px-6 py-16 text-[#F4F4F5]">
      <div className="max-w-xl space-y-5 text-center">
        <p className="text-xs font-medium tracking-widest text-[#16D364] uppercase">
          Reqwise &bull; Phase 3 Auth &amp; Persistence
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Turn Vague Requests Into Clear Requirements.
        </h1>
        <p className="text-sm leading-relaxed text-[#A1A1AA]">
          Not Just AI. Verified Requirements. Paste a client request to inspect
          confirmed scope, unclear wording, and missing decisions with source
          evidence.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/workspace/new"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#16D364] px-6 py-2.5 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364]"
          >
            Open Analysis Workspace
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#272B29] bg-[#141616] px-5 py-2.5 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/50"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#272B29] bg-[#141616] px-5 py-2.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
          >
            Create Account
          </Link>
        </div>
      </div>
    </main>
  );
}
