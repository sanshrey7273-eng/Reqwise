import Link from "next/link";
import { cn } from "@/lib/utils";

interface ReqwiseLogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  surface?: "dark" | "light";
  showUnderline?: boolean;
  className?: string;
}

export function ReqwiseLogo({
  href = "/",
  size = "md",
  surface = "dark",
  showUnderline = false,
  className,
}: ReqwiseLogoProps) {
  void showUnderline;

  const iconSize =
    size === "sm"
      ? "h-7 w-7"
      : size === "lg"
        ? "h-9 w-9"
        : "h-8 w-8";
  const textSize =
    size === "sm"
      ? "text-[15px]"
      : size === "lg"
        ? "text-[19px]"
        : "text-[17px]";
  const isLight = surface === "light";

  const content = (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <span
        className={cn(
          "relative inline-flex shrink-0 rounded-[9px] transition-shadow duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          !isLight &&
            "group-hover/brand:shadow-[0_0_18px_-2px_rgba(212,196,168,0.42)]"
        )}
      >
        <svg
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className={cn(
            iconSize,
            "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/brand:scale-[1.06]"
          )}
        >
          <rect
            x="1.5"
            y="1.5"
            width="25"
            height="25"
            rx="7"
            fill={isLight ? "#0D1B2A" : "#1B263B"}
            stroke={isLight ? "#0D1B2A" : "#D4C4A8"}
            strokeOpacity={isLight ? 1 : 0.45}
            className="brand-monogram-frame"
          />
          <path
            d="M8.5 9.5H16.25C18.321 9.5 20 11.179 20 13.25C20 15.321 18.321 17 16.25 17H11.5L18.75 20.5"
            stroke="#D4C4A8"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="brand-monogram-path"
          />
          <circle
            cx="8.75"
            cy="19.75"
            r="1.5"
            fill="#D4C4A8"
            className="brand-monogram-dot"
          />
        </svg>
      </span>
      <span
        className={cn(
          textSize,
          "font-sans font-bold uppercase tracking-[0.09em] leading-[1.18] transition-[letter-spacing] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/brand:tracking-[0.12em]",
          isLight ? "text-[#0D1B2A]" : "text-[#F4F1DE]"
        )}
      >
        <span>Req</span>
        <span
          className={cn(
            "transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isLight
              ? "group-hover/brand:text-[#415A77]"
              : "group-hover/brand:text-[#D4C4A8] group-hover/brand:drop-shadow-[0_0_10px_rgba(212,196,168,0.4)]"
          )}
        >
          wise
        </span>
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link
      href={href}
      className="brand-lockup group/brand inline-flex items-center rounded-[8px] py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4C4A8]"
    >
      {content}
    </Link>
  );
}
