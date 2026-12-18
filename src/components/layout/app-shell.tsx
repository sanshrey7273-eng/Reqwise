"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  FilePlus2,
  FileSpreadsheet,
  LayoutGrid,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { LogoutButton } from "@/components/auth/logout-button";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AppShellNavKey =
  | "dashboard"
  | "workspace"
  | "how-to-use"
  | "settings"
  | "privacy";

interface AppShellProps {
  activeNav: AppShellNavKey;
  userDisplayName: string;
  userEmail?: string;
  sidebarBadge?: string;
  sidebarWidget?: ReactNode;
  breadcrumb?: ReactNode;
  headerTitle: ReactNode;
  headerSubtitle?: ReactNode;
  headerBadge?: ReactNode;
  headerActions?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  key: AppShellNavKey;
  href: string;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  {
    key: "dashboard",
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutGrid,
  },
  {
    key: "workspace",
    href: "/workspace/new",
    label: "Workspace",
    icon: FilePlus2,
  },
  {
    key: "how-to-use",
    href: "/how-to-use",
    label: "How to Use",
    icon: BookOpen,
  },
  {
    key: "settings",
    href: "/settings",
    label: "Settings",
    icon: Settings,
  },
  {
    key: "privacy",
    href: "/privacy",
    label: "Privacy",
    icon: ShieldCheck,
  },
];

function getInitials(name: string, email?: string): string {
  const source = name.trim() || email?.trim() || "U";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AppShell({
  activeNav,
  userDisplayName,
  userEmail,
  sidebarBadge,
  sidebarWidget,
  breadcrumb,
  headerTitle,
  headerSubtitle,
  headerBadge,
  headerActions,
  children,
}: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const resolvedName = userDisplayName.trim() || userEmail?.trim() || "Account";
  const initials = getInitials(resolvedName, userEmail);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-transparent text-[#F4F1DE] lg:flex-row">
        {/* Desktop Persistent 264px Animated Control Sidebar */}
        <aside className="relative hidden w-[264px] shrink-0 flex-col justify-between border-r border-[#415A77]/32 bg-[#091420]/92 backdrop-blur-xl lg:sticky lg:top-0 lg:flex lg:h-screen">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/45 to-transparent"
          />

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            {/* Brand Header */}
            <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[#415A77]/28 px-4">
              <ReqwiseLogo href="/" size="sm" showUnderline />
              {sidebarBadge && (
                <span className="shrink-0 whitespace-nowrap rounded-full border border-[#D4C4A8]/28 bg-[#D4C4A8]/12 px-2 py-0.5 font-mono text-[9.5px] font-medium tracking-[0.04em] text-[#D4C4A8]">
                  {sidebarBadge}
                </span>
              )}
            </div>

            {/* Primary CTA */}
            <div className="px-4 pt-4">
              <Link
                href="/workspace/new"
                className={buttonVariants({
                  variant: "primary",
                  size: "sm",
                  className:
                    "w-full justify-center rounded-full shadow-[0_8px_22px_-10px_rgba(212,196,168,0.45)]",
                })}
              >
                <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                Analyse Request
              </Link>
            </div>

            {/* Primary Navigation Links */}
            <nav
              aria-label="Authenticated navigation"
              className="flex flex-col gap-1 px-3.5 py-4"
            >
              <span className="px-2.5 pb-1 font-mono text-[10px] font-semibold tracking-[0.08em] text-[#8FA2B6]">
                NAVIGATION
              </span>
              {NAV_ITEMS.map((item, idx) => {
                const Icon = item.icon;
                const isActive = activeNav === item.key;
                return (
                  <motion.div
                    key={item.key}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: idx * 0.035,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <Link
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "relative flex min-h-[38px] items-center gap-3 rounded-2xl px-3 py-2 text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4C4A8]",
                        isActive
                          ? "bg-[#1B263B]/92 text-[#F4F1DE] shadow-[inset_0_0_0_1px_rgba(212,196,168,0.28)]"
                          : "text-[#C4CAD4] hover:translate-x-0.5 hover:bg-[#1B263B]/55 hover:text-[#F4F1DE]"
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="appshell-sidebar-active"
                          aria-hidden="true"
                          transition={{
                            duration: 0.22,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-4 w-[3px] shrink-0 rounded-full bg-[#D4C4A8]"
                        />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-[#D4C4A8]" : "text-current"
                        )}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </Link>
                  </motion.div>
                );
              })}
            </nav>

            {/* Rich Middle Sidebar Stack */}
            <div className="mt-auto space-y-3 px-3.5 pb-4">
              {sidebarWidget}

              {/* Quick Launch & Live Engine Health */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.32,
                  delay: 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="space-y-2.5 rounded-[20px] border border-[#415A77]/30 bg-gradient-to-b from-[#1B263B]/85 to-[#0D1B2A]/92 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#8FA2B6]">
                    QUICK ACCESS
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#778D7A]/40 bg-[#162829] px-2 py-0.5 font-mono text-[9.5px] font-medium text-[#B8CCB9]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#778D7A]" />
                    READY
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Link
                    href="/workspace/new?example=clothing"
                    className="group flex items-center justify-between gap-2 rounded-xl bg-[#0D1B2A]/60 px-2.5 py-2 text-xs text-[#C4CAD4] transition-colors hover:bg-[#23324D] hover:text-[#D4C4A8]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Sparkles
                        className="h-3.5 w-3.5 shrink-0 text-[#D4C4A8]"
                        aria-hidden="true"
                      />
                      <span className="truncate">Try Clothing Sample</span>
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    href="/how-to-use"
                    className="group flex items-center justify-between gap-2 rounded-xl bg-[#0D1B2A]/60 px-2.5 py-2 text-xs text-[#C4CAD4] transition-colors hover:bg-[#23324D] hover:text-[#F4F1DE]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FileSpreadsheet
                        className="h-3.5 w-3.5 shrink-0 text-[#778D7A]"
                        aria-hidden="true"
                      />
                      <span className="truncate">5-Sheet .XLSX Specs</span>
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                <div className="space-y-1 border-t border-[#415A77]/28 pt-2 text-[10.5px] text-[#8FA2B6]">
                  <div className="flex items-center justify-between">
                    <span>Verification</span>
                    <span className="font-mono text-[#C4CAD4]">
                      Exact Offsets
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Isolation</span>
                    <span className="font-mono text-[#D4C4A8]">
                      Supabase RLS
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>

          {/* Account Card & Sign Out Footer */}
          <div className="shrink-0 space-y-2.5 border-t border-[#415A77]/28 p-3.5">
            <div className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-[#415A77]/28 bg-[#1B263B]/75 p-2.5">
              <div
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#23324D] font-sans text-xs font-semibold text-[#D4C4A8] ring-1 ring-[#D4C4A8]/40"
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-[#F4F1DE]">
                  {resolvedName}
                </p>
                {userEmail && (
                  <p className="truncate text-[11px] text-[#8FA2B6]">
                    {userEmail}
                  </p>
                )}
              </div>
            </div>
            <LogoutButton
              className={buttonVariants({
                variant: "outline",
                size: "compact",
                className:
                  "w-full justify-center rounded-full hover:border-[#C97B7B]/55",
              })}
            />
          </div>
        </aside>

        {/* Mobile Top Navigation Bar + Drawer */}
        <div className="sticky top-0 z-30 border-b border-[#415A77]/32 bg-[#0D1B2A]/92 backdrop-blur-md lg:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              <ReqwiseLogo href="/" size="sm" />
              {sidebarBadge && (
                <span className="shrink-0 whitespace-nowrap rounded-full border border-[#D4C4A8]/28 bg-[#D4C4A8]/12 px-2 py-0.5 font-mono text-[9.5px] font-medium tracking-[0.04em] text-[#D4C4A8]">
                  {sidebarBadge}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/workspace/new"
                className={buttonVariants({
                  variant: "primary",
                  size: "compact",
                  className: "rounded-full",
                })}
              >
                <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                New Analysis
              </Link>
              <button
                type="button"
                aria-expanded={mobileNavOpen}
                aria-label={
                  mobileNavOpen
                    ? "Close navigation menu"
                    : "Open navigation menu"
                }
                onClick={() => setMobileNavOpen((prev) => !prev)}
                className={buttonVariants({
                  variant: "secondary",
                  size: "icon",
                  className: "rounded-full",
                })}
              >
                {mobileNavOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileNavOpen && (
              <motion.nav
                aria-label="Mobile authenticated navigation"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden border-t border-[#415A77]/32 bg-[#0D1B2A]/96 px-4 py-3 sm:px-6"
              >
                <div className="flex flex-col gap-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.key;
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setMobileNavOpen(false)}
                        className={cn(
                          "inline-flex min-h-[40px] items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium",
                          isActive
                            ? "bg-[#1B263B] text-[#F4F1DE] ring-1 ring-[#D4C4A8]/25"
                            : "text-[#C4CAD4] hover:bg-[#1B263B]/60 hover:text-[#F4F1DE]"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive ? "text-[#D4C4A8]" : "text-current"
                          )}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                  <div className="mt-2 border-t border-[#415A77]/30 pt-3">
                    <LogoutButton
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                        className:
                          "w-full justify-center rounded-full hover:border-[#C97B7B]/55",
                      })}
                    />
                  </div>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </div>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="relative border-b border-[#415A77]/30 bg-[#0D1B2A]/78 py-3 backdrop-blur-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/35 to-transparent"
            />
            <div className="reqwise-container-app flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                {breadcrumb && (
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#C4CAD4]">
                    {breadcrumb}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-display text-[26px] font-normal leading-[1.14] tracking-[-0.02em] text-[#F4F1DE] sm:text-[32px]">
                    {headerTitle}
                  </h1>
                  {headerBadge}
                </div>
                {headerSubtitle && (
                  <p className="text-body-sm leading-[1.55] text-[#C4CAD4] sm:text-sm">
                    {headerSubtitle}
                  </p>
                )}
              </div>

              {headerActions && (
                <div className="flex flex-wrap items-center gap-2">
                  {headerActions}
                </div>
              )}
            </div>
          </header>

          <div className="flex-1">{children}</div>
        </div>
      </div>
    </MotionConfig>
  );
}
