"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";

interface SiteHeaderProps {
  isAuthenticated?: boolean;
  currentPath?: "/" | "/how-to-use" | "/privacy" | "/workspace/new";
}

export function SiteHeader({
  isAuthenticated = false,
  currentPath = "/",
}: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Home", active: currentPath === "/" },
    { href: "/#features", label: "Features", active: false },
    {
      href: "/how-to-use",
      label: "How to Use",
      active: currentPath === "/how-to-use",
    },
    isAuthenticated
      ? { href: "/dashboard", label: "Dashboard", active: false }
      : { href: "/login", label: "Sign In", active: false },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <header className="sticky top-0 z-40 border-b border-[#272B29]/80 bg-[#080909]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <ReqwiseLogo href="/" />

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364] ${
                  item.active
                    ? "text-[#F4F4F5]"
                    : "text-[#A1A1AA] hover:text-[#F4F4F5]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              href="/workspace/new"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#16D364]/45 bg-[#075C32]/35 px-4 py-1.5 text-xs font-semibold text-[#F4F4F5] transition-colors hover:border-[#16D364] hover:bg-[#075C32]/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364]"
            >
              Try Reqwise
              <ArrowRight className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#272B29] bg-[#141616] text-[#F4F4F5] md:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden border-t border-[#272B29] bg-[#0E1010] md:hidden"
            >
              <nav
                aria-label="Mobile navigation"
                className="flex flex-col gap-1 px-4 py-4"
              >
                {navLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="min-h-[42px] rounded-lg px-3 py-2.5 text-sm font-medium text-[#F4F4F5] hover:bg-[#141616]"
                  >
                    {item.label}
                  </Link>
                ))}
                <Link
                  href="/workspace/new"
                  onClick={() => setMobileOpen(false)}
                  className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#16D364] px-4 py-2.5 text-sm font-semibold text-[#080909]"
                >
                  Try Reqwise
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </MotionConfig>
  );
}
