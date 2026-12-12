import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, FileCheck2, ShieldCheck } from "lucide-react";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";

interface AuthFormShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

const AUTH_HIGHLIGHTS = [
  {
    icon: CheckCircle2,
    title: "Confirmed, Unclear & Missing",
    detail:
      "Every extracted point is verified against exact character offsets in the client message.",
  },
  {
    icon: FileCheck2,
    title: "Editable Brief & Deliverables",
    detail:
      "Save projects to your workspace, revise project briefs, and track confirmed deliverables.",
  },
  {
    icon: ShieldCheck,
    title: "Row-Level Account Isolation",
    detail:
      "Saved projects are scoped strictly to your verified account, while guest mode stays ephemeral.",
  },
];

export function AuthFormShell({
  title,
  subtitle,
  children,
}: AuthFormShellProps) {
  return (
    <div className="min-h-screen bg-[#080909] text-[#F4F4F5]">
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Desktop left branding showcase */}
        <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[#272B29] bg-[#0E1010] p-10 xl:p-14 lg:flex">
          <div className="reqwise-grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#16D364]/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-[#075C32]/30 blur-3xl"
          />

          <div className="relative z-10 flex items-center justify-between">
            <ReqwiseLogo href="/" size="md" />
            <Link
              href="/how-to-use"
              className="rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#16D364]/40 hover:text-[#F4F4F5]"
            >
              How to Use
            </Link>
          </div>

          <div className="relative z-10 my-auto max-w-md space-y-6 py-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#16D364]/30 bg-[#075C32]/25 px-3 py-1 text-xs font-medium text-[#16D364]">
              <span>Not Just AI. Verified Requirements.</span>
            </div>
            <h2 className="text-3xl font-semibold tracking-tight text-[#F4F4F5] xl:text-4xl">
              Turn vague client requests into evidence-backed briefs.
            </h2>
            <p className="text-sm leading-relaxed text-[#A1A1AA]">
              Inspect exact source phrases, spot vague scope qualifiers early,
              and save structured project briefs, deliverables, and client
              clarification questions in one workspace.
            </p>

            <ul className="space-y-4 pt-2">
              {AUTH_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#16D364]/30 bg-[#141616] text-[#16D364]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#F4F4F5]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-[#272B29]/80 pt-6 text-xs text-[#71717A]">
            <span>Built by Team Deploy_or_Die</span>
            <Link
              href="/privacy"
              className="text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
            >
              Privacy &amp; AI Processing
            </Link>
          </div>
        </aside>

        {/* Form column */}
        <div className="flex flex-col">
          <header className="border-b border-[#272B29] bg-[#0E1010] lg:border-b-0 lg:bg-transparent">
            <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-4 sm:px-6 lg:max-w-xl">
              <div className="lg:hidden">
                <ReqwiseLogo href="/" size="sm" />
              </div>
              <div className="hidden lg:block" />
              <div className="flex items-center gap-2">
                <Link
                  href="/how-to-use"
                  className="rounded-full border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5] lg:hidden"
                >
                  How to Use
                </Link>
                <Link
                  href="/workspace/new"
                  className="rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/50 hover:text-[#16D364]"
                >
                  Continue as Guest
                </Link>
              </div>
            </div>
          </header>

          <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:py-14">
            <div className="rounded-2xl border border-[#272B29] bg-[#0E1010] p-6 shadow-xl shadow-black/30 sm:p-8">
              <h1 className="text-xl font-semibold tracking-tight text-[#F4F4F5] sm:text-2xl">
                {title}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
                {subtitle}
              </p>
              <div className="mt-6">{children}</div>
            </div>

            <p className="mt-6 text-center text-xs text-[#71717A] lg:hidden">
              Want to test without signing up?{" "}
              <Link
                href="/workspace/new"
                className="font-medium text-[#16D364] hover:underline"
              >
                Open guest workspace
              </Link>
            </p>
          </main>
        </div>
      </div>
    </div>
  );
}
