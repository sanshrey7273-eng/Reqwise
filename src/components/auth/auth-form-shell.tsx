import Link from "next/link";
import type { ReactNode } from "react";

interface AuthFormShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthFormShell({
  title,
  subtitle,
  children,
}: AuthFormShellProps) {
  return (
    <div className="min-h-screen bg-[#080909] text-[#F4F4F5]">
      <header className="border-b border-[#272B29] bg-[#0E1010]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="text-base font-semibold tracking-tight text-[#F4F4F5] hover:text-[#16D364]"
          >
            Reqwise
          </Link>
          <Link
            href="/workspace/new"
            className="rounded-lg border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#16D364]/50 hover:text-[#F4F4F5]"
          >
            Continue as Guest
          </Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:py-16">
        <div className="rounded-xl border border-[#272B29] bg-[#0E1010] p-6 sm:p-7">
          <h1 className="text-xl font-semibold tracking-tight text-[#F4F4F5]">
            {title}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
            {subtitle}
          </p>
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}
