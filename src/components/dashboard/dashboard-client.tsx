"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  Check,
  FolderOpen,
  LayoutDashboard,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import { formatUtcDateLabel } from "@/lib/formatters/date";
import type { DashboardProjectSummary } from "@/lib/supabase/projects";
import {
  deleteProjectViaApi,
  renameProjectViaApi,
} from "@/lib/workspace/project-api";

interface DashboardClientProps {
  fullName: string;
  email: string;
  initialProjects: DashboardProjectSummary[];
  initialError?: string | null;
}

export function DashboardClient({
  fullName,
  email,
  initialProjects,
  initialError = null,
}: DashboardClientProps) {
  const [projects, setProjects] =
    useState<DashboardProjectSummary[]>(initialProjects);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionError, setActionError] = useState<string | null>(initialError);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
      }
    }
    void refreshLatestProjects();
    return () => controller.abort();
  }, []);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => p.title.toLowerCase().includes(q));
  }, [projects, searchQuery]);

  const totalConfirmed = useMemo(
    () => projects.reduce((sum, p) => sum + p.counts.confirmed, 0),
    [projects]
  );
  const totalOpen = useMemo(
    () =>
      projects.reduce(
        (sum, p) => sum + p.counts.unclear + p.counts.missing,
        0
      ),
    [projects]
  );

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

  return (
    <div className="min-h-screen bg-[#080909] text-[#F4F4F5] lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop persistent sidebar */}
      <aside className="hidden flex-col justify-between border-r border-[#272B29] bg-[#0E1010] p-5 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <ReqwiseLogo href="/dashboard" size="sm" />
            <span className="rounded-full border border-[#272B29] bg-[#141616] px-2 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
              App
            </span>
          </div>

          <Link
            href="/workspace/new"
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full bg-[#16D364] px-4 py-2 text-xs font-semibold text-[#080909] shadow-lg shadow-[#16D364]/15 transition-colors hover:bg-[#12B956]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Analysis
          </Link>

          <nav aria-label="Dashboard navigation" className="space-y-1">
            <Link
              href="/dashboard"
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#16D364]/30 bg-[#075C32]/25 px-3 py-2 text-xs font-medium text-[#F4F4F5]"
            >
              <LayoutDashboard
                className="h-4 w-4 text-[#16D364]"
                aria-hidden="true"
              />
              Dashboard
            </Link>
            <Link
              href="/how-to-use"
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#272B29] hover:bg-[#141616] hover:text-[#F4F4F5]"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              How to Use
            </Link>
            <Link
              href="/settings"
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#272B29] hover:bg-[#141616] hover:text-[#F4F4F5]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              Settings
            </Link>
            <Link
              href="/privacy"
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#272B29] hover:bg-[#141616] hover:text-[#F4F4F5]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Privacy
            </Link>
          </nav>
        </div>

        <div className="space-y-3 border-t border-[#272B29] pt-4">
          <div className="min-w-0 rounded-xl border border-[#272B29] bg-[#141616] p-3">
            <p className="truncate text-xs font-medium text-[#F4F4F5]">
              {greetingName}
            </p>
            {email && (
              <p className="mt-0.5 truncate text-[11px] text-[#71717A]">
                {email}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between">
            <LogoutButton />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile header */}
        <header className="border-b border-[#272B29] bg-[#0E1010] lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              <ReqwiseLogo href="/dashboard" size="sm" />
              <span className="rounded-full border border-[#272B29] bg-[#141616] px-2 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
                Dashboard
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/workspace/new"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#16D364] px-3 py-1.5 text-xs font-semibold text-[#080909] hover:bg-[#12B956]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Analysis
              </Link>
              <button
                type="button"
                aria-expanded={mobileNavOpen}
                aria-label="Toggle dashboard navigation"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#272B29] bg-[#141616] text-[#F4F4F5]"
              >
                {mobileNavOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {mobileNavOpen && (
            <nav
              aria-label="Mobile dashboard navigation"
              className="space-y-2 border-t border-[#272B29] bg-[#080909] px-4 py-3 sm:px-6"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/how-to-use"
                  onClick={() => setMobileNavOpen(false)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  How to Use
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setMobileNavOpen(false)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#272B29] bg-[#141616] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  Settings
                </Link>
                <LogoutButton />
              </div>
            </nav>
          )}
        </header>

        <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-[#F4F4F5] sm:text-2xl">
                Welcome back, {greetingName}
              </h1>
              <p className="mt-0.5 text-xs text-[#A1A1AA] sm:text-sm">
                Manage your saved requirement analyses, project briefs, and open
                client clarifications.
              </p>
            </div>
            <Link
              href="/workspace/new"
              className="hidden min-h-[38px] items-center gap-1.5 rounded-full border border-[#272B29] bg-[#141616] px-4 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#16D364]/50 hover:text-[#16D364] lg:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Analyse New Request
            </Link>
          </div>

          {/* Real database-derived summary stats */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#272B29] bg-[#0E1010] p-4 sm:p-5">
              <p className="text-xs text-[#A1A1AA]">Saved Projects</p>
              <p className="mt-1.5 text-2xl font-semibold text-[#F4F4F5]">
                {projects.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[#16D364]/30 bg-[#0E1010] p-4 sm:p-5">
              <p className="text-xs text-[#16D364]">Confirmed Requirements</p>
              <p className="mt-1.5 text-2xl font-semibold text-[#F4F4F5]">
                {totalConfirmed}
              </p>
            </div>
            <div className="rounded-2xl border border-[#F5B942]/30 bg-[#0E1010] p-4 sm:p-5">
              <p className="text-xs text-[#F5B942]">
                Open Items (Unclear + Missing)
              </p>
              <p className="mt-1.5 text-2xl font-semibold text-[#F4F4F5]">
                {totalOpen}
              </p>
            </div>
          </div>

        {actionError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 px-4 py-3 text-xs text-[#F4F4F5]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-[#EF6464]" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Search bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved projects by title..."
              aria-label="Search saved projects"
              className="w-full rounded-lg border border-[#272B29] bg-[#141616] py-2 pr-3 pl-9 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#16D364] focus:outline-none"
            />
          </div>
          <p className="text-xs text-[#71717A]">
            Showing {filteredProjects.length} of {projects.length} projects
          </p>
        </div>

        {/* Project list / Empty / No search results */}
        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#272B29] bg-[#0E1010] p-8 text-center">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              No saved projects yet
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#A1A1AA]">
              Analyse a client request in the workspace and click Save Project
              to keep your verified requirements, brief, and checklist here.
            </p>
            <Link
              href="/workspace/new"
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#16D364] px-4 py-2 text-xs font-semibold text-[#080909] hover:bg-[#12B956]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Start New Analysis
            </Link>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-xl border border-[#272B29] bg-[#0E1010] p-6 text-center text-xs text-[#A1A1AA]">
            No projects match &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredProjects.map((project) => {
              const isRenaming = renamingId === project.id;
              const isConfirmingDelete = confirmDeleteId === project.id;
              const isBusy = busyId === project.id;

              return (
                <li
                  key={project.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#272B29] bg-[#0E1010] p-5"
                >
                  <div className="space-y-3">
                    {isRenaming ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={renameValue}
                          maxLength={120}
                          disabled={isBusy}
                          onChange={(e) => setRenameValue(e.target.value)}
                          aria-label="New project title"
                          className="min-w-0 flex-1 rounded-lg border border-[#16D364] bg-[#141616] px-3 py-1.5 text-sm text-[#F4F4F5] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void submitRename(project.id)}
                          aria-label="Save project name"
                          className="inline-flex items-center gap-1 rounded-md bg-[#16D364] px-2.5 py-1.5 text-xs font-semibold text-[#080909] disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Save
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setRenamingId(null)}
                          aria-label="Cancel rename"
                          className="rounded-md border border-[#272B29] p-1.5 text-[#A1A1AA] hover:text-[#F4F4F5]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-base font-semibold text-[#F4F4F5]">
                            {project.title}
                          </h2>
                          <p className="mt-0.5 text-[11px] text-[#71717A]">
                            Updated {formatUtcDateLabel(project.updatedAt)}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg border border-[#16D364]/30 bg-[#141616] px-2 py-2">
                        <span className="block text-[11px] text-[#16D364]">
                          Confirmed
                        </span>
                        <span className="font-semibold text-[#F4F4F5]">
                          {project.counts.confirmed}
                        </span>
                      </div>
                      <div className="rounded-lg border border-[#F5B942]/30 bg-[#141616] px-2 py-2">
                        <span className="block text-[11px] text-[#F5B942]">
                          Unclear
                        </span>
                        <span className="font-semibold text-[#F4F4F5]">
                          {project.counts.unclear}
                        </span>
                      </div>
                      <div className="rounded-lg border border-[#EF6464]/30 bg-[#141616] px-2 py-2">
                        <span className="block text-[11px] text-[#EF6464]">
                          Missing
                        </span>
                        <span className="font-semibold text-[#F4F4F5]">
                          {project.counts.missing}
                        </span>
                      </div>
                    </div>

                    {project.readiness && (
                      <div
                        data-testid={`dashboard-readiness-${project.id}`}
                        className="rounded-lg border border-[#272B29] bg-[#141616] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#A1A1AA]">
                            Readiness
                          </span>
                          <span className="font-semibold text-[#F4F4F5]">
                            {project.readiness.score} / 100 ·{" "}
                            {project.readiness.status}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#71717A]">
                          {project.readiness.criticalBlockerCount} critical
                          blocker
                          {project.readiness.criticalBlockerCount === 1
                            ? ""
                            : "s"}{" "}
                          · {project.readiness.openConflictCount} open conflict
                          {project.readiness.openConflictCount === 1 ? "" : "s"}
                        </p>
                      </div>
                    )}
                  </div>

                  {isConfirmingDelete ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 p-2.5 text-xs">
                      <span className="text-[#EF6464]">
                        Delete project permanently?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void confirmDelete(project.id)}
                          className="rounded bg-[#EF6464] px-2.5 py-1 font-semibold text-[#080909] disabled:opacity-50"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded px-2 py-1 text-[#A1A1AA] hover:text-[#F4F4F5]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#272B29] pt-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startRename(project)}
                          disabled={isBusy}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#272B29] bg-[#141616] px-2.5 py-1 text-xs text-[#A1A1AA] hover:text-[#F4F4F5]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(project.id)}
                          disabled={isBusy}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#272B29] bg-[#141616] px-2.5 py-1 text-xs text-[#A1A1AA] hover:border-[#EF6464]/50 hover:text-[#EF6464]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>

                      <Link
                        href={`/workspace/${project.id}`}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#16D364] px-4 py-1.5 text-xs font-semibold text-[#080909] hover:bg-[#12B956]"
                      >
                        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        Open Project
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        </main>
      </div>
    </div>
  );
}
