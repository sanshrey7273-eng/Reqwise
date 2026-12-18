"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FileCheck2,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
} from "lucide-react";
import { motion } from "motion/react";
import { AppShell } from "@/components/layout/app-shell";
import ScrollReveal from "@/components/react-bits/ScrollReveal";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  MotionPageEntrance,
  MotionSectionReveal,
} from "@/components/ui/motion-primitives";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { DEFAULT_MAX_REQUEST_CHARS } from "@/lib/validation/analysis-schema";

interface SettingsClientProps {
  initialFullName: string;
  email: string;
  createdAt: string;
  isJudgeDemo?: boolean;
}

const UTC_CREATED_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatAccountDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return UTC_CREATED_DATE.format(date);
}

function getInitials(name: string, email: string): string {
  const src = name.trim() || email.trim() || "U";
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export function SettingsClient({
  initialFullName,
  email,
  createdAt,
  isJudgeDemo = false,
}: SettingsClientProps) {
  const [fullName, setFullName] = useState(initialFullName);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileMessage(null);
    setProfileError(null);

    if (isJudgeDemo) {
      setProfileError(
        "The shared Judge Demo profile is locked so every reviewer has a consistent sign-in experience."
      );
      return;
    }

    const trimmed = fullName.trim();
    if (!trimmed) {
      setProfileError("Full name is required.");
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        fullName?: string;
        error?: string;
      };
      if (!res.ok) {
        setProfileError(data.error || "Unable to update profile.");
        return;
      }
      setFullName(data.fullName ?? trimmed);
      setProfileMessage("Profile updated.");
    } catch {
      setProfileError("Network error while updating profile.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMessage(null);
    setPasswordError(null);

    if (isJudgeDemo) {
      setPasswordError(
        "Changing the shared Judge Demo password is disabled so all judges can sign in."
      );
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordError(
          error.message || "Unable to update password. Please try again."
        );
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password updated successfully.");
    } catch {
      setPasswordError("Unable to update password right now.");
    } finally {
      setIsUpdatingPassword(false);
    }
  }

  const displayName = fullName.trim() || email || "Account";
  const initials = getInitials(displayName, email);
  const formattedCreatedDate = formatAccountDate(createdAt);

  const hasMinLength = newPassword.length >= 8;
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const strengthScore =
    newPassword.length === 0
      ? 0
      : newPassword.length < 6
        ? 1
        : newPassword.length < 10
          ? 2
          : 3;

  const sidebarSecurityWidget = (
    <div className="space-y-2 rounded-[20px] bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/95 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
          SECURITY GUARD
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#1B263B] px-2 py-0.5 font-mono text-[9.5px] text-[#D4C4A8]">
          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
          TLS
        </span>
      </div>
      <div className="space-y-1 text-[11px]">
        <a
          href="#profile-section"
          className="flex items-center justify-between rounded-xl bg-[#0D1B2A]/88 px-2.5 py-1.5 text-[#F4F1DE] transition-colors hover:bg-white/[0.06] hover:text-[#D4C4A8]"
        >
          <span>Profile Identity</span>
          <span className="font-mono text-[10px] text-[#D4C4A8]">01</span>
        </a>
        <a
          href="#password-section"
          className="flex items-center justify-between rounded-xl bg-[#0D1B2A]/88 px-2.5 py-1.5 text-[#F4F1DE] transition-colors hover:bg-white/[0.06] hover:text-[#D4C4A8]"
        >
          <span>Password Update</span>
          <span className="font-mono text-[10px] text-[#D4C4A8]">02</span>
        </a>
        <a
          href="#storage-section"
          className="flex items-center justify-between rounded-xl bg-[#0D1B2A]/88 px-2.5 py-1.5 text-[#F4F1DE] transition-colors hover:bg-white/[0.06] hover:text-[#D4C4A8]"
        >
          <span>Storage &amp; RLS</span>
          <span className="font-mono text-[10px] text-[#8FA2B6]">03</span>
        </a>
      </div>
    </div>
  );

  return (
    <AppShell
      activeNav="settings"
      userDisplayName={displayName}
      userEmail={email}
      sidebarBadge={isJudgeDemo ? "JUDGE DEMO" : "ACCOUNT"}
      sidebarWidget={sidebarSecurityWidget}
      headerTitle="Account Settings"
      headerSubtitle="Manage your profile identity, password credentials, and review how saved project data stays isolated."
      headerBadge={
        isJudgeDemo ? (
          <span
            data-testid="settings-judge-badge"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C4A8]/40 bg-[#1B263B]/90 px-3 py-1 font-mono text-[10.5px] font-medium text-[#D4C4A8]"
          >
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            JUDGE DEMO
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B263B]/90 px-3 py-1 font-mono text-[10.5px] font-medium text-[#D4C4A8]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#778D7A]" />
            ACTIVE SESSION
          </span>
        )
      }
      headerActions={
        <Link
          href="/dashboard"
          className={buttonVariants({
            variant: "secondary",
            size: "compact",
            className: "rounded-full px-3.5",
          })}
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Dashboard
        </Link>
      }
    >
      <main className="reqwise-container-app py-4">
        {/* Disciplined 3-Row Equal-Height Bento Grid (Zero ragged bottoms or wasted vertical space) */}
        <MotionPageEntrance className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:items-stretch">
          {/* ROW 1 — Left: Profile Details | Right: Account Access Summary */}
          <div className="lg:col-span-7">
            <InteractiveSpotlightCard
              id="profile-section"
              spotlightColor="#D4C4A8"
              intensity={0.18}
              borderGlow={0.75}
              className="flex h-full scroll-mt-20 flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#1B263B]/94 via-[#142234]/95 to-[#0D1B2A]/96 p-4.5 shadow-[0_18px_46px_-26px_rgba(5, 11, 20,0.9)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#415A77]/36 pb-3">
                <div className="flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D4C4A8]/25 to-[#1B263B] font-sans text-xs font-bold text-[#D4C4A8] ring-1 ring-[#D4C4A8]/45"
                  >
                    {initials}
                  </div>
                  <div>
                    <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                      01 · IDENTITY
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
                      textClassName="font-editorial text-[17px] font-bold leading-snug text-[#F4F1DE]"
                    >
                      Profile Details
                    </ScrollReveal>
                  </div>
                </div>

                <span className="rounded-full bg-[#162829] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#E3ECE4]">
                  VERIFIED ACCOUNT
                </span>
              </div>

              <form onSubmit={handleProfileSubmit} className="mt-3 space-y-3">
                {isJudgeDemo && (
                  <Alert variant="info" className="rounded-2xl py-2 text-xs">
                    Judge Demo account identity is locked to keep demo access
                    reliable. You can create, edit, and export demo projects in
                    your workspace.
                  </Alert>
                )}
                {profileError && (
                  <Alert variant="error" className="rounded-2xl py-2">
                    {profileError}
                  </Alert>
                )}
                {profileMessage && (
                  <Alert variant="success" className="rounded-2xl py-2">
                    {profileMessage}
                  </Alert>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="settings-name"
                      className="flex items-center gap-1.5 text-xs font-medium text-[#C4CAD4]"
                    >
                      <User
                        className="h-3 w-3 text-[#D4C4A8]"
                        aria-hidden="true"
                      />
                      Full Name
                    </label>
                    <Input
                      id="settings-name"
                      type="text"
                      maxLength={100}
                      value={fullName}
                      disabled={isSavingProfile || isJudgeDemo}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 rounded-2xl border-[#415A77]/36 bg-[#0D1B2A]/92 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-email"
                      className="flex items-center gap-1.5 text-xs font-medium text-[#C4CAD4]"
                    >
                      <Mail
                        className="h-3 w-3 text-[#D4C4A8]"
                        aria-hidden="true"
                      />
                      Email Address
                    </label>
                    <Input
                      id="settings-email"
                      type="email"
                      readOnly
                      value={email}
                      className="mt-1 cursor-not-allowed rounded-2xl border-[#415A77]/36 bg-[#0D1B2A]/65 py-1.5 text-xs text-[#8FA2B6]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#415A77]/36 pt-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8FA2B6]">
                    <span className="rounded-full bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px]">
                      Member since {formattedCreatedDate}
                    </span>
                    <span className="hidden text-[#8FA2B6] sm:inline">
                      Email managed via auth
                    </span>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="compact"
                    isLoading={isSavingProfile}
                    disabled={isSavingProfile || isJudgeDemo}
                    loadingText="Saving..."
                    className="rounded-full px-5 shadow-[0_0_20px_-6px_rgba(212, 196, 168,0.45)]"
                  >
                    Save Profile
                  </Button>
                </div>
              </form>
            </InteractiveSpotlightCard>
          </div>

          <div className="lg:col-span-5">
            <InteractiveSpotlightCard
              spotlightColor="#D4C4A8"
              className="flex h-full flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/95 p-4.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1B263B] text-[#D4C4A8]">
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="font-mono text-[9.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                      SESSION
                    </span>
                    <h3 className="font-editorial text-[15px] font-bold text-[#F4F1DE]">
                      Account Access Summary
                    </h3>
                  </div>
                </div>
                <span className="rounded-full bg-white/[0.05] px-2 py-0.5 font-mono text-[9.5px] text-[#D4C4A8]">
                  {isJudgeDemo ? "JUDGE DEMO" : "AUTHENTICATED"}
                </span>
              </div>

              <dl className="mt-3 space-y-2 rounded-2xl bg-[#0D1B2A]/92 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#8FA2B6]">Signed-in Email</dt>
                  <dd className="truncate font-mono text-[11px] text-[#F4F1DE]">
                    {email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#8FA2B6]">Display Name</dt>
                  <dd className="truncate font-medium text-[#F4F1DE]">
                    {displayName}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#8FA2B6]">Auth Provider</dt>
                  <dd className="font-mono text-[11px] text-[#D4C4A8]">
                    Supabase Auth
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#8FA2B6]">Isolation Mode</dt>
                  <dd className="font-mono text-[11px] text-[#D4C4A8]">
                    PostgreSQL RLS · TLS
                  </dd>
                </div>
              </dl>
            </InteractiveSpotlightCard>
          </div>

          {/* ROW 2 — Left: Update Password | Right: 4-Quad Verified Capabilities */}
          <div className="lg:col-span-7">
            <InteractiveSpotlightCard
              id="password-section"
              spotlightColor="#D4C4A8"
              intensity={0.18}
              borderGlow={0.75}
              className="flex h-full scroll-mt-20 flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#1B263B]/94 via-[#0D1B2A]/95 to-[#0D1B2A]/96 p-4.5 shadow-[0_18px_46px_-26px_rgba(5, 11, 20,0.9)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#415A77]/36 pb-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D4C4A8]/25 to-[#282520] text-[#D4C4A8] ring-1 ring-[#D4C4A8]/35">
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                      02 · SECURITY CREDENTIALS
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
                      textClassName="font-editorial text-[17px] font-bold leading-snug text-[#F4F1DE]"
                    >
                      Update Password
                    </ScrollReveal>
                  </div>
                </div>

                <Link
                  href="/forgot-password"
                  className="rounded-full bg-white/[0.045] px-3 py-1 text-[11px] font-medium text-[#D4C4A8] transition-colors hover:bg-[#1B263B]"
                >
                  Reset via Email →
                </Link>
              </div>

              <form onSubmit={handlePasswordSubmit} className="mt-3 space-y-3">
                {isJudgeDemo && (
                  <Alert variant="info" className="rounded-2xl py-2 text-xs">
                    Password updates are disabled for the shared Judge Demo
                    account.
                  </Alert>
                )}
                {passwordError && (
                  <Alert variant="error" className="rounded-2xl py-2">
                    {passwordError}
                  </Alert>
                )}
                {passwordMessage && (
                  <Alert variant="success" className="rounded-2xl py-2">
                    {passwordMessage}
                  </Alert>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="settings-new-password"
                        className="text-xs font-medium text-[#C4CAD4]"
                      >
                        New Password{" "}
                        <span className="text-[#8FA2B6]">(8+ chars)</span>
                      </label>
                      {newPassword.length > 0 && (
                        <span
                          className={cn(
                            "font-mono text-[10px]",
                            hasMinLength ? "text-[#D4C4A8]" : "text-[#D4B483]"
                          )}
                        >
                          {hasMinLength
                            ? "Ready"
                            : `${8 - newPassword.length} left`}
                        </span>
                      )}
                    </div>
                    <div className="relative mt-1">
                      <Input
                        id="settings-new-password"
                        type={showNewPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={newPassword}
                        disabled={isUpdatingPassword || isJudgeDemo}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="rounded-2xl border-[#415A77]/36 bg-[#0D1B2A]/92 py-1.5 pr-9 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={
                          showNewPassword ? "Hide password" : "Show password"
                        }
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-[#8FA2B6] hover:text-[#F4F1DE]"
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="settings-confirm-password"
                        className="text-xs font-medium text-[#C4CAD4]"
                      >
                        Confirm New Password
                      </label>
                      {passwordsMatch && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#D4C4A8]">
                          <CheckCircle2
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                          Matched
                        </span>
                      )}
                    </div>
                    <div className="relative mt-1">
                      <Input
                        id="settings-confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        disabled={isUpdatingPassword || isJudgeDemo}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="rounded-2xl border-[#415A77]/36 bg-[#0D1B2A]/92 py-1.5 pr-9 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword
                            ? "Hide confirm password"
                            : "Show confirm password"
                        }
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-[#8FA2B6] hover:text-[#F4F1DE]"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#415A77]/36 pt-2.5">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1" aria-hidden="true">
                      {[1, 2, 3].map((bar) => (
                        <motion.span
                          key={bar}
                          animate={{
                            opacity: strengthScore >= bar ? 1 : 0.25,
                            scaleX: strengthScore >= bar ? 1 : 0.96,
                          }}
                          className={cn(
                            "h-1.5 w-7 rounded-full transition-colors",
                            strengthScore >= 3
                              ? "bg-[#778D7A]"
                              : strengthScore === 2
                                ? "bg-[#D4C4A8]"
                                : strengthScore === 1
                                  ? "bg-[#C97B7B]"
                                  : "bg-white/30"
                          )}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[10.5px] text-[#8FA2B6]">
                      {strengthScore === 0
                        ? "Password strength"
                        : strengthScore === 1
                          ? "Too short"
                          : strengthScore === 2
                            ? "Good"
                            : "Strong"}
                    </span>
                  </div>

                  <Button
                    type="submit"
                    variant="outline-accent"
                    size="compact"
                    isLoading={isUpdatingPassword}
                    disabled={isUpdatingPassword || isJudgeDemo}
                    loadingText="Updating..."
                    className="rounded-full px-5"
                  >
                    Update Password
                  </Button>
                </div>
              </form>
            </InteractiveSpotlightCard>
          </div>

          <div className="lg:col-span-5">
            <InteractiveSpotlightCard
              spotlightColor="#D4C4A8"
              className="flex h-full flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/95 p-4.5"
            >
              <div className="flex items-center gap-2.5">
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#282520] text-[#D4C4A8]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-mono text-[9.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                    WORKSPACE QUOTAS
                  </span>
                  <h3 className="font-editorial text-[15px] font-bold text-[#F4F1DE]">
                    Verified Capabilities &amp; Limits
                  </h3>
                </div>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-[#0D1B2A]/92 px-3 py-2">
                  <dt className="text-[10px] text-[#8FA2B6]">Max Input</dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-[#F4F1DE]">
                    {DEFAULT_MAX_REQUEST_CHARS.toLocaleString()} chars
                  </dd>
                </div>
                <div className="rounded-xl bg-[#0D1B2A]/92 px-3 py-2">
                  <dt className="text-[10px] text-[#8FA2B6]">Export Format</dt>
                  <dd className="mt-0.5 flex items-center gap-1 font-mono text-xs font-semibold text-[#D4C4A8]">
                    <FileSpreadsheet
                      className="h-3 w-3 shrink-0"
                      aria-hidden="true"
                    />
                    5-Sheet .XLSX
                  </dd>
                </div>
                <div className="rounded-xl bg-[#0D1B2A]/92 px-3 py-2">
                  <dt className="text-[10px] text-[#8FA2B6]">
                    Brief Structure
                  </dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-[#D4C4A8]">
                    11 Sections
                  </dd>
                </div>
                <div className="rounded-xl bg-[#0D1B2A]/92 px-3 py-2">
                  <dt className="text-[10px] text-[#8FA2B6]">
                    Evidence Check
                  </dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-[#F4F1DE]">
                    Exact [start–end]
                  </dd>
                </div>
              </dl>
            </InteractiveSpotlightCard>
          </div>

          {/* ROW 3 — Left: Storage & Privacy Comparison | Right: Data Governance & Deletions */}
          <div className="lg:col-span-7">
            <MotionSectionReveal className="h-full">
              <InteractiveSpotlightCard
                id="storage-section"
                spotlightColor="#D4C4A8"
                className="flex h-full scroll-mt-20 flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/95 p-4.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1B263B] text-[#D4C4A8]">
                      <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div>
                      <span className="font-mono text-[9.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                        03 · STORAGE ARCHITECTURE
                      </span>
                      <h3 className="font-editorial text-[15px] font-bold text-[#F4F1DE]">
                        Saved Account vs Guest Workspace
                      </h3>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#1B263B] px-2.5 py-0.5 font-mono text-[9.5px] text-[#D4C4A8]">
                    ZERO CROSS-USER ACCESS
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-2xl bg-[#0D1B2A]/90 p-3 text-xs">
                    <p className="font-semibold text-[#D4C4A8]">
                      Signed-In Workspace
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#C4CAD4]">
                      Explicitly saves projects, briefs, checklists, and
                      questions into PostgreSQL under strict user-ID RLS policies.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#0D1B2A]/90 p-3 text-xs">
                    <p className="font-semibold text-[#D4C4A8]">
                      Guest Workspace
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#C4CAD4]">
                      Stays strictly in temporary browser tab memory with zero
                      database storage and clears immediately on reload.
                    </p>
                  </div>
                </div>
              </InteractiveSpotlightCard>
            </MotionSectionReveal>
          </div>

          <div className="lg:col-span-5">
            <MotionSectionReveal className="h-full">
              <InteractiveSpotlightCard
                spotlightColor="#D4C4A8"
                className="flex h-full flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#1B263B]/92 to-[#0D1B2A]/95 p-4.5"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1B263B] text-[#D4C4A8]">
                      <Database className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="font-mono text-[9.5px] font-semibold tracking-[0.06em] text-[#D4C4A8]">
                        GOVERNANCE
                      </span>
                      <h3 className="font-editorial text-[15px] font-bold text-[#F4F1DE]">
                        Data Privacy &amp; Deletions
                      </h3>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#C4CAD4]">
                    Submitted messages are analysed by Google Gemini and isolated
                    under Supabase RLS. Deleting a project from the Dashboard
                    removes all linked rows permanently.
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#415A77]/36 pt-2.5">
                  <Link
                    href="/privacy"
                    className={buttonVariants({
                      variant: "outline",
                      size: "compact",
                      className: "rounded-full",
                    })}
                  >
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-[#D4C4A8]"
                      aria-hidden="true"
                    />
                    Privacy Architecture
                  </Link>
                  <Link
                    href="/how-to-use"
                    className={buttonVariants({
                      variant: "ghost",
                      size: "compact",
                      className: "rounded-full",
                    })}
                  >
                    <BookOpen
                      className="h-3.5 w-3.5 text-[#D4C4A8]"
                      aria-hidden="true"
                    />
                    Guide
                  </Link>
                  <Link
                    href="/dashboard"
                    className={buttonVariants({
                      variant: "ghost",
                      size: "compact",
                      className: "rounded-full",
                    })}
                  >
                    Manage Projects
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </InteractiveSpotlightCard>
            </MotionSectionReveal>
          </div>
        </MotionPageEntrance>
      </main>
    </AppShell>
  );
}
