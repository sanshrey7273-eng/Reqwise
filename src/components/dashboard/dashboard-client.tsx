"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FolderOpen,
  HelpCircle,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import CountUp from "@/components/CountUp";
import { AppShell } from "@/components/layout/app-shell";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  MotionPageEntrance,
  MotionSectionReveal,
  MotionStaggerGroup,
  MotionStaggerItem,
} from "@/components/ui/motion-primitives";
import type { DashboardProjectSummary } from "@/lib/supabase/projects";
import { cn } from "@/lib/utils";
import {
  deleteProjectViaApi,
  renameProjectViaApi,
} from "@/lib/workspace/project-api";

type ScopeFilter = "all" | "needs-clarification" | "clear-scope";

interface DashboardClientProps {
  fullName: string;
  email: string;
  isJudgeDemo?: boolean;
  initialProjects: DashboardProjectSummary[];
  initialError?: string | null;
}

const UTC_SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return UTC_SHORT_DATE.format(date);
}

export function DashboardClient({
  fullName,
  email,
  isJudgeDemo = false,
  initialProjects,
  initialError = null,
}: DashboardClientProps) {
  const [projects, setProjects] =
    useState<DashboardProjectSummary[]>(initialProjects);
  const [isSyncing, setIsSyncing] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("all");
  const [actionError, setActionError] = useState<string | null>(initialError);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function refreshLatestProjects() {
      try {
        const res = await fetch("/api/projects", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          projects?: DashboardProjectSummary[];
        };
        if (Array.isArray(data.projects)) {
          setProjects(data.projects);
        }
      } catch {
        // Ignore abort/transient errors; initialProjects remains visible.
      } finally {
        if (!controller.signal.aborted) {
          setIsSyncing(false);
        }
      }
    }
    void refreshLatestProjects();
    return () => controller.abort();
  }, []);

  const stats = useMemo(() => {
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    for (const p of projects) {
      confirmed += p.counts.confirmed;
      unclear += p.counts.unclear;
      missing += p.counts.missing;
    }
    const total = confirmed + unclear + missing;
    const confirmedPct = total > 0 ? Math.round((confirmed / total) * 100) : 0;
    const unclearPct = total > 0 ? Math.round((unclear / total) * 100) : 0;
    const missingPct =
      total > 0 ? Math.max(0, 100 - confirmedPct - unclearPct) : 0;

    return {
      confirmed,
      unclear,
      missing,
      open: unclear + missing,
      total,
      confirmedPct,
      unclearPct,
      missingPct,
      avgPerProject:
        projects.length > 0 ? (total / projects.length).toFixed(1) : "0",
    };
  }, [projects]);

  const recentActivity = useMemo(() => {
    return [...projects]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )
      .slice(0, 4);
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (q && !p.title.toLowerCase().includes(q)) return false;
      const openCount = p.counts.unclear + p.counts.missing;
      if (scopeFilter === "needs-clarification" && openCount === 0) {
        return false;
      }
      if (scopeFilter === "clear-scope" && openCount > 0) {
        return false;
      }
      return true;
    });
  }, [projects, searchQuery, scopeFilter]);

  function startRename(project: DashboardProjectSummary) {
    setActionError(null);
    setRenamingId(project.id);
    setRenameValue(project.title);
  }

  async function submitRename(projectId: string) {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setActionError("Project title cannot be empty.");
      return;
    }

    setBusyId(projectId);
    setActionError(null);
    try {
      const res = await renameProjectViaApi(projectId, trimmed);
      if (!res.ok) {
        setActionError(res.message);
        return;
      }

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, title: res.project.title, updatedAt: res.project.updatedAt }
            : p
        )
      );
      setRenamingId(null);
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete(projectId: string) {
    setBusyId(projectId);
    setActionError(null);
    try {
      const res = await deleteProjectViaApi(projectId);
      if (!res.ok) {
        setActionError(res.message);
        return;
      }

      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  }

  const greetingName = fullName.trim() || email || "there";

  const sidebarPulseWidget = (
    <div className="space-y-2.5 rounded-[20px] bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/95 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
          SCOPE PULSE
        </span>
        <span className="font-mono text-[10.5px] font-semibold text-[#F4F1DE]">
          {stats.confirmedPct}% CLEAR
        </span>
      </div>

      <div
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full bg-[#091420]"
      >
        <motion.div
          initial={false}
          animate={{ width: `${stats.confirmedPct}%` }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full bg-gradient-to-r from-[#778D7A] to-[#D4C4A8]"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 pt-0.5 text-[11px]">
        <div className="rounded-xl bg-[#0D1B2A]/90 px-2.5 py-1.5">
          <span className="block text-[10px] text-[#8FA2B6]">Projects</span>
          <span className="font-mono font-semibold text-[#F4F1DE]">
            {projects.length}
          </span>
        </div>
        <div className="rounded-xl bg-[#0D1B2A]/90 px-2.5 py-1.5">
          <span className="block text-[10px] text-[#8FA2B6]">Open Items</span>
          <span className="font-mono font-semibold text-[#D4B483]">
            {stats.open}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <AppShell
      activeNav="dashboard"
      userDisplayName={greetingName}
      userEmail={email}
      sidebarBadge={isJudgeDemo ? "JUDGE DEMO" : "WORKSPACE"}
      sidebarWidget={sidebarPulseWidget}
      headerTitle={`Welcome back, ${greetingName}`}
      headerSubtitle="Track saved projects, review unclear wording, and jump straight into any project brief."
      headerBadge={
        isSyncing ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B263B]/90 px-3 py-1 font-mono text-[10.5px] text-[#D4C4A8]">
            <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
            SYNCING
          </span>
        ) : isJudgeDemo ? (
          <span
            data-testid="judge-session-badge"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C4A8]/40 bg-[#1B263B]/90 px-3 py-1 font-mono text-[10.5px] text-[#D4C4A8]"
          >
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            JUDGE DEMO
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1 font-mono text-[10.5px] text-[#C4CAD4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#778D7A]" />
            UP TO DATE
          </span>
        )
      }
      headerActions={
        <Link
          href="/workspace/new"
          className={buttonVariants({
            variant: "primary",
            size: "sm",
            className:
              "rounded-full shadow-[0_0_24px_-6px_rgba(212, 196, 168,0.45)]",
          })}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Analyse New Request
        </Link>
      }
    >
      <main className="reqwise-container-app space-y-5 py-6">
        <MotionPageEntrance className="space-y-5">
          {/* 1. Animated Bento Metrics Row */}
          <MotionStaggerGroup className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <MotionStaggerItem className="h-full">
              <InteractiveSpotlightCard
                spotlightColor="#D4C4A8"
                className="flex h-full flex-col justify-between gap-2.5 rounded-[24px] bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/94 p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                    SAVED PROJECTS
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D4C4A8]/15 text-[#D4C4A8]">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <p className="font-sans text-3xl font-bold text-[#F4F1DE] tabular-nums">
                  <CountUp
                    key={projects.length}
                    from={0}
                    to={projects.length}
                    duration={0.65}
                    trigger="load"
                  />
                </p>
                <p className="text-xs text-[#8FA2B6]">
                  Stored privately in your account
                </p>
              </InteractiveSpotlightCard>
            </MotionStaggerItem>

            <MotionStaggerItem className="h-full">
              <InteractiveSpotlightCard
                spotlightColor="#D4C4A8"
                className="flex h-full flex-col justify-between gap-2.5 rounded-[24px] border-[#778D7A]/25 bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/94 p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                    CONFIRMED CLAIMS
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#778D7A]/15 text-[#D4C4A8]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <p className="font-sans text-3xl font-bold text-[#F4F1DE] tabular-nums">
                    <CountUp
                      key={stats.confirmed}
                      from={0}
                      to={stats.confirmed}
                      duration={0.7}
                      trigger="load"
                    />
                  </p>
                  <span className="rounded-full bg-[#1B263B] px-2 py-0.5 font-mono text-[10px] text-[#D4C4A8]">
                    {stats.confirmedPct}%
                  </span>
                </div>
                <p className="text-xs text-[#8FA2B6]">
                  Verified against client quotes
                </p>
              </InteractiveSpotlightCard>
            </MotionStaggerItem>

            <MotionStaggerItem className="h-full">
              <InteractiveSpotlightCard
                spotlightColor="#D4B483"
                className="flex h-full flex-col justify-between gap-2.5 rounded-[24px] border-[#D4B483]/25 bg-gradient-to-br from-[#282520]/92 to-[#0D1B2A]/94 p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#D4B483]">
                    UNCLEAR PHRASES
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D4B483]/15 text-[#D4B483]">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <p className="font-sans text-3xl font-bold text-[#F4F1DE] tabular-nums">
                    <CountUp
                      key={stats.unclear}
                      from={0}
                      to={stats.unclear}
                      duration={0.7}
                      trigger="load"
                    />
                  </p>
                  <span className="rounded-full bg-[#282520] px-2 py-0.5 font-mono text-[10px] text-[#D4B483]">
                    {stats.unclearPct}%
                  </span>
                </div>
                <p className="text-xs text-[#8FA2B6]">
                  Flagged for client replies
                </p>
              </InteractiveSpotlightCard>
            </MotionStaggerItem>

            <MotionStaggerItem className="h-full">
              <InteractiveSpotlightCard
                spotlightColor="#C97B7B"
                className="flex h-full flex-col justify-between gap-2.5 rounded-[24px] border-[#C97B7B]/25 bg-gradient-to-br from-[#2A1C24]/92 to-[#0D1B2A]/94 p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#C97B7B]">
                    MISSING DECISIONS
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#C97B7B]/15 text-[#C97B7B]">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <p className="font-sans text-3xl font-bold text-[#F4F1DE] tabular-nums">
                    <CountUp
                      key={stats.missing}
                      from={0}
                      to={stats.missing}
                      duration={0.7}
                      trigger="load"
                    />
                  </p>
                  <span className="rounded-full bg-[#2A1C24] px-2 py-0.5 font-mono text-[10px] text-[#C97B7B]">
                    {stats.missingPct}%
                  </span>
                </div>
                <p className="text-xs text-[#8FA2B6]">
                  Omitted items to confirm
                </p>
              </InteractiveSpotlightCard>
            </MotionStaggerItem>
          </MotionStaggerGroup>

          {/* 2. Clarity Overview & Activity Feed Bento */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-between gap-4 rounded-[26px] bg-gradient-to-br from-[#1B263B]/90 to-[#0D1B2A]/94 p-5 shadow-[0_20px_50px_-26px_rgba(5, 11, 20,0.88)] backdrop-blur-xl lg:col-span-7">
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                      PORTFOLIO CLARITY
                    </span>
                    <ScrollReveal
                      as="h2"
                      mode="enter"
                      splitBy="words"
                      effect="fade"
                      stagger={0.02}
                      duration={0.35}
                      baseOpacity={0.25}
                      baseRotation={0}
                      enableBlur={false}
                      containerClassName="mt-1"
                      textClassName="font-editorial text-headline-sm font-bold text-[#F4F1DE]"
                    >
                      Requirement Status Distribution
                    </ScrollReveal>
                  </div>
                  <span className="rounded-full bg-[#091420] px-3 py-1 font-mono text-xs text-[#D4C4A8] tabular-nums">
                    {stats.total} total extracted
                  </span>
                </div>

                {/* Animated Multi-Segment Distribution Bar */}
                <div
                  aria-label="Requirement classification breakdown"
                  className="flex h-3 w-full overflow-hidden rounded-full bg-[#091420] p-0.5"
                >
                  {stats.total > 0 ? (
                    <>
                      {stats.confirmed > 0 && (
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${(stats.confirmed / stats.total) * 100}%`,
                          }}
                          transition={{
                            duration: 0.5,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-full rounded-l-full bg-[#778D7A]"
                          title={`Confirmed: ${stats.confirmed}`}
                        />
                      )}
                      {stats.unclear > 0 && (
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${(stats.unclear / stats.total) * 100}%`,
                          }}
                          transition={{
                            duration: 0.5,
                            delay: 0.08,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-full bg-[#D4B483]"
                          title={`Unclear: ${stats.unclear}`}
                        />
                      )}
                      {stats.missing > 0 && (
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${(stats.missing / stats.total) * 100}%`,
                          }}
                          transition={{
                            duration: 0.5,
                            delay: 0.14,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-full rounded-r-full bg-[#C97B7B]"
                          title={`Missing: ${stats.missing}`}
                        />
                      )}
                    </>
                  ) : (
                    <div className="h-full w-full rounded-full bg-[#23324D]" />
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  <div className="rounded-2xl bg-[#0D1B2A]/90 px-3 py-2">
                    <span className="text-[10.5px] text-[#8FA2B6]">
                      Scope Clarity
                    </span>
                    <p className="font-mono text-sm font-semibold text-[#D4C4A8]">
                      {stats.confirmedPct}% verified
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#0D1B2A]/90 px-3 py-2">
                    <span className="text-[10.5px] text-[#8FA2B6]">
                      Avg Per Project
                    </span>
                    <p className="font-mono text-sm font-semibold text-[#F4F1DE]">
                      {stats.avgPerProject} items
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#0D1B2A]/90 px-3 py-2">
                    <span className="text-[10.5px] text-[#8FA2B6]">
                      Needs Reply
                    </span>
                    <p className="font-mono text-sm font-semibold text-[#D4B483]">
                      {stats.open} questions
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[#415A77]/36 pt-3.5">
                <Link
                  href="/workspace/new"
                  className={buttonVariants({
                    variant: "secondary",
                    size: "compact",
                    className: "rounded-full",
                  })}
                >
                  <Sparkles
                    className="h-3.5 w-3.5 text-[#D4C4A8]"
                    aria-hidden="true"
                  />
                  New Analysis
                </Link>
                <Link
                  href="/workspace/new?example=clothing"
                  className={buttonVariants({
                    variant: "outline-accent",
                    size: "compact",
                    className: "rounded-full",
                  })}
                >
                  Load Clothing Example
                </Link>
                <Link
                  href="/how-to-use"
                  className={buttonVariants({
                    variant: "outline",
                    size: "compact",
                    className: "rounded-full",
                  })}
                >
                  <BookOpen
                    className="h-3.5 w-3.5 text-[#D4C4A8]"
                    aria-hidden="true"
                  />
                  Workflow Guide
                </Link>
                <Link
                  href="/settings"
                  className={buttonVariants({
                    variant: "ghost",
                    size: "compact",
                    className: "rounded-full",
                  })}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Account &amp; Password
                </Link>
              </div>
            </div>

            {/* Recent Activity Timeline */}
            <div className="flex flex-col justify-between rounded-[26px] bg-gradient-to-br from-[#1B263B]/90 to-[#0D1B2A]/94 p-5 shadow-[0_20px_50px_-26px_rgba(5, 11, 20,0.88)] backdrop-blur-xl lg:col-span-5">
              <div>
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                      RECENT ACTIVITY
                    </span>
                    <ScrollReveal
                      as="h2"
                      mode="enter"
                      splitBy="words"
                      effect="fade"
                      stagger={0.02}
                      duration={0.35}
                      baseOpacity={0.25}
                      baseRotation={0}
                      enableBlur={false}
                      containerClassName="mt-1"
                      textClassName="font-editorial text-headline-sm font-bold text-[#F4F1DE]"
                    >
                      Latest Saved Updates
                    </ScrollReveal>
                  </div>
                  <Clock
                    className="h-4 w-4 text-[#8FA2B6]"
                    aria-hidden="true"
                  />
                </div>

                {recentActivity.length === 0 ? (
                  <p className="rounded-2xl bg-[#0D1B2A]/85 p-4 text-xs leading-relaxed text-[#C4CAD4]">
                    No project updates yet. Analyses you save in the workspace
                    will appear here in order.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {recentActivity.map((item) => {
                      const openCount = item.counts.unclear + item.counts.missing;
                      return (
                        <li key={item.id}>
                          <Link
                            href={`/workspace/${item.id}`}
                            className="group flex items-center justify-between gap-3 rounded-2xl bg-[#0D1B2A]/88 px-3.5 py-2.5 text-xs transition-all hover:bg-[#1B263B]/80"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "h-2 w-2 shrink-0 rounded-full",
                                  openCount > 0
                                    ? "bg-[#D4B483]"
                                    : "bg-[#778D7A]"
                                )}
                              />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-[#F4F1DE] group-hover:text-[#D4C4A8]">
                                  {item.title}
                                </p>
                                <p className="mt-0.5 font-mono text-[10.5px] text-[#8FA2B6]">
                                  Saved {formatShortDate(item.updatedAt)} ·{" "}
                                  {item.counts.confirmed} clear / {openCount}{" "}
                                  open
                                </p>
                              </div>
                            </div>
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0 text-[#8FA2B6] transition-transform group-hover:translate-x-0.5 group-hover:text-[#D4C4A8]"
                              aria-hidden="true"
                            />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#415A77]/36 pt-3 text-[11px] text-[#8FA2B6]">
                <span>PostgreSQL RLS protected</span>
                <span className="font-mono text-[#D4C4A8]">AUTO-INDEXED</span>
              </div>
            </div>
          </div>
        </MotionPageEntrance>

        {actionError && <Alert variant="error">{actionError}</Alert>}

        {/* 3. Scroll-Revealed Search Toolbar + Projects Grid */}
        <MotionSectionReveal className="space-y-4">
          <div className="flex flex-col gap-3 rounded-[24px] bg-[#1B263B]/88 px-4 py-3 backdrop-blur-md md:flex-row md:items-center md:justify-between xl:rounded-full">
            <div className="relative w-full md:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8FA2B6]"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved projects by title..."
                aria-label="Search saved projects"
                className="rounded-full border-[#415A77]/36 bg-[#0D1B2A]/90 py-1.5 pl-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: `All (${projects.length})` },
                  {
                    id: "needs-clarification",
                    label: "Needs Clarification",
                  },
                  { id: "clear-scope", label: "All Open Resolved" },
                ] as const
              ).map((chip) => {
                const active = scopeFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setScopeFilter(chip.id)}
                    className={cn(
                      "cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition-colors",
                      active
                        ? "bg-[#1B263B] text-[#D4C4A8] shadow-[inset_0_0_0_1px_rgba(212, 196, 168,0.45)]"
                        : "bg-white/[0.04] text-[#C4CAD4] hover:text-[#F4F1DE]"
                    )}
                  >
                    {chip.label}
                  </button>
                );
              })}
              <span className="ml-1.5 font-mono text-xs text-[#8FA2B6] tabular-nums">
                {filteredProjects.length}/{projects.length}
              </span>
            </div>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-[26px] border border-dashed border-[#415A77]/36 bg-[#0D1B2A]/90 p-8 text-center">
              <span className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#1B263B] text-[#D4C4A8]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="font-editorial text-base font-bold text-[#F4F1DE]">
                No saved projects yet
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#C4CAD4]">
                Analyse a client request in the workspace and click Save Project
                to keep verified requirements, briefs, and open questions here.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/workspace/new"
                  className={buttonVariants({
                    variant: "primary",
                    size: "sm",
                    className: "rounded-full",
                  })}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Start New Analysis
                </Link>
                <Link
                  href="/workspace/new?example=clothing"
                  className={buttonVariants({
                    variant: "secondary",
                    size: "sm",
                    className: "rounded-full",
                  })}
                >
                  Try Built-In Example
                </Link>
              </div>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="rounded-[24px] bg-[#1B263B]/90 p-6 text-center text-xs text-[#C4CAD4]">
              No projects match your current filter or search{" "}
              {searchQuery ? `("${searchQuery}")` : ""}.
            </div>
          ) : (
            <MotionStaggerGroup className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredProjects.map((project) => {
                const isRenaming = renamingId === project.id;
                const isConfirmingDelete = confirmDeleteId === project.id;
                const isBusy = busyId === project.id;
                const openItems =
                  project.counts.unclear + project.counts.missing;
                const totalItems =
                  project.counts.confirmed +
                  project.counts.unclear +
                  project.counts.missing;

                return (
                  <MotionStaggerItem key={project.id} className="h-full">
                    <InteractiveSpotlightCard
                      spotlightColor={openItems > 0 ? "#D4B483" : "#778D7A"}
                      intensity={0.18}
                      borderGlow={0.72}
                      className="flex h-full flex-col justify-between gap-4 rounded-[26px] bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/95 p-5"
                    >
                      <div className="space-y-3">
                        {isRenaming ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              type="text"
                              value={renameValue}
                              maxLength={120}
                              disabled={isBusy}
                              onChange={(e) => setRenameValue(e.target.value)}
                              aria-label="New project title"
                              className="min-w-0 flex-1 rounded-full py-1.5 text-xs"
                            />
                            <Button
                              type="button"
                              variant="primary"
                              size="compact"
                              disabled={isBusy}
                              onClick={() => void submitRename(project.id)}
                              aria-label="Save project name"
                              className="rounded-full"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="compact"
                              disabled={isBusy}
                              onClick={() => setRenamingId(null)}
                              aria-label="Cancel rename"
                              className="rounded-full"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="truncate font-editorial text-base font-bold text-[#F4F1DE]">
                                {project.title}
                              </h3>
                              <p className="mt-0.5 font-mono text-[11px] text-[#8FA2B6]">
                                Updated {formatShortDate(project.updatedAt)}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-semibold",
                                openItems > 0
                                  ? "bg-[#282520] text-[#F4ECD8]"
                                  : "bg-[#162829] text-[#E3ECE4]"
                              )}
                            >
                              {openItems > 0
                                ? `${openItems} open`
                                : "Verified scope"}
                            </span>
                          </div>
                        )}

                        {totalItems > 0 && (
                          <div
                            aria-hidden="true"
                            className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#091420]"
                          >
                            {project.counts.confirmed > 0 && (
                              <div
                                style={{
                                  width: `${(project.counts.confirmed / totalItems) * 100}%`,
                                }}
                                className="h-full bg-[#778D7A]"
                              />
                            )}
                            {project.counts.unclear > 0 && (
                              <div
                                style={{
                                  width: `${(project.counts.unclear / totalItems) * 100}%`,
                                }}
                                className="h-full bg-[#D4B483]"
                              />
                            )}
                            {project.counts.missing > 0 && (
                              <div
                                style={{
                                  width: `${(project.counts.missing / totalItems) * 100}%`,
                                }}
                                className="h-full bg-[#C97B7B]"
                              />
                            )}
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="rounded-2xl bg-[#0D1B2A]/92 px-2 py-2">
                            <span className="block text-[10.5px] text-[#D4C4A8]">
                              Confirmed
                            </span>
                            <span className="font-mono font-semibold text-[#F4F1DE] tabular-nums">
                              {project.counts.confirmed}
                            </span>
                          </div>
                          <div className="rounded-2xl bg-[#0D1B2A]/92 px-2 py-2">
                            <span className="block text-[10.5px] text-[#D4B483]">
                              Unclear
                            </span>
                            <span className="font-mono font-semibold text-[#F4F1DE] tabular-nums">
                              {project.counts.unclear}
                            </span>
                          </div>
                          <div className="rounded-2xl bg-[#0D1B2A]/92 px-2 py-2">
                            <span className="block text-[10.5px] text-[#C97B7B]">
                              Missing
                            </span>
                            <span className="font-mono font-semibold text-[#F4F1DE] tabular-nums">
                              {project.counts.missing}
                            </span>
                          </div>
                        </div>

                        {project.readiness && (
                          <div
                            data-testid={`dashboard-readiness-${project.id}`}
                            className="rounded-2xl border border-[#415A77]/36 bg-[#0D1B2A]/92 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-[#C4CAD4]">
                                Readiness
                              </span>
                              <span className="font-mono text-[11px] font-semibold text-[#F4F1DE]">
                                <span className="text-[#D4C4A8]">
                                  {project.readiness.score} / 100
                                </span>{" "}
                                · {project.readiness.status}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#8FA2B6]">
                              {project.readiness.criticalBlockerCount} critical
                              blocker
                              {project.readiness.criticalBlockerCount === 1
                                ? ""
                                : "s"}{" "}
                              · {project.readiness.openConflictCount} open
                              conflict
                              {project.readiness.openConflictCount === 1
                                ? ""
                                : "s"}
                            </p>
                          </div>
                        )}
                      </div>

                      {isConfirmingDelete ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#2A1C24]/80 p-2.5 text-xs">
                          <span className="text-[#F6DDDD]">
                            Delete project permanently?
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="destructive"
                              size="compact"
                              disabled={isBusy}
                              onClick={() => void confirmDelete(project.id)}
                              className="rounded-full"
                            >
                              Confirm Delete
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="compact"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#415A77]/36 pt-3">
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              size="compact"
                              onClick={() => startRename(project)}
                              disabled={isBusy}
                              className="rounded-full"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Rename
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="compact"
                              onClick={() => setConfirmDeleteId(project.id)}
                              disabled={isBusy}
                              className="rounded-full hover:text-[#C97B7B]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              Delete
                            </Button>
                          </div>

                          <Link
                            href={`/workspace/${project.id}`}
                            className={buttonVariants({
                              variant: "primary",
                              size: "compact",
                              className: "rounded-full",
                            })}
                          >
                            <FolderOpen
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Open Project
                          </Link>
                        </div>
                      )}
                    </InteractiveSpotlightCard>
                  </MotionStaggerItem>
                );
              })}

              {/* Starter Template Tile when there is an odd number of projects so the 2-col row stays balanced */}
              {filteredProjects.length % 2 === 1 && (
                <MotionStaggerItem className="h-full">
                  <div className="flex h-full flex-col justify-between gap-4 rounded-[26px] border border-dashed border-[#778D7A]/25 bg-gradient-to-br from-[#1B263B]/82 to-[#0D1B2A]/90 p-5">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B263B] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D4C4A8]">
                        QUICK START TEMPLATE
                      </span>
                      <h3 className="mt-2.5 font-editorial text-base font-bold text-[#F4F1DE]">
                        Start Another Client Scope Check
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#C4CAD4]">
                        Paste a fresh client email or launch our sample request
                        to extract verified requirements and export a 5-sheet
                        Excel clarification workbook.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-[#415A77]/36 pt-3">
                      <Link
                        href="/workspace/new"
                        className={buttonVariants({
                          variant: "primary",
                          size: "compact",
                          className: "rounded-full",
                        })}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        New Workspace
                      </Link>
                      <Link
                        href="/workspace/new?example=clothing"
                        className={buttonVariants({
                          variant: "outline-accent",
                          size: "compact",
                          className: "rounded-full",
                        })}
                      >
                        Try Sample Request
                      </Link>
                    </div>
                  </div>
                </MotionStaggerItem>
              )}
            </MotionStaggerGroup>
          )}
        </MotionSectionReveal>

        {/* 4. Scroll-Animated Output & Workflow Capabilities Footer Bento */}
        <MotionSectionReveal className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <InteractiveSpotlightCard
            spotlightColor="#D4C4A8"
            className="rounded-[24px] bg-[#1B263B]/88 p-5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1B263B] text-[#D4C4A8]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="mt-3 font-editorial text-sm font-bold text-[#F4F1DE]">
              Source-Grounded Quotes
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#C4CAD4]">
              Every confirmed requirement links directly to exact character
              offsets in the untouched client message.
            </p>
          </InteractiveSpotlightCard>

          <InteractiveSpotlightCard
            spotlightColor="#D4B483"
            className="rounded-[24px] bg-[#1B263B]/88 p-5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#282520] text-[#D4B483]">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="mt-3 font-editorial text-sm font-bold text-[#F4F1DE]">
              Clarification Before Coding
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#C4CAD4]">
              Vague wording and omitted details stay clearly marked until your
              client confirms them.
            </p>
          </InteractiveSpotlightCard>

          <InteractiveSpotlightCard
            spotlightColor="#D4C4A8"
            className="rounded-[24px] bg-[#1B263B]/88 p-5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#282520] text-[#D4C4A8]">
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="mt-3 font-editorial text-sm font-bold text-[#F4F1DE]">
              5-Sheet Client Workbook
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#C4CAD4]">
              Export clarifications, 11 brief sections, deliverables, and exact
              evidence offsets into .XLSX anytime.
            </p>
          </InteractiveSpotlightCard>
        </MotionSectionReveal>
      </main>
    </AppShell>
  );
}
