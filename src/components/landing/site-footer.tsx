import Link from "next/link";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";

export function SiteFooter() {
  return (
    <footer className="relative border-t border-white/[0.085] bg-[#070A09]/92 backdrop-blur-xl">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#36E6A0]/35 to-transparent"
      />

      <div className="reqwise-container py-14 lg:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Brand Summary */}
          <div className="space-y-4 lg:col-span-5">
            <ReqwiseLogo href="/" size="md" showUnderline />
            <p className="type-body-sm max-w-md leading-[1.7] text-[#9AA69F]">
              Evidence-grounded requirement engineering. Turn messy client messages into
              verifiable briefs, prioritised clarification questions, and multi-sheet
              client sign-off workbooks.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#36E6A0]/25 bg-[#10221A]/75 px-3 py-1 font-mono text-[10.5px] text-[#36E6A0]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#36E6A0]" />
              DETERMINISTIC SUBSTRING TRACEABILITY
            </div>
          </div>

          {/* Structured Link Directory */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div className="space-y-3">
              <p className="text-eyebrow-muted">PLATFORM</p>
              <ul className="space-y-2.5 text-sm text-[#9AA69F]">
                <li>
                  <Link href="/" className="transition-colors hover:text-[#36E6A0]">
                    Home
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#features"
                    className="transition-colors hover:text-[#36E6A0]"
                  >
                    Capabilities
                  </Link>
                </li>
                <li>
                  <Link
                    href="/workspace/new"
                    className="transition-colors hover:text-[#36E6A0]"
                  >
                    Open Workspace
                  </Link>
                </li>
                <li>
                  <Link
                    href="/dashboard"
                    className="transition-colors hover:text-[#36E6A0]"
                  >
                    Dashboard
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-eyebrow-muted">RESOURCES</p>
              <ul className="space-y-2.5 text-sm text-[#9AA69F]">
                <li>
                  <Link
                    href="/hackathon"
                    className="transition-colors hover:text-[#36E6A0]"
                  >
                    Hackathon Showcase
                  </Link>
                </li>
                <li>
                  <Link
                    href="/how-to-use"
                    className="transition-colors hover:text-[#36E6A0]"
                  >
                    How to Use
                  </Link>
                </li>
                <li>
                  <Link
                    href="/privacy"
                    className="transition-colors hover:text-[#36E6A0]"
                  >
                    Privacy &amp; Data Governance
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="transition-colors hover:text-[#36E6A0]">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="transition-colors hover:text-[#36E6A0]">
                    Create Account
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-2 space-y-3 sm:col-span-1">
              <p className="text-eyebrow-muted">GUARANTEES</p>
              <ul className="space-y-2 font-mono text-xs text-[#88958E]">
                <li>Verbatim character spans</li>
                <li>3-State gap detection</li>
                <li>5-Sheet .XLSX export</li>
                <li>Supabase RLS isolation</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/[0.08] pt-6 text-xs text-[#7D8C84] sm:flex-row sm:items-center">
          <p>© 2026 Reqwise · Built by Team Deploy_or_Die for evidence-grounded scoping.</p>
          <p className="font-mono text-[11px] text-[#7D8C84]">
            NEXT.JS · SUPABASE · GEMINI EVIDENCE ENGINE
          </p>
        </div>
      </div>
    </footer>
  );
}
