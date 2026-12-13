"use client";

import { useState } from "react";
import Link from "next/link";
import type { EmailOtpType } from "@supabase/supabase-js";
import { Loader2, ShieldCheck } from "lucide-react";

interface ConfirmAuthFormProps {
  tokenHash: string;
  type: EmailOtpType;
  nextPath: string;
}

function getActionCopy(type: EmailOtpType): {
  buttonLabel: string;
  loadingLabel: string;
  description: string;
} {
  if (type === "recovery") {
    return {
      buttonLabel: "Continue to Reset Password",
      loadingLabel: "Verifying reset link...",
      description:
        "Click the button below to verify your password recovery link and open the password reset form.",
    };
  }
  if (type === "invite") {
    return {
      buttonLabel: "Accept Invitation & Sign In",
      loadingLabel: "Verifying invitation...",
      description:
        "Click the button below to accept your invitation and sign in to Reqwise.",
    };
  }
  if (type === "email_change") {
    return {
      buttonLabel: "Confirm Email Change",
      loadingLabel: "Confirming email change...",
      description:
        "Click the button below to confirm your updated email address.",
    };
  }
  return {
    buttonLabel: "Confirm Email & Continue",
    loadingLabel: "Confirming your email...",
    description:
      "Click the button below to verify your email address and complete your Reqwise registration.",
  };
}

export function ConfirmAuthForm({
  tokenHash,
  type,
  nextPath,
}: ConfirmAuthFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const copy = getActionCopy(type);

  // Verification is submitted only via explicit user click (never on GET or mount)
  // so automated email security scanners/prefetchers cannot consume one-time tokens.
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-lg border border-[#16D364]/30 bg-[#075C32]/20 p-3.5 text-xs text-[#A1A1AA]">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[#16D364]"
          aria-hidden="true"
        />
        <p className="leading-relaxed">{copy.description}</p>
      </div>

      <form
        method="POST"
        action="/auth/confirm/verify"
        onSubmit={() => {
          setIsSubmitting(true);
        }}
      >
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value={nextPath} />

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#16D364] px-4 py-2 text-sm font-semibold text-[#080909] transition-colors hover:bg-[#12B956] disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {copy.loadingLabel}
            </>
          ) : (
            copy.buttonLabel
          )}
        </button>
      </form>

      <p className="border-t border-[#272B29] pt-4 text-center text-xs text-[#A1A1AA]">
        Link expired or not working?{" "}
        <Link href="/login" className="font-medium text-[#16D364] hover:underline">
          Go to Sign In
        </Link>
      </p>
    </div>
  );
}
