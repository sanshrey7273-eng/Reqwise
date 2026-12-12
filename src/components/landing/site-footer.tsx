import Link from "next/link";
import { ReqwiseLogo } from "@/components/brand/reqwise-logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-[#272B29] bg-[#0E1010]">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <ReqwiseLogo href="/" size="sm" />
          <p className="max-w-sm text-xs leading-relaxed text-[#71717A]">
            Turn vague requests into clear, evidence-backed requirements. Built
            by Team Deploy_or_Die.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#A1A1AA]"
        >
          <Link href="/#features" className="hover:text-[#F4F4F5]">
            Features
          </Link>
          <Link href="/how-to-use" className="hover:text-[#F4F4F5]">
            How to Use
          </Link>
          <Link href="/workspace/new" className="hover:text-[#F4F4F5]">
            Analyse a Request
          </Link>
          <Link href="/privacy" className="hover:text-[#F4F4F5]">
            Privacy
          </Link>
          <a
            href="https://github.com/sanshrey7273-eng/Reqwise"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#16D364]"
          >
            GitHub Repository
          </a>
        </nav>
      </div>
    </footer>
  );
}
