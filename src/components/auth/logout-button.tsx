"use client";

import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { dispatchNavigationStart } from "@/components/layout/navigation-loader";
import { buttonVariants } from "@/components/ui/button";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface LogoutButtonProps {
  className?: string;
}

export function LogoutButton({ className }: LogoutButtonProps) {
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
      dispatchNavigationStart();
      // Full navigation clears client Activity cache and syncs auth cookies across proxy boundary.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleLogout()}
      disabled={isSigningOut}
      className={
        className ??
        buttonVariants({
          variant: "outline",
          size: "sm",
          className: "hover:border-[#EF6464]/50",
        })
      }
    >
      {isSigningOut ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      Sign Out
    </button>
  );
}
