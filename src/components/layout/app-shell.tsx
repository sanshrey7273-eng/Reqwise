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
      <div className="flex min-h-screen flex-col bg-transparent text-[#F1F5F2] lg:flex-row">
        {/* Desktop Persistent 264px Animated Control Sidebar */}
        <aside className="relative hidden w-[264px] shrink-0 flex-col justify-between border-r border-white/[0.075] bg-[#070B0A]/92 backdrop-blur-xl lg:sticky lg:top-0 lg:flex lg:h-screen">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#36E6A0]/40 to-transparent"
          />

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            {/* Brand Header */}
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.07] px-5">
              <ReqwiseLogo href="/" size="sm" showUnderline />
              {sidebarBadge && (
                <span className="rounded-full bg-[#D5C6A1]/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.05em] text-[#D5C6A1]">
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
                    "w-full justify-center rounded-full shadow-[0_0_24px_-6px_rgba(54,230,160,0.45)]",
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
              <span className="px-2.5 pb-1 font-mono text-[10px] font-semibold tracking-[0.08em] text-[#6E7B74]">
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
                        "relative flex min-h-[38px] items-center gap-3 rounded-2xl px-3 py-2 text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36E6A0]",
                        isActive
                          ? "bg-[#10221A]/90 text-[#F1F5F2] shadow-[inset_0_0_0_1px_rgba(54,230,160,0.28)]"
                          : "text-[#9AA69F] hover:translate-x-0.5 hover:bg-white/[0.04] hover:text-[#F1F5F2]"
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
                          className="h-4 w-[3px] shrink-0 rounded-full bg-[#36E6A0]"
                        />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-[#36E6A0]" : "text-current"
                        )}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </Link>
                  </motion.div>
                );
              })}
            </nav>

            {/* Rich Middle Sidebar Stack — Fills empty space cleanly */}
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
                className="space-y-2.5 rounded-[20px] bg-gradient-to-b from-[#0E1814]/90 to-[#090D0B]/92 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#8E9B94]">
                    QUICK ACCESS
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#10221A] px-2 py-0.5 font-mono text-[9.5px] font-medium text-[#36E6A0]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#36E6A0]" />
                    READY
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Link
                    href="/workspace/new?example=clothing"
                    className="group flex items-center justify-between gap-2 rounded-xl bg-white/[0.035] px-2.5 py-2 text-xs text-[#D3DDD7] transition-colors hover:bg-[#10221A] hover:text-[#36E6A0]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Sparkles
                        className="h-3.5 w-3.5 shrink-0 text-[#36E6A0]"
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
                    className="group flex items-center justify-between gap-2 rounded-xl bg-white/[0.035] px-2.5 py-2 text-xs text-[#D3DDD7] transition-colors hover:bg-white/[0.07] hover:text-[#F1F5F2]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FileSpreadsheet
                        className="h-3.5 w-3.5 shrink-0 text-[#D5C6A1]"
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

                <div className="space-y-1 border-t border-white/[0.06] pt-2 text-[10.5px] text-[#7D8C84]">
                  <div className="flex items-center justify-between">
                    <span>Verification</span>
                    <span className="font-mono text-[#A9B7AF]">
                      Exact Offsets
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Isolation</span>
                    <span className="font-mono text-[#36E6A0]">
                      Supabase RLS
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>

          {/* Account Card & Sign Out Footer */}
          <div className="shrink-0 space-y-2.5 border-t border-white/[0.07] p-3.5">
            <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-[#0D1311]/92 p-2.5">
              <div
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#10221A] font-sans text-xs font-semibold text-[#36E6A0] ring-1 ring-[#36E6A0]/35"
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-[#F1F5F2]">
                  {resolvedName}
                </p>
                {userEmail && (
                  <p className="truncate text-[11px] text-[#7D8C84]">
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
                  "w-full justify-center rounded-full hover:border-[#EF6464]/50",
              })}
            />
          </div>
        </aside>

        {/* Mobile Top Navigation Bar + Drawer */}
        <div className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#080B0A]/90 backdrop-blur-md lg:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              <ReqwiseLogo href="/" size="sm" />
              {sidebarBadge && (
                <span className="rounded-full bg-[#D5C6A1]/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.04em] text-[#D5C6A1]">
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
                className="overflow-hidden border-t border-white/[0.08] bg-[#080B0A]/96 px-4 py-3 sm:px-6"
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
                            ? "bg-[#10221A] text-[#F1F5F2]"
                            : "text-[#9AA69F] hover:bg-white/[0.05] hover:text-[#F1F5F2]"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive ? "text-[#36E6A0]" : "text-current"
                          )}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                  <div className="mt-2 border-t border-white/[0.08] pt-3">
                    <LogoutButton
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                        className:
                          "w-full justify-center rounded-full hover:border-[#EF6464]/50",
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
          <header className="relative border-b border-white/[0.07] bg-[#070B0A]/80 py-3 backdrop-blur-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#36E6A0]/35 to-transparent"
            />
            <div className="reqwise-container-app flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                {breadcrumb && (
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#9AA69F]">
                    {breadcrumb}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-display text-[26px] font-normal leading-[1.14] tracking-[-0.02em] text-[#F1F5F2] sm:text-[32px]">
                    {headerTitle}
                  </h1>
                  {headerBadge}
                </div>
                {headerSubtitle && (
                  <p className="text-body-sm leading-[1.55] text-[#9AA69F] sm:text-sm">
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
