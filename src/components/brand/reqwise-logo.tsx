import Link from "next/link";

interface ReqwiseLogoProps {
  href?: string;
  size?: "sm" | "md";
}

export function ReqwiseLogo({ href = "/", size = "md" }: ReqwiseLogoProps) {
  const iconSize = size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const textSize = size === "sm" ? "text-sm" : "text-base";

  const content = (
    <span className="inline-flex items-center gap-2.5">
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={`${iconSize} shrink-0`}
      >
        <rect width="32" height="32" rx="8" fill="#0E1010" />
        <rect
          x="0.75"
          y="0.75"
          width="30.5"
          height="30.5"
          rx="7.25"
          stroke="#16D364"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <path
          d="M8.5 9.5H20.5"
          stroke="#F4F4F5"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M8.5 14.5H16.5"
          stroke="#A1A1AA"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M8.5 19.5H13.5"
          stroke="#A1A1AA"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M16.5 21L19.5 24L24.5 17"
          stroke="#16D364"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`${textSize} font-semibold tracking-tight text-[#F4F4F5]`}
      >
        Reqwise
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16D364]"
    >
      {content}
    </Link>
  );
}
