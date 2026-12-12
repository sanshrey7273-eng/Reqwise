"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface SettingsClientProps {
  initialFullName: string;
  email: string;
  createdAt: string;
}

export function SettingsClient({
  initialFullName,
  email,
  createdAt,
}: SettingsClientProps) {
  const [fullName, setFullName] = useState(initialFullName);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileMessage(null);
    setProfileError(null);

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

  return (
    <div className="min-h-screen bg-[#080909] text-[#F4F4F5]">
      <header className="border-b border-[#272B29] bg-[#0E1010]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <ReqwiseLogo href="/dashboard" size="sm" />
            <span className="rounded-full border border-[#272B29] bg-[#141616] px-2.5 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
              Account Settings
            </span>
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            <Link
              href="/how-to-use"
              className="inline-flex min-h-[34px] items-center rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
            >
              How to Use
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-[34px] items-center rounded-full border border-[#272B29] bg-[#141616] px-3.5 py-1.5 text-xs font-medium text-[#F4F4F5] hover:border-[#16D364]/50"
            >
              Back to Dashboard
            </Link>
            <LogoutButton />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F4F4F5] sm:text-2xl">
            Account Settings
          </h1>
          <p className="mt-1 text-xs text-[#A1A1AA] sm:text-sm">
            Manage your profile name and account password.
          </p>
        </div>

        {/* Profile information */}
        <section className="rounded-2xl border border-[#272B29] bg-[#0E1010] p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-[#F4F4F5]">
            Profile Details
          </h2>

          <form onSubmit={handleProfileSubmit} className="mt-4 space-y-4">
            {profileError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 p-3 text-xs text-[#F4F4F5]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-[#EF6464]" aria-hidden="true" />
                <span>{profileError}</span>
              </div>
            )}
            {profileMessage && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-[#16D364]/40 bg-[#075C32]/25 p-3 text-xs text-[#16D364]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{profileMessage}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="settings-name"
                className="block text-xs font-medium text-[#A1A1AA]"
              >
                Full Name
              </label>
              <input
                id="settings-name"
                type="text"
                maxLength={100}
                value={fullName}
                disabled={isSavingProfile}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#16D364] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="block text-xs font-medium text-[#A1A1AA]"
              >
                Email Address
              </label>
              <input
                id="settings-email"
                type="email"
                readOnly
                value={email}
                className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-[#272B29] bg-[#141616]/60 px-3.5 py-2 text-sm text-[#71717A]"
              />
            </div>

            <p className="text-xs text-[#71717A]">
              Account created:{" "}
              {new Date(createdAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </p>

            <button
              type="submit"
              disabled={isSavingProfile}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#16D364] px-4 py-2 text-xs font-semibold text-[#080909] hover:bg-[#12B956] disabled:opacity-60"
            >
              {isSavingProfile ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                "Save Profile"
              )}
            </button>
          </form>
        </section>

        {/* Password update */}
        <section className="rounded-xl border border-[#272B29] bg-[#0E1010] p-5">
          <h2 className="text-sm font-semibold text-[#F4F4F5]">
            Update Password
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Change your current account password or use{" "}
            <Link
              href="/forgot-password"
              className="text-[#16D364] hover:underline"
            >
              email password recovery
            </Link>
            .
          </p>

          <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
            {passwordError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-[#EF6464]/40 bg-[#EF6464]/10 p-3 text-xs text-[#F4F4F5]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-[#EF6464]" aria-hidden="true" />
                <span>{passwordError}</span>
              </div>
            )}
            {passwordMessage && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-[#16D364]/40 bg-[#075C32]/25 p-3 text-xs text-[#16D364]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{passwordMessage}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="settings-new-password"
                className="block text-xs font-medium text-[#A1A1AA]"
              >
                New Password{" "}
                <span className="text-[#71717A]">(min. 8 characters)</span>
              </label>
              <input
                id="settings-new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                disabled={isUpdatingPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#16D364] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="settings-confirm-password"
                className="block text-xs font-medium text-[#A1A1AA]"
              >
                Confirm New Password
              </label>
              <input
                id="settings-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                disabled={isUpdatingPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#272B29] bg-[#141616] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#16D364] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isUpdatingPassword}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#16D364]/60 bg-[#075C32]/40 px-4 py-2 text-xs font-semibold text-[#F4F4F5] hover:bg-[#075C32]/70 disabled:opacity-60"
            >
              {isUpdatingPassword ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#16D364]" aria-hidden="true" />
                  Updating...
                </>
              ) : (
                "Update Password"
              )}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
