"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";

const MIN_VISIBLE_MS = 600;
const MAX_PENDING_MS = 6000;

export const NAVIGATION_START_EVENT = "reqwise:navigation-start";

export function dispatchNavigationStart() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NAVIGATION_START_EVENT));
  }
}

export function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();

  const [visible, setVisible] = useState(false);

  const showTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const visibleSinceRef = useRef<number>(0);
  const isPendingRef = useRef<boolean>(false);

  const currentSearch = searchParams?.toString() ?? "";
  const routeKey = `${pathname ?? ""}${currentSearch ? `?${currentSearch}` : ""}`;
  const committedRouteRef = useRef<string>(routeKey);

  const clearTimers = useCallback(() => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finishNavigation = useCallback(() => {
    if (!isPendingRef.current && showTimerRef.current === null) return;
    isPendingRef.current = false;

    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }

    if (visibleSinceRef.current === 0) {
      setVisible(false);
      return;
    }

    const elapsed = Date.now() - visibleSinceRef.current;
    const remaining = Math.max(0, MIN_VISIBLE_MS - elapsed);

    if (remaining === 0) {
      visibleSinceRef.current = 0;
      setVisible(false);
    } else {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null;
        visibleSinceRef.current = 0;
        setVisible(false);
      }, remaining);
    }
  }, []);

  const beginNavigation = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }

    isPendingRef.current = true;

    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
    }
    safetyTimerRef.current = window.setTimeout(() => {
      visibleSinceRef.current = 0;
      isPendingRef.current = false;
      clearTimers();
      setVisible(false);
    }, MAX_PENDING_MS);

    if (visibleSinceRef.current > 0) {
      // Already visible during rapid/repeated navigation; refresh minimum duration anchor cleanly.
      visibleSinceRef.current = Date.now();
      return;
    }

    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    visibleSinceRef.current = Date.now();
    setVisible(true);
  }, [clearTimers]);

  // Complete navigation whenever committed route or query changes
  useEffect(() => {
    if (committedRouteRef.current !== routeKey) {
      committedRouteRef.current = routeKey;
      const frame = window.requestAnimationFrame(() => {
        finishNavigation();
      });
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [routeKey, finishNavigation]);

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      if (anchor.hasAttribute("download")) return;
      if (anchor.dataset.noLoader === "true") return;

      const anchorTarget = anchor.getAttribute("target");
      if (anchorTarget && anchorTarget !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:") ||
        rawHref.startsWith("blob:") ||
        rawHref.startsWith("data:")
      ) {
        return;
      }

      let parsed: URL;
      try {
        parsed = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (parsed.origin !== window.location.origin) return;
      if (parsed.pathname.startsWith("/api/")) return;

      const nextRouteKey = `${parsed.pathname}${parsed.search}`;
      const currentBrowserKey = `${window.location.pathname}${window.location.search}`;
      if (nextRouteKey === currentBrowserKey) {
        // Hash scroll or clicking current route link — skip full overlay.
        return;
      }

      beginNavigation();
    }

    function handlePopState() {
      const nextKey = `${window.location.pathname}${window.location.search}`;
      if (nextKey !== committedRouteRef.current) {
        beginNavigation();
      }
    }

    function handleProgrammaticStart() {
      beginNavigation();
    }

    function handlePageHide() {
      clearTimers();
      isPendingRef.current = false;
      visibleSinceRef.current = 0;
      setVisible(false);
    }

    document.addEventListener("click", handleDocumentClick, true);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener(NAVIGATION_START_EVENT, handleProgrammaticStart);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener(NAVIGATION_START_EVENT, handleProgrammaticStart);
      window.removeEventListener("pagehide", handlePageHide);
      clearTimers();
    };
  }, [beginNavigation, clearTimers]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {visible && (
          <motion.div
            key="reqwise-navigation-loader"
            role="status"
            aria-live="polite"
            aria-label="Navigating to next page"
            data-testid="reqwise-navigation-loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-[#0D1B2A]/88 backdrop-blur-md"
          >
            <div className="relative flex flex-col items-center gap-4 px-6">
              {/* Subtle ambient Warm Beige & Slate aura behind lockup */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 h-28 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D4C4A8]/12 blur-2xl"
              />

              <div className="relative z-10">
                <ReqwiseLogo href="" size="lg" />
              </div>

              {/* Thin indeterminate Warm Beige track + subtle outer glow */}
              <div className="relative z-10 w-44 sm:w-52">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-2 -inset-y-1.5 rounded-full bg-[#415A77]/25 blur-md"
                />
                <div className="relative h-[2px] w-full overflow-hidden rounded-full bg-[#415A77]/35 shadow-[0_0_8px_rgba(212,196,168,0.22)]">
                  {prefersReduced ? (
                    <div className="h-full w-full rounded-full bg-[#D4C4A8]/85" />
                  ) : (
                    <motion.div
                      initial={{ x: "-100%" }}
                      animate={{ x: ["-100%", "230%"] }}
                      transition={{
                        duration: 1.05,
                        repeat: Infinity,
                        ease: [0.4, 0, 0.2, 1],
                      }}
                      className="h-full w-[44%] rounded-full bg-gradient-to-r from-transparent via-[#D4C4A8] to-[#F4F1DE]/80 shadow-[0_0_6px_rgba(212,196,168,0.45)]"
                    />
                  )}
                </div>
              </div>

              <span className="sr-only">Loading page</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
