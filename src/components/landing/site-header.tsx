"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SiteHeaderProps {
  isAuthenticated: boolean;
  currentPath?: string;
  surface?: "dark" | "light";
}

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/#features", label: "Capabilities" },
  { href: "/workspace/new", label: "Workspace" },
  { href: "/hackathon", label: "Hackathon" },
  { href: "/how-to-use", label: "How to Use" },
  { href: "/privacy", label: "Privacy" },
] as const;

export function SiteHeader({
  isAuthenticated,
  currentPath = "/",
  surface = "dark",
}: SiteHeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const prefersReduced = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();

  // Calibrated spring physics for silky continuous inertia-scroll tracking
  const smoothScrollY = useSpring(scrollY, {
    stiffness: 120,
    damping: 26,
    mass: 0.32,
  });
  const scrollScaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 28,
    mass: 0.28,
    restDelta: 0.0005,
  });

  const headerHeight = useTransform(smoothScrollY, [0, 120], [74, 58]);
  const headerBg = useTransform(
    smoothScrollY,
    [0, 120],
    ["rgba(7, 10, 9, 0.38)", "rgba(7, 10, 9, 0.88)"]
  );
  const headerBorderColor = useTransform(
    smoothScrollY,
    [0, 120],
    ["rgba(241, 245, 242, 0.05)", "rgba(241, 245, 242, 0.11)"]
  );
  const progressOpacity = useTransform(smoothScrollY, [4, 36], [0, 1]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 28);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function handleNavClick(
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) {
    if (prefersReduced) return;
    if (href === "/" && currentPath === "/") {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      setMobileOpen(false);
    } else if (href === "/#features" && currentPath === "/") {
      const target = document.getElementById("features");
      if (target) {
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        setMobileOpen(false);
      }
    }
  }

  void surface;

  return (
    <MotionConfig reducedMotion="user">
      <motion.header
        style={
          prefersReduced
            ? undefined
            : {
                backgroundColor: headerBg,
                borderBottomColor: headerBorderColor,
              }
        }
        className={cn(
          "sticky top-0 z-40 w-full border-b transition-[box-shadow,backdrop-filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          scrolled
            ? "shadow-[0_14px_40px_-16px_rgba(0,0,0,0.88)] backdrop-blur-xl"
            : "border-white/[0.05] bg-[#070A09]/40 backdrop-blur-md"
        )}
      >
        {/* Soft hairline edge & silky spring-driven scroll progress beam */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent transition-opacity duration-500",
            scrolled ? "opacity-100" : "opacity-40"
          )}
        />
        {!prefersReduced && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX: scrollScaleX, opacity: progressOpacity }}
            className="pointer-events-none absolute right-0 -bottom-px left-0 h-px origin-left bg-gradient-to-r from-[#36E6A0]/20 via-[#36E6A0]/55 to-[#7CEFC0]/45 shadow-[0_0_4px_rgba(54,230,160,0.22)]"
          />
        )}

        <motion.div
          style={prefersReduced ? undefined : { height: headerHeight }}
          className="reqwise-container relative flex h-[74px] items-center justify-between gap-4 will-change-[height]"
        >
          {/* Brand Lockup */}
          <div className="flex shrink-0 items-center">
            <ReqwiseLogo href="/" size="md" showUnderline />
          </div>

          {/* Minimalist Center Navigation with Glowing Hover Underline */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-5 lg:flex xl:gap-7"
          >
            {NAV_LINKS.map((item) => {
              const isActive =
                item.href === "/"
                  ? currentPath === "/"
                  : !item.href.startsWith("/#") && currentPath === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group relative shrink-0 whitespace-nowrap py-1.5 font-editorial text-[14px] font-normal tracking-[0.01em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#36E6A0]",
                    isActive
                      ? "text-[#F1F5F2]"
                      : "text-[#9AA69F] hover:text-[#F1F5F2]"
                  )}
                >
                  <span className="relative z-10">{item.label}</span>

                  {/* Subtle, light hairline underline on hover & active */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute right-0 bottom-0 left-0 h-[1.5px] origin-center rounded-full bg-gradient-to-r from-transparent via-[#36E6A0]/65 to-transparent transition-all duration-200 ease-out",
                      "shadow-[0_0_5px_rgba(54,230,160,0.22)]",
                      isActive
                        ? "scale-x-100 opacity-100"
                        : "scale-x-0 opacity-0 group-hover:scale-x-100 group-hover:opacity-100"
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="hidden items-center gap-5 lg:flex">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="group relative py-1.5 font-editorial text-[14px] font-normal tracking-[0.01em] text-[#B8C4BD] transition-colors duration-200 hover:text-[#F1F5F2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#36E6A0]"
              >
                <span>Dashboard</span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 bottom-0 left-0 h-[1.5px] origin-center scale-x-0 rounded-full bg-gradient-to-r from-transparent via-[#36E6A0]/65 to-transparent opacity-0 shadow-[0_0_5px_rgba(54,230,160,0.22)] transition-all duration-200 ease-out group-hover:scale-x-100 group-hover:opacity-100"
                />
              </Link>
            ) : (
              <Link
                href="/login"
                className="group relative py-1.5 font-editorial text-[14px] font-normal tracking-[0.01em] text-[#B8C4BD] transition-colors duration-200 hover:text-[#F1F5F2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#36E6A0]"
              >
                <span>Sign In</span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 bottom-0 left-0 h-[1.5px] origin-center scale-x-0 rounded-full bg-gradient-to-r from-transparent via-[#36E6A0]/65 to-transparent opacity-0 shadow-[0_0_5px_rgba(54,230,160,0.22)] transition-all duration-200 ease-out group-hover:scale-x-100 group-hover:opacity-100"
                />
              </Link>
            )}

            <Link
              href="/workspace/new"
              className={buttonVariants({
                variant: "primary",
                size: scrolled ? "compact" : "sm",
                className:
                  "group shadow-[0_10px_28px_-10px_rgba(54,230,160,0.55)] transition-all duration-200",
              })}
            >
              <span>Open Workspace</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex items-center gap-2 lg:hidden">
            <Link
              href="/workspace/new"
              className={buttonVariants({
                variant: "primary",
                size: "compact",
              })}
            >
              Workspace
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label="Toggle navigation menu"
              className={buttonVariants({ variant: "secondary", size: "icon" })}
            >
              {mobileOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </motion.div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-white/[0.08] bg-[#080B0A]/96 backdrop-blur-xl lg:hidden"
            >
              <nav
                aria-label="Mobile navigation"
                className="reqwise-container flex flex-col gap-1 py-4"
              >
                {NAV_LINKS.map((item) => {
                  const isActive =
                    item.href === "/"
                      ? currentPath === "/"
                      : !item.href.startsWith("/#") && currentPath === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={(e) => {
                        handleNavClick(e, item.href);
                        setMobileOpen(false);
                      }}
                      className={cn(
                        "flex min-h-[42px] items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "border border-[#36E6A0]/25 bg-[#10221A]/80 text-[#F1F5F2]"
                          : "text-[#A7B2AC] hover:bg-white/[0.04] hover:text-[#F1F5F2]"
                      )}
                    >
                      <span>{item.label}</span>
                      {isActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#36E6A0]" />
                      )}
                    </Link>
                  );
                })}

                <div className="mt-3 flex flex-col gap-2.5 border-t border-white/[0.08] pt-3 sm:flex-row">
                  <Link
                    href={isAuthenticated ? "/dashboard" : "/login"}
                    onClick={() => setMobileOpen(false)}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className: "flex-1 justify-center",
                    })}
                  >
                    {isAuthenticated ? "Dashboard" : "Sign In"}
                  </Link>
                  <Link
                    href="/workspace/new"
                    onClick={() => setMobileOpen(false)}
                    className={buttonVariants({
                      variant: "primary",
                      size: "sm",
                      className: "flex-1 justify-center",
                    })}
                  >
                    Open Workspace
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>
    </MotionConfig>
  );
}
